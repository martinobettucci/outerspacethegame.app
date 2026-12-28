/** @verifies docs/BACKLOG.md#O6-92 | docs/SCHEMA.md §159 | docs/DAT.md §14.178 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('gives a path of its own to every function a CHECK calls that names another one', async () => {
  const { rows } = await pool.query<{ name: string; path: boolean }>(`
    WITH ours AS (
      SELECT p.proname AS name, p.prosrc AS body, p.proconfig::text LIKE '%search_path=%' AS path FROM pg_proc p
       WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'
         AND NOT EXISTS (SELECT FROM pg_depend d
           WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
    )
    SELECT f.name, coalesce(f.path, false) AS path FROM ours f
     WHERE EXISTS (SELECT FROM pg_constraint c
         WHERE c.contype = 'c' AND pg_get_constraintdef(c.oid) ~ ('\\y' || f.name || '\\('))
       AND EXISTS (SELECT FROM ours o WHERE o.name <> f.name AND f.body ~ ('\\y' || o.name || '\\('))`);
  expect(rows.filter((f) => !f.path).map((f) => f.name)).toEqual([]);
  expect(rows.map((f) => f.name)).toEqual(
    expect.arrayContaining(['trades_fit', 'ground_party_size', 'ground_valid_order']));
});

it('answers the same with an empty path', async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL search_path = ''");
    const { rows } = await client.query(`
      SELECT 
        public.trades_fit('{"active":{"engineer":2}}'::jsonb, 3, 0) AS a, 
        public.trades_fit('{"active":{"engineer":4}}'::jsonb, 3, 0) AS b, 
        public.ground_party_size('{"people":{"human":2,"forged":0,"vess":1},"trades":{"engineer":0,"official":0,"medic":0,"soldier":3,"civilian":0}}'::jsonb) AS c, 
        public.ground_valid_order('{"call":{"engineer":0,"official":0,"medic":0,"soldier":1,"civilian":0},"leaflet":"refuse","priority":[]}'::jsonb) AS d
    `);
    const r = rows[0];
    expect(r.a).toBe(true);
    expect(r.b).toBe(false);
    expect(Number(r.c)).toBe(3);
    expect(r.d).toBe(true);
    await client.query('ROLLBACK');
  } finally {
    client.release();
  }
});
