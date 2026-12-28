/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { hullRadar, legPoint, LINE_RADIUS_PC, LINE_STOP_DAYS, lineHoverFuel, lineMeetings, type LineWorld } from '@atg/shared';
import { config } from '../config.js';
import { contactAtRest } from '../services/combatWatch.js';
import { scheduleAutoTradeCheck } from '../services/hoverTrade.js';
import { collectLineToll, portOf, type StopPlanet } from '../services/lineTolls.js';
import { effectiveDrive } from '../services/ships.js';
import { bodyGrid } from './hazardGrid.js';
import { arriveInFormation, formation } from './convoy.js';
import { enqueue, type EventHandler } from './events.js';
import { lineEta, lineMoment, remainingScoop, type LineMoment } from './lineCourse.js';
import { lockedWave, moveArrival, readMember, saveCourse, tellCaptain, type Member, type Party } from './lineTravel.js';
import { tankAtShare } from './paidLeg.js';
import { recomputePlanetRates } from './rebase.js';
import { rebaseShipDrain, survivalOverdue, transitHullHp } from './shipDrain.js';

/** Survey only inside the worker. No hidden candidate, count, event date
 * or fuel request is used in the response to a departure or its review. */
async function survey(c: pg.PoolClient, ships: Party) {
  const ship = ships[0]!, { from, to, free } = ship.line_course;
  const { rows } = await c.query<StopPlanet>(
    `SELECT id,x,y,name,owner_id,line_toll FROM bodies
      WHERE body_type='planet' AND config->>'annihilated' IS NULL
        AND ${bodyGrid} AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4 ORDER BY id`,
    [Math.min(from.x, to.x) - LINE_RADIUS_PC, Math.max(from.x, to.x) + LINE_RADIUS_PC,
     Math.min(from.y, to.y) - LINE_RADIUS_PC, Math.max(from.y, to.y) + LINE_RADIUS_PC]);
  const { rows: escorts } = await c.query(
    "SELECT * FROM ships WHERE follow_ship_id=ANY($1::uuid[]) AND status='hovering' AND owner_id=$2",
    [ships.map(s => s.id), ship.owner_id]);
  const radius = Math.max(...[...ships, ...escorts].map(s => hullRadar({
    hullCategory: s.hull_category, accessories: s.accessories, probeLevel: s.probe_level,
  }).radiusPc));
  return { planets: rows, worlds: rows.map(w => portOf(w, ship.owner_id, free)), radius };
}

function clock(ship: Member) {
  return { depart: new Date(ship.departed_at).getTime(), arrival: new Date(ship.arrives_at).getTime(),
    bends: ship.flight_leg?.bends };
}

async function announce(c: pg.PoolClient, ships: Party, world: LineWorld, now: number) {
  for (const ship of ships) {
    const route = ship.line_course;
    route.known = route.known.filter(w => w.id !== world.id);
    route.known.push({ ...world, surprise: true });
    route.arrival = lineEta(route, clock(ship).arrival);
    await saveCourse(c, ship);
    await tellCaptain(c, ship, now, world.name, 'sight');
  }
  await moveArrival(c, ships, ships[0]!.line_course.arrival);
}

/** Settle only the flown distance and earned pickup. The passenger ledger
 * belongs to shipArrival, including for a carrier's passengers. */
async function hover(
  c: pg.PoolClient, ship: Member, next: LineMoment, ticket: string, until: number, now: number, together: boolean,
) {
  if (survivalOverdue(ship, now)) return;
  const route = ship.line_course, world = next.world;
  const point = legPoint(route.from, route.to, next.share);
  const hp = await transitHullHp(c, ship, now, point);
  if (hp <= 0) return;
  const guests = await formation(c, ship);
  const escorts = guests.filter(g => g.status === 'hovering');
  const past = (next.share - route.share) / (1 - route.share);
  const tank = tankAtShare(ship, past)!;
  const { rows } = await c.query(
    `DELETE FROM events WHERE processed_at IS NULL AND payload ? 'legId' AND payload->>'legId'=$1
      AND kind IN ('ship_arrival','combat_contact','combat_crossing','survival_low','survival_out')
      RETURNING id,kind`, [ship.flight_leg.id]);
  route.receipt ??= rows.find(e => e.kind === 'ship_arrival')?.id;
  route.share = next.share;
  route.served.push(world.id);
  const { stats } = await effectiveDrive(c, ship, world, now, config.TIME_SCALE, []);
  const perDay = lineHoverFuel({ hullCategory: ship.hull_category, hullSize: ship.hull_size,
    probeLevel: ship.probe_level, accessories: ship.accessories });
  const upcoming = route.known.filter(w => !route.served.includes(w.id));
  const onwardFuel = Math.hypot(route.to.x - point.x, route.to.y - point.y) * stats.burnPerPc +
    upcoming.length * LINE_STOP_DAYS * perDay;
  const returning = lineMeetings(world, route.from, route.known);
  const returnFuel = Math.hypot(route.from.x - world.x, route.from.y - world.y) * stats.burnPerPc +
    returning.length * LINE_STOP_DAYS * perDay;
  route.held = {
    ticket, world, until, together: together || escorts.length > 0, onwardFuel, returnFuel,
    surprise: !!route.known.find(w => w.id === world.id)?.surprise,
    paid: !world.toll, reason: 'day', extended: false, returning: false,
    scoop: remainingScoop(ship.flight_leg.scoop, past),
  };
  await c.query(
    `UPDATE ships SET status='hovering', x=$2, y=$3, hover_body_id=$4,
       hull_hp=$5, hull_as_of=$6, hull_wear_hp_per_day=0, hull_kinetic_hp_per_day=0,
       fuel=$7, fuel_as_of=$6, fuel_rate_u_per_day=0,
       origin_x=NULL, origin_y=NULL, dest_x=NULL, dest_y=NULL, departed_at=NULL,
       arrives_at=NULL, dest_body_id=NULL, flight_leg=NULL, line_course=$8 WHERE id=$1`,
    [ship.id, world.x, world.y, world.id, hp, new Date(now), tank.fuel, route]);
  await arriveInFormation(c, ship, guests, now, world);
  await contactAtRest(c, ship.id, now);
  const stopped = [ship.id];
  for (const escort of escorts) {
    // The carrier still feeds its guests. Only the exposed escorts fly and
    // owe a toll. They cannot detach or spend the carrier's passage right.
    const ride = { ...route, reserve: 0, receipt: undefined, sling: undefined,
      held: { ...route.held, scoop: undefined, onwardFuel: 0, returnFuel: 0 } };
    const kept = await c.query(`UPDATE ships SET line_course=$2 WHERE id=$1
      AND follow_ship_id=$3 AND status='hovering' AND owner_id=$4`, [escort.id, ride, ship.id, ship.owner_id]);
    if (kept.rowCount) {
      stopped.push(escort.id);
      await contactAtRest(c, escort.id, now);
    }
  }
  return stopped;
}

