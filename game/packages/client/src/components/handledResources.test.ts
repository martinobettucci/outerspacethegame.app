/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-52 | docs/DESIGN_SYSTEM_APP.md §§14.81, 14.109
 * @verifies docs/BACKLOG.md#O1-52 | docs/DESIGN_SYSTEM_APP.md §§14.81, 14.109 */
import { RECIPES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { handledResources, routeResources } from './route';

describe('resources of a job, as a screen reader says them', () => {
  it.each(['en', 'fr'] as const)('names every resource of every recipe in %s, never by its key', (lang) => {
    for (const recipe of [...Object.keys(RECIPES), 'extract:ore', 'extract:crystal_temperate', 'engine_hot']) {
      const spoken = handledResources(lang, recipe);
      // A recipe that moves no material has no name to say.
      expect(spoken ? spoken.split(', ') : []).toHaveLength(routeResources(recipe).length);
      expect(spoken, recipe).not.toContain('_');
    }
  });
  it('uses the French names', () => {
    expect(handledResources('fr', 'extract:oxygen')).toBe('oxygène');
  });
});
