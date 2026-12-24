/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import {
  bourseRules as rules, flightDrive, gateExitPoint, gateTollMult, isExchangeResource, stargateExitOffset,
  type BourseBook, type BourseDesk, type BoursePlaceRow, type BourseQuoteRow, type BourseTrip,
  type PropulsionResource,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { isUnderSiege } from '../services/combatRules.js';
import { canUseTrade } from '../services/diplomacyAccess.js';
import {
  exchangeTransaction, iso, missing, ms, shipView, unavailable, type Row,
} from '../services/exchangeBase.js';
import { CommandError } from '../services/planets.js';
import { shipPosition } from '../services/ships.js';
import { checkGateAccess } from '../services/stargates.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { shipFuelState } from '../sim/shipDrain.js';
import { freeContainers, visibleOffer } from './freight.js';
import { activeOrders } from './orders.js';
import { giving, merchant, stockAt, visibleWorld } from './storage.js';

type Client = pg.PoolClient;
const fee = (own: boolean) => own ? 0 : rules.BOURSE_HOUSE_BP;
const when = (date: Date | null) => date ? iso(date) : null;

async function known(c: Client, player: string): Promise<Row[]> {
  const { rows } = await c.query(
    `SELECT b.*,p.is_open FROM bodies b LEFT JOIN bourse_places p ON p.body_id=b.id
     WHERE b.body_type='planet' AND (b.config->>'annihilated') IS DISTINCT FROM 'true'
       AND (b.owner_id=$1 OR (p.body_id IS NOT NULL AND EXISTS (
         SELECT FROM bourse_visits v WHERE v.body_id=b.id AND v.player_id=$1)))
     ORDER BY b.name,b.id`, [player],
  );
  return rows;
}

async function placeRow(c: Client, player: string, w: Row): Promise<BoursePlaceRow> {
  const own = w.owner_id === player;
  const enabled = await merchant(c, w) && await worldMode(c, w.id) === 'active';
  const open = !!w.is_open && enabled;
  return { bodyId: w.id, name: w.name, own, open, suspended: w.is_open !== null && !open,
    canOpen: own && enabled && !open && !await isUnderSiege(c, w.id), x: Number(w.x), y: Number(w.y) };
}

async function manifest(c: Client, player: string, now: number): Promise<Pick<BourseDesk, 'trips' | 'carrierOffers'>> {
  const { rows } = await c.query(
    `SELECT t.*,p.ship_id,origin.name AS origin,dest.name AS destination
     FROM bourse_trips t JOIN bodies origin ON origin.id=t.from_body_id JOIN bodies dest ON dest.id=t.to_body_id
     LEFT JOIN bourse_parcels p ON p.trip_id=t.id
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
      shipId: pilot ? t.ship_id ?? reserved : null,
      reward: t.reward_mt ? { resource: t.reward_resource, mT: Number(t.reward_mt) } : null,
    };
    (mine || pilot ? trips : carrierOffers).push(trip);
  }
  return { trips, carrierOffers };
}

async function portfolio(c: Client, player: string, now: number): Promise<Pick<BourseDesk, 'orders' | 'positions'>> {
  const { rows: orders } = await c.query(
    `SELECT o.*,b.name FROM bourse_orders o JOIN bodies b ON b.id=o.body_id
     WHERE o.player_id=$1 AND o.expires_at>$2 ORDER BY o.placed_at,o.id`, [player, new Date(now)],
  );
  const { rows: positions } = await c.query(
    `SELECT pos.*,b.name,coalesce(v.amount_mt,0) AS vault,coalesce(held.reserved,0) AS reserved
     FROM bourse_positions pos JOIN bodies b ON b.id=pos.body_id
     LEFT JOIN bourse_vault v USING (body_id,resource)
     LEFT JOIN LATERAL (
       SELECT sum(locked_mt) AS reserved FROM bourse_orders o
       WHERE o.depot_body_id IS NULL AND o.body_id=pos.body_id AND o.player_id=pos.player_id
         AND o.expires_at>$2 AND CASE o.side WHEN 'sell' THEN o.base ELSE o.quote END=pos.resource
     ) held ON true WHERE pos.player_id=$1 ORDER BY b.name,pos.body_id,pos.resource`, [player, new Date(now)],
  );
  return {
    orders: orders.map((o) => ({
      id: o.id, bodyId: o.body_id, place: o.name, side: o.side, give: giving(o),
      get: o.side === 'sell' ? o.quote : o.base, price: Number(o.price),
      openMt: Number(o.open_mt), filledMt: Number(o.filled_mt), expiresAt: iso(o.expires_at),
      depot: o.depot_body_id ? { kind: 'world', bodyId: o.depot_body_id } : { kind: 'title' },
      lockedMt: Number(o.locked_mt), bondMt: Number(o.bond_mt),
    })),
    positions: positions.map((p) => ({
      bodyId: p.body_id, place: p.name, resource: p.resource, mT: Number(p.amount_mt),
      onSiteMt: Math.max(0, Math.min(Number(p.amount_mt) - Number(p.reserved), Number(p.vault))),
      dueAt: when(p.due_at), depotBodyId: p.depot_body_id,
      lockedMt: Number(p.locked_mt) + Number(p.reserved), bondMt: Number(p.bond_mt),
    })),
  };
}

export function bourseDesk(pool: pg.Pool, player: string): Promise<BourseDesk> {
  return exchangeTransaction(pool, async (c) => {
    const now = Date.now();
    const worlds = await known(c, player);
    const places: BoursePlaceRow[] = [], depots: BourseDesk['depots'] = [];
    for (const world of worlds) {
      const row = await placeRow(c, player, world);
      places.push(row);
      if (!row.own || await worldMode(c, world.id) !== 'active') continue;
      const { freeMt, held, sharePct } = await stockAt(c, world, now);
      const stock: Record<string, number> = { ...freeMt };
      for (const [resource, value] of Object.entries(held)) stock[resource] = (stock[resource] ?? 0) + value;
      for (const resource of Object.keys(stock)) sharePct[resource] ??= rules.BOURSE_DEFAULT_SHARE_PCT;
      depots.push({ bodyId: world.id, name: world.name, stock, free: { ...freeMt }, sharePct });
    }
    const { rows: fleet } = await c.query(
      `SELECT * FROM ships WHERE owner_id=$1 AND hull_category NOT IN ('probe','personal')
       AND status IN ('docked','hovering','idle','transit') AND follow_ship_id IS NULL ORDER BY name,id`, [player],
    );
    const ships = fleet.map((s) => ({
      id: s.id, name: s.name, bodyId: s.status === 'docked' ? s.docked_body_id
        : s.status === 'hovering' ? s.hover_body_id : null, freeContainers: freeContainers(s),
    }));
    return { places, depots, ships, ...await portfolio(c, player, now), ...await manifest(c, player, now),
      serverNow: iso(Date.now()), timeScale: config.TIME_SCALE };
  }, true);
}

async function lastTrades(c: Client, bodies: string[], pair: rules.BoursePair) {
  const { rows } = await c.query(
    `SELECT DISTINCT ON (body_id) body_id,price,traded_at FROM bourse_trades
      WHERE body_id=ANY($1::uuid[]) AND base=$2 AND quote=$3 ORDER BY body_id,traded_at DESC,id DESC`,
    [bodies, pair.base, pair.quote],
  );
  return new Map<string, rules.BourseLast>(rows.map((r) => [r.body_id, {
    base: pair.base, quote: pair.quote, placeId: r.body_id, maturityMs: null,
    priceMicros: Number(r.price), atMs: ms(r.traded_at),
  }]));
}

export function readBook(pool: pg.Pool, player: string, body: string, base: string, quote: string): Promise<BourseBook> {
  return exchangeTransaction(pool, async (c) => {
    const now = Date.now();
    const world = await visibleWorld(c, player, body);
    if (world.is_open == null && world.owner_id !== player) missing('Unknown exchange.');
    const pair = rules.boursePair(base, quote);
    if (!pair || pair.base !== base) unavailable('Select a canonical pair.');
    const prior = (await lastTrades(c, [body], pair)).get(body) ?? null;
    const enabled = world.is_open && await merchant(c, world) && await worldMode(c, body) === 'active';
    const orders = enabled ? await activeOrders(c, [body], pair, player, now) : [];
    const book = rules.bourseBook({ ...pair, placeId: body, maturityMs: null }, orders, prior, now);
    const { rows } = await c.query('SELECT resource,amount_mt FROM bourse_vault WHERE body_id=$1', [body]);
    const level = (r: rules.BourseLevel) => ({ price: r.priceMicros, mT: r.baseMt });
    return { bodyId: body, base, quote, bids: book.bids.map(level), asks: book.asks.map(level),
      last: book.last ? { price: book.last.priceMicros, at: iso(now - book.last.ageMs) } : null,
      vault: Object.fromEntries(rows.map((r) => [r.resource, Number(r.amount_mt)])), feeBp: fee(world.owner_id === player) };
  }, true);
}

/** Estimate a direct return or a usable gate connecting these very ports.
 * Both exit approaches use the shared dispersion model. No unseen stop,
 * field bonus, assumed refill or speculative change in cargo is quoted. */
async function passage(c: Client, ship: Row, target: Row, now: number): Promise<rules.BourseTrip | null> {
  const view = shipView(ship, now);
  const drive = flightDrive({
    hullCategory: ship.hull_category, hullSize: ship.hull_size, upgrades: ship.upgrades ?? {},
    containers: view.capacity, used: view.occupied, accessories: ship.accessories ?? [], conversions: ship.conversions ?? {},
  }, now, false);
  if (!drive) return null;
  const origin = shipPosition(ship as Parameters<typeof shipPosition>[0], now);
  const dest = { x: Number(target.x), y: Number(target.y) };
  let there = Math.hypot(origin.x - dest.x, origin.y - dest.y), back = there;
  const tolls: rules.BourseGoods[] = [];
  const home = ship.docked_body_id ?? ship.hover_body_id;
  if (home && home !== target.id) {
    const { rows: [gate] } = await c.query(
      `SELECT g.*,b.owner_id AS home_owner FROM stargates g JOIN bodies b ON b.id=$1
        WHERE g.status='active' AND b.owner_id IS NOT NULL AND
         ((g.a_body_id=$1 AND g.b_body_id=$2) OR (g.a_body_id=$2 AND g.b_body_id=$1))`, [home, target.id],
    );
    if (gate) {
      const stakeholder = [gate.home_owner, target.owner_id].includes(ship.owner_id);
      let allowed = true;
      if (!stakeholder) {
        try {
          await checkGateAccess(c, ship.owner_id, gate, home, target.id);
        } catch (error) {
          if (!(error instanceof CommandError) || error.code !== 'forbidden') throw error;
          allowed = false;
        }
      }
      const toll = stakeholder ? 0 : Number(gate.toll_amount ?? 0) * gateTollMult(ship.accessories ?? []);
      if (toll && await worldMode(c, home) === 'sealed') allowed = false;
      if (allowed) {
        const approach = (at: number, point: { x: number; y: number }) => {
          const exit = gateExitPoint(point, stargateExitOffset(ship.id, Math.floor(at / config.TICK_MS)));
          return Math.hypot(point.x - exit.x, point.y - exit.y);
        };
        const out = approach(now, dest);
        const inward = approach(now + Math.ceil(gameDaysToRealMs(out / drive.speed, config.TIME_SCALE)), origin);
        if (out + inward < there + back) {
          there = out;
          back = inward;
          if (toll && isExchangeResource(gate.toll_resource)) {
            tolls.push({ resource: gate.toll_resource, amountMt: Math.round(toll * 2 * rules.BOURSE_MT_PER_T) });
          }
        }
      }
    }
  }
  const distance = there + back;
  return {
    distanceMilliPc: Math.round(distance * 1_000), durationMilliDays: Math.round((there / drive.speed + back / drive.ordinarySpeed) * 1_000),
    fuel: { resource: `fuel_${shipFuelState(ship).type}` as PropulsionResource,
      amountMt: Math.round(distance * drive.burnPerPc * rules.BOURSE_MT_PER_T) }, tolls,
  };
}

export function comparePlaces(pool: pg.Pool, viewer: string, give: string, get: string, amount: number, shipId?: string) {
  return exchangeTransaction(pool, async (c) => {
    const now = Date.now();
    const pair = rules.boursePair(give, get);
    if (!pair) unavailable('Choose two different exchange resources.');
    const ship = shipId && (await c.query(
      `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND hull_category NOT IN ('personal','probe')
       AND status IN ('docked','hovering','idle','transit') AND follow_ship_id IS NULL`, [shipId, viewer],
    )).rows[0];
    if (shipId && !ship) missing('No such vessel.');
    const worlds = new Map<string, Row>();
    for (const w of await known(c, viewer)) {
      if (w.is_open && await merchant(c, w) && await worldMode(c, w.id) === 'active' &&
          await canUseTrade(c, w.id, viewer, 'correspondence')) worlds.set(w.id, w);
    }
    const ids = [...worlds.keys()];
    const orders = await activeOrders(c, ids, pair, viewer, now);
    const last = await lastTrades(c, ids, pair);
    const places: rules.BoursePlace[] = [];
    for (const [placeId, world] of worlds) {
      places.push({ placeId, ownerId: world.owner_id, visited: true, open: true,
        orders: orders.filter((o) => o.placeId === placeId), last: last.get(placeId) ?? null,
        trip: ship ? await passage(c, ship, world, now) : null });
    }
    const rows = rules.compareBoursePlaces({
      ...pair, baseMt: amount, playerId: viewer, maturityMs: null, atMs: now,
    }, places).map((r): BourseQuoteRow => {
      const w = worlds.get(r.placeId)!;
      return {
        bodyId: r.placeId, place: w.name, averagePrice: r.averageMicros, executableMt: r.baseMt, feeBp: fee(w.owner_id === viewer),
        last: r.last ? { price: r.last.priceMicros, at: iso(now - r.last.ageMs) } : null,
        trip: r.trip ? { distancePc: r.trip.distanceMilliPc / 1_000, days: r.trip.durationMilliDays / 1_000,
          fuelU: r.trip.fuel.amountMt / rules.BOURSE_MT_PER_T, fuelType: r.trip.fuel.resource.slice('fuel_'.length),
          tolls: Object.fromEntries(r.trip.tolls.map((t) => [t.resource, t.amountMt])) } : null,
      };
    });
    return { rows };
  }, true);
}
