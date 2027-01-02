/** @verifies docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/OBSERVATORY.md §2 | docs/DAT.md §14.108 | docs/SCHEMA.md §081 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import {
  DEPOSIT_WINDOW_DAYS,
  reviewedDocket,
  type CharterDocket,
  type CharterOffice,
  type NewCharter,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config, loadConfig } from '../../src/config.js';
import { rollCharterPlanet } from '../../src/gen/rolls.js';
import { inspectCharters } from '../../src/observatory/charterAudit.js';
import { observe } from '../../src/observatory/journal.js';
import { readRegulator } from '../../src/observatory/worldRegulator.js';
import { requestCharter, resolveCharter } from '../../src/services/charters.js';
import { createTestPool } from './helpers.js';
import { LOCAL_STACK_MARK } from './reservation.js';

const settings = { ...loadConfig(), ATG_LOCAL_REGISTRY: true, DATABASE_URL: LOCAL_STACK_MARK };
const root = '/registry/charters';
const DAY = 86_400_000 / config.TIME_SCALE;
type Owner = { id: string; cookie: string };
let app: FastifyInstance, pool: pg.Pool, buyer: Owner, other: Owner;
/** The clock of the test: two windows of history, then the present. */
let start = 0;

async function register(tag: string): Promise<Owner> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email: tag + '@atg.local', displayName: tag, password: 'Deck-issued-43', politics: 'industrialist' },
  });
  expect(res.statusCode).toBe(201);
  const raw = res.headers['set-cookie'];
  return { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!, id: res.json().playerId };
}
const call = (p: Owner, suffix = '', payload?: Record<string, unknown>) =>
  app.inject({
    method: payload ? 'POST' : 'GET',
    url: root + suffix,
    headers: { 'x-atg-viewer': p.id, origin: settings.CLIENT_ORIGIN, cookie: p.cookie },
    payload,
  });
const draft = (minimumGrade: NewCharter['minimumGrade'] = null): NewCharter => ({
  worlds: 1,
  minimumGrade,
  requestId: randomUUID(),
});
const shares = async () =>
  [...new Set(((await call(buyer)).json() as CharterOffice).offers.map((o) => o.depositPercent))];

async function census(c: pg.Pool | pg.PoolClient, at: number, cells: number, extra = {}, scale?: number) {
  const evidence = { cells, residents: 1000, complete: true, ...extra };
  await observe(c as pg.PoolClient, 'census', randomUUID(), at, evidence, scale);
}
/** A reading that leaves nothing behind. */
async function suppose<T>(run: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    return await run(c);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}
const stocks = async (id: string) =>
  Object.fromEntries(
    (await pool.query('SELECT resource,initial_t FROM deposits WHERE body_id=$1', [id])).rows.map((r) => [
      r.resource,
      r.initial_t,
    ]),
  );
const seedOf = async (id: string): Promise<string> =>
  (await pool.query('SELECT seed FROM bodies WHERE id=$1', [id])).rows[0].seed;
