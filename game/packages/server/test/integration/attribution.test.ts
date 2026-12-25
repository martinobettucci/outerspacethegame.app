/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102/104 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { INTEL_TIER_STRATEGIC, JUNK_NO_DUMP_STARTER_PC, junkCellOf } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { combatBoard } from '../../src/services/combatIntel.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { startHarvest, stopHarvest } from '../../src/services/harvest.js';
import { collectJunk, depositJunkAt, dumpCargo, visibleJunkFields } from '../../src/services/junk.js';
import {
  BASE_SKY_PC, PROBE_SCAN_PC, SHIP_SCAN_PC, TELESCOPE_SCOPE_PC_PER_LEVEL, visibleBodies,
} from '../../src/services/world.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const scopes = {
  baseSkyPc: BASE_SKY_PC, telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
  probePc: PROBE_SCAN_PC, shipPc: SHIP_SCAN_PC,
};
const rim = BASE_SKY_PC + INTEL_TIER_STRATEGIC * TELESCOPE_SCOPE_PC_PER_LEVEL;
const day = gameDaysToRealMs(1, config.TIME_SCALE);

async function star(s: CombatSite, dx: number) {
  const row = await s.row(
    `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,
       star_fuel_initial,star_fuel_rate_u_per_day,star_fuel_as_of,r_nova)
     VALUES('star','Pearl',$1,$2,$3,'s','cold',500,10000,0,$4,40) RETURNING id`,
    [s.x + dx, s.y, randomUUID(), new Date(s.now)],
  );
  return row!.id as string;
}

async function telescope(s: CombatSite, level: number = INTEL_TIER_STRATEGIC) {
  const observer = await s.player('Lookout');
  const world = await s.planet(observer, { starter: true });
  const station = await s.building(world, 'telescope', level);
  return { observer, station, world };
}

it('migrates only recorded origins, enforces uniqueness and cascades field deletion', async () => {
  const [names102, owners104] = await Promise.all(['102_junk_contributors', '104_claim_owners'].map(name =>
    readFile(new URL(`../../migrations/${name}.sql`, import.meta.url), 'utf8')));
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('CREATE SCHEMA before_102');
    await db.query('SET LOCAL search_path TO before_102');
    await db.query('CREATE TABLE players(id uuid PRIMARY KEY)');
    await db.query('CREATE TABLE junk_fields(id uuid PRIMARY KEY, created_by uuid REFERENCES players)');
    const field = randomUUID(), pilot = randomUUID();
    await db.query('INSERT INTO players VALUES ($1)', [pilot]);
    await db.query('INSERT INTO junk_fields VALUES ($1,$2),($3,NULL)', [field, pilot, randomUUID()]);
    // A recovery already under way keeps its captain across the upgrade.
    await db.query('CREATE TABLE ships(id uuid PRIMARY KEY, owner_id uuid, claiming_target_id uuid)');
    await db.query('CREATE TABLE events(id int, kind text, payload jsonb, processed_at timestamptz)');
    const [tug, idle, wreck] = [randomUUID(), randomUUID(), randomUUID()];
    await db.query('INSERT INTO ships VALUES ($1,$3,$4),($2,$3,NULL)', [tug, idle, pilot, wreck]);
    const order = (shipId: string) => ({ shipId: shipId.toUpperCase(), targetId: wreck });
    await db.query(`INSERT INTO events VALUES (1,'salvage_claimed',$1,NULL),(2,'salvage_claimed',$2,NULL),
      (3,'salvage_claimed',$1,now()),(4,'noop',$1,NULL)`, [order(tug), order(idle)]);
    await db.query(names102!);
    await db.query(owners104!);
    expect((await db.query("SELECT id,payload->>'ownerId' AS owner FROM events ORDER BY id")).rows).toEqual([
      { id: 1, owner: pilot }, { id: 2, owner: null }, { id: 3, owner: null }, { id: 4, owner: null },
    ]);
    const names = async () => (await db.query('SELECT field_id,player_id FROM junk_contributors')).rows;
    expect(await names()).toEqual([{ field_id: field, player_id: pilot }]);
    const again = await db.query('INSERT INTO junk_contributors VALUES ($1,$2) ON CONFLICT DO NOTHING', [field, pilot]);
    expect(again.rowCount).toBe(0);
    await db.query('DELETE FROM junk_fields WHERE id=$1', [field]);
    expect(await names()).toEqual([]);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
});

