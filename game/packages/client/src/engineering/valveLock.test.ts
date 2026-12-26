/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { describe, expect, it } from 'vitest';
import { valveLock } from './valveLock';

type Op = readonly [name: string, ...args: unknown[]];

const setup = () => {
  let ops: Op[] = [];
  const gradient = (geo: unknown[]) => {
    const stops: [number, string][] = [];
    return {
      geo,
      stops,
      addColorStop(o: number, c: string): void {
        if (!(o >= 0 && o <= 1)) throw new RangeError(`bad stop ${o}`);
        stops.push([o, c]);
      },
    };
  };
  const ctx = new Proxy(
    {},
    {
      get:
        (_target, key) =>
        (...args: unknown[]) => {
          ops.push([String(key), ...args]);
          return String(key).startsWith('create') ? gradient(args) : undefined;
        },
      set: (_target, key, value) => {
        ops.push([`=${String(key)}`, JSON.stringify(value)]);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  const lock = valveLock(ctx);
  const frame = (t: number, pressed = false, armed = false, still = false): Op[] => {
    ops = [];
    lock.tick(t, pressed, armed, still);
    return ops;
  };
  return { frame };
};

const arg = (ops: Op[], name: string): number => Number(ops.find(([n]) => n === name)?.[1]);
const degrees = (ops: Op[]): number => (arg(ops, 'rotate') * 180) / Math.PI;

describe('valveLock', () => {
  it('snaps to the initial state on the first tick', () => {
    expect(degrees(setup().frame(5))).toBeCloseTo(0);
    expect(degrees(setup().frame(5, false, true))).toBeCloseTo(62);
  });

  it('turns clockwise through 62 degrees in 0.16 s', () => {
    const { frame } = setup();
    frame(1);
    const angles = [1, 1.04, 1.08, 1.12, 1.161].map((t) => degrees(frame(t, false, true)));
    expect(angles[0]).toBeCloseTo(0);
    expect(angles[2]).toBeCloseTo(31);
    expect(angles[4]).toBeCloseTo(62);
    expect([...angles].sort((a, b) => a - b)).toEqual(angles);
  });

  it('reverses mid-turn without a jump', () => {
    const { frame } = setup();
    frame(0);
    frame(0, false, true);
    const before = degrees(frame(0.06, false, true));
    expect(degrees(frame(0.06, false, false))).toBeCloseTo(before);
    expect(degrees(frame(0.23, false, false))).toBeCloseTo(0);
  });

  it('draws identical frames once settled', () => {
    const { frame } = setup();
    frame(0);
    frame(0, true, true);
    const settled = frame(1, true, true);
    expect(frame(2, true, true)).toEqual(settled);
    expect(frame(900, true, true)).toEqual(settled);
  });

  it('snaps when still and does not replay afterwards', () => {
    const { frame } = setup();
    frame(0);
    expect(degrees(frame(0.01, false, true, true))).toBeCloseTo(62);
    expect(degrees(frame(0.02, false, true))).toBeCloseTo(62);
  });

  it('dips while pressed and recovers', () => {
    const { frame } = setup();
    expect(arg(frame(0), 'scale')).toBe(1);
    frame(1, true);
    expect(arg(frame(1.1, true), 'scale')).toBeCloseTo(0.93);
    frame(2);
    expect(arg(frame(2.1), 'scale')).toBe(1);
  });

  it('changes the lamp from dark red to amber', () => {
    const { frame } = setup();
    const red = JSON.stringify(frame(0));
    const amber = JSON.stringify(frame(1, false, true, true));
    expect(red).toContain('rgba(92,8,10,1)');
    expect(red).not.toContain('rgba(255,150,16,1)');
    expect(amber).toContain('rgba(255,150,16,1)');
    expect(amber).not.toContain('rgba(92,8,10,1)');
  });

  it('survives invalid time and a clock reset', () => {
    const { frame } = setup();
    frame(100);
    frame(100, false, true);
    expect(degrees(frame(Number.NaN, false, true))).toBeCloseTo(0);
    expect(degrees(frame(0, false, true))).toBeCloseTo(0);
    expect(degrees(frame(0.2, false, true))).toBeCloseTo(62);
  });

  it('is deterministic, balanced, finite and wordless', () => {
    const a = setup().frame(3, true, true),
      b = setup().frame(3, true, true);
    expect(a).toEqual(b);
    const count = (name: string): number => a.filter(([n]) => n === name).length;
    expect(count('save')).toBe(count('restore'));
    expect(count('fillText') + count('strokeText')).toBe(0);
    for (const [, ...args] of a)
      for (const v of args) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
  });
});
