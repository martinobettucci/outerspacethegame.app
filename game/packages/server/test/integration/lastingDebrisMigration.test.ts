/** @spec docs/BACKLOG.md#O4-26 | docs/SCHEMA.md §169 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/SCHEMA.md §169 | docs/DAT.md §14.193 */
/** Migration 169 closes the former rates at one instant and its return opens
 * them again. No hull and no tonne is lost on either way. */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { HULLS, JUNK_DECAY_KEEP_PER_DAY, junkCellOf, junkWearDrive } from '@atg/shared';
import { config } from '../../src/config.js';
import { FORMER_KEEP_PER_DAY, formerWear, settleFormerDebris } from '../../src/db/lastingDebris.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const day = gameDaysToRealMs(1, config.TIME_SCALE);
const sql = (path: string) => readFile(new URL(`../../migrations/${path}169_lasting_debris.sql`, import.meta.url), 'utf8');

it('returns to the former rule and comes back to the present one without a loss', async () => {
  const [forward, back] = [await sql(''), await sql('return/')];
  const s = new CombatSite(pool), owner = await s.player('Keeper');
  const world = await s.planet(owner);
  const ship = (name: string, dx: number, hp: number, dock?: string) =>
    s.ship(owner, name, { category: 'cargo', size: 's', crew: 1, hp, dx, dock });
  const [worn, last, berthed] = [await ship('Worn', 10, 70), await ship('Last', 10, 3), await ship('Berthed', 0, 60, world)];
  const c = await pool.connect();
  const one = async (text: string, values: unknown[] = []) => (await c.query(text, values)).rows[0];
  const hull = (id: string) => one('SELECT * FROM ships WHERE id=$1', [id]);
  try {
    await c.query('BEGIN');
    await expect((async () => {
      await c.query('SAVEPOINT bare');
      await c.query(back);
    })()).rejects.toThrow('set atg.return_ms');
    await c.query('ROLLBACK TO bare');
    // The return keeps the mass of its instant.
    const place = [junkCellOf(s.x + 10), junkCellOf(s.y), s.x + 10, s.y];
    const field = async (tonnes: number, at: number, cell = place) => (await one(
      'INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
      [...cell, tonnes, new Date(at)])).id as string;
    const live = await field(100, s.now - day);
    await c.query("SELECT set_config('atg.return_ms',$1,true),set_config('atg.return_scale',$2,true)",
      [String(s.now), String(config.TIME_SCALE)]);
    await c.query(back);
    const reopened = await one('SELECT * FROM junk_fields WHERE id=$1', [live]);
    expect(Number(reopened.amount_t)).toBeCloseTo(100 * JUNK_DECAY_KEEP_PER_DAY, 6);
    expect(reopened.as_of.getTime()).toBe(s.now);
    expect(reopened).toHaveProperty('created_by', null);
    expect(await hull(worn)).toMatchObject({ dump_day: null, dump_count: 0 });
    expect((await one("SELECT to_regclass('junk_contributors') AS name")).name).toBe('junk_contributors');
    expect((await one("SELECT count(*)::int AS n FROM events WHERE kind='hazard_rebase' AND (payload->>'x')::float8=$1", [s.x + 10])).n).toBe(1);

    // Two days under the former rule: 100 T took 50 HP a day at first, on the ground too.
    await c.query('UPDATE junk_fields SET amount_t=100 WHERE id=$1', [live]);
    await c.query('INSERT INTO junk_contributors VALUES($1,$2)', [live, owner]);
    const faint = await field(0.11, s.now, [junkCellOf(s.x + 40), junkCellOf(s.y), s.x + 40, s.y]);
    await c.query(`UPDATE ships SET hull_as_of=$2,hull_wear_hp_per_day=-hull_hp/2,hull_kinetic_hp_per_day=hull_hp/2
      WHERE id=ANY($1::uuid[])`, [[worn, berthed], new Date(s.now)]);
    await c.query('UPDATE ships SET hull_as_of=$2,hull_wear_hp_per_day=-50,hull_kinetic_hp_per_day=50 WHERE id=$1', [last, new Date(s.now)]);
    await c.query("INSERT INTO events(kind,due_at,payload) VALUES('debris_loss',$1,$2)", [new Date(s.now + 9), { shipId: last }]);
    const crossed = s.now + day;
    await c.query("INSERT INTO events(kind,due_at,payload) VALUES('combat_crossing',$1,$2)",
      [new Date(crossed), { field: live, ship: randomUUID() }]);

    const now = s.now + 2 * day;
    await c.query(forward);
    await settleFormerDebris(c, now);
    const kept = 100 * FORMER_KEEP_PER_DAY ** 2;
    expect(Number((await one('SELECT amount_t FROM junk_fields WHERE id=$1', [live])).amount_t)).toBeCloseTo(kept, 6);
    expect(await one('SELECT 1 FROM junk_fields WHERE id=$1', [faint])).toBeUndefined();
    expect((await one("SELECT to_regclass('junk_contributors') AS name")).name).toBeNull();
    // Each hull pays the former rule up to the instant, and the present one from there.
    const after = await hull(worn);
    expect(after).not.toHaveProperty('dump_day');
    expect(Number(after.hull_hp)).toBeCloseTo(70 - formerWear(35, 2), 6);
    expect(after.hull_as_of.getTime()).toBe(now);
    expect(Number(after.hull_kinetic_hp_per_day)).toBeCloseTo(junkWearDrive(kept), 6);
    expect(await hull(last)).toMatchObject({ hull_hp: 1 });
    expect(await hull(berthed)).toMatchObject({ hull_kinetic_hp_per_day: 0 });
    expect(Number((await hull(berthed)).hull_hp)).toBeCloseTo(60 - formerWear(30, 2), 6);
    expect(Number((await hull(last)).hull_hp)).toBeLessThan(HULLS.cargo_s.armorHp);
    // The late crossing meets the mass of its own day.
    const { payload } = await one("SELECT payload FROM events WHERE kind='combat_crossing' AND payload->>'field'=$1", [live]);
    expect(payload.snapshot.amountT).toBeCloseTo(100 * FORMER_KEEP_PER_DAY, 6);
    expect(payload.snapshot.asOfMs).toBe(crossed);
    expect((await one("SELECT count(*)::int AS n FROM events WHERE kind='debris_loss' AND due_at<=$1", [new Date(now)])).n).toBe(0);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});
