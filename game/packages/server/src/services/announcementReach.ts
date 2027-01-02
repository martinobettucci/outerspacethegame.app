/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 | docs/FLIGHT.md §§12, 24 | docs/GAME_BOOK.md §4 */
import { createHmac } from 'node:crypto';
import type pg from 'pg';
import {
  GRAVITY_SLING, MIN_FLIGHT_PC, SPATIAL_GRID_CELL_PC as grid, activeCrew, canReachEachOther,
  distancePc, flightDrive, fuelAndStores, hullRadar, radarRunning, samePosition, telescopeRangePc, watchOf,
  type Plot, type ReachFleet, type ReachShip, type SightCircle,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { cryoStasisActive, projectReserves, type ShipRow } from '../sim/shipDrain.js';
import { EXPOSED_HULL, hullPoint, hullRows } from './combatHulls.js';
import { holdBalance } from './combatStorage.js';
import { canonicalPair } from './comms.js';
import { batchProcessRunning } from './conversions.js';
import { contactTier, instruments } from './fleetRadar.js';
import { rateSql } from './serviceRates.js';

/** Same test as scopedContacts, restricted to the authors of this page.
 * A directly shared planet alone grants no radar. */
export async function knownAuthors(c: pg.PoolClient, reader: string, authors: string[], at: number) {
  const known = new Set<string>();
  if (!authors.length) return known;
  const scopes = await instruments(c, reader, at);
  if (!scopes.length) return known;
  const { rows } = await c.query<{ owner_id: string; x: number; y: number }>(
    "SELECT owner_id,x,y FROM bodies WHERE body_type='planet' AND owner_id=ANY($1::uuid[])", [authors],
  );
  for (const world of rows) if (contactTier(scopes, world) !== undefined) known.add(world.owner_id);
  const remaining = authors.filter(id => id !== reader && !known.has(id));
  if (remaining.length) {
    const ships = await hullRows(c, EXPOSED_HULL + ' AND s.owner_id=ANY($1::uuid[])', [remaining]);
    for (const ship of ships)
      if (contactTier(scopes, hullPoint(ship, at)) !== undefined) known.add(ship.owner_id);
  }
  return known;
}

/** [TUNE] A uniform error up to 5% either way. No date, notice or
 * direction in the draw. Only the server knows the universe seed. */
export function distanceFactor(a: string, b: string): number {
  const bits = createHmac('sha256', config.UNIVERSE_SEED)
    .update('announcement-distance/v1/' + canonicalPair(a, b).join('/')).digest().readUInt32BE();
  return 0.95 + 0.1 * (bits / 2 ** 32);
}

type Sky = { radar: SightCircle[]; fleets: ReachFleet[] };
type Body = Plot & { body_type: string };

/** Read the chart's indexed cells only around the relevant instruments.
 * Include the clearance band of bodies just outside a radar disc. */
async function obstacles(c: pg.PoolClient, scopes: SightCircle[]) {
  if (!scopes.length) return [];
  const { rows } = await c.query<Body>(
    `SELECT DISTINCT b.x,b.y,b.body_type FROM unnest($1::float8[],$2::float8[],$3::float8[]) AS s(x,y,r)
     CROSS JOIN LATERAL (
       SELECT x,y,body_type FROM bodies
        WHERE floor(x / ${grid}) BETWEEN floor((s.x-s.r)/${grid}) AND floor((s.x+s.r)/${grid})
          AND floor(y / ${grid}) BETWEEN floor((s.y-s.r)/${grid}) AND floor((s.y+s.r)/${grid})
          AND (x-s.x)^2 + (y-s.y)^2 <= s.r^2 OFFSET 0
     ) b`,
    [scopes.map(s => s.x), scopes.map(s => s.y), scopes.map(s => s.radius + MIN_FLIGHT_PC)],
  );
  return rows;
}

/** The review's fitted load, tank chemistry, crew and lazy reserves.
 * No stock from the port, no refuelling or repairs at the far end. */
function departure(ship: ShipRow, at: number, stars: Body[]): ReachShip | null {
  if (!['docked', 'idle', 'hovering'].includes(ship.status) || ship.hull_category === 'personal' ||
      ship.follow_ship_id || ship.line_course?.held || ship.operation_id || ship.engagement_id ||
      ship.anchored || ship.harvesting_star_id || ship.claiming_target_id || ship.installing_item ||
      ship.morphing_shield || ship.nox_work || ship.settlers > 0 ||
      cryoStasisActive(ship, at) || batchProcessRunning(ship, at)) return null;
  const fit = {
    ...holdBalance(ship), hullCategory: ship.hull_category, hullSize: ship.hull_size, engineType: ship.engine_type ?? null,
    accessories: ship.accessories ?? [], upgrades: ship.upgrades ?? {}, conversions: ship.conversions ?? {},
  };
  const inWindow = stars.some(star => distancePc(star, hullPoint(ship, at)) <= GRAVITY_SLING.windowPc);
  const drive = flightDrive(fit, at, inWindow, gameDaysToRealMs(1, config.TIME_SCALE));
  if (!drive) return null;
  const crew = watchOf(ship.members.map((n: { people: string }) => n.people));
  const aboard = projectReserves(ship, crew, at);
  const stores = fuelAndStores(fit, drive, { ...aboard, engineType: fit.engineType });
  // Travellers eat from the same stores but cannot take the controls.
  // If the officers need the Forged, their first stop ends the trip too.
  if (activeCrew(aboard.survival, crew) < stores.required) return null;
  const needsForged = crew.human + crew.vess < stores.required;
  const crewDays = needsForged ? stores.outlook?.next?.days ?? null : stores.crewDays;
  return { paces: drive.paces, ordinarySpeed: drive.ordinarySpeed, burnPerPc: drive.burnPerPc,
    usable: stores.usable, crewDays };
}

async function fleetSkies(c: pg.PoolClient, ids: string[], at: number) {
  const skies = new Map<string, Sky>(ids.map(id => [id, { radar: [], fleets: [] }]));
  // The two world sources of instruments(), grouped across the page.
  const { rows: worlds } = await c.query(
    `SELECT b.owner_id,b.x,b.y,coalesce(max(t.level),0)::int AS level,${rateSql('b','telescope')} AS rate
       FROM bodies b LEFT JOIN buildings t ON t.body_id=b.id AND t.key='telescope' AND t.status='active'
      WHERE b.owner_id=ANY($1::uuid[]) AND b.body_type='planet' GROUP BY b.id
     UNION ALL SELECT sh.guest_id,b.x,b.y,t.level,${rateSql('b','telescope')}
       FROM active_planet_shares sh JOIN bodies b ON b.id=sh.body_id JOIN buildings t ON t.id=sh.telescope_id
      WHERE sh.guest_id=ANY($1::uuid[]) AND sh.kind='telescope'`, [ids],
  );
  for (const world of worlds) skies.get(world.owner_id)!.radar.push({
    x: world.x, y: world.y, radius: telescopeRangePc(world.level, world.rate),
  });
  const ships = await hullRows(c, 's.owner_id=ANY($1::uuid[])', [ids]);
  for (const ship of ships) {
    if (!radarRunning(ship.status, ship.follow_ship_id) ||
        (ship.hull_category === 'personal' && ship.meeting_id)) continue;
    const radar = hullRadar({ hullCategory: ship.hull_category, probeLevel: ship.probe_level, accessories: ship.accessories });
    skies.get(ship.owner_id)!.radar.push({ ...hullPoint(ship, at), radius: radar.radiusPc });
  }
  // Match the fleet review, sale, custody and dock locks in one read.
  const { rows: roster } = await c.query(
    `SELECT s.id,m.formation_id,
        (EXISTS (SELECT FROM ship_programmes p WHERE p.ship_id=s.id)
         OR EXISTS (SELECT FROM fleet_passages f WHERE f.ship_id=s.id AND NOT f.released)
         OR EXISTS (SELECT FROM exchange_listings l WHERE l.asset_kind='ship' AND l.asset_id=s.id AND l.status='open')
         OR EXISTS (SELECT FROM custody_receipts r WHERE r.kind='ship' AND r.subject_id=s.id AND r.phase IN ('packing','sealed'))
         OR EXISTS (SELECT FROM combat_engagements e WHERE e.body_id=s.docked_body_id)) AS busy
       FROM ships s LEFT JOIN fleet_members m ON m.ship_id=s.id WHERE s.owner_id=ANY($1::uuid[])`, [ids],
  );
  const membership = new Map(roster.map(row => [row.id, row]));
  const groups = new Map<string, ShipRow[]>();
  for (const ship of ships) {
    const group = membership.get(ship.id)?.formation_id;
    const key = ship.owner_id + '/' + (group ? 'wing/' + group : 'solo/' + ship.id);
    const members = groups.get(key) ?? [];
    members.push(ship);
    groups.set(key, members);
  }
  const bodies = await obstacles(c, [...skies.values()].flatMap(s => s.radar));
  const stars = bodies.filter(b => b.body_type === 'star');
  for (const members of groups.values()) {
    const first = members[0]!;
    const sky = skies.get(first.owner_id)!;
    const origin = hullPoint(first, at);
    if (members.some(ship => membership.get(ship.id)?.busy || !samePosition(origin, hullPoint(ship, at)))) continue;
    const legs = members.map(ship => departure(ship, at, stars));
    if (legs.every(leg => leg !== null)) sky.fleets.push({ ...origin, ships: legs });
  }
  return { skies, bodies };
}

const pairs = `WITH pairs AS (
  SELECT LEAST($1::uuid,peer) AS a,GREATEST($1::uuid,peer) AS b,peer FROM unnest($2::uuid[]) AS v(peer)
)`;

/** The primary key is the lock. A racing read waits for the entire
 * transaction and obtains the committed boolean on its next statement.
 * A later day replaces the single row. A late old read cannot rewind it. */
export async function reachableAuthors(c: pg.PoolClient, reader: string, peers: string[], at: number) {
  if (!peers.length) return new Set<string>();
  const day = Math.floor(at / gameDaysToRealMs(1, config.TIME_SCALE));
  const { rows: claimed } = await c.query<{ peer: string }>(
    `${pairs} INSERT INTO announcement_reach (player_a,player_b,game_day,reachable)
     SELECT a,b,$3,false FROM pairs WHERE NOT EXISTS (
       SELECT FROM announcement_reach r WHERE r.player_a=a AND r.player_b=b AND r.game_day >= $3
     ) ORDER BY a,b
     ON CONFLICT (player_a,player_b) DO UPDATE SET game_day=EXCLUDED.game_day,reachable=false
       WHERE announcement_reach.game_day<EXCLUDED.game_day
     RETURNING CASE WHEN player_a=$1 THEN player_b ELSE player_a END AS peer`,
    [reader, peers, day],
  );
  if (claimed.length) {
    const fresh = claimed.map(row => row.peer);
    const { skies, bodies } = await fleetSkies(c, [reader, ...fresh], at);
    const hits = fresh.filter(peer =>
      canReachEachOther(skies.get(reader)!, skies.get(peer)!, bodies, distanceFactor(reader, peer)));
    if (hits.length) await c.query(
      `${pairs} UPDATE announcement_reach r SET reachable=true FROM pairs
        WHERE r.player_a=a AND r.player_b=b AND r.game_day=$3`, [reader, hits, day],
    );
  }
  const { rows } = await c.query<{ peer: string }>(
    `${pairs} SELECT peer FROM announcement_reach r JOIN pairs ON r.player_a=a AND r.player_b=b
      WHERE r.game_day >= $3 AND r.reachable`, [reader, peers, day],
  );
  return new Set(rows.map(r => r.peer));
}
