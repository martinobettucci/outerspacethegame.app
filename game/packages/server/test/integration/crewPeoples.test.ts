/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.90 | docs/SCHEMA.md §138 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§7/§12 | docs/COMBAT.md §5 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DAT.md §14.90 | CLAUDE.md §15 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SETTLER_TRIP_RISK_BASE,
  CRUSADER, HULLS, PEOPLE_NEEDS, PEOPLES, STARTER_ALLOWANCE_DAYS, crewOutlook, starterStores, watchOf,
  type People, type Supplies,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { registerPlayer } from '../../src/services/players.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { transferStores } from '../../src/services/lifeSupport.js';
import { assignCrew, fleet, hoverAtCrusader, moveShip, provisionShip, undockFromCrusader } from '../../src/services/ships.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers, crewWatch } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { evalShipSurvival, rebaseShipSurvival } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const day = gameDaysToRealMs(1, config.TIME_SCALE);
const H = PEOPLE_NEEDS.human, F = PEOPLE_NEEDS.forged, V = PEOPLE_NEEDS.vess;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(() => pool.end());

const tx = async <T>(run: (c: pg.PoolClient) => Promise<T>, keep = true): Promise<T> => {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const value = await run(c);
    await c.query(keep ? 'COMMIT' : 'ROLLBACK');
    return value;
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally {
    c.release();
  }
};

