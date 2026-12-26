/** @verifies docs/BACKLOG.md#O1-55 | docs/BROADCAST.md §7.4 | docs/DESIGN_SYSTEM_APP.md §14.21 */
/** @verifies docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// drawPresets.test.ts
import { describe, expect, it } from 'vitest';
import { drawPresets } from './drawPresets';

interface Op {
  readonly name: string;
  readonly args: readonly unknown[];
  readonly x: number;
  readonly y: number;
}
interface State {
  x: number;
  y: number;
  props: Record<string, unknown>;
}
const CALLER = { globalAlpha: 0.3, fillStyle: 'red', lineWidth: 9 };
const KEYS = [1, 2, 3] as const;

function record(active: number, held: number, hover: number) {
  const ops: Op[] = [];
  const stack: State[] = [];
  let state: State = { x: 0, y: 0, props: { ...CALLER } };
  const log = (name: string, args: readonly unknown[]): void => {
    ops.push({ name, args, x: state.x, y: state.y });
  };
  const ctx = new Proxy(
    {},
    {
      set(_target, key, value: unknown) {
        state.props[String(key)] = value;
        log(String(key), [value]);
        return true;
      },
      get:
        (_target, key) =>
        (...args: unknown[]) => {
          const name = String(key);
          log(name, args);
          if (name === 'save') stack.push({ ...state, props: { ...state.props } });
          if (name === 'restore') {
            const previous = stack.pop();
            if (!previous) throw new Error('Unbalanced restore');
            state = previous;
          }
          if (name === 'translate') {
            state.x += Number(args[0]);
            state.y += Number(args[1]);
          }
          return name.endsWith('Gradient')
            ? { addColorStop: (...stop: unknown[]) => log('stop', stop) }
            : undefined;
        },
    },
  ) as unknown as CanvasRenderingContext2D;
  drawPresets(ctx, active, held, hover);
  return { ops, state, depth: stack.length };
}

const keyOps = (ops: readonly Op[], key: number): string =>
  JSON.stringify(ops.filter((op) => Math.floor(op.x / 44) === key - 1));

describe('drawPresets', () => {
  it('preserves caller state and base transform in every state', () => {
    for (let code = 0; code < 64; code++) {
      const { ops, state, depth } = record(code % 4, Math.floor(code / 4) % 4, Math.floor(code / 16));
      expect(depth).toBe(0);
      expect(state).toEqual({ x: 0, y: 0, props: CALLER });
      expect(ops.some((op) => /^(setTransform|resetTransform|shadowBlur)$/.test(op.name))).toBe(false);
      const numbers = ops.flatMap((op) => op.args).filter((arg) => typeof arg === 'number');
      expect(numbers.every(Number.isFinite)).toBe(true);
    }
  });

  it.each(KEYS)('gives key %i eight distinct looks without affecting its neighbors', (key) => {
    const looks = new Set<string>();
    const idle = record(0, 0, 0).ops;
    for (let bits = 0; bits < 8; bits++) {
      const { ops } = record(bits & 1 ? key : 0, bits & 2 ? key : 0, bits & 4 ? key : 0);
      looks.add(keyOps(ops, key));
      for (const other of KEYS) {
        if (other !== key) expect(keyOps(ops, other)).toBe(keyOps(idle, other));
      }
    }
    expect(looks.size).toBe(8);
  });

  it.each(KEYS)('latches, bottoms out and lights key %i', (key) => {
    const travel = (active: number, held: number) =>
      record(active, held, 0)
        .ops.filter((op) => op.name === 'clip')
        .map((op) => op.y);
    expect(travel(0, 0)).toEqual([0, 0, 0]);
    expect(travel(key, 0)).toEqual(KEYS.map((k) => (k === key ? 2 : 0)));
    expect(travel(0, key)).toEqual(KEYS.map((k) => (k === key ? 3 : 0)));
    expect(travel(key, key)).toEqual(travel(0, key));
    const lit = record(key, 0, 0).ops.filter((op) => op.args[0] === '#fff2c4');
    expect(lit.map((op) => Math.floor(op.x / 44) + 1)).toEqual([key]);
  });

  it.each(KEYS)('keeps a 1 px gap around key %i', (key) => {
    const left = (key - 1) * 44;
    const arcs = record(key, key, key).ops.filter(
      (op) => op.name === 'arcTo' && Math.floor(op.x / 44) === key - 1,
    );
    const xs = arcs.flatMap((op) => [Number(op.args[0]) + op.x, Number(op.args[2]) + op.x]);
    const ys = arcs.flatMap((op) => [Number(op.args[1]) + op.y, Number(op.args[3]) + op.y]);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([left + 1, left + 43]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([1, 41]);
  });

  it.each([-1, 4, 1.5, NaN, Infinity])('treats invalid value %s as none', (value) => {
    expect(JSON.stringify(record(value, value, value).ops)).toBe(JSON.stringify(record(0, 0, 0).ops));
  });
});
