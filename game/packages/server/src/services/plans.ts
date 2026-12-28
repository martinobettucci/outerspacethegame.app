/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  GEAR,
  PLAN_DESIGNS,
  planStockKey,
  SCHEMA_LEVELS,
  type SchemaLevel,
  ARTIFICIAL_LAND,
  effectiveMask,
  type BuildingKey,
  type TechNodeKey,
} from '@atg/shared';
import { article } from '../observatory/materiel.js';
import { display } from '../observatory/clocks.js';
import { CommandError, governingArchetypes } from './planets.js';
import { assertOffSiege } from './combatRules.js';

const planKeys = PLAN_DESIGNS.flatMap((design) => SCHEMA_LEVELS.map((level) => planStockKey(design, level)));
/** Copies in store, by design then by the last level that they allow. */
export async function schemaCopies(
  c: pg.PoolClient,
  bodyId: string,
): Promise<Partial<Record<BuildingKey, Partial<Record<SchemaLevel, number>>>>> {
  const { rows } = await c.query<{ item_key: string; n: number }>(
    'SELECT item_key, count(*)::int AS n FROM available_planet_items WHERE body_id=$1 AND item_key=ANY($2::text[]) GROUP BY item_key',
    [bodyId, planKeys],
  );
  const copies: Awaited<ReturnType<typeof schemaCopies>> = {};
  for (const r of rows) {
    const { design, designLevel } = GEAR[r.item_key]!;
    (copies[design!] ??= {})[designLevel!] = r.n;
  }
  return copies;
}
export async function countedPlans(c: pg.PoolClient, bodyId: string): Promise<Partial<Record<BuildingKey, number>>> {
  return Object.fromEntries(Object.entries(await schemaCopies(c, bodyId))
    .map(([design, levels]) => [design, Object.values(levels).reduce((sum, n) => sum + n, 0)]));
}
function usableDesign(node: TechNodeKey): BuildingKey {
  if (!PLAN_DESIGNS.some((key) => key === node))
    throw new CommandError('not_available', notices.selectDesignOrdinaryBuilding);
  return node as BuildingKey;
}
/** Called under the same world lock as fabrication or research. */
async function requireSettledSurface(c: pg.PoolClient, bodyId: string, design: BuildingKey) {
  const { rows } = await c.query(
    `SELECT config FROM bodies WHERE id=$1 AND body_type='planet' AND NOT awaiting_founders
      AND population>0 AND (config->>'annihilated') IS NULL AND climate <> 'poison'`,
    [bodyId],
  );
  if (!rows[0]) throw new CommandError('not_available', notices.planRequiresInhabitedSurface);
  if (rows[0].config?.artificial && design === 'wind_turbine')
    throw new CommandError('not_available', notices.turbineNeedsWind);
  if (rows[0].config?.artificial && design === ARTIFICIAL_LAND)
    throw new CommandError('not_available', notices.artificialLandNotHere);
  if (rows[0].config?.artificial && (design === 'mine' || design === 'crystal_extractor'))
    throw new CommandError('not_available', notices.designRequiresNaturalGround);
}
/** The source retains its knowledge, including when a political change suspends use. */
export async function authorizePrint(c: pg.PoolClient, id: string, player: string, design: BuildingKey) {
  await requireSettledSurface(c, id, design);
  const { rowCount } = await c.query('SELECT 1 FROM tech_unlocks WHERE body_id=$1 AND node_key=$2', [
    id,
    design,
  ]);
  if (!rowCount) throw new CommandError('not_unlocked', notices.studyDesignHereFirst);
  const authority = await governingArchetypes(c, id, player);
  if (!effectiveMask(authority).has(design))
    throw new CommandError('mask_denied', notices.localGovernmentDoesNotAllow);
}

export async function readPlan(c: pg.PoolClient, id: string, node: TechNodeKey, level: SchemaLevel, now: number) {
  const design = usableDesign(node);
  await requireSettledSurface(c, id, design);
  await assertOffSiege(c, id);
  const key = planStockKey(design, level);
  const { rows } = await c.query(
    `
     DELETE FROM planet_items WHERE id=(
       SELECT id FROM available_planet_items
       WHERE body_id=$1 AND item_key=$2 ORDER BY created_at,id LIMIT 1 FOR UPDATE
     ) RETURNING id`,
    [id, key],
  );
  if (!rows[0])
    throw new CommandError('insufficient_resources', notices.unloadCopyPlanWorldFirst);
  await article(c, now, 'study:' + rows[0].id, 'destroyed', key, 1, 'research');
  await display(c, id, now);
}
