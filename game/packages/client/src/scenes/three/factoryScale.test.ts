/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { ALL_RESOURCE_IDS, recipesForBuilding, type CrystalResource } from '@atg/shared';
import { Box3 } from 'three';
import { expect, it } from 'vitest';
import { cuts } from './architecture/factoryCycles';
import { factoryPlant, factoryRecipes } from './factoryCases';
import { partsOf } from './jointSkin';
import { machine } from './productionCases';

const metres = 15;
async function boxes(key: Parameters<typeof factoryPlant>[0], recipe: string | null, pattern: RegExp, level = 1) {
  const actor = await machine(factoryPlant(key, recipe, level));
  try {
    return partsOf(actor.group).filter(p => pattern.test(p.name)).map(p => {
      const seat = p.rest && p.mobile ? p.rest : p.geometry.getAttribute('position').array.subarray(3 * p.first, 3 * (p.first + p.count));
      return new Box3().setFromArray(seat);
    });
  } finally { actor.dispose(); }
}
const wide = (b: Box3) => b.max.x - b.min.x, tall = (b: Box3) => b.max.y - b.min.y;

it.each(['refinery', 'fuelcell_plant'] as const)('carries in the %s as many cells as one batch makes, at the size of those in the stores', async key => {
  for (const recipe of recipesForBuilding(key)) {
    const made = Object.values(recipe.outputs).reduce<number>((n, tons) => n + (tons ?? 0), 0);
    const parts = await boxes(key, recipe.id, key === 'refinery' ? /^cellTray$/ : /^cellTray\/in\d$/);
    // The foot of a cell, then its contact on top, as on the racks of the plots.
    const ends = parts.filter(b => Math.abs(wide(b) - .058) < 1e-6 && Math.abs(tall(b) - .008) < 1e-6);
    const feet = ends.filter(b => b.min.y - Math.min(...ends.map(e => e.min.y)) < 1e-6);
    expect(feet, recipe.id).toHaveLength(made);
    for (const foot of feet) {
      const over = parts.filter(b => Math.abs(b.min.x + b.max.x - foot.min.x - foot.max.x) < 1e-6 &&
        Math.abs(b.min.z + b.max.z - foot.min.z - foot.max.z) < 1e-6);
      expect((Math.max(...over.map(b => b.max.y)) - foot.min.y) * metres).toBeCloseTo(1.83, 5);
    }
  }
});

it('gives each crystal its own facets, slenderness and colour', async () => {
  const kinds = Object.keys(cuts) as CrystalResource[];
  expect(kinds.sort()).toEqual(ALL_RESOURCE_IDS.filter(id => id.startsWith('crystal_')).sort());
  const looks = kinds.map(k => [cuts[k].sides, cuts[k].slim, cuts[k].cap].join('/'));
  expect(new Set(looks).size).toBe(kinds.length);
  expect(new Set(kinds.map(k => cuts[k].body)).size).toBe(kinds.length);
  for (const recipe of factoryRecipes.crystal_extractor) {
    const [stone] = (await boxes('crystal_extractor', recipe, /^sample$/)).sort((a, b) => tall(b) - tall(a));
    // A block that two people could not lift, no taller than a person.
    expect(tall(stone!) * metres).toBeGreaterThan(1);
    expect(tall(stone!) * metres).toBeLessThan(4);
  }
});

it('casts narrow bars for light steel and one broad plate for heavy steel', async () => {
  const light = await boxes('smelter', 'steel_l', /^rollTable\/billet$/), heavy = await boxes('smelter', 'steel_h', /^rollTable\/billet$/);
  expect([light.length, heavy.length]).toEqual([3, 1]);
  const across = (b: Box3) => b.max.z - b.min.z;
  expect(across(heavy[0]!)).toBeGreaterThan(3 * across(light[0]!));
});
