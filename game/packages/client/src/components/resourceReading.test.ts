/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/DAT.md §14.111 */
import { describe, expect, it } from 'vitest';
import type { FlowSource, ResourceLedgerEntry } from '@atg/shared';
import { apportion, orderResources, printBalance, printGrains, printLine, readResource } from './resourceReading';

const human: FlowSource = { kind: 'people', people: 'human' }, vess: FlowSource = { kind: 'people', people: 'vess' };
const site = (id: string): FlowSource => ({ kind: 'building', id });
const entry = (made: [FlowSource, number][], used: [FlowSource, number][], daily: ResourceLedgerEntry['daily'] = []): ResourceLedgerEntry => ({
  made: made.map(([source, tPerDay]) => ({ source, tPerDay })), used: used.map(([source, tPerDay]) => ({ source, tPerDay })), daily });
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

describe('the printed figures of a resource', () => {
  it('add up by hand, whatever the parts', () => {
    let seed = 11;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < 3000; round++) {
      const size = 10 ** (random() * 6 - 4);
      const parts = (n: number): [FlowSource, number][] => Array.from({ length: n }, (_, i) => [site(String(i)), random() < 0.1 ? 0 : random() * size]);
      const made = parts(Math.floor(random() * 6)), used = parts(Math.floor(random() * 6));
      const net = made.reduce((s, [, t]) => s + t, 0) - used.reduce((s, [, t]) => s + t, 0);
      const r = readResource(entry(made, used), { amount: 1, ratePerDay: Math.round(net * 100) / 100 });
      expect(r.made.concat(r.used).some((l) => l.source.kind === 'other')).toBe(false);
      expect(r.made.reduce((s, l) => s + l.grains, 0) - r.used.reduce((s, l) => s + l.grains, 0)).toBe(r.balance);
      // Two totals rounded apart can only be one step from the exact balance.
      expect(Math.abs(r.balance * r.scale.grain - net)).toBeLessThanOrEqual(r.scale.grain * 1.001);
    }
  });

  it('shares the rounding instead of losing it', () => {
    expect(apportion([1 / 3, 1 / 3, 1 / 3], 0.01).reduce((a, b) => a + b)).toBe(100);
    expect(apportion([], 0.01)).toEqual([]);
  });

  it('uses one unit for the whole resource, in both languages', () => {
    const small = readResource(entry([], [[human, 0.194], [vess, 0.034]]), { amount: 38, ratePerDay: -0.23 });
    expect(plain(printBalance('en', small))).toBe('-228 kg');
    expect(small.used.map((l) => plain(printLine('en', l, small.scale)))).toEqual(['194 kg', '34 kg']);
    const large = readResource(entry([[site('mine'), 1250.5]], [[human, 0.02]]), { amount: 3, ratePerDay: 1250.48 });
    expect(plain(printBalance('fr', large))).toBe('+1 250,5 T');
    expect(plain(printLine('fr', large.used[0]!, large.scale))).toBe('< 0,1 T');
  });

  it('writes a balance of zero without a sign, and a stopped source at zero', () => {
    const r = readResource(entry([[site('mine'), 0]], []), { amount: 3, ratePerDay: 0 });
    expect(r.moves).toBe(true);
    expect(plain(printBalance('en', r))).toBe('0 kg');
    expect(plain(printLine('en', r.made[0]!, r.scale))).toBe('0 kg');
    expect(plain(printGrains('en', r.madeGrains, r.scale))).toBe('0 kg');
  });

  it('names a part that nothing explains, on its side', () => {
    const r = readResource(entry([], [[human, 1]]), { amount: 3, ratePerDay: -1.5 });
    expect(r.used.map((l) => l.source.kind)).toEqual(['people', 'other']);
    expect(plain(printBalance('en', r))).toBe('-1.50 T');
    expect(readResource(undefined, { amount: 0, ratePerDay: 0.4 }).made[0]!.source.kind).toBe('other');
  });

  it('counts what recycling gives back as a movement, outside the balance', () => {
    const r = readResource({ ...entry([], []), returned: 0.06 }, { amount: 0, ratePerDay: 0 });
    expect([r.returned, r.moves, r.balance]).toEqual([0.06, true, 0]);
    expect(readResource(entry([], []), undefined).returned).toBeUndefined();
  });

  it('puts what moves first, the heaviest loss ahead, and keeps the rest', () => {
    const { moving, still } = orderResources({ water: entry([], [[human, 0.2]]), ore: entry([[site('m'), 10]], []),
      food_1: entry([], [[human, 3]]), fuel_cells: entry([], [], [{ by: 'garrison', tonnes: 0.4, units: 2 }]) },
    { water: { amount: 5, ratePerDay: -0.2 }, ore: { amount: 0, ratePerDay: 10 }, food_1: { amount: 9, ratePerDay: -3 },
      gold: { amount: 4, ratePerDay: 0 } });
    expect(moving.map((r) => r.resource)).toEqual(['food_1', 'water', 'fuel_cells', 'ore']);
    expect(still[0]!.resource).toBe('gold');
    expect(new Set([...moving, ...still].map((r) => r.resource)).size).toBe(moving.length + still.length);
  });
});
