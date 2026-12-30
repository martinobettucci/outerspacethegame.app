/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect, it } from 'vitest';
import { ANNOUNCEMENT_LIMIT } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';

/** Exercise the registered handlers in memory. The database suite separately
 * checks actual row ownership, competing signatures and persistent blocks. */
it.each([1, 3600])('checks announcement requests and private replies at ×%i', async speed => {
  const author = randomUUID(), visitor = randomUUID(), id = randomUUID();
  const draft = { kind: 'looking', good: 'ore', days: 3, amount: 0.125 };
  const path = '/exchange/announcements';
  const expires = new Date(Date.now() + 86400000);
  const privateRow = { ...draft, author_id: author, id, author: 'Aurora', expires_at: expires,
    seq: '90', x: 200, y: 450, body_id: randomUUID(), distance: 23, bearing: 4, reachable: true };
  const sqlSeen: string[] = [];
  let player = visitor, banned = true;
  const ping = randomUUID(), channel = randomUUID();
  const messages: unknown[][] = [];
  let invitation: { from_player: string; to_player: string; status: string; announcement: unknown } | undefined;
  const rows = (items: unknown[]) => ({ rows: items, rowCount: items.length });
  const client = {
    on() {}, removeListener() {}, release() {},
    async query(sql: string, values: unknown[] = []) {
      sqlSeen.push(sql);
      if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql)) return rows([]);
      if (sql.includes('FROM players WHERE id = ANY')) return rows([{ id: player }]);
      if (sql.includes('FROM hostilities')) return rows(banned ? [{}] : []);
      if (sql.includes('WITH voices AS')) return rows([{ levels: 0, extras: 0, pings: 0, shares: 0 }]);
      if (sql.includes("n.role='diplomat'") || sql.includes(' AS best FROM bodies')) return rows([]);
      if (sql.includes('count(*)')) return rows([{ open: player === author ? ANNOUNCEMENT_LIMIT : 0 }]);
      if (sql.includes('FROM pings WHERE from_player'))
        return rows(invitation?.status === 'sent' && invitation.from_player === values[0]
          ? [{ to_player: invitation.to_player, target_kind: 'announcement' }] : []);
      if (sql.startsWith('INSERT INTO pings')) {
        expect(values.slice(0, 5)).toEqual([visitor, author, null, 'announcement', 'Aurora']);
        invitation = { from_player: visitor, to_player: author, status: 'sent', announcement: values[5] };
        return rows([{ id: ping }]);
      }
      if (sql.includes('SELECT * FROM pings')) return rows(invitation ? [invitation] : []);
      if (sql.startsWith('UPDATE pings')) {
        expect(values).toEqual([ping, 'answered']);
        invitation!.status = 'answered';
        return rows([]);
      }
      if (sql.startsWith('INSERT INTO channels')) {
        expect(values).toEqual([author, visitor].sort());
        return rows([{ id: channel }]);
      }
      if (sql.startsWith('INSERT INTO messages')) {
        messages.push(values);
        return rows([]);
      }
      if (sql.startsWith('DELETE FROM market_announcements WHERE id=')) {
        expect(sql).toContain('author_id=$2');
        expect(values.slice(0, 2)).toEqual([id, visitor]);
        return rows([]);
      }
      if (sql.startsWith('DELETE FROM market_announcements WHERE author_id=')) return rows([]);
      if (sql.includes('FROM market_announcements')) return rows([privateRow]);
      throw new Error('Unexpected query');
    },
  };
  const pool = {
    connect: async () => client,
    query: async (sql: string) => {
      if (sql.includes('FROM sessions')) return rows([{ id: player }]);
      throw new Error('Unexpected session query');
    },
  } as unknown as pg.Pool;
  const app = await buildServer({ pool, config: loadConfig({ TIME_SCALE: String(speed) }) });
  const headers = { cookie: 'atg_session=fixture', 'x-atg-language': 'fr' };
  const send = (payload: object, url = path) => app.inject({ method: 'POST', url, headers, payload });
  try {
    expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    expect((await app.inject({ method: 'POST', url: path, payload: draft })).statusCode).toBe(401);
    for (const extra of [{ good: 'fake' }, { days: 2 }, { days: 12 }, { amount: 0 }, { position: [1, 2] }, { author }])
      expect((await send({ ...draft, ...extra })).statusCode).toBe(400);
    expect((await send(draft, path + '?direction=true')).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: path + '?position=true', headers })).statusCode).toBe(400);
    expect(sqlSeen).toHaveLength(0);
    const page = await app.inject({ method: 'GET', url: path, headers });
    expect(page.statusCode).toBe(200);
    expect(page.headers['cache-control']).toBe('private, no-store');
    expect(page.json()).toEqual({ serverTime: expect.any(String), open: 0, entries: [{
      id, author: 'Aurora', own: false, kind: 'looking', good: 'ore', amount: 0.125,
      expiresAt: expires.toISOString(), faction: null,
    }] });
    expect((await send({ id }, path + '/withdraw')).statusCode).toBe(404);
    const target = { id, kind: 'hail', target: 'announcement' };
    expect((await send({ ...target, author }, '/diplomacy/orders')).statusCode).toBe(400);
    expect((await send(target, '/diplomacy/orders?position=true')).statusCode).toBe(400);
    const blocked = await send(target, '/diplomacy/orders');
    expect(blocked.statusCode).toBe(403);
    expect(blocked.body).not.toContain(author);
    player = author;
    const sixth = await send(draft);
    expect(sixth.statusCode).toBe(409);
    expect(sixth.json().message).toContain('annonces');
    expect(sqlSeen.some(q => q.includes('INSERT INTO'))).toBe(false);

    banned = false;
    expect((await send(target, '/diplomacy/orders')).statusCode).toBe(409);
    player = visitor;
    const sent = await send(target, '/diplomacy/orders');
    expect(sent.statusCode).toBe(200);
    expect(sent.json()).toEqual({ ok: true, id: ping });
    const quote = { author: 'Aurora', good: 'ore', kind: 'looking', amount: 0.125, expiresAt: expires.toISOString() };
    expect(invitation?.announcement).toEqual(quote);
    expect(messages).toEqual([]);
    const awaiting = await app.inject({ method: 'GET', url: path, headers });
    expect(awaiting.json().entries[0]).toMatchObject({ id, hailAwaits: true });
    expect((await send(target, '/diplomacy/orders')).statusCode).toBe(409);
    const answer = () => send({}, '/pings/' + ping + '/pingback');
    expect((await answer()).statusCode).toBe(403);
    player = author;
    banned = true;
    expect((await answer()).statusCode).toBe(403);
    expect(messages).toEqual([]);
    banned = false;
    privateRow.expires_at = new Date(Date.now() - 1);
    expect((await answer()).json()).toEqual({ channelId: channel });
    expect(messages).toEqual([[channel, visitor, expect.stringContaining('Aurora'), quote]]);
    expect((await answer()).statusCode).toBe(409);
    player = visitor;
    expect((await send(target, '/diplomacy/orders')).statusCode).toBe(404);
    expect(messages).toHaveLength(1);
  } finally {
    await app.close();
  }
});
