/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect, it } from 'vitest';
import { ALL_RESOURCE_IDS, EXCHANGE_MAX_T, refusals } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { rescueInput } from '../../src/api/exchangeTable.js';
import { loadConfig } from '../../src/config.js';
import { availableOffer, minimumRescue, rescueBill, rescueStock } from '../../src/services/rescuePrice.js';
import { balancedRates } from '../../src/services/fairValue.js';

const visit = randomUUID(), ticket = randomUUID();
const one = { key: 'ore', tons: 1 };
const offer = { kind: 'offer', visit, lines: [one] };
const agree = { kind: 'agree', visit, ticket, confirmed: true };

it('takes a single mass in whole grams per good and only a confirmed ticket', () => {
  for (const order of [{ kind: 'call' }, { kind: 'leave', visit }, offer, { ...offer, lines: [] }, agree])
    expect(rescueInput.parse(order)).toEqual(order);
  const all = ALL_RESOURCE_IDS.map((key, i) => ({ key, tons: i ? EXCHANGE_MAX_T : 1e-6 }));
  expect(rescueInput.parse({ ...offer, lines: all })).toEqual({ ...offer, lines: all });
  const bad = (order: object) => expect(rescueInput.safeParse(order).success).toBe(false);
  for (const tons of [0, -1, 0.00000099, 0.0000011, 1.0000001, NaN, Infinity, '1', EXCHANGE_MAX_T + 1])
    bad({ ...offer, lines: [{ ...one, tons }] });
  for (const key of ['constructor', '__proto__', 'people', 'ship', 'ORE', '']) bad({ ...offer, lines: [{ ...one, key }] });
  for (const lines of [[one, one], [...all, one], [{ ...one, value: 1 }], [{ ...one, bodyId: randomUUID() }]])
    bad({ ...offer, lines });
  for (const patch of [{ player: ticket }, { price: 0 }, { count: 200 }, { paid: [] }, { visit: 'x' },
    { ticket: undefined }, { at: 1 }, { confirmed: false }, { confirmed: undefined }, { confirmed: 'yes' }])
    bad({ ...agree, ...patch });
});

it('suggests a payable example and always rounds the available stock down', () => {
  expect(rescueStock({ oxygen: 1e-8, food_2: 1.23456789, ore: EXCHANGE_MAX_T + 1, water: 0 }))
    .toEqual({ food_2: 1.234567, ore: EXCHANGE_MAX_T });
  const limits = [{ key: 'ore' as const, tons: 12 }, { key: 'water' as const, tons: 1 }];
  expect(availableOffer(limits, { ore: 3.78041399, water: 1e-8 })).toEqual([{ key: 'ore', tons: 3.780413 }]);
  expect(availableOffer(limits, { ore: 3.780414, water: 1.11 })).toEqual([{ key: 'ore', tons: 3.780414 }, limits[1]]);
  const rates = balancedRates({});
  const example = minimumRescue(rates, { ore: 1, food_2: 1 });
  expect(example.key).toBe('food_2');
  expect(rescueBill(rates, [example]).count).toBe(4);
  expect(minimumRescue(rates, {}).key).toBe('ore');
});

it.each([1, 3600])('checks session, viewer, URL and signed fields before the first transaction at ×%i', async speed => {
  let reads = 0;
  const player = randomUUID();
  const pool = {
    connect: async () => { reads++; throw new Error('Rejected order reached a world'); },
    query: async (sql: string) => {
      if (sql.includes('FROM sessions')) return { rows: [{ id: player }], rowCount: 1 };
      throw new Error('Unexpected query');
    },
  } as unknown as pg.Pool;
  const app = await buildServer({ pool, config: loadConfig({ TIME_SCALE: String(speed) }) });
  const url = `/planets/${randomUUID()}/rescue`;
  const post = (payload: object, path = url, viewer = player) => app.inject({ method: 'POST', url: path,
    payload, headers: { cookie: 'atg_session=fixture', 'x-atg-viewer': viewer } });
  try {
    expect((await app.inject({ method: 'POST', url, payload: agree })).statusCode).toBe(401);
    const stale = await post(agree, url, randomUUID());
    expect(stale.statusCode).toBe(403);
    expect(stale.headers['cache-control']).toBe('private, no-store');
    expect((await post(agree, url + '?player=' + player)).statusCode).toBe(400);
    expect((await post(offer, '/planets/bad/rescue')).statusCode).toBe(400);
    for (const body of [{ ...agree, confirmed: false }, { ...offer, lines: [one, one] },
      { kind: 'call', captain: player }, { ...agree, rate: 1 }, { ...offer, people: 1 }])
      expect((await post(body)).statusCode).toBe(400);
    expect(reads).toBe(0);
  } finally { await app.close(); }
});

