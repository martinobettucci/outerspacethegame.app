/** @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1/§8.1 | docs/SCHEMA.md §137 */
/** @verifies docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §18 | docs/DESIGN_GUIDE.md §3.4.1/§6/§8.1 | docs/SCHEMA.md §137 */
/**
 * One probe pad per planet: the rule asked directly to the API and to the
 * database, then migration 137 on worlds that already have several pads.
 */
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { parkWorld } from '../../src/custody/planetTime.js';
import { newReceipt } from '../../src/custody/receiptWrites.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createPool } from '../../src/db/pool.js';
import { combatReports } from '../../src/services/combatReports.js';
import { probeQuota } from '../../src/services/flightIndustry.js';
import { registerPlayer } from '../../src/services/players.js';
import { planetDetail } from '../../src/services/planets.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
import { localFixtures } from './reservation.js';

const MIGRATIONS = path.resolve(import.meta.dirname, '../../migrations');
const FILE = '137_one_probe_pad.sql';

let pool: pg.Pool;
const migration = () => readFile(path.join(MIGRATIONS, FILE), 'utf8');
const deployed = config.TIME_SCALE;
const setScale = (timeScale: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = timeScale; };
beforeAll(async () => { pool = await createTestPool(); });
afterEach(() => setScale(deployed));
afterAll(() => pool.end());

type Pad = {
  level: number; status?: string; config?: object; createdMs?: number; id?: string;
  completesMs?: number | null; hp?: number; repairMs?: number;
};

/** A captain and a world whose only buildings are the ones the test puts. */
async function world(db: pg.Pool, timeScale: number) {
  setScale(timeScale);
  const seed = randomUUID();
  const p = await registerPlayer(db, {
    displayName: 'Scout' + seed.slice(0, 6), politics: 'industrialist',
    email: seed + '@test.local', password: 'Test-flight-47', universeSeed: seed, luckPepper: LUCK_PEPPER,
  });
  const owner = p.playerId;
  const name = 'Outpost ' + seed.slice(0, 6);
  const home: string = (await db.query(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,pop_as_of,colonized_at)
     VALUES('planet',$1,random()*1e6,random()*1e6,$2,'m','temperate','C',24,$3,400,now(),now()) RETURNING id`,
    [name, seed, owner])).rows[0].id;
  await db.query('DELETE FROM events WHERE payload->>\'bodyId\'=$1', [home]);
  const hour = 3_600_000 / timeScale;
  const give = async (goods: Record<string, number>, atMs = Date.now()) => {
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [home]);
      for (const [r, t] of Object.entries(goods)) await c.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,$4)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,rate_t_per_day=0,as_of=$4`, [home, r, t, new Date(atMs)]);
      await recomputePlanetRates(c, home, atMs);
      await c.query('COMMIT');
    } finally { c.release(); }
  };
  const held = async (r: string, atMs = Date.now()) => {
    const { rows: [q] } = await db.query('SELECT * FROM planet_stock WHERE body_id=$1 AND resource=$2', [home, r]);
    if (!q) return 0;
    return Math.max(0, Number(q.amount_t) + (Number(q.rate_t_per_day) * (atMs - q.as_of.getTime()) * timeScale) / 86_400_000);
  };
  /** Writes a pad as the former rule allowed it, whatever stands already. */
  const pad = async (c: pg.Pool | pg.PoolClient, v: Pad) => (await c.query(
    `INSERT INTO buildings(id,body_id,key,level,status,workforce,config,created_at,completes_at,combat_hp,repair_due_at)
     VALUES($1,$2,'probe_pad',$3,$4,0,$5,$6,$7,$8,$9) RETURNING id`,
    [v.id ?? randomUUID(), home, v.level, v.status ?? 'active', v.config ?? {}, new Date(v.createdMs ?? Date.now() - 1000),
      v.completesMs ? new Date(v.completesMs) : null, v.hp ?? null, v.repairMs ? new Date(v.repairMs) : null])).rows[0].id as string;
  const pads = async (c: pg.Pool | pg.PoolClient = db) => (await c.query(
    "SELECT id,level,status FROM buildings WHERE body_id=$1 AND key='probe_pad' ORDER BY level,id", [home])).rows;
  const reports = async () => (await combatReports(db, owner)).filter((r) => r.title.startsWith(name));
  return { owner, home, name, hour, give, held, pad, pads, reports };
}

