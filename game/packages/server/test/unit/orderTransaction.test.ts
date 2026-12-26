/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
/** What the common helper tries again, how often, and what it leaves alone. The last test
 * keeps every transaction of the server behind it. */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notices } from '../../src/messages/catalogue.js';
import { ORDER_TRIES, orderTransaction, retryStopped } from '../../src/services/orderTransaction.js';
import { CommandError } from '../../src/services/planets.js';

const failure = (code?: string) => Object.assign(new Error(code ?? 'Connection terminated unexpectedly'), { code });

function fakePool(rollbackFails = false) {
  const statements: string[] = [];
  const destroyed: boolean[] = [];
  const pool = {
    connect: async () => ({
      query: async (sql: string) => {
        statements.push(sql);
        if (sql === 'ROLLBACK' && rollbackFails) throw failure();
        return { rows: [] };
      },
      release: (broken?: boolean) => { destroyed.push(!!broken); },
      on: () => undefined,
      removeListener: () => undefined,
    }),
  } as unknown as pg.Pool;
  return { pool, statements, destroyed };
}

/** Fails `times` times, then answers. */
const failing = (error: unknown, times = Infinity) => {
  let left = times;
  return vi.fn(async () => { if (left-- > 0) throw error; return 'done'; });
};

afterEach(() => { vi.restoreAllMocks(); });

describe('a transaction stopped by the database', () => {
  it.each(['40P01', '55P03', '40001'])('runs again as a whole after %s', async (code) => {
    const { pool, statements, destroyed } = fakePool();
    const work = failing(failure(code), 1);
    await expect(orderTransaction(pool, work)).resolves.toBe('done');
    expect(work).toHaveBeenCalledTimes(2);
    expect(statements).toEqual(['BEGIN', 'ROLLBACK', 'BEGIN', 'COMMIT']);
    expect(destroyed).toEqual([false, false]);
  });

  it('ends with a sentence of the game after the last try, never with the database error', async () => {
    const work = failing(failure('40P01'));
    const error = await retryStopped(work).catch((reason) => reason);
    expect(error).toBeInstanceOf(CommandError);
    expect(error).toMatchObject({ code: 'not_available', refusal: notices.berthChangedCheckFleetRetrying });
    expect(work).toHaveBeenCalledTimes(ORDER_TRIES);
    expect(ORDER_TRIES).toBe(3);
  });

  it('says the sentence named by the path', async () => {
    await expect(orderTransaction(fakePool().pool, failing(failure('55P03')), notices.exchangeChangedCheckLatestReceipt))
      .rejects.toMatchObject({ code: 'not_available', refusal: notices.exchangeChangedCheckLatestReceipt });
  });

  it('waits a little before each new try, never the same time', async () => {
    const waits: number[] = [];
    const real = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((done: () => void, ms: number) => {
      waits.push(ms);
      return real(done, 0);
    }) as typeof setTimeout);
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999);
    await retryStopped(failing(failure('40P01'))).catch(() => {});
    expect(waits).toHaveLength(ORDER_TRIES - 1);
    expect(waits[0]).toBeGreaterThanOrEqual(10);
    expect(waits[1]).toBeGreaterThan(waits[0]!);
    expect(waits[1]).toBeLessThanOrEqual(100);
  });
});

describe('everything else', () => {
  it.each([
    ['a refusal of the game', new CommandError('not_available', notices.fleetDraft)],
    ['another database error', failure('23505')],
    ['a connection closed by the database', failure('57P01')],
    ['a connection that drops', failure()],
  ])('is never tried again: %s', async (_name, error) => {
    const work = failing(error);
    await expect(orderTransaction(fakePool().pool, work)).rejects.toBe(error);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('is not tried again when the stopped transaction cannot be rolled back', async () => {
    const { pool, destroyed } = fakePool(true);
    const work = failing(failure('40P01'));
    await expect(orderTransaction(pool, work)).rejects.toThrow('Connection terminated');
    expect(work).toHaveBeenCalledTimes(1);
    expect(destroyed).toEqual([true]);
  });

  it('keeps the refusal when only the rollback of a refusal fails', async () => {
    const refusal = new CommandError('not_available', notices.fleetDraft);
    await expect(orderTransaction(fakePool(true).pool, failing(refusal))).rejects.toBe(refusal);
  });
});

describe('every transaction of the server', () => {
  const root = fileURLToPath(new URL('../../src/', import.meta.url));
  /** Who may write `BEGIN` by hand, and why. */
  const own: Record<string, string> = {
    'services/orderTransaction.ts': 'the common helper',
    'services/exchangeBase.ts': 'its own wait for a world, inside the common tries',
    'sim/events.ts': 'the worker has its own rule, DAT §14.134',
    'worker/census.ts': 'the worker, no order of a captain',
    'api/server.ts': 'a test endpoint, never an order of a captain',
  };

  it('is opened by the common helper', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
      .flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
    const found = files(root).filter((path) => path.endsWith('.ts'))
      .map((path) => ({ name: relative(root, path), text: readFileSync(path, 'utf8') }))
      // Scripts of the database open their own; a reading that writes nothing cannot be stopped.
      .filter(({ name, text }) => !name.startsWith('db/')
        && /query\(\s*['"`]BEGIN(?![^'"`]*READ ONLY)/.test(text))
      .map(({ name }) => name).filter((name) => !own[name]);
    expect(found).toEqual([]);
  });
});
