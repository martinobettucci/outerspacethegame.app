/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
import { describe, expect, it, vi } from 'vitest';
import { REFINERY_RECIPES, type RefineryRecipe } from '../../../interior/refinery';
import { build } from '../architecture/fuelcellPlant';
import { cycle, crystalOf } from '../architecture/factoryCycles';
import { Atelier, paint } from '../atelier';
import { lightOf, tone } from './fuelcellLooks';
import {
  BANK, bankAt, BANKS, BARS, batchAt, CAP, COIL, CORES, FANS, FIRST, HOUSE, LAP, OIL, outside, swell, tall, TANK, TEMPO, TIP, tipsAt, TRANSFORMERS, UNIT,
} from './fuelcellPlan';

/** Ask the colony's own builder for the shapes of this level, including the moving ones. */
function model(level: number, recipe: RefineryRecipe) {
  const kit = new Atelier(), drums = vi.spyOn(kit, 'drum'), boxes = vi.spyOn(kit, 'box'), beams = vi.spyOn(kit, 'beam');
  build(level, kit, recipe);
  const shapes = { drums: drums.mock.calls.slice(), boxes: boxes.mock.calls.slice(), beams: beams.mock.calls.slice() };
  drums.mockRestore(); boxes.mockRestore(); beams.mockRestore();
  return shapes;
}

describe('from the colony to the foot of the cells', () => {
  it.each(REFINERY_RECIPES)('%s keeps the three axes, the windows and their two colours', (recipe) => {
    const { drums, beams } = model(1, recipe), { deep, clear } = lightOf(crystalOf(recipe));
    const feet = drums.filter(([c, , r, , top]) => c === paint.brass && r === 0.088 && top === 0.084);
    const plugs = drums.filter(([c, , r, , top]) => c === paint.brass && r === 0.022 && top === 0.018);
    const cores = drums.filter(([, , r, , , , tilt, lit]) => lit && tilt && (r === 0.029 || r === 0.012));
    expect(feet).toHaveLength(BANKS.length);
    expect(plugs).toHaveLength(feet.length);
    expect(cores).toHaveLength(BANKS.length * CORES.length * 2);
    expect(beams.filter(([c, , , r]) => (c === paint.cobalt || c === paint.glass) && r === 0.026)).toHaveLength(feet.length * 5);
    expect(drums.filter(([c, , r]) => c === paint.brass && r === 0.085)).toHaveLength(feet.length * 2);
    for (const [i, [, [x, y, z], radius, , , , rot]] of feet.entries()) {
      expect(outside(x)).toBeCloseTo(BANKS[i]!);
      expect(-rot![0]).toBeCloseTo(BANK.lean);
      expect(radius * UNIT).toBeCloseTo(BANK.radius);
      const [, [, py, pz], , high] = plugs[i]!, from = bankAt(0.02 * UNIT);
      expect(from.y).toBeCloseTo(tall(y));
      expect((Math.hypot(py - y, pz - z) + high / 2 + 0.02) * UNIT).toBeCloseTo(BANK.long);
      cores.filter(([, [a]]) => a === x).forEach(([colour, [, h, q]], j) => {
        const at = bankAt(CORES[Math.floor(j / 2)]!);
        expect(tall(h)).toBeCloseTo(at.y);
        expect((z - q) * UNIT).toBeCloseTo(at.x - from.x);
        expect(colour).toBe(j % 2 ? clear : deep);
      });
    }
    for (const key of ['brass', 'slate', 'cobalt', 'ochre', 'mint', 'terra', 'joint', 'carbon'] as const) expect(tone[key]).toBe(paint[key]);
  });

  it.each([1, 2, 3])('level %i keeps the tank, house, transformers, bars and turns that belong to it', (level) => {
    const { boxes, drums, beams } = model(level, 'cells_from_cold');
    const [, [x, y], r, w] = drums.find(([c, , radius, length]) => c === paint.pearl && radius === 0.055 && length === 0.42)!;
    expect([outside(x - w / 2), outside(x + w / 2), tall(y), r * UNIT]).toEqual([TANK.from, TANK.to, TANK.y, TANK.radius].map((n) => expect.closeTo(n)));
    expect(drums.filter(([c, , radius, height]) => c === paint.joint && radius === 0.036 && height === 0.008).map(([, [a]]) => outside(a))).toEqual(FANS.map((f) => f.x));
    expect(drums.filter(([c, , radius, height]) => c === paint.steel && radius === 0.022 && height === 0.16)).toHaveLength(2);
    const [, [, h], size] = boxes.find(([c, , size]) => c === paint.carbon && size[0] === 0.19)!;
    expect([size[0] * UNIT, size[2] * UNIT, tall(h + size[1] / 2 + 0.02)]).toEqual([HOUSE.width, HOUSE.depth, expect.closeTo(HOUSE.top)]);
    expect(boxes.filter(([c]) => c === paint.mint)).toHaveLength(level > 1 ? 1 : 0);
    const oil = boxes.filter(([c, , size]) => c === paint.slate && size[1] === 0.114);
    expect(oil.map(([, [a]]) => outside(a))).toEqual(level > 1 ? TRANSFORMERS : []);
    const bars = boxes.filter(([c, , size]) => c === paint.brass && size[0] === 0.6);
    expect(bars).toHaveLength(level > 1 ? 2 : 0);
    for (const [, [, top, z], [width]] of bars) {
      expect(tall(top)).toBeCloseTo(BARS.y);
      expect(width * UNIT).toBeCloseTo(BARS.to - BARS.from);
      expect(BARS.z).toContainEqual(expect.closeTo(OIL + UNIT * (z - oil[0]![1][2])));
    }
    const turns = drums.filter(([c, , , h]) => c === paint.brass && h === 0.018);
    expect(turns).toHaveLength(level > 2 ? COIL.rings : 0);
    turns.forEach(([, [, at], radius], i) => {
      expect(tall(at)).toBeCloseTo(COIL.low + COIL.step * i);
      expect(radius * UNIT).toBeCloseTo(COIL.radius - COIL.taper * i);
    });
    expect(drums.filter(([, , radius, , , , , lit]) => lit && radius === 0.042)).toHaveLength(level > 2 ? COIL.rings - COIL.dark : 0);
    expect(beams.filter(([c, , [, at]]) => c === paint.frost && at === 0.875)).toHaveLength(level > 2 ? tipsAt.length : 0);
    for (const [c, [, at], , height, , , , lit] of drums) if (lit && c === paint.ice && height === 0.026) expect(tall(at - height / 2)).toBeCloseTo(TIP);
  });
});

