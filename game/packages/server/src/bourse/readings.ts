/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import {
  bourseRules as rules, flightDrive, planTrip, gateExitPoint, gateTollMult, isExchangeResource, ROLE_TO_ARCHETYPE, stargateExitOffset,
  type BourseBook, type BourseDesk, type BoursePlaceRow, type BourseQuoteRow, type BourseTrip,
  type PropulsionResource,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { isExcluded } from '../services/diplomacyAccess.js';
import {
  exchangeTransaction, iso, missing, ms, shipView, unavailable, type Row,
} from '../services/exchangeBase.js';
import { shipPosition } from '../services/ships.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { shipFuelState } from '../sim/shipDrain.js';
import { freeContainers, visibleOffer } from './freight.js';
import { datedBooks } from './forwards.js';
import { optionRow } from './optionLedger.js';
import { activeOrders } from './orders.js';
import { giving, instant, inventories, keptReserves, merchant, visibleWorld } from './storage.js';

type Client = pg.PoolClient;
const fee = (own: boolean) => own ? 0 : rules.BOURSE_HOUSE_BP;
const when = (date: Date | null) => date ? iso(date) : null;

const merchantRoles = Object.keys(ROLE_TO_ARCHETYPE).filter(
  (role) => ROLE_TO_ARCHETYPE[role as keyof typeof ROLE_TO_ARCHETYPE] === 'mercantile',
);

/** Batch the read-only projection of governingArchetypes, worldMode and
 * correspondence access. Commands recheck the authoritative services under lock. */
async function known(c: Client, player: string): Promise<Row[]> {
  const { rows } = await c.query(
    `WITH visible AS (
       SELECT id FROM bodies WHERE owner_id=$1 AND body_type='planet'
       UNION SELECT p.body_id FROM bourse_visits v JOIN bourse_places p USING(body_id) WHERE v.player_id=$1
     )
     SELECT b.id,b.name,b.x,b.y,b.owner_id,p.is_open,b.climate,b.population,b.pop_children,b.pop_seniors,b.peoples,
       b.owner_id IS NOT NULL AND NOT b.awaiting_founders AND (
         EXISTS (SELECT FROM npcs n WHERE n.bound_host_type='planet' AND n.bound_host_id=b.id
                 AND n.role::text=ANY($2::text[]))
         OR EXISTS (SELECT FROM ships s JOIN players a ON a.id=s.owner_id
                   WHERE s.hull_category='personal' AND s.docked_body_id=b.id
                     AND s.owner_id=b.owner_id AND a.politics='mercantile')) AS governed,
       NOT EXISTS (SELECT FROM custody_receipts r WHERE r.kind='world' AND r.subject_id=b.id
                   AND r.phase IN ('packing','sealed')) AS active,
       EXISTS (SELECT FROM combat_engagements e WHERE e.body_id=b.id) AS besieged,
       b.owner_id=$1 OR (NOT coalesce(permit.banned,false) AND war.player_a IS NULL) AS can_trade
     FROM visible v JOIN bodies b ON b.id=v.id LEFT JOIN bourse_places p ON p.body_id=b.id
     LEFT JOIN planet_permits permit ON permit.body_id=b.id AND permit.guest_id=$1
     LEFT JOIN hostilities war ON war.player_a=LEAST(b.owner_id,$1::uuid) AND war.player_b=GREATEST(b.owner_id,$1::uuid)
     WHERE b.body_type='planet' AND (b.config->>'annihilated') IS DISTINCT FROM 'true'
     ORDER BY b.name,b.id`, [player, merchantRoles],
  );
  return rows;
}

function placeRow(player: string, w: Row): BoursePlaceRow {
  const own = w.owner_id === player;
  const enabled = w.governed && w.active;
  const open = !!w.is_open && enabled;
  return { bodyId: w.id, name: w.name, own, open, suspended: w.is_open !== null && !open,
    canOpen: own && enabled && !open && !w.besieged, x: Number(w.x), y: Number(w.y) };
}

async function manifest(c: Client, player: string, now: number): Promise<Pick<BourseDesk, 'trips' | 'carrierOffers'>> {
  const { rows } = await c.query(
    `SELECT t.*,p.ship_id,origin.name AS origin,dest.name AS destination,
       COALESCE((s.status='docked' AND s.docked_body_id=t.to_body_id)
             OR (s.status='hovering' AND s.hover_body_id=t.to_body_id), false) AS at_destination
     FROM bourse_trips t JOIN bodies origin ON origin.id=t.from_body_id JOIN bodies dest ON dest.id=t.to_body_id
     LEFT JOIN bourse_parcels p ON p.trip_id=t.id
     LEFT JOIN ships s ON s.id=p.ship_id AND s.owner_id=COALESCE(t.carrier_id,t.player_id)
     WHERE t.player_id=$1 OR (t.carrier_id=$1 AND (t.load_until IS NULL OR t.load_until>$2))
        OR (${visibleOffer('$2')})
     ORDER BY t.due_at,t.created_at,t.id`, [player, new Date(now)],
  );
  const trips: BourseTrip[] = [], carrierOffers: BourseTrip[] = [];
  for (const t of rows) {
    const mine = t.player_id === player;
    const expired = t.load_until && ms(t.load_until) <= now;
    const reserved = expired ? null : t.reserved_ship_id;
    const pilot = (expired ? t.player_id : t.carrier_id ?? t.player_id) === player;
    const trip: BourseTrip = {
      id: t.id, resource: t.resource, mT: Number(t.amount_mt), dueAt: when(t.due_at),
      containers: rules.bourseContainers(Number(t.amount_mt)), mine,
      from: { bodyId: t.from_body_id, name: t.origin }, to: { bodyId: t.to_body_id, name: t.destination },
      status: t.ship_id ? 'aboard' : reserved ? 'accepted' : t.reward_mt ? 'offered' : 'ready',
      atDestination: t.at_destination, shipId: pilot ? t.ship_id ?? reserved : null,
      reward: t.reward_mt ? { resource: t.reward_resource, mT: Number(t.reward_mt) } : null,
      ...(t.reward_fuel_mt && { rewardFuel: { resource: t.reward_fuel, mT: Number(t.reward_fuel_mt) } }),
    };
    (mine || pilot ? trips : carrierOffers).push(trip);
  }
  return { trips, carrierOffers };
}

async function portfolio(c: Client, player: string, now: number): Promise<Pick<BourseDesk, 'orders' | 'positions' | 'options'>> {
  const { rows: orders } = await c.query(
    `SELECT o.*,b.name FROM bourse_orders o JOIN bodies b ON b.id=o.body_id
     WHERE o.player_id=$1 AND o.expires_at>$2 ORDER BY o.placed_at,o.id`, [player, new Date(now)],
  );
  const { rows: options } = await c.query(
    `SELECT * FROM bourse_options WHERE (writer_id=$1 OR holder_id=$1)
       AND (expires_at>$2 OR exercise_at IS NOT NULL) ORDER BY expires_at,id`, [player, new Date(now)],
  );
  const { rows: positions } = await c.query(
    `SELECT pos.*,b.name,coalesce(v.amount_mt,0) AS vault,coalesce(held.reserved,0) AS reserved,
       (SELECT min(series.days) FROM bourse_series series
         WHERE series.body_id=pos.body_id AND series.maturity_at=pos.maturity_at) AS tenor
     FROM bourse_positions pos JOIN bodies b ON b.id=pos.body_id
     LEFT JOIN bourse_vault v ON v.body_id=pos.body_id AND v.resource=pos.resource
       AND v.maturity_at IS NOT DISTINCT FROM pos.maturity_at
     LEFT JOIN LATERAL (
       SELECT sum(locked_mt) AS reserved FROM bourse_orders o
       WHERE o.depot_body_id IS NULL AND o.body_id=pos.body_id AND o.player_id=pos.player_id
         AND o.maturity_at IS NOT DISTINCT FROM pos.maturity_at
         AND o.expires_at>$2 AND CASE o.side WHEN 'sell' THEN o.base ELSE o.quote END=pos.resource
     ) held ON true WHERE pos.player_id=$1 ORDER BY b.name,pos.body_id,pos.resource,pos.maturity_at NULLS FIRST`, [player, new Date(now)],
  );
  return {
    options: options.map((o) => optionRow(o, player, true)),
    orders: orders.map((o) => ({
      maturityAt: when(o.maturity_at),
      id: o.id, bodyId: o.body_id, place: o.name, side: o.side, give: giving(o),
      get: o.side === 'sell' ? o.quote : o.base, price: Number(o.price),
      openMt: Number(o.open_mt), filledMt: Number(o.filled_mt), expiresAt: iso(o.expires_at),
      depot: o.depot_body_id ? { kind: 'world', bodyId: o.depot_body_id } : { kind: 'title' },
      lockedMt: Number(o.locked_mt), bondMt: Number(o.bond_mt),
    })),
    positions: positions.map((p) => ({
      bodyId: p.body_id, place: p.name, resource: p.resource, mT: Number(p.amount_mt),
      maturityAt: when(p.maturity_at), ...(p.tenor ? {termDays: p.tenor} : {}),
      onSiteMt: p.maturity_at ? 0 : Math.max(0, Math.min(Number(p.amount_mt) - Number(p.reserved), Number(p.vault))),
      dueAt: when(p.due_at), depotBodyId: p.depot_body_id,
      lockedMt: Number(p.locked_mt) + Number(p.reserved), bondMt: Number(p.bond_mt),
    })),
  };
}

export function bourseDesk(pool: pg.Pool, player: string): Promise<BourseDesk> {
  return exchangeTransaction(pool, async (c) => {
    const now = gameNow();
    const worlds = await known(c, player);
    const places: BoursePlaceRow[] = [], depots: BourseDesk['depots'] = [];
    const owned = worlds.filter((w) => w.owner_id === player && w.active).map((w) => w.id);
    const stocks = await inventories(c, owned, player, now);
    for (const world of worlds) {
      places.push(placeRow(player, world));
      const inventory = stocks.get(world.id);
      if (!inventory) continue;
      const { freeMt, held, sharePct } = inventory;
      const stock: Record<string, number> = { ...freeMt };
      for (const [resource, value] of Object.entries(held)) stock[resource] = (stock[resource] ?? 0) + value;
      for (const resource of Object.keys(stock)) sharePct[resource] ??= rules.BOURSE_DEFAULT_SHARE_PCT;
      depots.push({ bodyId: world.id, name: world.name, stock, free: { ...freeMt }, sharePct, keeps: keptReserves(world) });
    }
    const { rows: fleet } = await c.query(
      `SELECT * FROM ships WHERE owner_id=$1 AND hull_category NOT IN ('probe','personal')
       AND status IN ('docked','hovering','idle','transit') AND follow_ship_id IS NULL ORDER BY name,id`, [player],
    );
    const ships = fleet.map((s) => ({
      id: s.id, name: s.name, ...(s.issued_name && { issuedName: s.issued_name }), bodyId: s.status === 'docked' ? s.docked_body_id
        : s.status === 'hovering' ? s.hover_body_id : null, freeContainers: freeContainers(s),
    }));
    return { places, depots, ships, ...await portfolio(c, player, now), ...await manifest(c, player, now),
      serverNow: iso(gameNow()), timeScale: config.TIME_SCALE };
  }, true);
}

async function lastTrades(c: Client, bodies: string[], pair: rules.BoursePair, dates: ReadonlyMap<string, number>) {
  const { rows } = await c.query(
    `SELECT w.body_id,w.at_date AS maturity_at,t.price,t.traded_at FROM unnest($1::uuid[],$4::timestamptz[]) w(body_id,at_date)
     CROSS JOIN LATERAL (
       SELECT price,traded_at FROM bourse_trades WHERE body_id=w.body_id AND base=$2 AND quote=$3 AND maturity_at IS NOT DISTINCT FROM w.at_date
       ORDER BY traded_at DESC,id DESC LIMIT 1
     ) t`,
    [bodies, pair.base, pair.quote, bodies.map((id) => instant(dates.get(id) ?? null))],
  );
  return new Map<string, rules.BourseLast>(rows.map((r) => [r.body_id, {
    base: pair.base, quote: pair.quote, placeId: r.body_id, maturityMs: r.maturity_at ? ms(r.maturity_at) : null,
    priceMicros: Number(r.price), atMs: ms(r.traded_at),
  }]));
}

async function listedOptions(c: Client, player: string, body: string, pair: rules.BoursePair, now: number) {
  const { rows } = await c.query(
    `SELECT o.* FROM bourse_options o JOIN bodies b ON b.id=o.body_id
     WHERE o.body_id=$1 AND o.base=$2 AND o.quote=$3 AND o.expires_at>$4 AND o.listed
       AND NOT EXISTS (SELECT FROM planet_permits p WHERE p.body_id=o.body_id AND p.banned
         AND p.guest_id=coalesce(o.holder_id,o.writer_id))
       AND NOT EXISTS (SELECT FROM hostilities h
         WHERE (h.player_a=LEAST(coalesce(o.holder_id,o.writer_id),b.owner_id)
            AND h.player_b=GREATEST(coalesce(o.holder_id,o.writer_id),b.owner_id)))
     ORDER BY o.expires_at,o.kind,o.strike,o.id`, [body, pair.base, pair.quote, new Date(now)],
  );
  return rows.map((row) => optionRow(row, player, false));
}

export function readBook(
  pool: pg.Pool, player: string, body: string, base: string, quote: string, termDays?: rules.BourseTermDays,
): Promise<BourseBook> {
  return exchangeTransaction(pool, async (c) => {
    const now = gameNow();
    const world = await visibleWorld(c, player, body);
    if (world.is_open == null && world.owner_id !== player) missing(notices.unknownExchange);
    const pair = rules.boursePair(base, quote);
    if (!pair || pair.base !== base) unavailable(notices.selectCanonicalPair);
    const dates = await datedBooks(c, [body], termDays, now);
    const maturityMs = dates.get(body) ?? null;
    const active = termDays === undefined || maturityMs !== null;
    const prior = active ? (await lastTrades(c, [body], pair, dates)).get(body) ?? null : null;
    const enabled = world.is_open && await merchant(c, world) && await worldMode(c, body) === 'active';
    // Public depth must not identify an author through a reader's private
    // hostility list. Quotes and signing still enforce bilateral exclusions.
    const orders = enabled && active ? await activeOrders(c, [body], pair, world.owner_id, now, dates) : [];
    const book = rules.bourseBook({ ...pair, placeId: body, maturityMs }, orders, prior, now);
    const { rows } = await c.query(
      `SELECT resource,amount_mt FROM bourse_vault
       WHERE body_id=$1 AND maturity_at IS NOT DISTINCT FROM $2::timestamptz AND $3`,
      [body, instant(maturityMs), active],
    );
    const options = enabled && termDays === undefined ? await listedOptions(c, player, body, pair, now) : [];
    const level = (r: rules.BourseLevel) => ({ price: r.priceMicros, mT: r.baseMt });
    return { bodyId: body, base, quote, bids: book.bids.map(level), asks: book.asks.map(level),
      maturityAt: when(instant(maturityMs)), options,
      last: book.last ? { price: book.last.priceMicros, at: iso(now - book.last.ageMs) } : null,
      vault: Object.fromEntries(rows.map((r) => [r.resource, Number(r.amount_mt)])), feeBp: fee(world.owner_id === player) };
  }, true);
}

/** Every destination here already passed the visitor's ban and war checks.
 * Check the single origin once, retaining the gate's endpoint exemptions. */
async function passages(c: Client, ship: Row, targets: Map<string, Row>) {
  const gates = new Map<string, Row>();
  const home = ship.docked_body_id ?? ship.hover_body_id;
  if (!home || !targets.size) return gates;
  const { rows } = await c.query(
    `SELECT g.*,b.owner_id AS home_owner,permit.gate_id IS NOT NULL AS admitted,
            CASE WHEN g.a_body_id=$1 THEN g.b_body_id ELSE g.a_body_id END AS destination
     FROM stargates g JOIN bodies b ON b.id=$1
     LEFT JOIN gate_permits permit ON permit.gate_id=g.id AND permit.guest_id=$3
     WHERE g.status='active' AND b.owner_id IS NOT NULL AND
       ((g.a_body_id=$1 AND g.b_body_id=ANY($2::uuid[])) OR (g.b_body_id=$1 AND g.a_body_id=ANY($2::uuid[])))
     ORDER BY g.id`, [home, [...targets.keys()], ship.owner_id],
  );
  if (!rows.length) return gates;
  const excluded = await isExcluded(c, home, ship.owner_id);
  const sealed = await worldMode(c, home) === 'sealed';
  for (const gate of rows) {
    const target = targets.get(gate.destination)!;
    const stakeholder = [gate.home_owner, target.owner_id].includes(ship.owner_id);
    if (!stakeholder && (excluded || (gate.restricted && !gate.admitted) || (sealed && Number(gate.toll_amount)))) continue;
    gates.set(target.id, { ...gate, toll_amount: stakeholder ? 0 : gate.toll_amount });
  }
  return gates;
}

/** Estimate a direct return or a usable gate connecting these very ports.
 * Both exit approaches use the shared dispersion model. No unseen stop,
 * field bonus, assumed refill or speculative change in cargo is quoted. */
function passage(ship: Row, target: Row, now: number, gate?: Row): rules.BourseTrip | null {
  const view = shipView(ship, now);
  const drive = flightDrive({
    hullCategory: ship.hull_category, hullSize: ship.hull_size, engineType: ship.engine_type ?? null, upgrades: ship.upgrades ?? {},
    containers: view.capacity, used: view.occupied, accessories: ship.accessories ?? [], conversions: ship.conversions ?? {},
  }, now, false, gameDaysToRealMs(1, config.TIME_SCALE));
  if (!drive) return null;
  const origin = shipPosition(ship as Parameters<typeof shipPosition>[0], now);
  const dest = { x: Number(target.x), y: Number(target.y) };
  let there = Math.hypot(origin.x - dest.x, origin.y - dest.y), back = there;
  const tolls: rules.BourseGoods[] = [];
  if (gate) {
    const toll = Number(gate.toll_amount ?? 0) * gateTollMult(ship.accessories ?? []);
    const approach = (at: number, point: { x: number; y: number }) => {
      const exit = gateExitPoint(point, stargateExitOffset(ship.id, Math.floor(at / config.TICK_MS)));
      return Math.hypot(point.x - exit.x, point.y - exit.y);
    };
    const out = approach(now, dest);
    const inward = approach(now + Math.ceil(gameDaysToRealMs(planTrip(out, drive.paces).days, config.TIME_SCALE)), origin);
    if (out + inward < there + back) {
      there = out;
      back = inward;
      if (toll && isExchangeResource(gate.toll_resource)) {
        tolls.push({ resource: gate.toll_resource, amountMt: Math.round(toll * 2 * rules.BOURSE_MT_PER_T) });
      }
    }
  }
  const distance = there + back;
  return {
    distanceMilliPc: Math.round(distance * 1_000), durationMilliDays: Math.round((planTrip(there, drive.paces).days + back / drive.ordinarySpeed) * 1_000),
    fuel: { resource: `fuel_${shipFuelState(ship).type}` as PropulsionResource,
      amountMt: Math.round(distance * drive.burnPerPc * rules.BOURSE_MT_PER_T) }, tolls,
  };
}

export function comparePlaces(
  pool: pg.Pool, viewer: string, give: string, get: string, amount: number,
  shipId?: string, termDays?: rules.BourseTermDays,
) {
  return exchangeTransaction(pool, async (c) => {
    const now = gameNow();
    const pair = rules.boursePair(give, get);
    if (!pair) unavailable(notices.chooseTwoDifferentExchangeResources);
    const ship = shipId && (await c.query(
      `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND hull_category NOT IN ('personal','probe')
       AND status IN ('docked','hovering','idle','transit') AND follow_ship_id IS NULL`, [shipId, viewer],
    )).rows[0];
    if (shipId && !ship) missing(notices.noVessel);
    const worlds = new Map<string, Row>();
    for (const w of await known(c, viewer)) {
      if (w.is_open && w.governed && w.active && w.can_trade && !w.besieged) worlds.set(w.id, w);
    }
    const ids = [...worlds.keys()];
    const dates = await datedBooks(c, ids, termDays, now);
    const active = termDays === undefined ? ids : [...dates.keys()];
    const byPlace = new Map<string, rules.BourseOrder[]>(ids.map((id) => [id, []]));
    for (const order of await activeOrders(c, active, pair, viewer, now, dates)) byPlace.get(order.placeId)!.push(order);
    const gates = ship ? await passages(c, ship, worlds) : null;
    const last = await lastTrades(c, active, pair, dates);
    const places: rules.BoursePlace[] = [];
    for (const [placeId, world] of worlds) {
      places.push({ placeId, ownerId: world.owner_id, visited: true, open: true,
        orders: byPlace.get(placeId)!, last: last.get(placeId) ?? null,
        trip: ship ? passage(ship, world, now, gates?.get(placeId)) : null });
    }
    const rows = rules.compareBoursePlaces({
      ...pair, baseMt: amount, playerId: viewer, maturityMs: null, atMs: now,
    }, places, 'price', dates).map((r): BourseQuoteRow => {
      const w = worlds.get(r.placeId)!;
      return {
        maturityAt: when(instant(dates.get(r.placeId) ?? null)),
        bodyId: r.placeId, place: w.name, averagePrice: r.averageMicros, executableMt: r.baseMt,
        feeMt: r.feeMt, netMt: (pair.side === 'buy' ? r.baseMt : r.quoteMt) - r.feeMt, feeBp: r.feeBp,
        last: r.last ? { price: r.last.priceMicros, at: iso(now - r.last.ageMs) } : null,
        trip: r.trip ? { distancePc: r.trip.distanceMilliPc / 1_000, days: r.trip.durationMilliDays / 1_000,
          fuelU: r.trip.fuel.amountMt / rules.BOURSE_MT_PER_T, fuelType: r.trip.fuel.resource.slice('fuel_'.length),
          tolls: Object.fromEntries(r.trip.tolls.map((t) => [t.resource, t.amountMt])) } : null,
      };
    });
    return { rows };
  }, true);
}
