/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import {
  decideLeaflet, leafletDeadline, leafletHour, surrenderGround, type GroundBattle, type LeafletAnswer,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { guards } from '../messages/catalogue.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { localReserve } from './groundCensus.js';
import { resumeGroundWatch } from './combatWatch.js';
import { alertGround } from './groundReports.js';
import { endFront } from './groundSettlement.js';
import { groundTime } from './groundSteps.js';
import { currentBattle, storeBattle, type Front } from './groundStore.js';
import { closeTerms, currentHour, envoy, offerEnvoy, pendingTerms } from './groundTerms.js';
import { CommandError } from './planets.js';

type Client = pg.PoolClient;
const unavailable = () => new CommandError('not_available',guards.groundTalks);

async function refuse(c: Client, front: Front, at: number) {
  await closeTerms(c,front,at,'refused');
  await alertGround(c,front,at,'refused');
  await resumeGroundWatch(c,front.body_id,front.owner_id,front.defender_id,at);
}

/** Called with the front, M, port and sovereigns locked. No contact,
 * shot, call or independent expiry event is created by a signature. */
export async function offerTerms(c: Client, front: Front, at: number) {
  const officer = await offerEnvoy(c,front,at,true);
  const hour = front.battle && leafletDeadline(front.battle.hour);
  if (!officer || !hour || !front.touched_at) throw unavailable();
  const due = new Date(groundTime(front.touched_at.getTime(),hour,config.TIME_SCALE));
  await c.query(`UPDATE ground_operations SET leaflet_phase='offered',leaflet_envoy=$2,
      leaflet_sent_at=$3,leaflet_due_at=$4,attack_version=attack_version+1,defence_version=defence_version+1
    WHERE id=$1`, [front.id,officer,new Date(at),due]);
  await alertGround(c,front,at,'offered');
}

async function settle(c: Client, front: Front, at: number, decision: 'surrendered' | 'withdrawn',
  snapshot?: ProductionSnapshot, frozen?: GroundBattle) {
  const snap = snapshot ?? await recomputePlanetRates(c,front.body_id,at);
  if (!snap) throw Error('Missing world at ground agreement');
  const state = frozen ?? await currentBattle(c,front,localReserve(snap));
  // A destroyed workplace loses its vote even between two hours.
  const { rows } = await c.query('SELECT id FROM buildings WHERE body_id=$1',[front.body_id]);
  const live = new Set(rows.map(r => r.id));
  const posts = state.posts.filter(p => live.has(p.id));
  if (!posts.length || !state.attacker.trades.soldier) return endFront(c,front,at,state,snap);
  const resolved = decision === 'surrendered' ? surrenderGround({ ...state, posts }) : state;
  await endFront(c,front,at,resolved,snap,decision);
}

export async function signTerms(c: Client, front: Front, at: number, side:'attack' | 'defence', answer: LeafletAnswer) {
  const phase = pendingTerms(front);
  if (!phase || !currentHour(front,at) || !front.leaflet_due_at || at >= front.leaflet_due_at.getTime()
    || !front.leaflet_sent_at || at < front.leaflet_sent_at.getTime() || !await envoy(c,front,at,true)) throw unavailable();
  const decision = decideLeaflet(phase,side,answer);
  if (!decision) throw unavailable();
  if (decision === 'countered') {
    await c.query(`UPDATE ground_operations SET leaflet_phase='countered',
      attack_version=attack_version+1,defence_version=defence_version+1 WHERE id=$1`,[front.id]);
  } else if (decision === 'refused') return refuse(c,front,at);
  else return settle(c,front,at,decision);
  await alertGround(c,front,at,decision);
}

/** The original ground_hour owns equality. The next posting is always
 * counted from touchdown. Neither elapsed time nor a hidden order can
 * turn into an extra shot when the worker restarts. */
export async function quietHour(c: Client, front: Front, at: number, snap: ProductionSnapshot, state: GroundBattle) {
  const phase = pendingTerms(front);
  if (!phase || !front.leaflet_due_at) throw Error('Missing offer at a quiet hour');
  if (!state.posts.length || !state.attacker.trades.soldier) return endFront(c,front,at,state,snap);
  const next = leafletHour(state);
  const present = await envoy(c,front,at,true);
  if (!present || at >= front.leaflet_due_at.getTime()) {
    const standing = (front.command ?? state.order).leaflet;
    const decision = present ? decideLeaflet(phase,'clock',standing) : 'refused';
    if (decision === 'surrendered') return settle(c,front,at,decision,snap,next);
    await refuse(c,front,at);
  }
  await storeBattle(c,front,next,at,true);
}
