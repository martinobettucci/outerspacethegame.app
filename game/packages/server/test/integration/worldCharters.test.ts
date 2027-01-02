/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.27 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import { inspectCharters } from '../../src/observatory/charterAudit.js';
import { randomUUID } from 'node:crypto';
import {
  CHARTER_QUOTE_MINUTES,
  CHARTER_MIN_PC,
  reviewedDocket,
  type CharterDocket,
  type CharterOffice,
  type NewCharter,
} from '@atg/shared';
import { createTestPool } from './helpers.js';
import { LOCAL_STACK_MARK } from './reservation.js';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { localRegistry } from '../../src/api/registry.js';
import { requestCharter, resolveCharter, listCharters } from '../../src/services/charters.js';
import { rollCharterPlanet } from '../../src/gen/rolls.js';

let app: FastifyInstance, pool: pg.Pool;
type Owner = { cookie: string; id: string; home: string };
let a: Owner, b: Owner;
const settings = {
  ...loadConfig(),
  ATG_LOCAL_REGISTRY: true,
  DATABASE_URL: LOCAL_STACK_MARK,
};
const root = '/registry/charters';
async function register(tag: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: {
      email: tag + '@atg.local',
      displayName: tag,
      password: 'Deck-issued-43',
      politics: 'industrialist',
    },
  });
  expect(res.statusCode).toBe(201);
  const raw = res.headers['set-cookie'];
  return {
    cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!,
    id: res.json().playerId,
    home: res.json().starterPlanetId,
  };
}
const headers = (p: Owner) => ({ 'x-atg-viewer': p.id, origin: settings.CLIENT_ORIGIN, cookie: p.cookie });
const call = (p: Owner, suffix = '', payload?: Record<string, unknown>) =>
  app.inject({ method: payload ? 'POST' : 'GET', url: root + suffix, headers: headers(p), payload });
