/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { expect, it } from 'vitest';
import { ALL_RESOURCE_IDS, PORT_SERVICES, PORT_SUPPLIES, type FuelRates } from '@atg/shared';
import { postedPrices } from '../../src/services/portPrices.js';

const fair = Object.fromEntries(ALL_RESOURCE_IDS.map(good => [good,
  { fuel_cold: 1, fuel_hot: 2, fuel_gas: 3 }])) as FuelRates;

it('posts a safe price for every stock line without settings or private data', () => {
  const { prices } = postedPrices(fair, [], false);
  expect(Object.keys(prices)).toEqual([...PORT_SERVICES]);
  for (const service of ['landing', 'berth', 'parking'] as const) expect(prices[service].unitT).toBe(0);
  for (const service of PORT_SUPPLIES) {
    expect(prices[service].resource).not.toBe(service);
    expect(prices[service].unitT).toBeGreaterThan(0);
    expect(Object.keys(prices[service]).sort()).toEqual(['resource', 'unitT']);
  }
  expect(prices.water.unitT).toBeCloseTo(1.1);
  expect(prices.repair.unitT).toBeCloseTo(0.11);
  expect(prices.repair.heavyT).toBeCloseTo(0.055);
});

it('applies the posted price after an alliance ends and makes a gift only where chosen', () => {
  const rows = [
    { service: 'landing', mode: 'fixed', resource: 'ore', unit_t: 5, ally: 'free' },
    { service: 'water', mode: 'default', ally: 'half' },
    { service: 'oxygen', mode: 'gift', ally: 'same' },
  ];
  const former = postedPrices(fair, rows, false), friend = postedPrices(fair, rows, true);
  expect(former.prices.landing).toEqual({ resource: 'ore', unitT: 5 });
  expect(friend.prices.landing.unitT).toBe(0);
  expect(friend.prices.water.unitT).toBeCloseTo(former.prices.water.unitT / 2);
  expect(former.prices.oxygen.unitT).toBe(0);
  expect(former.prices.fuel_cells.unitT).toBeGreaterThan(0);
});
