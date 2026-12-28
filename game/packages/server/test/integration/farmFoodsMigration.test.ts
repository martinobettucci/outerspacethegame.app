/** @verifies docs/BACKLOG.md#O5-27 | docs/SCHEMA.md §138 | docs/DESIGN_GUIDE.md §4.2/§5.1 | docs/DAT.md §14.90/§14.98 */
/**
 * Migration 138 on careers written before it. The test owns its database: it
 * stops at migration 135, writes crews and worlds in the former shape, applies
 * 138, lets the real worker run, then applies the written rollback.
 */
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crewOutlook, FOODS, SeededStream, watchOf, type People } from '@atg/shared';
import { config } from '../../src/config.js';
import { runMigrations } from '../../src/db/migrate.js';
import { createPool } from '../../src/db/pool.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { localFixtures } from './reservation.js';

const MIGRATIONS = path.resolve(import.meta.dirname, '../../migrations');
const FILE = '138_farm_foods.sql';
// Its rule names the column that 138 writes. It never runs before.
const SKY = '145_sky_power.sql';
const NAME = 'atg_dev_farm_foods_migration';
const day = gameDaysToRealMs(1, config.TIME_SCALE);
let pool: pg.Pool, admin: pg.Client, folder: string, sql: string;

beforeAll(async () => {
  const { maintenance } = localFixtures(config.DATABASE_URL);
  admin = new pg.Client({ connectionString: maintenance });
  await admin.connect();
  // One run at a time on this server. The lock leaves with the connection.
  await admin.query('SELECT pg_advisory_lock(727138)');
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  pool = createPool(maintenance.replace(/\/postgres$/, `/${NAME}`));
  folder = await mkdtemp(path.join(tmpdir(), 'before-138-'));
  for (const file of await readdir(MIGRATIONS))
    // The later ones are there: a base that received 139 first gets 138 now.
    if (file !== FILE && file !== SKY) await symlink(path.join(MIGRATIONS, file), path.join(folder, file));
  await runMigrations(pool, folder);
  // Only the events of these careers run, not the standing ones of the server.
  await pool.query('DELETE FROM events');
  sql = await readFile(path.join(MIGRATIONS, FILE), 'utf8');
}, 60_000);
afterAll(async () => {
  await pool?.end();
  if (folder) await rm(folder, { recursive: true });
  await admin?.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin?.end();
});

type Former = Partial<Record<'food' | 'cultured' | 'water' | 'oxygen' | 'cells' | 'silicon', number>>;
/** The former rule, day by day: a human ate ordinary food, then cultured meals.
 * A Vess ate cultured meals, then ordinary food with silicon. Returns the days
 * before the first loss, and what is left after `span` of them. */
function formerly(store: Former, h: number, v: number, span = Infinity) {
  const s = { food: 0, cultured: 0, silicon: 0, water: 0, ...store };
  let days = 0;
  for (;;) {
    const d = { food: 0, cultured: 0, silicon: 0, water: (h + v * 0.8) / 1000 };
    if (h) { if (s.food > 1e-12) d.food += h / 1000; else if (s.cultured > 1e-12) d.cultured += h / 1000; else break; }
    if (v) {
      if (s.cultured > 1e-12) d.cultured += (v * 0.8) / 1000;
      else if (s.food > 1e-12 && s.silicon > 1e-12) { d.food += v / 1000; d.silicon += v / 10_000; } else break;
    }
    if (s.water <= 1e-12) break;
    const keys = ['food', 'cultured', 'silicon', 'water'] as const;
    const step = Math.min(span - days, ...keys.map((k) => (d[k] ? s[k] / d[k] : Infinity)));
    for (const k of keys) s[k] = Math.max(0, s[k] - d[k] * step);
    days += step;
    if (days >= span - 1e-12) break;
  }
  return { days, left: s };
}