/** Runs the migration on careers the former rule allowed: the index leaves for
 * the time of writing them, and the migration puts it back. */
async function migrate(db: pg.Pool, write: (c: pg.PoolClient) => Promise<unknown>) {
  const sql = await migration(), c = await db.connect();
  try {
    await c.query('BEGIN');
    await c.query('DROP INDEX IF EXISTS buildings_one_probe_pad_per_body');
    await write(c);
    await c.query(sql);
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally { c.release(); }
}
const rollback = async (db: pg.Pool) => {
  const sql = await migration();
  await db.query(sql.slice(sql.indexOf('-- BEGIN;')).replace(/^-- ?/gm, ''));
};
const settle = async (db: pg.Pool, timeScale: number, atMs: number) => {
  const done = await processDueEvents(db, baseHandlers(timeScale), { nowMs: Math.round(atMs), batchSize: 5000 });
  expect(done.failed).toBe(0);
};

describe('a second probe pad', () => {
  const TIME_SCALE = 3600;
  async function captain() {
    setScale(TIME_SCALE);
    const app = await buildServer({ pool, config: { ...config, TIME_SCALE } });
    const email = `pad-${randomUUID()}@test.local`;
    const res = await app.inject({
      method: 'POST', url: '/auth/register',
      payload: { email, password: 'Test-flight-47', displayName: 'Surveyor', politics: 'industrialist' },
    });
    expect(res.statusCode).toBe(201);
    const cookie = String([res.headers['set-cookie']].flat()[0]).split(';')[0]!;
    const home = res.json().starterPlanetId as string;
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'probe_pad') ON CONFLICT DO NOTHING", [home]);
    await pool.query("UPDATE planet_stock SET amount_t=200,rate_t_per_day=0,as_of=now() WHERE body_id=$1 AND resource IN ('ore','carbon')", [home]);
    const build = () => app.inject({
      method: 'POST', url: `/planets/${home}/build`, headers: { cookie }, payload: { building: 'probe_pad', tileIndex: null },
    });
    const count = async () => (await pool.query("SELECT 1 FROM buildings WHERE body_id=$1 AND key='probe_pad'", [home])).rowCount;
    return { app, home, cookie, build, count };
  }

  it('is refused to a direct request, in words', async () => {
    const s = await captain();
    expect((await s.build()).statusCode).toBe(200);
    const second = await s.build();
    expect(second.statusCode).toBe(409);
    expect(second.json()).toMatchObject({ error: 'max_instances', message: 'One per planet: this world already has it.' });
    expect(await s.count()).toBe(1);
    await s.app.close();
  });

  it('gives one pad to two simultaneous requests', async () => {
    const s = await captain();
    const answers = await Promise.all([s.build(), s.build()]);
    expect(answers.map((a) => a.statusCode).sort()).toEqual([200, 409]);
    expect(await s.count()).toBe(1);
    await s.app.close();
  });

  it('is refused while the first one is being demolished, and by the database itself', async () => {
    const s = await captain();
    expect((await s.build()).statusCode).toBe(200);
    await expect(pool.query(
      "INSERT INTO buildings(body_id,key,level,status,workforce,config) VALUES($1,'probe_pad',1,'active',0,'{}')", [s.home]))
      .rejects.toThrow(/buildings_one_probe_pad_per_body/);
    await pool.query("UPDATE buildings SET status='demolishing',completes_at=now()+interval '1 hour' WHERE body_id=$1 AND key='probe_pad'", [s.home]);
    expect((await s.build()).statusCode).toBe(409);
    await s.app.close();
  });
});

