/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { describe, expect, it } from 'vitest';
import { lampBridge } from './lampBridge';

interface Fill {
  x: number;
  w: number;
  row: number;
  alpha: number;
  style: unknown;
}

class StubContext {
  fillStyle: unknown = '#000';
  globalAlpha = 1;
  globalCompositeOperation = 'source-over';
  shadowColor = '';
  font = '';
  textAlign = 'start';
  textBaseline = 'alphabetic';
  row = 0;
  fills: Fill[] = [];
  texts: string[] = [];
  transforms: number[][] = [];
  stack: { fillStyle: unknown; globalAlpha: number; globalCompositeOperation: string; row: number }[] = [];
  save(): void {
    const { fillStyle, globalAlpha, globalCompositeOperation, row } = this;
    this.stack.push({ fillStyle, globalAlpha, globalCompositeOperation, row });
  }
  restore(): void {
    const state = this.stack.pop();
    if (!state) throw new Error('unbalanced restore');
    Object.assign(this, state);
  }
  setTransform(...m: number[]): void {
    this.transforms.push(m);
  }
  translate(_x: number, y: number): void {
    this.row += y;
  }
  createLinearGradient() {
    return { addColorStop(): void {} };
  }
  createRadialGradient() {
    return { addColorStop(): void {} };
  }
  beginPath(): void {}
  roundRect(): void {}
  fill(): void {}
  fillText(text: string): void {
    this.texts.push(text);
  }
  fillRect(x: number, _y: number, w: number, _h: number): void {
    this.fills.push({ x, w, row: this.row, alpha: this.globalAlpha, style: this.fillStyle });
  }
}

function setup() {
  const stub = new StubContext();
  const meter = lampBridge(stub as unknown as CanvasRenderingContext2D);
  const tick = (t: number, l: number, r = l, muted = false, still = false): void => {
    stub.fills = [];
    meter.tick(t, l, r, muted, still);
  };
  // Lit glass is the only segment-width fill that uses a gradient.
  const lit = (row = 6) =>
    stub.fills
      .filter((f) => f.w === 5.5 && f.row === row && typeof f.style !== 'string')
      .map((f) => ({ index: Math.round((f.x - 18.5) / 6.5), alpha: f.alpha }));
  const reading = (row = 6) => -48 + 2 * lit(row).reduce((sum, s) => sum + s.alpha, 0);
  return { stub, tick, lit, reading };
}

describe('lampBridge', () => {
  it.each([
    [1, 0],
    [0.5, -6.0206],
    [0.1, -20],
    [0.01, -40],
    [0.001, -48],
    [0, -48],
  ])('shows level %f as %f dBFS on the first frame', (level, db) => {
    const { tick, reading } = setup();
    tick(0, level);
    expect(reading(6)).toBeCloseTo(db, 3);
    expect(reading(23)).toBeCloseTo(db, 3);
  });

  it('holds the peak, then falls identically at any frame rate', () => {
    const run = (fps: number, end: number) => {
      const { tick, lit } = setup();
      tick(0, 1);
      for (let i = 1; i <= Math.round(end * fps); i++) tick(i / fps, 0);
      return lit();
    };
    expect(run(60, 0.8)).toEqual([{ index: 23, alpha: 1 }]);
    expect(run(30, 1.5)).toEqual([{ index: 13, alpha: 1 }]);
    expect(run(120, 1.5)).toEqual(run(30, 1.5));
  });

  it.each([
    [0, 10],
    [5, 4],
    [0, Number.NaN],
  ])('drops the held peak on a jump from %f to %f', (from, to) => {
    const { tick, lit } = setup();
    tick(from, 1);
    tick(to, 0);
    expect(lit()).toEqual([]);
  });

  it('draws a time-invariant reading with no peak marker when still', () => {
    const { stub, tick, reading } = setup();
    tick(0, 1);
    tick(0.1, 0.1, 0.1, false, true);
    const first = stub.fills;
    expect(reading()).toBeCloseTo(-20, 3);
    tick(0.4, 0.1, 0.1, false, true);
    expect(stub.fills).toEqual(first);
  });

  it('goes dark when muted and leaves no ghost after unmuting', () => {
    const { tick, lit } = setup();
    tick(0, 1);
    tick(0.1, 1, 1, true);
    expect(lit()).toEqual([]);
    tick(0.2, 0);
    expect(lit()).toEqual([]);
  });

  it('keeps channels independent and tolerates bad levels', () => {
    const { tick, lit } = setup();
    tick(0, Number.NaN, 2);
    expect(lit(6)).toHaveLength(0);
    expect(lit(23)).toHaveLength(24);
  });

  it('draws at 2x, labels both channels and restores context state', () => {
    const { stub, tick } = setup();
    tick(0, 0.5);
    expect(stub.transforms).toEqual([[2, 0, 0, 2, 0, 0]]);
    expect(stub.texts).toEqual(expect.arrayContaining(['L', 'R', '-48', '0']));
    expect(stub.stack).toHaveLength(0);
  });
});
