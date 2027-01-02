/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §§9, 14 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { WAREHOUSE_L1_CAPACITY, type HullSize } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { portBerths } from '../../berthPlan';
import { Round, type Stop } from './rounds';
import { aisleOf, articles, bayOf, BELLY, berthsOf, HULL_METRES, portRoom, shelfOf, STORE, storeRoom } from './sidePlan';

const levels = [1, 2, 3], sizes: HullSize[] = ['s', 'm', 'l'];
const places = (count: number) => Array.from({ length: count }, (_, i) => i);

describe('warehouse seen from the side', () => {
  it.each(levels)('gives every bay of level %i its own place inside the room', (level) => {
    const room = storeRoom(level), all = sizes.flatMap((s) => places(WAREHOUSE_L1_CAPACITY[s] * level).map((i) => bayOf(s, i)));
    for (const b of all) {
      expect(b.x - b.width / 2).toBeGreaterThan(0);
      expect(b.x + b.width / 2).toBeLessThan(room.length);
      expect(b.y + b.height).toBeLessThan(room.height);
    }
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      const apart = Math.abs(a.x - b.x) >= (a.width + b.width) / 2 - 1e-6 || Math.abs(a.y - b.y) >= Math.min(a.height, b.height) - 1e-6;
      expect(apart, `${a.x},${a.y} and ${b.x},${b.y}`).toBe(true);
    }));
  });
  it.each(levels)('gives every article of level %i a free shelf and keeps the aisle open', (level) => {
    const room = storeRoom(level), all = places(WAREHOUSE_L1_CAPACITY.items * level).map(shelfOf);
    expect(new Set(all.map((p) => [p.x, p.y, p.z].map((n) => n.toFixed(2)).join())).size).toBe(all.length);
    all.forEach((p, i) => {
      expect(p.z).toBeGreaterThan(-room.depth);
      expect(p.y + STORE.rack.tier).toBeLessThan(room.height);
      const aisle = aisleOf(Math.floor(i / WAREHOUSE_L1_CAPACITY.items));
      expect(Math.abs(p.x - aisle)).toBeGreaterThan(STORE.rack.aisle / 2);
    });
  });
  it('shows one place for each stored article, and opens the first of each kind only', () => {
    const list = articles([{ kind: 'item', family: 'fuel', itemKey: 'a', count: 3 }, { kind: 'item', family: 'fuel', itemKey: 'b', count: 1 }] as never);
    expect(list).toHaveLength(4);
    expect(list.filter((x) => x.first).map((x) => x.itemKey)).toEqual(['a', 'b']);
    expect(articles([])).toEqual([]);
  });
  it('gives a place to every kind before a second one to any, when places are short', () => {
    const items = [['a', 90], ['b', 2], ['c', 40], ['d', 1]].map(([itemKey, count]) => ({ kind: 'item', family: 'fuel', itemKey, count })) as never;
    const count = (n: number) => ['a', 'b', 'c', 'd'].map((k) => articles(items, n).filter((x) => x.itemKey === k).length);
    expect(count(4)).toEqual([1, 1, 1, 1]);
    expect(count(50)).toEqual([24, 2, 23, 1]);
    expect(count(50).reduce((a, b) => a + b)).toBe(50);
    expect(count(200)).toEqual([90, 2, 40, 1]);
  });
});

describe('spaceport seen from the side', () => {
  it.each(levels)('keeps the order and the size of the berths of level %i, side by side', (level) => {
    const all = berthsOf(level), room = portRoom(level);
    expect(all.map((b) => b.size)).toEqual(portBerths(level));
    all.forEach((b, i) => {
      if (i) expect(b.x - b.width / 2).toBeCloseTo(all[i - 1]!.x + all[i - 1]!.width / 2);
      expect(b.x + b.width / 2).toBeLessThan(room.length);
      // A hull turned as it stands keeps to its berth and clear of the lane.
      const l = HULL_METRES[b.size], wide = l * 0.56, turn = Math.abs(b.yaw + Math.PI / 2);
      expect(l * Math.sin(turn) + wide * Math.cos(turn)).toBeLessThan(b.width);
      expect(b.z - (l * Math.cos(turn) + wide * Math.sin(turn)) / 2).toBeGreaterThan(-room.depth);
    });
  });
  it.each(levels)('puts the roof of level %i just above its largest hull, and no higher', (level) => {
    const largest = HULL_METRES[portBerths(level).at(-1)!], belly = BELLY[portBerths(level).at(-1)!];
    expect(portRoom(level).height).toBeGreaterThan(belly + largest * 0.27);
    expect(portRoom(level).height).toBeLessThan(15);
  });
  it('never moves a berth when the port grows', () => {
    const last = berthsOf(3);
    for (const level of [1, 2]) berthsOf(level).forEach((b, i) => expect(b).toEqual(last[i]));
  });
});

describe('rounds of the crew', () => {
  const path: Stop[] = [{ x: 0, z: 0, rest: 2, deed: 'read', face: 1 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
  it('rests at its post, then walks without a jump, and comes back', () => {
    expect(new Round(path, 1).at(1)).toMatchObject({ x: 0, z: 0, deed: 'read' });
    for (let t = 0; t < 40; t += 0.1) {
      const way = new Round(path, 1), a = way.at(t), b = way.at(t + 0.1);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThanOrEqual(0.1 + 1e-6);
    }
    expect(new Round(path, 1).at(3).x).toBeCloseTo(new Round(path, 1).at(3 + 14).x);
  });
  it('tells how far the next place to stand still is', () => {
    const way = new Round(path, 1);
    expect(way.at(1).ends).toBe(0);
    // A corner on the way is not a stop.
    expect(way.at(3).ends).toBeGreaterThan(5);
    expect(way.at(12).ends).toBeCloseTo(2);
  });
});