it('only a sole owned starter blocks a dump, without spending cargo or quota on refusal', async () => {
  const s = new CombatSite(pool);
  const founder = await s.player();
  const home = await s.planet(founder, { starter: true });
  const pilot = await s.player();
  const ship = await s.ship(pilot, 'Freight', { dx: JUNK_NO_DUMP_STARTER_PC - 0.001, cargo: { ore: 5 } });
  const drop = () => dumpCargo(pool, pilot, ship, { resource: 'ore', tons: 1 }, { nowMs: s.now });
  await expect(drop()).rejects.toThrow(/only world/i);
  expect(await s.row('SELECT cargo,dump_count FROM ships WHERE id=$1', [ship]))
    .toMatchObject({ cargo: { ore: 5 }, dump_count: 0 });
  await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [ship, s.x + JUNK_NO_DUMP_STARTER_PC]);
  await expect(drop()).resolves.toMatchObject({ sunk: false });
  await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [ship, s.x]);
  const colony = await s.planet(founder, { dx: 1200 });
  await expect(drop()).resolves.toMatchObject({ dumped: 1 });
  await pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [colony]);
  await expect(drop()).rejects.toThrow(/only world/i);
  await pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [home]);
  await expect(drop()).resolves.toMatchObject({ dumped: 1 });
  await s.planet(await s.player(), { dx: 2 });
  await expect(drop()).resolves.toMatchObject({ dumped: 1 });
});

it('remembers each dumper once, never a kill or collector, and forgets a removed field', async () => {
  const s = new CombatSite(pool);
  const { observer, station } = await telescope(s, 2);
  const a = await s.player('Aster'), b = await s.player('Boreal'), c = await s.player('Carina');
  const x = s.x + 100, y = s.y;
  const drop = (player: string | null) =>
    combatTransaction(pool, (db) => depositJunkAt(db, x, y, 1, s.now, player));
  const fields = () => visibleJunkFields(pool, observer, scopes, s.now);
  const dumpers = async () => (await combatBoard(pool, observer, s.now)).dumping.map(d => d.ownerName);
  await drop(null);
  await drop(b);
  await drop(a);
  await drop(b);
  await drop(null);
  expect(await dumpers()).toEqual([]);
  expect((await fields())[0]).not.toHaveProperty('dumpers');
  await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [station]);
  const first = (await fields())[0]!;
  expect(first.dumpers).toEqual(['Aster', 'Boreal']);
  expect(await dumpers()).toEqual(['Aster', 'Boreal']);
  const collector = await s.ship(c, 'Scoop', { dx: 100, category: 'cargo', size: 's' });
  await pool.query(`UPDATE ships SET junk_collector=true,accessories='["junk_collector"]' WHERE id=$1`, [collector]);
  await collectJunk(pool, c, collector, { nowMs: s.now, timeScale: config.TIME_SCALE });
  expect((await fields())[0]).toMatchObject({ amountT: 2, dumpers: ['Aster', 'Boreal'] });
  const next = await s.ship(c, 'Net', { dx: 100, category: 'cargo', size: 's' });
  await pool.query(`UPDATE ships SET junk_collector=true,accessories='["junk_collector"]' WHERE id=$1`, [next]);
  await collectJunk(pool, c, next, { nowMs: s.now, timeScale: config.TIME_SCALE });
  expect(await fields()).toEqual([]);
  expect(await dumpers()).toEqual([]);
  expect(await s.count('SELECT 1 FROM junk_contributors WHERE field_id=$1', [first.id])).toBe(0);
  await drop(c);
  expect((await fields())[0]!.id).not.toBe(first.id);
  expect(await dumpers()).toEqual(['Carina']);
});

