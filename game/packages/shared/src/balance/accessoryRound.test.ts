/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/GEAR_CATALOG.md §6 */
/** @verifies docs/MASTER_PLAN.md §W9f | docs/BACKLOG.md#O2-28 | docs/BACKLOG.md#O6 | docs/GEAR_CATALOG.md §§1–5 | docs/BALANCE_LOG.md Round 11 | docs/DESIGN_GUIDE.md §§7–8 | docs/FLIGHT.md §12 */
import { describe, expect, it } from 'vitest';
import { ALL_GEAR_KEYS, GEAR } from '../items.js';
import { accessoryLedger, batchHold, cargoGradePreview, conversionPairs, freightFits, fuelAndRepair,
  hopperSweep, landingWearStudy, primerTrip, routeFrontier, scoopCrossing } from './accessoryRound.js';

describe('Paid accessory choices', () => {
  it('covers exactly the installable catalogue, enumerating all grades and hull constraints', () => {
    const ledger = accessoryLedger();
    const base = ledger.filter(r => r.key === r.base);
    expect(['passive', 'continuous', 'batch'].map(m => base.filter(r => r.mode === m).length)).toEqual([29, 9, 10]);
    expect(ledger).toHaveLength(89);
    expect(ledger.map(r => r.key)).toEqual(ALL_GEAR_KEYS.filter(k =>
      GEAR[k]!.kind === 'accessory' && !GEAR[k]!.freightOnly));
    for (const r of ledger) {
      expect(r.hours).toBeGreaterThan(0);
      expect(r.capacity.length).toBeGreaterThan(0);
      expect(r.bare).toEqual(expect.arrayContaining(r.capacity));
      expect(r.effect).not.toMatch(/undefined|NaN|Infinity/);
      if (r.key !== r.base) {
        expect(r.level).toBe(3);
        expect(r.install).toEqual(GEAR[r.base]!.installCost);
        for (const [id, q] of Object.entries(GEAR[r.base]!.fabricationCost))
          expect(r.fabrication).toHaveProperty(id, q * 2);
      }
    }
    const row = (key: string) => ledger.find(r => r.key === key)!;
    expect(row('salvo_router').effect).toMatch(/20 % × 5 targets or 80 % piercing/);
    expect(row('repair_cassette').effect).toMatch(/12 HP per cassette, 50 % fire/);
    expect(row('repair_cassette').capacity).toContain('combat_s');
    expect(row('salvo_router').capacity).not.toContain('cargo_s');
    expect(row('salvage_grapnel').capacity).toEqual(['combat_l', 'cargo_l', 'civil_l']);
    expect(row('med_synth').capacity).not.toContain('civil_s');
    expect(row('signal_mirror').swapHours).toBeNull();
    expect(row('electrolyzer_l2').swapHours).toBe(18);
    expect(row('metamorphic_hull').swapHours).toBe(0);
  });

  /** @verifies docs/BACKLOG.md#O2-45 | docs/GEAR_CATALOG.md §1 | docs/BALANCE_LOG.md Round 36 */
  it('measures what the gyro stabilizers save on landings', () => {
    const study = landingWearStudy();
    expect(study.length).toBeGreaterThan(0);
    for (const row of study) {
      expect(row.standard.wear).toBeCloseTo(row.bare / 2);
      expect(row.enhanced.wear).toBeCloseTo(row.bare / 4);
      expect([row.standard.landingsToHalf, row.enhanced.landingsToHalf]).toEqual([100, 200]);
    }
    if (process.env.SHOW_STUDY) console.log(JSON.stringify(study, (_, v) => typeof v === 'number' ? +v.toFixed(3) : v, 1));
  });

  it('detects an unchanged collection ceiling on every compatible empty or partly full hull', () => {
    const h = hopperSweep();
    expect(h).toHaveLength(51);
    expect(h.every(r => r.plain === r.standard && r.standard === r.enhanced)).toBe(true);
    expect(h.find(r => r.free === 24)).toMatchObject({ hull: 'cargo_l', daily: 48, every16h: 72, twiceDaily: 96 });
  });

  it('separates the proposed cargo grades from the unmodified collection ceiling', () => {
    const preview = cargoGradePreview();
    expect(preview.map(r => r.hold)).toEqual([6, 12, 18, 24, 48, 72]);
    expect(preview.map(r => r.withNet)).toEqual([8, 14, 20, 26, 50, 74]);
    expect(preview[4]).toMatchObject({ baseline: 30, standard: 45, enhanced: 48, rawOnly: 24,
      vat: { kept: 44, clipped: 0 } });
    expect(preview[5]!.enhanced).toBe(60);
    expect(preview[2]!.medicine.starts).toBe(true);
    expect(preview[1]!.food.clipped).toBe(10);
  });

  it('settles outputs in order, distinguishes clipping from failure to load and compares like inputs', () => {
    expect(batchHold('electrolysis_vat', 19)).toMatchObject({ starts: false, kept: 0, clipped: 0 });
    expect(batchHold('electrolysis_vat', 24)).toMatchObject({
      starts: true, loaded: { oxygen: 22, hydrogen: 2 }, kept: 24, clipped: 20,
    });
    expect(batchHold('electrolysis_vat_enhanced', 26).clipped).toBe(18);
    expect(batchHold('electrolysis_vat', 44).clipped).toBe(0);
    expect(() => batchHold('electrolyzer', 24)).toThrow(RangeError);
    const pairs = conversionPairs();
    expect(pairs).toHaveLength(12);
    expect(pairs.filter(r => r.settled.clipped > 0).map(r => r.stop)).toEqual(['electrolysis_vat', 'electrolysis_vat']);
    expect(pairs.find(r => r.stop === 'smelting_run')).toMatchObject({
      input: { junk: 20 }, mobileOutput: { steel_l: 10 }, stoppedOutput: { steel_l: 11 },
      stoppedHours: 12, mobileHours: 2, fuel: 2,
    });
  });

  it('identifies the conditional double upgrade and the extra space and tank alternatives', () => {
    const restricted = freightFits();
    expect(restricted.map(f => f.routes.length)).toEqual([11, 28, 39, 43, 64, 76, 64, 88, 91]);
    expect(restricted[8]!.withEngine).toBe(false);
    expect(restricted[0]!.withTank).toBe(240);
    const one = routeFrontier(1), three = routeFrontier(3);
    for (const result of [one, three]) {
      expect(result.rows).toHaveLength(171);
      expect(result.universal).toEqual([]);
    }
    expect(one.complete).toBe(138);
    expect(three.complete).toBe(120);
    expect(three.standardTank).toBe(6);
    expect(three.familiesAt60).toEqual(['trim_vanes', 'course_optimizer']);
    expect(three.requiredAt60).toEqual([]);
    expect([one, three].map(t => t.rows.filter(r => r.dominatedBy !== null).length)).toEqual([51, 14]);
    expect(three.rows.find(r => r.parts.join() === 'fuel_l2')).toMatchObject({
      routes: 91, tank: 90, invoice: { steel_l: 40, silicon: 10 }, dominatedBy: null,
    });
  });

  it('separates locked speed from bonus duration, and disallows unpaid legs', () => {
    const short = primerTrip(300, 1);
    expect(short.bare).toBe(30);
    expect(short.current).toBeCloseTo(20 + 1 / 24);
    expect(short.bounded).toBeCloseTo(30 - 0.5 / 24);
    expect(primerTrip(300, 1, true).window).toBe(4.5 / 24);
    expect(primerTrip(300, 160).bounded).toBeCloseTo(primerTrip(300, 160).current);
    expect(() => primerTrip(321, 1)).toThrow(RangeError);
    expect(() => primerTrip(100, 0)).toThrow(RangeError);
  });

  it('charges wear even when the tank or throttle limits the collected fuel', () => {
    expect(scoopCrossing('cargo_s', 60, 100)).toMatchObject({ gross: 30, credited: 15, pctHull: 15 });
    expect(scoopCrossing('cargo_s', 60, 5)).toMatchObject({ gross: 1.5, credited: 1.5, wear: 12 });
    expect(scoopCrossing('cargo_s', 60, 0).wear).toBe(0);
    expect(scoopCrossing('cargo_l', 60, 100, true)).toMatchObject({ credited: 30, wear: 9 });
    expect(() => scoopCrossing('cargo_s', 60, 11)).toThrow(RangeError);
    expect(fuelAndRepair('cargo_s')).toMatchObject({ net: 35, perBatch: 50, firstLegPc: 160, mobileSteel: 0.625 });
    expect(fuelAndRepair('cargo_l', true).net).toBeCloseTo(36 + 2 / 3);
    expect(fuelAndRepair('cargo_l').patchSteel).toBeCloseTo(0.01);
  });
});
