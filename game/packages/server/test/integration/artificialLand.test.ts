/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/GAME_BOOK.md §§3, 9, 18 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 */
/**
 * Artificial land and foreign schemas, from the outside. Every refusal is a
 * direct request with the session of a captain. The clocks are given, so the
 * file holds at ×1 and at ×3600 without a wait.
 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  BUILDINGS, LAND_RESTART_HOURS, landUpkeep, planetTechAvailability, planStockKey, type BuildingKey, type SchemaLevel, type TechNodeKey,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { gradeStoredSchemas } from '../../src/db/migrate.js';
import { destroyBuilding } from '../../src/services/combatDamage.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { fabricateGear } from '../../src/services/gear.js';
import { demolishBuilding, levelUpBuilding, placeBuilding, planetDetail, useBuildingPlan } from '../../src/services/planets.js';
import { createSession } from '../../src/services/sessions.js';
import { gameNow } from '../../src/sim/devClock.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool, server: FastifyInstance;
const deployment = config.TIME_SCALE;
const useScale = (value: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = value; };
beforeAll(async () => { pool = await createTestPool(); server = await buildServer({ pool, config }); });
afterEach(() => useScale(deployment));
afterAll(async () => { await server.close(); await pool.end(); });

/** A drawn DNA that holds some designs and lacks others. No two bodies share a seed. */
const drawn = new Set<string>();
function seedOf(has: TechNodeKey[], lacks: TechNodeKey[], reach: Partial<Record<TechNodeKey, number>> = {}): string {
  for (let i = 0; i < 20_000; i++) {
    const seed = `land-${i}`;
    if (drawn.has(seed)) continue;
    const { available, maxLevel } = planetTechAvailability(seed);
    if (has.every((k) => available.has(k)) && !lacks.some((k) => available.has(k)) &&
      Object.entries(reach).every(([k, level]) => maxLevel.get(k as TechNodeKey) === level)) {
      drawn.add(seed);
      return seed;
    }
  }
  throw new Error('No seed for this DNA.');
}
const foreign = () => seedOf(['telescope', 'mine'], ['obs_station', 'crystal_extractor']);
const TILES = 12;

async function shore(scale: number, opts: { size?: 's' | 'm' | 'l'; land?: number; seed?: string; cells?: number } = {}) {
  useScale(scale);
  const s = new CombatSite(pool), owner = await s.player('Harbour'), rival = await s.player('Rival');
  await s.planet(owner, { dx: 900, starter: true });
  const body = await s.planet(owner, { size: opts.size ?? 'l' });
  // Few residents with a full larder: the cells are the only thing that runs out.
  await pool.query(`UPDATE bodies SET seed=$2,population=300,pop_children=0,pop_seniors=0 WHERE id=$1`, [body, opts.seed ?? foreign()]);
  for (const r of ['water', 'food_1', 'food_2', 'food_3', 'oxygen']) await s.stock(body, r, 300);
  for (const key of ['artificial_land', 'depot', 'mine', 'telescope', 'solar_field'])
    await pool.query('INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,$2)', [body, key]);
  await s.building(body, 'warehouse', 3);
  await s.stock(body, 'fuel_cells', opts.cells ?? 100);
  const land = opts.land ? await s.building(body, 'artificial_land', opts.land) : '';
  const cookies = new Map<string, string>();
  for (const id of [owner, rival]) cookies.set(id, 'atg_session=' + (await createSession(pool, id)).token);
  const post = (url: string, payload: object = {}, who = owner) =>
    server.inject({ method: 'POST', url: `/planets/${body}${url}`, headers: { cookie: cookies.get(who)! }, payload })
      .then((r) => ({ status: r.statusCode, ...r.json() }));
  const build = (building: BuildingKey, tileIndex: number | null, recipe?: string, who = owner) =>
    post('/build', { building, tileIndex, ...(recipe && { recipe }) }, who);
  const settle = (at: number) => combatTransaction(pool, async (c) => {
    await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [body]);
    return recomputePlanetRates(c, body, at);
  });
  const on = async (key: BuildingKey, tile: number, level = 1) => (await s.row(
    `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index) VALUES($1,$2,$3,'active',0,$4) RETURNING id`,
    [body, key, level, tile]))!.id as string;
  const site = (id: string) => s.row('SELECT * FROM buildings WHERE id=$1', [id]);
  const schema = async (design: BuildingKey, level: SchemaLevel = 1) => (await s.row(
    'INSERT INTO planet_items(body_id,item_key) VALUES($1,$2) RETURNING id', [body, planStockKey(design, level)]))!.id as string;
  const schemas = async () => (await pool.query('SELECT item_key FROM planet_items WHERE body_id=$1 ORDER BY item_key', [body])).rows.map((r) => r.item_key);
  const read = (node: TechNodeKey, schemaLevel?: SchemaLevel, who = owner) =>
    post('/unlock', { node, usePlan: true, ...(schemaLevel && { schemaLevel }) }, who);
  const cap = async (node: string) => (await s.row('SELECT level_cap FROM tech_unlocks WHERE body_id=$1 AND node_key=$2', [body, node]))?.level_cap;
  const detail = (at = s.now) => planetDetail(pool, owner, body, at);
  return { s, owner, rival, body, land, post, build, settle, on, site, schema, schemas, read, cap, detail,
    day: 86_400_000 / scale, hour: 3_600_000 / scale };
}

