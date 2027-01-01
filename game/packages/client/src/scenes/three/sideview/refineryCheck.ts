/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import { REFINERY_RECIPES, type RefineryRecipe, type RefineryState } from '../../../interior/refinery';
import { rooms } from './rooms';
import { sampleRefinery } from './sampleRoom';
import type { Builder } from './stage';

export const LONG = Number(process.env.ROOM_SECONDS ?? 0), levels = [1, 2, 3] as const;

export const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [740, 340, 314], [1920, 860, 345],
  [1217, 844, 346], [871, 844, 0], [1073, 664, 314], [759, 664, 0], [1058, 478, 314], [744, 478, 0],
  [863, 304, 314], [549, 304, 0], [686, 664, 0], [638, 664, 0]] as const;

/** Give the people and drives their first real pose before the check takes its bearings. */
export const awake: Builder = function* (stage, plan, root) {
  const scene = yield* rooms.refinery.build(stage, plan, root);
  for (let frame = 0; frame < 15; frame++) scene.tick(0.1, () => true);
  return scene;
};

type Options = NonNullable<Parameters<typeof sampleRefinery>[2]>;
interface Case { name: string; state: RefineryState; pace: number; options: Options }

/** Exercise every state at every level. In a long watch cross each one with all four recipes. */
export function watches(cases: (level: number, recipe: RefineryRecipe) => Case[]) {
  return levels.flatMap((level) => REFINERY_RECIPES.flatMap((recipe, i) =>
    cases(level, recipe).flatMap(({ name, state, pace, options }, j) =>
      LONG || (j + level) % REFINERY_RECIPES.length === i
        ? [{ level, recipe, name, state, pace, plan: sampleRefinery(level, pace, { recipe, ...options }) }] : [])));
}
