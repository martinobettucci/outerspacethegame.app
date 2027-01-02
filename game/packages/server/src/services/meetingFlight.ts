/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import {
  crewOutlook, planBurn, scoopAlong,
  type LineEnd, type MeetingReview,
} from '@atg/shared';
import { merchantDeparted } from '../bourse/places.js';
import { config } from '../config.js';
import { observeAll } from '../observatory/journal.js';
import { reportHit, skyOver, strikeHull } from '../sim/debrisHit.js';
import { enqueueGroup, type ScheduledEdge } from '../sim/events.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { lineEta, type LineCourse } from '../sim/lineCourse.js';
import type { PaidLeg } from '../sim/paidLeg.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { crewEdges, evalShipHull, shipRation, storeSnapshot, type ShipRow } from '../sim/shipDrain.js';
import { planWingPath } from './combatWatch.js';
import { noFleet, type Passage } from './meetingFleet.js';
import { scheduleTrip } from './ships.js';

type Port = Pick<MeetingReview['home'], 'id' | 'x' | 'y' | 'name'>;

/** Only the channel's locked departure and return call this path. All
 * departures share a site, clock and speed. No guest berth, ground party,
 * carrier, automatic top-up or other expedition participates. */
export async function flyTogether(
  c: pg.PoolClient, meeting: string, route: Passage, home: Port, back: boolean,
) {
  const { members, from, to, paces, pc, now, known, stars } = route;
  const scale = config.TIME_SCALE;
  const wave = randomUUID();
  const trip = scheduleTrip(pc, paces, now, scale);
  const started = new Date(now);
  const start: LineEnd = back ? { x: from.x, y: from.y } : home;
  const end: LineEnd = back ? home : { x: to.x, y: to.y };
  const edges: ScheduledEdge[] = [];
  const sky = back ? null : await skyOver(c, home, now);
  for (const { ship } of sky ? members : []) {
    if (ship.status !== 'docked' || !ship.docked_body_id) continue;
    await reportHit(c, ship, 'takeoff', strikeHull(ship, sky, now), now);
  }
  const flights = members.map(({ ship, leg, crew, aboard, drive }) => {
    const paid = planBurn(aboard.fuel, ship.engine_type, ship.fuel_order, pc * leg.burnPerPc);
    if (!paid) noFleet();
    const payment: PaidLeg = {
      id: randomUUID(), draws: paid.draws, ...(trip.bends.length && { bends: trip.bends }),
    };
    const line: LineCourse | null = ship.hull_category === 'personal' ? null : {
      wave, from: start, to: end, known, served: [], share: 0, dayMs: gameDaysToRealMs(1, scale),
      arrival: +trip.arrivesAt, reserve: 0, free: false, ...(paces.length > 1 && { paces }),
      ...(drive.slingWear && { sling: drive.paces.at(-1)!.speed / drive.ordinarySpeed }),
    };
    if (line) line.arrival = lineEta(line, +trip.arrivesAt);
    const hull = evalShipHull(ship, now);
    let wear = drive.slingWear;
    const enhanced = ship.accessories?.includes('ram_scoop_enhanced');
    const runPct = ship.conversions?.[enhanced ? 'ram_scoop_enhanced' : 'ram_scoop']?.runPct ?? 0;
    if (runPct > 0 && ship.engine_type) {
      const scoop = scoopAlong(start, end, stars, { engineType: ship.engine_type, runPct, enhanced });
      wear += scoop.wear;
      const grade = ship.engine_type, left = paid.fuel[grade] ?? 0;
      const credited = Math.min(scoop.fuel, Math.max(0, drive.tank - left));
      if (credited > 0) {
        paid.fuel[grade] = left + credited;
        payment.scoop = { grade, credited, limit: Math.max(drive.tank, leg.usable), arcs: scoop.arcs };
      }
    }
    const hp = hull.maxHp ? Math.max(Math.min(1, hull.hp), hull.hp - wear) : ship.hull_hp;
    const moving: ShipRow = {
      ...ship, status: 'transit', docked_body_id: null, hover_body_id: null,
      origin_x: start.x, origin_y: start.y, dest_x: end.x, dest_y: end.y,
      departed_at: started, arrives_at: trip.arrivesAt, flight_leg: payment, line_course: line,
    };
    const watch = shipRation(moving, crew, now);
    if (watch) edges.push(...crewEdges(moving, crewOutlook(aboard.survival, watch), ship.accessories ?? [], now));
    return {
      write: { id: ship.id, hp, fuel: paid.fuel, payment, line, watch, supplies: storeSnapshot(ship, aboard.survival) },
      moving, stores: aboard.survival,
    };
  });

  const ids = flights.map(f => f.write.id);
  await c.query(`DELETE FROM events WHERE processed_at IS NULL
    AND kind IN ('ship_fuel_out','hull_repaired','debris_loss','survival_low','survival_out','crew_watch','auto_trade_check')
    AND payload->>'shipId'=ANY($1::text[])`, [ids]);
  await c.query(
    `UPDATE ships s SET status='transit',docked_body_id=NULL,hover_body_id=NULL,docked_at=NULL,
        origin_x=$2,origin_y=$3,dest_x=$4,dest_y=$5,dest_body_id=$6,
        departed_at=$7,arrives_at=$8,flight_leg=f.payment,line_course=f.line,hazard_as_of=$7,
        hull_hp=f.hp,hull_as_of=$7,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0,
        hull_repair_hp_per_day=0,port_repair_until_ms=NULL,
        fuel=f.fuel,fuel_as_of=$7,fuel_rate_u_per_day=0,
        survival=f.supplies,survival_as_of=$7,survival_watch=f.watch,
        meeting_id=$9,meeting_arrived_at=NULL
      FROM jsonb_to_recordset($1) AS f(id uuid,hp float8,fuel jsonb,payment jsonb,line jsonb,watch jsonb,supplies jsonb)
      WHERE s.id=f.id`,
    [JSON.stringify(flights.map(f => f.write)), start.x, start.y, end.x, end.y, end.id ?? null,
      started, trip.arrivesAt, back ? null : meeting],
  );
  if (!back) {
    if (members[0]!.ship.docked_body_id) await merchantDeparted(c, home.id, now);
    await recomputePlanetRates(c, home.id, now);
  }
  await planWingPath(c, flights.map(f => f.moving), start, end, now);
  for (const { write } of flights) edges.push({
    kind: 'ship_arrival', dueAt: trip.arrivesAt, payload: { shipId: write.id, legId: write.payment.id },
  });
  if (flights.some(f => f.write.line)) edges.push({ kind: 'line_watch', dueAt: started, payload: { wave } });
  const receipts = await enqueueGroup(c, edges);
  await observeAll(c, 'voyage', flights.flatMap(({ write, moving, stores }) => {
    if (['personal','probe'].includes(moving.hull_category)) return [];
    const trip = receipts.get(write.payment.id)!;
    const spent = Object.fromEntries(write.payment.draws.map(d => ['fuel_' + d.grade, d.units]));
    return [{ key: 'depart:' + trip, at: now, data: { kind: 'depart', ship: write.id, owner: moving.owner_id,
      trip, from: start.id ?? null, to: end.id ?? null, spent, stores, escorts: 0 } }];
  }));
}
