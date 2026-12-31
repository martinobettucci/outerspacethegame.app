/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 */
import { readdir, readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { BASIC_RESOURCES, GENERIC_MINE, industryEfficiency } from '@atg/shared';
import { config } from '../../src/config.js';
import { runMigrations } from '../../src/db/migrate.js';
import { currentClock } from '../../src/sim/devClock.js';

const previous = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = previous; });

const file = '175_autonomous_mine.sql';
const epoch = Date.UTC(2026, 11, 28);

// Run the migration driver, locks and production settlement against recorded
// rows. The integration case also exercises the statements on a real schema.
async function fixture(base: number, workers: number, options: {
  paused?: boolean; fail?: boolean; neighbour?: boolean;
} = {}) {
  const { paused, fail, neighbour } = options;
  config.TIME_SCALE = base;
  const day = 86_400_000 / base;
  const at = epoch + day / 4;
  const applied = (await readdir(new URL('../../migrations/', import.meta.url)))
    .filter(name => name !== file).map(name => ({ name }));
  const issued: string[] = [], stocks: { good: string; amount: number; rate: number; ms: number }[] = [];
  const veins: typeof stocks = [];
  let roster = workers;
  const oldRate = 2 * industryEfficiency(workers / 250);
  let alerts: string[] | undefined;
  const client = {
    release() {},
    async query(q: string | { text: string; values: unknown[] }, values: unknown[] = []) {
      const sql = typeof q === 'string' ? q : q.text;
      issued.push(sql.trim());
      if (/UPDATE buildings SET workforce\s*=\s*0/i.test(sql)) {
        expect(sql).toContain("recipe='generic_mine'");
        roster = 0;
        return { rows: [] };
      }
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
        id: 'M', key: 'mine', level: 3, recipe: GENERIC_MINE.recipe, status: 'active', workforce: roster,
        run_pct: 100, staffed_at: null,
      }, ...(neighbour ? [{
        id: 'B', key: 'mine', level: 3, recipe: 'extract:ore', status: 'active', workforce: 175,
        run_pct: 100, staffed_at: null,
      }] : [])] };
      if (sql.includes('FROM deposits') && neighbour) return { rows: [{
        resource: 'ore', initial_t: 1000, amount_t: 900, rate_t_per_day: -40, as_of: new Date(epoch),
      }] };
      if (sql.includes('UPDATE deposits SET')) {
        veins.push({ good: String(values[1]), amount: Number(values[2]), rate: Number(values[3]), ms: Number(values[4]) });
      }
      if (sql.includes('FROM planet_stock')) return { rows: BASIC_RESOURCES.map(resource => ({
        resource, amount_t: 5, rate_t_per_day: oldRate + (neighbour && resource === 'ore' ? 40 : 0), as_of: new Date(epoch),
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
  return { at, issued, stocks, veins, oldRate, roster: () => roster, alerts: () => alerts, pool: { connect: async () => client } as unknown as pg.Pool };
}

it('protects the finished recipe and returns without taking the released hands back', async () => {
  const sql = (name: string) => readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8');
  const forward = await sql(file), back = await sql('return/' + file);
  expect(forward.indexOf('727091')).toBeLessThan(forward.indexOf('727002'));
  expect(forward).toContain("CHECK (recipe IS DISTINCT FROM 'generic_mine' OR workforce=0)");
  expect(forward).not.toContain('genericMine');
  expect(back).toContain('DROP CONSTRAINT buildings_autonomous_mine');
  expect(back).toContain(file);
  expect(back).not.toMatch(/UPDATE buildings/i);
});

describe.each([1, 3600])('a saved separator at ×%i', base => {
  it.each([0, 125, 175, 250])('pays every saved line once, then frees %i hands and restarts', async workers => {
    const saved = await fixture(base, workers);
    expect(await runMigrations(saved.pool)).toEqual([file]);
    expect(saved.stocks).toHaveLength(BASIC_RESOURCES.length);
    for (const good of BASIC_RESOURCES) expect(saved.stocks.find(s => s.good === good)).toMatchObject({
      amount: 5 + saved.oldRate / 4, ms: saved.at, rate: 2,
    });
    expect(saved.alerts()).toEqual([]);
    expect(saved.roster()).toBe(0);
    expect(saved.issued.join(' ')).not.toMatch(/INSERT INTO dev_clock/iu);
    expect(await runMigrations(saved.pool)).toEqual([]);
    expect(saved.stocks).toHaveLength(BASIC_RESOURCES.length);
  });

  it('keeps a neighbouring vein on its own rate and pays the ore stock exactly once', async () => {
    const saved = await fixture(base, 0, { neighbour: true });
    expect(await runMigrations(saved.pool)).toEqual([file]);
    // The vein delivers ten tonnes before the cut and forty per day beyond it.
    // The empty separator contributes nothing before that instant, then two.
    expect(saved.stocks.find(s => s.good === 'ore')).toMatchObject({ amount: 15, ms: saved.at, rate: 42 });
    expect(saved.veins).toEqual([{ good: 'ore', amount: 890, rate: -40, ms: saved.at }]);
    expect(await runMigrations(saved.pool)).toEqual([]);
    expect(saved.veins).toHaveLength(1);
  });

  it('respects a paused calendar and keeps the clock in the transaction', async () => {
    const saved = await fixture(base, 0, { paused: true });
    expect(await runMigrations(saved.pool)).toEqual([file]);
    expect(saved.stocks[0]).toMatchObject({ amount: 5, rate: 2, ms: saved.at });
    expect(saved.issued.some(sql => sql.includes('727091') && sql.includes('727002'))).toBe(true);
    expect(currentClock()).toBeUndefined();
  });

  it('leaves no applied marker when the stock write fails', async () => {
    const saved = await fixture(base, 0, { paused: true, fail: true });
    await expect(runMigrations(saved.pool)).rejects.toThrow('interrupted settlement');
    expect(saved.issued).toContain('ROLLBACK');
    expect(saved.issued.join(' ')).not.toContain('INSERT INTO schema_migrations');
    expect(currentClock()).toBeUndefined();
  });
});
