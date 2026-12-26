/** @verifies docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§7, 9, 14, 17, 21 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { describe, expect, it } from 'vitest';
import { fitsInDocks, spaceportDocks, type HullSize } from '@atg/shared';
import {
  assignBerths,
  berthGuests,
  portBerths,
  portLoads,
  standingPorts,
  type Guest,
  type Port,
} from './berthPlan';
import { berthSpots } from './three/berths';

const port = (id: string, level: number, open = true): Port => ({ id, level, open });
const guests = (sizes: string): Guest[] =>
  [...sizes].map((size, i) => ({ id: size + i, size: size as HullSize, visitor: false }));
const seats = (plan: ReturnType<typeof assignBerths>) =>
  Object.fromEntries(plan.berths.flatMap((b) => (b.guest ? [[b.guest.id, b.portId + b.index]] : [])));

describe('berths', () => {
  it.each([1, 2, 3])('has one place per real dock at level %i', (level) => {
    const docks = spaceportDocks(level);
    const berths = portBerths(level);
    for (const size of ['s', 'm', 'l'] as const)
      expect(berths.filter((b) => b === size)).toHaveLength(docks[size]);
    // An upgrade adds places after the existing ones.
    expect(berths.slice(0, portBerths(level - 1).length)).toEqual(portBerths(level - 1));
    const spots = berthSpots(level);
    expect(spots.map((s) => s.size)).toEqual(berths);
    for (const [i, a] of spots.entries()) {
      expect(Math.max(Math.abs(a.x), Math.abs(a.z)) + a.radius).toBeLessThan(0.5);
      for (const b of spots.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
    }
  });

  it('agrees with the landing rule for every mix of hulls', () => {
    for (const level of [1, 2, 3])
      for (let s = 0; s <= 7; s++)
        for (let m = 0; m <= 5; m++)
          for (let l = 0; l <= 3; l++) {
            const list = guests('s'.repeat(s) + 'm'.repeat(m) + 'l'.repeat(l));
            const plan = assignBerths([port('a', level)], list);
            expect(plan.overflow.length === 0).toBe(
              fitsInDocks(list.map((g) => g.size), spaceportDocks(level)),
            );
            expect(plan.berths.filter((b) => b.guest).length + plan.overflow.length).toBe(list.length);
          }
  });

  it('keeps a hull on its berth when others leave, and reports the hulls left over', () => {
    const ports = [port('a', 2)];
    const first = assignBerths(ports, guests('sss'));
    expect(seats(first)).toEqual({ s0: 'a0', s1: 'a1', s2: 'a2' });
    const [, , last] = guests('sss');
    expect(seats(assignBerths(ports, [last!], first))).toEqual({ s2: 'a2' });
    const full = assignBerths([port('a', 1)], guests('sss'));
    expect(full.overflow.map((g) => g.id)).toEqual(['s2']);
    expect(portLoads(full, [port('a', 1)])).toEqual([
      { portId: 'a', taken: 2, berths: 2, overflow: 1 },
    ]);
  });

  it('moves a hull only when it holds the one place a larger hull needs', () => {
    const ports = [port('a', 2)];
    const crowded = assignBerths(ports, guests('ssss'));
    const next = [...guests('ssss').slice(2), { id: 'big', size: 'm' as const, visitor: false }];
    const plan = assignBerths(ports, next, crowded);
    expect(plan.overflow).toEqual([]);
    expect(plan.berths.find((b) => b.guest?.id === 'big')?.size).toBe('m');
  });

  it('shows visitors by size and count, without identity', () => {
    const own = [{ id: 'mine', hullSize: 's' }];
    const docks = {
      total: spaceportDocks(3),
      occupied: { s: 2, m: 1, l: 0 },
      visitors: 2,
      reservedForSelf: 0,
      dwellHours: 24,
    };
    expect(berthGuests(own, docks).map((g) => [g.id, g.visitor])).toEqual([
      ['mine', false],
      ['visitor-s-0', true],
      ['visitor-m-0', true],
    ]);
    expect(berthGuests(own, null)).toHaveLength(1);
    // A fleet reading older than the port reading never invents a visitor.
    expect(berthGuests([], { ...docks, visitors: 0 })).toEqual([]);
  });

  it('keeps the hulls of a port under upgrade, and gives a new site no berth', () => {
    const b = { key: 'spaceport' as const, level: 1, status: 'constructing' as const };
    expect(
      standingPorts([
        { ...b, id: 'new', upgradeTo: null },
        { ...b, id: 'upgrade', upgradeTo: 2 },
        { ...b, id: 'open', status: 'active', level: 2 },
        { ...b, id: 'mine', key: 'mine', status: 'active' },
      ]),
    ).toEqual([port('open', 2), port('upgrade', 1, false)]);
  });
});
