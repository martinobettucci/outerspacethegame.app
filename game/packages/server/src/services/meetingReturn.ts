/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { HULLS, MIN_FLIGHT_PC, assessHazards, distancePc, type MeetingDecision, type Plot } from '@atg/shared';
import { config } from '../config.js';
import { enqueue, enqueueGroup } from '../sim/events.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { bodiesAlong, fieldsAlong } from '../sim/hazardGrid.js';
import { hazardHull, hazardLeg } from '../sim/legHazards.js';
import { evalShipHull, evaluatedSlots, type ShipRow } from '../sim/shipDrain.js';
import { hullPoint } from './combatHulls.js';
import { lockGround } from './hullLocks.js';
import { passage, returningEscorts } from './meetingFleet.js';
import { flyTogether } from './meetingFlight.js';
import { recordDecision, termsOf, type Meeting, type Side } from './meetingState.js';
import { scheduleTrip } from './ships.js';

type Conn = pg.PoolClient;
interface Haven extends Plot { id: string; owner_id: string; name: string; orbit: boolean }

/** A missing or captured world grants no landing right. Prefer the
 * departure world, then the primary, then a surviving owned world.
 * A sealed or besieged world still has an orbit. */
async function havens(c: Conn, sides: Side[]): Promise<Map<string, Haven>> {
  const { rows } = await c.query<Haven>(
    `SELECT port.* FROM unnest($1::uuid[],$2::uuid[]) AS own(player_id,home_id)
       CROSS JOIN LATERAL (
         SELECT b.id,b.owner_id,b.x,b.y,b.name,coalesce(b.climate='poison',false)
           OR EXISTS (SELECT FROM combat_engagements WHERE body_id=b.id)
           OR EXISTS (SELECT FROM custody_receipts r WHERE r.kind='world' AND r.subject_id=b.id
                        AND r.phase IN ('packing','sealed')) AS orbit
           FROM bodies b WHERE b.owner_id=own.player_id AND b.body_type='planet' AND b.config->>'annihilated' IS NULL
           ORDER BY (b.id=own.home_id) DESC,b.starter_primary DESC,b.id LIMIT 1
       ) port`, [sides.map(s => s.player_id), sides.map(s => s.home_id)],
  );
  return new Map(rows.map(p => [p.owner_id, p]));
}

async function haven(c: Conn, side: Side) {
  return (await havens(c, [side])).get(side.player_id);
}

/** No tank, toll, crew or dependence on a surviving escort. The old leg
 * cannot land this one even when the two orders share a millisecond. */
async function turn(c: Conn, sides: Side[], ships: ShipRow[], now: number, homes: Map<string, Haven>) {
  const turns = sides.flatMap(side => {
    const ship = ships.find(s => s.id === side.roster[0] && s.owner_id === side.player_id);
    if (!ship) return [];
    const from = hullPoint(ship, now);
    const target = homes.get(side.player_id) ?? { x: side.home_x, y: side.home_y, id: null };
    const leg = { id: randomUUID(), draws: [] };
    const { arrivesAt } = scheduleTrip(distancePc(from, target),
      [{ speed: HULLS.civil_s.speedPcPerDay, days: null }], now, config.TIME_SCALE);
    return [{
      id: ship.id, player: side.player_id, meeting: side.meeting_id, x: from.x, y: from.y,
      dx: target.x, dy: target.y, port: target.id, eta: arrivesAt, leg,
    }];
  });
  if (!turns.length) return;
  const old = ships.flatMap(s => s.flight_leg?.id ? [s.flight_leg.id] : []);
  if (old.length) await c.query(
    `DELETE FROM events WHERE processed_at IS NULL AND kind='ship_arrival'
      AND payload ? 'legId' AND payload->>'legId'=ANY($1::text[])`, [old],
  );
  await c.query(`UPDATE ships s SET status='transit',docked_body_id=NULL,docked_at=NULL,hover_body_id=NULL,
    origin_x=f.x,origin_y=f.y,dest_x=f.dx,dest_y=f.dy,dest_body_id=f.port,
    departed_at=$2,arrives_at=f.eta,flight_leg=f.leg,line_course=NULL,hazard_as_of=$2,meeting_arrived_at=NULL
    FROM jsonb_to_recordset($1) AS f(id uuid,player uuid,meeting uuid,x float8,y float8,dx float8,dy float8,
                                      port uuid,eta timestamptz,leg jsonb)
    WHERE s.id=f.id AND s.owner_id=f.player AND s.meeting_id=f.meeting`,
  [JSON.stringify(turns), new Date(now)]);
  await enqueueGroup(c, turns.map(t => ({
    kind: 'meeting', dueAt: t.eta,
    payload: { meeting: t.meeting, landing: t.player, shipId: t.id, legId: t.leg.id },
  })));
}

