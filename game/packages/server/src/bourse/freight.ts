/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O2-39 | docs/BOURSE.md §3 */
/** @spec docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { randomUUID } from 'node:crypto';
import { bourseRules as rules, type BourseOfferReceipt, type FuelSignature } from '@atg/shared';
import type pg from 'pg';
import { assertMovable } from '../custody/mobileGuard.js';
import { requireWorldService } from '../custody/worldAccess.js';
import { assertOffSiege, assertShipFree } from '../services/combatRules.js';
import { requireCrewForFlight } from '../services/diplomacyPorts.js';
import {
  exchangeTransaction, forbidden, insufficient, lockShip, missing, moveStock, recordExchange, shipView, unavailable,
  type Row,
} from '../services/exchangeBase.js';
import { requireLiveCrew } from '../services/lifeSupport.js';
import { enqueue } from '../sim/events.js';
import { settleClocks } from './deadlines.js';
import { fuelCover, observeFuel, paidLines } from './fuel.js';
import { readLedger, saveAssets, scheduleDelivery, tripById } from './ledger.js';
import {
  asResource, claim, clearOffer, deadline, lockScope, refund, refundReward, releaseParcel, stockAt, titleCover, tonnes,
  transaction, visibleWorld,
} from './storage.js';

type Client = pg.PoolClient;
interface Reward { resource: string; mT: number; depotBodyId: string }

export function withdrawTitle(
  pool: pg.Pool, player: string, body: string, key: string, wanted: number, destination?: string,
) {
  return transaction(pool, async (c) => {
    await visibleWorld(c, player, body);
    if (destination) await visibleWorld(c, player, destination);
    const worlds = await lockScope(c, [body], destination ? [destination] : []);
    if (destination) {
      if (destination === body) unavailable(notices.useLocalCollectionExchange);
      if (worlds.get(destination)?.owner_id !== player) forbidden(notices.selectOwnedWorld);
      await requireWorldService(c, destination, 'newMarket', true);
    }
    const now = gameNow();
    await settleClocks(c, body, now);
    const resource = asResource(key);
    const prior = await readLedger(c, body, resource);
    const { reservedMt: reserved } = await titleCover(c, prior, player, now);
    const result = rules.withdrawBourse(prior, player, wanted, reserved);
    if (!result.withdrawnMt) insufficient(notices.noUnpledgedTitleAvailableSite);
    await saveAssets(c, prior, result.ledger, now);
    const mT = result.withdrawnMt;
    if (!destination) {
      await claim(c, body, player, resource, mT, 'bourse_withdrawal', now);
      return { ok: true, mT };
    }
    const tripId = randomUUID();
    await c.query(
      `INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,amount_mt,owed_mt,created_at)
       VALUES($1,$2,$3,$4,$2,$5,$6,0,$7)`, [tripId, body, player, resource, destination, mT, new Date(now)],
    );
    return { ok: true, tripId, mT };
  });
}

/** Only an offered route to two known stops is discoverable by another pilot. */
export const visibleOffer = (at: '$2' | '$3') => `t.reward_mt IS NOT NULL AND p.trip_id IS NULL
  AND (t.carrier_id IS NULL OR t.load_until<=${at}) AND (t.due_at IS NULL OR t.due_at>${at})
  AND t.player_id<>$1 AND EXISTS (SELECT FROM bourse_visits WHERE player_id=$1 AND body_id=t.from_body_id)
  AND EXISTS (SELECT FROM bourse_visits WHERE player_id=$1 AND body_id=t.to_body_id)`;

