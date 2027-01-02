/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { loseHost } from '../custody/incidents.js';
import { loseBuildingStaff, loseOfficers } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
import { settleClimate } from '../services/civilEngineering.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
import { voidExchangeAtPlanet } from '../services/exchange.js';
import { abandonGround } from '../services/combatGround.js';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2.pop “Extinction”; docs/GAME_BOOK.md §10; docs/DESIGN_GUIDE.md §3.2-v2(k). */
/**
 * Transition canonique d'extinction (GB §10, DG §3.2-v2 k, chunk BD).
 *
 * Toutes les voies menant à P=0 passent ici : le monde redevient sauvage,
 * les gouverneurs et les responsables des bâtiments meurent, mais bâtiments/techs/stocks/gisements
 * restent en place pour une éventuelle recolonisation.
 */
import {
  normalizeDemographicCounters,
  type DemographicCounters,
  type Pyramid,
} from '@atg/shared';
import type pg from 'pg';
import { recomputePlanetRates } from './rebase.js';

export interface ExtinctionSnapshot {
  bodyId: string;
  pyramid: Pyramid;
  demoCounters?: unknown;
}

export interface ExtinctionResult {
  counters: DemographicCounters;
  governorsKilled: number;
}

export async function extinguishPlanet(
  client: pg.PoolClient,
  snap: ExtinctionSnapshot,
  nowMs: number,
  opts: { countRemainingAsDeaths?: boolean } = {},
): Promise<ExtinctionResult> {
  await loseHost(client,snap.bodyId,nowMs,'extinction');
  await settleClimate(client,snap.bodyId,nowMs);
  const counters = normalizeDemographicCounters(snap.demoCounters);
  if (opts.countRemainingAsDeaths ?? true) {
    counters.deaths.children += Math.max(0, snap.pyramid.children);
    counters.deaths.actives += Math.max(0, snap.pyramid.actives);
    counters.deaths.seniors += Math.max(0, snap.pyramid.seniors);
  }

  await voidExchangeAtPlanet(client, snap.bodyId, nowMs);
  counters.deaths.actives += await abandonGround(client, snap.bodyId, nowMs, false);
  await loseBuildingStaff(client, nowMs, snap.bodyId, 'extinction');
  const governors=await loseOfficers(client,nowMs,'planet',snap.bodyId,'extinction');
  await client.query(
    `UPDATE buildings SET workforce = 0
     WHERE body_id = $1 AND workforce <> 0`,
    [snap.bodyId],
  );
  // Backfill the actual simulated edge before the ownership trigger fires.
  await client.query(
    `UPDATE buildings SET abandoned_at=$2
      WHERE body_id=$1 AND abandoned_at IS NULL`,[snap.bodyId,new Date(nowMs)]);
  await client.query(
    `UPDATE bodies
        SET owner_id = NULL,
            account_bound_until = CASE WHEN is_starter THEN account_bound_until ELSE NULL END,
            colonized_at = NULL,
            population = 0,
            workforce_remainder = 0,
            pop_children = 0,
            pop_seniors = 0,
            peoples = '{}'::jsonb, trades = '{}',
            illness = 0,
            unemp_over_days = 0,
            clock_deadlines = '{}'::jsonb,
            demo_counters = $2,
            config = COALESCE(config, '{}'::jsonb) - 'innateOffers',
            pop_as_of = to_timestamp($3 / 1000.0)
      WHERE id = $1 AND body_type = 'planet'`,
    [snap.bodyId, JSON.stringify(counters), nowMs],
  );
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind IN ('pop_daily', 'pop_clock')
       AND payload->>'bodyId' = $1`,
    [snap.bodyId],
  );

  // Matérialise les stocks au moment exact de l'extinction, force tous les
  // taux à zéro et purge/replanifie proprement les bords non-population.
  await recomputePlanetRates(client, snap.bodyId, nowMs);
  return { counters, governorsKilled: governors.length };
}
