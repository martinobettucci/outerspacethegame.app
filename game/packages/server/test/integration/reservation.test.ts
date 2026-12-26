/** @verifies docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
/** @spec docs/BACKLOG.md#O6-24 | docs/DAT.md §14.27 | CLAUDE.md §15 */
import { expect, it, vi } from 'vitest';
import pg from 'pg';
import { config } from '../../src/config.js';
import { inUse, reserveFixtures } from './reservation.js';

it('admits one writer and refuses a contender before it opens a fixture connection', async () => {
  const connection = new URL(config.DATABASE_URL);
  const target = await reserveFixtures(connection.href, async (address) => {
    const probe = new pg.Client({ connectionString: address });
    await probe.connect();
    try {
      return (await probe.query('SELECT current_database() AS name')).rows[0].name;
    } finally {
      await probe.end();
    }
  });
  try {
    expect(target.value).toBe('atg_test');
    // Different incoming dev URL still refers to the same test database.
    connection.pathname = '/atg_dev_proof_ignored';
    const prepare = vi.fn(async () => null);
    await expect(reserveFixtures(connection.href, prepare)).rejects.toThrow(inUse);
    expect(prepare).not.toHaveBeenCalled();
  } finally {
    await target.release();
  }
  await target.release();
  const next = await reserveFixtures(connection.href, async () => 1);
  try {
    expect(next.value).toBe(1);
  } finally {
    await next.release();
  }
});

it('releases the reservation if preparation fails', async () => {
  const failure = new Error('test setup');
  await expect(
    reserveFixtures(config.DATABASE_URL, async () => {
      throw failure;
    }),
  ).rejects.toBe(failure);
  const next = await reserveFixtures(config.DATABASE_URL, async () => 2);
  try {
    expect(next.value).toBe(2);
  } finally {
    await next.release();
  }
});
