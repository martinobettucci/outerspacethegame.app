/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { Object3D } from 'three';
import { afterAll, expect, it } from 'vitest';
import { disposeTree } from './atelier';
import type { Factory } from './colonyModels';
import { compareLevels, compareShapes } from './frontDifference';
import { factoryPlant, factoryRecipes } from './factoryCases';
import { machine, placed } from './productionCases';
import { dockMachine } from './worksite/mount';

const keys = Object.keys(factoryRecipes) as Factory[], ends: (() => void)[] = [];
afterAll(() => ends.forEach(end => end()));
async function views(key: Factory, level: number, recipe = factoryRecipes[key][0]!) {
  const plant = factoryPlant(key, recipe, level), plot = placed(plant), actor = await machine(plant);
  ends.push(() => { disposeTree(plot); actor.dispose(); });
  return { key, plot, front: dockMachine(actor) as Object3D };
}

it.each([1, 2, 3])('lends no machinery of the five factories to another one, nor to a map model at level %i', async level => {
  const all = [];
  for (const key of keys) all.push(await views(key, level));
  // Two map models share the ordinary foundation. They are not compared.
  for (const [i, a] of all.entries()) for (const [j, b] of all.entries()) for (const view of ['plot', 'front'] as const) {
    if (view === 'front' && j >= i) continue;
    const match = compareShapes(b[view], a.front);
    expect.soft(match.copy, a.key + ' / ' + b.key + ' ' + view + ' ' + JSON.stringify(match)).toBe(false);
  }
}, 60_000);

it('refuses one machine shown by two factories, whatever its place, size or turn', async () => {
  const { front } = await views('smelter', 2), lent = front.clone(true);
  lent.scale.multiplyScalar(.7);
  lent.position.set(2, 1, -1);
  expect(compareShapes(front, lent).copy).toBe(true);
}, 30_000);

it.each(keys)('adds a stage of the %s that shows at a glance, on the map and in the machinery', async key => {
  const levels = [await views(key, 1), await views(key, 2), await views(key, 3)];
  for (const view of ['plot', 'front'] as const) {
    for (const n of [0, 1]) {
      const change = compareLevels(levels[n]![view], levels[n + 1]![view]);
      expect(change.same, view + ' ' + (n + 1) + ' ' + JSON.stringify(change)).toBe(false);
    }
    expect(compareLevels(levels[1]![view], levels[1]![view]).same).toBe(true);
  }
}, 60_000);
