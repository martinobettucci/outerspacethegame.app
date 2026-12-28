/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import {
  GRAVITY_SLING, MEETING_SHIPS, MIN_CREW, MIN_FLIGHT_PC, SPATIAL_GRID_CELL_PC as grid,
  activeCrew, chartStops, crewSize, distancePc, flightDrive, fuelAndStores, lineHoverFuel, lineMeetings,
  meetingPoint, meetingTrip, meetingWindow, planBurn, watchOf,
  type HullSize, type MeetingDraft, type MeetingLeg, type MeetingReview, type MeetingRoster,
  type MeetingTerms, type Plot, type SightCircle,
} from '@atg/shared';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { bodiesAlong } from '../sim/hazardGrid.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import {
  cryoStasisActive, evalShipHull, projectReserves, spentProbe, survivalOverdue, type ShipRow,
} from '../sim/shipDrain.js';
import { catchUpFlares } from '../sim/stoppedHazards.js';
import { hullRows } from './combatHulls.js';
import { holdBalance } from './combatStorage.js';
import { batchProcessRunning } from './conversions.js';
import type { Db } from './diplomacyCore.js';
import { CommandError } from './planets.js';
import { ownSightAt, ownSightValues, visibleBodies, type VisibleBody } from './world.js';

type Home = NonNullable<MeetingRoster['home']>;
type Conn = pg.PoolClient;
const scale = () => config.TIME_SCALE;
export function noFleet(): never { throw new CommandError('not_available', notices.meetingFleet); }

/** Only one's own circles reach the chooser. A private sight check
 * brings back the nearby obstacles in the same statement. */
async function ownSky(c: Conn, player: string, now: number): Promise<SightCircle[]> {
  const { rows } = await c.query<SightCircle>(
    `${ownSightAt} SELECT DISTINCT x,y,radius FROM scopes ORDER BY radius DESC,x,y`, ownSightValues(player, now),
  );
  return rows;
}

export async function pointCovered(c: Db, player: string, p: Plot, now: number) {
  const { rows } = await c.query<Plot & { radius: number | null }>(
    `${ownSightAt} SELECT x,y,radius FROM scopes
        WHERE x BETWEEN $8::float8-radius AND $8::float8+radius
          AND y BETWEEN $9::float8-radius AND $9::float8+radius
      UNION ALL SELECT x,y,NULL::float8 FROM bodies
      WHERE floor(x / ${grid}) BETWEEN floor(($8::float8-$10::float8)/${grid}) AND floor(($8+$10)/${grid})
        AND floor(y / ${grid}) BETWEEN floor(($9::float8-$10)/${grid}) AND floor(($9+$10)/${grid})
        AND x BETWEEN $8-$10 AND $8+$10 AND y BETWEEN $9-$10 AND $9+$10`,
    [...ownSightValues(player, now), p.x, p.y, MIN_FLIGHT_PC],
  );
  return meetingPoint(p, rows.filter((s): s is SightCircle => s.radius !== null), rows.filter(s => s.radius === null));
}

/** Match the locks for a direct, independent flight. A stopped wing,
 * carrier with followers or hull belonging to another order cannot be
 * split up by submitting its id directly. */
const independent = `NOT EXISTS (SELECT FROM fleet_members self JOIN fleet_members mate USING(formation_id)
                         WHERE self.ship_id=s.id AND mate.ship_id<>s.id)
    AND NOT EXISTS (SELECT FROM ships h WHERE h.follow_ship_id=s.id)
    AND NOT EXISTS (SELECT FROM ship_programmes p WHERE p.ship_id=s.id)
    AND NOT EXISTS (SELECT FROM fleet_passages f WHERE f.ship_id=s.id AND NOT f.released)
    AND NOT EXISTS (SELECT FROM exchange_listings l WHERE l.asset_kind='ship' AND l.asset_id=s.id AND l.status='open')
    AND NOT EXISTS (SELECT FROM custody_receipts r WHERE r.kind='ship' AND r.subject_id=s.id AND r.phase IN ('packing','sealed'))
    AND NOT EXISTS (SELECT FROM combat_engagements e WHERE e.body_id=s.docked_body_id)`;

const crewOf = (s: ShipRow) => watchOf(s.members.map((n: { people: string }) => n.people));