/** A hull at rest in free space, whose crew and reserves are exactly these. */
async function crewed(
  crew: People[], stores: Partial<Supplies>,
  opts: { size?: 's' | 'm' | 'l'; category?: 'cargo' | 'combat'; hover?: string; cargo?: Record<string, number>; dx?: number } = {},
) {
  const s = new CombatSite(pool);
  const captain = await s.player();
  const id = await s.ship(captain, 'Table', { category: 'cargo', size: 's', crew: 0, ...opts });
  for (const people of crew) await npc(captain, people, id);
  await stock(id, stores, s.now);
  const at = (days: number) => s.now + days * day;
  const run = async (days: number) => {
    const { failed } = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs: Math.ceil(at(days)) + 1 });
    expect(failed).toBe(0);
  };
  return { s, captain, id, at, run };
}
async function npc(owner: string, people: People, ship?: string) {
  const { rows } = await pool.query(
    `INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id,stat_rolls)
       VALUES('she',1,$1,$2,'pilot','common',$3,$4,'{"settler_risk_reduction":0.04}') RETURNING id`,
    [owner, people, ship ? 'ship' : null, ship ?? null]);
  return rows[0].id as string;
}
async function stock(id: string, stores: Partial<Supplies>, now: number) {
  await pool.query('UPDATE ships SET survival=$2 WHERE id=$1',
    [id, { food_1: 0, food_2: 0, food_3: 0, water: 0, oxygen: 1, cells: 0, ...stores }]);
  await tx(async (c) => rebaseShipSurvival(c,
    (await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id])).rows[0], now));
}
const hull = async (id: string) => (await pool.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
const edges = async (id: string, from: number) => {
  const { rows } = await pool.query(
    `SELECT kind,due_at FROM events WHERE processed_at IS NULL AND payload->>'shipId'=$1
       AND kind IN ('survival_low','survival_out','crew_watch') ORDER BY due_at,id`, [id]);
  return Object.fromEntries(rows.map((e) => [e.kind, (e.due_at.getTime() - from) / day]));
};
/** Two milliseconds of rounding, in game days at this clock. */
const near = (days: number) => expect.closeTo(days, config.TIME_SCALE === 1 ? 5 : 3);

describe('each people alone', () => {
  it('a human eats, drinks and breathes, and dies at the first empty reserve', async () => {
    const { s, id, run } = await crewed(['human'], { food_2: 20 * H.food, water: 30 * H.water });
    expect(await edges(id, s.now)).toEqual({ survival_low: near(16.5), survival_out: near(20) });
    await run(20);
    expect(await hull(id)).toMatchObject({ status: 'derelict', owner_id: null, survival_watch: null });
    expect((await hull(id)).survival.water).toBeCloseTo(10 * H.water, 9);
  });

  it('a Forged needs neither food nor oxygen, stops without cells and draws nothing more', async () => {
    const { s, id, run, at } = await crewed(['forged'], { cells: 10 * F.cells, water: 30 * F.water, oxygen: 0.5 });
    expect(await edges(id, s.now)).toEqual({ survival_low: near(6.5), crew_watch: near(10) });
    await run(10);
    const stopped = await hull(id);
    expect(evalShipSurvival(stopped, at(400))).toMatchObject({
      cells: 0, oxygen: 0.5, water: expect.closeTo(20 * F.water, 9) });
    await run(400);
    expect(await hull(id)).toMatchObject({ status: 'idle' });
    expect((await hull(id)).owner_id).not.toBeNull();
    expect(await edges(id, s.now)).toEqual({});
  });

  it('a Forged without coolant stops as well, its cells untouched', async () => {
    const { s, id, run } = await crewed(['forged'], { cells: 10 * F.cells, water: 4 * F.water });
    expect((await edges(id, s.now)).crew_watch).toEqual(near(4));
    await run(9);
    expect((await hull(id)).survival.cells).toBeCloseTo(6 * F.cells, 9);
  });

  it('a Vess eats cultured meals, then staple rations, then preserved food', async () => {
    const { s, id, at } = await crewed(['vess'], {
      food_3: 10 * V.food, food_1: 4 * V.food / 0.75, food_2: 2 * V.food / 0.5, water: 40 * V.water });
    expect((await edges(id, s.now)).survival_out).toEqual(near(16));
    expect(evalShipSurvival(await hull(id), at(12))).toMatchObject({
      food_3: 0, food_1: expect.closeTo(2 * V.food / 0.75, 9), food_2: expect.closeTo(2 * V.food / 0.5, 9) });
  });

  it('any food lets a crew leave, and no food keeps it at rest', async () => {
    for (const [people, food] of [['vess', 'food_1'], ['vess', 'food_2'], ['human', 'food_3']] as const) {
      const { id, captain, s } = await crewed([people], { [food]: 0.05, water: 0.05 });
      await moveShip(pool, captain, id, { x: s.x + 5, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE });
      expect((await hull(id)).status).toBe('transit');
    }
    const { id, captain, s } = await crewed(['vess'], { water: 5 });
    await expect(moveShip(pool, captain, id, { x: s.x + 5, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE }))
      .rejects.toThrow(/no food aboard/);
  });
});

describe('a mixed crew', () => {
  const crew: People[] = ['human', 'forged', 'vess'];
  it('adds the needs of its members and keeps cultured meals for the Vess', async () => {
    const { s, id, at } = await crewed(crew, {
      food_2: 20 * H.food, food_3: 25 * V.food, cells: 12 * F.cells, water: 1 }, { size: 'm' });
    expect(await edges(id, s.now)).toEqual({ survival_low: near(12 - HULLS.cargo_m.survivalCrewDays / 4), crew_watch: near(12), survival_out: expect.any(Number) });
    const after = evalShipSurvival(await hull(id), at(10));
    expect(after.food_2).toBeCloseTo(10 * H.food, 9);
    expect(after.food_3).toBeCloseTo(15 * V.food, 9);
    expect(after.water).toBeCloseTo(1 - 10 * (H.water + F.water + V.water), 9);
    expect(after.oxygen).toBeCloseTo(1 - 10 * (H.oxygen + V.oxygen), 9);
  });

  it('gives the same result when the worker wakes after several edges', async () => {
    const stores = { food_2: 20 * H.food, food_3: 40 * V.food, cells: 5 * F.cells, water: 1 };
    const prompt = await crewed(crew, stores, { size: 'm' });
    const late = await crewed(crew, stores, { size: 'm' });
    for (const days of [2, 5, 9, 14]) await prompt.run(days);
    const a = evalShipSurvival(await hull(prompt.id), prompt.at(18));
    const b = evalShipSurvival(await hull(late.id), late.at(18));
    for (const key of ['food_1', 'food_2', 'food_3', 'water', 'cells'] as const) expect(a[key]).toBeCloseTo(b[key], 8);
  });
});

describe('standby and wake', () => {
  it('refuses a departure below the active crew, then flies once the cells are loaded', async () => {
    const { s, id, captain } = await crewed(['forged'], { water: 0.01 }, { cargo: { fuel_cells: 1 } });
    const go = () => moveShip(pool, captain, id, { x: s.x + 5, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE });
    const view = async () => (await fleet(pool, captain, s.now)).find((v) => v.id === id)!;
    expect(await view()).toMatchObject({ crewPeople: { forged: 1 }, survival: { standby: true } });
    const idle = (await view()).passengerRisk;
    await expect(go()).rejects.toThrow(/would go on standby/);
    const delivered = await transferStores(pool, captain, id, { shipId: id, resource: 'fuel_cells', tons: 0.003 }, s.now);
    expect(delivered.slot).toBe('cells');
    expect((await view()).survival.standby).toBe(false);
    // Asleep, the forged pilot counted for nothing. Awake, a sixth of its draw of 4 % counts.
    expect(idle).toBeCloseTo(SETTLER_TRIP_RISK_BASE, 12);
    expect((await view()).passengerRisk).toBeCloseTo(SETTLER_TRIP_RISK_BASE - 0.04 / 6, 12);
    await go();
    expect((await hull(id)).status).toBe('transit');
    // The cells of the crew are neither fuel nor toll: the hold keeps its own.
    expect((await hull(id)).cargo.fuel_cells).toBeCloseTo(0.997, 9);
  });

  it('refuses a stranger who would load those cells', async () => {
    const { s, id } = await crewed(['forged'], { water: 0.01 }, { cargo: { fuel_cells: 1 } });
    await expect(transferStores(pool, await s.player(), id, { shipId: id, resource: 'fuel_cells', tons: 0.003 }, s.now))
      .rejects.toMatchObject({ code: 'forbidden' });
    expect((await hull(id)).survival.cells).toBe(0);
  });

  it('completes a flight under way, and refuses the next one', async () => {
    const { s, id, captain, run } = await crewed(['forged'], { cells: 0.2 * F.cells, water: 0.01 });
    const leg = await moveShip(pool, captain, id, { x: s.x + 24, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE });
    const days = (leg.arrivesAt.getTime() - s.now) / day;
    expect(days).toBeGreaterThan(0.2);
    await run(days);
    expect(await hull(id)).toMatchObject({ status: 'idle', x: s.x + 24, owner_id: captain });
    await expect(moveShip(pool, captain, id, { x: s.x, y: s.y }, { nowMs: leg.arrivesAt.getTime() + 5, timeScale: config.TIME_SCALE }))
      .rejects.toThrow(/standby/);
  });

  it('a Forged on standby repels no boarding, and does again once supplied', async () => {
    const { s, id } = await crewed(['forged', 'forged', 'forged'], { water: 1 }, { size: 'm', category: 'combat' });
    const resists = async () => (await pool.query('SELECT combat_can_resist($1) AS yes', [id])).rows[0].yes;
    expect(await resists()).toBe(false);
    await stock(id, { water: 1, cells: 0.01 }, s.now);
    expect(await resists()).toBe(true);
  });
});

describe('a host serves each people whole', () => {
  it('a world without cells still feeds the living, and the Forged keeps its own reserve', async () => {
    const s = new CombatSite(pool);
    const captain = await s.player();
    const world = await s.planet(captain, { starter: true });
    for (const key of ['food_1', 'water', 'oxygen']) await s.stock(world, key, 500);
    const id = await s.ship(captain, 'Table', { category: 'cargo', size: 'm', crew: 0, hover: world });
    for (const people of ['human', 'forged', 'vess'] as const) await npc(captain, people, id);
    await pool.query('UPDATE ships SET survival=$2 WHERE id=$1',
      [id, { food_2: 0.01, food_3: 0.01, water: 0.05, oxygen: 0.05, cells: 0.01 }]);
    await tx((c) => recomputePlanetRates(c, world, s.now));
    expect((await hull(id)).survival_watch).toEqual({ human: 0, forged: 1, vess: 0 });
    await s.stock(world, 'fuel_cells', 5);
    await tx((c) => recomputePlanetRates(c, world, s.now));
    expect((await hull(id)).survival_watch).toBeNull();
    const { rows: [cells] } = await pool.query(
      "SELECT rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource='fuel_cells'", [world]);
    expect(Number(cells.rate_t_per_day)).toBeCloseTo(-F.cells, 9);
  });

  it('loads cultured meals first, and fills the missing days with staple rations', async () => {
    const s = new CombatSite(pool);
    const captain = await s.player();
    const world = await s.planet(captain, { starter: true });
    for (const key of ['food_1', 'water', 'oxygen', 'fuel_cells']) await s.stock(world, key, 500);
    await s.stock(world, 'food_3', 10 * V.food);
    const id = await s.ship(captain, 'Table', { category: 'cargo', size: 's', crew: 0, dock: world });
    await npc(captain, 'vess', id);
    await pool.query("UPDATE ships SET survival='{}' WHERE id=$1", [id]);
    const { stores } = await provisionShip(pool, captain, id, { nowMs: s.now });
    expect(stores).toMatchObject({
      food_3: expect.closeTo(10 * V.food, 6), food_1: expect.closeTo(4 * V.food / 0.75, 6), food_2: 0,
      water: expect.closeTo(14 * V.water, 9), cells: 0 });
    expect(crewOutlook(stores, watchOf(['vess'])).lossDays).toBeCloseTo(14, 2);
  });

  it('crew join beside a carrier, and live on their own hull again when they leave it in flight', async () => {
    const s = new CombatSite(pool);
    const captain = await s.player();
    const { rows: [host] } = await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,crusader_pop,crusader_infra,cargo,survival)
       VALUES($1,'combat','l','Carrier',$2,$3,'idle','{"cold":400}','cold','{"fuel_cells":1,"water":5}',
         '{"children":0,"actives":0,"seniors":0}',$4,'{}','{"food_2":4,"water":4,"oxygen":1}') RETURNING id`,
      [captain, s.x, s.y, CRUSADER.infra]);
    for (let i = 0; i < 8; i++) await npc(captain, 'human', host.id);
    const id = await s.ship(captain, 'Guest', { category: 'cargo', size: 's', crew: 0 });
    await pool.query("UPDATE ships SET survival='{\"cells\":0.002,\"water\":0.004,\"food_2\":0,\"oxygen\":0}' WHERE id=$1", [id]);
    const forged = await npc(captain, 'forged', id);
    await hoverAtCrusader(pool, captain, id, host.id, { nowMs: s.now });
    expect((await hull(id)).survival_watch).toBeNull();
    await expect(assignCrew(pool, captain, id, forged, { nowMs: s.now })).rejects.toThrow();
    const leg = await moveShip(pool, captain, host.id, { x: s.x + 24, y: s.y }, { nowMs: s.now, timeScale: config.TIME_SCALE });
    const middle = Math.round((s.now + leg.arrivesAt.getTime()) / 2);
    await undockFromCrusader(pool, captain, id, { nowMs: middle });
    const left = await hull(id);
    expect(left.survival_watch).toEqual({ human: 0, forged: 1, vess: 0 });
    expect((await edges(id, middle)).crew_watch).toEqual(near(8));
  });
});

it('buys for the reserve that an order names, at the time it will need it', async () => {
  const { s, id, captain } = await crewed(['vess'], {
    food_3: 10 * V.food, food_1: 4 * V.food / 0.75, water: 1 });
  const owner = await s.player('Host');
  const world = await s.planet(owner, { starter: true });
  await pool.query("UPDATE ships SET status='hovering',hover_body_id=$2 WHERE id=$1", [id, world]);
  await setAutoTrade(pool, captain, id, [{ resource: 'food_1', belowT: 3 * V.food, buyT: 0.002 }]);
  const { rows: [check] } = await pool.query(
    "SELECT due_at FROM events WHERE kind='auto_trade_check' AND processed_at IS NULL AND payload->>'shipId'=$1", [id]);
  // Fourteen days of real meals aboard, and an order at three of them.
  expect(Math.abs(check.due_at.getTime() - s.now - 11 * day)).toBeLessThan(5_000 + 0.01 * day);
});

it('packs the first pilot of every people for the same number of days', async () => {
  const met = new Set<string>();
  for (let i = 0; i < 60 && met.size < PEOPLES.length; i++) {
    const seed = `o238-${i}-${randomUUID()}`;
    const { spawn } = await registerPlayer(pool, {
      email: `${seed}@test.local`, displayName: `First ${i}`, password: 'One-universe-123',
      politics: 'industrialist', universeSeed: seed, luckPepper: LUCK_PEPPER });
    const { rows: [pilot] } = await pool.query('SELECT people FROM npcs WHERE id=$1', [spawn.pilotNpcId]);
    if (met.has(pilot.people)) continue;
    met.add(pilot.people);
    const { survival } = await hull(spawn.cargoShipId);
    expect(survival).toEqual(starterStores(watchOf([pilot.people])));
    const view = crewOutlook(survival, watchOf([pilot.people]));
    expect(view.standby).toBe(false);
    expect(view.next!.days).toBeCloseTo(STARTER_ALLOWANCE_DAYS, 6);
  }
  expect([...met].sort()).toEqual([...PEOPLES].sort());
}, 60_000);

it('migration 116 strands nobody and leaves orders and flights in place', async () => {
  const sql = await readFile(new URL('../../migrations/116_crew_supplies.sql', import.meta.url), 'utf8');
  const s = new CombatSite(pool);
  const captain = await s.player();
  const make = async (crew: People[], survival: object, status = 'idle') => {
    const id = await s.ship(captain, 'Veteran', { category: 'cargo', size: crew.length > 1 ? 'm' : 's', crew: 0, status });
    for (const people of crew) await npc(captain, people, id);
    await pool.query('UPDATE ships SET survival=$2,survival_as_of=$3 WHERE id=$1', [id, survival, new Date(s.now)]);
    return id;
  };
  const full = { food: 2, water: 2, oxygen: 2 };
  const human = await make(['human'], { food: 0.05, water: 0.1, oxygen: 0.1 });
  const forged = await make(['forged'], full);
  const vess = await make(['vess'], full);
  const mixed = await make(['human', 'forged', 'vess'], full);
  const moored = await make(['forged'], full, 'warehoused');
  const legacy = await make(['human'], { food: 0.05, water: 0.1 });
  const empty = await make([], full);
  await tx(async (c) => {
    await c.query('DELETE FROM events');
    await c.query('ALTER TABLE ships ADD COLUMN survival_rate_t_per_day double precision NOT NULL DEFAULT 0');
    await c.query('ALTER TABLE ships DROP COLUMN survival_watch');
    for (const id of [human, forged, vess, legacy])
      await c.query('UPDATE ships SET survival_rate_t_per_day=-0.01 WHERE id=$1', [id]);
    // Three heads and a purifier.
    await c.query("UPDATE ships SET survival_rate_t_per_day=-0.0225,accessories='[\"bilge_purifier\"]' WHERE id=$1", [mixed]);
    await c.query('UPDATE ships SET auto_trade=$2 WHERE id=$1',
      [human, JSON.stringify([{ resource: 'food_1', belowT: 0.05, buyT: 0.1 }, { resource: 'ore', belowT: 1, buyT: 2 }])]);
    await c.query("INSERT INTO events(due_at,kind,payload) VALUES (now(),'survival_out',$1),(now(),'ship_arrival',$1)", [{ shipId: human }]);
    await c.query(sql);
    // Migration 138 names each food after it. It has its own proof.
    await c.query(`UPDATE ships SET survival=(survival-'food'-'cultured'-'silicon')||jsonb_build_object(
      'food_1',0,'food_2',survival->'food','food_3',coalesce(survival->'cultured','0')) WHERE id=ANY($1::uuid[])`,
      [[human, forged, vess, mixed, moored, legacy, empty]]);
    const { rows } = await c.query('SELECT * FROM ships WHERE id=ANY($1::uuid[])',
      [[human, forged, vess, mixed, moored, legacy, empty]]);
    const by = (id: string) => rows.find((r) => r.id === id)!;
    const kinds = await c.query('SELECT kind,payload FROM events ORDER BY id');
    expect(kinds.rows.filter((e) => e.kind === 'ship_arrival')).toHaveLength(1);
    expect(kinds.rows.some((e) => e.kind === 'survival_out')).toBe(false);
    expect(kinds.rows.filter((e) => e.kind === 'crew_watch').map((e) => e.payload.shipId)
      .filter((id) => rows.some((r) => r.id === id)).sort())
      .toEqual([human, forged, vess, mixed, legacy].sort());
    for (const [id, crew] of [[human, ['human']], [forged, ['forged']], [vess, ['vess']],
      [mixed, ['human', 'forged', 'vess']], [moored, ['forged']], [legacy, ['human']]] as const) {
      const view = crewOutlook(by(id).survival, watchOf(crew));
      expect(view.standby).toBe(false);
      expect(view.next!.days).toBeGreaterThanOrEqual(STARTER_ALLOWANCE_DAYS - 1e-6);
      if (id === moored) { expect(by(id).survival_watch).toBeNull(); continue; }
      await crewWatch(c, { id: '0', kind: 'crew_watch', dueAt: new Date(s.now), payload: { shipId: id } });
      const { rows: [woken] } = await c.query('SELECT survival_watch FROM ships WHERE id=$1', [id]);
      expect(woken.survival_watch).toEqual(by(id).survival_watch);
    }
    expect(by(mixed).survival_watch).toEqual({ human: 0.75, forged: 0.75, vess: 0.75 });
    // The five days left on the running clock come on top of the allowance.
    expect(by(human).survival.food_2).toBeCloseTo(205 * H.food, 9);
    expect(by(legacy).survival.oxygen).toBeUndefined();
    expect(by(empty)).toMatchObject({ survival: { food_2: 0.2, water: 0.2, oxygen: 2 }, survival_watch: null });
    expect(by(human).auto_trade).toEqual([
      { resource: 'food_1', belowT: 0.005, buyT: 0.01 }, { resource: 'ore', belowT: 1, buyT: 2 }]);
  }, false);
}, 40_000);
