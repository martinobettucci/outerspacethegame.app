/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
// parcelMeter.test.ts
import { describe, expect, it } from 'vitest';
import { parcelMeter } from './parcelMeter';

type Rect = { x: number; y: number; w: number; h: number };
type Paint = { ink: string; rects: Rect[]; tx: number };

const MINT = '#b9ffe6',
  AMBER = '#ffd27a';
const EMPTY = '#d0603c',
  PAID = '#a6ffdf',
  RAIL = '#58d9ae';

function rig() {
  let paints: Paint[] = [];
  let path: Rect[] = [];
  let tx = 0;
  let gradients = 0;
  const canvas = { width: 0, height: 0 };
  const add = (x: number, y: number, w: number, h: number): void => {
    path.push({ x, y, w, h });
  };
  const noop = (): void => {};
  const stub = {
    canvas,
    fillStyle: '' as string | { stops: string[] },
    globalCompositeOperation: 'source-over',
    save: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    restore: (): void => {
      tx = 0;
    },
    setTransform: (): void => {
      tx = 0;
    },
    translate: (x: number): void => {
      tx += x;
    },
    beginPath: (): void => {
      path = [];
    },
    rect: add,
    roundRect: add,
    fill(): void {
      record(path);
    },
    fillRect(x: number, y: number, w: number, h: number): void {
      record([{ x, y, w, h }]);
    },
    createLinearGradient() {
      gradients++;
      const stops: string[] = [];
      return {
        stops,
        addColorStop: (_: number, c: string): void => {
          stops.push(c);
        },
      };
    },
  };
  function record(rects: Rect[]): void {
    const s = stub.fillStyle;
    paints.push({ ink: typeof s === 'string' ? s : s.stops.join(' '), rects: [...rects], tx });
  }
  const meter = parcelMeter(stub as unknown as CanvasRenderingContext2D);
  return {
    canvas,
    gradients: () => gradients,
    draw(paid: number, offered: number, total: number, t = 0, still = true) {
      paints = [];
      meter.tick(t, paid, offered, total, still);
      const all = paints;
      return {
        all,
        rects: (ink: string) => all.filter((p) => p.ink.includes(ink)).flatMap((p) => p.rects),
        sheen: all.filter((p) => p.tx !== 0),
      };
    },
  };
}
const left = (r: Rect[]): number => Math.min(...r.map((q) => q.x));
const right = (r: Rect[]): number => Math.max(...r.map((q) => q.x + q.w));
const width = (r: Rect[]): number => r.reduce((sum, q) => sum + q.w, 0);

describe('parcelMeter', () => {
  it('uses a 2x backing store and starts from opaque black', () => {
    const r = rig();
    expect(r.canvas).toEqual({ width: 548, height: 44 });
    expect(r.draw(1, 1, 4).all[0]).toEqual({
      ink: '#000',
      rects: [{ x: 0, y: 0, w: 274, h: 22 }],
      tx: 0,
    });
  });

  it('splits bars at the physical fraction', () => {
    const f = rig().draw(10.5, 4.25, 52);
    const paid = f.rects(MINT),
      offered = f.rects(AMBER);
    expect(paid).toHaveLength(11);
    expect(width(paid)).toBeCloseTo(10.5 * 2.4);
    expect(right(paid)).toBeCloseTo(59.5);
    expect(left(offered)).toBeCloseTo(59); // 0.5 px hidden under mint
    expect(right(offered)).toBeCloseTo(80.1);
  });

  it('distinguishes empty, fully offered, nearly paid and paid', () => {
    const r = rig();
    const empty = r.draw(0, 0, 100);
    expect(empty.rects(EMPTY)).toHaveLength(1);
    expect(empty.rects(MINT)).toHaveLength(0);
    expect(empty.rects(AMBER)).toHaveLength(0);

    const pledged = r.draw(0, 100, 100);
    expect(pledged.rects(AMBER)).toHaveLength(52);
    expect(pledged.rects(PAID)).toHaveLength(0);
    expect(r.draw(99.9999999, 0, 100).rects(PAID)).toHaveLength(0);

    const paid = r.draw(100, 20, 100);
    expect(paid.rects(MINT)).toHaveLength(52);
    expect(paid.rects(AMBER)).toHaveLength(0);
    expect(paid.rects(PAID)).toHaveLength(1);
    expect(paid.rects(RAIL)).toHaveLength(1);
  });

  it('contains illegitimate quantities', () => {
    const r = rig();
    const cases: [number, number, number][] = [
      [-5, 5, 10],
      [5, -5, 10],
      [NaN, NaN, 10],
      [Infinity, 1, 10],
      [50, 50, 10],
      [5, 1e308, 10],
      [1, 1, 0],
      [1, 1, -3],
      [1, 1, NaN],
      [1e308, 1e308, 5e-324],
    ];
    for (const [paid, offered, total] of cases) {
      const f = r.draw(paid, offered, total, NaN, false);
      for (const q of f.all.flatMap((p) => p.rects)) {
        expect(Object.values(q).every(Number.isFinite)).toBe(true);
        expect(q.x >= 0 && q.y >= 0 && q.x + q.w <= 274 && q.y + q.h <= 22).toBe(true);
      }
      const lit = [...f.rects(MINT), ...f.rects(AMBER)];
      if (lit.length > 0) expect(right(lit)).toBeLessThanOrEqual(265.7 + 1e-6);
      if (!(total > 0)) expect(lit).toHaveLength(0);
    }
  });

  it('moves the shimmer over the offered interval only', () => {
    const r = rig();
    const at = (t: number) => r.draw(10.5, 4.25, 52, t, false).sheen;
    const a = at(0.1),
      b = at(0.3);
    expect(a).toHaveLength(1);
    const rects = a.flatMap((p) => p.rects);
    expect(left(rects)).toBeCloseTo(59.5);
    expect(right(rects)).toBeCloseTo(80.1);
    expect((b[0]?.tx ?? 0) - (a[0]?.tx ?? 0)).toBeCloseTo(22);
    expect(at(4.3)[0]?.tx).toBeCloseTo(a[0]?.tx ?? NaN);
    expect(at(2)).toHaveLength(0); // rest between passes
    expect(r.draw(10.5, 4.25, 52, 0.1, true).sheen).toHaveLength(0);
    expect(r.draw(10.5, 0, 52, 0.1, false).sheen).toHaveLength(0);
  });

  it('creates gradients only at construction', () => {
    const r = rig();
    const built = r.gradients();
    expect(built).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) r.draw(i, 5, 20, i / 10, false);
    expect(r.gradients()).toBe(built);
  });
});
