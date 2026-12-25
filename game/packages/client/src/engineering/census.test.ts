/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
// census.test.ts
import { describe, expect, it } from 'vitest';
import { census } from './census';

type Triple = readonly [number, number, number];

interface Call {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly font: string;
  readonly align: string;
  readonly fill: string;
}

const INITIAL: Readonly<Record<string, unknown>> = {
  globalAlpha: 0.5,
  fillStyle: '#123456',
  strokeStyle: '#654321',
  lineWidth: 7,
  lineCap: 'round',
  lineJoin: 'bevel',
  font: '10px serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  shadowBlur: 4,
  shadowColor: 'red',
};

function fakeContext() {
  const calls: Call[] = [];
  const stack: Record<string, unknown>[] = [];
  let state: Record<string, unknown> = { ...INITIAL };

  const record = (name: string, args: readonly unknown[]): void => {
    const fill = state['fillStyle'];
    calls.push({
      name,
      args,
      font: String(state['font']),
      align: String(state['textAlign']),
      fill: typeof fill === 'string' ? fill : 'gradient',
    });
  };

  const proxy = new Proxy(
    {},
    {
      get(_target, key) {
        const name = String(key);
        if (name in state) return state[name];
        return (...args: unknown[]): unknown => {
          record(name, args);
          if (name === 'save') stack.push({ ...state });
          if (name === 'restore') {
            const previous = stack.pop();
            if (previous === undefined) throw new Error('restore without save');
            state = previous;
          }
          return name.startsWith('create')
            ? { addColorStop: (...stop: unknown[]) => record('addColorStop', stop) }
            : undefined;
        };
      },
      set(_target, key, value: unknown) {
        state[String(key)] = value;
        return true;
      },
    },
  );

  return {
    ctx: proxy as unknown as CanvasRenderingContext2D,
    calls,
    depth: () => stack.length,
    state: () => state,
  };
}

interface Options {
  readonly w?: number;
  readonly h?: number;
  readonly t?: number;
  readonly travelling?: Triple;
  readonly still?: boolean;
}

function render(remaining: Triple, options: Options = {}) {
  const { w = 420, h = 128, t = 0, travelling = [1, 2, 0.5], still = false } = options;
  const fake = fakeContext();
  census(fake.ctx, w, h, t, remaining, travelling, still);
  return fake;
}

const named = (calls: readonly Call[], name: string): Call[] => calls.filter((c) => c.name === name);

const texts = (calls: readonly Call[]): string[] => named(calls, 'fillText').map((c) => String(c.args[0]));

/** Totals are drawn one centred glyph per drum inside their own bay. */
function total(calls: readonly Call[], side: 'left' | 'right', w = 420): string {
  return named(calls, 'fillText')
    .filter((c) => c.align === 'center' && String(c.args[0]).length === 1)
    .filter((c) => (side === 'left' ? Number(c.args[1]) < w * 0.36 : Number(c.args[1]) > w * 0.64))
    .map((c) => String(c.args[0]))
    .join('');
}

function needleAngle(calls: readonly Call[]): number {
  const first = named(calls, 'rotate')[0];
  if (first === undefined) throw new Error('needle was not drawn');
  return Number(first.args[0]);
}

const SIZES = [
  [300, 100],
  [300, 155],
  [420, 128],
  [560, 100],
  [560, 155],
] as const;
const LOADS: readonly Triple[] = [
  [0, 0, 0],
  [0.25, 0.25, 0.25],
  [1, 0, 0],
  [12, 340, 99999.999],
  [1e6, 123456.789, 5e11],
];

