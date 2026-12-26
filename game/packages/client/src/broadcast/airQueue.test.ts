/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7.3 | docs/SCHEMA.md §074–075 | docs/DAT.md §14.5–14.6 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21–14.22 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
// air-queue.test.ts
import { describe, expect, it } from 'vitest';
import { AirQueue, type Command, type Item, type View } from './airQueue';

const mk = (id: string, duration = 10, edition = '1'): Item => ({ id, edition, duration });
const items = (...ids: string[]): Item[] => ids.map((id) => mk(id));
const boot = (...ids: string[]): AirQueue => {
  const q = new AirQueue();
  q.replace(items(...ids), 0);
  return q;
};
/** Ids on air at 10-second boundaries, starting at `from`. */
const airs = (q: AirQueue, from: number, n: number): (string | null)[] =>
  Array.from({ length: n }, (_, i) => q.tick(from + i * 10).id);
/** Every id reachable from the controller's internal state. */
const heldIds = (q: AirQueue): string[] =>
  [...JSON.stringify(q).matchAll(/"id":"([^"]+)"/g)].map((m) => m[1] ?? '').sort();

describe('rotation', () => {
  it('starts at the head and loops in list order', () => {
    const q = new AirQueue();
    expect(q.replace(items('A', 'B', 'C'), 0)).toEqual({
      id: 'A',
      index: 0,
      count: 3,
      elapsed: 0,
      paused: false,
      serial: 1,
    });
    expect(q.tick(9.999).id).toBe('A');
    expect(airs(q, 10, 4)).toEqual(['B', 'C', 'A', 'B']);
    expect(q.tick(40).serial).toBe(5);
  });

  it('restarts a lone item with a new serial', () => {
    const q = boot('A');
    expect(q.tick(10)).toMatchObject({ id: 'A', elapsed: 0, serial: 2 });
  });

  it('takes one step after a long sleep and starts at zero', () => {
    const q = boot('A', 'B', 'C');
    expect(q.tick(1e9)).toMatchObject({ id: 'B', elapsed: 0, serial: 2 });
    expect(q.tick(1e9 + 1)).toMatchObject({ id: 'B', elapsed: 1, serial: 2 });
  });
});

