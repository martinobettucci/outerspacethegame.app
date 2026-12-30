/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import type { Object3D } from 'three';
import { afterAll, expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { compareLevels, compareShapes } from './frontDifference';
import { yardKeys } from './architecture/yardOrders';
import { yardCases, yardPlant, yardWorld } from './yardCases';
import { plotOf, sectionOf } from './yardModels';
import { equipment } from './worksite/equipment';
import { mechanisms } from './worksite/site';
import { dockMachine } from './worksite/mount';

type Fitting = (typeof yardCases)[number];
const cache = new Map<string, { front: Object3D; plot: Object3D; free(): void }>();
const name = (f: Fitting) => [f.key, f.recipe, f.level].join('/');
async function views(f: Fitting) {
  const match = cache.get(name(f));
  if (match) return match;
  const b = yardPlant(f.key,f.level,f.recipe), empty = yardWorld(b,[]);
  const plot = plotOf(b,empty), actor = await sectionOf(b,empty), front = dockMachine(actor);
  const pair = { plot, front, free() { actor.dispose(); disposeTree(plot); } };
  cache.set(name(f), pair);
  return pair;
}
afterAll(() => { for (const pair of cache.values()) pair.free(); });

it.each(yardCases)('distinguishes the bare and loaded seats, levels and tools of $key $recipe L$level', async f => {
  const pair = await views(f);
  expect(compareShapes(pair.plot,pair.front).copy).toBe(false);
  const site = yardPlant(f.key,f.level,f.recipe), ordered = plotOf(site), loaded = await sectionOf(site);
  try {
    const match = compareShapes(ordered,dockMachine(loaded));
    expect.soft(match.copy, 'loaded ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
  } finally { disposeTree(ordered); loaded.dispose(); }
  for (const other of yardCases) {
    if (name(other) >= name(f)) continue;
    if (other.key === f.key && other.recipe !== f.recipe && other.level !== f.level) continue;
    const second = await views(other);
    if (other.key === f.key) {
      for (const view of ['plot','front'] as const) {
        const match = compareLevels(second[view],pair[view]);
        expect.soft(match.same, view + ' ' + name(other) + ' / ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
      }
    } else {
      const match = compareShapes(second.front,pair.front);
      expect.soft(match.copy, name(other) + ' / ' + name(f) + ' ' + JSON.stringify(match)).toBe(false);
    }
  }
}, 30_000);

it.each(yardCases.filter(f => f.level === 3))('rejects a rescaled plot, borrowed floor or duplicate stage at $key $recipe', async f => {
  const pair = await views(f);
  for (const model of [pair.plot,pair.front]) {
    const clone = model.clone(true);
    clone.scale.multiplyScalar(.71);
    clone.rotateY(Math.PI/2);
    clone.position.set(1,-.4,3);
    expect(compareShapes(model,clone).copy).toBe(true);
    expect(compareLevels(model,model).same).toBe(true);
  }
},30_000);

it('uses a distinct mechanism and a distinct factory for each host', async () => {
  const names = yardKeys.map(k => mechanisms[k]);
  expect(new Set(names).size).toBe(yardKeys.length);
  const makers = [];
  for (const id of names) makers.push(await equipment[id]());
  expect(new Set(makers).size).toBe(names.length);
});
