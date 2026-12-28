/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { expect, it } from 'vitest';
import type { BuildingKey } from '@atg/shared';
import { disposeTree } from './atelier';
import type { Factory } from './colonyModels';
import { factoryFaults } from './factoryCheck';
import { factoryJobs, factoryPlant, factoryRecipes } from './factoryCases';
import { machine, placed } from './productionCases';

const climates = ['hot', 'cold', 'poison'];
/** Read the solids of one factory against each other over a whole cycle: both
 * views, every level, every recipe or order. The equipment that a climate adds
 * around the map model is read at the level that fills the plot most. */
export function clearsEverything(key: Factory & BuildingKey) {
  const jobs = key === 'workshop' ? factoryJobs : [undefined];
  it.each([1, 2, 3])('lets no part of the ' + key + ' go through another at level %i', async level => {
    for (const recipe of factoryRecipes[key]) {
      const plant = factoryPlant(key, recipe, level), actor = await machine(plant);
      try {
        for (const job of jobs)
          expect(factoryFaults(actor.group.children[0]!, { job }), [recipe, job, 'machinery'].join(' ')).toEqual([]);
        for (const climate of level === 3 && recipe === factoryRecipes[key][0] ? ['temperate', ...climates] : ['temperate']) {
          const plot = placed(plant, climate);
          try {
            for (const job of jobs)
              expect(factoryFaults(plot, { job, inspect: false }), [recipe, job, climate, 'map'].join(' ')).toEqual([]);
          } finally { disposeTree(plot); }
        }
      } finally { actor.dispose(); }
    }
  }, 120_000);
}