describe('snapshots', () => {
  it('does not restart on polling', () => {
    const q = boot('A', 'B');
    for (let t = 1; t < 10; t += 1) {
      expect(q.replace(items('A', 'B'), t)).toMatchObject({ id: 'A', elapsed: t, serial: 1 });
    }
  });

  it('airs arrivals after the current item, alternating with unseen items', () => {
    const q = boot('A', 'B', 'C');
    expect(q.replace(items('N1', 'N2', 'A', 'B', 'C'), 3)).toEqual({
      id: 'A',
      index: 2,
      count: 5,
      elapsed: 3,
      paused: false,
      serial: 1,
    });
    expect(airs(q, 10, 9)).toEqual(['N1', 'B', 'N2', 'C', 'A', 'N1', 'B', 'N2', 'C']);
  });

  it('does not starve unseen items under a flood of arrivals', () => {
    const q = boot('A', 'B', 'C');
    const ids = ['A', 'B', 'C'];
    const aired: (string | null)[] = [];
    for (let k = 1; k <= 6; k += 1) {
      ids.unshift(`N${k}`);
      aired.push(q.replace(items(...ids), k * 10).id);
    }
    expect(aired).toEqual(['N1', 'B', 'N2', 'C', 'N3', 'N4']);
  });

  it('does not let an arrival interrupt a paused item', () => {
    const q = boot('A', 'B');
    q.command('pause', 4);
    expect(q.replace(items('N', 'A', 'B'), 99)).toMatchObject({ id: 'A', elapsed: 4, serial: 1 });
    q.command('resume', 100);
    expect(q.tick(106).id).toBe('N');
  });

  it('releases a removed visible item immediately, even while paused', () => {
    const q = boot('A', 'B', 'C');
    q.command('pause', 4);
    expect(q.replace(items('B', 'C'), 5)).toEqual({
      id: 'B',
      index: 0,
      count: 2,
      elapsed: 0,
      paused: true,
      serial: 2,
    });
    expect(heldIds(q)).toEqual(['B', 'C']);
  });

  it('discards removed pending arrivals', () => {
    const q = boot('A', 'B');
    q.replace(items('N', 'A', 'B'), 1);
    q.replace(items('A', 'B'), 2);
    expect(heldIds(q)).toEqual(['A', 'B']);
    expect(airs(q, 10, 3)).toEqual(['B', 'A', 'B']);
  });

  it('keeps playing when an earlier ring item is removed', () => {
    const q = boot('A', 'B', 'C');
    q.tick(10);
    expect(q.replace(items('B', 'C'), 12)).toMatchObject({ id: 'B', elapsed: 2, serial: 2 });
    expect(airs(q, 20, 2)).toEqual(['C', 'B']);
  });

  it('never starts an item revoked by the same snapshot', () => {
    const q = boot('A', 'B', 'C');
    expect(q.replace(items('A', 'C'), 50)).toMatchObject({ id: 'C', elapsed: 0, serial: 2 });
  });

  it('handles emptying and refilling', () => {
    const q = boot('A');
    expect(q.replace([], 3)).toEqual({
      id: null,
      index: -1,
      count: 0,
      elapsed: 0,
      paused: false,
      serial: 1,
    });
    for (const cmd of ['next', 'previous', 'replay'] as const) {
      expect(q.command(cmd, 4)).toMatchObject({ id: null, serial: 1 });
    }
    expect(q.replace(items('Z'), 5)).toMatchObject({ id: 'Z', elapsed: 0, serial: 2 });
  });

  it('restarts only when the visible edition changes', () => {
    const q = boot('A', 'B');
    expect(q.replace([mk('A'), mk('B', 10, '2')], 5)).toMatchObject({ elapsed: 5, serial: 1 });
    const second = [mk('A', 10, '2'), mk('B', 10, '2')];
    expect(q.replace(second, 6)).toMatchObject({ id: 'A', elapsed: 0, serial: 2 });
    expect(q.replace(second, 8)).toMatchObject({ id: 'A', elapsed: 2, serial: 2 });
    q.command('pause', 9);
    expect(q.replace([mk('A', 10, '3'), mk('B')], 12)).toMatchObject({
      id: 'A',
      elapsed: 0,
      paused: true,
      serial: 3,
    });
  });

  it('ignores duplicates, caps at 50 and sanitizes durations', () => {
    const q = new AirQueue();
    expect(q.replace([mk('A'), mk('A', 20, '2'), mk('B')], 0).count).toBe(2);
    expect(q.replace([mk('A'), mk('A', 20, '2'), mk('B')], 1)).toMatchObject({
      elapsed: 1,
      serial: 1,
    });
    q.clear();
    expect(
      q.replace(
        Array.from({ length: 60 }, (_, i) => mk(`i${i}`)),
        0,
      ).count,
    ).toBe(50);
    q.clear();
    expect(q.replace([mk('S', 0), mk('L', 500), mk('X', NaN)], 0).count).toBe(2);
    expect(q.tick(0.9).id).toBe('S');
    expect(q.tick(1).id).toBe('L');
    expect(q.tick(90.9).id).toBe('L');
    expect(q.tick(91).id).toBe('S');
  });

  it('copies its input', () => {
    const source = mk('A');
    const q = new AirQueue();
    q.replace([source, mk('B')], 0);
    source.id = 'mutated';
    source.duration = 1;
    expect(q.tick(5)).toMatchObject({ id: 'A', elapsed: 5 });
  });
});

