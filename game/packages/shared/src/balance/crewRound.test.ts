/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/BALANCE_LOG.md Round 35 | docs/DESIGN_GUIDE.md §4.2 */
import { describe, expect, it } from 'vitest';
import { STARTER_ALLOWANCE_DAYS } from '../crewSupplies.js';
import { HULLS } from '../ships.js';
import { basisRound, departureRound, enduranceRound } from './crewRound.js';

describe('Round 35', () => {
  it('rules out the former crew ration as the basis of a world', () => {
    const [resident, crew] = basisRound(256);
    expect(resident!.shortest).toBeGreaterThan(100);
    expect(crew!.longest).toBeLessThan(15);
    expect(crew!.dailyT / resident!.dailyT).toBeCloseTo(10, 9);
  });
  it('gives every people the rated days of every hull', () => {
    for (const row of enduranceRound())
      expect(row.days).toBeCloseTo(HULLS[row.hull].survivalCrewDays, 8);
    // Only the smallest fighter is held by its crew and not by its tank.
    expect([...new Set(enduranceRound().filter((r) => r.limit !== 'fuel').map((r) => r.hull))]).toEqual(['combat_s']);
  });
  it('lets the first pilot of any people leave', () => {
    for (const row of departureRound()) expect(row.allowanceDays).toBeCloseTo(STARTER_ALLOWANCE_DAYS, 7);
    const by = Object.fromEntries(departureRound().map((r) => [r.people, r]));
    expect(by.forged!.formerStandby).toBe(true);
    // The former stores fed only humans. Preserved food feeds a Vess at half its worth now.
    expect(by.vess!.formerNext!.days).toBeCloseTo(1250, 6);
  });
});