describe('the quota of the one pad', () => {
  it.each([[1, 5], [2, 10], [3, 15]])('follows level %i: %i starts a day with a full crew', async (level, starts) => {
    const s = await world(pool, 1);
    const id = await s.pad(pool, { level: level! });
    const c = await pool.connect();
    try {
      expect(await probeQuota(c, s.home, Date.now(), 1)).toMatchObject({ capacity: starts, maxLevel: level });
      for (const [rate, expected] of [[0.5, Math.round(starts! * 0.5)], [0.01, 1]]) {
        await c.query("UPDATE bodies SET service_rates=jsonb_build_object('probe_pad',$2::float8) WHERE id=$1", [s.home, rate]);
        expect((await probeQuota(c, s.home, Date.now(), 1)).capacity).toBe(expected);
      }
      await c.query("UPDATE buildings SET status='constructing' WHERE id=$1", [id]);
      expect((await probeQuota(c, s.home, Date.now(), 1)).capacity).toBe(0);
    } finally { c.release(); }
  });
});

describe.each([1, 3600])('migration 137 at a time scale of %i', (timeScale) => {
  /** Three pads: the level 3 one, a level 2 being raised to 3, and a level 1
   * that nobody paid for. The store is full. */
  async function threePads() {
    const s = await world(pool, timeScale);
    const now = Date.now(), total = 72 * s.hour;
    const cap = (await planetDetail(pool, s.owner, s.home, now)).storageCapT;
    await s.give({ ore: cap, carbon: 0 }, now);
    const ids = { kept: randomUUID(), raised: randomUUID(), free: randomUUID(), work: randomUUID() };
    const write = async (c: pg.PoolClient) => {
      // The oldest is the one in works: the level decides before the age.
      await s.pad(c, { id: ids.raised, level: 2, status: 'constructing', createdMs: now - 3 * s.hour,
        config: { investedPaid: { ore: 32, carbon: 20 }, upgradeTo: 3, worksMs: total } });
      await s.pad(c, { id: ids.kept, level: 3, createdMs: now - 2 * s.hour, config: { investedPaid: { ore: 80, carbon: 50 } } });
      await s.pad(c, { id: ids.free, level: 1, createdMs: now - s.hour, config: { investedPaid: {} } });
      // Half of the level is built, and it stopped there: its goods ran short.
      await c.query(
        `INSERT INTO works(id,body_id,building_id,kind,price,total_ms,done_ms,as_of,state,turn_at,started_at)
         VALUES($1,$2,$3,'level','{"ore":48000000,"carbon":30000000}',$4,0,$5,'running',$6,$5)`,
        [ids.work, s.home, ids.raised, Math.round(total), new Date(now - total), new Date(now - total + Math.round(total) / 2)]);
      await c.query("INSERT INTO events(due_at,kind,payload) VALUES($1,'construction_complete',$2)",
        [new Date(now + total), { buildingId: ids.raised }]);
      await c.query('INSERT INTO probe_builds(probe_id,body_id,built_at) VALUES(gen_random_uuid(),$1,now()),(gen_random_uuid(),$1,now())', [s.home]);
    };
    return { s, cap, ids, write, now, total };
  }

  it('keeps the highest pad, pays back what was paid, once, and says it', async () => {
    const { s, cap, ids, write, now } = await threePads();
    await migrate(pool, write);
    expect(await s.pads()).toEqual([{ id: ids.kept, level: 3, status: 'active' }]);
    // Level 2 paid (32 and 20) and half of the level under way (24 and 15); the
    // unpaid pad gives nothing. The store was full: the goods stay, above it.
    expect(await s.held('ore')).toBeCloseTo(cap + 56, 6);
    expect(await s.held('carbon')).toBeCloseTo(35, 6);
    expect((await pool.query('SELECT 1 FROM works WHERE body_id=$1', [s.home])).rowCount).toBe(0);
    expect((await pool.query("SELECT 1 FROM events WHERE processed_at IS NULL AND payload->>'buildingId'=$1", [ids.raised])).rowCount).toBe(0);
    expect((await pool.query('SELECT 1 FROM probe_builds WHERE body_id=$1', [s.home])).rowCount).toBe(2);
    const reports = await s.reports();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      kind: 'ground', title: `${s.name} · one probe pad per planet`,
      detail: '2 extra probe pads removed. Returned to this world’s store: carbon 35 T, ore 56 T.',
      french: {
        title: `${s.name} · une seule rampe de sondes par planète`,
        detail: '2 rampes de sondes en trop retirées. Rendu à la réserve de ce monde : carbone 35 T, minerai 56 T.',
      },
    });
    const archive = (await pool.query('SELECT building_id,kept_id,returned FROM removed_probe_pads WHERE body_id=$1', [s.home])).rows;
    expect(archive.sort((a, b) => Object.keys(b.returned).length - Object.keys(a.returned).length)).toEqual([
      { building_id: ids.raised, kept_id: ids.kept, returned: { carbon: 35, ore: 56 } },
      { building_id: ids.free, kept_id: ids.kept, returned: {} },
    ]);

    await pool.query(await migration());
    expect(await s.held('ore')).toBeCloseTo(cap + 56, 6);
    expect(await s.reports()).toHaveLength(1);

    // The worker brings the world to the instant of the migration: nothing is lost.
    await settle(pool, timeScale, now + s.hour);
    expect(await s.held('ore', now + s.hour)).toBeGreaterThanOrEqual(cap + 56 - 1e-6);
    expect(await s.pads()).toHaveLength(1);
    expect((await planetDetail(pool, s.owner, s.home, now + s.hour)).probes).toMatchObject({ maxLevel: 3 });
  });

  it('can be undone by the statements written at its end', async () => {
    const { s, cap, ids, write, total } = await threePads();
    await migrate(pool, write);
    await rollback(pool);
    expect((await s.pads()).map((p) => p.id).sort()).toEqual([ids.kept, ids.raised, ids.free].sort());
    expect(await s.held('ore')).toBeCloseTo(cap, 6);
    expect(await s.held('carbon')).toBeCloseTo(0, 6);
    const { rows: [work] } = await pool.query('SELECT * FROM works WHERE building_id=$1', [ids.raised]);
    expect(work).toMatchObject({ id: ids.work, kind: 'level' });
    expect(Number(work.total_ms)).toBe(Math.round(total));
    // It comes back half built and waits: its refund was taken back with it.
    const state = async () => (await pool.query('SELECT state,done_ms FROM works WHERE building_id=$1', [ids.raised])).rows[0];
    const ends = async () => (await pool.query("SELECT 1 FROM events WHERE processed_at IS NULL AND kind='construction_complete' AND payload->>'buildingId'=$1", [ids.raised])).rowCount;
    await settle(pool, timeScale, Date.now());
    expect(await state()).toMatchObject({ state: 'waiting', done_ms: String(Math.round(total) / 2) });
    expect(await ends()).toBe(0);
    // With goods, the worker starts it again and dates its end.
    await s.give({ ore: 100, carbon: 100 });
    expect((await state()).state).toBe('running');
    expect(await ends()).toBe(1);
    await expect(pool.query('SELECT 1 FROM removed_probe_pads')).rejects.toThrow(/does not exist/);
    // The careers of this test do not stay: the rule comes back for the others.
    await pool.query('DELETE FROM buildings WHERE id=ANY($1::uuid[])', [[ids.raised, ids.free]]);
    await pool.query(await migration());
  });
});

