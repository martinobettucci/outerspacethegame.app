/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
import { describe, expect, it } from 'vitest';
import { GEAR, canFitGear, slotFamilyUsage, installedUpgradeKeys, type InstalledUpgrades } from './items.js';
import { afterGearRemoval, effectiveContainers, fittedContainers, loadFracPenalty } from './passives.js';
import { HULLS, UPGRADE_EFFECTS, containersUsedTotal, shipBuildCost } from './ships.js';
import { flightDrive } from './flight.js';
import { combatStats } from './combat.js';
import { cargoGradePreview } from './balance/accessoryRound.js';

describe('Hold extension grades', () => {
  it.each([
    ['s', 3, 6, 9], ['m', 6, 12, 18], ['l', 24, 48, 72],
  ] as const)('multiplies the bare Cargo %s hold, then adds a single netting bonus', (size, base, low, high) => {
    const hull = HULLS[`cargo_${size}`];
    expect(fittedContainers(hull, [], {})).toBe(base);
    expect(fittedContainers(hull, [], { cargo: 1 })).toBe(low);
    expect(fittedContainers(hull, [], { cargo: 2 })).toBe(high);
    expect(effectiveContainers(hull.containers, ['cargo_netting'])).toBe(base + 1);
    expect(fittedContainers(hull, [], { cargo: 3 })).toBe(base);
    if (size !== 's') {
      expect(fittedContainers(hull, ['cargo_netting'], { cargo: 1 })).toBe(low + 1);
      expect(fittedContainers(hull, ['cargo_netting_enhanced'], { cargo: 2 })).toBe(high + 2);
    }
  });

  it.each([1, 2] as const)('restricts L%i to freighters, even on a hull with spare cargo slots', level => {
    const key = 'cargo_l' + level;
    const def = GEAR[key]!;
    expect(def).toMatchObject({ key, kind: 'upgrade', slot: 'cargo', level, fabricator: 'shipyard' });
    expect(def.note).toContain('×' + UPGRADE_EFFECTS.cargo.containersMult[level - 1]);
    for (const hull of Object.values(HULLS)) {
      expect(canFitGear(def, [], {}, { ...hull.slots }, 'en', hull.category).ok).toBe(hull.category === 'cargo');
      if (hull.category !== 'cargo') expect(fittedContainers(hull, [], { cargo: level })).toBe(hull.containers);
    }
    expect(fittedContainers(undefined, [], { cargo: level })).toBe(0);
    expect(canFitGear(def, [], {}, { ...HULLS.cargo_l.slots }).ok).toBe(false);
  });

  it('shares a slot with netting, replaces in place and keeps the lower grade visible in inventories', () => {
    const slots = { ...HULLS.cargo_s.slots };
    const low = GEAR.cargo_l1!;
    const high = GEAR.cargo_l2!;
    expect(canFitGear(low, ['cargo_netting'], {}, slots, 'en', 'cargo').ok).toBe(false);
    expect(canFitGear(GEAR.cargo_netting!, [], { cargo: 1 }, slots, 'en', 'cargo').ok).toBe(false);
    expect(canFitGear(high, [], { cargo: 1 }, slots, 'en', 'cargo').ok).toBe(true);
    expect(canFitGear(low, [], { cargo: 1 }, slots, 'en', 'cargo').ok).toBe(false);
    expect(canFitGear(low, [], { cargo: 2 }, slots, 'en', 'cargo').ok).toBe(false);
    expect(slotFamilyUsage(['cargo_netting'], { cargo: 2 }).cargo).toBe(2);
    expect(installedUpgradeKeys({ engine: 2, cargo: 1, armor: 1 })).toEqual(['engine_l2', 'cargo_l1']);
  });

  it('projects the remaining hold for grade and net removal without changing the ship', () => {
    const hull = HULLS.cargo_m;
    const upgrades = { cargo: 2, armor: 3 };
    const accessories = ['cargo_netting_enhanced', 'berth_module'];
    expect(afterGearRemoval(GEAR.cargo_l2!, hull, accessories, upgrades)).toMatchObject({
      containers: 8, upgrades: { armor: 3 }, accessories,
    });
    expect(afterGearRemoval(GEAR.cargo_netting_enhanced!, hull, accessories, upgrades)).toMatchObject({
      containers: 18, upgrades, accessories: ['berth_module'],
    });
    expect(afterGearRemoval(GEAR.cargo_l1!, hull, accessories, upgrades)).toBeNull();
    expect(afterGearRemoval(GEAR.armor_l3!, hull, accessories, upgrades)).toBeNull();
    expect(containersUsedTotal({ ore: 3.2, water: 0.1 }, ['claim_rig'], 3)).toBe(9);
    expect(upgrades).toEqual({ cargo: 2, armor: 3 });
    expect(accessories).toEqual(['cargo_netting_enhanced', 'berth_module']);
  });
});