describe.each([1, 3600])('artificial land at ×%i', (scale) => {
  it('is refused on a poison world, on an artificial world, twice, on a plot, and to another captain', async () => {
    const t = await shore(scale);
    expect(await t.build('artificial_land', 3)).toMatchObject({ error: 'tile_invalid' });
    expect([403, 404]).toContain((await t.build('artificial_land', null, undefined, t.rival)).status);
    await pool.query(`UPDATE bodies SET config=config||'{"artificial":true}' WHERE id=$1`, [t.body]);
    expect(await t.build('artificial_land', null)).toMatchObject({ error: 'unbuildable' });
    await pool.query("UPDATE bodies SET config=config-'artificial',climate='poison',tiles=0 WHERE id=$1", [t.body]);
    expect(await t.build('artificial_land', null)).toMatchObject({ error: 'unbuildable' });
    expect((await t.detail()).land).toBeNull();
    await pool.query("UPDATE bodies SET climate='temperate',tiles=$2 WHERE id=$1", [t.body, TILES]);
    expect((await t.build('artificial_land', null)).status).toBe(200);
    expect(await t.build('artificial_land', null)).toMatchObject({ error: 'max_instances' });
  });

  it('starts without its materials and opens its plot only at the end of the works', async () => {
    const t = await shore(scale, { cells: 0 });
    const { buildingId } = await placeBuilding(pool, t.owner, t.body, 'artificial_land', null, { nowMs: t.s.now, timeScale: scale });
    const work = await t.s.row('SELECT * FROM works WHERE building_id=$1', [buildingId]);
    expect(work).toMatchObject({ state: 'waiting' });
    expect(Number(work!.total_ms)).toBe(BUILDINGS.artificial_land.buildHoursByLevel![0]! * t.hour);
    expect(await t.build('depot', TILES)).toMatchObject({ error: 'tile_invalid' });
    for (const [good, tons] of Object.entries(BUILDINGS.artificial_land.placementCost)) await t.s.stock(t.body, good, tons! + 50);
    await t.settle(t.s.now + 1);
    const { completes_at } = (await t.site(buildingId))!;
    await t.settle(+completes_at);
    await t.s.edge('construction_complete', { buildingId });
    expect(await t.site(buildingId)).toMatchObject({ status: 'active', level: 1, tile_index: null });
    const { land } = await t.detail(+completes_at + 1);
    expect(land).toMatchObject({ limit: 3, plots: 1, used: 0, powered: true, upkeepCells: landUpkeep(1) });
  });

  it.each([['s', 1], ['m', 2], ['l', 3]] as const)('stops at the level of a world of size %s', async (size, limit) => {
    const t = await shore(scale, { size, land: limit });
    const answer = await t.post(`/buildings/${t.land}/levelup`);
    expect(answer).toMatchObject({ error: 'max_level' });
    if (limit < 3) expect(JSON.stringify(answer)).toContain(`stops at level ${limit}`);
    expect((await t.detail()).land!.limit).toBe(limit);
  });

  it('holds ordinary buildings on its open plots, never a mine or a crystal extractor', async () => {
    const t = await shore(scale, { land: 2 });
    expect(await t.build('mine', TILES, 'extract:ore')).toMatchObject({ error: 'tile_invalid' });
    expect(await t.build('depot', TILES + 2)).toMatchObject({ error: 'tile_invalid' });
    expect(await t.build('depot', -1)).toMatchObject({ error: 'tile_invalid' });
    expect((await t.build('depot', TILES + 1)).status).toBe(200);
    expect(await t.build('depot', TILES + 1)).toMatchObject({ error: 'tile_taken' });
    expect((await t.detail(gameNow())).land!.used).toBe(1);
  });

  it('stops its buildings on the last cell, keeps everything, and starts them again with an hour of upkeep', async () => {
    const cells = landUpkeep(1) / 2, t = await shore(scale, { land: 1, cells });
    const depot = await t.on('depot', TILES), natural = await t.on('depot', 5);
    await t.settle(t.s.now);
    const outAt = Date.parse((await t.detail()).land!.outAt!);
    // Residents without a cell industry use none: only the structure draws.
    expect(outAt - t.s.now).toBeCloseTo(t.day / 2, -2);
    await t.settle(outAt - 50 / scale - 1);
    expect(await t.site(depot)).toMatchObject({ status: 'active' });
    // A reading behind the worker already tells the truth, and writes nothing.
    const late = outAt + t.hour;
    const seen = await t.detail(late);
    expect(seen.land).toMatchObject({ powered: false, plots: 1 });
    expect(seen.buildings.find((b) => b.id === depot)!.status).toBe('unpowered');
    expect(await t.site(depot)).toMatchObject({ status: 'active' });
    await t.settle(late);
    expect(await t.site(depot)).toMatchObject({ status: 'unpowered', level: 1 });
    expect(await t.site(natural)).toMatchObject({ status: 'active' });
    expect((await t.site(t.land))!.power_cut_at).toBeInstanceOf(Date);
    expect(await t.post(`/buildings/${depot}/levelup`)).toMatchObject({ error: 'not_available' });
    // Less than the hour of upkeep is not enough: it does not blink.
    const need = (landUpkeep(1) * LAND_RESTART_HOURS) / 24;
    const give = async (tons: number, at: number) => {
      await pool.query("UPDATE planet_stock SET amount_t=$2,rate_t_per_day=0,as_of=$3 WHERE body_id=$1 AND resource='fuel_cells'",
        [t.body, tons, new Date(at)]);
      await t.settle(at);
    };
    await give(need / 2, late + 1);
    expect(await t.site(depot)).toMatchObject({ status: 'unpowered' });
    await give(need * 2, late + 2);
    expect(await t.site(depot)).toMatchObject({ status: 'active' });
    expect((await t.site(t.land))!.power_cut_at).toBeNull();
  });

  it('is dismantled one plot at a time, never under a building, for half of that level', async () => {
    const t = await shore(scale, { land: 2 });
    const { placementCost, levelUpCost } = BUILDINGS.artificial_land;
    const paid = Object.fromEntries(Object.entries(placementCost).map(([r, n]) => [r, n! + (levelUpCost[0] as Record<string, number>)[r]!]));
    await pool.query("UPDATE buildings SET config=jsonb_build_object('investedPaid',$2::jsonb) WHERE id=$1", [t.land, JSON.stringify(paid)]);
    const top = await t.on('depot', TILES + 1), low = await t.on('depot', TILES);
    expect(await t.post(`/buildings/${t.land}/demolish`)).toMatchObject({ error: 'not_available' });
    await pool.query('DELETE FROM buildings WHERE id=$1', [top]);
    const review = (await t.detail()).buildings.find((b) => b.id === t.land)!.demolition;
    const { completesAt, refunded } = await demolishBuilding(pool, t.owner, t.body, t.land, { nowMs: t.s.now, timeScale: scale });
    expect(refunded).toEqual(review.returns);
    expect(refunded).toEqual(Object.fromEntries(Object.entries(levelUpCost[0]!).map(([r, n]) => [r, n! / 2])));
    // The plot closes at once, the other one goes on.
    expect((await t.detail()).land).toMatchObject({ plots: 1, used: 1 });
    expect(await t.build('depot', TILES + 1)).toMatchObject({ error: 'tile_invalid' });
    await t.s.edge('demolition_complete', { buildingId: t.land });
    expect(+completesAt).toBeGreaterThan(t.s.now);
    const left = (await t.site(t.land))!;
    expect(left).toMatchObject({ status: 'active', level: 1 });
    expect(left.config).toEqual({ investedPaid: placementCost });
    // Still one building on the last plot: the end of the structure is refused.
    expect(await t.post(`/buildings/${t.land}/demolish`)).toMatchObject({ error: 'not_available' });
    await pool.query('DELETE FROM buildings WHERE id=$1', [low]);
    await demolishBuilding(pool, t.owner, t.body, t.land, { nowMs: +completesAt, timeScale: scale });
    await t.s.edge('demolition_complete', { buildingId: t.land });
    expect(await t.site(t.land)).toBeUndefined();
  });

  it('keeps its plots while a level is built, and refuses to be dismantled then', async () => {
    const t = await shore(scale, { land: 1 });
    await levelUpBuilding(pool, t.owner, t.body, t.land, { nowMs: t.s.now, timeScale: scale });
    expect((await t.detail()).land!.plots).toBe(1);
    expect((await t.build('depot', TILES)).status).toBe(200);
    expect(await t.build('depot', TILES + 1)).toMatchObject({ error: 'tile_invalid' });
    expect(await t.post(`/buildings/${t.land}/demolish`)).toMatchObject({ error: 'not_available' });
  });

  it('passes to the conqueror, and takes its buildings down when it falls', async () => {
    const t = await shore(scale, { land: 1 });
    const depot = await t.on('depot', TILES), natural = await t.on('depot', 5);
    await combatTransaction(pool, (c) => conquer(c, {
      id: randomUUID(), actor_id: randomUUID(), body_id: t.body, owner_id: t.rival, defender_id: t.owner,
    } as never, 'Frosthaven', t.s.now));
    expect((await planetDetail(pool, t.rival, t.body, t.s.now)).land).toMatchObject({ plots: 1, used: 1 });
    await combatTransaction(pool, (c) => destroyBuilding(c, t.land, { x: t.s.x, y: t.s.y }, t.s.now));
    expect(await t.site(t.land)).toBeUndefined();
    expect(await t.site(depot)).toBeUndefined();
    expect(await t.site(natural)).toBeDefined();
  });
});