async function tripFor(
  c: Client, player: string, id: string, action: 'manage' | 'accept' | 'load' | 'deliver',
  ship?: string, depot?: string,
) {
  const hint = async () => (await c.query(
    `SELECT t.body_id,p.ship_id FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id
     WHERE t.id=$2 AND (${action === 'accept' ? visibleOffer('$3') : 't.player_id=$1 OR t.carrier_id=$1'})`,
    action === 'accept' ? [player, id, new Date(gameNow())] : [player, id],
  )).rows[0];
  const visible = await hint();
  if (!visible) missing(notices.noShipment);
  if (depot) await visibleWorld(c, player, depot);
  const hull = ship ? { id: ship, owner: player }
    : action === 'deliver' && visible.ship_id ? { id: String(visible.ship_id), owner: null } : undefined;
  const worlds = await lockScope(c, [visible.body_id], depot ? [depot] : [], hull);
  const now = gameNow();
  await settleClocks(c, visible.body_id, now);
  if (!await hint()) missing(notices.noShipment);
  const t = await tripById(c, id);
  if (!t || (action === 'manage' && player !== t.player_id)) missing(notices.noShipment);
  if (action !== 'deliver' && t.ship_id) unavailable(notices.shipmentAlreadyLeft);
  if (action === 'deliver' && t.ship_id && t.ship_id !== hull?.id) {
    unavailable(notices.shipmentJustLeftCheckManifest);
  }
  return { t, worlds, now };
}

/** What a reward takes from its depot. A reward has no bond: the share and the
 * vital minimum alone bound the good, then the fuel that completes it. */
async function rewardCover(
  c: Client, player: string, source: Row, reward: Reward, now: number, write: boolean, signed?: FuelSignature,
) {
  if (source.owner_id !== player) forbidden(notices.chooseDepotOwn);
  await requireWorldService(c, source.id, 'newMarket', true);
  await assertOffSiege(c, source.id);
  const resource = asResource(reward.resource);
  const stock = await stockAt(c, source, now, write);
  const pays = await fuelCover(c, {
    held: { resource, principalMt: reward.mT, bondMt: 0, totalMt: reward.mT }, depot: { kind: 'title' },
    cover: async (part) => ({ availableTitleMt: rules.bourseRoomMt(
      part, { kind: 'world', bodyId: source.id }, stock.cover(part)) }),
    signed,
  });
  const split = pays.split?.fuel ? pays.split : null;
  return {
    ...pays, resource, split,
    lines: split ? paidLines(split.good, split.fuel!) : [{ resource, principalMt: reward.mT, bondMt: 0 }],
  };
}

/** What the sender reads before signing an offer. Nothing is held. */
export function previewOffer(
  pool: pg.Pool, player: string, id: string, reward: Reward, fuel?: FuelSignature,
): Promise<BourseOfferReceipt> {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [t] } = await c.query('SELECT reward_mt FROM bourse_trips WHERE id=$1 AND player_id=$2', [id, player]);
    if (!t) missing(notices.noShipment);
    if (t.reward_mt) unavailable(notices.withdrawCurrentOfferFirst);
    const source = await visibleWorld(c, player, reward.depotBodyId);
    const pays = await rewardCover(c, player, source, reward, gameNow(), false, fuel);
    const problem = pays.problem === null ? null : typeof pays.problem === 'string' ? pays.problem : pays.problem.code;
    return {
      ok: !problem,
      refusal: problem === 'insufficient_title' ? 'insufficient_stock' : problem,
      missingMt: pays.problem && typeof pays.problem !== 'string' && 'missingMt' in pays.problem
        ? pays.problem.missingMt : null,
      ...(pays.quote && { fuel: pays.quote }),
      ...(pays.split && { paid: pays.lines }),
    };
  }, true);
}