it('serializes simultaneous first dumps and never revives a lazily dissipated contributor', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const a = await s.player('Ash'), b = await s.player('Birch');
  const dx = 99;
  const x = s.x + dx;
  const give = async (id: string) => {
    const ship = await s.ship(id, 'Courier', { dx, cargo: { ore: 2 } });
    return () => dumpCargo(pool, id, ship, { resource: 'ore', tons: 1 }, { nowMs: s.now });
  };
  const sendA = await give(a), sendB = await give(b);
  await Promise.all([sendA(), sendB()]);
  const fields = await visibleJunkFields(pool, observer, scopes, s.now);
  expect(fields).toHaveLength(1);
  expect(fields[0]).toMatchObject({ amountT: 2, dumpers: ['Ash', 'Birch'] });
  const later = s.now + 40 * day;
  expect(await visibleJunkFields(pool, observer, scopes, later)).toEqual([]);
  expect((await combatBoard(pool, observer, later)).dumping).toEqual([]);
  await combatTransaction(pool, (db) => depositJunkAt(db, x, s.y, 3, later, b));
  const fresh = (await visibleJunkFields(pool, observer, scopes, later))[0]!;
  expect(fresh).toMatchObject({ amountT: 3, dumpers: ['Birch'] });
  expect(fresh.id).not.toBe(fields[0]!.id);
  expect(await s.count('SELECT 1 FROM junk_contributors WHERE field_id=$1', [fields[0]!.id])).toBe(0);
});

it('keeps the mass of an earlier passage when a deposit replaces a dissipated field', async () => {
  const s = new CombatSite(pool);
  const x = s.x + 90, later = s.now + 40 * day;
  await combatTransaction(pool, (db) => depositJunkAt(db, x, s.y, 2, s.now, null));
  const old = await s.row('SELECT id FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [junkCellOf(x), junkCellOf(s.y)]);
  // A crossing already due, which the worker has not billed yet (FLIGHT §21).
  await pool.query("INSERT INTO events(kind,due_at,payload) VALUES('combat_crossing',$1,$2)",
    [new Date(s.now + 1), { field: old!.id, ship: randomUUID() }]);
  await combatTransaction(pool, (db) => depositJunkAt(db, x, s.y, 3, later, null));
  expect(await s.count('SELECT 1 FROM junk_fields WHERE id=$1', [old!.id])).toBe(0);
  const due = await s.row("SELECT payload FROM events WHERE kind='combat_crossing' AND payload->>'field'=$1", [old!.id]);
  expect(due!.payload.snapshot).toMatchObject({ id: old!.id, amountT: 2, asOfMs: s.now });
});

it('does not turn a battle or Starfall casualty into a dumper', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const victim = await s.player('Victim');
  for (const cause of ['nova', 'combat'] as const) {
    const ship = await s.ship(victim, cause, { dx: 70, category: 'cargo', size: 's' });
    await combatTransaction(pool, async db => {
      const row = (await db.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [ship])).rows[0];
      await destroyShip(db, row, { x: s.x + 70, y: s.y }, s.now, cause);
    });
  }
  expect((await combatBoard(pool, observer, s.now)).dumping).toEqual([]);
  expect((await visibleJunkFields(pool, observer, scopes, s.now))[0]?.dumpers).toEqual([]);
});

it('attributes by star, including a hull outside the rim, without revealing its position or reserve', async () => {
  const s = new CombatSite(pool);
  const { observer, world, station } = await telescope(s);
  const guest = await s.player('Guest');
  const sun = await star(s, rim);
  const worker = await s.player('Sunward');
  const id = await s.ship(worker, 'Dawn', { dx: rim + 1, category: 'cargo', fuel: 5 });
  await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["harvest_rig"]' WHERE id=$1`, [id]);
  const watch = async (who = observer) => (await visibleBodies(pool, who)).find(b => b.id === sun)!;
  const board = (who = observer) => combatBoard(pool, who, s.now);
  expect((await watch()).flaring).toBe(false);
  await startHarvest(pool, worker, id, sun, { nowMs: s.now });
  const expected = [{ ownerName: 'Sunward', shipName: 'Dawn' }];
  const reading = await watch();
  expect(reading.harvesters).toEqual(expected);
  expect(Object.keys(reading).join(' ')).not.toMatch(/stock|initial|rate|reserve|remaining/i);
  // Only the owner learns that the name was issued by the registry (DAT §14.64).
  await pool.query(`UPDATE ships SET issued_name='hauler' WHERE id=$1`, [id]);
  expect((await watch()).harvesters).toEqual(expected);
  expect((await board()).contacts).toEqual([]);
  expect((await board()).harvesting).toEqual([{ ...expected[0], starName: 'Pearl', x: s.x + rim, y: s.y }]);
  await pool.query("INSERT INTO planet_shares(giver_id,guest_id,body_id,kind) VALUES($1,$2,$3,'planet')",
    [observer, guest, world]);
  expect(await watch(guest)).toBeUndefined();
  await pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
    VALUES($1,$2,$3,'telescope',$4)`, [observer, guest, world, station]);
  expect((await watch(guest)).harvesters).toEqual(expected);
  expect((await board(guest)).harvesting).toEqual((await board()).harvesting);
  expect((await visibleBodies(pool, guest, { ownSourcesOnly: true })).find(b => b.id === sun)).toBeUndefined();
  await pool.query("UPDATE buildings SET status='demolishing' WHERE id=$1", [station]);
  expect((await board(guest)).harvesting).toEqual([]);
  await pool.query("UPDATE buildings SET level=2,status='active' WHERE id=$1", [station]);
  await s.ship(observer, 'Local scanner', { dx: rim - 1 });
  expect(await watch()).not.toHaveProperty('harvesters');
  expect((await board()).harvesting).toEqual([]);
  await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [station]);
  await stopHarvest(pool, worker, id, { nowMs: s.now + 1 });
  expect((await watch()).harvesters).toEqual([]);
  expect((await board()).harvesting).toEqual([]);
});

it('returns the issued mark on the viewer’s own collector, on both surfaces', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const sun = await star(s, 100);
  const id = await s.ship(observer, 'First hauler', { dx: 101, category: 'cargo', fuel: 5 });
  await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["harvest_rig"]',issued_name='hauler' WHERE id=$1`, [id]);
  await startHarvest(pool, observer, id, sun, { nowMs: s.now });
  const mine = { ownerName: 'Lookout', shipName: 'First hauler', issuedName: 'hauler' };
  expect((await visibleBodies(pool, observer)).find(b => b.id === sun)!.harvesters).toEqual([mine]);
  expect((await combatBoard(pool, observer, s.now)).harvesting[0]).toMatchObject(mine);
});

