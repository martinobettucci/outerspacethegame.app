/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-31 | docs/GEAR_CATALOG.md §4.1 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §6/§14/§22 | docs/DESIGN_GUIDE.md §3.5/§8.2/§10.4 */
import { describe, expect, it } from 'vitest';
import { CONVERSIONS, conversionOf, ENHANCED_SUFFIX, type BatchDef, type ContinuousDef } from './conversions.js';
import { finishBatch, forecastConversion, junkScoop, roomFor, runContinuous, type ProcessShip } from './holdOutput.js';
import { newWork } from './pacedWorks.js';
import { fittedContainers } from './passives.js';
import { containersUsedTotal, HULLS } from './ships.js';

const ship = (over: Partial<ProcessShip> = {}): ProcessShip => ({
  containers: 24, cargo: {}, itemCargo: [], vehicleContainers: 0, fuel: 100, tank: 400, hull: { hp: 80, maxHp: 80 }, ...over,
});

describe('Room in the effective hold', () => {
  it('tops up a part-filled box but never borrows another one', () => {
    expect(roomFor('junk', { containers: 3, cargo: { junk: 0.4, ore: 1.2 } })).toBeCloseTo(0.6);
    expect(roomFor('junk', { containers: 3, cargo: { ore: 2.1 } })).toBe(0);
    expect(roomFor('junk', { containers: 9, cargo: {}, itemCargo: ['claim_rig'], vehicleContainers: 4 })).toBe(4);
  });
  it('returns nothing for an overfull or invalid hold', () => {
    expect(roomFor('ore', { containers: 2, cargo: { water: 3 } })).toBe(0);
    expect(roomFor('ore', { containers: 2, cargo: { ore: -1 } })).toBe(0);
    expect(roomFor('ore', { containers: NaN, cargo: {} })).toBe(0);
  });
});

describe('Junk collector', () => {
  const hold = (level?: number) =>
    ({ containers: fittedContainers(HULLS.cargo_l, [], level ? { cargo: level } : {}), cargo: {} });
  it.each([
    [undefined, 24, 24, 24], [1, 30, 45, 48], [2, 30, 45, 60],
  ])('uses extension %s and both hopper grades', (level, plain, hopper, enhanced) => {
    expect(junkScoop(500, [], hold(level)).load).toBe(plain);
    expect(junkScoop(500, ['ore_hopper'], hold(level)).load).toBe(hopper);
    expect(junkScoop(500, ['ore_hopper_enhanced'], hold(level)).load).toBe(enhanced);
  });
  it('reports what stays behind for lack of room, not what lies beyond the reach', () => {
    expect(junkScoop(500, [], hold())).toEqual({ reach: 30, load: 24, left: 6 });
    expect(junkScoop(10, [], hold())).toEqual({ reach: 10, load: 10, left: 0 });
    expect(junkScoop(-1, [], hold())).toEqual({ reach: 0, load: 0, left: 0 });
  });
});

