/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/BALANCE_LOG.md Rounds 62, 84 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/BALANCE_LOG.md Round 62 | docs/MANUAL_PLAN.md §10.134 */
import type { BuildingKey } from './buildings.js';
import { jobsOptimal } from './popv2.js';
import { recommendedCrew, TRACE_MINING_T_PER_DAY } from './formulas.js';
import { BASIC_RESOURCES, type CostBundle } from './resources.js';

/** Permanent state of an existing mine. Kept out of the recipes offered
 * at placement and retooling. Price and duration [TUNE], Round 62. */
export const GENERIC_MINE = {
  recipe: 'generic_mine',
  level: 3,
  limit: 1,
  cost: { ore: 48, carbon: 24, silicon: 24 } satisfies CostBundle,
  hours: 72,
  /** Ceiling at the recommended level 3 crew, full run and room in store. */
  totalPerDay: BASIC_RESOURCES.length * TRACE_MINING_T_PER_DAY,
} as const;

/** A conversion keeps the posts of the mine, including the population scale. */
export const levelThreeMineCrew = (population: number) =>
  recommendedCrew(jobsOptimal('mine', GENERIC_MINE.level, population));

/** Owner's list of idle industries. Distinguish the two uses of a mine. */
export type StoppedIndustry = BuildingKey | typeof GENERIC_MINE.recipe;

/** The display and the order use the same reasons. The caller has already
 * checked the owner. The database enforces the reservation as well. */
export function genericMineBlock(
  site: { key: string; recipe: string | null; level: number; status: string;
    condition?: { hp: number; abandoned: boolean; repairDueAt: unknown } },
  artificial: boolean, taken: boolean,
) {
  if (artificial) return 'noDepositsOrTraceExtraction';
  if (site.key !== 'mine') return 'genericMineOnly';
  if (site.recipe === GENERIC_MINE.recipe) return 'alreadyGenericMine';
  if (site.level !== GENERIC_MINE.level) return 'genericMineLevel';
  if (site.condition?.abandoned || site.condition?.hp === 0) return 'genericMineRuined';
  if (site.condition?.repairDueAt != null) return 'repairsAreProgress';
  if (site.status !== 'active') return 'siteBeActiveFreeStructural';
  if (taken) return 'genericMineTaken';
  return null;
}