export function offerTrip(pool: pg.Pool, player: string, id: string, reward: Reward, fuel?: FuelSignature) {
  return transaction(pool, async (c) => {
    const { t, worlds, now } = await tripFor(c, player, id, 'manage', undefined, reward.depotBodyId);
    if (t.reward_mt) unavailable(notices.withdrawCurrentOfferFirst);
    const source = worlds.get(reward.depotBodyId)!;
    const pays = await rewardCover(c, player, source, reward, now, true, fuel);
    const { problem, resource, split, lines } = pays;
    if (problem) {
      const code = typeof problem === 'string' ? problem : problem.code;
      if (code === 'fuel_cost_changed') unavailable(notices.fuelCostChanged);
      if (code === 'invalid_fuel') unavailable(notices.invalidCargo);
      if (code === 'fuel_short' && typeof problem !== 'string' && 'missingMt' in problem) {
        insufficient(notices.fuelStockShort(Math.max(0.001, tonnes(problem.missingMt)), fuel!.resource));
      }
      insufficient(notices.rewardExceedsAvailableExchangeShare);
    }
    await moveStock(c, source.id, Object.fromEntries(lines.map((line) => [line.resource, -tonnes(line.principalMt)])), now);
    // A depot without any of the asked good offers the fuel alone.
    const [first, second] = lines;
    await c.query(
      `UPDATE bourse_trips SET reward_body_id=$2,reward_resource=$3,reward_mt=$4,reward_fuel=$5,reward_fuel_mt=$6
       WHERE id=$1`,
      [id, source.id, first!.resource, first!.principalMt, second?.resource ?? null, second?.principalMt ?? null],
    );
    if (split) {
      await observeFuel(c, {
        world: source.id, payer: player, channel: 'haulage', atMs: now, resource, dueMt: reward.mT,
        goodMt: split.good.principalMt, fuel: split.fuel!.resource, fuelMt: split.fuel!.principalMt,
      });
    }
    return { ok: true };
  });
}

export function withdrawOffer(pool: pg.Pool, player: string, id: string) {
  return transaction(pool, async (c) => {
    const { t, now } = await tripFor(c, player, id, 'manage');
    if (!t.reward_mt) unavailable(notices.tripNoCarrierOffer);
    await refundReward(c, t, now);
    await clearOffer(c, id);
    return { ok: true };
  });
}

export function freeContainers(ship: Row) {
  const { capacity, occupied } = shipView(ship);
  return Math.max(0, capacity - occupied);
}

export function acceptTrip(pool: pg.Pool, player: string, id: string, ship: string) {
  return transaction(pool, async (c) => {
    const { now } = await tripFor(c, player, id, 'accept', ship);
    const { rows: [hull] } = await c.query(
      `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND hull_category NOT IN ('probe','personal')
        AND status IN ('idle','transit','hovering','docked') AND follow_ship_id IS NULL FOR UPDATE`, [ship, player],
    );
    if (!hull) missing(notices.chooseOneAvailableVessels);
    requireLiveCrew(hull, now);
    if (!freeContainers(hull)) unavailable(notices.chooseVesselFreeContainers);
    await assertMovable(c, 'ship', ship);
    const until = deadline(now, rules.BOURSE_LOAD_HOURS);
    await c.query(
      'UPDATE bourse_trips SET carrier_id=$2,reserved_ship_id=$3,load_until=$4 WHERE id=$1',
      [id, player, ship, until],
    );
    await enqueue(c, 'bourse_load_window', until, { tripId: id, shipId: ship });
    return { ok: true, loadUntil: until.toISOString() };
  });
}

/** Leave the unshipped remainder under its original reservation and clock.
 * The parcel's paid share rounds down, with every residual mT left at origin. */
