/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
// search.test.ts
import { describe, expect, it } from 'vitest';
import { search } from './search';

interface Call {
  name: string;
  args: unknown[];
}

function render(
  bearing: number,
  distance: number,
  tonnes: number,
  t = 0,
  still = true,
  w = 260,
  h = 88,
): Call[] {
  const log: Call[] = [];
  const state: Record<string, unknown> = { globalAlpha: 1 };
  const gradient = { addColorStop: (...args: unknown[]) => void log.push({ name: 'stop', args }) };
  const ctx = new Proxy(state, {
    get: (s, k) => {
      const name = String(k);
      if (name in s) return s[name];
      return (...args: unknown[]) => {
        log.push({ name, args });
        return name.startsWith('create') ? gradient : undefined;
      };
    },
    set: (s, k, value: unknown) => {
      s[String(k)] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  search(ctx, w, h, bearing, distance, tonnes, t, still);
  return log;
}
const named = (log: Call[], name: string): Call[] => log.filter((c) => c.name === name);
const angles = (log: Call[]): number[] =>
  named(log, 'rotate').map((c) => (Number(c.args[0]) * 180) / Math.PI);
const texts = (log: Call[]): string[] => named(log, 'fillText').map((c) => String(c.args[0]));
const echoX = (log: Call[]): number => {
  const points = named(log, 'lineTo').map((c) => ({ x: Number(c.args[0]), y: Number(c.args[1]) }));
  return points.filter((p) => p.x > 25 && p.x <= 77).reduce((a, b) => (b.y < a.y ? b : a)).x;
};

describe('search', () => {
  it.each([
    [0, 0],
    [90, 90],
    [-90, 270],
    [630, 270],
  ])('points bearing %d at %d degrees', (input, expected) => {
    const [bug, needle] = angles(render(input, 1000, 1000));
    expect(bug).toBeCloseTo(expected);
    expect(needle).toBeCloseTo(expected);
  });

  it('limits needle hunting to 2 degrees', () => {
    for (let t = 0; t < 30; t += 0.37) {
      const [bug = NaN, needle = NaN] = angles(render(120, 5000, 1000, t, false));
      expect(Math.abs(needle - bug)).toBeLessThanOrEqual(2);
    }
  });

  it('freezes when still and animates otherwise', () => {
    expect(render(40, 900, 5000, 99)).toEqual(render(40, 900, 5000, 0));
    expect(render(40, 900, 5000, 0.7, false)).not.toEqual(render(40, 900, 5000, 0, false));
  });

  it.each([
    [1240, 840, ['1240', 'pc', '840', 't']],
    [9000, 38_240, ['5000', 'pc', '38.2', 'kt']],
    [-5, 999_960, ['0', 'pc', '1.0', 'Mt']],
    [NaN, 1e15, ['---', 'pc', '999+', 'Gt']],
  ])('formats %d pc and %d t', (distance, tonnes, expected) => {
    expect(texts(render(0, distance, tonnes))).toEqual(expected);
  });

  it('places the echo on the calibrated range scale', () => {
    expect(Math.abs(echoX(render(0, 0, 1e6)) - 26.84)).toBeLessThan(1.5);
    expect(Math.abs(echoX(render(0, 5000, 1e6)) - 67.76)).toBeLessThan(1.5);
  });

  it('fits and centres without distortion', () => {
    const log = render(0, 0, 0, 0, true, 520, 200);
    expect(named(log, 'translate')[0]?.args).toEqual([0, 12]);
    expect(named(log, 'scale')[0]?.args).toEqual([2, 2]);
  });

  it('handles invalid input and balances canvas state', () => {
    expect(render(0, 0, 0, 0, true, 0, 88)).toEqual([]);
    const log = render(NaN, NaN, NaN, NaN, false);
    expect(angles(log)).toEqual([]);
    expect(log.flatMap((c) => c.args).some((a) => Number.isNaN(a))).toBe(false);
    expect(named(log, 'save').length).toBe(named(log, 'restore').length);
  });
});