export function available(s: ShipRow, now: number) {
  if (s.follow_ship_id || s.line_course || s.operation_id || s.engagement_id || s.anchored ||
      s.harvesting_star_id || s.claiming_target_id || s.installing_item || s.morphing_shield ||
      s.nox_work || s.ground_party || cryoStasisActive(s, now) || batchProcessRunning(s, now) ||
      survivalOverdue(s, now) || spentProbe(s, now)) return false;
  if (s.hull_category === 'personal') return true;
  if (evalShipHull(s, now).hp <= 0) return false;
  return s.hull_category === 'probe' || crewSize(crewOf(s)) >= MIN_CREW[s.hull_size as HullSize];
}

async function muster(c: Conn, player: string, now: number, ids?: string[]) {
  const { rows } = await c.query<Home>(
    `SELECT b.id,b.x,b.y,b.name,s.status='docked' AS helped FROM ships s
       JOIN bodies b ON b.id=coalesce(s.docked_body_id,s.hover_body_id)
      WHERE s.owner_id=$1 AND s.hull_category='personal' AND s.meeting_id IS NULL
        AND s.status IN ('docked','hovering') AND b.owner_id=$1 AND b.body_type='planet'
        AND b.config->>'annihilated' IS NULL
        AND NOT EXISTS (SELECT FROM custody_receipts r WHERE r.kind='world' AND r.subject_id=b.id
                         AND r.phase IN ('packing','sealed'))`, [player],
  );
  const home = rows[0] ?? null;
  if (!home) return { home, ships: [] };
  const party = await hullRows(c, `s.owner_id=$1 AND s.meeting_id IS NULL
    AND ($3::uuid[] IS NULL OR s.id=ANY($3)) AND s.status IN ('docked','hovering')
    AND coalesce(s.docked_body_id,s.hover_body_id)=$2 AND ${independent}`, [player, home.id, ids ?? null]);
  const ships = party.filter(s => s.x === home.x && s.y === home.y && available(s, now));
  return { home, ships };
}

export async function meetingRoster(c: Conn, player: string, now: number): Promise<MeetingRoster> {
  const { home, ships } = await muster(c, player, now);
  return {
    home, circles: await ownSky(c, player, now),
    ships: ships.map(s => ({
      id: s.id, name: s.name, ...(s.issued_name && { issuedName: s.issued_name }),
      category: s.hull_category, commander: s.hull_category === 'personal', size: s.hull_size,
    })).sort((a, b) => Number(b.commander) - Number(a.commander) || a.name.localeCompare(b.name)),
  };
}

function readLeg(ship: ShipRow, at: number, stars: VisibleBody[]) {
  const fit = {
    ...holdBalance(ship), hullCategory: ship.hull_category, hullSize: ship.hull_size, engineType: ship.engine_type ?? null,
    accessories: ship.accessories ?? [], upgrades: ship.upgrades ?? {}, conversions: ship.conversions ?? {},
  };
  const near = stars.some(s => Math.hypot(s.x - ship.x, s.y - ship.y) <= GRAVITY_SLING.windowPc);
  const drive = flightDrive(fit, at, near, gameDaysToRealMs(1, scale()));
  if (!drive) noFleet();
  const crew = crewOf(ship);
  const aboard = projectReserves(ship, crew, at);
  const stores = fuelAndStores(fit, drive, { ...aboard, engineType: fit.engineType });
  const leg: MeetingLeg = {
    id: ship.id, paces: drive.paces, burnPerPc: drive.burnPerPc, ordinarySpeed: drive.ordinarySpeed,
    hoverPerDay: lineHoverFuel({ ...fit, probeLevel: ship.probe_level }), usable: stores.usable,
    asleep: activeCrew(aboard.survival, crew) < stores.required,
    crewDays: crew.human + crew.vess < stores.required ? stores.outlook?.next?.days ?? null : stores.crewDays,
  };
  return { leg, crew, aboard, drive, ship };
}

export type Passage = Awaited<ReturnType<typeof passage>>;

/** The same calculation serves advice and the locked write. All hulls
 * start at one point. No per-vessel SQL, even for the star window. */
