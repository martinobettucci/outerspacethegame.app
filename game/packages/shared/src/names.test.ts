/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O6-71 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
import { describe, expect, it } from 'vitest';
import {
  ALL_BUILDING_KEYS,
  ALL_HULL_KEYS,
  ALL_RECIPE_IDS,
  ALL_RESOURCE_IDS,
  ALL_TECH_KEYS,
  ALL_UNIT_KEYS,
  buildingEffect,
  ENGINE_TYPES,
  GEAR,
  gearNote,
  knownTerm,
  levelMark,
  recipeName,
  resourceName,
  slotName,
  term,
  technologySubject,
  unitNote,
} from './index.js';
import { buildingNames, gearNames, hullNames, recipeNames, slotNames, unitNames } from './vocabulary/names.js';

const languages = ['en', 'fr'] as const;
const catalogues = {
  buildings: ALL_BUILDING_KEYS,
  units: ALL_UNIT_KEYS,
  hulls: ALL_HULL_KEYS,
  fittings: Object.keys(GEAR),
  engines: ENGINE_TYPES.map((type) => type + '_engine'),
  recipes: ALL_RECIPE_IDS,
  resources: ALL_RESOURCE_IDS,
  technologies: ALL_TECH_KEYS.map(technologySubject),
};
/** Digits only: "×1.15" and "×1,15" carry the same figure. */
const figures = (text: string) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.')).sort();

describe('Names of the catalogue', () => {
  for (const [kind, keys] of Object.entries(catalogues))
    it.each(languages)(`gives every one of the ${kind} a name in %s`, (lang) => {
      const missing = keys.filter((key) => !knownTerm(lang, key)?.trim());
      expect(missing, `${kind} without a name in ${lang}`).toEqual([]);
      expect(keys.filter((key) => /_/.test(term(lang, key)))).toEqual([]);
    });

  it('keeps the same keys in both languages of each table', () => {
    for (const table of [buildingNames, gearNames, hullNames, recipeNames, slotNames, unitNames])
      expect(Object.keys(table.fr).sort()).toEqual(Object.keys(table.en).sort());
  });

  it('gives each ground unit the one English name the Codex uses', () => {
    expect(Object.fromEntries(ALL_UNIT_KEYS.map((key) => [key, term('en', key)]))).toEqual({
      turret_light: 'light turret',
      turret_heavy: 'heavy turret',
      cannon: 'orbital cannon',
      tank_ground: 'ground tank',
      tank_antiair: 'anti-air tank',
      tank_combined: 'combined tank',
    });
  });

  it('returns an unknown key untouched, so that the gap is seen', () => {
    for (const lang of languages) {
      expect(knownTerm(lang, 'quantum_kettle')).toBeUndefined();
      expect(term(lang, 'quantum_kettle')).toBe('quantum_kettle');
      expect(resourceName(lang, 'quantum_kettle')).toBe('quantum_kettle');
      expect(knownTerm(lang, 'quantum_kettle_enhanced')).toBeUndefined();
      expect(knownTerm(lang, 'plan_quantum_kettle')).toBeUndefined();
    }
  });

  it('names what players met as keys', () => {
    expect(['steel_l', 'crystal_hot', 'fuel_cells', 'metamorphic_hull'].map((k) => term('fr', k))).toEqual([
      'acier léger', 'Cristal Ignis', 'piles à combustible', 'coque métamorphe',
    ]);
    expect(['steel_l', 'crystal_hot', 'engine_l2', 'plan_probe_pad'].map((k) => term('en', k))).toEqual([
      'light steel', 'Ignis crystal', 'engine L2', 'probe pad plan\u00a0L1',
    ]);
    expect(recipeName('fr', 'extract:ore')).toBe('minerai');
    expect(recipeName('fr', 'cells_from_hot')).toBe('piles à combustible au cristal Ignis');
    expect([slotName('fr', 'cargo'), term('fr', 'cargo')]).toEqual(['soute', 'cargo']);
    expect([levelMark('fr', 2), levelMark('en', 2)]).toEqual(['N2', 'L2']);
  });
});

describe('Descriptions of the catalogue', () => {
  type Text = [key: string, text: (lang: 'en' | 'fr') => string];
  const texts: Text[] = [
    ...Object.keys(GEAR).map((key): Text => [key, (lang) => gearNote(lang, key)]),
    ...ALL_BUILDING_KEYS.map((key): Text => [key, (lang) => buildingEffect(lang, key)]),
    ...ALL_UNIT_KEYS.map((key): Text => [key, (lang) => unitNote(lang, key)]),
  ];
  it('writes every one of them in French', () => {
    expect(texts.filter(([, text]) => text('fr') === text('en') || !text('fr').trim()).map(([key]) => key)).toEqual([]);
  });
  it('quotes the same figures in both languages', () => {
    const drift = texts
      .map(([key, text]) => ({ key, en: figures(text('en')), fr: figures(text('fr')) }))
      .filter(({ en, fr }) => en.join() !== fr.join());
    expect(drift).toEqual([]);
  });
});