async function stop(c: pg.PoolClient, ships: Party, next: LineMoment, port: StopPlanet, now: number) {
  const wave = ships[0]!.line_course.wave, ticket = randomUUID();
  const until = now + LINE_STOP_DAYS * ships[0]!.line_course.dayMs;
  const stopped: string[] = [];
  for (const ship of ships) {
    const group = await hover(c, ship, next, ticket, until, now, ships.length > 1);
    if (group) stopped.push(...group);
  }
  if (!stopped.length) return;
  if (port.owner_id === ships[0]!.owner_id) await recomputePlanetRates(c, port.id, now);
  const party: Party = [];
  for (const id of stopped) {
    const landed = await readMember(c, id);
    if (!landed) continue;
    if (!landed.follow_ship_id && port.owner_id !== landed.owner_id)
      await rebaseShipDrain(c, landed, now, 'tank');
    const ship = (await readMember(c, id))!;
    const route = ship.line_course, held = route.held!;
    if (held.world.toll && port.owner_id) {
      held.creditor = port.owner_id;
      await collectLineToll(c, ship, route, port, now);
      if (!held.paid) held.reason = 'toll';
      await saveCourse(c, ship);
    }
    party.push(ship);
  }
  const waiting = party.some(ship => !ship.line_course.held!.paid);
  for (const ship of party) {
    const held = ship.line_course.held!;
    if (waiting && held.paid) {
      held.reason = 'fleet';
      await saveCourse(c, ship);
    }
    await tellCaptain(c, ship, now, port.name, held.reason);
    await scheduleAutoTradeCheck(c, (await readMember(c, ship.id))!, now);
  }
  await enqueue(c, 'line_ready', new Date(until), { wave, ticket, port: port.id });
}

/** Looking again at each edge handles a changed ruler, a missing world or a
 * lost lookout. A stale event from an earlier wave cannot stop another leg. */
export const lineWatch: EventHandler = async (c, event) => {
  const { wave, port } = event.payload;
  if (typeof wave !== 'string') return;
  const ships = (await lockedWave(c, wave, typeof port === 'string' ? port : undefined))
    .filter(s => s.status === 'transit' && !s.line_course.held);
  const head = ships[0];
  if (!head) return;
  const now = event.dueAt.getTime(), flight = clock(head);
  if (now < flight.depart || now >= flight.arrival) return;
  const { worlds, planets, radius } = await survey(c, ships);
  // Only remove a charted stop on reaching its expected position. Loss
  // outside sight must not give an earlier date while still out of range.
  const route = head.line_course;
  // A new chart edge supersedes the pending prediction, never a later chart change.
  await c.query(`DELETE FROM events WHERE kind='line_watch' AND processed_at IS NULL
    AND payload->>'wave'=$1 AND id<>$2 AND NOT (payload ? 'changed')`, [wave, event.id]);
  for (;;) {
    const missing = route.known.filter(w => !route.served.includes(w.id) &&
      !worlds.some(v => v.id === w.id && v.x === w.x && v.y === w.y));
    const present = lineMoment(route, flight, worlds, radius, now);
    const lost = lineMoment(route, flight, missing, radius, now);
    const next = lost && (!present || lost.at < present.at) ? lost : present;
    if (!next) return;
    const at = Math.max(next.at, now);
    if (at > now || (next.kind === 'stop' && port !== next.world.id)) {
      await enqueue(c, 'line_watch', new Date(at), { wave, ...(next.kind === 'stop' && { port: next.world.id }) });
      return;
    }
    const planet = next === lost ? undefined : planets.find(w => w.id === next.world.id);
    if (!planet) {
      for (const ship of ships) {
        const order = ship.line_course;
        order.known = order.known.filter(w => w.id !== next.world.id);
        order.arrival = lineEta(order, flight.arrival);
        await saveCourse(c, ship);
      }
      await moveArrival(c, ships, route.arrival);
    } else if (next.kind === 'sight') {
      await announce(c, ships, next.world, now);
    } else {
      await stop(c, ships, next, planet, now);
      return;
    }
  }
};
