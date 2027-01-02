/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { describe, expect, it } from 'vitest';
import { testCard } from './testCard';

interface Entry {
  readonly op: string;
  readonly args: readonly unknown[];
  readonly fill: string;
}

function setup() {
  const log: Entry[] = [];
  const state = new Map<string, unknown>();
  const stack: Map<string, unknown>[] = [];
  const plain = (v: unknown): unknown => (typeof v === 'object' ? 'object' : v);
  const record = (op: string, args: readonly unknown[]): void => {
    log.push({ op, args: args.map(plain), fill: String(plain(state.get('fillStyle'))) });
  };
  const ctx = new Proxy(
    {},
    {
      get: (_target, key) => {
        const op = String(key);
        if (state.has(op)) return state.get(op);
        return (...args: unknown[]) => {
          record(op, args);
          if (op === 'save') stack.push(new Map(state));
          if (op === 'restore') {
            state.clear();
            for (const [k, v] of stack.pop() ?? []) state.set(k, v);
          }
          return op.startsWith('create')
            ? { addColorStop: (...stop: unknown[]) => record('addColorStop', stop) }
            : undefined;
        };
      },
      set: (_target, key, value: unknown) => {
        state.set(String(key), value);
        record(`set:${String(key)}`, [value]);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  const card = testCard(ctx);
  const frame = (t: number, still = false): Entry[] => {
    log.length = 0;
    card.tick(t, still);
    return [...log];
  };
  return { frame };
}

const nums = (e: Entry): number[] => e.args.filter((a): a is number => typeof a === 'number');
const rgb = (e: Entry): number[] => (e.fill.match(/\d+/g) ?? []).map(Number);
const cells = (log: Entry[], w: number, h: number): Entry[] =>
  log.filter((e) => e.op === 'fillRect' && e.args[2] === w && e.args[3] === h);

describe('testCard', () => {
  it('balances state, ends on a clean path and reuses its gradients', () => {
    const ops = setup()
      .frame(3)
      .map((e) => e.op);
    expect(ops[0]).toBe('save');
    expect(ops.slice(-2)).toEqual(['restore', 'beginPath']);
    expect(ops.filter((op) => op === 'save')).toHaveLength(1);
    expect(ops.filter((op) => op === 'restore')).toHaveLength(1);
    expect(ops.filter((op) => /^create|Text$|^drawImage$/.test(op))).toEqual([]);
  });

  it('paints the black host band last', () => {
    const paints = setup()
      .frame(20)
      .filter((e) => ['fill', 'stroke', 'fillRect'].includes(e.op));
    expect(paints.at(-1)).toEqual({ op: 'fillRect', args: [0, 109, 384, 39], fill: '#000' });
  });

  it('is deterministic, periodic and frozen when still', () => {
    const { frame } = setup();
    expect(frame(5)).toEqual(setup().frame(5));
    expect(frame(77)).toEqual(frame(5));
    expect(frame(41, true)).toEqual(frame(0));
    expect(frame(Number.NaN)).toEqual(frame(0));
  });

  it('moves only the bead and its ruler cursor, slowly', () => {
    const { frame } = setup();
    const before = frame(0),
      after = frame(1);
    expect(after).toHaveLength(before.length);
    const moved = after.flatMap((e, i) => {
      const old = before[i];
      return old && JSON.stringify(old) !== JSON.stringify(e) ? [{ old, e }] : [];
    });
    expect(moved.map(({ e }) => e.op)).toEqual(['arc', 'arc', 'arc', 'moveTo', 'lineTo', 'lineTo']);
    for (const { old, e } of moved) {
      const from = nums(old);
      nums(e).forEach((n, i) => expect(Math.abs(n - (from[i] ?? Number.NaN))).toBeLessThan(10));
    }
  });

  it('has equal gray steps and constant-luma chroma steps', () => {
    const log = setup().frame(0);
    const grays = cells(log, 28, 7)
      .filter((e) => e.args[0] === 16)
      .map((e) => rgb(e)[0]);
    expect(grays).toEqual([16, 40, 64, 88, 112, 136, 160, 184]);
    const chroma = cells(log, 14, 7);
    expect(chroma).toHaveLength(32);
    for (const e of chroma) {
      const [r = 0, g = 0, b = 0] = rgb(e);
      expect(Math.abs(0.299 * r + 0.587 * g + 0.114 * b - 92)).toBeLessThan(0.6);
    }
  });

  it('emits finite geometry inside the logical canvas', () => {
    const log = setup().frame(11);
    expect(log.flatMap(nums).every(Number.isFinite)).toBe(true);
    for (const e of log.filter(({ op }) => op === 'moveTo' || op === 'lineTo')) {
      const [x = -1, y = -1] = nums(e);
      expect(x >= 0 && x <= 384 && y >= 0 && y <= 256).toBe(true);
    }
  });
});
