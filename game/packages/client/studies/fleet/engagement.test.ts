/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/BACKLOG.md#O4-2 | docs/COMBAT.md §§2–3,8–9,11 | docs/OVERHAUL.md §O4.2 | docs/DESIGN_SYSTEM_APP.md §14.57 */
import { describe, it, expect } from 'vitest';
import {
  duelComparison,
  initial,
  resolve,
  sequence,
  remainingLock,
  type Unit,
  type Orders,
} from './engagement';
import { MIN_CREW, combatStats, escapeRound } from '@atg/shared';

function exercise(units: Unit[], orders: Orders = {}) {
  const book = [];
  for (let i = 1; i <= 16; i++) {
    const salvo = resolve(units, i, orders);
    book.push(salvo);
    units = salvo.after;
    if (salvo.result) break;
  }
  return book;
}

describe('two fleets, one damage boundary', () => {
  it('the same reciprocal final shot lands regardless of the displayed order', () => {
    const units = initial('duel');
    const volley = resolve(units, 1);
    expect(volley.result).toBe('draw');
    expect(volley.lost).toEqual(['A1', 'B1']);
    expect(sequence(volley)).toHaveLength(2);
    expect(sequence(resolve([...units].reverse(), 1))).toEqual(sequence(volley));
    expect(
      duelComparison(-1)
        .filter((u) => u.hp > 0)
        .map((u) => u.id),
    ).toEqual(['A1']);
    expect(
      duelComparison(1)
        .filter((u) => u.hp > 0)
        .map((u) => u.id),
    ).toEqual(['B1']);
  });
  it('standing focus can rescue the convoy with both captains away', () => {
    const convoy = initial('convoy');
    const baseline = exercise(convoy);
    const focused = exercise(
      convoy.map((u) => (u.wing === -1 && u.stats.canFire ? { ...u, plan: 'strongest' } : u)),
    );
    expect(baseline.at(-1)?.result).toBe('lost');
    expect(focused.at(-1)?.result).toBe('clear');
    expect(focused.at(-1)?.after.find((u) => u.id === 'A3')?.hp).toBe(14);
    expect(baseline.at(-1)?.after.find((u) => u.id === 'A3')?.hp).toBe(0);
    expect(focused[0]!.shots.some((s) => s.from === 'B1' && s.to === 'A3')).toBe(true);
    expect(focused[2]!.lost).toContain('B1');
    expect(focused[3]!.shots.some((s) => s.from === 'B1')).toBe(false);
    expect(focused.at(-1)?.escaped).toContain('A3');
  });
  it('a present captain can achieve the same result with the same shots', () => {
    const vessels = initial('convoy');
    const manual = exercise(vessels, { A1: 'B1', A2: 'B1' });
    const preset = exercise(
      vessels.map((u) => (u.wing === -1 && u.stats.canFire ? { ...u, plan: 'strongest' } : u)),
    );
    expect(manual.map((s) => s.shots)).toEqual(preset.map((s) => s.shots));
    for (const volley of manual) {
      expect(new Set(volley.shots.map((s) => s.from)).size).toBe(volley.shots.length);
      expect(volley.shots.find((s) => s.from === 'A3')).toBeUndefined();
      expect(sequence(volley)).toHaveLength(volley.shots.length);
    }
  });
  it('allows one focus override, then returns to standing orders on the next open volley', () => {
    const before = initial('convoy');
    const snapshot = structuredClone(before);
    const salvo = resolve(before, 1, { A1: 'B3' });
    expect(salvo.shots.find((s) => s.from === 'A1')?.to).toBe('B3');
    expect(salvo.shots.find((s) => s.from === 'A2')).toBeUndefined();
    const two = resolve(salvo.after, 2);
    expect(two.shots.find((s) => s.from === 'A2')?.to).toBe('B3');
    expect(resolve(two.after, 3).shots.find((s) => s.from === 'A1')?.to).toBe('B2');
    expect(before).toEqual(snapshot);
    expect(resolve(before, 1, { A1: 'hold' }).shots.every((s) => s.from !== 'A1')).toBe(true);
  });
  it('lets the pilot turn a first ambush aside using one shield order, preserving the freighter', () => {
    const units = initial('convoy');
    const first = resolve(units, 1, {}, { A1: 'escort' });
    expect(first.shots.find((s) => s.from === 'B1')?.to).toBe('A1');
    expect(first.after.find((u) => u.id === 'A3')?.hp).toBe(80);
    expect(
      resolve(initial('wing'), 1, {}, { A1: 'spread' }).shots.filter((s) => s.from === 'A1'),
    ).toHaveLength(5);
  });
  it('removes expired contacts and excludes under-crewed batteries', () => {
    const ready = initial('convoy');
    const empty = ready.map((u) =>
      u.id !== 'A1'
        ? u
        : {
            ...u,
            crew: 0,
            stats: combatStats({
              category: u.role,
              size: u.size,
              crew: MIN_CREW[u.size] - 1,
              fuel: 8,
              anchored: false,
              externalObs: true,
              upgrades: u.upgrades,
            }),
          },
    );
    expect(resolve(empty, 1).shots.some((s) => s.from === 'A1')).toBe(false);
    expect(
      resolve(
        ready.map((u) => (u.id === 'B1' ? { ...u, escaped: true } : u)),
        1,
        { A1: 'B1' },
      ).shots.every((s) => s.from !== 'B1' && s.to !== 'B1'),
    ).toBe(true);
  });
  it('reads the real engine lock for surviving opponents and ignores damage after escape', () => {
    const roster = initial('convoy');
    const cargo = roster.find((u) => u.id === 'A3')!;
    expect(remainingLock(cargo, roster, 0)).toEqual(escapeRound(false, 30, 24));
    const leave = resolve(roster, 4);
    expect(leave.escaped).toEqual(['A3']);
    expect(leave.shots.some((s) => s.to === 'A3')).toBe(true);
    expect(resolve(leave.after, 5).shots.some((s) => s.to === 'A3')).toBe(false);
  });
});
