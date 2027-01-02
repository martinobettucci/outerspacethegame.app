/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import {
  GROUND, emptyParty, groundWorkplaces, type DescentPlan, type GroundBattle, type GroundColony,
  type GroundManifest, type GroundOrder, type GroundPost, type LeafletTerms, type LeafletResult,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { lockFleets } from './hullLocks.js';
import { groundTime, releasedPost } from './groundSteps.js';
import type { CombatReader } from './combatRules.js';

export const noInstructions = (): GroundOrder => ({ call: emptyParty().trades, priority: [], leaflet: 'refuse' });

export interface Front {
  id: string;
  body_id: string;
  name: string;
  x: number;
  y: number;
  owner_id: string;
  defender_id: string;
  actor_id: string;
  started_at: Date;
  touched_at: Date | null;
  next_at: Date | null;
  phase: 'descent' | GroundBattle['outcome'];
  battle: Omit<GroundBattle, 'posts' | 'reserve'> | null;
  command: GroundOrder | null;
  /** Loaded only for the defender, before any posting. */
  standing?: GroundOrder | null;
  priority: string[];
  attack_version: number;
  defence_version: number;
  leaflet_phase?: LeafletTerms | LeafletResult | null;
  leaflet_envoy?: string | null;
  leaflet_sent_at?: Date | null;
  leaflet_due_at?: Date | null;
}

export interface Landing {
  id: string;
  operation_id: string;
  ship_id: string;
  manifest: GroundManifest;
  plan: DescentPlan;
  step: number;
  phase: 'descent' | 'waiting' | 'turned' | 'wreck' | 'ashore';
  due_at: Date | null;
  landed_at: Date | null;
}

type Client = pg.PoolClient;

/** Include the port's reserve hulls and any committed carrier before
 * locking the units, hold and operation. Never follow a foreign order ID. */
export async function lockFront(c: Client, id: string, player?: string, hulls: string[] = [], ports: string[] = []) {
  const { rows: [site] } = await c.query(
    `SELECT body_id,actor_id FROM ground_operations WHERE id=$1 AND ended_at IS NULL
       AND ($2::uuid IS NULL OR owner_id=$2 OR defender_id=$2)`, [id,player ?? null]);
  if (!site) return;
  await lockFleets(c, async () => {
    const { rows } = await c.query(
      `SELECT id FROM ships WHERE docked_body_id=$1
       UNION SELECT ship_id FROM ground_landings WHERE operation_id=$2 AND phase='descent'`, [site.body_id,id]);
    return [site.actor_id, ...hulls, ...rows.map(r => r.id)];
  }, [site.body_id, ...ports]);
  await c.query('SELECT id FROM ground_units WHERE body_id=$1 ORDER BY id FOR UPDATE', [site.body_id]);
  await c.query('SELECT id FROM combat_operations WHERE id=$1 FOR UPDATE', [id]);
  const { rows: [front] } = await c.query<Front>(
    `SELECT g.*,b.name,b.x,b.y FROM ground_operations g JOIN bodies b ON b.id=g.body_id
       WHERE g.id=$1 AND g.ended_at IS NULL FOR UPDATE OF g`, [id]);
  return front;
}

export async function readPosts(c: CombatReader, id: string) {
  const { rows } = await c.query<{post: GroundPost}>(
    'SELECT post FROM ground_sites WHERE operation_id=$1 AND NOT destroyed ORDER BY building_id', [id]);
  return rows.map(p => p.post);
}

export async function currentBattle(c: Client, front: Front, reserve: GroundColony): Promise<GroundBattle> {
  if (!front.battle) throw new Error('Missing ground rolls at a due hour');
  return { ...front.battle, posts: await readPosts(c,front.id), reserve };
}

/** One state write per edge. A removed site keeps its receipt but no vote. */
export async function storeBattle(c: Client, front: Front, state: GroundBattle, at: number, quiet = false) {
  const { reserve: _local, posts, ...battle } = state;
  const touch = front.touched_at ?? new Date(at);
  const next = battle.outcome === 'fighting'
    ? new Date(groundTime(touch.getTime(), battle.hour + 1, config.TIME_SCALE)) : null;
  await c.query(`UPDATE ground_operations SET touched_at=$2,next_at=$3,battle=$4,phase=$5,ended_at=$6,
      command=CASE WHEN $7 THEN command ELSE NULL END
    WHERE id=$1`, [front.id, touch, next, battle, battle.outcome, next ? null : new Date(at), quiet]);
  await c.query(`UPDATE ground_sites SET destroyed=true,post=post || $3::jsonb WHERE operation_id=$1 AND NOT destroyed
    AND NOT (building_id=ANY($2::uuid[]))`, [front.id,posts.map(p => p.id),releasedPost]);
  if (posts.length) await c.query(
    `INSERT INTO ground_sites(operation_id,building_id,post)
     SELECT $1,(p->>'id')::uuid,p FROM jsonb_array_elements($2::jsonb) p
     ON CONFLICT(operation_id,building_id) DO UPDATE SET post=excluded.post`, [front.id,JSON.stringify(posts)]);
  if (next) await enqueue(c, 'ground_hour', next, {id:front.id, hour:battle.hour + 1});
}

/** Close only the actual opening workplaces. A destroyed or newly built
 * site cannot obtain a reopening from a prior building on the same plot. */
export async function workplaces(c: Client, front: Front, state: GroundBattle | null, at: number) {
  const ids = state ? groundWorkplaces(state) : [];
  await c.query(`UPDATE buildings SET ground_stop=NULL,
      status=CASE WHEN ground_reopens_at IS NULL THEN 'active' ELSE 'occupied' END
      WHERE body_id=$1 AND ground_stop=$2 AND NOT (id=ANY($3::uuid[]))`, [front.body_id,front.id,ids]);
  if (!ids.length) return;
  if (state?.outcome === 'taken') {
    for (let hour=1; hour<=GROUND.restart; hour++) {
      const sites = state.posts.filter(p => p.restart === hour).map(p => p.id);
      if (!sites.length) continue;
      const due = new Date(groundTime(at, hour, config.TIME_SCALE));
      await c.query(`UPDATE buildings SET status='occupied',ground_stop=NULL,
          ground_reopens_at=greatest(ground_reopens_at,$2)
        WHERE body_id=$1 AND status IN ('active','occupied') AND id=ANY($3::uuid[])`, [front.body_id,due,sites]);
      await enqueue(c, 'ground_reopen', due, {id:front.id, bodyId:front.body_id});
    }
  } else {
    await c.query(`UPDATE buildings SET status='occupied',ground_stop=$2
      WHERE body_id=$1 AND status IN ('active','occupied') AND id=ANY($3::uuid[]) AND ground_stop IS DISTINCT FROM $2`, [front.body_id,front.id,ids]);
  }
}