describe('census', () => {
  it("balances save/restore and returns the caller's state", () => {
    for (const load of LOADS) {
      const fake = render(load, { t: 3.7 });
      expect(fake.depth()).toBe(0);
      expect(named(fake.calls, 'save').length).toBe(named(fake.calls, 'restore').length);
      expect(fake.state()).toEqual(INITIAL);
    }
  });

  it('restores the context even when drawing throws', () => {
    const fake = fakeContext();
    fake.ctx.fillText = () => {
      throw new Error('lost context');
    };
    const before = { ...fake.state() };
    expect(() => census(fake.ctx, 420, 128, 0, [1, 1, 1], [0, 0, 0], false)).toThrow('lost context');
    expect(fake.state()).toEqual(before);
  });

  it('emits only finite geometry, valid radii and valid gradient stops', () => {
    const hostile: Triple = [Number.NaN, -4, Number.POSITIVE_INFINITY];
    for (const [w, h] of SIZES) {
      for (const load of [...LOADS, hostile]) {
        for (const t of [0, 12.34, Number.NaN]) {
          const { calls } = render(load, { w, h, t, travelling: load });
          for (const { name, args } of calls) {
            for (const arg of args) {
              if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
              if (typeof arg === 'string') expect(arg).not.toMatch(/NaN|undefined|Infinity/);
            }
            if (name === 'arc') expect(Number(args[2])).toBeGreaterThanOrEqual(0);
            if (name === 'arcTo') expect(Number(args[4])).toBeGreaterThanOrEqual(0);
            if (name === 'addColorStop') {
              expect(Number(args[0])).toBeGreaterThanOrEqual(0);
              expect(Number(args[0])).toBeLessThanOrEqual(1);
            }
          }
        }
      }
    }
  });

  it('keeps lettering legible and inside the panel', () => {
    for (const [w, h] of SIZES) {
      for (const load of LOADS) {
        const { calls } = render(load, { w, h, travelling: load });
        for (const c of named(calls, 'fillText')) {
          const size = Number(/([\d.]+)px/.exec(c.font)?.[1]);
          const width = String(c.args[0]).length * size * 0.6;
          const x = Number(c.args[1]);
          const y = Number(c.args[2]);
          const start = c.align === 'right' ? x - width : c.align === 'center' ? x - width / 2 : x;
          expect(size).toBeGreaterThanOrEqual(7.5);
          expect(start).toBeGreaterThanOrEqual(0);
          expect(start + width).toBeLessThanOrEqual(w);
          expect(y - size / 2).toBeGreaterThanOrEqual(0);
          expect(y + size / 2).toBeLessThanOrEqual(h);
        }
      }
    }
  });

  it('labels all three strata on both sides', () => {
    const drawn = texts(render([1, 2, 3]).calls);
    for (const name of ['YOUNG', 'ADULT', 'ELDER']) {
      expect(drawn.filter((text) => text === name)).toHaveLength(2);
    }
  });

  it('shows whole totals plainly and fractions to three decimals', () => {
    const { calls } = render([0.25, 0.25, 0.25], { travelling: [1, 2, 3] });
    expect(total(calls, 'left')).toBe('0.750k');
    expect(total(calls, 'right')).toBe('6k');
    expect(texts(calls)).toContain('0.250k');
    expect(total(render([0.0004, 0, 0]).calls, 'left')).toBe('<.001k');
  });

  it('agrees with itself at the threshold', () => {
    const below = render([0.9996, 0, 0]).calls;
    expect(total(below, 'left')).toBe('0.999k');
    expect(texts(below)).toContain('EMPTY');

    // In binary floating point 0.7 + 0.2 + 0.1 falls just short of 1.
    const exact = render([0.7, 0.2, 0.1]).calls;
    expect(total(exact, 'left')).toBe('1k');
    expect(texts(exact)).toContain('OCCUPIED');
    expect(texts(exact)).not.toContain('EMPTY');
  });

  it('lights the orange zone only below the threshold', () => {
    const lit = (load: Triple): boolean =>
      render(load).calls.some((c) => c.name === 'fill' && c.fill === 'rgba(255,138,46,1.000)');
    expect(lit([0.5, 0.2, 0])).toBe(true);
    expect(lit([1, 0, 0])).toBe(false);
    expect(lit([40, 90, 12])).toBe(false);
  });

  it('never swings the needle across the threshold', () => {
    for (let t = 0; t < 60; t += 0.37) {
      expect(needleAngle(render([0.95, 0, 0], { t }).calls)).toBeLessThan(0);
      expect(needleAngle(render([1.05, 0, 0], { t }).calls)).toBeGreaterThan(0);
      expect(needleAngle(render([1, 0, 0], { t }).calls)).toBeCloseTo(0, 12);
      expect(Math.abs(needleAngle(render([1e9, 0, 0], { t }).calls))).toBeLessThanOrEqual(
        Math.PI / 3 + 1e-12,
      );
    }
  });

  it('animates with time, and freezes when still', () => {
    const load: Triple = [3, 4, 5];
    expect(needleAngle(render(load, { t: 0.6 }).calls)).not.toBe(
      needleAngle(render(load, { t: 0 }).calls),
    );
    const frozen = render(load, { t: 0, still: true }).calls;
    expect(render(load, { t: 987.6, still: true }).calls).toEqual(frozen);
    expect(render(load, { t: 0 }).calls).toEqual(frozen);
  });

  it('draws nothing for an empty or invalid surface', () => {
    expect(render([1, 1, 1], { w: 0 }).calls).toHaveLength(0);
    expect(render([1, 1, 1], { h: Number.NaN }).calls).toHaveLength(0);
  });
});
