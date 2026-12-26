/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import type pg from 'pg';
import type { worldCharter } from '@atg/shared';
import { rollCharterPlanet } from '../gen/rolls.js';
import {
  inspectGrants,
  safeGrantReport,
  type GrantStatement,
  type GrantTitle,
  type JournalObservation,
} from './grantMeasure.js';

/** One private, repeatable-read development snapshot. The ledger records a flow
 * on creation. Mining, gifting and loss of the planet do not reverse the flow. */
export async function inspectCharters(c: pg.PoolClient) {
  const files = await c.query<GrantStatement>(`SELECT id,owner_id AS owner,universe AS realm,
   coalesce(ended_ms,created_ms)::float AS at,phase AS state,worlds AS count,
   ARRAY(SELECT w->>'id' FROM jsonb_array_elements(results) w) AS "worldIds"
   FROM world_charters ORDER BY id`);
  const worlds = await c.query<
    GrantTitle & { ruined: boolean; seed: string; grade: worldCharter.MinimumGrade | null; share: number }
  >(`
   SELECT b.id,o.universe AS realm,b.charter_id AS docket,
          (extract(epoch from b.created_at)*1000)::float AS at,
          b.config->'annihilated'='true'::jsonb AS ruined,
          b.seed,d.minimum_grade AS grade,
          coalesce((d.terms->>'depositPercent')::int,100) AS share,
          (SELECT jsonb_object_agg(resource,initial_t) FROM deposits WHERE body_id=b.id) AS initial
     FROM bodies b JOIN world_charters d ON d.id=b.charter_id
     CROSS JOIN observation_origin o WHERE o.singleton ORDER BY b.id`);
  const entries = await c.query<JournalObservation>(`SELECT source_key AS id,effective_ms::float AS at,
      o.universe AS realm,evidence->'deposits' AS deposits
   FROM economic_observations e CROSS JOIN observation_origin o
   WHERE o.singleton AND stream='registration' ORDER BY sequence`);
  // Only a supernova erases the physical initial deposit rows. Reproduce
  // the original draw before reconciliation, never recreate the world or
  // silently reconstruct missing deposits on a surviving body.
  let reconstructed = 0;
  const titles: GrantTitle[] = worlds.rows.map(({ ruined, seed, grade, share, ...t }) => {
    if (!ruined || t.initial != null) return t;
    reconstructed++;
    const { planet } = rollCharterPlanet(seed, grade, share);
    return { ...t, initial: Object.fromEntries(planet.deposits.map((d) => [d.resource, d.initialT])) };
  });
  const result = inspectGrants({ statements: files.rows, titles, journal: entries.rows });
  return { ...safeGrantReport(result), reconstructed };
}