describe('which pad migration 137 keeps', () => {
  it('takes the one in service, then the oldest, then the smallest id, and leaves a demolition alone', async () => {
    const [service, age, id, demolition] = [await world(pool, 1), await world(pool, 1), await world(pool, 1), await world(pool, 1)];
    const at = Date.now() - 100_000;
    const low = '00000000-0000-4000-8000-' + randomUUID().slice(-12), high = 'ffffffff-0000-4000-8000-' + randomUUID().slice(-12);
    let active = '', old = '', live = '', leaving = '';
    await migrate(pool, async (c) => {
      await service.pad(c, { level: 1, status: 'constructing', createdMs: at - 1000, config: { investedPaid: {} } });
      active = await service.pad(c, { level: 1, createdMs: at });
      old = await age.pad(c, { level: 2, createdMs: at - 1000 });
      await age.pad(c, { level: 2, createdMs: at });
      await id.pad(c, { id: high, level: 1, createdMs: at });
      await id.pad(c, { id: low, level: 1, createdMs: at });
      leaving = await demolition.pad(c, { level: 3, status: 'demolishing', completesMs: at + 1e7, createdMs: at });
      live = await demolition.pad(c, { level: 1, createdMs: at });
    });
    expect((await service.pads()).map((p) => p.id)).toEqual([active]);
    expect((await age.pads()).map((p) => p.id)).toEqual([old]);
    expect((await id.pads()).map((p) => p.id)).toEqual([low]);
    expect((await demolition.pads()).map((p) => p.id).sort()).toEqual([live, leaving].sort());
    expect(await demolition.reports()).toEqual([]);
    // Without a record of payment, the price table answers, as a demolition does.
    expect(await age.held('ore')).toBeCloseTo(32, 6);
    expect(await age.held('carbon')).toBeCloseTo(20, 6);
    expect((await service.reports())[0]?.detail).toBe('1 extra probe pad removed. Nothing had been paid for it, so nothing is returned.');
    expect((await service.reports())[0]?.french?.detail).toBe('1 rampe de sondes en trop retirée. Rien n’avait été payé pour elle : rien n’est rendu.');
  });

  it('pays the repair under way, moves what was ordered at a removed pad, on a sleeping world too', async () => {
    const s = await world(pool, 1);
    const now = Date.now();
    const kept = randomUUID(), gone = randomUUID();
    await s.give({ ore: 0, carbon: 0 }, now);
    await migrate(pool, async (c) => {
      await s.pad(c, { id: kept, level: 3, config: { investedPaid: {} } });
      // 600 hit points under its armour of 3000: the crew was paid 3 T of ore.
      await s.pad(c, { id: gone, level: 2, hp: 2400, repairMs: now + 2 * s.hour });
      await c.query("INSERT INTO events(due_at,kind,payload) VALUES($1,'structure_mended',$2),($3,'item_fabricated',$4)",
        [new Date(now + 2 * s.hour), { bodyId: s.home, playerId: s.owner, buildingId: gone, revision: 1 },
          new Date(now + 3 * s.hour), { bodyId: s.home, itemKey: 'probe_cradle', hostId: gone }]);
      const universe = (await c.query('SELECT universe FROM observation_origin')).rows[0].universe;
      const { receipt } = await newReceipt(c, {
        universe, subjectId: s.home, hostId: s.home, kind: 'world', ownerId: s.owner, requestId: randomUUID(), label: 'Home',
        orderedMs: now - 1000, dueMs: now, maker: { state: 'unrecorded', makerId: null, shareBp: 0 },
      });
      const { rows: [seal] } = await c.query(
        "INSERT INTO events(kind,due_at,payload) VALUES('custody_seal',$1,$2) RETURNING id", [new Date(now), { receiptId: receipt.id }]);
      await parkWorld(c, receipt, String(seal.id));
      await c.query('DELETE FROM events WHERE id=$1', [seal.id]);
    });
    expect((await s.pads()).map((p) => p.id)).toEqual([kept]);
    expect(await s.held('ore')).toBeCloseTo(35, 6);
    expect(await s.held('carbon')).toBeCloseTo(20, 6);
    const { rows: paused } = await pool.query(
      "SELECT kind,payload FROM custody_paused WHERE payload->>'bodyId'=$1 AND kind IN ('item_fabricated','structure_mended')", [s.home]);
    expect(paused).toEqual([{ kind: 'item_fabricated', payload: { bodyId: s.home, itemKey: 'probe_cradle', hostId: kept } }]);
    expect((await pool.query("SELECT 1 FROM events WHERE processed_at IS NULL AND payload->>'bodyId'=$1", [s.home])).rowCount).toBe(0);
  });
});

