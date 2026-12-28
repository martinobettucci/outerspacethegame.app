/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_GUIDE.md §5.1 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §8 | docs/DESIGN_GUIDE.md §6 */
import { FREE_GROUND_BUFFER } from './units.js';
import { planetItemCapacity } from './items.js';
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§4 | This test file verifies: docs/MASTER_PLAN.md §W6; docs/BACKLOG.md §P3 “Ship hulls”; docs/GAME_BOOK.md §14; docs/DESIGN_GUIDE.md §8.2/§8.8. */
/**
 * W6 — catalogue d'items non-fongibles : exhaustivité (règle de
 * complétude), multiplicateurs DG §8.2, capacité d'items AD réveillée.
 */
import { describe, expect, it } from 'vitest';
import {
  ALL_GEAR_KEYS,
  PLAN_DESIGNS,SCHEMA_LEVELS,planStockKey,
  canFitGear,
  slotFamilyUsage,
  armorHpMult,
  effectiveTankU,
  engineSpeedMult,
  itemCapacity,
  GEAR,
} from './items.js';
import { BASIC_RESOURCES } from './resources.js';

describe('W6 — catalogue ITEMS', () => {
  it('complete catalogue including six upgrade families', () => {
    expect([...ALL_GEAR_KEYS].sort()).toEqual(
      [
        // Réforme colonisation 2026-07-24 (GB §19.3) : item de fret consommable,
        // sans grade enhanced.
        'colonizer',
        ...PLAN_DESIGNS.flatMap((design) => SCHEMA_LEVELS.map((level) => planStockKey(design, level))),
        'advanced_refueling_system',
        'harvest_rig',
        'junk_collector',
        'claim_rig',
        'metamorphic_hull',
        'electrolyzer',
        'electrolyzer_l2',
        'vivarium',
        'cell_decompressor',
        'heat_recycler', 'cryo_larder', 'docking_clamps', 'signal_mirror',
        'survey_suite', 'ballast_shielding', 'flare_dampers', 'trim_vanes',
        'berth_module', 'course_optimizer', 'cargo_netting', 'mooring_winch',
        'bilge_purifier', 'stargate_caller', 'salvage_grapnel',
        'haggler_matrix', 'ore_hopper', 'solar_sails', 'escape_thrusters',
        'heat_recycler_enhanced', 'cryo_larder_enhanced', 'docking_clamps_enhanced',
        'signal_mirror_enhanced', 'survey_suite_enhanced', 'ballast_shielding_enhanced',
        'flare_dampers_enhanced', 'trim_vanes_enhanced', 'berth_module_enhanced',
        'course_optimizer_enhanced', 'cargo_netting_enhanced', 'mooring_winch_enhanced',
        'bilge_purifier_enhanced', 'stargate_caller_enhanced', 'salvage_grapnel_enhanced',
        'haggler_matrix_enhanced', 'ore_hopper_enhanced', 'solar_sails_enhanced',
        'escape_thrusters_enhanced', 'gyro_stabilizers', 'gyro_stabilizers_enhanced',
        'beacon_transponder', 'beacon_transponder_enhanced',
        'probe_cradle', 'probe_cradle_enhanced',
        'electrolyzer_enhanced',
        'cell_decompressor_enhanced',
        'electrolyzer_l2_enhanced',
        'vivarium_enhanced',
        // W9e — actifs « recette » restants (× grades enhanced).
        'cell_cracker', 'arc_furnace', 'med_synth', 'fab_bay',
        'electrolysis_vat', 'hydroponic_run', 'smelting_run',
        'apothecary_still', 'hull_patch_kit', 'salvo_router', 'repair_cassette',
        'cell_cracker_enhanced', 'arc_furnace_enhanced', 'med_synth_enhanced',
        'fab_bay_enhanced', 'electrolysis_vat_enhanced',
        'hydroponic_run_enhanced', 'smelting_run_enhanced',
        'apothecary_still_enhanced', 'hull_patch_kit_enhanced',
        // W9e partie 2 — déplacement/temps (× grades enhanced).
        'ram_scoop', 'gravity_sling', 'jump_primer', 'kedge_winch',
        'deep_scan_pulse', 'cryo_stasis_pod',
        'ram_scoop_enhanced', 'gravity_sling_enhanced',
        'jump_primer_enhanced', 'kedge_winch_enhanced',
        'deep_scan_pulse_enhanced', 'cryo_stasis_pod_enhanced',
        'cargo_l1', 'cargo_l2',
        'engine_l2',
        'engine_l3',
        'armor_l2',
        'armor_l3',
        'fuel_l2',
        'fuel_l3',
        'obs_l2',
        'obs_l3',
        'weapon_l2',
        'weapon_l3',
      ].sort(),
    );
    for (const key of ALL_GEAR_KEYS) {
      const d = GEAR[key]!;
      expect(d.key).toBe(key);
      expect(d.fabricationHours).toBeGreaterThan(0);
      // Les items de FRET (colonisateur) ne s'installent jamais : pas de coût
      // ni de durée d'installation (réforme 2026-07-24, GB §19.3).
      if (!d.freightOnly) expect(d.installHours).toBeGreaterThan(0);
      expect(Object.keys(d.fabricationCost).length).toBeGreaterThan(0);
    }
    // Colonisateur : item de fret, fabriqué au spaceport L1, coût 100% basiques.
    const colonizer = GEAR.colonizer!;
    expect(colonizer.freightOnly).toBe(true);
    expect(colonizer.fabricator).toBe('spaceport');
    expect(colonizer.fabricatorMinLevel ?? 1).toBe(1);
    for (const res of Object.keys(colonizer.fabricationCost)) {
      expect(BASIC_RESOURCES).toContain(res);
    }
    // @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2 | docs/DESIGN_GUIDE.md §8.2
    for (const key of ['obs_l2', 'obs_l3', 'weapon_l2', 'weapon_l3']) {
      expect(GEAR[key]!.dormant).toBe(false);
    }
    expect(GEAR.advanced_refueling_system!.dormant).toBeUndefined();
  });

  it('multiplicateurs DG §8.2 : moteur ×1,15/×1,30 ; armure ×1,3/×1,6 ; réservoir ×1,5/×2', () => {
    expect(engineSpeedMult({ engine: 2 })).toBeCloseTo(1.15, 9);
    expect(engineSpeedMult({ engine: 3 })).toBeCloseTo(1.3, 9);
    expect(engineSpeedMult({})).toBe(1);
    expect(engineSpeedMult(null)).toBe(1);
    expect(armorHpMult({ armor: 2 })).toBeCloseTo(1.3, 9);
    expect(armorHpMult({ armor: 3 })).toBeCloseTo(1.6, 9);
    expect(effectiveTankU(60, { fuel: 2 })).toBeCloseTo(90, 9);
    expect(effectiveTankU(60, { fuel: 3 })).toBeCloseTo(120, 9);
    expect(effectiveTankU(60, undefined)).toBe(60);
  });

  it('capacité d\'items (AD réveillé) : 50 × mult(1/2/3) par warehouse actif', () => {
    expect(itemCapacity([])).toBe(0);
    expect(planetItemCapacity([])).toBe(FREE_GROUND_BUFFER.items);
    expect(planetItemCapacity([1, 3])).toBe(FREE_GROUND_BUFFER.items + 200);
    expect(itemCapacity([1])).toBe(50);
    expect(itemCapacity([2, 3])).toBe(100 + 150);
  });
});

