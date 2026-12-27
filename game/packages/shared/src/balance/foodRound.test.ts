/** @spec docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/BALANCE_LOG.md Round 56 | docs/DESIGN_GUIDE.md §2.3/§4.2/§5.1 */
import { describe, expect, it } from 'vitest';
import { FOODS } from '../meals.js';
import { bestValue, CROWDS, FARM_SOURCE, farmFeeds, farmRound, foodsFrom, startRound } from './foodRound.js';

describe('Round 56: the start and the farm under the values of the foods', () => {
  const starts = startRound(64);

  it('feeds every people of a starting world well past its first farm', () => {
    for (const start of ['human', 'vess', 'mixed'] as const) {
      const { foodDays, farm } = starts[start];
      // The farm is paid from the starting stock and opens on the first day.
      expect(farm.paid, start).toBe(64);
      expect(farm.opensAtDay, start).toBeLessThan(1);
      expect(foodDays.min, start).toBeGreaterThan(60);
      expect(farm.feeds.min, start).toBe(1);
    }
    expect(starts.forged.foodDays.n).toBe(0);
  });

  it('gives a human start fewer days than a Vess start, for the same tonnes', () => {
    expect(starts.human.foodDays.median! / starts.vess.foodDays.median!).toBeCloseTo(0.75, 6);
    expect(starts.mixed.foodDays.median!).toBeGreaterThan(starts.human.foodDays.median!);
    expect(starts.mixed.foodDays.median!).toBeLessThan(starts.vess.foodDays.median!);
  });

  it('feeds more of a mixed population with a second food, never with a third', () => {
    const [one, two, three] = ([1, 2, 3] as const).map((level) => farmFeeds(level, FOODS, CROWDS.half!));
    expect(two!.lines).toEqual(['food_2', 'food_3']);
    expect(two!.residents).toBeGreaterThan(2 * one!.residents);
    expect(three!.residents).toBeCloseTo(2 * two!.residents, 3);
  });

  it('feeds both peoples from any single source, at its own value', () => {
    const rows = farmRound();
    expect(rows).toHaveLength(7);
    for (const row of rows) for (const crowd of ['humans', 'vess', 'half'] as const)
      expect(row[crowd]!.levels[0]!.residents, row.sources.join('+') + ' ' + crowd).toBeGreaterThan(4_000);
    expect(foodsFrom(['ore', FARM_SOURCE.food_3])).toEqual(['food_3']);
    expect(bestValue(foodsFrom(['ore']), 'human')).toBe(0);
  });

  it('shows how many residents a thin source feeds', () => {
    const thin = farmFeeds(1, ['food_3'], CROWDS.humans!, 2), plenty = farmFeeds(1, ['food_3'], CROWDS.humans!);
    expect(thin.residents).toBeCloseTo(plenty.residents / 5, 3);
  });
});