it('never combines a nearby scanner with a distant telescope to attribute a star or field', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const sun = await star(s, rim + 1);
  const owner = await s.player('Carrier');
  await s.ship(observer, 'Short range', { dx: rim });
  const rig = await s.ship(owner, 'Scoop', { dx: rim, category: 'cargo', fuel: 5 });
  await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["harvest_rig"]' WHERE id=$1`, [rig]);
  await startHarvest(pool, owner, rig, sun, { nowMs: s.now });
  await combatTransaction(pool, db => depositJunkAt(db, s.x + rim + 1, s.y, 3, s.now, owner));
  const field = (await visibleJunkFields(pool, observer, scopes, s.now))[0];
  const body = (await visibleBodies(pool, observer)).find(b => b.id === sun);
  expect(field).toBeDefined();
  expect(field).not.toHaveProperty('dumpers');
  expect(body).toBeDefined();
  expect(body).not.toHaveProperty('harvesters');
  const board = await combatBoard(pool, observer, s.now);
  expect(board.contacts.find(c => c.id === rig)?.manifest?.harvesting).toBe(true);
  expect(board.harvesting).toEqual([]);
  expect(board.dumping).toEqual([]);
});

it('shows each working hull, retiring its name at a full tank even before the worker runs', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const sun = await star(s, 100);
  const worker = await s.player('South');
  const fit = async (name: string, dx: number) => {
    const id = await s.ship(worker, name, { dx, category: 'cargo', fuel: 5 });
    await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["harvest_rig"]' WHERE id=$1`, [id]);
    await startHarvest(pool, worker, id.toUpperCase(), sun, { nowMs: s.now });
    return id;
  };
  const last = await fit('Last', 106);
  const first = await fit('First', 101);
  const watch = async () => (await visibleBodies(pool, observer)).find(b => b.id === sun)!.harvesters;
  const board = () => combatBoard(pool, observer, s.now);
  const names = ['First', 'Last'].map(shipName => ({ shipName, ownerName: 'South' }));
  expect(await watch()).toEqual(names);
  expect((await board()).harvesting.map(h => h.shipName)).toEqual(['First', 'Last']);
  // Exercise an old event with a non-canonical UUID and a delayed worker.
  const due = await pool.query(`UPDATE events SET due_at=$2, payload=jsonb_set(payload,'{shipId}',to_jsonb(upper($1)))
    WHERE kind='harvest_full' AND lower(payload->>'shipId')=$1 AND processed_at IS NULL`,
    [first, new Date(s.now)]);
  expect(due.rowCount).toBe(1);
  expect(await watch()).toEqual(names.slice(1));
  const live = await board();
  expect(live.harvesting.map(h => h.shipName)).toEqual(['Last']);
  expect(live.contacts.find(h => h.id === first)?.manifest?.harvesting).toBe(false);
  expect(live.contacts.find(h => h.id === last)?.manifest?.harvesting).toBe(true);
  await stopHarvest(pool, worker, last, { nowMs: s.now + 1 });
  expect(await watch()).toEqual([]);
  expect(await s.count(`SELECT 1 FROM events WHERE kind='harvest_full'
    AND lower(payload->>'shipId')=$1 AND processed_at IS NULL`, [last])).toBe(0);
});