describe.each([1, 3600])('foreign schemas at ×%i', (scale) => {
  it('teaches a design that the DNA lacks, for artificial land alone and up to its level', async () => {
    const t = await shore(scale, { land: 2 });
    expect(await t.post('/unlock', { node: 'obs_station' })).toMatchObject({ error: 'not_available' });
    await t.schema('obs_station', 2);
    expect([403, 404]).toContain((await t.read('obs_station', 2, t.rival)).status);
    expect(await t.read('obs_station', 3)).toMatchObject({ error: 'insufficient_resources' });
    expect((await t.read('obs_station')).status).toBe(200);
    expect(await t.cap('obs_station')).toBe(2);
    expect((await t.detail()).tech).toMatchObject({ foreign: { obs_station: 2 }, maxLevel: { obs_station: 2 }, schemas: {} });
    expect(await t.build('obs_station', 4)).toMatchObject({ error: 'tile_invalid' });
    expect((await t.build('obs_station', TILES)).status).toBe(200);
    // A finished one, to raise it.
    const high = await t.on('obs_station', TILES + 1, 2);
    expect(await t.post(`/buildings/${high}/levelup`)).toMatchObject({ error: 'max_level' });
    await t.schema('obs_station', 3);
    expect((await t.read('obs_station', 3)).status).toBe(200);
    expect(await t.cap('obs_station')).toBe(3);
    expect((await t.post(`/buildings/${high}/levelup`)).status).toBe(200);
    // Standing there does not put the design in the DNA of the world.
    expect((await t.detail()).tech).toMatchObject({ foreign: { obs_station: 3 } });
  });

  it('refuses and keeps a schema that teaches nothing new', async () => {
    const t = await shore(scale, { land: 1 });
    for (const level of [2, 1, 2] as const) await t.schema('obs_station', level);
    await useBuildingPlan(pool, t.owner, t.body, 'obs_station', t.s.now);
    const kept = await t.schemas();
    expect(kept).toEqual([planStockKey('obs_station'), planStockKey('obs_station', 2)]);
    for (const level of [1, 2] as const) expect(await t.read('obs_station', level)).toMatchObject({ error: 'already_unlocked' });
    await t.schema('mine', 3);
    expect(await t.read('mine', 3)).toMatchObject({ error: 'already_unlocked' });
    expect(await t.schemas()).toHaveLength(3);
  });

  it('keeps the required technologies, and never builds a design that needs natural ground', async () => {
    const t = await shore(scale, { land: 1 });
    await t.schema('refinery');
    expect(await t.read('refinery')).toMatchObject({ error: 'prereq_missing' });
    expect(await t.schemas()).toEqual([planStockKey('refinery')]);
    await t.schema('crystal_extractor');
    expect((await t.read('crystal_extractor')).status).toBe(200);
    for (const tile of [4, TILES]) expect(await t.build('crystal_extractor', tile, 'extract:crystal_cold')).toMatchObject({ error: 'unbuildable' });
  });

  it('leaves a design of the DNA on either ground, with the level of the DNA', async () => {
    const seed = seedOf(['obs_station', 'telescope'], [], { obs_station: 2 });
    const t = await shore(scale, { land: 1, seed });
    await t.schema('obs_station', 1);
    expect((await t.read('obs_station')).status).toBe(200);
    expect(await t.cap('obs_station')).toBeNull();
    expect((await t.detail()).tech).toMatchObject({ foreign: {}, maxLevel: { obs_station: 2 } });
    expect((await t.build('obs_station', 4)).status).toBe(200);
  });

  it('prints the level that the world can reach, for a design of its DNA or a foreign one', async () => {
    const seed = seedOf(['mine', 'telescope', 'spaceport'], ['obs_station'], { mine: 3 });
    const t = await shore(scale, { seed });
    await t.s.building(t.body, 'spaceport');
    await t.s.building(t.body, 'warehouse', 3);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key,level_cap) VALUES($1,'obs_station',2)", [t.body]);
    for (const [design, level] of [['mine', 3], ['obs_station', 2]] as const) {
      await fabricateGear(pool, t.owner, t.body, planStockKey(design), { nowMs: t.s.now, timeScale: scale });
      const work = await t.s.row("SELECT payload FROM works WHERE body_id=$1 AND kind='item' ORDER BY seq DESC LIMIT 1", [t.body]);
      expect(work!.payload.itemKey).toBe(planStockKey(design, level));
    }
  });
});

