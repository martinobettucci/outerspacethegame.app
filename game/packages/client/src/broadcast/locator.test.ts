/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// locator.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { locator } from './locator';

interface Call {
  readonly name: string;
  readonly args: readonly unknown[];
}

const INITIAL: Readonly<Record<string, unknown>> = {
  globalAlpha: 0.37,
  globalCompositeOperation: 'xor',
  filter: 'blur(2px)',
  shadowColor: 'red',
  shadowBlur: 9,
  lineCap: 'square',
  lineJoin: 'bevel',
  lineWidth: 11,
  fillStyle: '#123456',
  strokeStyle: '#654321',
};

function probe(failOn?: string) {
  const calls: Call[] = [];
  const stack: Record<string, unknown>[] = [];
  let state: Record<string, unknown> = { ...INITIAL };

  const ctx = new Proxy(
    {},
    {
      get(_target, key) {
        const name = String(key);
        if (name in state) return state[name];
        return (...args: unknown[]): void => {
          calls.push({ name, args });
          if (name === failOn) throw new Error(`forced ${name} failure`);
          if (name === 'save') stack.push({ ...state });
          if (name === 'restore') state = stack.pop() ?? state;
        };
      },
      set(_target, key, value: unknown) {
        const name = String(key);
        state = { ...state, [name]: value };
        calls.push({ name: `set:${name}`, args: [value] });
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    calls,
    state: () => state,
    depth: () => stack.length,
  };
}

function render(seed: number, t: number, still: boolean): readonly Call[] {
  const p = probe();
  locator(p.ctx, seed).tick(t, still);
  return p.calls;
}

const named = (calls: readonly Call[], ...names: string[]) => calls.filter((c) => names.includes(c.name));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('locator', () => {
  it('draws nothing until ticked', () => {
    const p = probe();
    locator(p.ctx, 7);
    expect(p.calls).toHaveLength(0);
  });

  it('clears the full logical region before drawing, every frame', () => {
    const p = probe();
    const ident = locator(p.ctx, 7);
    for (const t of [0, 1, 6]) {
      p.calls.length = 0;
      ident.tick(t, false);
      const output = named(p.calls, 'clearRect', 'fill', 'stroke');
      expect(output[0]).toEqual({
        name: 'clearRect',
        args: [0, 0, 168, 126],
      });
      expect(named(p.calls, 'clearRect')).toHaveLength(1);
      expect(output.length).toBeGreaterThan(10);
    }
  });

  it("restores the caller's context state", () => {
    const p = probe();
    locator(p.ctx, 7).tick(3, false);
    expect(p.depth()).toBe(0);
    expect(p.state()).toEqual(INITIAL);
  });

  it("restores the caller's context state when drawing throws", () => {
    const p = probe('stroke');
    const ident = locator(p.ctx, 7);
    expect(() => ident.tick(3, false)).toThrow('forced stroke failure');
    expect(p.depth()).toBe(0);
    expect(p.state()).toEqual(INITIAL);
  });

  it('is independent of call history', () => {
    const p = probe();
    const ident = locator(p.ctx, 42);
    ident.tick(11, false);
    ident.tick(0.2, false);
    ident.tick(90, true);
    p.calls.length = 0;
    ident.tick(4.5, false);
    expect(p.calls).toEqual(render(42, 4.5, false));
  });

  it('paints one identical frame when still', () => {
    const reference = render(42, 0, true);
    for (const t of [0.04, 3, 19, 1e6, Number.NaN]) {
      expect(render(42, t, true)).toEqual(reference);
    }
  });

  it('animates over time and varies by seed', () => {
    expect(render(42, 5, false)).not.toEqual(render(42, 5.5, false));
    expect(render(1, 5, true)).not.toEqual(render(2, 5, true));
  });

  it('emits finite geometry and valid alpha for awkward times', () => {
    for (const t of [-5, 0, 0.3, 19, 1e6, Number.NaN, Infinity]) {
      const calls = render(-9, t, false);
      for (const c of named(calls, 'moveTo', 'lineTo', 'arc', 'rect')) {
        expect(c.args.every((a) => Number.isFinite(a))).toBe(true);
      }
      for (const c of named(calls, 'set:globalAlpha')) {
        const alpha = Number(c.args[0]);
        expect(alpha).toBeGreaterThanOrEqual(0);
        expect(alpha).toBeLessThanOrEqual(1);
      }
    }
  });

  it('keeps resolved geometry inside the logical region', () => {
    for (const seed of [0, 1, 99, -4]) {
      for (const c of named(render(seed, 0, true), 'moveTo', 'lineTo')) {
        const x = Number(c.args[0]);
        const y = Number(c.args[1]);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(168);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(126);
      }
    }
  });

  it('uses no text, images, randomness, clock or timers', () => {
    const random = vi.spyOn(Math, 'random');
    const now = vi.spyOn(Date, 'now');
    const timeout = vi.spyOn(globalThis, 'setTimeout');
    const interval = vi.spyOn(globalThis, 'setInterval');
    const calls = render(5, 2, false);
    expect(named(calls, 'fillText', 'strokeText', 'drawImage', 'putImageData')).toHaveLength(0);
    for (const spy of [random, now, timeout, interval]) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