/** Closing is independent of every later escort movement. The queue keeps
 * the commander safe even if a convoy is held at a toll or has turned away. */
export async function closeMeeting(
  c: Conn, meeting: Meeting, sides: Side[], now: number, kind: MeetingDecision, actor: string | null,
) {
  if (meeting.phase === 'ended') return;
  const away = sides.filter(s => s.passage === 'away');
  await c.query(`UPDATE meetings SET phase='ended',revision=revision+1,changed_at=$2 WHERE id=$1`,
    [meeting.id, new Date(now)]);
  await recordDecision(c, meeting, actor, kind, now);
  await c.query('DELETE FROM meeting_tables WHERE meeting_id=$1', [meeting.id]);
  await c.query(`UPDATE meeting_sides SET passage=CASE WHEN passage='away' THEN 'returning' ELSE 'ready' END,clearance=NULL
    WHERE meeting_id=$1 AND passage IN ('waiting','away','ready')`, [meeting.id]);
  if (!away.length) return;
  const ids = away.map(s => s.roster[0]!);
  await lockGround(c, { hulls: ids });
  const { rows } = await c.query(
    "SELECT * FROM ships WHERE id=ANY($1::uuid[]) AND meeting_id=$2 AND hull_category='personal' ORDER BY id",
    [ids, meeting.id],
  );
  await turn(c, away, rows, now, await havens(c, away));
  await enqueueGroup(c, away.filter(s => s.roster.length > 1).map(s => ({
    kind: 'meeting', dueAt: new Date(now), payload: { meeting: meeting.id, collect: s.player_id },
  })));
}

export async function landCommander(c: Conn, side: Side, now: number, leg: unknown) {
  if (side.passage !== 'returning') return;
  const id = side.roster[0]!;
  await lockGround(c, { hulls: [id], ports: async () => {
    const port = await haven(c, side);
    return port ? [port.id] : [];
  } });
  const { rows: [ship] } = await c.query(
    `SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND meeting_id=$3 AND hull_category='personal'
      AND status='transit' AND arrives_at=$4 AND flight_leg->>'id'=$5`,
    [id, side.player_id, side.meeting_id, new Date(now), leg],
  );
  if (!ship) return;
  const port = await haven(c, side);
  // A habitat may have moved during the trip. Follow it from the real
  // arrival point. Never dock remotely or strand the ship on an old fix.
  if ((port?.id ?? null) !== ship.dest_body_id ||
      (port?.x ?? side.home_x) !== ship.dest_x || (port?.y ?? side.home_y) !== ship.dest_y) {
    await turn(c, [side], [ship], now, port ? new Map([[side.player_id, port]]) : new Map());
    return;
  }
  const docked = port && !port.orbit;
  await c.query(`UPDATE ships SET x=dest_x,y=dest_y,status=$2,docked_body_id=$3,hover_body_id=$4,
      docked_at=CASE WHEN $3::uuid IS NOT NULL THEN $5::timestamptz END,
      origin_x=NULL,origin_y=NULL,dest_x=NULL,dest_y=NULL,dest_body_id=NULL,
      departed_at=NULL,arrives_at=NULL,flight_leg=NULL,meeting_id=NULL,meeting_arrived_at=NULL
    WHERE id=$1`, [id, docked ? 'docked' : port ? 'hovering' : 'idle',
      docked ? port.id : null, port?.orbit ? port.id : null, new Date(now)]);
  await c.query(`UPDATE meeting_sides SET passage='home',returned_at=$3,home_name=coalesce($4,home_name)
      WHERE meeting_id=$1 AND player_id=$2`, [side.meeting_id, side.player_id, new Date(now), port?.name ?? null]);
  if (docked) await recomputePlanetRates(c, port.id, now);
}