/** A crew whose clock has run for `elapsed` days, as the former server wrote it. */
async function crew(owner: string, people: People[], store: Former, elapsed: number, opts: Parameters<CombatSite['ship']>[2] = {}, clock = true) {
  const s = new CombatSite(pool), count = (p: People) => people.filter((x) => x === p).length;
  const id = await s.ship(owner, 'Veteran', { category: 'cargo', size: people.length > 1 ? 'm' : 's', crew: 0, ...opts });
  for (const p of people) await pool.query(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id)
       VALUES('she',1,$1,$2,'pilot','common','ship',$3)`, [owner, p, id]);
  const now = Date.now(), since = now - elapsed * day, life = formerly(store, count('human'), count('vess')).days;
  await pool.query('UPDATE ships SET survival=$2,survival_as_of=$3,survival_watch=$4 WHERE id=$1',
    [id, store, new Date(since), clock ? watchOf(people) : null]);
  if (clock && Number.isFinite(life)) for (const [kind, at] of [['survival_low', Math.max(0, life - 3.5)], ['survival_out', life]] as const)
    if (since + at * day > now || kind === 'survival_out')
      await pool.query('INSERT INTO events(kind,due_at,payload) VALUES($1,$2,$3)', [kind, new Date(since + at * day), { shipId: id }]);
  const h = count('human'), v = count('vess');
  /** What the former rule had left at the date that the migration wrote. */
  const left = (at: Date) => formerly(store, h, v, (+at - since) / day).left;
  return { id, dies: since + life * day, h, v, left };
}
const hull = async (id: string) => (await pool.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
const body = async (id: string) => (await pool.query('SELECT * FROM bodies WHERE id=$1', [id])).rows[0];
const tons = async (id: string, resource: string) => Number((await pool.query(
  'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [id, resource])).rows[0]?.amount_t ?? 0);
const loss = async (id: string) => (await pool.query(
  "SELECT due_at FROM events WHERE processed_at IS NULL AND kind='survival_out' AND payload->>'shipId'=$1", [id])).rows.map((r) => +r.due_at);
const worker = async (at: number) => {
  const { failed } = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs: Math.ceil(at) });
  expect(failed).toBe(0);
};
const total = (survival: Record<string, number>) => FOODS.reduce((sum, food) => sum + survival[food]!, 0);
const pilot = (n: number, p: People): People[] => Array.from({ length: n }, () => p);

describe('migration 138', () => {
  it('takes no day of life from any crew, creates nothing and gives the silicon back', async () => {
    const s = new CombatSite(pool), owner = await s.player(), stranger = await s.player('Host');
    const home = await s.planet(owner), abroad = await s.planet(stranger);
    // The stores of the port are far over their limit, and already hold silicon.
    await s.stock(home, 'ore', 90_000);
    await s.stock(home, 'silicon', 7);
    const water = 0.2, oxygen = 1;
    const flying = await crew(owner, ['human'], { food: 0.02, water, oxygen, cultured: 0, silicon: 0 }, 5, { status: 'transit' });
    const docked = await crew(owner, ['vess'], { food: 0.01, cultured: 0.008, silicon: 0.0005, water, oxygen }, 4, { dock: home }, false);
    // A berth draws nothing from the hull. The same crew counts its days outside.
    const mixed = { food: 0.03, cultured: 0.0008, silicon: 0.001, water, oxygen };
    const guest = await crew(owner, ['human', 'vess'], mixed, 3, { dock: abroad, cargo: { silicon: 2 } }, false);
    const waiting = await crew(owner, ['human', 'vess'], mixed, 3);
    const moored = await crew(owner, [], { food: 0.2, cultured: 0.1, silicon: 0.05, water, oxygen }, 9, { status: 'warehoused' }, false);
    const fed = await crew(owner, ['vess'], { food: 0.002, cultured: 0.011, silicon: 0.0014, water, oxygen }, 6, { hover: home }, false);
    const forged = await crew(owner, ['forged'], { food: 0, cells: 0.02, silicon: 0.0002, water }, 2);
    // The worker is late: this crew lost its last ration yesterday.
    const late = await crew(owner, ['human'], { food: 0.004, water, oxygen }, 5);
    await pool.query('UPDATE ships SET auto_trade=$2 WHERE id=ANY($1::uuid[])', [[docked.id, flying.id],
      JSON.stringify([{ resource: 'silicon', belowT: 0.001, buyT: 0.01 }, { resource: 'food_1', belowT: 0.004, buyT: 0.01 }])]);
    // And sixty crews of every make, somewhere on the way.
    const rng = new SeededStream('o5-27', 'careers');
    const many: Awaited<ReturnType<typeof crew>>[] = [];
    for (let i = 0; i < 60; i++) {
      const h = Math.floor(rng.uniform(0, 4)), v = Math.floor(rng.uniform(h ? 0 : 1, 4));
      const store = { food: rng.uniform(0, 0.08), cultured: rng.uniform(0, 0.06), silicon: rng.uniform(0, 0.004), water: 1, oxygen: 5 };
      const { days } = formerly(store, h, v);
      many.push(await crew(owner, [...pilot(h, 'human'), ...pilot(v, 'vess')], store, days * rng.uniform(0, 0.95), { size: 'l' }));
    }

    await pool.query(sql);
    await pool.query(await readFile(path.join(MIGRATIONS, SKY), 'utf8'));

    let gained = 0;
    for (const c of [flying, docked, guest, waiting, ...many]) {
      const ship = await hull(c.id), left = c.left(ship.survival_as_of);
      expect(Object.keys(ship.survival)).toEqual(expect.arrayContaining(['food_1', 'food_2', 'food_3', 'oxygen', 'water']));
      for (const former of ['food', 'cultured', 'silicon']) expect(ship.survival).not.toHaveProperty(former);
      // The same tonnes, as the fine food of who is aboard.
      // A date holds whole milliseconds, four seconds of the game on a fast clock.
      expect(total(ship.survival)).toBeCloseTo(left.food + left.cultured, 6);
      expect(ship.survival.food_1).toBe(0);
      if (!c.v) expect(ship.survival.food_3).toBe(0);
      if (!c.h) expect(ship.survival.food_2).toBe(0);
      const after = crewOutlook(ship.survival, { human: c.h, forged: 0, vess: c.v }).lossDays!;
      const before = (c.dies - +ship.survival_as_of) / day;
      expect(after).toBeGreaterThanOrEqual(before - 1e-3);
      gained = Math.max(gained, after - before);
    }
    expect(gained).toBeGreaterThan(5);

    // A port of the captain takes the silicon above its limit. Elsewhere the hold does.
    const silicon = async (c: typeof docked) => c.left((await hull(c.id)).survival_as_of).silicon;
    expect(await tons(home, 'silicon')).toBeCloseTo(7 + await silicon(docked), 9);
    expect((await hull(docked.id)).cargo.silicon ?? 0).toBe(0);
    expect(await tons(abroad, 'silicon')).toBe(0);
    expect((await hull(guest.id)).cargo.silicon).toBeCloseTo(2 + await silicon(guest), 9);
    expect((await hull(forged.id)).cargo.silicon).toBeCloseTo(0.0002, 12);
    // Nobody eats from these: the reserve keeps the date and the kind it can name.
    expect((await hull(moored.id)).survival).toMatchObject({ food_1: 0, food_2: 0.2, food_3: 0.1 });
    expect((await hull(moored.id)).cargo.silicon).toBeCloseTo(0.05, 12);
    expect((await hull(fed.id)).survival).toMatchObject({ food_2: 0, food_3: expect.closeTo(0.013, 9) });
    // An order to buy silicon only filled the reserve of the Vess.
    expect((await hull(docked.id)).auto_trade.map((r: { resource: string }) => r.resource)).toEqual(['food_1']);
    expect((await hull(flying.id)).auto_trade).toHaveLength(2);

    // The worker counts every clock again. The late crew is judged on its own day.
    const now = Date.now();
    await worker(now + 1);
    expect(await hull(late.id)).toMatchObject({ status: 'derelict', owner_id: null });
    for (const c of [docked, guest]) {
      expect(await hull(c.id)).toMatchObject({ owner_id: owner, status: 'docked', survival_watch: null });
      expect(await loss(c.id)).toEqual([]);
    }
    for (const c of [flying, waiting, ...many]) {
      expect((await hull(c.id)).owner_id).toBe(owner);
      const [due, ...more] = await loss(c.id);
      expect(more).toEqual([]);
      expect(due!).toBeGreaterThanOrEqual(c.dies - Math.max(2, 1e-3 * day));
    }
    // This one would have died of hunger beside its food, for want of silicon.
    await worker(waiting.dies + 0.5 * day);
    expect((await hull(waiting.id)).owner_id).toBe(owner);
    // The preparation itself lasts an hour or two on a fast clock.
    expect((waiting.dies - now) / day).toBeCloseTo(8, 0);
    expect((await loss(waiting.id))[0]! - now).toBeGreaterThan(13 * day);
    // On the day the former rule would have taken this pilot, it still has the same end.
    await worker(flying.dies - 0.01 * day);
    expect((await hull(flying.id)).owner_id).toBe(owner);
    await worker(flying.dies + 0.01 * day);
    expect(await hull(flying.id)).toMatchObject({ status: 'derelict' });
  }, 90_000);

  it('counts one hunger for a world, awake, asleep or mobile, and keeps the later date', async () => {
    // Back to the former shape by the written rollback, then forward again.
    const rollback = sql.slice(sql.indexOf('-- Reverse'), sql.indexOf('-- The farms keep'))
      .split('\n').slice(1).map((line) => line.replace(/^--\s?/, '')).join('\n');
    const kept = await pool.query("SELECT sum((survival->>'food_1')::float8+(survival->>'food_2')::float8+(survival->>'food_3')::float8) AS t FROM ships");
    await pool.query(rollback);
    const back = await pool.query("SELECT sum((survival->>'food')::float8+(survival->>'cultured')::float8) AS t,count(*) FILTER (WHERE survival ? 'food_2')::int AS n FROM ships");
    expect(back.rows[0]).toEqual({ t: expect.closeTo(kept.rows[0].t, 9), n: 0 });
    expect((await pool.query("SELECT 1 FROM information_schema.columns WHERE table_name='buildings' AND column_name='lines'")).rowCount).toBe(0);

    await pool.query('DELETE FROM events');
    const s = new CombatSite(pool), owner = await s.player();
    const at = (n: number) => new Date(s.now + n * day).toISOString();
    const world = async (clocks: Record<string, string>) => {
      const id = await s.planet(owner);
      await pool.query('UPDATE bodies SET clock_deadlines=$2 WHERE id=$1', [id, clocks]);
      for (const [family, due] of Object.entries(clocks))
        await pool.query("INSERT INTO events(kind,due_at,payload) VALUES('pop_clock',$1,$2)", [due, { bodyId: id, family }]);
      return id;
    };
    const both = await world({ food: at(3), cultured: at(6), water: at(2) });
    const meals = await world({ cultured: at(4) });
    const calm = await world({ food: at(5) });
    const asleep = await s.planet(owner);
    await pool.query('UPDATE bodies SET clock_deadlines=$2 WHERE id=$1', [asleep, { food: at(7), cultured: at(4) }]);
    const universe = (await pool.query('SELECT universe FROM observation_origin')).rows[0].universe;
    const { rows: [receipt] } = await pool.query(
      `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,label,phase,revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
         VALUES($1,$2,$3,'world',$4,$4,'Kara','sealed',1,$5,$6,$6,$6+5184000000) RETURNING id`,
      [universe, owner, randomUUID(), asleep, s.now - 2 * day, s.now]);
    for (const [i, [family, due]] of ([['food', 7], ['cultured', 4]] as const).entries()) await pool.query(
      `INSERT INTO custody_paused(receipt_id,event_id,due_at,created_at,kind,payload,frozen_ms) VALUES($1,$2,$3,now(),'pop_clock',$4,$5)`,
      [receipt.id, 900 + i, at(due), { bodyId: asleep, family }, s.now]);
    const ark = await s.ship(owner, 'Bastion', { size: 'l' });
    await pool.query('UPDATE ships SET crusader_pop=$2 WHERE id=$1',
      [ark, { children: 0, actives: 10, seniors: 0, clock_deadlines: { food: s.now, cultured: s.now + 5 * day } }]);
    // The farms of today: at work, and in the middle of a change of food.
    const farm = async (level: number, recipe: string, status = 'active') => (await pool.query(
      `INSERT INTO buildings(body_id,key,level,status,recipe,workforce,tile_index)
         VALUES($1,'farm',$2,$3,$4,20,(SELECT count(*) FROM buildings WHERE body_id=$1)) RETURNING id`, [calm, level, status, recipe])).rows[0].id;
    const farms = [await farm(1, 'food_1'), await farm(3, 'food_3'), await farm(2, 'food_2', 'retooling')];

    await pool.query(sql);

    expect((await body(both)).clock_deadlines).toEqual({ food: at(6), water: at(2) });
    expect((await body(meals)).clock_deadlines).toEqual({ food: at(4) });
    expect((await body(calm)).clock_deadlines).toEqual({ food: at(5) });
    expect((await body(asleep)).clock_deadlines).toEqual({ food: at(7) });
    const clocks = await pool.query("SELECT payload,due_at FROM events WHERE kind='pop_clock' ORDER BY due_at");
    expect(clocks.rows.map((r) => [r.payload.bodyId, r.payload.family, r.due_at.toISOString()])).toEqual([
      [both, 'water', at(2)], [meals, 'food', at(4)], [calm, 'food', at(5)], [both, 'food', at(6)]]);
    expect((await pool.query('SELECT payload,due_at FROM custody_paused')).rows)
      .toEqual([{ payload: { bodyId: asleep, family: 'food' }, due_at: new Date(at(7)) }]);
    expect((await hull(ark)).crusader_pop.clock_deadlines).toEqual({ food: s.now + 5 * day });
    // The awake worlds are counted again, the sleeping one is left alone.
    const awake = (await pool.query("SELECT payload->>'bodyId' AS id FROM events WHERE kind='stock_edge'")).rows.map((r) => r.id);
    expect(awake).toEqual(expect.arrayContaining([both, meals, calm]));
    expect(awake).not.toContain(asleep);
    // Existing farms are not rewritten: one line on the same food.
    expect((await pool.query('SELECT recipe,status,lines FROM buildings WHERE id=ANY($1::uuid[]) ORDER BY tile_index', [farms])).rows).toEqual([
      { recipe: 'food_1', status: 'active', lines: null }, { recipe: 'food_3', status: 'active', lines: null },
      { recipe: 'food_2', status: 'retooling', lines: null }]);
  }, 60_000);

  it('refuses inconsistent lines in the database itself, and trims them with a lost level', async () => {
    const s = new CombatSite(pool), world = await s.planet(await s.player());
    const farm = await s.building(world, 'farm', 3);
    const line = (recipe: string, on: unknown = true) => ({ recipe, on });
    const store = (lines: unknown, recipe = 'food_1') =>
      pool.query('UPDATE buildings SET recipe=$2,lines=$3 WHERE id=$1', [farm, recipe, JSON.stringify(lines)]);
    for (const lines of [[], [line('food_1'), line('food_1')], [line('food_2')], [line('water')], [line('food_1', 'yes')],
      [line('food_1'), line('food_2'), line('food_3'), line('water')], {}]) await expect(store(lines)).rejects.toThrow(/buildings_farm_lines/);
    await store([line('food_1'), line('food_2', false), line('food_3')]);
    const read = async () => (await pool.query('SELECT level,recipe,lines FROM buildings WHERE id=$1', [farm])).rows[0];
    await pool.query('UPDATE buildings SET level=2 WHERE id=$1', [farm]);
    expect(await read()).toEqual({ level: 2, recipe: 'food_1', lines: [line('food_1'), line('food_2', false)] });
    await pool.query('UPDATE buildings SET level=1 WHERE id=$1', [farm]);
    expect((await read()).lines).toEqual([line('food_1')]);
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [farm]);
    expect((await read()).lines).toEqual([line('food_1')]);
    const mine = await s.building(world, 'mine', 3);
    await expect(pool.query("UPDATE buildings SET recipe='food_1',lines=$2 WHERE id=$1", [mine, JSON.stringify([line('food_1')])]))
      .rejects.toThrow(/buildings_farm_lines/);
  });
});
