/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import type pg from 'pg';
import { expect, it, vi } from 'vitest';
import { postStock } from '../../src/services/exchangeBase.js';

const at = Date.UTC(2026, 11, 27);
const body = 'port', owner = 'host';
function stock() {
  const query = vi.fn(async (sql: string, _args: unknown[]) =>
    ({ rows: sql.includes('FROM planet_stock') ? [{ body_id: body, resource: 'ore', amount_t: 1e6,
      rate_t_per_day: 0, as_of: new Date(at) }] : [] }));
  const c = { query } as unknown as pg.PoolClient;
  return { c, query };
}

it('keeps a short interval’s credit in kind when the port cannot add it, without blocking departure', async () => {
  const { c, query } = stock();
  const tiny = 1e-12;
  expect(1e6 + tiny).toBe(1e6);
  await postStock(c, body, { ore: tiny, steel_l: 1 }, at, owner);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO exchange_claims'),
    [body, owner, 'port_earning', 'ore', tiny, new Date(at)]);
  expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO planet_stock'),
    [body, 'steel_l', 1, new Date(at)]);
  expect(query).toHaveBeenCalledTimes(3);
});

it('refuses a debit that would leave the stock unchanged and keeps ordinary orders strict', async () => {
  const { c, query } = stock();
  await expect(postStock(c, body, { ore: -1e-12 }, at, owner)).rejects.toMatchObject({ code: 'not_available' });
  await expect(postStock(c, body, { ore: 1e-12 }, at)).rejects.toMatchObject({ code: 'not_available' });
  expect(query).toHaveBeenCalledTimes(2);
});
