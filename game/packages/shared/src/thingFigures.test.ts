/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/GEAR_CATALOG.md §§1–6 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
import { PROBE } from './ships.js';
import { describe, expect, it } from 'vitest';
import { ALL_GEAR_KEYS, GEAR } from './items.js';
import { AMMUNITION, shotCost } from './ammunition.js';
import { gearEffect, gearHulls, gearPrior, hullFigures, unitFigures } from './thingFigures.js';
import { percentSign, resourceName } from './vocabulary/terms.js';
import { survivalDrainMult } from './passives.js';
import { HULLS } from './ships.js';
import { ALL_UNIT_KEYS, unitStats } from './units.js';

const value = (rows: { id: string; value: string; before?: string }[], id: string) =>
  rows.find((row) => row.id === id);

describe('the figures of a thing (§14.139)', () => {
  it('gives the figure of the rule, in both languages', () => {
    const share = Math.round((1 - survivalDrainMult(['bilge_purifier'])) * 100);
    expect(gearEffect('bilge_purifier', 'en')).toBe(`Provisions used by the crew −${share}%`);
    expect(gearEffect('bilge_purifier', 'fr')).toBe(`Vivres consommés par l’équipage −${share}\u00a0%`);
    expect(gearEffect('signal_mirror', 'fr')).toContain('pc au lieu de');
  });

  it('has a figure for every fitting and freight article, and none for a printed plan', () => {
    for (const key of ALL_GEAR_KEYS) {
      for (const lang of ['en', 'fr'] as const) {
        const text = gearEffect(key, lang);
        if (GEAR[key]!.design) {
          expect(text, key).toBe('');
          continue;
        }
        // A beacon shows or hides: it has no quantity.
        if (!key.startsWith('beacon_transponder')) expect(text, key).toMatch(/\d/);
        else expect(text, key).not.toBe('');
        expect(text, key).not.toMatch(/undefined|NaN|_/);
      }
      if (!GEAR[key]!.design) expect(gearEffect(key, 'fr'), key).not.toBe(gearEffect(key, 'en'));
    }
  });

  it('writes a French figure with a comma', () => {
    expect(gearEffect('cell_cracker_enhanced', 'fr')).toContain('0,15');
    expect(gearEffect('cell_cracker_enhanced', 'en')).toContain('0.15');
  });

  it('writes the percent sign of each language', () => {
    expect(percentSign('en')).toBe('%');
    expect(percentSign('fr')).toBe('\u00a0%');
  });

  it('puts the present value beside an enhanced grade or a higher level', () => {
    expect(gearPrior('bilge_purifier', 'en')).toBeNull();
    expect(gearPrior('bilge_purifier_enhanced', 'en')).toEqual({
      grade: 'standard', effect: gearEffect('bilge_purifier', 'en'),
    });
    expect(gearPrior('engine_l3', 'fr')).toEqual({ grade: 'level', level: 2, effect: gearEffect('engine_l2', 'fr') });
    expect(gearPrior('engine_l2', 'en')).toEqual({ grade: 'level', level: 1, effect: 'Speed +0%' });
    expect(gearPrior('cargo_l1', 'en')).toBeNull();
    expect(gearPrior('electrolyzer_l2', 'en')).toBeNull();
  });

  it('names the hulls that accept a fitting, from the slot rule', () => {
    expect(gearHulls('cargo_l1')).toEqual(['cargo_s', 'cargo_m', 'cargo_l']);
    expect(gearHulls('signal_mirror')).toEqual(
      Object.entries(HULLS).filter(([, hull]) => hull.slots.obs > 0).map(([key]) => key));
    expect(gearHulls('colonizer')).toEqual([]);
    expect(gearHulls('plan_mine')).toEqual([]);
  });

  it('reads each unit level from the combat rules, with the level before', () => {
    for (const key of ALL_UNIT_KEYS) {
      const rows = unitFigures(key, 2, 'en');
      expect(value(rows, 'attack')).toMatchObject({
        value: String(unitStats(key, 2).attack), before: String(unitStats(key, 1).attack),
      });
      expect(value(rows, 'health')).toMatchObject({ value: String(unitStats(key, 2).hp) });
      expect(value(unitFigures(key, 1, 'en'), 'attack')?.before).toBeUndefined();
    }
    expect(value(unitFigures('turret_heavy', 1, 'fr'), 'protection')?.value).toContain('30');
    expect(value(unitFigures('turret_light', 1, 'fr'), 'upkeep')?.value).toContain('0,2');
  });

  it('says what one shot of a unit takes, before the unit is paid (O4.25)', () => {
    for (const key of ALL_UNIT_KEYS) {
      const rows = unitFigures(key, 2, 'en');
      const cost = shotCost(key, 2), def = AMMUNITION[key];
      expect(value(rows, 'shotOre')).toMatchObject({ value: cost.ore + ' T', before: shotCost(key, 1).ore + ' T' });
      for (const [id, material] of [['shotMid', def.mid], ['shotFull', def.full]] as const) {
        expect(value(rows, id)?.value).toBe(cost.other + ' T');
        expect(value(rows, id)?.label).toContain(resourceName('en', material).toLowerCase());
      }
    }
    const fr = unitFigures('tank_combined', 1, 'fr');
    expect(value(fr, 'shotOre')).toMatchObject({ label: 'Minerai par tir (50\u00a0% du feu)', value: '0,7 T' });
    expect(value(fr, 'shotFull')?.value).toBe('0,175 T');
  });

  it('reads each hull from the catalogue, with the passengers of a liner only', () => {
    expect(value(hullFigures('civil_s', 'en'), 'passengers')?.value).toBe(String(HULLS.civil_s.pax));
    expect(value(hullFigures('cargo_s', 'en'), 'passengers')).toBeUndefined();
    expect(value(hullFigures('cargo_s', 'fr'), 'containers')?.value).toBe(String(HULLS.cargo_s.containers));
    expect(value(hullFigures('combat_s', 'en'), 'guns')?.value).toBe(String(HULLS.combat_s.slots.weapon));
  });
});

describe('The probe, built on the pad (§14.139)', () => {
  it('gives its speed, hull points and tank from the rules', () => {
    expect(hullFigures('probe', 'en').map((f) => [f.id, f.value]))
      .toEqual([['speed', String(PROBE.speedPcPerDay)], ['health', String(PROBE.maxHp)], ['tank', String(PROBE.tankU)]]);
  });
});
