/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies This test file verifies: docs/BACKLOG.md §P2.codex; docs/MANUAL_PLAN.md §2–§7. */
/**
 * Codex bâtiments — exhaustivité (règle de complétude) et cohérence de
 * la politique d'instances VALIDÉE (responsable 2026-07-20, JOURNAL).
 */
import { describe, expect, it } from 'vitest';
import { ALL_BUILDING_KEYS, BUILDINGS, PROBE, type BuildingKey } from '@atg/shared';
import { buildingGuideFr } from './buildingGuideFr';
import { BUILDING_CODEX, CODEX_BUILDING_KEYS } from './codexBuildings.ts';

describe('Codex bâtiments', () => {
  it('EXHAUSTIF : chaque type du catalogue a son entrée (et aucune orpheline)', () => {
    for (const key of ALL_BUILDING_KEYS) {
      expect(BUILDING_CODEX[key], key).toBeDefined();
      expect(buildingGuideFr[key]?.instances, key).toBe(BUILDING_CODEX[key]?.instances);
      expect(BUILDING_CODEX[key]!.role.length, key).toBeGreaterThan(10);
      expect(BUILDING_CODEX[key]!.note.length, key).toBeGreaterThan(5);
    }
    for (const key of CODEX_BUILDING_KEYS) {
      expect(ALL_BUILDING_KEYS as readonly string[], key).toContain(key);
    }
  });

  // @verifies docs/BACKLOG.md#O5-25 | docs/MANUAL_PLAN.md §5
  it('the probe pad page gives one per planet and the starts of each level, both languages', () => {
    for (const [book, words] of [[BUILDING_CODEX, 'One per planet'], [buildingGuideFr, 'Une seule par planète']] as const) {
      expect(book.probe_pad!.note).toContain(words);
      expect(book.probe_pad!.note).toContain(PROBE.startsPerDay.pad.join(', '));
    }
  });

  it('politique validée : la table single/multiple du 2026-07-20', () => {
    const single = CODEX_BUILDING_KEYS.filter(
      (k) => BUILDING_CODEX[k]!.instances === 'single',
    ).sort();
    expect(single).toEqual(
      [
        'artificial_land', // O5.40
        'artificial_planet_yard',
        'casino',
        'clinic',
        'commerce_district',
        'diplomatic_district',
        'faction_hq',
        'lab',
        'obs_station',
        'probe_pad', // O5.25
        'research_center',
        'residential',
        'stargate_yard',
        'solar_field',
        'wind_turbine',
        'telescope',
        'terraformer',
        'workshop',
      ].sort(),
    );
  });

  it('R2 anti-dérive : « single » du Codex ⟺ maxInstances: 1 dans le canon partagé', () => {
    for (const key of CODEX_BUILDING_KEYS as readonly BuildingKey[]) {
      const single = BUILDING_CODEX[key]!.instances === 'single';
      expect(
        BUILDINGS[key]!.maxInstances === 1,
        `${key} : Codex "${BUILDING_CODEX[key]!.instances}" vs maxInstances ${BUILDINGS[key]!.maxInstances ?? '∅'}`,
      ).toBe(single);
    }
  });
});
