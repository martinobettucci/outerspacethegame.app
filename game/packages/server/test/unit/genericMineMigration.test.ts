/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/SCHEMA.md §163 | docs/DAT.md §14.174 */
/** @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/SCHEMA.md §163 | docs/DAT.md §14.174 */
import { readdir } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { BASIC_RESOURCES, GENERIC_MINE, industryEfficiency } from '@atg/shared';
import { config } from '../../src/config.js';
import { runMigrations } from '../../src/db/migrate.js';
import { currentClock } from '../../src/sim/devClock.js';

const previous = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = previous; });

const file = '163_generic_mine_shifts.sql';
const epoch = Date.UTC(2026, 11, 28);

// Run the migration driver, locks and production settlement against recorded
// rows. The integration case also exercises the statements on a real schema.
async function fixture(base: number, workers: number, paused: boolean, fail = false) {
  config.TIME_SCALE = base;
  const day = 86_400_000 / base;
  const at = epoch + day / 4;
  const applied = (await readdir(new URL('../../migrations/', import.meta.url)))
    .filter(name => name !== file).map(name => ({ name }));
  const issued: string[] = [], stocks: { good: string; amount: number; rate: number; ms: number }[] = [];
  let alerts: string[] | undefined;
  const client = {
    release() {},
    async query(q: string | { text: string; values: unknown[] }, values: unknown[] = []) {
      const sql = typeof q === 'string' ? q : q.text;
      issued.push(sql.trim());
      if (sql.includes('SELECT name FROM schema_migrations')) return { rows: applied };
      if (sql.includes('INSERT INTO schema_migrations')) applied.push({ name: String(values[0]) });
      if (sql.includes('FROM dev_clock')) return { rows: paused ? [
        { revision: 1, base, speed: 0, wall_ms: epoch, world_ms: at, seen_ms: epoch, remainder: 0 },
      ] : [] };
      if (sql.includes('clock_timestamp()')) return { rows: [{ wall_ms: paused ? epoch + 10 * day : at }] };
      if (sql.includes('SELECT b.id FROM bodies b')) {
        expect(sql).toContain('sleeping_worlds');
        expect(sql).toContain('NOT b.awaiting_founders');
        expect(values).toContain(GENERIC_MINE.recipe);
        return { rows: [{ id: 'W' }] };
      }
      if (typeof q !== 'string') return { rows: [{ id: 'W', world: true }] };
      if (sql.includes('FROM bodies WHERE id = $1 AND body_type')) return { rows: [{
        id: 'W', owner_id: 'P', size: 's', climate: 'temperate', quality: 'B', population: 1000,
        pop_children: 0, pop_seniors: 0, awaiting_founders: false,
      }] };
      if (sql.includes('FROM buildings b LEFT JOIN')) return { rows: [{
        id: 'M', key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, status: 'active', workforce: workers,
        run_pct: 100, staffed_at: new Date(epoch),
      }] };
      if (sql.includes('FROM planet_stock')) return { rows: BASIC_RESOURCES.map(resource => ({
        resource, amount_t: 5, rate_t_per_day: 2, as_of: new Date(epoch),
      })) };
      if (sql.includes('INSERT INTO planet_stock')) {
        if (fail) throw new Error('interrupted settlement');
        stocks.push({ good: String(values[1]), amount: Number(values[2]), rate: Number(values[3]), ms: Number(values[4]) });
      }
      if (sql.includes('uncrewed_industries =')) alerts = values[2] as string[];
      if (sql.includes('INSERT INTO events')) return { rows: [{ id: '1' }] };
      return { rows: [] };
    },
  };
  return { at, issued, stocks, alerts: () => alerts, pool: { connect: async () => client } as unknown as pg.Pool };
}

describe.each([1, 3600])('a saved separator at ×%i', base => {
  it.each([0, 125, 175, 250])('pays every old line once, then uses the existing %i posted', async workers => {
    const saved = await fixture(base, workers, false);
    expect(await runMigrations(saved.pool)).toEqual([file]);
    expect(saved.stocks).toHaveLength(BASIC_RESOURCES.length);
    for (const good of BASIC_RESOURCES) expect(saved.stocks.find(s => s.good === good)).toMatchObject({
      amount: 5.5, ms: saved.at, rate: 2 * industryEfficiency(workers / 250),
    });
    expect(saved.alerts()).toEqual(workers ? [] : [GENERIC_MINE.recipe]);
    expect(saved.issued.join(' ')).not.toMatch(/UPDATE buildings|INSERT INTO dev_clock/iu);
    expect(await runMigrations(saved.pool)).toEqual([]);
    expect(saved.stocks).toHaveLength(BASIC_RESOURCES.length);
  });

  it('respects a paused calendar and keeps the clock in the transaction', async () => {
    const saved = await fixture(base, 0, true);
    expect(await runMigrations(saved.pool)).toEqual([file]);
    expect(saved.stocks[0]).toMatchObject({ amount: 5.5, rate: 0, ms: saved.at });
    expect(saved.issued.some(sql => sql.includes('727091') && sql.includes('727002'))).toBe(true);
    expect(currentClock()).toBeUndefined();
  });

  it('leaves no applied marker when the stock write fails', async () => {
    const saved = await fixture(base, 0, true, true);
    await expect(runMigrations(saved.pool)).rejects.toThrow('interrupted settlement');
    expect(saved.issued).toContain('ROLLBACK');
    expect(saved.issued.join(' ')).not.toContain('INSERT INTO schema_migrations');
    expect(currentClock()).toBeUndefined();
  });
});