describe('commands and time', () => {
  it('lets a viewer page backward through arrivals in pause, then forward in printed order', () => {
    const q = boot('A');
    q.command('pause', 1);
    expect(q.replace(items('B', 'A'), 3)).toMatchObject({ id: 'A', index: 1, count: 2, paused: true });
    expect(q.command('previous', 4)).toMatchObject({ id: 'B', index: 0, paused: true, elapsed: 0 });
    q.replace(items('D', 'C', 'B', 'A'), 7);
    for (const [id, index] of [
      ['C', 1],
      ['D', 0],
      ['A', 3],
      ['B', 2],
    ] as const) {
      expect(q.command('previous', 8)).toMatchObject({ id, index, paused: true, count: 4 });
    }
    for (const id of ['A', 'D', 'C', 'B']) expect(q.command('next', 9).id).toBe(id);
    expect(q.replace(items('F', 'E', 'B', 'D'), 10)).toMatchObject({ id: 'B', index: 2 });
    for (const id of ['D', 'F', 'E', 'B']) expect(q.command('next', 11).id).toBe(id);
    expect(heldIds(q)).toEqual(['B', 'D', 'E', 'F']);
  });
  it('freezes and continues without a new serial', () => {
    const q = boot('A', 'B');
    q.command('pause', 4);
    q.command('pause', 7);
    expect(q.tick(1000)).toMatchObject({ elapsed: 4, paused: true, serial: 1 });
    expect(q.command('resume', 1000)).toMatchObject({ elapsed: 4, paused: false, serial: 1 });
    expect(q.tick(1005.5)).toMatchObject({ id: 'A', elapsed: 9.5, serial: 1 });
    expect(q.tick(1006)).toMatchObject({ id: 'B', elapsed: 0, serial: 2 });
  });

  it('pauses the visible item even when it is overdue', () => {
    const q = boot('A', 'B');
    expect(q.command('pause', 500)).toMatchObject({ id: 'A', elapsed: 10, serial: 1 });
    expect(q.command('resume', 600)).toMatchObject({ id: 'B', elapsed: 0, serial: 2 });
  });

  it('navigates, wraps and replays, preserving pause', () => {
    const q = boot('A', 'B', 'C');
    expect(q.command('next', 2)).toMatchObject({ id: 'B', serial: 2 });
    expect(q.command('previous', 3)).toMatchObject({ id: 'A', serial: 3 });
    expect(q.command('previous', 4)).toMatchObject({ id: 'C', serial: 4 });
    q.command('pause', 5);
    expect(q.command('replay', 6)).toMatchObject({ id: 'C', elapsed: 0, paused: true, serial: 5 });
    expect(q.tick(90).elapsed).toBe(0);
    q.command('resume', 90);
    expect(q.tick(93)).toMatchObject({ id: 'C', elapsed: 3, serial: 5 });
  });

  it('moves one step when next is pressed on an overdue item', () => {
    expect(boot('A', 'B', 'C').command('next', 1e4)).toMatchObject({ id: 'B', serial: 2 });
  });

  it('ignores backwards time and rejects non-finite time without mutation', () => {
    const q = boot('A', 'B');
    q.tick(5);
    expect(q.tick(3).elapsed).toBe(5);
    expect(() => q.replace([], NaN)).toThrow(RangeError);
    expect(() => q.tick(Infinity)).toThrow(RangeError);
    expect(q.tick(6)).toMatchObject({ id: 'A', count: 2, elapsed: 6, serial: 1 });
  });

  it('clears content and pause but keeps the serial monotonic', () => {
    const q = boot('A', 'B');
    q.command('pause', 100);
    q.clear();
    expect(heldIds(q)).toEqual([]);
    expect(q.replace(items('Z'), 0)).toMatchObject({ id: 'Z', paused: false, serial: 2 });
    expect(q.tick(4).elapsed).toBe(4);
  });
});

it('holds its invariants over seeded random operations', () => {
  let seed = 7;
  const rnd = (n: number): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
  const commands: readonly Command[] = ['pause', 'resume', 'next', 'previous', 'replay'];
  const q = new AirQueue();
  let list: Item[] = [];
  let t = 0;
  let prev: View = q.tick(t);
  for (let step = 0; step < 5000; step += 1) {
    t += rnd(8);
    const op = rnd(4);
    let view: View;
    if (op === 0) {
      list = Array.from({ length: 12 }, (_, i) => mk(`x${i}`, 1 + i, String(rnd(3)))).filter(
        () => rnd(3) > 0,
      );
      if (rnd(10) === 0) list = [];
      view = q.replace(list, t);
    } else if (op === 1) {
      view = q.command(commands[rnd(commands.length)] ?? 'next', t);
    } else {
      view = q.tick(t);
    }
    expect(heldIds(q)).toEqual(list.map((i) => i.id).sort());
    expect(view.count).toBe(list.length);
    expect(view.id).toBe(list[view.index]?.id ?? null);
    expect(view.id === null).toBe(list.length === 0);
    expect(view.elapsed).toBeGreaterThanOrEqual(0);
    expect(view.elapsed).toBeLessThanOrEqual(list[view.index]?.duration ?? 0);
    expect([0, 1]).toContain(view.serial - prev.serial);
    if (view.id !== null && view.serial === prev.serial) {
      expect(view.id).toBe(prev.id);
      expect(view.elapsed).toBeGreaterThanOrEqual(prev.elapsed);
    }
    prev = view;
  }
});