describe('the database', () => {
  it('refuses a second structure, a structure on a plot, staff on it and a dark building without a plot', async () => {
    const t = await shore(deployment, { land: 1 });
    await expect(t.s.building(t.body, 'artificial_land')).rejects.toThrow('buildings_one_land_per_body');
    await expect(pool.query('UPDATE buildings SET tile_index=9 WHERE id=$1', [t.land])).rejects.toThrow('buildings_tile_contract');
    await expect(pool.query('UPDATE buildings SET workforce=5 WHERE id=$1', [t.land])).rejects.toThrow('buildings_land_alone');
    await expect(pool.query("UPDATE buildings SET status='unpowered' WHERE id=$1", [t.land])).rejects.toThrow('buildings_power');
    await expect(pool.query("UPDATE tech_unlocks SET level_cap=4 WHERE body_id=$1", [t.body])).rejects.toThrow('level_cap');
  });

  it('goes back and comes again: nothing is lost in silence, and old schemas take the level of their world', async () => {
    const sql = (path: string) => readFile(new URL(`../../migrations/${path}162_artificial_land.sql`, import.meta.url), 'utf8');
    const up = await sql(''), down = await sql('return/');
    const seed = seedOf(['mine'], ['obs_station'], { mine: 3 });
    const t = await shore(deployment, { land: 1, seed });
    const hold = await t.s.ship(t.owner, 'Gull', { category: 'cargo', size: 's', crew: 1 });
    await pool.query('UPDATE ships SET item_cargo=$2 WHERE id=$1', [hold, JSON.stringify([planStockKey('farm', 2), 'cargo_netting'])]);
    await t.schema('mine', 2);
    await t.schema('obs_station', 3);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SAVEPOINT whole');
      await expect(c.query(down)).rejects.toThrow('dismantle the artificial land');
      await c.query('ROLLBACK TO whole');
      await c.query("DELETE FROM buildings WHERE key='artificial_land'");
      await c.query("UPDATE buildings SET status='active' WHERE status='unpowered'");
      await c.query("DELETE FROM works WHERE kind='item'");
      await c.query(down);
      const items = async () => (await c.query('SELECT item_key FROM planet_items WHERE body_id=$1 ORDER BY item_key', [t.body])).rows.map((r) => r.item_key);
      expect(await items()).toEqual(['plan_mine', 'plan_obs_station']);
      expect((await c.query('SELECT item_cargo FROM ships WHERE id=$1', [hold])).rows[0].item_cargo).toEqual(['plan_farm', 'cargo_netting']);
      expect((await c.query("SELECT 1 FROM information_schema.columns WHERE column_name IN ('power_cut_at','level_cap')")).rowCount).toBe(0);
      await c.query(up);
      await gradeStoredSchemas(c);
      // This DNA holds the mine up to level 3. It does not hold the other one.
      expect(await items()).toEqual(['plan_mine_l3', 'plan_obs_station']);
      expect((await c.query('SELECT item_cargo FROM ships WHERE id=$1', [hold])).rows[0].item_cargo).toEqual(['plan_farm', 'cargo_netting']);
    } finally {
      await c.query('ROLLBACK');
      c.release();
    }
  });
});
