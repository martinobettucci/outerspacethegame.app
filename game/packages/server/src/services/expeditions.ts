/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import type { CommandFleet, ExpeditionDraft, SortieSignal } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { enqueue, type GameEvent } from '../sim/events.js';
import { combatMs, combatTransaction } from './combatRules.js';
import { hullRows } from './combatHulls.js';
import {
  assessFlight,
  commitFlights,
  lockWing,
  releaseReview,
  type FlightReview,
} from './fleetTravel.js';
import { lockFleets } from './hullLocks.js';
import { CommandError } from './planets.js';
import { battleHulls, battleWorld, type LockedStrike } from './strikeGround.js';
import { armTracking, finishSortie } from './pursuitWatch.js';
import { admitWing, fireOnMarked, settleCoincidence } from './reliefFleet.js';

async function fly(c: pg.PoolClient, owner: string, id: string, run: FlightReview, leg: number) {
  await commitFlights(c, owner, id, run);
  await enqueue(c, 'fleet_muster', new Date(run.plan.arrivals), { id, leg });
  if (run.draft.goal.kind === 'vengeance') await armTracking(c, id, run.when);
}

async function engageMarked(
  c: pg.PoolClient,
  owner: string,
  id: string,
  armed: string[],
  target: string,
  when: number,
  strike: LockedStrike | undefined,
) {
  if (!strike) throw new CommandError('not_available', notices.fleetCheck);
  await fireOnMarked(c, owner, armed, target, when, strike);
  // Bind the receipt under the same lock as the successful join. A future
  // encounter with the same ship must never reopen this link.
  const {
    rows: [battle],
  } = await c.query(
    `
    SELECT t.engagement_id FROM combat_participants t JOIN combat_participants f
        ON t.engagement_id=f.engagement_id AND t.side<>f.side
    JOIN ships s ON s.id=f.ship_id AND s.owner_id=$1
    WHERE f.ship_id=ANY($2::uuid[]) AND t.ship_id=$3 LIMIT 1`,
    [owner, armed, target],
  );
  await finishSortie(c, id, 'engaged', battle?.engagement_id);
}