describe('W9c — familles de slots PARTAGÉES', () => {
  const slots = { accessory: 1, engine: 2, armor: 1, fuel: 2, obs: 0, weapon: 0, cargo: 1 };
  it('un upgrade et un accessoire de même famille se disputent la capacité', () => {
    // fuel: 2 — upgrade fuel_l2 (1) + 1 accessoire fuel : plein.
    const u = slotFamilyUsage(['electrolyzer'], { fuel: 2 });
    expect(u.accessory).toBe(1);
    expect(u.fuel).toBe(1);
    expect(canFitGear(GEAR.fuel_l3!, ['electrolyzer'], { fuel: 2 }, slots).ok).toBe(true); // remplace
    expect(canFitGear(GEAR.fuel_l2!, [], {}, slots).ok).toBe(true);
    expect(canFitGear(GEAR.obs_l2!, [], {}, slots).ok).toBe(false); // obs: 0
  });
  it('accessoire refusé quand sa famille est pleine', () => {
    const r = canFitGear(GEAR.cell_decompressor!, ['metamorphic_hull'], {}, slots);
    expect(r.ok).toBe(false); // accessory 1/1
    expect(r.reason).toMatch(/accessory/);
  });

  it('every accessory the workshop makes needs a workshop of level 2 (DG §5.1)', () => {
    const made = ALL_GEAR_KEYS.filter(
      (key) => GEAR[key]!.kind === 'accessory' && GEAR[key]!.fabricator === 'workshop' && !GEAR[key]!.design,
    );
    expect(made.length).toBeGreaterThan(0);
    for (const key of made) expect(GEAR[key]!.fabricatorMinLevel, key).toBeGreaterThanOrEqual(2);
  });
});
