/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 */
/**
 * The ledger of a Crusader on a real database: its owner reads it from the
 * fleet, and another captain receives nothing of it by direct request.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

describe('the ledger of a Crusader', () => {
  it('goes to the owner alone, by direct request', async () => {
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const join = async (displayName: string) => {
        const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
          displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'militarist' } });
        const raw = made.headers['set-cookie'];
        return { id: made.json().playerId as string, headers: { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! } };
      };
      const owner = await join('Keeper'), stranger = await join('Stranger');
      const { rows: [ark] } = await pool.query<{ id: string }>(
        `INSERT INTO ships (owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,crusader_pop,crusader_infra,cargo,accessories)
         VALUES ($1,'combat','l','Ledger Ark',0,0,'idle','{"cold":400}','cold','{"water":100,"oxygen":100,"food_1":100}',
           '{"children":100,"actives":300,"seniors":100}','{"residential":3}','{}','[]') RETURNING id`, [owner.id]);
      await pool.query("INSERT INTO events(due_at,kind,payload) VALUES(now()+interval '1 second','crusader_daily',$1)",
        [JSON.stringify({ shipId: ark!.id })]);
      const own = await app.inject({ method: 'GET', url: '/fleet', headers: owner.headers });
      expect(own.statusCode).toBe(200);
      const read = own.json().ships.find((s: { id: string }) => s.id === ark!.id);
      expect(read.crusader.ledger.water.used[0].tPerDay).toBeGreaterThan(0);
      expect(read.crusader.shift).toEqual({ human: 300, forged: 0, vess: 0 });
      expect(read.crusader.forgedCensus).toEqual({ actives: 0, seniors: 0, worn: 0 });
      const stored = await pool.query('SELECT crusader_stock FROM ships WHERE id=$1', [ark!.id]);
      expect(stored.rows[0].crusader_stock).toEqual({ water: 100, oxygen: 100, food_1: 100 });

      const anonymous = await app.inject({ method: 'GET', url: '/fleet' });
      expect(anonymous.statusCode).toBe(401);
      expect(anonymous.body).not.toContain('tPerDay');
      expect(anonymous.body).not.toContain('"shift"');
      expect(anonymous.body).not.toContain('"forgedCensus"');
      for (const url of ['/fleet', '/galaxy', '/me', '/combat']) {
        const res = await app.inject({ method: 'GET', url, headers: stranger.headers });
        expect(res.statusCode, url).toBe(200);
        for (const word of ['"ledger"', '"forgedCensus"', 'tPerDay', ark!.id + '","hullCategory']) expect(res.body, url).not.toContain(word);
        // No census by people, regardless of the ordering of the JSON fields.
        expect(res.body, url).not.toMatch(/"shift"\s*:\s*\{[^{}]*"(human|vess|forged)"\s*:/);
        if (url === '/fleet') expect(res.body).not.toContain(ark!.id);
      }
      // A change of command takes effect on the very next fleet reading.
      await pool.query('UPDATE ships SET owner_id=$1 WHERE id=$2', [stranger.id, ark!.id]);
      for (const captain of [owner, stranger]) {
        const res = await app.inject({ method: 'GET', url: '/fleet', headers: captain.headers });
        expect(res.statusCode).toBe(200);
        const row = res.json().ships.find((s: { id: string }) => s.id === ark!.id);
        if (captain === owner) {
          expect(row).toBeUndefined();
          expect(res.body).not.toContain('"shift"');
        } else expect(row.crusader.shift).toEqual(read.crusader.shift);
      }
    } finally { await app.close(); }
  });
});
