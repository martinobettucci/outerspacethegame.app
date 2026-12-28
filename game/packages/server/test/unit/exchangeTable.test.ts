/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect, it } from 'vitest';
import { emptyResidents, EXCHANGE_MAX_T, TABLE_LINES, type TableLine } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { recordQuery, tableInput } from '../../src/api/exchangeTable.js';
import { loadConfig } from '../../src/config.js';
import { transmissions } from '../../src/services/comms.js';

const meeting = randomUUID(), ship = randomUUID(), id = randomUUID();
const stamp = { meeting, revision: 4 };
const people = { ...emptyResidents(), human: { children: 1, actives: 2, seniors: 0 } };
const lines: TableLine[] = [
  { kind: 'resource', ship, key: 'ore', tons: 2.5 }, { kind: 'item', ship, key: 'radar_1', count: 3 },
  { kind: 'unit', ship, id }, { kind: 'hull', ship, id: randomUUID() },
  { kind: 'people', ship, people }, { kind: 'character', id },
];
const order = { kind: 'offer', ...stamp, lines };

it('reads one line of each kind and no field that a captain could forge', () => {
  expect(tableInput.parse(order)).toEqual(order);
  expect(tableInput.parse({ kind: 'sit' })).toEqual({ kind: 'sit' });
  for (const kind of ['agree', 'retract', 'leave']) expect(tableInput.parse({ kind, ...stamp })).toEqual({ kind, ...stamp });
  for (const [i, line] of lines.entries())
    for (const extra of [{ owner: id }, { value: 1 }, { bar: null }, { kind: 'ship' }, { kind: 'governor' }])
      expect(tableInput.safeParse({ ...order, lines: [{ ...line, ...extra }] }).success, `${i} ${JSON.stringify(extra)}`).toBe(false);
  for (const patch of [{ revision: 0 }, { revision: 1.5 }, { revision: undefined }, { meeting: 'x' }, { player: id },
    { agreed: true }, { value: 9 }, { theirs: [] }, { lines: undefined }, { now: 1 }])
    expect(tableInput.safeParse({ ...order, ...patch }).success, JSON.stringify(patch)).toBe(false);
  for (const patch of [{ lines }, { both: true }, { revision: undefined }])
    expect(tableInput.safeParse({ kind: 'agree', ...stamp, ...patch }).success).toBe(false);
  expect(tableInput.safeParse({ kind: 'sit', at: 1 }).success).toBe(false);
  expect(tableInput.safeParse({ kind: 'attack', ...stamp }).success).toBe(false);
});

it('refuses quantities that no hold can have', () => {
  const one = (line: object) => tableInput.safeParse({ ...order, lines: [line] }).success;
  for (const tons of [0, -1, NaN, Infinity, '3', EXCHANGE_MAX_T * 2]) expect(one({ ...lines[0], tons })).toBe(false);
  for (const count of [0, -2, 1.5, '1', 1e9]) expect(one({ ...lines[1], count })).toBe(false);
  for (const human of [{ children: -1, actives: 0, seniors: 0 }, { children: 0.5, actives: 0, seniors: 0 }, { actives: 3 }])
    expect(one({ kind: 'people', ship, people: { ...people, human } })).toBe(false);
  expect(one({ kind: 'people', ship, people: { human: people.human } })).toBe(false);
  const many = (n: number) => ({ ...order, lines: Array.from({ length: n }, () => ({ kind: 'character', id: randomUUID() })) });
  expect(tableInput.safeParse(many(TABLE_LINES)).success).toBe(true);
  expect(tableInput.safeParse(many(TABLE_LINES + 1)).success).toBe(false);
  expect(tableInput.safeParse({ ...order, lines: [] }).success).toBe(true);
});

it('pages the records only with an identifier of the table of messages', () => {
  expect(recordQuery.parse({ before: '9223372036854775807' })).toBeTruthy();
  for (const before of ['0', '-1', '9223372036854775808', '1e4', ['1', '2']]) expect(recordQuery.safeParse({ before }).success).toBe(false);
  expect(recordQuery.safeParse({ player: id }).success).toBe(false);
});

it.each([1, 3600])('stops every bad request before it reads a hold at ×%i', async speed => {
  const player = randomUUID();
  let reads = 0;
  const pool = {
    connect: async () => { reads++; throw new Error('A bad request reached the service'); },
    query: async (sql: string) => {
      if (sql.includes('FROM sessions')) return { rows: [{ id: player }], rowCount: 1 };
      throw new Error('Unexpected query');
    },
  } as unknown as pg.Pool;
  const app = await buildServer({ pool, config: loadConfig({ TIME_SCALE: String(speed) }) });
  const headers = { cookie: 'atg_session=fixture' }, url = `/channels/${randomUUID()}/table`;
  const post = (payload: object, more = {}, path = url) =>
    app.inject({ method: 'POST', url: path, payload, headers: { ...headers, ...more } });
  try {
    expect((await app.inject({ method: 'POST', url, payload: order })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: url + '/records' })).statusCode).toBe(401);
    const stale = await post(order, { 'x-atg-viewer': randomUUID() });
    expect(stale.statusCode).toBe(403);
    expect(stale.headers['cache-control']).toBe('private, no-store');
    expect((await app.inject({ method: 'GET', url: url + '/records', headers: { ...headers, 'x-atg-viewer': randomUUID() } })).statusCode)
      .toBe(403);
    for (const [body, path] of [[{ ...order, player }, url], [order, url + '?as=' + randomUUID()], [order, '/channels/x/table'], [{}, url]] as const)
      expect((await post(body, {}, path)).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: url + '/records?before=0', headers })).statusCode).toBe(400);
    expect(reads).toBe(0);
  } finally { await app.close(); }
});

it('shows each captain the same exchange from their own seat', () => {
  const [a, b] = [randomUUID(), randomUUID()];
  const gave = { [a]: [{ kind: 'resource', key: 'ore', tons: 3 }], [b]: [{ kind: 'item', key: 'radar_1', count: 1 }] };
  const row = (viewer: string) => ({ id: 7, body: 'x', author_name: 'A', mine: true, created_at: new Date(0), viewer,
    exchange: { gave, value: { [a]: 12, [b]: 5 } } });
  expect(transmissions([row(a)])[0]!.exchange).toEqual({ given: gave[a], received: gave[b], givenValue: 12, receivedValue: 5 });
  expect(transmissions([row(b)])[0]!.exchange).toEqual({ given: gave[b], received: gave[a], givenValue: 5, receivedValue: 12 });
  expect(JSON.stringify(transmissions([row(a)]))).not.toContain(b);
  expect(transmissions([{ ...row(a), exchange: null }])[0]).not.toHaveProperty('exchange');
});
