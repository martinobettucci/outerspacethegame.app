/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { combineParties, emptyParty, emptyResidents, hasLivingResidents, partySize, type GroundBattle, type GroundParty } from '@atg/shared';
import type pg from 'pg';
import { surfaceStrike } from '../sim/debrisHit.js';
import { recomputePlanetRates, type ProductionSnapshot } from '../sim/rebase.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { conquer } from './combatPlunder.js';
import { resumeGroundWatch } from './combatWatch.js';
import { cleared, stillLegal } from './groundAccess.js';
import { localReserve, writeReserve } from './groundCensus.js';
import { alertGround } from './groundReports.js';
import { lostAtSite, releasedPost, settleFront } from './groundSteps.js';
import { closeTerms } from './groundTerms.js';
import { currentBattle, lockFront, storeBattle, workplaces, type Front, type Landing } from './groundStore.js';
import { CommandError } from './planets.js';

type Client = pg.PoolClient;

/** A relief may already be ashore between two hours. Once read into a
 * posting or the final census this receipt can never be taken again. */
export async function collectRelief(c: Client, id: string, at: number): Promise<GroundParty> {
  const { rows } = await c.query<Landing>(
    `UPDATE ground_landings SET phase='ashore' WHERE operation_id=$1 AND phase='waiting'
       AND landed_at<=$2 RETURNING *`, [id,new Date(at)]);
  return rows.reduce((group, r) => combineParties(group,r.manifest.aboard),emptyParty());
}

/** The port is already held. Before declaring the last residents dead,
 * put the two living rolls back and apply the same demographic rule to them. */
export async function rejoinBeforeExtinction(c: Client, bodyId: string, at: number) {
  const { rows:[row] } = await c.query(
    "SELECT id FROM ground_operations WHERE body_id=$1 AND phase='fighting'",[bodyId]);
  if (!row) return false;
  const front = await lockFront(c,row.id);
  if (!front?.battle) return false;
  await endFront(c,front,at);
  return true;
}

async function finishDescents(c: Client, id: string) {
  await c.query(`UPDATE ground_landings l SET due_at=NULL,phase=CASE WHEN EXISTS
    (SELECT FROM ships s WHERE s.id=l.ship_id AND s.status<>'derelict') THEN 'turned' ELSE 'wreck' END
    WHERE operation_id=$1 AND phase='descent'`,[id]);
}

/** Part of the existing destruction transaction, under its world lock.
 * It already owns the fate of the hulls, holds, reserves and stores. */
export async function loseGround(c: Client, bodyId: string, at: number) {
  const { rows:[front] } = await c.query<Front>(
    `SELECT g.*,b.name FROM ground_operations g JOIN bodies b ON b.id=g.body_id
       WHERE g.body_id=$1 AND g.ended_at IS NULL FOR UPDATE OF g`,[bodyId]);
  if (!front) return 0;
  await closeTerms(c,front,at,'void');
  await finishDescents(c,front.id);
  if (!front.battle) {
    await c.query("UPDATE ground_operations SET phase='cancelled',ended_at=$2 WHERE id=$1",[front.id,new Date(at)]);
    await alertGround(c,front,at,'cancelled');
    return 0;
  }
  const state = await currentBattle(c,front,{ residents:emptyResidents(), trades:{} });
  const loss = lostAtSite(state,await collectRelief(c,front.id,at));
  await storeBattle(c,front,loss,at);
  await workplaces(c,front,loss,at);
  await alertGround(c,front,at,'lost');
  return partySize(loss.attackDead) + partySize(loss.defenceDead);
}

async function releaseCorridor(c: Client, front: Front, at: number, taken: boolean) {
  const { rowCount } = await c.query('DELETE FROM combat_operations WHERE id=$1', [front.id]);
  if (!rowCount || taken) return;
  const { rows: [ship] } = await c.query(
    `UPDATE ships SET status='hovering',docked_body_id=NULL,docked_at=NULL,hover_body_id=$3
       WHERE id=$1 AND owner_id=$2 AND status='docked' AND docked_body_id=$3 RETURNING *`,
    [front.actor_id,front.owner_id,front.body_id]);
  if (!ship) return;
  await surfaceStrike(c,ship,'takeoff',at);
  await rebaseShipDrain(c,ship,at,'tank');
}

function failed(state: GroundBattle, outcome: 'repelled' | 'cancelled'): GroundBattle {
  return { ...state, outcome, posts: state.posts.map(p => ({ ...p,...releasedPost })) };
}

/** Called only under lockFront. The final state, claims, title, arrivals and
 * the report are one transaction. Losing an M cannot delete the local roll. */
export async function endFront(c: Client, front: Front, at: number, resolved?: GroundBattle, world?: ProductionSnapshot,
  agreement?: 'surrendered' | 'withdrawn') {
  const snap = world ?? await recomputePlanetRates(c,front.body_id,at);
  if (!snap) throw new Error('Missing world at ground settlement');
  let state = resolved ?? (front.battle ? await currentBattle(c,front,localReserve(snap)) : null);
  await finishDescents(c,front.id);
  if (!state) {
    await releaseCorridor(c,front,at,false);
    await c.query("UPDATE ground_operations SET phase='cancelled',ended_at=$2 WHERE id=$1", [front.id,new Date(at)]);
    await recomputePlanetRates(c,front.body_id,at);
    await alertGround(c,front,at,'cancelled');
    return;
  }
  const waiting = await collectRelief(c,front.id,at);
  state = { ...state, attacker: combineParties(state.attacker,waiting) };
  if (state.outcome === 'taken' && (!await stillLegal(c,front,at)
      || !state.attacker.trades.soldier || !state.posts.length && !await cleared(c,front,at))) {
    state = failed(state,'cancelled');
  }
  if (state.outcome !== 'taken') state = failed(state,state.outcome === 'repelled' ? 'repelled' : 'cancelled');

  const finish = async (result: GroundBattle) => {
    const won = result.outcome === 'taken';
    const terms = won || agreement === 'withdrawn' ? agreement : undefined;
    await closeTerms(c,front,at,terms ?? 'void');
    await releaseCorridor(c,front,at,won);
    const colony = settleFront(result);
    await writeReserve(c,snap,colony,
      { deaths:partySize(result.defenceDead) + partySize(result.attackDead) });
    const fallen = result.defenceDead.people;
    if (fallen.human + fallen.vess > 0 && !hasLivingResidents(colony.residents))
      await c.query('UPDATE bodies SET rescue_loss=true WHERE id=$1 AND population>=1', [front.body_id]);
    await storeBattle(c,front,result,at);
    await workplaces(c,front,result,at);
    if (won) await conquer(c,front,front.name,at,terms === 'surrendered');
    else await recomputePlanetRates(c,front.body_id,at);
    if (terms) await resumeGroundWatch(c,front.body_id,won ? front.defender_id : front.owner_id,
      won ? front.owner_id : front.defender_id,at);
    if (result.outcome !== 'fighting') await alertGround(c,front,at,terms ?? result.outcome);
  };
  if (state.outcome !== 'taken') return finish(state);
  // A transfer can still be refused by a custody or exchange guard. Undo
  // the *entire* award and settle the same people once under the old title.
  await c.query('SAVEPOINT ground_award');
  try {
    await finish(state);
    await c.query('RELEASE SAVEPOINT ground_award');
  } catch (error) {
    await c.query('ROLLBACK TO SAVEPOINT ground_award');
    await c.query('RELEASE SAVEPOINT ground_award');
    if (!(error instanceof CommandError)) throw error;
    await finish(failed(state,'cancelled'));
  }
}