describe('Price and load at equal payload', () => {
  const hull = HULLS.cargo_m;
  it('uses the live grade rather than its multiplier in the salvage and batch comparison', () => {
    const rows = cargoGradePreview();
    expect(rows.map(r => r.grade)).toEqual([null, 'cargo_l1', 'cargo_l2', null, 'cargo_l1', 'cargo_l2']);
    for (const { hull, grade, factor, hold, withNet } of rows) {
      const level = grade ? GEAR[grade]!.level : undefined;
      const fit: Record<string, number> = level ? { cargo: level } : {};
      expect(hold).toBe(fittedContainers(HULLS[hull], [], fit));
      expect(hold).toBe(factor * HULLS[hull].containers);
      expect(withNet).toBe(fittedContainers(HULLS[hull], ['cargo_netting_enhanced'], fit));
    }
  });

  it('compares installed prices with additional hulls at the bulk yard', () => {
    const extra = shipBuildCost(hull, 2);
    const price = (key: string) => {
      const { fabricationCost, installCost } = GEAR[key]!;
      return [fabricationCost.steel_l! + installCost.steel_l!, fabricationCost.fuel_cells!];
    };
    expect([extra.steel_l, extra.fuel_cells]).toEqual([90, 22.5]);
    expect(price('cargo_l1')).toEqual([60, 15]);
    expect(price('cargo_l2')).toEqual([150, 45]);
    expect(GEAR.cargo_l1!.fabricationHours).toBe(24);
    expect(GEAR.cargo_l2!.fabricationHours).toBe(72);
  });

  it('compares twelve tonnes on one extended M with two equally loaded stock hulls', () => {
    const trip = (used: number, upgrades: InstalledUpgrades) => flightDrive({
      hullCategory: 'cargo', hullSize: 'm', accessories: [], conversions: {}, upgrades,
      containers: fittedContainers(hull, [], upgrades), used,
    }, 0, false)!;
    const pair = trip(6, {});
    const first = trip(12, { cargo: 1 });
    const second = trip(12, { cargo: 2 });
    expect(pair.burnPerPc * 2).toBeCloseTo(1.5);
    expect(first.load).toBe(1);
    expect(first.speed).toBeCloseTo(pair.speed);
    expect(first.burnPerPc).toBeCloseTo(0.75);
    expect(second.load).toBeCloseTo(2 / 3);
    expect(second.speed).toBeCloseTo(16.2);
    expect(second.burnPerPc).toBeCloseTo(2 / 3);
  });

  it.each([
    [undefined, 15.3, 0.75], [1, 16.65, 0.625], [2, 17.1, 7 / 12],
  ] as const)('uses the same six boxes for flight and combat at grade %s', (cargo, speed, burn) => {
    const upgrades: InstalledUpgrades = cargo ? { cargo } : {};
    const containers = fittedContainers(hull, [], upgrades);
    const fit = { hullCategory: 'cargo', hullSize: 'm', containers, used: 6, upgrades, accessories: [], conversions: {} };
    const drive = flightDrive(fit, 0, false)!;
    expect(drive.speed).toBeCloseTo(speed);
    expect(drive.burnPerPc).toBeCloseTo(burn);
    expect(drive.armorWeight).toBe(0);
    expect(flightDrive({ ...fit, used: containers }, 0, false)!.burnPerPc).toBeCloseTo(0.75);
    expect(combatStats({ category: 'cargo', size: 'm', fuel: 1, crew: 3, externalObs: false,
      anchored: false, upgrades, cargoUsed: 6 }).speed).toBeCloseTo(speed);
    expect(loadFracPenalty(6, containers, [], 2).loadFrac).toBeCloseTo(6 / containers + 0.08);
  });
});
