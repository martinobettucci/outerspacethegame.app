/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** What the inside of a fuel cell plant shows, read from what its owner already sees. */
import { BUILDINGS, FEED_DAYS, RECIPES } from '@atg/shared';
import { refineryFacts, type RefineryFacts } from './refinery';
import type { RoomState } from './roomPlan';

/** The recipes, the goods, the stops and the bench are read by the same rules as in a refinery. */
export type FuelcellFacts = RefineryFacts & { outside: NonNullable<RoomState['outside']> };

/** Only the batches of a day are its own: the same stock lasts a shorter time here. */
export function fuelcellFacts(state: RoomState, open: boolean, crew: number): FuelcellFacts {
  const facts = refineryFacts(state, open, crew), level = Math.min(3, Math.max(1, state.building.level));
  const batches = BUILDINGS.fuelcell_plant.batchesPerDayByLevel![level - 1]!;
  const { inputs } = Object.values(RECIPES).find((r) => r.outputs.fuel_cells && facts.crystal in r.inputs)!;
  const held = (r: (typeof facts.feeds)[number]['resource']) => Math.max(0, state.planet.stock?.[r]?.amount ?? 0);
  return { ...facts, outside: state.outside ?? { daylight: 1, fall: null }, feeds: facts.feeds.map((f) => ({ ...f, share: Math.min(1, held(f.resource) / (inputs[f.resource]! * batches * FEED_DAYS)) })) };
}
