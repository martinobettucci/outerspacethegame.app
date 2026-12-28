/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §3 | docs/SCHEMA.md §077 | docs/DAT.md §14.104 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import { driftQuote, HABITAT, stepPosition, stepDeadline, type BurnOrder, type Plot } from '@atg/shared';
import { enqueue, type EventHandler } from '../sim/events.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { rebaseShipDrain, rebaseShipHull } from '../sim/shipDrain.js';
import { config } from '../config.js';
import { createWorkOrder } from './workOrders.js';
import { earnedWork, nextPoint } from './orderDelivery.js';
import { loadOwnedPlanet, CommandError } from './planets.js';
import { manufactured } from './civilEngineering.js';
import { assertCourseClear, pathClear, asCourse, lockOrbitalSpace, orbitTransaction } from './orbitalWorlds.js';
import { contactAtRest, watchGarrison } from './combatWatch.js';
import { moveStock } from './exchangeBase.js';
import { lockGround } from './hullLocks.js';

type Client = pg.PoolClient;
async function immobilized(c: Client, world: string) {
  const { rowCount } = await c.query(
    `SELECT 1 FROM combat_engagements WHERE body_id=$1
 UNION ALL SELECT 1 FROM combat_operations o WHERE NOT interrupted AND
 (o.body_id=$1 OR EXISTS(SELECT FROM ships h WHERE (h.docked_body_id=$1 OR h.hover_body_id=$1) AND h.id IN (o.actor_id,o.target_id)))
 UNION ALL SELECT 1 FROM combat_participants p JOIN ships h ON h.id=p.ship_id WHERE h.docked_body_id=$1
 LIMIT 1`,
    [world],
  );
  return !!rowCount;
}

