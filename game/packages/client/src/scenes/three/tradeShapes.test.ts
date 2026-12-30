/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { Object3D } from 'three';
import { afterAll, expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { compareLevels, compareShapes } from './frontDifference';
import { machine, placed } from './productionCases';
import { tradeCases, tradeKeys, tradePlant } from './tradeCases';
import { equipment } from './worksite/equipment';
import { mechanisms } from './worksite/site';
import { dockMachine } from './worksite/mount';

type Fitting = (typeof tradeCases)[number];
const cache = new Map<string, { front: Object3D; plot: Object3D; free(): void }>();
const name = (f: Fitting) => [f.key, f.recipe, f.level].join('/');
async function views(f: Fitting) {
  const match = cache.get(name(f));
  if (match) return match;
  const site = tradePlant(f.key, f.recipe, f.level), plot = placed(site), actor = await machine(site);
  const front = dockMachine(actor);
  const pair = { plot, front, free() { actor.dispose(); disposeTree(plot); } };
  cache.set(name(f), pair);
  return pair;
}
afterAll(() => { for (const pair of cache.values()) pair.free(); });

it.each(tradeCases)('opens a different process at $key $recipe level $level', async f => {
  const { front, plot } = await views(f);
  expect(compareShapes(plot, front).copy).toBe(false);
  for (const other of tradeCases) {
    if (name(other) >= name(f)) continue;
    if (other.key === f.key && other.recipe !== f.recipe && other.level !== f.level) continue;
    const second = await views(other);
    if (other.key === f.key) {
      // Compare all three pairs of levels, including first against last.
      // Compare the three lab fittings at each level, with the power off.
      for (const [view, now] of [['plot', plot], ['front', front]] as const) {
        const fit = compareLevels(second[view], now);
        expect.soft(fit.same, view + ' ' + name(other) + ' ' + JSON.stringify(fit)).toBe(false);
      }
    } else {
      const match = compareShapes(second.front, front);
      expect.soft(match.copy, name(other) + ' ' + JSON.stringify(match)).toBe(false);
    }
  }
}, 30_000);

it.each(tradeCases.filter(f => f.level === 3))('rejects a disguised plot, borrowed machine or repeated level of $key $recipe', async f => {
  const { plot, front } = await views(f);
  for (const aim of [plot, front]) {
    const duplicate = aim.clone(true);
    duplicate.scale.multiplyScalar(.63);
    duplicate.rotateY(Math.PI / 2);
    duplicate.position.set(1, -.4, 3);
    expect(compareShapes(aim, duplicate).copy).toBe(true);
  }
  expect(compareLevels(front, front).same).toBe(true);
}, 30_000);
it('reserves the five machine builders to their own sites in the catalogue', async () => {
  const identities = new Map<unknown, string[]>();
  for (const [site, mechanism] of Object.entries(mechanisms)) {
    const build = await equipment[mechanism]();
    identities.set(build, [...identities.get(build) ?? [], site]);
  }
  for (const key of tradeKeys) {
    const builder = await equipment[mechanisms[key]]();
    expect(identities.get(builder)).toEqual([key]);
  }
});
