/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/BALANCE_LOG.md Rounds 64–66 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import { notices } from '../../src/messages/catalogue.js';
import { settlePayment } from '../../src/services/fuelPayment.js';
import { ALL_RESOURCE_IDS, PORT_MARGIN, PORT_SERVICES, PORT_SUPPLIES, REPAIR_STEEL_T_PER_HP, REPAIR_STEEL_H_T_PER_HP, type FuelRates } from '@atg/shared';
import { postedPrices } from '../../src/services/portPrices.js';

const fair = Object.fromEntries(ALL_RESOURCE_IDS.map(good => [good,
  { fuel_cold: 1, fuel_hot: 2, fuel_gas: 3 }])) as FuelRates;

it('refuses a short tank without rounding a small signed payment up to a kilogram', async () => {
  const query = vi.fn();
  const ship = { engine_type: 'cold', fuel: { cold: 0 }, cargo: {} };
  const payment = settlePayment({ query } as unknown as pg.PoolClient, {
    ship, resource: 'ore', dueT: 2.5e-8, bodyId: 'port', nowMs: 0, buying: 'water',
    rates: { fuel_cold: 2, fuel_hot: 2, fuel_gas: 2 }, channel: 'port_water',
    tender: { fuel: { resource: 'fuel_cold', maxT: 5e-8 } }, fuelShort: notices.portFuelShort,
  });
  await expect(payment).rejects.toMatchObject({ refusal: {
    key: 'notices.portFuelShort', args: [5e-8, 'fuel_cold'],
    en: expect.stringContaining('0.00005\u00a0kg'), fr: expect.stringContaining('0,00005\u00a0kg'),
  } });
  expect(query).not.toHaveBeenCalled();
  expect(ship.fuel.cold).toBe(0);
});

it('posts a safe price for every stock line without settings or private data', () => {
  const { prices } = postedPrices(fair, [], false);
  expect(Object.keys(prices)).toEqual([...PORT_SERVICES]);
  for (const service of ['landing', 'berth', 'parking'] as const) expect(prices[service].unitT).toBe(0);
  for (const service of PORT_SUPPLIES) {
    expect(prices[service].resource).not.toBe(service);
    expect(prices[service].unitT).toBeGreaterThan(0);
    expect(Object.keys(prices[service]).sort()).toEqual(['resource', 'unitT']);
  }
  expect(prices.water.unitT).toBeCloseTo(1 + PORT_MARGIN, 10);
  expect(prices.repair.unitT).toBeCloseTo(REPAIR_STEEL_T_PER_HP * (1 + PORT_MARGIN), 10);
  expect(prices.repair.heavyT).toBeCloseTo(REPAIR_STEEL_H_T_PER_HP * (1 + PORT_MARGIN), 10);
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