describe('migration 137 on a base that has not yet received 138 and 139', () => {
  const NAME = 'atg_dev_one_pad_migration';
  let admin: pg.Client, early: pg.Pool, folder: string;
  beforeAll(async () => {
    const { maintenance } = localFixtures(config.DATABASE_URL);
    admin = new pg.Client({ connectionString: maintenance });
    await admin.connect();
    await admin.query('SELECT pg_advisory_lock(727137)');
    await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${NAME}`);
    early = createPool(maintenance.replace(/\/postgres$/, `/${NAME}`));
    folder = await mkdtemp(path.join(tmpdir(), 'before-137-'));
    for (const file of await readdir(MIGRATIONS))
      if (file < FILE) await symlink(path.join(MIGRATIONS, file), path.join(folder, file));
    await runMigrations(early, folder);
  }, 60_000);
  afterAll(async () => {
    await early?.end();
    if (folder) await rm(folder, { recursive: true });
    await admin?.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
    await admin?.end();
  });

  it('pays the stages of a machining order once, then lets 138 and 139 pass', async () => {
    const owner = (await early.query(
      `INSERT INTO players(email,password_hash,display_name,politics) VALUES($1,'x','Early','industrialist') RETURNING id`,
      [`early-${randomUUID()}@test.local`])).rows[0].id;
    const home = (await early.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,pop_as_of,colonized_at)
       VALUES('planet','Early',1,1,'early','m','temperate','C',24,$1,400,now(),now()) RETURNING id`, [owner])).rows[0].id;
    const add = async (level: number, status: string, config: object) => (await early.query(
      "INSERT INTO buildings(body_id,key,level,status,workforce,config) VALUES($1,'probe_pad',$2,$3,0,$4) RETURNING id",
      [home, level, status, config])).rows[0].id as string;
    const kept = await add(2, 'active', { investedPaid: { ore: 32, carbon: 20 } });
    // Five stages of twenty of a build order are paid: the record holds them.
    const building = await add(1, 'constructing', { investedPaid: { ore: 2, carbon: 1.25 } });
    const { rows: [order] } = await early.query(
      `INSERT INTO work_orders(body_id,kind,payload,cost,steps_done,steps_total)
       VALUES($1,'building',$2,'{"ore":8,"carbon":5}',5,20) RETURNING id`, [home, { buildingId: building }]);
    await early.query("INSERT INTO events(due_at,kind,payload) VALUES(now()+interval '1 hour','work_step',$1)", [{ orderId: order.id }]);

    for (const file of await readdir(MIGRATIONS))
      if (file >= FILE && !(await readdir(folder)).includes(file)) await symlink(path.join(MIGRATIONS, file), path.join(folder, file));
    expect(await runMigrations(early, folder)).toEqual(expect.arrayContaining([FILE, '138_farm_foods.sql', '139_works.sql']));
    expect((await early.query('SELECT id FROM buildings WHERE body_id=$1', [home])).rows).toEqual([{ id: kept }]);
    const stock = (await early.query('SELECT resource,amount_t FROM planet_stock WHERE body_id=$1 ORDER BY resource', [home])).rows;
    expect(stock).toEqual([{ resource: 'carbon', amount_t: 1.25 }, { resource: 'ore', amount_t: 2 }]);
    expect((await early.query('SELECT 1 FROM work_orders')).rowCount).toBe(0);
    expect((await early.query("SELECT 1 FROM events WHERE kind='work_step'")).rowCount).toBe(0);
  });
});
