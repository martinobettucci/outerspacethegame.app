/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import { describe, it, expect } from 'vitest';
import { compareShipping } from './balance/planEconomics.js';
import { HULLS, containersUsedTotal } from './ships.js';
import { BUILDINGS } from './buildings.js';
import { GEAR, PLAN_DESIGNS, PLAN_PRINT_HOURS, SCHEMA_LEVELS, planStockKey } from './items.js';
import { PROJECTS } from './civil.js';
import { resolveCost } from './resources.js';

describe('one physical copy per ordinary design', () => {
  it('excludes the two projects and has one key for each level limit', () => {
    expect([...PLAN_DESIGNS, ...PROJECTS].sort()).toEqual(Object.keys(BUILDINGS).sort());
    expect(PLAN_DESIGNS.flatMap((design) => SCHEMA_LEVELS.map((level) => planStockKey(design, level)))).toEqual(
      Object.values(GEAR)
        .filter((g) => g.design)
        .map((g) => g.key),
    );
    for (const key of PROJECTS) expect(GEAR[planStockKey(key)]).toBeUndefined();
  });
  it.each(PLAN_DESIGNS)('prints %s at the research price and takes one hold slot', (key) => {
    const g = GEAR[planStockKey(key)]!;
    expect(g).toMatchObject({
      design: key,
      fabricator: 'spaceport',
      freightOnly: true,
      fabricationHours: PLAN_PRINT_HOURS,
      slot: 'cargo',
    });
    expect(g.fabricationCost).toEqual(BUILDINGS[key].unlockCost);
    expect(g.installHours).toBe(0);
    expect(g.key).toMatch(/^plan_[a-z_]+$/);
  });
  it('resolves a climate crystal at the origin', () => {
    const base = GEAR.plan_fuelcell_plant!.fabricationCost;
    expect(resolveCost(base, 'cold')).toEqual({ ore: 120, steel_l: 40, crystal_cold: 20 });
    expect(resolveCost(base, 'temperate')).toEqual({ ore: 120, steel_l: 40, crystal_temperate: 20 });
  });
});

describe('first shipment with the actual mine plans and fleet holds', () => {
  it.each([1, 3600])('keeps the same 23 t bill but frees 14 spaces at ×%i', (timeScale) => {
    const mine = BUILDINGS.mine;
    for (const [hull, expectedTrips] of [
      [HULLS.cargo_s, [8, 3]],
      [HULLS.cargo_m, [4, 2]],
      [HULLS.cargo_l, [1, 1]],
    ] as const) {
      // Compare ore and slots only, with normalized 1-unit fuel and water. Loaded fuel burn
      // and the journey clock are checked separately in the flight suite.
      const { onSite, plan } = compareShipping({
        technology: {
          researchTons: { ore: mine.unlockCost.ore! },
          placementTons: { ore: mine.placementCost.ore! },
        },
        origin: { stockTons: 'unlimited', localDiscount: 1 },
        destination: { stockTons: {}, localDiscount: 1 },
        cargoSlotTons: 1,
        ship: {
          cargoSlots: hull.containers,
          crew: 1,
          suppliesTonsPerCrewGameHour: { water: 0.01 / 24 },
          fuelTonsPerRoundTrip: { fuel: 1 },
          outboundGameHours: 12,
          returnGameHours: 12,
        },
        timeScale,
      });
      expect(onSite.spentByMaterialTons.ore).toBe(23);
      expect(plan.spentByMaterialTons.ore).toBe(23);
      expect(plan.cargoSlots).toBe(containersUsedTotal({ ore: 8 }, [planStockKey('mine')]));
      expect(onSite.cargoSlots - plan.cargoSlots).toBe(14);
      expect([onSite.voyages, plan.voyages]).toEqual(expectedTrips);
    }
  });
});
