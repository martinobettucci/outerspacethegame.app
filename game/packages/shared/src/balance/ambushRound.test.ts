/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/BALANCE_LOG.md Round 85 */
import { describe, expect, it } from 'vitest';
import { COMBAT } from '../combat.js';
import { ambush, ambushFuel, ambushProfit, ambushRound, breakEven, marketCost, type Ambush } from './ambushRound.js';

const pct = (x: number) => Math.round(x * 10_000) / 100;
const fight = (setup: Partial<Ambush>) => ambush({ hauler: 's', raiders: 1, ...setup });

describe('Round 85, an attack at a meeting', () => {
  it('destroys a small hauler and lets the bigger ones escape a medium hull', () => {
    expect(fight({})).toMatchObject({ rounds: 3, saved: false, victimLoss: 53 });
    expect(fight({ hauler: 'm' })).toMatchObject({ rounds: 5, saved: true, haulerHp: 10 });
    expect(fight({ hauler: 'l' })).toMatchObject({ rounds: COMBAT.escapeCap, saved: true, haulerHp: 160 });
    // One shot a side: a second or a third ambusher does not fire more.
    expect(fight({ hauler: 'm', raiders: 3 })).toMatchObject({ saved: true, haulerHp: 10 });
  });

  it('destroys every lone hauler with a large hull', () => {
    for (const hauler of ['s', 'm', 'l'] as const) expect(fight({ hauler, gun: 'l' }).saved).toBe(false);
  });

  it('needs an escort told to cover, not only an escort', () => {
    expect(fight({ escorts: 1, order: 'leave' }).saved).toBe(false);
    expect(fight({ escorts: 1, order: 'stand' })).toMatchObject({ saved: false, raidersLost: 1 });
    for (const raiders of [1, 2, 3])
      expect(fight({ escorts: 1, order: 'cover', raiders })).toMatchObject({ saved: true, haulerHp: 80, escortsLost: 1, raidersLost: 1 });
    expect(fight({ escorts: 2, order: 'cover' })).toMatchObject({ saved: true, escortsLost: 0, raidersLost: 1 });
  });

  it('pays no ambusher at 40 pc, even with all the debris at once', () => {
    const round = ambushRound();
    expect(round).toHaveLength(90);
    expect(Math.max(...round.map(r => r.profit))).toBeCloseTo(-16.1, 1);
    expect(ambushProfit({ hauler: 's', raiders: 1 }, 40)).toMatchObject({ fuel: 32, raiderLoss: 0 });
    expect(ambushProfit({ hauler: 's', raiders: 1 }, 40).profit).toBeCloseTo(-27.6, 1);
    // Fuel alone sets how close the best target must be.
    expect(fight({}).recovered / ambushFuel(1, 1)).toBeCloseTo(5.5, 1);
  });

  it('compares the fees of a market with the loss of a hauler', () => {
    const small = fight({}).victimLoss, medium = fight({ hauler: 'm', gun: 'l' }).victimLoss,
      large = fight({ hauler: 'l', gun: 'l' }).victimLoss;
    expect([small, medium, large]).toEqual([53, 156, 474]);
    expect([[3, small], [6, medium], [24, large]].map(([t, loss]) => [
      pct(breakEven(marketCost(t!, 1000).book, loss!)), pct(breakEven(marketCost(t!, 1000).pool, loss!)),
      pct(breakEven(marketCost(t!, 100).pool, loss!))])).toEqual([[0.01, 0.05, 0.19], [0.01, 0.04, 0.23], [0.01, 0.14, 1]]);
    expect(breakEven(1, 0)).toBe(1);
  });
});
