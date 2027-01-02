/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §142 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §§11.1, 11.6, 11.7 | docs/DAT.md §14.133 */
import { expect, it, vi } from 'vitest';
import { STAR_FUELS } from '@atg/shared';
import { proposedRates, saleRates } from '../../src/services/fuelRates.js';
import type { Reader } from '../../src/services/exchangeBase.js';

const port = { id: 'quay', owner_id: 'host' };
const query = vi.fn(async (sql: string) => ({
  rows: sql.includes('world_fuel_rates')
    ? STAR_FUELS.map((fuel) => ({ resource: 'ore', fuel, rate: 0.001 })) : [],
}));
const c = { query } as unknown as Reader;

it('uses the game value for another seller, without even reading the rates of the port', async () => {
  const fair = (await proposedRates(c)).ore;
  query.mockClear();
  const quote = await saleRates(c)(port, 'seller', 'ore');
  expect(quote).toEqual({ rateSource: 'fair', fuelRates: fair });
  expect(query).toHaveBeenCalledTimes(1);
  for (const fuel of STAR_FUELS) expect(quote.fuelRates[fuel]).toBeGreaterThan(0.001);
});

it('applies the port rates to its owner and reads each table once per board', async () => {
  query.mockClear();
  const read = saleRates(c);
  const quote = await read(port, 'host', 'ore');
  expect(quote.rateSource).toBe('port');
  for (const fuel of STAR_FUELS) expect(quote.fuelRates[fuel]).toBe(0.001);
  expect((await read(port, 'host', 'fuel_hot')).fuelRates.fuel_hot).toBe(1);
  expect(query).toHaveBeenCalledTimes(2);
});

it.each(['host', 'seller'])('keeps the opening of a sealed sale by %s even after a new census', async (seller) => {
  const kept = { fuel_cold: 2, fuel_hot: 3, fuel_gas: 4 };
  query.mockClear();
  expect(await saleRates(c)(port, seller, 'ore', kept)).toEqual({
    rateSource: seller === 'host' ? 'port' : 'fair', fuelRates: kept,
  });
  expect(query).not.toHaveBeenCalled();
});