async function wake(c: Client, r: pg.QueryResultRow) {
  const next = r.done + 1;
  const at = stepDeadline(r.started_at.getTime(), r.due_at.getTime(), next, r.step_count);
  await enqueue(c, 'orbital_step', new Date(at), { bodyId: r.body_id, courseId: r.id, step: next });
}
export function moveHabitat(
  pool: pg.Pool,
  player: string,
  world: string,
  proposal: BurnOrder,
  clock?: number,
) {
  return orbitTransaction(
    pool,
    async (c) => {
      const body = await loadOwnedPlanet(c, player, world);
      if (!manufactured(body.config) || !(body.population > 0))
        throw new CommandError('not_available', notices.livingArtificialWorldRequired);
      const q = driftQuote(body, proposal);
      if (!q || body.x !== proposal.from.x || body.y !== proposal.from.y || proposal.cells !== q.cells)
        throw new CommandError('not_available', notices.reviewDeparturePointRangeFuel);
      if ((await c.query('SELECT FROM orbital_courses WHERE body_id=$1', [world])).rowCount)
        throw new CommandError('not_available', notices.courseAlreadyProgress);
      if (await immobilized(c, world))
        throw new CommandError('not_available', notices.resolveBattleOrOccupationMoving);
      await assertCourseClear(c, player, body, proposal, world);
      const start = clock ?? gameNow();
      const due = new Date(
        start + Math.max(q.steps, Math.ceil(gameDaysToRealMs(q.days, config.TIME_SCALE))),
      );
      const {
        rows: [route],
      } = await c.query(
        `INSERT INTO orbital_courses
    (body_id,owner_id,from_x,from_y,to_x,to_y,cells,step_count,started_at,due_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [world, player, body.x, body.y, proposal.x, proposal.y, q.cells, q.steps, new Date(start), due],
      );
      await c.query("UPDATE bodies SET config=config-'orbital_stop' WHERE id=$1", [world]);
      const totalMs = due.getTime() - start;
      await createWorkOrder(c, {
        bodyId: world, kind: 'course', nowMs: start, totalMs, limitMs: Math.ceil(totalMs / q.steps),
        payload: { bodyId: world, courseId: route.id, done: 0 }, cost: { fuel_cells: q.cells },
      });
      return asCourse(route);
    },
    true,
  );
}

async function moveFleet(c: Client, id: string, to: Plot, at: number) {
  // A ship docked here keeps its berth, its docked_at and its eviction timer.
  // Anchored guests follow their bearer. A free observer does not have a towline.
  const { rows: moved } = await c.query(
    `UPDATE ships SET x=$2,y=$3 WHERE docked_body_id=$1
   OR follow_ship_id IN(SELECT id FROM ships WHERE docked_body_id=$1) RETURNING *`,
    [id, to.x, to.y],
  );
  const { rows: loose } = await c.query(
    `UPDATE ships SET hover_body_id=NULL,
   status=CASE WHEN status='hovering' THEN 'idle' ELSE status END
   WHERE hover_body_id=$1 AND docked_body_id IS NULL RETURNING *`,
    [id],
  );
  for (const ship of loose) {
    if (ship.status === 'idle' && !ship.follow_ship_id) {
      await rebaseShipDrain(c, ship, at, 'tank', { checkLowNow: true });
      await contactAtRest(c, ship.id, at);
    }
  }
  // Settle exposure at the old rate, then let the usual service ledger
  // attach any paid repair rate at this berth.
  for (const ship of moved)
    if (ship.status === 'docked' || ship.status === 'hovering') await rebaseShipHull(c, ship, at);
  await recomputePlanetRates(c, id, at);
  for (const ship of moved)
    if (ship.status === 'docked' || ship.status === 'hovering') await contactAtRest(c, ship.id, at);
  await watchGarrison(c, id, at);
}

export const advanceHabitat: EventHandler = async (c, event) => {
  const id = String(event.payload.bodyId ?? ''),
    course = String(event.payload.courseId ?? '');
  if (!id || !course) return;
  await lockOrbitalSpace(c);
  await lockGround(c, { ports: [id], port: true, hulls: async () => (await c.query<{ id: string }>(
    `SELECT id FROM ships WHERE docked_body_id=$1 OR hover_body_id=$1
       OR follow_ship_id IN(SELECT id FROM ships WHERE docked_body_id=$1)`, [id])).rows.map((ship) => ship.id) });
  const {
    rows: [body],
  } = await c.query('SELECT owner_id,x,y,config FROM bodies WHERE id=$1 FOR UPDATE', [id]);
  if (!body) return;
  const {
    rows: [r],
  } = await c.query('SELECT * FROM orbital_courses WHERE body_id=$1 AND id=$2 FOR UPDATE', [id, course]);
  if (!r || event.payload.step !== r.done + 1) return;
  const work = event.payload.workId ? await earnedWork(c, event) : null;
  if (event.payload.workId && !work) return;
  const at = work ? work.asOfMs : stepDeadline(r.started_at.getTime(), r.due_at.getTime(), r.done + 1, r.step_count);
  if (!work && event.dueAt.getTime() < at) return;
  const journey = asCourse(r);
  const expected = stepPosition(journey.from, journey, r.done, r.step_count);
  const halt =
    r.interrupted ||
    body.owner_id !== r.owner_id ||
    !manufactured(body.config) ||
    body.x !== expected.x ||
    body.y !== expected.y ||
    (await immobilized(c, id));
  const blocked = !halt && !(await pathClear(c, expected, journey, id));
  if (halt || blocked) {
    const unburnt =
      Math.floor((Number(r.cells) * 1e6 * (r.step_count - r.done)) / r.step_count + 1e-6) / 1e6;
    await c.query('DELETE FROM orbital_courses WHERE id=$1', [course]);
    if (work) {
      await c.query('DELETE FROM works WHERE id=$1', [work.id]);
      await recomputePlanetRates(c, id, at);
    } else if (unburnt > 0 && !body.config?.annihilated) await moveStock(c, id, { fuel_cells: unburnt }, at);
    // Private to the owner of this course. It never says what stood in the way.
    if (blocked)
      await c.query(
        `UPDATE bodies SET config=config||jsonb_build_object('orbital_stop',
           jsonb_build_object('at',$2::text,'owner',$3::text)) WHERE id=$1`,
        [id, new Date(at).toISOString(), r.owner_id],
      );
    return;
  }
  const next = stepPosition(journey.from, journey, r.done + 1, r.step_count);
  await c.query('UPDATE bodies SET x=$2,y=$3 WHERE id=$1', [id, next.x, next.y]);
  if (work) {
    if (r.done + 1 === r.step_count) await c.query('DELETE FROM works WHERE id=$1', [work.id]);
    else await nextPoint(c, work, { ...work.order!.payload, done: r.done + 1 },
      Math.ceil((r.done + 2) * work.totalMs / r.step_count));
  }
  await moveFleet(c, id, next, at);
  if (r.done + 1 === r.step_count) await c.query('DELETE FROM orbital_courses WHERE id=$1', [course]);
  else {
    await c.query('UPDATE orbital_courses SET done=done+1 WHERE id=$1', [course]);
    if (!work) await wake(c, { ...r, done: r.done + 1 });
  }
};