const drawn = (seed: string, share: number, minimum: NewCharter['minimumGrade'] = null) =>
  Object.fromEntries(rollCharterPlanet(seed, minimum, share).planet.deposits.map((d) => [d.resource, d.initialT]));

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
  buyer = await register('Prospect');
  other = await register('Ledger');
  start = Date.now();
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('The regulator of purchased worlds', () => {
  let first: CharterDocket, reduced: CharterDocket;

  it('sells whole worlds in a universe without two windows of history', async () => {
    await census(pool, start - (DEPOSIT_WINDOW_DAYS + 1) * DAY, 100);
    await suppose(async (c) => {
      await census(c, start - 2, 900);
      expect(await readRegulator(c, start)).toEqual({ percent: 100, state: 'unknown', growth: null });
    });
    expect(await shares()).toEqual([100]);
  });

  it('does nothing while no world is sold, then reads the growth past the target', async () => {
    await census(pool, start - (2 * DEPOSIT_WINDOW_DAYS + 2) * DAY, 100);
    await suppose(async (c) => {
      await census(c, start - 2, 150);
      expect(await readRegulator(c, start)).toEqual({ percent: 100, state: 'no-sale', growth: 50 });
    });
    const past = start - 10 * DAY;
    const { docket } = await requestCharter(pool, other.id, draft(), past);
    expect(docket.quote.depositPercent).toBe(100);
    first = (await resolveCharter(pool, other.id, reviewedDocket(docket), 'confirm', past)).docket;
    await suppose(async (c) => {
      await census(c, start - 2, 120);
      expect(await readRegulator(c, start)).toEqual({ percent: 100, state: 'whole', growth: 20 });
      await census(c, start - 1, 121);
      expect(await readRegulator(c, start)).toEqual({ percent: 100, state: 'whole', growth: 21 });
      for (const [cells, extra, scale] of [
        [150, { complete: false }, undefined],
        [150, { residents: 0 }, undefined],
        [150, {}, config.TIME_SCALE + 1],
      ] as const) {
        await census(c, start, cells, extra, scale);
        expect(await readRegulator(c, start)).toEqual({ percent: 100, state: 'unknown', growth: null });
        await c.query("DELETE FROM economic_observations WHERE stream='census' AND effective_ms=$1", [start]);
      }
    });
    await census(pool, start, 150);
    expect(await shares()).toEqual([80]);
  });

  it('keeps the share of a quote through the next census, and applies that share', async () => {
    const quoted = await call(buyer, '/quote', draft('C'));
    expect(quoted.statusCode).toBe(200);
    const docket: CharterDocket = quoted.json().docket;
    expect(docket.quote).toMatchObject({ depositPercent: 80, totalCents: 1299 });
    expect((await stocks(first.worlds[0]!.id))).toEqual(drawn(await seedOf(first.worlds[0]!.id), 100));

    await census(pool, start + 1, 200);
    expect(await shares()).toEqual([60]);
    expect(((await call(buyer)).json() as CharterOffice).pending).toEqual(docket);

    const reviewed = reviewedDocket(docket);
    const { depositPercent: _, ...unread } = reviewed;
    for (const [body, status] of [
      [unread, 400],
      [{ ...reviewed, depositPercent: 100.5 }, 400],
      [{ ...reviewed, depositPercent: 200 }, 400],
      [{ ...reviewed, depositPercent: '80' }, 400],
      [{ ...reviewed, depositPercent: 100 }, 409],
      [{ ...reviewed, depositPercent: 60 }, 409],
    ] as const)
      expect((await call(buyer, '/confirm', body)).statusCode, JSON.stringify(body)).toBe(status);
    expect((await call(other, '/confirm', reviewed)).statusCode).toBe(404);
    expect((await pool.query('SELECT 1 FROM bodies WHERE charter_id=$1', [docket.id])).rowCount).toBe(0);

    const paid = await call(buyer, '/confirm', reviewed);
    expect(paid.statusCode, paid.body).toBe(200);
    reduced = paid.json().docket;
    expect(reduced).toMatchObject({ phase: 'awarded', quote: { depositPercent: 80 } });
    const [world] = reduced.worlds;
    const seed = await seedOf(world!.id);
    const held = await stocks(world!.id);
    expect(held).toEqual(drawn(seed, 80, 'C'));
    const whole = rollCharterPlanet(seed, 'C').planet;
    expect(Object.keys(held).sort()).toEqual(whole.deposits.map((d) => d.resource).sort());
    for (const { resource, initialT } of whole.deposits)
      expect(Math.abs(held[resource] - initialT * 0.8)).toBeLessThanOrEqual(1);
    expect(world).toMatchObject({ size: whole.size, grade: whole.quality, tiles: whole.tiles, climate: whole.climate });
    const { rows } = await pool.query(
      "SELECT evidence FROM economic_observations WHERE stream='registration' AND source_key=$1",
      [world!.id],
    );
    expect(rows).toEqual([{ evidence: { deposits: held } }]);
  });

  it('returns to whole deposits when the growth is over, and never reads a delivered world again', async () => {
    const before = [await stocks(first.worlds[0]!.id), await stocks(reduced.worlds[0]!.id)];
    await census(pool, start + 2, 200);
    const { docket } = await requestCharter(pool, buyer.id, draft());
    expect(docket.quote.depositPercent).toBe(60);
    await census(pool, start + 3, 118);
    expect(await shares()).toEqual([100]);
    // The promise holds in both directions, and leaving it costs nothing.
    expect(((await call(buyer)).json() as CharterOffice).pending!.quote.depositPercent).toBe(60);
    expect((await call(buyer, '/cancel', reviewedDocket(docket))).json().docket.phase).toBe('cancelled');
    expect([await stocks(first.worlds[0]!.id), await stocks(reduced.worlds[0]!.id)]).toEqual(before);
    // Growth may go on: a window without a sale also ends the reduction.
    await suppose(async (c) => {
      const later = start + (DEPOSIT_WINDOW_DAYS + 5) * DAY;
      await census(c, start + 4 * DAY, 200);
      await census(c, later, 400);
      expect(await readRegulator(c, later)).toEqual({ percent: 100, state: 'no-sale', growth: 100 });
    });
  });

  it('pays a docket filed before the rule with whole worlds', async () => {
    await census(pool, start + 4, 200);
    const { docket } = await requestCharter(pool, buyer.id, draft());
    await pool.query("UPDATE world_charters SET terms=terms-'depositPercent' WHERE id=$1", [docket.id]);
    const older = ((await call(buyer)).json() as CharterOffice).pending!;
    expect(older.quote.depositPercent).toBe(100);
    const delivered = (await call(buyer, '/confirm', reviewedDocket(older))).json().docket as CharterDocket;
    const id = delivered.worlds[0]!.id;
    expect(await stocks(id)).toEqual(drawn(await seedOf(id), 100));
  });

  it('keeps the ledger exact, also after a reduced world is destroyed', async () => {
    await suppose(async (c) => {
      const audit = await inspectCharters(c);
      expect(audit).toMatchObject({ verdict: 'reconciled', worlds: { promised: 3, reconciled: 3 }, reconstructed: 0 });
      const id = reduced.worlds[0]!.id;
      await c.query('DELETE FROM deposits WHERE body_id=$1', [id]);
      await c.query(`UPDATE bodies SET owner_id=NULL,config='{"annihilated":true}' WHERE id=$1`, [id]);
      expect(await inspectCharters(c)).toEqual({ ...audit, reconstructed: 1 });
    });
  });
});
