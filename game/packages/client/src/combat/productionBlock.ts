/** @spec docs/BACKLOG.md#O4 | docs/BACKLOG.md#O1-112 | docs/COMBAT.md §4 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/**
 * What closes the order of a ground unit of a level on a world. Read by the key
 * of the production list and by the list of the places where a stock is spent.
 */
import { UNITS, type GroundCard, type GroundLine, type GroundWorld } from '@atg/shared';

export type ProductionBlock = 'tech' | 'politics' | 'prerequisite' | 'district' | 'level' | 'rate' | 'space' | null;

export function productionBlock(
  world: Pick<GroundWorld, 'military' | 'capacity'>,
  card: Pick<GroundCard, 'key' | 'unlocked' | 'available' | 'missing'>,
  level: number,
  district?: Pick<GroundLine, 'level' | 'durationMs'>,
): ProductionBlock {
  if (!card.unlocked && !card.available) return 'tech';
  if (!world.military) return 'politics';
  if (!card.unlocked) return card.missing.length ? 'prerequisite' : null;
  if (!district) return 'district';
  if (district.level < level) return 'level';
  if (!district.durationMs) return 'rate';
  return UNITS[card.key].size === 'l' && world.capacity.l === 0 ? 'space' : null;
}
