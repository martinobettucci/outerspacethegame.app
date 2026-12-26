/** @verifies docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §16 | docs/OPTIONAL_SERVICES.md §§5.1/5.5 | docs/DAT.md §14.108 | docs/SCHEMA.md §081 */
/**
 * A purchase is a draw, never a choice. Every request goes to the API as a
 * buyer's browser or script would send it; only the database is read around it.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { reviewedDocket, type CharterDocket, type NewCharter } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { rollCharterPlanet } from '../../src/gen/rolls.js';
import { resolveCharter } from '../../src/services/charters.js';
import { createTestPool } from './helpers.js';
import { LOCAL_STACK_MARK } from './reservation.js';

const settings = { ...loadConfig(), ATG_LOCAL_REGISTRY: true, DATABASE_URL: LOCAL_STACK_MARK };
const root = '/registry/charters';
type Buyer = { id: string; cookie: string };
let app: FastifyInstance, pool: pg.Pool, buyer: Buyer, universe: string;

async function register(tag: string): Promise<Buyer> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email: tag + '@atg.local', displayName: tag, password: 'Deck-issued-43', politics: 'industrialist' },
  });
  expect(res.statusCode).toBe(201);
  const raw = res.headers['set-cookie'];
  return { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!, id: res.json().playerId };
}
const call = (suffix = '', payload?: Record<string, unknown>) =>
  app.inject({
    method: payload ? 'POST' : 'GET',
    url: root + suffix,
    headers: { 'x-atg-viewer': buyer.id, origin: settings.CLIENT_ORIGIN, cookie: buyer.cookie },
    payload,
  });
const draft = (worlds: 1 | 5 = 1, minimumGrade: NewCharter['minimumGrade'] = null): NewCharter => ({
  worlds,
  minimumGrade,
  requestId: randomUUID(),
});
const quote = async (input = draft()): Promise<CharterDocket> => {
  const res = await call('/quote', input);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().docket;
};
/** Everything that a draw writes. */
const written = async () =>
  (
    await pool.query(
      `SELECT (SELECT count(*) FROM bodies)::int AS bodies,(SELECT count(*) FROM deposits)::int AS deposits,
        (SELECT count(*) FROM economic_observations WHERE stream='registration')::int AS registrations`,
    )
  ).rows[0];
const delivered = async (docket: string) =>
  (
    await pool.query(
      `SELECT b.id,b.seed,b.size,b.climate,b.quality,b.tiles,
        (SELECT jsonb_object_agg(resource,initial_t) FROM deposits WHERE body_id=b.id) AS deposits
       FROM bodies b WHERE b.charter_id=$1 ORDER BY b.id`,
      [docket],
    )
  ).rows;
const stocks = (rows: { deposits: unknown }[]) => rows.map((r) => JSON.stringify(r.deposits)).sort();

