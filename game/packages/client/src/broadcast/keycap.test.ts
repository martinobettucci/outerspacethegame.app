/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keycap } from './keycap';

interface Call {
  op: string;
  args: unknown[];
  stroke: unknown;
  width: unknown;
}

function stub(scale = 1): { ctx: CanvasRenderingContext2D; calls: Call[] } {
  const calls: Call[] = [];
  const state: Record<string, unknown> = {};
  const log = (op: string, args: unknown[]): void => {
    calls.push({ op, args, stroke: state['strokeStyle'], width: state['lineWidth'] });
  };
  const gradient = { addColorStop: (...args: unknown[]): void => log('stop', args) };
  const ctx = new Proxy(state, {
    get: (target, key) => {
      const op = String(key);
      if (op in target) return target[op];
      return (...args: unknown[]): unknown => {
        log(op, args);
        if (op === 'getTransform') return { a: scale, b: 0 };
        return op.startsWith('create') ? gradient : undefined;
      };
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}
function draw(d: number, on: boolean, held: boolean, light: 'green' | 'amber' | 'white'): Call[] {
  const { ctx, calls } = stub();
  keycap(ctx, d, on, held, light);
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('keycap, direct drawing', () => {
  it('balances save/restore and passes only finite numbers', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    for (const light of ['green', 'amber', 'white'] as const)
      for (const on of [true, false])
        for (const held of [true, false]) {
          const calls = draw(200, on, held, light);
          const count = (op: string): number => calls.filter((c) => c.op === op).length;
          expect(count('save')).toBeGreaterThan(0);
          expect(count('save')).toBe(count('restore'));
          for (const arg of calls.flatMap((c) => c.args))
            if (typeof arg === 'number') expect(Number.isFinite(arg)).toBe(true);
        }
  });
  it('ignores unusable diameters', () => {
    for (const d of [0, -5, NaN, Infinity]) expect(draw(d, true, false, 'green')).toHaveLength(0);
  });
  it('is deterministic, and the tint shows only when lit', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    expect(draw(80, true, false, 'amber')).toEqual(draw(80, true, false, 'amber'));
    expect(draw(80, false, false, 'amber')).toEqual(draw(80, false, false, 'green'));
    expect(draw(80, true, false, 'amber').some((c) => c.stroke === 'rgba(255,187,83,1)')).toBe(true);
    expect(draw(80, false, false, 'amber').some((c) => c.stroke === 'rgba(255,187,83,1)')).toBe(false);
  });
  it('sinks the cap when held', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    const sunk = (held: boolean): boolean =>
      draw(80, false, held, 'white').some((c) => c.op === 'scale' && c.args[0] === 0.965);
    expect(sunk(true)).toBe(true);
    expect(sunk(false)).toBe(false);
  });
  it('keeps the symbol stroke at least 1.5 px wide at 27x27', () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    const face = draw(27, false, false, 'green').find(
      (c) => c.op === 'stroke' && c.stroke === 'rgb(142,152,159)',
    );
    expect(Number(face?.width) * 13.5).toBeGreaterThanOrEqual(1.5);
  });
});

describe('keycap, supersampled', () => {
  it.each([
    [1, [108, 54]],
    [2, [216, 108]],
  ] as const)('at pixel ratio %d uses 4x then 2x layers', (ratio, expected) => {
    const sizes: number[] = [];
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(width: number) {
          sizes.push(width);
        }
        getContext(): CanvasRenderingContext2D {
          return stub().ctx;
        }
      },
    );
    const { ctx, calls } = stub(ratio);
    keycap(ctx, 27, true, false, 'green');
    expect(sizes).toEqual(expected);
    expect(calls.find((c) => c.op === 'drawImage')?.args.slice(1)).toEqual([0, 0, 27, 27]);
  });
});