it('serves names only to an authorized viewer, on both authenticated read surfaces', async () => {
  const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const s = new CombatSite(pool);
    const registration = await app.inject({ method: 'POST', url: '/auth/register',
      payload: { displayName: 'Beacon', email: randomUUID() + '@test.local', politics: 'scientific',
        password: randomUUID() } });
    expect(registration.statusCode).toBe(201);
    const headers = { cookie: registration.cookies[0]!.name + '=' + registration.cookies[0]!.value };
    const observer = registration.json().playerId;
    const world = await s.planet(observer);
    const station = await s.building(world, 'telescope', 2);
    const sun = await star(s, 100);
    const pilot = await s.player('North');
    const ship = await s.ship(pilot, 'Gleaner', { category: 'cargo', fuel: 5, dx: 101, cargo: { ore: 1 } });
    await pool.query(`UPDATE ships SET harvest_rig=true,accessories='["harvest_rig"]' WHERE id=$1`, [ship]);
    await dumpCargo(pool, pilot, ship, { resource: 'ore', tons: 1 });
    await startHarvest(pool, pilot, ship, sun);
    const read = async (url: string) => {
      const result = await app.inject({ method: 'GET', url, headers });
      expect(result.statusCode).toBe(200);
      return result.json();
    };
    expect((await app.inject({ method: 'GET', url: '/galaxy' })).statusCode).toBe(401);
    const low = await read('/galaxy');
    expect(low.bodies.find((b: {id:string}) => b.id === sun)).not.toHaveProperty('harvesters');
    expect(low.junkFields[0]).not.toHaveProperty('dumpers');
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [station]);
    const high = await read('/galaxy');
    expect(high.bodies.find((b: {id:string}) => b.id === sun).harvesters)
      .toEqual([{ ownerName: 'North', shipName: 'Gleaner' }]);
    expect(high.junkFields[0].dumpers).toEqual(['North']);
    expect(JSON.stringify(high)).not.toMatch(/star_fuel|starFuelStock|stockU|fuelInitial|starFuelRate/i);
    const defense = await read('/combat');
    expect(defense.dumping[0].ownerName).toBe('North');
    expect(defense.harvesting[0].shipName).toBe('Gleaner');
  } finally { await app.close(); }
});

it('lets a hull break up inside a field while another captain dumps there, without a deadlock', async () => {
  const s = new CombatSite(pool);
  const { observer } = await telescope(s);
  const pilot = await s.player('Juniper');
  const dx = 98;
  const deposit = (db: pg.PoolClient) => depositJunkAt(db, s.x + dx, s.y, 1, s.now, null);
  await combatTransaction(pool, deposit);
  const ship = await s.ship(pilot, 'Barge', { dx, cargo: { ore: 2 } });
  const crossing = await pool.connect();
  try {
    await crossing.query('BEGIN');
    // A crossing holds the field before it can add the wreckage of the hull.
    const { rows: [{ pid }] } = await crossing.query(
      'SELECT pg_backend_pid() AS pid FROM junk_fields WHERE cell_x=$1 AND cell_y=$2 FOR UPDATE',
      [junkCellOf(s.x + dx), junkCellOf(s.y)]);
    const dump = dumpCargo(pool, pilot, ship, { resource: 'ore', tons: 1 }, { nowMs: s.now })
      .then(() => 'dumped', (error: Error) => error.message);
    await expect.poll(() => s.count('SELECT 1 FROM pg_stat_activity WHERE $1=ANY(pg_blocking_pids(pid))', [pid]),
      { timeout: 5_000 }).toBe(1);
    await deposit(crossing);
    await crossing.query('COMMIT');
    expect(await dump).toBe('dumped');
  } finally {
    await crossing.query('ROLLBACK');
    crossing.release();
  }
  expect(await visibleJunkFields(pool, observer, scopes, s.now))
    .toMatchObject([{ amountT: 3, dumpers: ['Juniper'] }]);
});