/** Names of the facts of a world. None of them may reach a buyer before delivery. */
const WORLD_FACTS = /^(size|sizes|tiles|climate|grade|drawnGrade|deposits?|tonnes?|amounts?|ranges?|low|high|initialT|amountT|seed|x|y)$/i;
/** Every fact of a world found in an answer, and every world listed in it. */
function worldFacts(value: unknown, path = ''): string[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => [
    ...(WORLD_FACTS.test(key) || (key === 'worlds' && Array.isArray(child) && child.length) ? [path + key] : []),
    ...worldFacts(child, path + key + '.'),
  ]);
}

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
  buyer = await register('Gambler');
  universe = (await pool.query('SELECT universe FROM observation_origin')).rows[0].universe;
});
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('A purchase is a draw, never a choice', () => {
  it('writes no world and tells nothing of one before the confirmation', async () => {
    const before = await written();
    const answers = [await call()];
    const input = draft(5, 'D');
    answers.push(await call('/quote', input));
    const docket: CharterDocket = answers[1]!.json().docket;
    answers.push(await call(), await call('/quote', input));
    for (const answer of answers) {
      expect(answer.statusCode, answer.body).toBe(200);
      expect(worldFacts(answer.json())).toEqual([]);
      expect(answer.body).not.toContain(':deed:');
    }
    expect(docket).toMatchObject({ phase: 'pending', worlds: [], origin: null });
    expect(await written()).toEqual(before);
    const { rows } = await pool.query('SELECT * FROM world_charters WHERE id=$1', [docket.id]);
    expect(worldFacts(rows[0])).toEqual([]);
    expect((await call('/cancel', reviewedDocket(docket))).statusCode).toBe(200);
  });

  it('draws at the confirmation, from nothing that exists before the payment', async () => {
    const docket = await quote(draft(5));
    const share = docket.quote.depositPercent;
    // The buyer holds the number of the docket, and the universe has one constant identifier.
    const known = universe + ':deed:' + docket.id;
    const forecast = Array.from({ length: 5 }, (_, i) =>
      rollCharterPlanet(known + ':planet:' + i, null, share).planet,
    );
    expect((await call('/confirm', reviewedDocket(docket))).statusCode).toBe(200);
    const worlds = await delivered(docket.id);
    expect(worlds).toHaveLength(5);
    for (const [i] of forecast.entries())
      expect(worlds.map((w) => w.seed)).not.toContain(known + ':planet:' + i);
    expect(stocks(worlds)).not.toEqual(
      stocks(
        forecast.map((p) => ({ deposits: Object.fromEntries(p.deposits.map((d) => [d.resource, d.initialT])) })),
      ),
    );
  });

  it('draws anew for the same docket, so the docket does not decide the world', async () => {
    const docket = await quote(draft(5));
    const at = docket.createdMs + 1000;
    await resolveCharter(pool, buyer.id, reviewedDocket(docket), 'confirm', at);
    const first = await delivered(docket.id);
    // No command can do this: the test removes the delivery by hand and pays the same docket again.
    const ids = first.map((w) => w.id);
    await pool.query("DELETE FROM economic_observations WHERE stream='registration' AND source_key=ANY($1::text[])", [ids]);
    await pool.query('DELETE FROM deposits WHERE body_id=ANY($1::uuid[])', [ids]);
    await pool.query('DELETE FROM bodies WHERE id=ANY($1::uuid[])', [ids]);
    await pool.query(
      `UPDATE world_charters SET phase='pending',event_id=NULL,ended_ms=NULL,centroid=NULL,results='[]' WHERE id=$1`,
      [docket.id],
    );
    await resolveCharter(pool, buyer.id, reviewedDocket(docket), 'confirm', at);
    const second = await delivered(docket.id);
    expect(second).toHaveLength(5);
    expect(stocks(second)).not.toEqual(stocks(first));
    for (const { seed } of second) expect(first.map((w) => w.seed)).not.toContain(seed);
  });

  it('is drawn once, and cannot be refused, exchanged or returned', async () => {
    const input = draft();
    const docket = await quote(input);
    const reviewed = reviewedDocket(docket);
    const answers = await Promise.all(Array.from({ length: 3 }, () => call('/confirm', reviewed)));
    for (const answer of answers) expect(answer.statusCode, answer.body).toBe(200);
    const settled: CharterDocket = answers[0]!.json().docket;
    expect(settled.phase).toBe('awarded');
    for (const answer of answers) expect(answer.json().docket).toEqual(settled);
    const worlds = await delivered(docket.id);
    expect(worlds).toHaveLength(1);
    const after = await written();

    expect((await call('/cancel', reviewed)).statusCode).toBe(409);
    expect((await call('/confirm', reviewed)).json().docket).toEqual(settled);
    // The same request of a quote answers with the same docket, never with a new draw.
    expect((await call('/quote', input)).json().docket).toEqual(settled);
    for (const suffix of ['/refund', '/return', '/exchange', '/redraw', '/reroll'])
      expect((await call(suffix, reviewed)).statusCode, suffix).toBe(404);
    expect(await delivered(docket.id)).toEqual(worlds);
    expect(await written()).toEqual(after);
  });

  it('gives nothing to choose from to whoever abandons dockets and opens others', async () => {
    const before = await written();
    const abandoned: CharterDocket[] = [];
    for (let i = 0; i < 3; i++) {
      const docket = await quote();
      const cancelled = await call('/cancel', reviewedDocket(docket));
      expect(cancelled.statusCode).toBe(200);
      expect(worldFacts(cancelled.json())).toEqual([]);
      abandoned.push(docket);
    }
    const lapsed = await quote();
    await pool.query(
      'UPDATE world_charters SET created_ms=created_ms-9000000, expires_ms=expires_ms-9000000 WHERE id=$1',
      [lapsed.id],
    );
    const late = await call('/confirm', reviewedDocket(lapsed));
    expect(late.json().docket).toMatchObject({ phase: 'expired', worlds: [] });
    expect(worldFacts(late.json())).toEqual([]);
    for (const docket of abandoned)
      expect((await call('/confirm', reviewedDocket(docket))).statusCode).toBe(409);
    expect(await written()).toEqual(before);
    // What a new docket offers is what the abandoned ones offered: price and odds, nothing else.
    const next = await quote();
    expect(next.quote).toEqual(abandoned[0]!.quote);
    expect((await call('/cancel', reviewedDocket(next))).statusCode).toBe(200);
  });
});