/** A read-only transaction fixture. A refusal must happen before any
 * write, even on a well-formed agreement with a previously valid ticket. */
it.each([1, 3600])('denies the actual order before payment at ×%i', async speed => {
  const player = randomUUID(), id = randomUUID(), today = new Date();
  const paid = [{ key: 'ore', tons: 3.780414 }];
  const world = { id, owner_id: player, population: 54, pop_children: 0, pop_seniors: 0, climate: 'hot',
    peoples: { forged: { actives: 54 } }, rescue_loss: true, awaiting_founders: false,
    rescue_visit: { id: visit, until: +today + 600_000, quote: { ticket, lines: paid, count: 4, paid,
      warnings: {}, crowded: false, homeless: true, asOfMs: +today } } };
  let actor = randomUUID(), fighting = false, closed = false, last: Date | null = null;
  let stockReads = 0, rollbacks = 0;
  const rows = (items: unknown[] = []) => ({ rows: items, rowCount: items.length });
  const client = {
    on() {}, removeListener() {}, release() {},
    async query(q: string | { name: string }, args: unknown[] = []) {
      if (typeof q !== 'string') {
        expect(q.name).toBe('lock_ground');
        return rows([{ id, world: true }]);
      }
      if (q === 'ROLLBACK') { rollbacks++; return rows(); }
      if (/^(BEGIN|SAVEPOINT|RELEASE SAVEPOINT|SELECT pg_advisory|SELECT set_config)/.test(q)) return rows();
      if (q.startsWith('SELECT rescue_at FROM players')) {
        expect(args[0]).toBe(actor);
        expect(q).toContain('FOR UPDATE');
        return rows([{ rescue_at: last }]);
      }
      if (q.startsWith('SELECT id FROM bodies') && q.includes('FOR UPDATE')) return rows([{ id }]);
      if (q.includes('rescue_visit FROM bodies')) { expect(args[0]).toBe(id); return rows([world]); }
      if (q.includes('FROM custody_receipts')) return rows(closed ? [{ phase: 'sealed' }] : []);
      if (q.includes('FROM combat_engagements')) return rows(fighting ? [{}] : []);
      if (q.includes('FROM works')) return rows();
      if (q.includes('FROM census_snapshots')) return rows([{ totals: Object.fromEntries(
        ALL_RESOURCE_IDS.map(k => [k, { totalT: 10 }])) }]);
      if (q.includes('FROM planet_stock')) {
        expect(q).toContain('FOR UPDATE');
        stockReads++;
        return rows([{ body_id: id, resource: 'ore', amount_t: 3.780413, rate_t_per_day: 0, as_of: today }]);
      }
      throw Error('A refused rescue must not move any goods, residents, dates or tickets.');
    },
  };
  const pool = { connect: async () => client, query: async (sql: string) => {
    if (sql.includes('FROM sessions')) return rows([{ id: actor }]);
    throw Error('Unexpected public query');
  } } as unknown as pg.Pool;
  const app = await buildServer({ pool, config: loadConfig({ TIME_SCALE: String(speed) }) });
  let attempts = 0;
  const deny = async (reason: keyof typeof refusals.notices, status = 409, payload: object = agree) => {
    const lang = speed === 1 ? 'en' : 'fr';
    const result = await app.inject({ method: 'POST', url: '/planets/' + id + '/rescue', payload,
      headers: { cookie: 'atg_session=fixture', 'x-atg-language': lang, 'x-atg-viewer': actor } });
    expect(result.statusCode, result.body).toBe(status);
    const notice = refusals.notices[reason];
    if (typeof notice === 'function') throw Error('Expected a plain refusal.');
    expect(result.json()).toMatchObject({ message: notice[lang], detail: { key: notice.key } });
    expect(result.headers['cache-control']).toBe('private, no-store');
    expect(rollbacks).toBe(++attempts);
  };
  try {
    await deny('planetNotYours', 403, { kind: 'call' });
    await deny('planetNotYours', 403);
    actor = player;
    world.population += 0.001;
    await deny('rescueUnavailable');
    world.population = 54;
    world.rescue_loss = false;
    await deny('rescueUnavailable');
    world.rescue_loss = true;
    last = today;
    await deny('rescueWaiting', 409, { kind: 'call' });
    await deny('rescueWaiting');
    last = null;
    fighting = true;
    await deny('rescueUnavailable');
    fighting = false;
    closed = true;
    await deny('rescueUnavailable');
    closed = false;
    await deny('rescueChanged', 409, { ...agree, ticket: randomUUID() });
    await deny('rescueGone', 409, { ...agree, visit: randomUUID() });
    expect(stockReads).toBe(0);
    await deny('rescueChanged'); // The stock is now a gram below the signed price.
    expect(stockReads).toBe(1);
  } finally { await app.close(); }
});
