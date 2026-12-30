/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { ALL_BUILDING_KEYS, BUILDING_LEVELS, type BuildingKey } from '@atg/shared';
import { afterEach, expect, it } from 'vitest';
import { specimen } from '../../../studies/yard/specimen';
import { disposeTree } from './atelier';
import { compareLevels, compareShapes } from './frontDifference';
import { machine, placed } from './productionCases';
import { dockMachine } from './worksite/mount';
import { mechanismFor } from './worksite/site';

const keys = ['spaceport', 'probe_pad', 'telescope', 'obs_station'] as const;
const ends: (() => void)[] = [];
afterEach(() => { for (const release of ends.splice(0)) release(); });
const plant = (key: BuildingKey, level: number) => specimen(key, 'temperate', null, level, 1).building;
async function views(key: BuildingKey, level: number) {
  const b = plant(key, level), plot = placed(b), actor = await machine(b);
  ends.push(() => { disposeTree(plot); actor.dispose(); });
  return { key, plot, front: dockMachine(actor) };
}

it.each(BUILDING_LEVELS)('has a separate section for each flight service at L%i', async level => {
  const sites = [];
  for (const key of keys) {
    const name = mechanismFor(plant(key, level));
    expect.soft(ALL_BUILDING_KEYS.filter(k => mechanismFor(plant(k, level)) === name)).toEqual([key]);
    sites.push(await views(key, level));
  }
  const radio = await views('diplomatic_district', level);
  for (const [i, a] of sites.entries()) {
    for (const [j, b] of [...sites, radio].entries()) for (const view of ['plot', 'front'] as const) {
      if (view === 'front' && i >= j) continue;
      const match = compareShapes(a.front, b[view]);
      expect.soft(match.copy, a.key + '/' + b.key + ' ' + view + ' ' + JSON.stringify(match)).toBe(false);
    }
  }
}, 60_000);

it.each(keys)('refuses a copied plot, borrowed front and repeated level for %s', async key => {
  const levels = [];
  for (const level of BUILDING_LEVELS) levels.push(await views(key, level));
  for (const view of ['plot', 'front'] as const) {
    const original = levels[1]![view], copy = original.clone(true);
    copy.scale.multiplyScalar(.67);
    copy.position.set(1, .2, -2);
    expect(compareShapes(original, copy).copy).toBe(true);
    expect(compareLevels(original, original).same).toBe(true);
    for (const [i, first] of levels.entries()) for (const next of levels.slice(i + 1)) {
      const change = compareLevels(first[view], next[view]);
      expect.soft(change.same, key + ' ' + view + ' L' + (i + 1) + ' ' + JSON.stringify(change)).toBe(false);
    }
  }
}, 60_000);