describe('one charge from shoe to plug', () => {
  it('starts on the first bank and reaches the three sections in order in each bank', () => {
    expect(LAP / TEMPO).toBe(cycle);
    expect(batchAt(FIRST).banks[0]!.light).toBeGreaterThan(0);
    const lap = Array.from({ length: 2401 }, (_, i) => batchAt(i / 200));
    for (const i of BANKS.keys()) {
      const row = lap.map((b) => CORES.map((_, j) => swell(b.banks[i]!, j)));
      const start = CORES.map((_, j) => row.findIndex((r) => r[j]! > 0.55));
      expect(start[0]).toBeGreaterThan(0);
      expect(start[1]).toBeGreaterThan(start[0]!);
      expect(start[2]).toBeGreaterThan(start[1]!);
      expect(row.some((r) => r.every((s) => s > 0.999))).toBe(true);
      expect(row.at(-1)).toEqual([0.55, 0.55, 0.55]);
      expect(row.every((r, k) => !k || r.every((s, j) => Math.abs(s - row[k - 1]![j]!) < 0.016))).toBe(true);
    }
  });
  it('keeps the shaft in its guide from one hard stop to the other, off the plug and the bracket', () => {
    expect(CAP.bore).toBeGreaterThan(CAP.shaft);
    expect(CAP.at - CAP.travel - CAP.half).toBeGreaterThan(BANK.long);
    expect(CAP.at + CAP.half).toBeLessThan(CAP.guide);
    expect(CAP.at - CAP.travel + CAP.stem).toBeGreaterThan(CAP.guide);
    expect(CAP.at + CAP.stem).toBeLessThan(0.555 * UNIT);
  });
});
