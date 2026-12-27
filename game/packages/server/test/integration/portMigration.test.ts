/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/SCHEMA.md §146 | docs/DAT.md §§14.134, 14.152 */
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { settleLegacyPorts } from '../../src/db/migrate.js';
import { enqueue } from '../../src/sim/events.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('applies and reverses 146 with a working visitor, preserves the stay and refuses to discard an advance', async () => {
  const sql = await readFile(new URL('../../migrations/146_port_services.sql', import.meta.url), 'utf8');
  const down = sql.split('-- BEGIN ROLLBACK 146')[1]!.split('-- END ROLLBACK 146')[0]!.replace(/^-- ?/gm, '');
  const s = new CombatSite(pool), host = await s.player(), visitor = await s.player();
  const world = await s.planet(host), day = 86_400_000 / config.TIME_SCALE;
  await s.building(world, 'spaceport');
  await s.building(world, 'workshop');
  const target = await s.ship(visitor, 'Gull', { dock: world, category: 'cargo', size: 's', crew: 1, hp: 30 });
  await s.stock(world, 'steel_l', 10);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    // The setup below writes the hull: hold its world first, as every path does.
    await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    await c.query(down);
    const exists = async () => (await c.query("SELECT to_regclass('port_receipts') AS name")).rows[0].name;
    expect(await exists()).toBeNull();
    await c.query("INSERT INTO planet_facilities(body_id,repairs) VALUES ($1,'everyone')", [world]);
    await c.query(`UPDATE ships SET docked_at=$2,hull_as_of=$2,hull_wear_hp_per_day=96,hull_repair_hp_per_day=96
       WHERE id=$1`, [target, new Date(s.now)]);
    await c.query("UPDATE planet_stock SET rate_t_per_day=-9.6 WHERE body_id=$1 AND resource='steel_l'", [world]);
    const due = new Date(s.now + day);
    await enqueue(c, 'dock_eviction', due, { shipId: target, bodyId: world, landedAtMs: s.now });
    await c.query(sql);
    expect(await exists()).toBe('port_receipts');
    const cut = s.now + day / 24;
    await settleLegacyPorts(c, cut);
    const hull = (await c.query('SELECT * FROM ships WHERE id=$1', [target])).rows[0];
    expect(hull.hull_hp).toBeCloseTo(34, 8);
    expect(hull.hull_repair_hp_per_day).toBe(0);
    expect(hull.port_repair_until_ms).toBeNull();
    expect(hull.docked_at.getTime()).toBe(s.now);
    const steel = (await c.query("SELECT * FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [world])).rows[0];
    expect(Number(steel.amount_t)).toBeCloseTo(9.6, 8);
    expect(Number(steel.rate_t_per_day)).toBe(0);
    expect((await c.query('SELECT * FROM port_receipts')).rows).toEqual([]);
    await c.query(`INSERT INTO port_receipts(ref,body_id,host_id,player_id,ship_id,payer_id,service,ally,line,payment,
      started_at,day_ms,state,as_of,port_name) VALUES ($1,$2,$3,$4,$5,$5,'berth',false,$6,$7,$8,$9,'open',$8,'Havre')`,
      [randomUUID(), world, host, visitor, target, { service: 'berth', quantity: 1, price: { resource: 'ore', unitT: 1 } },
        { received: { ore: 1 } }, new Date(cut), day]);
    await c.query('SAVEPOINT protected');
    await expect(c.query(down)).rejects.toThrow('Port advances remain');
    await c.query('ROLLBACK TO protected');
    await c.query("UPDATE port_receipts SET state='done'");
    await enqueue(c, 'port_day', due, { shipId: target, bodyId: world, receiptId: randomUUID() });
    await c.query(down);
    expect(await exists()).toBeNull();
    expect((await c.query("SELECT FROM events WHERE kind='port_day'")).rowCount).toBe(0);
    expect((await c.query("SELECT due_at FROM events WHERE kind='dock_eviction'")).rows[0].due_at).toEqual(due);
    const old = (await c.query('SELECT * FROM ships WHERE id=$1', [target])).rows[0];
    expect(old).not.toHaveProperty('port_repair_until_ms');
    expect(old).not.toHaveProperty('port_collection');
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});
