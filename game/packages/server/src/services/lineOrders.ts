/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 */
import { gameNow } from '../sim/devClock.js';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import {
  chartStops, commandDays, legPoint, LINE_STOP_DAYS, lineFlyingDays, lineHoverFuel, lineMeetings, MIN_CREW,
  slowestPaces, totalFuelUnits, type FlightDestination, type HullSize, type LineDelay, type LineEnd, type LineOrder,
} from '@atg/shared';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { chartInstant, lockTimeline, type EventHandler } from '../sim/events.js';
import { courseShares, lineView } from '../sim/lineCourse.js';
import { lockedWave, moveArrival, readMember, saveCourse, tellCaptain, type Member, type Party } from '../sim/lineTravel.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import {
  evaluatedSlots, evalShipSurvival, readCrew, rebaseShipSurvival, shipRation, survivalOverdue,
} from '../sim/shipDrain.js';
import { shipBusy } from './combatRules.js';
import { tryExchange } from './exchangeBase.js';
import { suspendForCourse } from './flightCustody.js';
import { scheduleAutoTradeCheck } from './hoverTrade.js';
import { collectLineToll, currentToll, type StopPlanet } from './lineTolls.js';
import { orderTransaction } from './orderTransaction.js';
import { CommandError } from './planets.js';
import { leaveSortie } from './pursuitWatch.js';
import { dispatchFlight, effectiveDrive, type WingDeparture } from './ships.js';
import { visibleBodies } from './world.js';

async function planet(c: pg.PoolClient, id: string, point: LineEnd) {
  return (await c.query<StopPlanet>(`SELECT id,x,y,name,owner_id,line_toll FROM bodies
    WHERE id=$1 AND x=$2 AND y=$3 AND body_type='planet' AND config->>'annihilated' IS NULL`, [id, point.x, point.y])).rows[0];
}

/** Old rights cannot create a berth on a moved or destroyed world. */
async function aim(c: pg.PoolClient, goal: LineEnd): Promise<FlightDestination> {
  const { x, y, id } = goal;
  if (id && (await c.query(`SELECT FROM bodies WHERE id=$1 AND x=$2 AND y=$3
    AND config->>'annihilated' IS NULL`, [id, x, y])).rowCount) return { bodyId: id, to: { x, y } };
  return { x, y };
}

function reprice(ship: Member, world?: StopPlanet) {
  const held = ship.line_course.held!;
  if (held.paid) return;
  held.world.toll = currentToll(held, world);
  if (!held.world.toll) held.paid = true;
}

async function clearMission(c: pg.PoolClient, ship: Member) {
  await leaveSortie(c, ship.id);
  await suspendForCourse(c, ship.id, true);
}

/** Start the remaining part of the original line, or a fresh toll-free
 * return from the actual hover. Re-evaluate the loads and slowest pace.
 * The entire departure runs under one savepoint for all survivors. */
async function depart(c: pg.PoolClient, party: Party, now: number, back: boolean): Promise<LineDelay | null> {
  const ships = party.filter(s => !s.follow_ship_id);
  const escorts = party.filter(s => s.follow_ship_id);
  if (!ships.length) return 'busy';
  for (const escort of escorts) {
    if (!ships.some(s => s.id === escort.follow_ship_id)) return 'busy';
    if (await shipBusy(c, escort.id)) return 'battle';
  }
  const first = ships[0]!, course = first.line_course;
  const from = back ? { x: first.x, y: first.y } : legPoint(course.from, course.to, course.share);
  const to = back ? course.from : course.to;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const scale = config.TIME_SCALE;
  const free = back || course.free;
  const known = back ? chartStops(from, to, await visibleBodies(c, first.owner_id, { atMs: now }))
    .map(({ toll: _toll, ...w }) => w) : course.known;
  const shares = back ? lineMeetings(from, to, known).map(m => m.share) : courseShares(course);
  const count = shares.length;
  const drives = [];
  for (const ship of ships) {
    if (await shipBusy(c, ship.id)) return 'battle';
    if (survivalOverdue(ship, now)) return 'stores';
    if (ship.status === 'stranded') return 'fuel';
    if (!['hovering', 'idle'].includes(ship.status) || ship.follow_ship_id) return 'busy';
    const { stats } = await effectiveDrive(c, ship, from, now, scale, [], back ? 1 : ship.line_course.sling);
    drives.push(stats.paces);
    const hover = lineHoverFuel({ hullCategory: ship.hull_category, hullSize: ship.hull_size,
      probeLevel: ship.probe_level, accessories: ship.accessories });
    const fuel = evaluatedSlots(ship, now);
    const available = ship.engine_type ? fuel[ship.engine_type] ?? 0 : totalFuelUnits(fuel);
    if (available + 1e-9 < distance * stats.burnPerPc + (back ? 0 : ship.line_course.reserve) + hover * count * LINE_STOP_DAYS)
      return 'fuel';
  }
  const paces = slowestPaces(drives);
  const days = lineFlyingDays(distance, paces, shares) + count * LINE_STOP_DAYS;
  for (const ship of ships) {
    const crew = await readCrew(c, ship.id);
    const ration = shipRation({ ...ship, status: 'transit', line_course: null }, crew, now);
    if (ration) {
      const need = MIN_CREW[ship.hull_size as HullSize] ?? 0;
      const limit = commandDays(evalShipSurvival(ship, now), ration, crew.human + crew.vess < need);
      if (limit && limit.days <= days + 1e-9) return 'stores';
    }
  }
  const destination = await aim(c, to);
  const wave = randomUUID();
  let arrival = 0;
  for (const ship of ships) {
    if (back) await clearMission(c, ship);
    const wing: WingDeparture = {
      paces, stars: [], shortApproach: true, checkOnly: false, reserve: back ? 0 : ship.line_course.reserve,
      line: { wave, first: ship === first, known, continued: back ? undefined : ship.line_course, leaving: true, free },
    };
    const flight = await dispatchFlight(c, ship.owner_id, ship.id, destination, now, scale, 'console', undefined, wing);
    arrival = flight.arrivesAt.getTime();
    if (!back) await c.query(`UPDATE fleet_passages SET arrival_event=$2
      WHERE ship_id=$1 AND NOT released`, [ship.id, wing.eventId]);
    await tellCaptain(c, ship, now, ship.line_course.held!.world.name, back ? 'back' : 'onward');
  }
  for (const escort of escorts) {
    await c.query('UPDATE ships SET line_course=NULL WHERE id=$1', [escort.id]);
    await tellCaptain(c, escort, now, escort.line_course.held!.world.name, back ? 'back' : 'onward');
  }
  if (!back) await moveArrival(c, ships, arrival);
  return null;
}

