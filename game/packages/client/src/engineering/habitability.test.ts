/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
// habitability.test.ts
import { describe, expect, it } from 'vitest';
import { habitability } from './habitability';

const NOW = '#7cc9bb';
const GOAL = '#e4775a';
const WHITE = '#ffffff';
const SWEEP = 0.56;
const FULL = 0.92;

interface Call {
  name: string;
  args: readonly unknown[];
  fill: unknown;
  font: string;
  angle: number;
}

function stub() {
  const calls: Call[] = [];
  const log: string[] = [];
  let state: Record<string, unknown> = { fillStyle: '#000000', font: '10px sans-serif' };
  let angle = 0;
  let gradients = 0;
  const stack: { state: Record<string, unknown>; angle: number }[] = [];

  const invoke = (name: string, args: readonly unknown[]): unknown => {
    calls.push({ name, args, fill: state['fillStyle'], font: String(state['font']), angle });
    log.push(`${name}${JSON.stringify(args)}`);
    if (name === 'save') stack.push({ state: { ...state }, angle });
    if (name === 'restore') {
      const previous = stack.pop();
      if (!previous) throw new Error('restore without save');
      state = previous.state;
      angle = previous.angle;
    }
    if (name === 'rotate') angle += Number(args[0]);
    if (name.startsWith('create')) return { id: ++gradients, addColorStop: () => undefined };
    return undefined;
  };

  const ctx = new Proxy(
    {},
    {
      get: (_target, key) => {
        const name = String(key);
        return name in state ? state[name] : (...args: unknown[]) => invoke(name, args);
      },
      set: (_target, key, value: unknown) => {
        state[String(key)] = value;
        log.push(`${String(key)}=${JSON.stringify(value)}`);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    calls,
    log,
    depth: () => stack.length,
    fillStyle: () => state['fillStyle'],
    reset: () => {
      calls.length = 0;
      log.length = 0;
    },
  };
}

type Args = [t: number, inhabitants: number, present: number, future: number, still: boolean];

function frame(...args: Args) {
  const s = stub();
  const instrument = habitability(s.ctx);
  s.reset();
  instrument.tick(...args);
  return s;
}

function angleFor(calls: readonly Call[], color: string): number {
  const fills = calls.filter((c) => c.name === 'fill' && c.fill === color);
  expect(fills).toHaveLength(1);
  const [only] = fills;
  if (!only) throw new Error(`no fill in ${color}`);
  return only.angle;
}

const expected = (fraction: number) => -SWEEP + 2 * SWEEP * FULL * fraction;

describe('habitability', () => {
  it('holds one identical still pose for any time and history', () => {
    const s = stub();
    const instrument = habitability(s.ctx);
    s.reset();
    instrument.tick(0, 400, 1000, 2500, true);
    const first = [...s.log];
    instrument.tick(7321, 900, 10, 20, false);
    s.reset();
    instrument.tick(98765, 400, 1000, 2500, true);
    expect(s.log).toEqual(first);
  });

  it('is deterministic when live, and actually animates', () => {
    const a = frame(1234, 400, 1000, 2500, false).log;
    expect(frame(1234, 400, 1000, 2500, false).log).toEqual(a);
    expect(frame(1700, 400, 1000, 2500, false).log).not.toEqual(a);
  });

  it.each([
    [250, 1000],
    [1000, 250],
    [600, 600],
    [1, 999999],
  ])('sets the hands proportionally for %i and %i', (present, future) => {
    const { calls } = frame(5000, 100, present, future, false);
    const top = Math.max(present, future);
    expect(angleFor(calls, NOW)).toBeCloseTo(expected(present / top), 10);
    expect(angleFor(calls, GOAL)).toBeCloseTo(expected(future / top), 10);
  });

  it('aligns the single white marker with a hand at that limit', () => {
    const atNow = frame(0, 700, 700, 2000, true).calls;
    expect(angleFor(atNow, WHITE)).toBeCloseTo(angleFor(atNow, NOW), 10);
    const atGoal = frame(0, 2000, 700, 2000, true).calls;
    expect(angleFor(atGoal, WHITE)).toBeCloseTo(angleFor(atGoal, GOAL), 10);
  });

  it('moves the marker with population and stops it at both ends', () => {
    const at = (n: number) => angleFor(frame(0, n, 500, 1000, true).calls, WHITE);
    expect(at(300)).toBeGreaterThan(at(200));
    expect(at(1050)).toBeGreaterThan(at(1000));
    for (const n of [0, -5, Number.NaN]) expect(at(n)).toBeCloseTo(-SWEEP, 10);
    for (const n of [5000, Number.POSITIVE_INFINITY]) expect(at(n)).toBeCloseTo(SWEEP, 10);
  });

  it('keeps live marker tremor under half a pixel', () => {
    for (let t = 0; t < 20000; t += 137) {
      const angle = angleFor(frame(t, 500, 500, 1000, false).calls, WHITE);
      expect(Math.abs(angle - expected(0.5)) * 129).toBeLessThan(0.5);
    }
  });

  it('engraves exact numerals and labels in legible type', () => {
    const text = frame(0, 10, 123456, 999999, true).calls.filter((c) => c.name === 'fillText');
    expect(new Set(text.map((c) => c.args[0]))).toEqual(new Set(['NOW', '123456k', 'GOAL', '999999k']));
    for (const { font } of text) {
      expect(Number(/(\d+)px/.exec(font)?.[1])).toBeGreaterThanOrEqual(11);
    }
  });

  it('clears the full frame and keeps rectangles off the corners', () => {
    const { calls } = frame(0, 10, 100, 200, true);
    const clears = calls.filter((c) => c.name === 'clearRect');
    expect(clears.map((c) => c.args)).toEqual([[0, 0, 260, 80]]);
    for (const c of calls.filter((k) => k.name === 'fillRect' && k.angle === 0)) {
      const [x, y, w, h] = c.args.map(Number);
      expect(x).toBeGreaterThanOrEqual(8);
      expect(y).toBeGreaterThanOrEqual(8);
      expect((x ?? 0) + (w ?? 0)).toBeLessThanOrEqual(252);
      expect((y ?? 0) + (h ?? 0)).toBeLessThanOrEqual(72);
    }
  });

  it('passes only finite numbers, even for hostile time and population', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      for (const { args } of frame(bad, bad, 1, 999999, false).calls) {
        for (const arg of args) {
          if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
        }
      }
    }
  });

  it('restores caller state and allocates no gradients per tick', () => {
    const s = stub();
    s.ctx.fillStyle = '#123456';
    const instrument = habitability(s.ctx);
    s.reset();
    instrument.tick(10, 10, 100, 200, false);
    expect(s.depth()).toBe(0);
    expect(s.fillStyle()).toBe('#123456');
    expect(s.calls.some((c) => c.name.startsWith('create'))).toBe(false);
  });

  it.each([0, -1, 1.5, 1000000, Number.NaN])('rejects limit %s before painting', (limit) => {
    const s = stub();
    const instrument = habitability(s.ctx);
    s.reset();
    expect(() => instrument.tick(0, 1, limit, 100, true)).toThrow(RangeError);
    expect(() => instrument.tick(0, 1, 100, limit, true)).toThrow(RangeError);
    expect(s.calls).toHaveLength(0);
  });
});