/** A whole wave sees the same sweep. Keep any unsettled collision or
 * destruction on the original course for its handler and report. Never
 * use the advance of a scoop that the ship has not yet flown through. */
async function turnWave(c: Conn, ships: ShipRow[], port: Haven, now: number) {
  const first = ships[0]!;
  const from = hullPoint(first, now);
  if (distancePc(from, port) < MIN_FLIGHT_PC) return [];
  const start = hazardLeg(first).start;
  const bodies = await bodiesAlong(c, start, from, now);
  const fields = await fieldsAlong(c, start, from);
  return ships.flatMap(s => {
    const fix = hullPoint(s, now);
    if (s.line_course.wave !== first.line_course.wave || fix.x !== from.x || fix.y !== from.y ||
        s.origin_x !== start.x || s.origin_y !== start.y) return [];
    const { hp, maxHp } = evalShipHull(s, now);
    const leg = hazardLeg(s);
    const begin = Math.max(leg.startMs, s.hazard_as_of ? +new Date(s.hazard_as_of) : leg.startMs);
    const toll = assessHazards(leg, hazardHull(s, hp, maxHp), bodies, fields, begin, now);
    if (toll.sources.some(t => t.kind === 'debris' && t.damageHp)) return [];
    return [{
      ...s, ...fix, status: 'idle', hull_hp: toll.hp, hull_as_of: new Date(now), hazard_as_of: new Date(now),
      fuel: evaluatedSlots(s, now), fuel_as_of: new Date(now), flight_leg: null, line_course: null,
    }];
  });
}

async function flyHome(c: Conn, id: string, player: string, ships: ShipRow[], port: Haven, now: number) {
  if (!ships.length) return;
  const from = hullPoint(ships[0]!, now);
  if (distancePc(from, port) < MIN_FLIGHT_PC) return;
  const path = await passage(c, player, ships, from, port, now, now);
  const ready = ships.filter((_, i) => !path.bills[i]!.waiting);
  if (!ready.length) return;
  // Remove only the discarded legs. Other members may have kept their
  // original orders. A stale line watch can no longer find this wave.
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND payload ? 'legId'
    AND kind IN ('ship_arrival','combat_contact','combat_crossing','survival_low','survival_out')
    AND payload->>'legId' IN (SELECT flight_leg->>'id' FROM ships WHERE id=ANY($1::uuid[]) AND status='transit')`,
  [ready.map(s => s.id)]);
  await flyTogether(c, id, ready.length === ships.length
    ? path : await passage(c, player, ready, from, port, now, now), port, true);
}

/** Send available escorts home under their own engines. A ship which
 * turned under another order has already lost its stamp. Late arrivals
 * get one further muster at the next actual arrival, never a busy loop. */
export async function collectEscorts(c: Conn, m: Meeting, side: Side, now: number) {
  const player = side.player_id;
  const ids = side.roster.slice(1);
  if (!ids.length || m.phase !== 'ended') return;
  await lockGround(c, { hulls: ids, owner: player });
  const port = await haven(c, side);
  if (port) {
    const escorts = await returningEscorts(c, m.id, player, termsOf(m), now);
    await flyHome(c, m.id, player, escorts.filter(s => s.status === 'idle'), port, now);
    const moving = escorts.filter(s => s.status === 'transit');
    if (moving.length) await flyHome(c, m.id, player, await turnWave(c, moving, port, now), port, now);
  }
  // Release unavailable hulls to ordinary repair, supply or line orders.
  await c.query(`UPDATE ships SET meeting_id=NULL,meeting_arrived_at=NULL
    WHERE meeting_id=$1 AND owner_id=$2 AND hull_category<>'personal' AND status<>'transit'`, [m.id, player]);
  const { rows: [next] } = await c.query(
    `SELECT min(arrives_at) AS eta FROM ships WHERE meeting_id=$1 AND owner_id=$2
       AND status='transit' AND hull_category<>'personal' AND arrives_at>$3`, [m.id, player, new Date(now)],
  );
  if (next?.eta && +next.eta > now) await enqueue(c, 'meeting', next.eta,
    { meeting: m.id, collect: player });
}