export async function sendExpedition(
  pool: pg.Pool,
  owner: string,
  draft: ExpeditionDraft,
  stamp: string,
  when = gameNow(),
) {
  return combatTransaction(pool, async (c) => {
    const run = await releaseReview(c, owner, draft, stamp, when);
    const { plan, fleet, rally, armed } = run;
    const goal = draft.goal,
      chase = goal.kind === 'vengeance' ? goal : null;
    const {
      rows: [created],
    } = await c.query(
      `INSERT INTO fleet_expeditions(owner_id,formation_id,name,kind,battle_id,side,x,y,
          started_at,due_at,sighting_id,remaining_pc,fuel_floor)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [
        owner,
        fleet.revision ? fleet.id : null,
        fleet.name,
        rally.fight ? 'relief' : chase ? 'vengeance' : 'course',
        rally.fight?.id ?? null,
        rally.fight?.side ?? null,
        plan.to.x,
        plan.to.y,
        new Date(when),
        new Date(plan.arrivals),
        chase?.sightingId ?? null,
        chase?.extraPc ?? 0,
        run.reserve,
      ],
    );
    const id = String(created.id);
    let result: SortieSignal = 'flying';
    if (!plan.instant) await fly(c, owner, id, run, 1);
    else if (rally.fight) {
      await settleCoincidence(c, rally.fight.id, when);
      await admitWing(c, owner, armed, rally.fight.id, rally.fight.side, when);
      result = 'joined';
      await finishSortie(c, id, result);
    } else if (rally.target) {
      await engageMarked(c, owner, id, armed, rally.target, when, rally.strike);
      result = 'engaged';
    } else throw new CommandError('not_available', notices.fleetCheck);
    return { id, result, arrivesAt: plan.arrivals };
  });
}

export async function stopPursuit(pool: pg.Pool, player: string, id: string) {
  return combatTransaction(pool, async (c) => {
    const current = await c.query(
      "SELECT FROM fleet_expeditions WHERE owner_id=$1 AND id=$2 AND kind='vengeance' AND outcome='flying' FOR UPDATE",
      [player, id],
    );
    if (!current.rowCount) throw new CommandError('not_available', notices.pursuitRefused);
    await finishSortie(c, id, 'stopped');
    return { id, result: 'stopped' };
  });
}

async function continueChase(c: pg.PoolClient, mission: pg.QueryResultRow, ids: string[], when: number) {
  const owner = mission.owner_id,
    id = mission.id;
  if (mission.scan_at && combatMs(mission.scan_at) <= when) {
    await finishSortie(c, id, 'lost');
    return;
  }
  const goal = {
    kind: 'vengeance' as const,
    sightingId: mission.sighting_id,
    extraPc: mission.remaining_pc,
    reserve: mission.fuel_floor,
  };
  const rally = await lockWing(c, owner, ids, goal, when, undefined, true);
  const ships = await hullRows(c, 's.id=ANY($1::uuid[]) AND s.owner_id=$2', [ids, owner], true);
  const fleet: CommandFleet = {
    id: mission.formation_id ?? ids[0],
    name: mission.name,
    members: ids,
    revision: 0,
  };
  const draft: ExpeditionDraft = { wing: { solo: ids[0]! }, goal };
  const run = await assessFlight(c, owner, draft, when, { fleet, ships, rally }, true);
  if (run.plan.instant) {
    await engageMarked(c, owner, id, run.armed, rally.target!, when, rally.strike);
    return;
  }
  if (run.plan.distance > mission.remaining_pc + 1e-8) {
    await finishSortie(c, id, 'reserve');
    return;
  }
  const next = mission.leg + 1;
  await c.query(
    `UPDATE fleet_expeditions SET leg=$2,x=$3,y=$4,due_at=$5,remaining_pc=GREATEST(0,remaining_pc-$6),scan_at=NULL WHERE id=$1`,
    [id, next, rally.point.x, rally.point.y, new Date(run.plan.arrivals), run.plan.distance],
  );
  await fly(c, owner, id, run, next);
}

/** The ship handlers settle physical arrivals first. This receipt never
 * moves a late hull or recreates a closed battle. Follow-up refusal rolls
 * back only the follow-up, not the paid journeys preceding it. */
export async function onMuster(c: pg.PoolClient, event: GameEvent) {
  const id = String(event.payload.id),
    when = event.dueAt.getTime();
  const {
    rows: [m],
  } = await c.query("SELECT * FROM fleet_expeditions WHERE id=$1 AND outcome='flying' FOR UPDATE", [id]);
  if (!m || m.leg !== event.payload.leg || combatMs(m.due_at) !== when) return;
  const owner = m.owner_id as string;
  const { rows: pending } = await c.query(
    `SELECT p.*,s.owner_id,s.status,s.x,s.y,s.arrives_at,s.line_course FROM fleet_passages p
  LEFT JOIN ships s ON s.id=p.ship_id WHERE p.expedition_id=$1 AND NOT p.released ORDER BY p.ship_id FOR UPDATE OF p`,
    [id],
  );
  if (
    pending.some(
      (p) =>
        !p.arrived && p.owner_id === owner && (p.line_course?.held ||
          (p.status === 'transit' && (p.line_course?.arrival ?? combatMs(p.arrives_at)) === when)),
    )
  ) {
    // A reordered replay must be inert. The last matching arrival requeues
    // the muster if its original edge was already processed.
    return;
  }
  const ids = pending
    .filter(
      (p) =>
        p.arrived &&
        p.owner_id === owner &&
        ['hovering', 'idle'].includes(p.status) &&
        p.x === m.x &&
        p.y === m.y,
    )
    .map((p) => String(p.ship_id));
  await c.query('UPDATE fleet_passages SET released=true WHERE expedition_id=$1 AND NOT released', [id]);
  if (!ids.length) {
    await finishSortie(c, id, 'interrupted');
    return;
  }
  if (m.kind === 'course') {
    await finishSortie(c, id, ids.length === pending.length ? 'arrived' : 'interrupted');
    return;
  }
  if (m.kind === 'relief') {
    await lockFleets(c, async () => [...ids, ...await battleHulls(c, m.battle_id)],
      async () => battleWorld(c, m.battle_id));
    await settleCoincidence(c, m.battle_id, when);
  }
  await c.query('SAVEPOINT fleet_arrived');
  try {
    if (m.kind === 'relief') {
      await admitWing(c, owner, ids, m.battle_id, m.side, when);
      await finishSortie(c, id, 'joined');
    } else await continueChase(c, m, ids, when);
    await c.query('RELEASE SAVEPOINT fleet_arrived');
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    await c.query('ROLLBACK TO SAVEPOINT fleet_arrived');
    await c.query('RELEASE SAVEPOINT fleet_arrived');
    await finishSortie(
      c,
      id,
      m.kind === 'relief'
        ? 'late'
        : error.code === 'not_found'
          ? 'lost'
          : error.code === 'insufficient_resources'
            ? 'reserve'
            : 'refused',
    );
  }
}
