/** @spec docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { setShipFuelForTest, setShipHullForTest } from '../../src/services/ships.js';

const stop = new Error('locks taken');
/** Records the row locks of an order and stops it at its first write. */
async function locks(order: (pool: pg.Pool) => Promise<void>) {
  const taken: string[] = [];
  const ship = { id: 'ship', owner_id: 'captain', docked_body_id: 'world', hover_body_id: null,
    follow_ship_id: null, status: 'docked' };
  const client = {
    query: async (sent: string | { name: string }) => {
      // The common helper first reads where the hull is, without a lock.
      if (typeof sent !== 'string') return { rows: [{ id: 'world', world: true }, { id: 'ship', world: false }] };
      const sql = sent;
      if (/FOR UPDATE/.test(sql)) taken.push(/FROM\s+bodies/.test(sql) ? 'world' : 'ship');
      if (/^\s*UPDATE/.test(sql) || /planet_stock|combat_engagements/.test(sql)) throw stop;
      return { rows: /FROM ships/.test(sql) && !/transfer_target_id/.test(sql) ? [ship] : [] };
    },
    on: () => undefined,
    removeListener: () => undefined,
    release: () => undefined,
  };
  await expect(order({ connect: async () => client } as unknown as pg.Pool)).rejects.toBe(stop);
  return taken;
}

describe('the test routes of a ship lock its world before the ship', () => {
  it('for the hull points', async () => {
    expect((await locks((pool) => setShipHullForTest(pool, 'captain', 'ship', 10, 0)))[0]).toBe('world');
  });
  it('in the same order as for the fuel', async () => {
    const hull = await locks((pool) => setShipHullForTest(pool, 'captain', 'ship', 10, 0));
    const fuel = await locks((pool) => setShipFuelForTest(pool, 'captain', 'ship', { units: 1, nowMs: 0 }));
    expect(hull).toEqual(fuel);
  });
});