async function decide(c: pg.PoolClient, ships: Party, now: number) {
  const first = ships[0]!.line_course.held!;
  const back = first.returning;
  let delay: LineDelay | null = null;
  if (!back && ships.some(s => !s.line_course.held!.paid)) delay = 'fleet';
  else if (first.extended) delay = 'orders';
  else if (now < first.until) delay = 'day';
  else {
    const attempt = await tryExchange(c, () => depart(c, ships, now, back));
    delay = attempt.ok ? attempt.value : 'busy';
  }
  if (!delay) return;
  for (const ship of ships) {
    const held = ship.line_course.held!;
    const reason = !back && !held.paid ? 'toll' : delay;
    if (reason !== held.reason && reason !== 'day') await tellCaptain(c, ship, now, held.world.name, reason);
    held.reason = reason;
    await saveCourse(c, ship);
  }
}

/** At the end of the compulsory day ordinary food clocks apply, including
 * while waiting for an order. Do not retry an unpaid toll behind the player's back. */
export const lineReady: EventHandler = async (c, event) => {
  const { wave, ticket, port } = event.payload;
  if (typeof wave !== 'string' || typeof ticket !== 'string' || typeof port !== 'string') return;
  const now = event.dueAt.getTime();
  const ships = await lockedWave(c, wave, port, true);
  if (!ships.length || ships.some(s => s.line_course.held?.ticket !== ticket ||
    s.line_course.held?.until !== now || s.line_course.held?.opened)) return;
  const world = await planet(c, port, ships[0]!.line_course.held!.world);
  const party: Party = [];
  for (const ship of ships) {
    const held = ship.line_course.held!;
    held.opened = true;
    reprice(ship, world);
    await saveCourse(c, ship);
    if (held.surprise && world?.owner_id !== ship.owner_id) await rebaseShipSurvival(c, ship, now);
  }
  if (world?.owner_id === ships[0]!.owner_id) await recomputePlanetRates(c, port, now);
  for (const ship of ships) {
    const fresh = await readMember(c, ship.id);
    if (fresh?.line_course?.held?.ticket === ticket) {
      await scheduleAutoTradeCheck(c, fresh, now);
      party.push(fresh);
    }
  }
  if (party.length) await decide(c, party, now);
};

const stale = () => new CommandError('not_available', notices.lineStale);

export function orderAtStop(
  pool: pg.Pool, player: string, shipId: string, order: LineOrder, at?: number,
) {
  return orderTransaction(pool, async c => {
    await lockTimeline(c, 'order');
    const { rows: [preview] } = await c.query(
      'SELECT line_course FROM ships WHERE id=$1 AND owner_id=$2', [shipId, player]);
    const route = preview?.line_course;
    if (route?.held?.ticket !== order.ticket) throw stale();
    const ships = await lockedWave(c, route.wave, route.held.world.id, true);
    const chosen = ships.find(s => s.id === shipId);
    if (!chosen || ships.some(s => s.owner_id !== player || s.line_course.held?.ticket !== order.ticket)) throw stale();
    const now = at ?? gameNow();
    await chartInstant(c, now);
    const hold = chosen.line_course.held!;
    if (now >= hold.until && !hold.opened) throw new CommandError('not_available', notices.courseClockBehind);
    const world = await planet(c, hold.world.id, hold.world);
    for (const ship of ships) reprice(ship, world);
    if (order.action === 'continue' && ships.some(s => !s.line_course.held!.paid))
      throw new CommandError('not_available', notices.lineHeld);
    if (order.action === 'release') {
      if (now < hold.until) throw new CommandError('not_available', notices.lineDay);
      if (ships.some(s => !s.line_course.held!.paid)) throw new CommandError('not_available', notices.lineHeld);
      for (const ship of ships) {
        await clearMission(c, ship);
        await c.query('UPDATE ships SET line_course=NULL WHERE id=$1', [ship.id]);
      }
      return { line: null };
    }
    if (order.action === 'pay') {
      const berth = chosen.follow_ship_id ? ships.find(s => s.id === chosen.follow_ship_id) : chosen;
      if (!world || hold.paid || hold.returning || berth?.hover_body_id !== world.id || survivalOverdue(chosen, now))
        throw stale();
      await collectLineToll(c, chosen, chosen.line_course, world, now, order);
      for (const member of ships) await saveCourse(c, member);
    } else {
      for (const member of ships) {
        const held = member.line_course.held!;
        held.extended = order.action === 'wait';
        held.returning = order.action === 'return';
        await saveCourse(c, member);
      }
    }
    const refreshed: Party = [];
    for (const s of ships) refreshed.push((await readMember(c, s.id))!);
    await decide(c, refreshed, now);
    return { line: lineView((await readMember(c, chosen.id))?.line_course) ?? null };
  });
}
