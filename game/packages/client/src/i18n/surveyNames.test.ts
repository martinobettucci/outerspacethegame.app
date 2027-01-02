/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @verifies docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O1-41 | docs/MVP.md §3 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { describe, expect, it } from 'vitest';
import { RESOURCES, TECH_NODES, type ResourceId, type TechNodeKey } from '@atg/shared';
import { surveyName } from './surveyNames';
import { resourceName } from './terms';

describe('names in a survey report', () => {
  const nodes = Object.keys(TECH_NODES) as TechNodeKey[];
  it.each(['en', 'fr'] as const)('never prints an internal key in %s', (lang) => {
    for (const key of [...nodes, 'temperate', 'hot', 'cold', 'poison', 'active']) expect(surveyName(lang, key)).not.toMatch(/_|\bunit\b/);
    for (const id of Object.keys(RESOURCES) as ResourceId[]) expect(resourceName(lang, id)).not.toContain('_');
  });
  it('has a French name for every technology and work state', () => {
    // These words are spelled the same in both languages.
    const shared = ['mine', 'casino', 'gear_vivarium'];
    for (const key of [...nodes, 'constructing', 'demolishing', 'retooling'])
      if (!shared.includes(key)) expect(surveyName('fr', key), key).not.toBe(surveyName('en', key));
  });
  it('uses the words of the other stations', () => {
    expect(surveyName('en', 'unit_turret_light')).toBe('light turret');
    expect(surveyName('fr', 'unit_turret_light')).toBe('tourelle légère');
    expect(surveyName('en', 'crystal_extractor')).toBe('crystal extractor');
    expect(surveyName('fr', 'colony_program')).toBe('programme colonial');
  });
});