describe('Conversion forecast', () => {
  it('announces the 20 T lost by the vat on a bare Cargo L and none with an extension', () => {
    const bare = forecastConversion('electrolysis_vat', { runPct: 100 }, ship({ cargo: { water: 20 } }))!;
    expect(bare.outputs).toEqual([{ key: 'oxygen', made: 22, kept: 22 }, { key: 'hydrogen', made: 22, kept: 2 }]);
    expect(bare.clipped).toBe(true);
    const extended = forecastConversion('electrolysis_vat', { runPct: 100 }, ship({ containers: 48, cargo: { water: 20 } }))!;
    expect(extended.clipped).toBe(false);
  });
  it('projects only the outstanding bill before storing the finished batch', () => {
    const batch = { ...newWork({ water: 20 }, 8, 'vat'), doneMs: 6 };
    const order = { runPct: 100, batch };
    expect(forecastConversion('electrolysis_vat', order, ship({ cargo: { water: 2 } }))).toMatchObject({
      missing: [{ key: 'water', tons: 3 }], outputs: [],
    });
    const ready = forecastConversion('electrolysis_vat', order, ship({ cargo: { water: 5 } }))!;
    expect(ready.missing).toEqual([]);
    expect(ready.outputs.map(o => o.kept)).toEqual([22, 2]);
  });
  it('names missing inputs and recognises batches paid before the update', () => {
    const order = { runPct: 100 };
    expect(forecastConversion('electrolysis_vat', order, ship({ cargo: { water: 5 } }))).toMatchObject({
      missing: [{ key: 'water', tons: 15 }], outputs: [], clipped: false,
    });
    const running = forecastConversion('electrolysis_vat', { ...order, running: true }, ship())!;
    expect(running.missing).toEqual([]);
    expect(running.outputs.map((o) => o.kept)).toEqual([22, 2]);
  });
  it('counts surplus fuel and repair as losses', () => {
    expect(forecastConversion('cell_decompressor', { runPct: 100 }, ship({ cargo: { fuel_cells: 1 }, fuel: 380 }))!.outputs)
      .toEqual([{ key: 'fuel', made: 50, kept: 20 }]);
    const patch = forecastConversion('hull_patch_kit', { runPct: 100 },
      ship({ cargo: { steel_l: 1 }, hull: { hp: 72, maxHp: 80 } }))!;
    expect(patch.outputs[0]).toMatchObject({ key: 'hp_pct', made: 25 });
    expect(patch.outputs[0]!.kept).toBeCloseTo(10);
  });
  it('limits 24 h of a continuous system by input and fuel and frees the input space first', () => {
    const load = { cargo: { water: 8 }, containers: 12 };
    const fine = forecastConversion('electrolyzer', { runPct: 100 }, ship(load))!;
    expect(fine.outputs).toEqual([{ key: 'oxygen', made: 8, kept: 8 }, { key: 'hydrogen', made: 8, kept: 4 }]);
    const dry = forecastConversion('electrolyzer', { runPct: 100 }, ship({ ...load, fuel: 0.1 }))!;
    expect(dry.outputs[0]!.made).toBeCloseTo(2);
    expect(forecastConversion('electrolyzer', { runPct: 0 }, ship(load))!.outputs).toEqual([]);
  });
  it('names what keeps a continuous system from starting', () => {
    const run = { runPct: 50 };
    expect(forecastConversion('electrolyzer', run, ship({ fuel: 0 }))!.missing).toEqual([{ key: 'water' }, { key: 'fuel' }]);
    expect(forecastConversion('electrolyzer', { runPct: 0 }, ship({ fuel: 0 }))!.missing).toEqual([]);
    const full = forecastConversion('cell_cracker', run, ship({ cargo: { fuel_cells: 1 }, fuel: 400 }))!;
    expect(full).toMatchObject({ missing: [], outputs: [] });
  });
  it('counts what a running system has already processed since its last settlement', () => {
    const load = ship({ cargo: { fuel_cells: 2 }, fuel: 100 });
    const fresh = forecastConversion('cell_cracker', { runPct: 100 }, load)!;
    expect(fresh.outputs[0]!.made).toBeCloseTo(80);
    const later = forecastConversion('cell_cracker', { runPct: 100, since: { runPct: 100, direction: 'forward', hours: 12 } }, load)!;
    expect(later.outputs[0]!.made).toBeCloseTo(32);
    const spent = forecastConversion('cell_cracker', { runPct: 100, since: { runPct: 100, direction: 'forward', hours: 21 } }, load)!;
    expect(spent).toMatchObject({ missing: [{ key: 'fuel_cells' }], outputs: [] });
    const stopped = forecastConversion('cell_cracker', { runPct: 100, since: { runPct: 0, direction: 'forward', hours: 12 } }, load)!;
    expect(stopped).toEqual(fresh);
  });
  it('swaps inputs and outputs in reverse', () => {
    const back = forecastConversion('electrolyzer_l2', { runPct: 5, direction: 'reverse' },
      ship({ cargo: { oxygen: 3, hydrogen: 2 } }))!;
    expect(back.outputs).toEqual([{ key: 'water', made: 2, kept: 2 }]);
  });
  it('has nothing to say about stances and other systems without an output', () => {
    for (const key of ['ram_scoop', 'gravity_sling', 'jump_primer', 'kedge_winch', 'cargo_l1', 'unknown'])
      expect(forecastConversion(key, { runPct: 100 }, ship())).toBeNull();
  });
  it('never exceeds the hold, tank or hull for any producing system, enhanced or not', () => {
    const cargo = { water: 20, oxygen: 10, junk: 20, phosphor: 5, fuel_cells: 2, steel_l: 1 };
    let tested = 0;
    for (const base of Object.keys(CONVERSIONS)) for (const key of [base, base + ENHANCED_SUFFIX]) {
      const def = conversionOf(key)!;
      if (!Object.keys(def.output).length) continue;
      for (let containers = 58; containers <= 80; containers += 11) {
        const before = ship({ containers, cargo, fuel: 390, hull: { hp: 79, maxHp: 80 } });
        const after = def.mode === 'batch' ? finishBatch(def as BatchDef, before)
          : runContinuous(def as ContinuousDef, 100, 'forward', 24, before);
        expect(containersUsedTotal(after.cargo, []), key).toBeLessThanOrEqual(containers);
        expect(after.fuel, key).toBeLessThanOrEqual(400);
        expect(after.hp, key).toBeLessThanOrEqual(80 + 1e-9);
        for (const o of after.outputs) expect(o.kept).toBeLessThanOrEqual(o.made);
        tested++;
      }
    }
    expect(tested).toBe(Object.values(CONVERSIONS).filter((d) => Object.keys(d.output).length).length * 6);
  });
  it('stops at a spent input', () => {
    const run = runContinuous(conversionOf('electrolyzer') as ContinuousDef, 100, 'forward', 24, ship({ cargo: { water: 4 } }));
    expect(run).toMatchObject({ starved: true, processed: 4, cargo: { oxygen: 4, hydrogen: 4 } });
    expect(run.fuel).toBeCloseTo(99.8);
  });
});
