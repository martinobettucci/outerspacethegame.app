/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { randomUUID } from 'node:crypto';
import fastify from 'fastify';
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { bourseRules as rules } from '@atg/shared';
import { registerBourseRoutes } from '../../src/api/bourse.js';
import { optionFrom, optionRow } from '../../src/bourse/optionLedger.js';
import { deadline, orderFrom } from '../../src/bourse/storage.js';
import { config } from '../../src/config.js';

const bodyId = randomUUID(), player = randomUUID(), writer = randomUUID();
const optionId = randomUUID(), depot = { kind: 'world', bodyId: randomUUID() };
const reference = { bodyId, optionId, revision: 1 };
const write = { action: 'write', bodyId, kind: 'call', base: 'ore', quote: 'water',
  mT: 1000, strike: 2_000_000, premium: { resource: 'carbon', mT: 501 }, days: 7, depot };
const order = { bodyId, give: 'ore', get: 'water', mT: 1000, price: 2_000_000, hours: 24, depot };
const row = { id: optionId, body_id: bodyId, writer_id: writer, holder_id: player,
  kind: 'call', base: 'ore', quote: 'water', base_mt: '1000', quote_mt: '2000', strike: '2000000',
  premium_resource: 'carbon', premium_mt: '501', depot_body_id: depot.bodyId, bond_mt: '100',
  written_at: new Date(500), expires_at: new Date(1000), listed: true, revision: 3 };

describe('Strict term and option commands', () => {
  it('accepts only signed terms and sends no invented authority, timestamps or partial resales to a service', async () => {
    const app = fastify();
    const forbidden = vi.fn(() => { throw new Error('Unexpected database access'); });
    const service = vi.fn(async () => ({ accepted: true }));
    registerBourseRoutes(app, { query: forbidden, connect: forbidden } as unknown as pg.Pool,
      async () => ({ id: player }), service);
    const post = async (name: string, payload: object, status = 400) => {
      const res = await app.inject({ method: 'POST', url: '/bourse/' + name, payload });
      expect(res.statusCode, JSON.stringify(payload)).toBe(status);
      expect(res.headers['cache-control']).toBe('private, no-store');
    };
    try {
      for (const bad of [0, 7.5, '7', 21, null, [14]]) {
        await post('order', { ...order, termDays: bad });
        await post('option', { ...write, days: bad });
      }
      for (const suffix of ['07', '7.0', '21', '7&termDays=14', '1e1', '']) {
        for (const path of ['/' + bodyId + '/book?base=ore&quote=water', '/compare?give=water&get=ore&mT=500']) {
          const res = await app.inject({ method: 'GET', url: '/bourse' + path + '&termDays=' + suffix });
          expect(res.statusCode).toBe(400);
          expect(res.headers['cache-control']).toBe('private, no-store');
        }
      }
      await post('preview', { ...order, maturityAt: new Date().toISOString() });
      await post('order', { ...order, expectedMaturityAt: null });
      await post('order', { ...order, termDays: 7 });
      await post('preview', { ...order, termDays: 14 });
      await post('order', { ...order, termDays: 7, expectedMaturityAt: 1 });
      for (const patch of [{ playerId: player }, { writerId: player }, { holderId: writer }, { revision: 1 },
        { kind: 'short' }, { mT: 1 }, { strike: 0 }, { strike: '123' }, { strike: 2 ** 53 }, { premium: { mT: 100 } },
        { premium: { resource: 'cash', mT: 100 } }, { premium: { resource: 'ore', mT: 0 } },
        { depot: { kind: 'place' } }, { depot: { kind: 'title', bodyId } }, { expiresAt: new Date().toISOString() }]) {
        await post('option', { ...write, ...patch });
      }
      await post('option/preview', { ...reference, action: 'resell', premiumMt: 500, mT: 500 });
      await post('option', { ...reference, action: 'resell', premiumMt: 500, resource: 'ore' });
      await post('option', { ...reference, action: 'exercise', depot, strike: 10 });
      await post('option', { ...reference, action: 'exercise', depot, at: 1 });
      await post('option', { ...reference, action: 'exercise', depot, mT: 10 });
      await post('option', { ...reference, action: 'exercise' });
      await post('option', { ...reference, action: 'buy', depot, revision: 0 });
      await post('option', { ...reference, action: 'buy', depot, premiumMt: 1 });
      await post('option', { ...reference, action: 'cancel', depot });
      expect(service).not.toHaveBeenCalled();
      for (const termDays of rules.BOURSE_TERM_DAYS) {
        await post('order', { ...order, termDays, expectedMaturityAt: null }, 200);
        await post('preview', { ...order, termDays, expectedMaturityAt: new Date().toISOString() }, 200);
      }
      for (const name of ['option/preview', 'option']) {
        for (const payload of [write, { ...write, kind: 'put', depot: { kind: 'title' } },
          { ...reference, action: 'buy', depot }, { ...reference, action: 'resell', premiumMt: 42 },
          { ...reference, action: 'cancel' }, { ...reference, action: 'exercise', depot }]) {
          await post(name, payload, 200);
        }
      }
      expect(service).toHaveBeenCalledTimes(18);
      expect(forbidden).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it('renders only the viewer’s own cover and fails closed on a malformed stored obligation', () => {
    expect(optionRow(row, player, false)).toMatchObject({ holder: true, writer: false, resale: true, cover: null, revision: 3 });
    expect(optionRow({ ...row, holder_id: null }, writer, true)).toMatchObject({ writer: true, resale: false });
    expect(optionRow({ ...row, listed: false }, writer, true).resale).toBe(false);
    expect(optionRow(row, writer, true).cover).toEqual({ depot, lockedMt: 1000, bondMt: 100, resource: 'ore' });
    expect(optionRow(row, player, true).cover).toBeNull();
    const pending = { ...row, listed: false, exercise_at: new Date(750), exercise_depot_body_id: bodyId,
      house_id: player, exercise_bond_mt: '0' };
    expect(optionRow(pending, player, true).cover).toEqual({ depot: { kind: 'world', bodyId },
      lockedMt: 2000, bondMt: 0, resource: 'water' });
    expect(optionRow(pending, player, false).cover).toBeNull();
    expect(optionRow(pending, writer, true).cover?.depot).toEqual(depot);
    const publicText = JSON.stringify(optionRow(row, randomUUID(), false));
    for (const hidden of [writer, player, depot.bodyId, 'holderId', 'writerId']) expect(publicText).not.toContain(hidden);
    expect(() => optionFrom({ ...row, quote_mt: '1999' })).toThrow('Option cover mismatch');
    expect(() => optionFrom({ ...row, bond_mt: '0' })).toThrow('Option cover mismatch');
  });

  it.each([1, 3600])('preserves the unscaled absolute maturity independently of maker age at ×%i', (scale) => {
    const original = config.TIME_SCALE;
    try {
      config.TIME_SCALE = scale;
      const at = Date.UTC(2026, 11, 24), end = deadline(at, 24 * 14);
      const now = deadline(at, 4).getTime();
      const maker = orderFrom({ id: optionId, body_id: bodyId, player_id: writer, base: 'ore', quote: 'water',
        side: 'sell', open_mt: 500, price: 1_000_000, depot_body_id: depot.bodyId, hours: 24,
        placed_at: new Date(at), maturity_at: end }, now);
      expect(maker.maturityMs).toBe(end.getTime());
      expect(rules.bourseBook(maker, [maker], null, now).asks).toHaveLength(1);
      expect(rules.bourseBook({ ...maker, maturityMs: null }, [maker], null, now).asks).toHaveLength(0);
    } finally { config.TIME_SCALE = original; }
  });
});
