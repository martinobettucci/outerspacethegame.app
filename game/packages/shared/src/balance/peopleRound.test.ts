/** @verifies docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/BALANCE_LOG.md Round 39 | docs/DESIGN_GUIDE.md §3.2/§4.2 */
import { describe, expect, it } from 'vitest';
import { count, starterWorld } from './starterWorld.js';
import { secondColonyRound, starterTableRound, upkeepRound } from './peopleRound.js';
import { opening } from './starterRound.js';
import { residentTotals } from '../residents.js';

describe('Round 39', () => {
  it('moves the second colony by less than three days', () => {
    const [humans, mixed, unsettled] = secondColonyRound(64);
    expect(humans!.owned.n).toBeGreaterThan(30);
    for (const row of [mixed!, unsettled!]) {
      expect(row.owned.n).toBe(humans!.owned.n);
      expect(row.blocked).toEqual(humans!.blocked);
      expect(Math.abs(row.delay.median!)).toBeLessThan(3);
      expect(row.standby).toBe(0);
      expect(row.births10).toBeLessThan(humans!.births10);
    }
  });

  it('opens with the same ages, and with three months of meals and of cells', () => {
    for (let i = 0; i < 32; i++) {
      const world = starterWorld(i, true);
      expect(residentTotals(world.folk!)).toEqual(starterWorld(i).pyramid);
      expect(count(world.pyramid)).toBe(350);
    }
    const table = starterTableRound(128);
    expect(table.cellsDays.p10!).toBeGreaterThan(100);
    // Staple rations are worth 75 %: the same tonnes give fewer days than before (Round 56).
    expect(table.mealsDays.p10!).toBeGreaterThan(85);
    expect(table.mealsDays.p10!).toBeLessThan(table.cellsDays.p10!);
  });

  it('makes the upkeep of the Forged cheaper than their neglect', () => {
    const { maintained, neglected } = upkeepRound();
    expect(maintained.silicon + maintained.steel).toBeLessThan(neglected.silicon + neglected.steel);
  });

  it('keeps every stock of a mixed career funded, at both speeds', () => {
    const run = opening(6, { mixed: true, traceShifts: true });
    expect(run.audit.every((r) => Object.values(r.stock).every((v) => v >= 0 && Number.isFinite(v)))).toBe(true);
    expect(run.dates.owned).toBeDefined();
    expect(opening(6, { mixed: true, traceShifts: true, scale: 3600 }).finalStock).toEqual(run.finalStock);
  });
});
