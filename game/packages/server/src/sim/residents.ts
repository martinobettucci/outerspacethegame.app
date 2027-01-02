/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { censusTrades, hasLivingResidents } from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * Written census of a world. Callers hold its lock through the rate rebase.
 */
import { bury, hasResidents, normalizeDemographicCounters, otherPeoples, settleResidents,
  countDeaths, type People, type Residents } from '@atg/shared';
import type pg from 'pg';
import { extinguishPlanet } from './extinction.js';
import { recomputePlanetRates, type ProductionSnapshot } from './rebase.js';
import { thinShifts } from './shifts.js';

export { countDeaths } from '@atg/shared';

/** Some peoples have just lost what keeps them alive. The others live on, and
 * the world is abandoned only when nobody is left. */
export async function losePeoples(client: pg.PoolClient, snap: ProductionSnapshot, peoples: readonly People[], nowMs: number) {
  let loss = bury(snap.residents, Infinity, peoples);
  let census = settleResidents(loss.left);
  if (!hasResidents(census.population)) {
    const { rejoinBeforeExtinction } = await import('../services/groundSettlement.js');
    if (await rejoinBeforeExtinction(client,snap.bodyId,nowMs)) {
      snap = (await recomputePlanetRates(client,snap.bodyId,nowMs))!;
      loss = bury(snap.residents,Infinity,peoples);
      census = settleResidents(loss.left);
    }
    if (!hasResidents(census.population)) return extinguishPlanet(client, snap, nowMs);
  }
  const { residents, pyramid, population } = census;
  const { lost } = loss;
  const counters = normalizeDemographicCounters(snap.demoCounters);
  countDeaths(counters, lost);
  await client.query(
    `UPDATE bodies SET population=$2, pop_children=$3, pop_seniors=$4, peoples=$5, demo_counters=$6, trades=$7,
       rescue_loss=rescue_loss OR $8 WHERE id=$1`,
    [snap.bodyId, population, pyramid.children, pyramid.seniors, otherPeoples(residents), counters,censusTrades(snap.trades,snap.pyramid,pyramid),
      hasLivingResidents(snap.residents) && !hasLivingResidents(residents)],
  );
  await thinShifts(client, snap.bodyId, snap.pyramid.actives, pyramid.actives);
  await recomputePlanetRates(client, snap.bodyId, nowMs);
}