const draft = (worlds: 1 | 5 = 1, minimumGrade: NewCharter['minimumGrade'] = null): NewCharter => ({
  worlds,
  minimumGrade,
  requestId: randomUUID(),
});
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
  a = await register('Surveyor');
  b = await register('Broadside');
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});
describe('Local survey counter', () => {
  it('attaches only to an explicit local profile, loopback origin and guarded PostgreSQL', async () => {
    expect(localRegistry(settings, 'development')).toBe(true);
    expect(localRegistry(settings, 'test')).toBe(true);
    for (const mode of ['', 'preview', 'unrecognised']) expect(localRegistry(settings, mode)).toBe(false);
    for (const DATABASE_URL of [
      'postgres://invalid.localhost:55432/atg_test',
      'postgres://localhost:55432/other',
      'postgres://localhost:55432/atg?sslmode=disable',
      'postgres://localhost:5432/atg',
      'invalid',
    ])
      expect(localRegistry({ ...settings, DATABASE_URL })).toBe(false);
    expect(localRegistry({ ...settings, CLIENT_ORIGIN: 'http://elsewhere' })).toBe(false);
    const hidden = await buildServer({ pool, config: { ...settings, ATG_LOCAL_REGISTRY: false } });
    try {
      expect((await hidden.inject({ method: 'GET', url: root, headers: headers(a) })).statusCode).toBe(
        404,
      );
    } finally {
      await hidden.close();
    }
    expect((await app.inject({ method: 'GET', url: root })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url: root, headers: { ...headers(b), cookie: a.cookie } }))
        .statusCode,
    ).toBe(403);
    for (const extra of [{ origin: 'http://other' }, { origin: '' }]) {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: root + '/quote',
            headers: { ...headers(a), ...extra },
            payload: draft(),
          })
        ).statusCode,
      ).toBe(403);
    }
    expect(
      (await app.inject({ method: 'GET', url: root, headers: headers(a), remoteAddress: '192.0.2.1' }))
        .statusCode,
    ).toBe(403);
  });
  it('quotes all offers but never takes another account, custom position, forbidden grade or wallet', async () => {
    const page = await call(a);
    expect(page.statusCode).toBe(200);
    expect(page.headers['cache-control']).toContain('no-store');
    const data: CharterOffice = page.json();
    expect(data.offers.map((x) => x.totalCents)).toEqual([299, 499, 799, 1299, 999, 1999, 3499, 5999]);
    for (const bad of [
      { minimumGrade: 'B' },
      { minimumGrade: 'A' },
      { worlds: 2 },
      { minimumGrade: 'F' },
      { worlds: '5' },
      { owner: b.id },
      { x: 1 },
      { wallet: 'none' },
      { secret: 'none' },
      { totalCents: 0 },
    ]) {
      expect((await call(a, '/quote', { ...draft(), ...bad })).statusCode).toBe(400);
    }
    expect((await call(a, '/quote?extra=1', draft())).statusCode).toBe(400);
    const landing = await app.inject({
      method: 'POST',
      url: '/registry/landfall?extra=1',
      headers: headers(a),
      payload: {
        bodyId: a.home,
        hulls: [{ shipId: randomUUID(), manifest: { children: 0, actives: 200, seniors: 0 } }],
      },
    });
    expect(landing.statusCode).toBe(400);
    expect(await listCharters(pool, a.id)).toMatchObject({ pending: null, history: [] });
  });
  it('cancels once, rejects a competing intent, replays a closed quote without reopening', async () => {
    const input = draft(5, 'C');
    const pair = await Promise.all([call(a, '/quote', input), call(a, '/quote', input)]);
    expect(pair.map((r) => r.statusCode)).toEqual([200, 200]);
    const d: CharterDocket = pair[0]!.json().docket;
    expect(d.phase).toBe('pending');
    expect(d.expiresMs - d.createdMs).toBe(CHARTER_QUOTE_MINUTES * 60000);
    expect(pair[1]!.json().docket.id).toBe(d.id);
    await expect(requestCharter(pool, a.id, draft())).rejects.toThrow();
    await expect(requestCharter(pool, a.id, { ...input, worlds: 1 })).rejects.toThrow();
    const reviewed = reviewedDocket(d);
    for (const action of ['cancel', 'confirm']) {
      expect((await call(a, '/' + action + '?extra=1', reviewed)).statusCode).toBe(400);
    }
    expect((await listCharters(pool, a.id)).pending).toMatchObject({ id: d.id });
    expect((await call(b, '/confirm', reviewed)).statusCode).toBe(404);
    for (const edit of [
      { totalCents: 999 },
      { worlds: 1 },
      { minimumGrade: 'D' },
      { currency: 'USD' },
      { paymentId: randomUUID() },
    ]) {
      expect((await call(a, '/confirm', { ...reviewed, ...edit })).statusCode).toBeGreaterThanOrEqual(400);
    }
    expect((await call(a, '/cancel', reviewed)).json().docket.phase).toBe('cancelled');
    expect((await call(a, '/cancel', reviewed)).json().docket.phase).toBe('cancelled');
    expect((await call(a, '/quote', input)).json().docket.phase).toBe('cancelled');
    await expect(resolveCharter(pool, a.id, reviewed, 'confirm')).rejects.toThrow();
    expect((await pool.query('SELECT id FROM bodies WHERE charter_id IS NOT NULL')).rowCount).toBe(0);
  });
  it('expires on the real clock even on a fast universe', async () => {
    const { docket } = await requestCharter(pool, a.id, draft());
    await pool.query(
      'UPDATE world_charters SET created_ms=created_ms-9000000, expires_ms=expires_ms-9000000 WHERE id=$1',
      [docket.id],
    );
    const list = await listCharters(pool, a.id);
    expect(list.pending).toBeNull();
    const expired = list.history.find((h) => h.id === docket.id);
    expect(expired).toMatchObject({ phase: 'expired', endedMs: docket.expiresMs - 9000000 });
    expect((await resolveCharter(pool, a.id, reviewedDocket(docket), 'confirm')).docket).toEqual(expired);
    expect((await listCharters(pool, a.id)).history.find((h) => h.id === docket.id)).toEqual(expired);
    expect(
      (await pool.query('SELECT phase FROM world_charters WHERE id=$1', [docket.id])).rows[0].phase,
    ).toBe('expired');
  });

  it('rolls back the first planet, all deposits and observations if delivery of the second fails', async () => {
    const { docket } = await requestCharter(pool, b.id, draft(5, 'E'));
    // The draw of a world cannot be forecast, so the second insertion is refused by the database itself.
    await pool.query(`CREATE FUNCTION refuse_second_world() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.charter_id='${docket.id}' AND EXISTS (SELECT 1 FROM bodies WHERE charter_id=NEW.charter_id)
      THEN RAISE unique_violation; END IF; RETURN NEW; END $$`);
    await pool.query(
      'CREATE TRIGGER refuse_second_world BEFORE INSERT ON bodies FOR EACH ROW EXECUTE FUNCTION refuse_second_world()',
    );
    const counts = async () =>
      (
        await pool.query(
          `SELECT (SELECT count(*) FROM bodies) n,(SELECT count(*) FROM deposits) d,(SELECT count(*) FROM economic_observations) o`,
        )
      ).rows[0];
    const baseline = await counts();
    await expect(resolveCharter(pool, b.id, reviewedDocket(docket), 'confirm')).rejects.toMatchObject({
      code: '23505',
    });
    expect(await counts()).toEqual(baseline);
    expect((await listCharters(pool, b.id)).pending).toMatchObject({
      id: docket.id,
      phase: 'pending',
      worlds: [],
    });
    await pool.query('DROP TRIGGER refuse_second_world ON bodies; DROP FUNCTION refuse_second_world()');
    await resolveCharter(pool, b.id, reviewedDocket(docket), 'cancel');
  });
  it('delivers exactly one reviewed pack in a concurrent confirmation and publishes only the owner receipt', async () => {
    const input = draft(5, 'C');
    const { docket } = await requestCharter(pool, a.id, input);
    const initial = (await pool.query('SELECT x,y FROM bodies')).rows;
    const response = await Promise.all(
      Array.from({ length: 4 }, () => call(a, '/confirm', reviewedDocket(docket))),
    );
    for (const r of response) expect(r.statusCode, r.body.slice(0, 100)).toBe(200);
    const settled: CharterDocket = response[0]!.json().docket;
    expect(settled.phase).toBe('awarded');
    expect(settled.worlds).toHaveLength(5);
    for (const r of response) expect(r.json().docket).toEqual(settled);
    expect((await requestCharter(pool, a.id, input)).docket).toEqual(settled);
    expect(JSON.stringify(await listCharters(pool, b.id))).not.toContain(docket.id);
    const ids = settled.worlds.map((w) => w.id);
    expect(new Set(ids).size).toBe(5);
    const grants = await pool.query('SELECT * FROM bodies WHERE charter_id=$1', [docket.id]);
    expect(grants.rowCount).toBe(5);
    for (const world of settled.worlds) {
      const record = grants.rows.find((r) => r.id === world.id);
      expect(record).toMatchObject({
        owner_id: a.id,
        awaiting_founders: true,
        population: 0,
        colonized_at: null,
        is_starter: false,
        tiles: world.tiles,
        quality: world.grade,
      });
      expect(['A', 'B', 'C']).toContain(world.grade);
      for (const p of initial)
        expect(Math.hypot(p.x - world.x, p.y - world.y)).toBeGreaterThanOrEqual(CHARTER_MIN_PC);
      initial.push(world);
      const actual = rollCharterPlanet(record.seed, 'C');
      expect(world.drawnGrade).toBe(actual.drawnGrade);
      const amounts = Object.fromEntries(actual.planet.deposits.map((d) => [d.resource, d.initialT]));
      const stock = await pool.query('SELECT resource,amount_t,initial_t FROM deposits WHERE body_id=$1', [
        world.id,
      ]);
      expect(Object.fromEntries(stock.rows.map((x) => [x.resource, x.amount_t]))).toEqual(amounts);
      expect(stock.rows.every((row) => row.amount_t === row.initial_t)).toBe(true);
      const records = await pool.query(
        "SELECT evidence FROM economic_observations WHERE stream='registration' AND source_key=$1",
        [world.id],
      );
      expect(records.rows).toEqual([{ evidence: { deposits: amounts } }]);
    }
    for (const table of ['tech_unlocks', 'buildings', 'planet_stock']) {
      expect(
        (await pool.query('SELECT 1 FROM ' + table + ' WHERE body_id=ANY($1::uuid[])', [ids])).rowCount,
      ).toBe(0);
    }
    expect(
      (await pool.query('SELECT 1 FROM ships WHERE docked_body_id=ANY($1::uuid[])', [ids])).rowCount,
    ).toBe(0);
    const archive = (await call(a)).json();
    expect(archive.history[0]).toEqual(settled);
    expect(JSON.stringify(archive)).not.toMatch(/deposits|owner_id|seed|stat_rolls/);
    expect(
      (await app.inject({ method: 'GET', url: '/me', headers: headers(a) })).json().planets[0].id,
    ).toBe(a.home);
    const [first] = ids;
    const c = await pool.connect();
    try {
      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      const audit = await inspectCharters(c);
      expect(audit).toMatchObject({
        verdict: 'reconciled',
        worlds: { promised: 5, reconciled: 5 },
        reconstructed: 0,
        quantities: { residual: 0 },
      });
      expect(audit.quantities.granted).toBeGreaterThan(0);
      expect(JSON.stringify(audit)).not.toContain(first!);
      await c.query('UPDATE deposits SET amount_t=0 WHERE body_id=$1', [first]);
      expect(await inspectCharters(c)).toEqual(audit);
      await c.query('DELETE FROM deposits WHERE body_id=$1', [first]);
      expect((await inspectCharters(c)).verdict).toBe('rejected');
      await c.query(`UPDATE bodies SET owner_id=NULL,config='{"annihilated":true}' WHERE id=$1`, [first]);
      expect(await inspectCharters(c)).toEqual({ ...audit, reconstructed: 1 });
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
    await pool.query('UPDATE bodies SET owner_id=NULL,config=\'{"annihilated":true}\' WHERE id=$1', [
      first,
    ]);
    const renewed = await resolveCharter(pool, a.id, reviewedDocket(docket), 'confirm');
    expect(renewed.docket.worlds[0]).toMatchObject({ id: first, control: 'former' });
    expect(
      (await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [first])).rows[0].owner_id,
    ).toBeNull();
    await expect(resolveCharter(pool, a.id, reviewedDocket(docket), 'cancel')).rejects.toThrow();
  });
});
