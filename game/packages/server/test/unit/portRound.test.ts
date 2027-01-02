/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/BALANCE_LOG.md Round 61 */
import { describe, expect, it } from 'vitest';
import { PORT_MARGIN, type ResourceBundle } from '@atg/shared';
import { portRound } from '../../../shared/src/balance/portRound.js';
import { proposedRates } from '../../src/services/fuelRates.js';
import { postedPrices } from '../../src/services/portPrices.js';
import type { Reader } from '../../src/services/exchangeBase.js';

async function measure(stock: ResourceBundle, speed: number) {
  const totals = Object.fromEntries(Object.entries(stock).map(([k, totalT]) => [k, { totalT }]));
  const fair = await proposedRates({ query: async () => ({ rows: [{ totals }] }) } as unknown as Reader);
  const { prices } = postedPrices(fair, [], false);
  return portRound(fair, prices, speed);
}

const port = { ore: 283, carbon: 228, fuel_hot: 240 };

describe.each([1, 3600])('Round 61 with the prices of Round 66, a world without ore at ×%i', speed => {
  it('covers a store replenished at fair value, with a threshold for traffic and freight', async () => {
    const run = await measure(port, speed);
    expect(run.markup).toBeCloseTo(PORT_MARGIN, 8);
    expect(run.quiet.net).toBeLessThan(0);
    expect(run.busy.net).toBeCloseTo(-450.17472);
    expect(run.full.net).toBeCloseTo(345.990336);
    expect(run.breakEven).toBe(134);
    expect(run.freight.net).toBeLessThan(run.busy.net);
    expect(run.expensive.net).toBeLessThan(0);
    expect(run.half.net).toBeLessThan(0);
    expect(run.berth.net).toBeCloseTo(-4185.58152);
    expect(run.full.calls).toBeGreaterThanOrEqual(run.breakEven!);
    expect(run.berth.net - run.expensive.net).toBeCloseTo(run.busy.calls * 0.6, 8);
    expect(run.busy.workshopDays).toBeLessThanOrEqual(30);
    expect(run.busy.steelT).toBeGreaterThan(0);
    expect(run.busy.waterT).toBeGreaterThan(0);
  });

  it('tests a purchased hull, empty hold and one Forged pilot on the same flight rules', async () => {
    const run = await measure(port, speed);
    expect(run.pilot.paid).toBeCloseTo(0.2638944, 7);
    expect(run.pilot.range).toBeGreaterThan(72);
    expect(run.pilot.days).toBeCloseTo(7);
    expect(run.empty.range).toBe(0);
    expect(run.helped.range).toBeGreaterThan(72);
    expect(run.helped.paid).toBeCloseTo(22.611904, 6);
  });

  it('compares the two clocks even as the fair price moves', async () => {
    for (const fuel_hot of [0, 240, 2400, 24000]) {
      const census = { ...port, fuel_hot };
      const run = await measure(census, speed);
      expect(run).toEqual(await measure(census, 1));
      expect(run.markup).toBeCloseTo(PORT_MARGIN, 8);
    }
  });
});
