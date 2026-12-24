/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import type { RecordService } from '../../src/api/gateway.js';
import { config } from '../../src/config.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
const received: Array<Parameters<RecordService>[0]> = [];
const marker = 'dummy-private-marker';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const headers = {
  'x-request-id': marker,
  'request-id': marker,
  authorization: 'Bearer ' + marker,
  cookie: 'atg_session=' + marker,
};
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({
    pool,
    config,
    record: (event) => {
      received.push(event);
    },
  });
});
afterAll(async () => {
  await app?.close();
  await pool.end();
});

it('links each concurrent registration to its own starter events, never to client ids', async () => {
  const signup = (suffix: string) =>
    app.inject({
      method: 'POST',
      url: '/auth/register?ref=' + marker,
      headers,
      payload: {
        email: marker + suffix + '@test.local',
        password: 'secret-' + marker,
        displayName: marker + suffix,
        politics: 'industrialist',
      },
    });
  const results = await Promise.all([signup('a'), signup('b')]);
  const ids = new Set<string>();
  for (const response of results) {
    expect(response.statusCode).toBe(201);
    const id = String(response.headers['x-request-id']);
    expect(id).toMatch(uuid);
    ids.add(id);
    const events = await pool.query(
      `SELECT id FROM events WHERE kind='pop_daily' AND payload->>'bodyId'=$1`,
      [response.json().starterPlanetId],
    );
    expect(events.rows).toHaveLength(1);
    const work = received.filter((r) => 'tag' in r && r.eventId === events.rows[0].id);
    expect(work).toEqual([{ tag: 'work.queued', requestId: id, eventId: events.rows[0].id }]);
    expect(received.filter((r) => 'event' in r && r.correlationId === id)).toEqual([
      expect.objectContaining({
        event: 'request_complete',
        method: 'POST',
        route: '/auth/register',
        resultClass: 'success',
      }),
    ]);
    expect(JSON.stringify(received)).not.toContain(response.json().playerId);
    expect(JSON.stringify(received)).not.toContain(response.json().starterPlanetId);
  }
  expect(ids.size).toBe(2);
  expect(JSON.stringify(received)).not.toContain(marker);
});

it.each([
  ['GET', '/fleet?' + marker, undefined, 401, '/fleet'],
  ['GET', '/channels/' + marker + '/messages', undefined, 401, '/channels/:id/messages'],
  ['GET', '/' + marker + '/unknown', undefined, 404, 'unmatched'],
  ['GET', '/channels/%ZZ' + marker + '/messages', undefined, 400, 'unmatched'],
  ['POST', '/auth/login', '{"' + marker, 400, '/auth/login'],
] as const)('limits diagnostics for %s %s', async (method, url, payload, expected, route) => {
  const before = received.length;
  const response = await app.inject({
    method,
    url,
    headers: payload ? { ...headers, 'content-type': 'application/json' } : headers,
    ...(payload ? { payload } : {}),
  });
  expect(response.statusCode).toBe(expected);
  const correlationId = response.headers['x-request-id'];
  expect(correlationId).toMatch(uuid);
  expect(response.body).not.toContain(marker);
  expect(received.slice(before)).toEqual([
    expect.objectContaining({ route, correlationId, resultClass: 'client_error' }),
  ]);
  expect(JSON.stringify(received)).not.toContain(marker);
});

it('separates liveness from database readiness and never exposes a dependency exception', async () => {
  const fault = vi
    .spyOn(pool, 'query')
    .mockRejectedValue(new Error('postgres://service:' + marker + '@private'));
  try {
    expect((await app.inject('/health')).statusCode).toBe(200);
    expect(fault).not.toHaveBeenCalled();
    const ready = await app.inject('/ready');
    expect(ready.statusCode).toBe(503);
    expect(ready.json()).toEqual({ status: 'not-ready', db: 'down' });
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'demo@test.local', password: marker },
    });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: 'internal_error' });
    expect(received.at(-1)).toMatchObject({
      resultClass: 'server_error',
      errorCategory: 'internal',
      correlationId: res.headers['x-request-id'],
    });
    expect(JSON.stringify(received)).not.toContain(marker);
  } finally {
    fault.mockRestore();
  }
});

it('a broken operator sink cannot prevent a command or disclose a detail', async () => {
  const other = await buildServer({
    pool,
    config,
    record: () => {
      throw Error(marker);
    },
  });
  try {
    const reply = await other.inject('/ready');
    expect(reply.statusCode).toBe(200);
    expect(reply.body).not.toContain(marker);
    expect(reply.headers['x-request-id']).toMatch(uuid);
  } finally {
    await other.close();
  }
});