async function split(c: Client, t: Row, amount: number) {
  const id = randomUUID();
  let bond = 0;
  if (Number(t.owed_mt)) {
    const prior = await readLedger(c, t.body_id, t.resource);
    const result = rules.splitBourseLien(prior, t.id, id, amount);
    bond = result.liens.find((l) => l.id === id)!.bondMt;
  }
  const share = (mt: string) => Number(BigInt(mt) * BigInt(amount) / BigInt(t.amount_mt));
  const reward = t.reward_mt ? share(t.reward_mt) : null;
  if (reward === 0) unavailable(notices.loadEnoughEarnLeastOne);
  // Fuel too small to share stays whole with the remainder.
  const fuel = t.reward_fuel_mt ? share(t.reward_fuel_mt) || null : null;
  const owed = Number(t.owed_mt) ? amount : 0;
  await c.query(
    `UPDATE bourse_trips SET amount_mt=amount_mt-$2,owed_mt=owed_mt-$3,bond_mt=bond_mt-$4,
      reward_mt=reward_mt-$5,reward_fuel_mt=reward_fuel_mt-$6 WHERE id=$1`,
    [t.id, amount, owed, bond, reward, fuel ?? (t.reward_fuel_mt ? 0 : null)],
  );
  await c.query(
    `INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,
         amount_mt,owed_mt,bond_mt,created_at,due_at,reward_body_id,reward_resource,reward_mt,carrier_id,
         reward_fuel,reward_fuel_mt)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [id, t.body_id, t.player_id, t.resource, t.from_body_id, t.to_body_id, amount, owed, bond,
      t.created_at, t.due_at, t.reward_body_id, t.reward_resource, reward, t.carrier_id,
      fuel && t.reward_fuel, fuel],
  );
  if (owed) await scheduleDelivery(c, id, t.due_at);
  return { id, reward, fuel };
}

export function loadTrip(pool: pg.Pool, player: string, id: string, ship: string, amount: number) {
  return transaction(pool, async (c) => {
    const { t, now } = await tripFor(c, player, id, 'load', ship);
    if (t.reward_mt ? (t.carrier_id !== player || t.reserved_ship_id !== ship) : t.player_id !== player) {
      forbidden(notices.selectedVesselNoLoadingMandate);
    }
    const hull = await lockShip(c, t.from_body_id, player, ship, true);
    if (['personal','probe'].includes(hull.hull_category) || hull.follow_ship_id || hull.installing_item) {
      unavailable(notices.selectCrewedIndependentVessel);
    }
    await assertMovable(c, 'ship', ship);
    await assertShipFree(c, ship);
    requireLiveCrew(hull, now);
    await requireCrewForFlight(c, hull, now);
    const containers = rules.bourseContainers(amount);
    if (amount > Number(t.amount_mt) || containers > freeContainers(hull)) {
      unavailable(notices.checkRemainingShipmentFreeContainers);
    }
    let parcel = {
      id, reward: t.reward_mt ? Number(t.reward_mt) : null,
      fuel: t.reward_fuel_mt ? Number(t.reward_fuel_mt) : null,
    };
    if (amount < Number(t.amount_mt)) parcel = await split(c, t, amount);
    else await c.query('UPDATE bourse_trips SET reserved_ship_id=NULL,load_until=NULL WHERE id=$1', [id]);
    // Delivery must remain unconditional. Authorize the carrier's reward
    // when the paid mandate becomes irrevocable, once per loaded parcel.
    if (parcel.reward) {
      await recordExchange(c, t.player_id, player, tonnes(parcel.reward + (parcel.fuel ?? 0)), 0, now);
    }
    await c.query(
      'INSERT INTO bourse_parcels(trip_id,ship_id,containers) VALUES($1,$2,$3)', [parcel.id, ship, containers],
    );
    return { ok: true, tripId: parcel.id };
  });
}

export function deliverTrip(pool: pg.Pool, player: string, id: string) {
  return transaction(pool, async (c) => {
    const { t, now } = await tripFor(c, player, id, 'deliver');
    if (!t.ship_id) unavailable(notices.loadShipmentFirst);
    const hull = await lockShip(c, t.to_body_id, t.carrier_id ?? t.player_id, t.ship_id, true);
    // The survival edge is authoritative even between worker passes.
    requireLiveCrew(hull, now);
    const owed = Number(t.owed_mt);
    if (owed) {
      const prior = await readLedger(c, t.body_id, t.resource);
      const posting = rules.deliverBourse(prior, id, owed);
      await saveAssets(c, prior, posting.ledger, now);
      for (const r of posting.released) await refund(c, r.depotId, r.playerId, t.resource, r.bondMt, now);
    }
    await releaseParcel(c, t, t.to_body_id, 'bourse_parcel', now);
    if (t.reward_mt) {
      await claim(c, t.to_body_id, t.carrier_id, t.reward_resource, Number(t.reward_mt), 'bourse_freight', now);
    }
    if (t.reward_fuel_mt) {
      await claim(c, t.to_body_id, t.carrier_id, t.reward_fuel, Number(t.reward_fuel_mt), 'bourse_freight', now);
    }
    await c.query('DELETE FROM bourse_trips WHERE id=$1', [id]);
    return { ok: true };
  });
}
