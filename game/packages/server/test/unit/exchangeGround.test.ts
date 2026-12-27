/** @spec docs/BACKLOG.md#O3-12 | docs/DAT.md §§14.134, 14.140 | docs/EXCHANGE.md §§2, 4 */
/** @verifies docs/BACKLOG.md#O3-12 | docs/DAT.md §14.134 | docs/EXCHANGE.md §§2, 4 */
import type pg from 'pg';
import { expect, it } from 'vitest';
import { lockExchangeGround } from '../../src/services/exchangeInventory.js';

/** Exercise the real discovery and lock loop, recording what each ordered
 * statement asks for. The database test crosses the actual transactions. */
async function requests(input: Parameters<typeof lockExchangeGround>[1]) {
  const batches: string[][] = [];
  const c = {
    async query(q: string | { name: string; values: unknown[] }, args: (string[] | string)[]) {
      if (typeof q !== 'string') {
        expect(q.name).toBe('lock_ground');
        const [named, worlds, , , , ports] = q.values as string[][];
        const hulls = [...named!, ...ports!.flatMap((p) => [p + '-orbit', p + '-quay'])];
        return { rows: [...worlds!.map((id) => ({ id, world: true })), ...hulls.map((id) => ({ id, world: false }))] };
      }
      if (q.includes("status='warehoused'")) return { rows: [{ id: args[0] + '-stored' }] };
      if (q.includes('FOR UPDATE')) {
        expect(q).toContain('ORDER BY id FOR UPDATE');
        batches.push([...args[0]!].sort());
      }
      return { rows: [] };
    },
  };
  await lockExchangeGround(c as unknown as pg.PoolClient, input);
  return batches;
}

it('takes the two hulls together whichever is the payer', async () => {
  for (const [payer, soldHull] of [['a', 'z'], ['z', 'a']] as const) {
    expect(await requests({ bodyId: 'port', payer, soldHull })).toEqual([['port'], ['a', 'z']]);
  }
});

it('includes the berths, orbit and stored hulls of a world sold through another port', async () => {
  expect(await requests({ bodyId: 'port', payer: 'buyer', soldWorld: 'moon' })).toEqual([
    ['moon', 'port'], ['buyer', 'moon-orbit', 'moon-quay', 'moon-stored'],
  ]);
});

it('takes display and account hulls together when an offer is accepted', async () => {
  expect(await requests({ bodyId: 'port', payer: 'buyer', display: true, accounts: true })).toEqual([
    ['port'], ['buyer', 'port-orbit', 'port-quay', 'port-stored'],
  ]);
});
