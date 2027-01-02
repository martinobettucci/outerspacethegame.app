/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { createTestPool } from './helpers.js';
import { evidence, observe, transition } from '../../src/observatory/journal.js';
import { measure, encodeReport } from '../../src/observatory/report.js';
import { config } from '../../src/config.js';
import { bargain } from '../../src/observatory/business.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
it('rolls back both clock and observation with the failed command and rejects a conflicting replay', async () => {
  const c = await pool.connect(),
    now = Date.now(),
    id = randomUUID();
  try {
    await c.query('BEGIN');
    expect(await transition(c, 'storage', id, now, { active: true, allied: true })).toBe(true);
    expect(await observe(c, 'gear', id, now, { quantity: 3 })).toBe(true);
    await c.query('ROLLBACK');
    expect((await evidence(c, now)).facts).toHaveLength(0);
    expect(await transition(c, 'storage', id, now, { active: true, allied: true })).toBe(true);
    expect(await transition(c, 'storage', id, now + 1, { active: true, allied: true })).toBe(false);
    const receipt = { kind: 'appointment', archetype: 'invalid' };
    await c.query('BEGIN');
    expect(await observe(c, 'personnel', id, now, receipt)).toBe(true);
    expect(await observe(c, 'personnel', id, now, { archetype: 'invalid', kind: 'appointment' })).toBe(
      false,
    );
    await expect(observe(c, 'personnel', id, now + 1, receipt)).rejects.toThrow(
      'Conflicting economic observation',
    );
    await c.query('ROLLBACK');
    const facts = (await evidence(c, now)).facts;
    expect(facts).toHaveLength(1);
    expect(facts[0]?.data.revision).toBe(1);
    await transition(c, 'storage', id, now + 10, { active: false });
  } finally {
    c.release();
  }
});
it('isolates private snapshots during concurrent trade, reports the final receipt once, and never reconstructs past berths', async () => {
  const c = await pool.connect(),
    watch = await pool.connect();
  const ship = randomUUID(),
    world = randomUUID(),
    trader = randomUUID(),
    owner = randomUUID(),
    id = randomUUID();
  const now = Date.now() + 1000;
  try {
    await watch.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await evidence(watch, now + 30);
    const receipt = {
      id,
      ship,
      world,
      trader,
      owner,
      channel: 'posted' as const,
      give: 'ore',
      take: 'fuel_cells',
      given: 0.5,
      taken: 1,
      fee: 0,
    };
    await c.query('BEGIN');
    await transition(c, 'empire', world, now, { active: true, empire: owner, sites: [] });
    await transition(c, 'storage', ship, now - 10, { active: true, allied: false });
    await transition(c, 'storage', ship, now + 10, { active: true, allied: true });
    await transition(c, 'storage', ship, now + 29, { active: false });
    await transition(c, 'storage', ship, now + 20, { active: true, allied: false });
    expect(await transition(c, 'storage', ship, now + 30, { active: false })).toBe(false);
    expect(await bargain(c, now + 1, receipt)).toBe(true);
    expect(await bargain(c, now + 1, receipt)).toBe(false);
    await c.query('COMMIT');
    expect((await evidence(watch, now + 30)).facts.some((e) => e.key === id)).toBe(false);
    await watch.query('COMMIT');
    const data = await evidence(watch, now + 30);
    const report = measure(data, now, now + 30, config.TIME_SCALE);
    expect(report.M11.samples).toBe(1);
    expect(report.M10.allied.ms).toBe(10 * config.TIME_SCALE);
    expect(report.M10.stored.ms).toBe(29 * config.TIME_SCALE);
    expect(report.M10.late).toBe(1);
    expect(report.M10.share).toBeCloseTo(10 / 29);
    expect(report.M8.receipts).toBe(1);
    for (const key of [ship, world, trader, owner, id, data.universe])
      expect(encodeReport(report)).not.toContain(key);
  } finally {
    watch.release();
    c.release();
  }
});
it('deduplicates rival settlements of the same evidence key on PostgreSQL', async () => {
  const clients = await Promise.all([pool.connect(), pool.connect()]);
  const key = randomUUID(),
    at = Date.now();
  try {
    const first = await Promise.all(
      clients.map((c) => observe(c, 'personnel', key, at, { kind: 'death', cause: 'combat' })),
    );
    expect(first.filter(Boolean)).toHaveLength(1);
  } finally {
    for (const c of clients) c.release();
  }
});
