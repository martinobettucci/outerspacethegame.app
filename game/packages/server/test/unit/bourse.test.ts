/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8,10 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import fastify from 'fastify';
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { bourseRules as rules } from '@atg/shared';
import { registerBourseRoutes } from '../../src/api/bourse.js';
import { buildServer } from '../../src/api/server.js';
import { postFills } from '../../src/bourse/ledger.js';
import { deadline, milli, orderFrom, tonnes } from '../../src/bourse/storage.js';
import { config, loadConfig } from '../../src/config.js';
import { baseHandlers } from '../../src/sim/handlers.js';

const bodyId = randomUUID();
const reads = ['', '/compare?give=water&get=ore&mT=500', `/${bodyId}/book?base=ore&quote=water`];
const writes = ['place', 'share', 'preview', 'order', 'option', 'option/preview', 'cancel', 'withdraw', 'load',
  'deliver', 'seal', 'offer', 'unoffer', 'accept'];
const blocked = () => {
  const operation = vi.fn(() => { throw new Error('Unexpected database access'); });
  const pool = { query: operation, connect: operation } as unknown as pg.Pool;
  return { pool, operation };
};

describe('Private exchange routes', () => {
  it('registers the whole wire contract behind session resolution, including error responses', async () => {
    const { pool, operation } = blocked();
    const app = await buildServer({ pool, config: loadConfig({}) });
    try {
      for (const suffix of [...reads, ...writes.map((w) => '/' + w)]) {
        const url = '/bourse' + suffix;
        const result = await app.inject(reads.includes(suffix)
          ? { method: 'GET', url } : { method: 'POST', url, payload: {} });
        expect(result.statusCode, url).toBe(401);
        expect(result.headers['cache-control']).toBe('private, no-store');
      }
      const invalid = await app.inject({
        method: 'POST', url: '/bourse/preview', payload: '{', headers: { 'content-type': 'application/json' },
      });
      expect(invalid.statusCode).toBe(400);
      expect(invalid.headers['cache-control']).toBe('private, no-store');
      expect(operation).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('rejects forged identities, numeric coercion and out-of-contract fields before invoking a service', async () => {
    const { pool, operation } = blocked();
    const app = fastify();
    const player = randomUUID();
    const service = vi.fn(async () => ({}));
    registerBourseRoutes(app, pool, async () => ({ id: player }), service);
    const order = { bodyId, give: 'water', get: 'ore', price: 2500000, mT: 1000, hours: 24,
      depot: { kind: 'world', bodyId } };
    try {
      for (const url of ['/bourse?playerId=' + player, '/bourse/compare?give=ore&get=water&mT=1e3',
        '/bourse/compare?give=ore&get=water&mT=01', '/bourse/compare?give=ore&get=water&mT=100&mT=200',
        `/bourse/${bodyId}/book?base=ore&quote=prototype`]) {
        const result = await app.inject({ method: 'GET', url });
        expect(result.statusCode, url).toBe(400);
      }
      const forged = [
        { depot: { kind: 'place' } }, { depot: { kind: 'title', bodyId } }, { playerId: player },
        { mT: '123' }, { mT: -1 }, { mT: 0 }, { price: 1.5 }, { price: 2 ** 53 }, { hours: 48 },
        { now: 0 }, { receipt: {} }, { feeBp: 0 }, { give: 'not_a_resource' }, { fills: [] },
      ];
      for (const patch of forged) {
        const result = await app.inject({ method: 'POST', url: '/bourse/order', payload: { ...order, ...patch } });
        expect(result.statusCode, JSON.stringify(patch)).toBe(400);
        expect(result.headers['cache-control']).toBe('private, no-store');
      }
      for (const name of writes) {
        const result = await app.inject({ method: 'POST', url: '/bourse/' + name, payload: { playerId: player } });
        expect(result.statusCode, name).toBe(400);
      }
      expect(service).not.toHaveBeenCalled();
      expect(operation).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});

describe('Stock and game clock adapters', () => {
  it('keeps sub-mT leftovers outside custody and never spends more than the store contains', () => {
    const values = [0, 0.000999999, 1.001, 8.009, 1000000, 18.9, 0.1 + 0.2];
    for (let n = 1; n <= 20000; n++) {
      const t = n / 1000;
      values.push(t, t - Number.EPSILON * t, t + 0.00099999999);
      if (milli(t) !== n) throw new Error(`Lost an exact mT at ${n}`);
    }
    for (const t of values) {
      const spendable = milli(t);
      if (tonnes(spendable) > t || tonnes(spendable + 1) <= t) throw new Error(`Incorrect stock boundary at ${t}`);
    }
    expect(milli(1.001)).toBe(1001);
  });

  it.each([1, 3600])('preserves the exclusive expiry and oldest maker after database conversion at ×%i', (scale) => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = scale;
      const row = { player_id: 'seller', body_id: 'book', base: 'ore', quote: 'water', side: 'sell',
        hours: 24, open_mt: '500', price: '2000000', placed_at: new Date(1_790_000_000_000), depot_body_id: 'source' };
      const expires = deadline(row.placed_at.getTime(), row.hours).getTime();
      expect(expires - row.placed_at.getTime()).toBe(86_400_000 / scale);
      const old = orderFrom({ ...row, id: 'z' }, expires - 1);
      const newer = orderFrom({ ...row, id: 'a', placed_at: new Date(row.placed_at.getTime() + 1) }, expires - 1);
      const buy: rules.BourseOrder = { ...old, side: 'buy', id: 'incoming', placedAtMs: expires - 1,
        duration: 'immediate', playerId: 'owner', depot: { kind: 'place' } };
      const crossing = rules.matchBourseOrder(buy, [newer, old], 'owner');
      expect(crossing).toMatchObject({ ok: true, fills: [{ restingOrderId: 'z', baseMt: 500 }] });
      const stale = orderFrom({ ...row, id: 'z' }, expires);
      expect(rules.matchBourseOrder({ ...buy, placedAtMs: expires }, [stale], 'owner'))
        .toMatchObject({ ok: true, fills: [] });
      const handlers = baseHandlers(scale);
      for (const kind of ['bourse_expiry', 'bourse_delivery', 'bourse_load_window',
        'bourse_maturity', 'bourse_exercise', 'bourse_option_expiry'] as const) {
        expect(handlers[kind]).toBeTypeOf('function');
      }
    } finally {
      config.TIME_SCALE = original;
    }
  });

  it('ignores obsolete event payloads before sending malformed UUIDs to the worker transaction', async () => {
    const { pool, operation } = blocked();
    const handlers = baseHandlers(config.TIME_SCALE);
    for (const kind of ['bourse_expiry', 'bourse_delivery', 'bourse_load_window',
      'bourse_maturity', 'bourse_exercise', 'bourse_option_expiry'] as const) {
      const handle = handlers[kind]!;
      const payload = { orderId: 'stale', tripId: 'broken', shipId: randomUUID(), bodyId: 'hidden',
        optionId: 'old', exerciseId: randomUUID(), maturityMs: -1 };
      await handle(pool as unknown as pg.PoolClient, { id: '1', kind, payload, dueAt: new Date() });
      await handle(pool as unknown as pg.PoolClient, { id: '2', kind, payload: {}, dueAt: new Date() });
    }
    expect(operation).not.toHaveBeenCalled();
  });

  it('posts the complete batch when a maker pays from both a world and a pledged title', () => {
    const row = { player_id: 'seller', body_id: 'place', side: 'sell', open_mt: '500',
      base: 'ore', quote: 'water', price: '2000000', hours: 24, placed_at: new Date(50000) };
    const a = orderFrom({ ...row, id: 'a', depot_body_id: 'remote' }, 50000);
    const b = orderFrom({ ...row, id: 'b', depot_body_id: null }, 50000);
    const c = orderFrom({ ...row, id: 'c', player_id: 'owner', depot_body_id: 'place',
      side: 'buy', open_mt: '1000' }, 50000);
    const cross = rules.matchBourseOrder(c, [a, b], 'owner');
    if (!cross.ok) throw new Error(cross.code);
    const base: rules.BourseLedger = { placeId: 'place', resource: 'ore', maturityMs: null, vaultMt: 500,
      titles: [{ id: 'first', playerId: 'seller', atMs: 30000, amountMt: 500 }], liens: [] };
    const quote: rules.BourseLedger = { ...base, resource: 'water', vaultMt: 0, titles: [] };
    const result = postFills(base, quote, cross.fills);
    expect(result.base.ledger.liens).toMatchObject([{ playerId: 'seller', amountMt: 500, bondMt: 50 }]);
    expect(rules.boursePosition(result.base.ledger, 'owner')).toBe(1000);
    expect(result.quote.ledger.vaultMt).toBe(2000);
    expect(base.titles[0]?.amountMt).toBe(500);
  });
});