export async function passage(c: Conn, player: string, ships: ShipRow[], from: Plot, to: Plot, now: number, closes: number) {
  const chart = ships.some(s => s.hull_category !== 'personal')
    ? await visibleBodies(c, player, { atMs: now }) : [];
  const stars = chart.filter(b => b.bodyType === 'star');
  const known = chartStops(from, to, chart);
  const shares = lineMeetings(from, to, known).map(m => m.share);
  const near = await bodiesAlong(c, from, from, now);
  const members = ships.map(s => readLeg(catchUpFlares(s, near, now), now, stars));
  const pc = distancePc(from, to);
  const trip = meetingTrip(pc, members.map(m => m.leg), shares, now, closes, scale());
  for (const [i, { ship, aboard, leg }] of members.entries()) {
    if (!planBurn(aboard.fuel, ship.engine_type, ship.fuel_order, pc * leg.burnPerPc)) trip.bills[i]!.waiting = true;
  }
  return { members, ...trip, known, stars, pc, from, to, now };
}

/** A review signs the fitted trip and the warnings on each ship. A top-up
 * may clear a warning. A new one must go back to that captain. */
export interface Clearance {
  course: string;
  warnings: { waiting: boolean; fuelShort: boolean; storesShort: boolean }[];
}

const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');

export function cleared(before: Clearance | null, next: Clearance): boolean {
  return !!before && before.course === next.course && next.warnings.every((w, i) => {
    const signed = before.warnings[i];
    return !!signed && (!w.waiting || signed.waiting) && (!w.fuelShort || signed.fuelShort) &&
      (!w.storesShort || signed.storesShort);
  });
}

export async function reviewFleet(c: Conn, player: string, draft: MeetingDraft, now: number) {
  const { ships: ids, terms } = draft;
  if (!ids.length || ids.length > MEETING_SHIPS || new Set(ids).size !== ids.length) noFleet();
  const { home, ships } = await muster(c, player, now, ids);
  if (!home || ships.length !== ids.length || distancePc(home, terms) < MIN_FLIGHT_PC) noFleet();
  const byId = new Map(ships.map(s => [s.id, s]));
  const chosen = ids.map(id => byId.get(id) ?? noFleet());
  if (chosen[0]!.hull_category !== 'personal' || chosen.slice(1).some(s => s.hull_category === 'personal')) noFleet();
  const route = await passage(c, player, chosen, home, terms, now, meetingWindow(terms.date, scale()).closes);
  // Bind the confirmation to terms, cost, crew and warning changes, but
  // not every tick of an already acknowledged continuously draining tank.
  const clearance: Clearance = {
    course: digest([player, terms.x, terms.y, terms.date, terms.limit, home.id, home.x, home.y, home.helped,
      route.known, route.members.map(({ ship, leg, crew, drive }) => [
        ship.id, ship.engine_type, ship.fuel_order, ship.accessories, ship.upgrades, ship.conversions,
        leg.burnPerPc, leg.ordinarySpeed, leg.hoverPerDay, drive.speed, crew,
      ])]),
    warnings: route.bills.map(({ waiting, fuelShort, storesShort }) => ({ waiting, fuelShort, storesShort })),
  };
  const review: MeetingReview = {
    home, now, arrival: route.arrival, bills: route.bills, stops: route.known.length,
    review: digest(clearance),
  };
  return { review, route, clearance };
}

export async function returningEscorts(c: Conn, id: string, player: string, terms: MeetingTerms, now: number) {
  const ships = await hullRows(c, `s.owner_id=$1 AND s.meeting_id=$2 AND s.hull_category<>'personal'
    AND ((s.status='idle' AND s.x=$3 AND s.y=$4 AND s.meeting_arrived_at<=$5)
      OR (s.status='transit' AND s.dest_x=$3 AND s.dest_y=$4 AND s.dest_body_id IS NULL
          AND s.departed_at<=$5 AND s.arrives_at>$5 AND s.flight_leg ? 'id'
          AND s.line_course ? 'wave' AND NOT (s.line_course ? 'held')
          AND NOT EXISTS (SELECT FROM events WHERE processed_at IS NULL AND due_at<=$5
            AND kind IN ('combat_contact','combat_crossing') AND payload ? 'legId'
            AND payload->>'legId'=s.flight_leg->>'id')
          AND NOT EXISTS (SELECT FROM events WHERE processed_at IS NULL AND due_at<=$5
            AND kind='line_watch' AND payload->>'wave'=s.line_course->>'wave')))
    AND ${independent}`, [player, id, terms.x, terms.y, new Date(now)]);
  return ships.filter(s => available(s.status === 'transit' ? { ...s, line_course: null } : s, now));
}
