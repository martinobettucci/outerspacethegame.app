/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/GAME_BOOK.md §9 | docs/DAT.md §14.98 | docs/SCHEMA.md §138 */
/**
 * The lines of a farm, from the outside: every refusal is a direct request with
 * the session of the captain it names. Then what a line keeps when its world is
 * damaged, taken, sold, left without people or put to sleep.
 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FOODS, type FarmLine } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { planetDetail } from '../../src/services/planets.js';
import { createSession } from '../../src/services/sessions.js';
import { processDueEvents } from '../../src/sim/events.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

const day = gameDaysToRealMs(1, config.TIME_SCALE);
let pool: pg.Pool, server: FastifyInstance, s: CombatSite;
let owner: Awaited<ReturnType<typeof asPlayer>>, rival: typeof owner, world: string, farm: string;
beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config });
});
afterAll(async () => { await server.close(); await pool.end(); });

async function asPlayer(id: string) {
  const cookie = 'atg_session=' + (await createSession(pool, id)).token;
  return { id, post: (url: string, payload: object, headers: object = { cookie }) =>
    server.inject({ method: 'POST', url, headers, payload }).then((r) => ({ status: r.statusCode, ...r.json() })) };
}
type Asker = typeof owner;
const url = (id = farm) => `/planets/${world}/buildings/${id}`;
const fit = (line: number | undefined, recipe: string, who: Asker = owner, id = farm) => who.post(url(id) + '/retool', { recipe, ...(line !== undefined && { line }) });
const turn = (line: number, on: boolean, who: Asker = owner, id = farm) => who.post(url(id) + '/lines', { line, on });
const row = async () => (await pool.query('SELECT recipe, lines, level, status FROM buildings WHERE id=$1', [farm])).rows[0] as
  { recipe: string; lines: FarmLine[] | null; level: number; status: string };
const lines = async () => (await row()).lines!.map(({ recipe, on }) => [recipe, on]);
/** What the captain reads on the panel of the farm. */
const panel = async (who = owner.id) => (await planetDetail(pool, who, world)).buildings.find((b) => b.id === farm)!.lines!;
const batches = async (who?: string) => (await panel(who)).map((l) => l.effBatchesPerDay ?? 0);
const level = (n: number) => pool.query('UPDATE buildings SET level=$2 WHERE id=$1', [farm, n]);
async function tx<T>(body: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const result = await body(c); await c.query('COMMIT'); return result; }
  catch (error) { await c.query('ROLLBACK'); throw error; } finally { c.release(); }
}
const rebase = (at = Date.now()) => tx((c) => recomputePlanetRates(c, world, at));
const store = async (resource: string, tonnes: number) => { await s.stock(world, resource, tonnes); await rebase(); };
const events = async (kind: string) => (await pool.query(
  "SELECT id, due_at, payload FROM events WHERE kind=$1 AND processed_at IS NULL AND payload->>'buildingId'=$2", [kind, farm])).rows;

beforeEach(async () => {
  s = new CombatSite(pool);
  owner = await asPlayer(await s.player('Farmer'));
  rival = await asPlayer(await s.player('Rival'));
  await s.planet(owner.id, { dx: 900, starter: true });
  world = await s.planet(owner.id, { size: 'l' });
  farm = await s.building(world, 'farm', 3);
  await s.building(world, 'warehouse', 3);
  await pool.query("UPDATE buildings SET recipe='food_1', workforce=175 WHERE id=$1", [farm]);
  await pool.query('UPDATE bodies SET population=1500, pop_children=0, pop_seniors=0 WHERE id=$1', [world]);
  // A settled team, at the crew that works best.
  await pool.query('UPDATE buildings SET staffed_at=NULL WHERE body_id=$1', [world]);
  for (const r of ['carbon', 'water', 'oxygen', 'phosphor', 'sulfur', 'silicon']) await s.stock(world, r, 60);
  await rebase();
});

describe('the refusals', () => {
  it('never lets a farm have more foods than its level', async () => {
    await level(1);
    expect(await fit(1, 'food_2')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    await level(2);
    expect((await fit(1, 'food_2')).status).toBe(200);
    expect(await fit(2, 'food_3')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await lines()).toEqual([['food_1', true], ['food_2', true]]);
    // A line that no level gives is not even an order.
    for (const line of [3, -1, 0.5]) expect((await fit(line, 'food_3')).status).toBe(400);
  });
  it('refuses another recipe, the same food twice, and a line out of order', async () => {
    for (const recipe of ['med_1', 'extract:ore', 'engine_hot', 'food_9']) expect(await fit(1, recipe)).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await fit(1, 'food_1')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await fit(0, 'food_1')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await fit(2, 'food_2')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await turn(1, false)).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect((await row()).lines).toBeNull();
    // A refit names its food at once: nobody else may take it meanwhile.
    expect((await fit(0, 'food_2')).status).toBe(200);
    expect(await fit(1, 'food_2')).toMatchObject({ status: 400, error: 'recipe_invalid' });
    expect(await fit(0, 'food_3')).toMatchObject({ status: 409, error: 'not_available' });
  });
  it('refuses another captain, a visitor and another building', async () => {
    expect([403, 404]).toContain((await fit(1, 'food_2', rival)).status);
    expect([403, 404]).toContain((await turn(0, false, rival)).status);
    expect((await owner.post(url() + '/lines', { line: 0, on: false }, {})).status).toBe(401);
    expect((await owner.post(url() + '/retool', { line: 1, recipe: 'food_2' }, {})).status).toBe(401);
    const lab = await s.building(world, 'lab', 3);
    await pool.query("UPDATE buildings SET recipe='med_1' WHERE id=$1", [lab]);
    expect(await turn(0, false, owner, lab)).toMatchObject({ status: 409, error: 'not_available' });
    expect(await fit(1, 'med_2', owner, lab)).toMatchObject({ status: 409, error: 'not_available' });
    // The farm of another world, under the address of this one.
    const other = await s.building(await s.planet(owner.id, { dx: 40 }), 'farm');
    expect((await turn(0, false, owner, other)).status).toBe(404);
    expect((await row()).lines).toBeNull();
  });
  it('is kept by the database whatever writes to it', async () => {
    const write = (value: FarmLine[]) => pool.query('UPDATE buildings SET lines=$2 WHERE id=$1', [farm, JSON.stringify(value)]);
    await level(2);
    const line = (recipe: string) => ({ recipe, on: true }) as FarmLine;
    for (const wrong of [FOODS.map(line), [line('food_1'), line('food_1')], [line('med_1')], [line('food_2')], []])
      await expect(write(wrong)).rejects.toThrow('buildings_farm_lines');
    await write([line('food_1'), line('food_3')]);
  });
});

describe('a farm at work', () => {
  it('fits a free line at once, in equal parts of the same batches', async () => {
    const [alone] = await batches();
    expect(alone).toBeGreaterThan(15);
    expect(await fit(1, 'food_2')).toMatchObject({ status: 200, instant: true, completesAt: null });
    expect(await batches()).toEqual([expect.closeTo(alone! / 2, 1), expect.closeTo(alone! / 2, 1)]);
    await fit(2, 'food_3');
    for (const share of await batches()) expect(share).toBeCloseTo(alone! / 3, 1);
    expect(await events('retool_complete')).toEqual([]);
  });
  it('refits one line while the others keep the whole farm', async () => {
    const [alone] = await batches();
    await fit(1, 'food_2');
    const order = await fit(0, 'food_3');
    expect(order).toMatchObject({ status: 200, instant: false });
    expect((await row()).status).toBe('active');
    expect(await panel()).toMatchObject([{ recipe: 'food_3', limiting: 'retooling' }, { recipe: 'food_2', limiting: 'ok' }]);
    expect((await batches())[1]).toBeCloseTo(alone!, 1);
    // It may be stopped meanwhile, and stays stopped when it is ready.
    expect((await turn(0, false)).status).toBe(200);
    const [end] = await events('retool_complete');
    expect(end.due_at.getTime()).toBe(Date.parse(order.completesAt));
    await tx((c) => baseHandlers(config.TIME_SCALE).retool_complete!(c, { id: end.id, kind: 'retool_complete', dueAt: end.due_at, payload: end.payload }));
    expect((await row()).lines).toEqual([{ recipe: 'food_3', on: false }, { recipe: 'food_2', on: true }]);
    expect((await row()).recipe).toBe('food_3');
  });
  it('stops and starts any line, the first and the last one too', async () => {
    const [alone] = await batches();
    await turn(0, false);
    expect(await panel()).toMatchObject([{ on: false, limiting: 'stopped' }]);
    expect(await batches()).toEqual([0]);
    await turn(0, true);
    expect((await batches())[0]).toBeCloseTo(alone!, 2);
  });
  it('gives the share of a dry line away at the hour it dries, and back with its input, once each', async () => {
    await fit(1, 'food_2');
    const [each] = await batches();
    await pool.query('DELETE FROM events WHERE processed_at IS NULL');
    // One day of phosphor. The worker finds the hour alone.
    await store('phosphor', each!);
    const { failed, processed } = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs: Date.now() + 1.5 * day });
    expect(failed).toBe(0);
    expect(processed).toBeLessThan(12);
    const at = Date.now() + 1.5 * day;
    const rates = await tx((c) => recomputePlanetRates(c, world, at));
    const farmed = () => rates.rates.industries.find((i) => i.buildingId === farm)!.lines!;
    expect(farmed()).toMatchObject([{ limiting: 'input:phosphor', effBatchesPerDay: 0 }, { limiting: 'ok', effBatchesPerDay: expect.closeTo(each! * 2, 1) }]);
    // Dry, it stays dry: the store does not move, whatever the hour.
    expect((await pool.query("SELECT amount_t, rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource='phosphor'", [world])).rows)
      .toEqual([{ amount_t: 0, rate_t_per_day: 0 }]);
    const back = await tx(async (c) => {
      await c.query("UPDATE planet_stock SET amount_t=60, as_of=$2 WHERE body_id=$1 AND resource='phosphor'", [world, new Date(at)]);
      return recomputePlanetRates(c, world, at);
    });
    expect(back.rates.industries.find((i) => i.buildingId === farm)!.lines!.map((l) => l.effBatchesPerDay))
      .toEqual([expect.closeTo(each!, 1), expect.closeTo(each!, 1)]);
  });
});

describe('what happens to the world', () => {
  const three = async () => { await fit(1, 'food_2'); await fit(2, 'food_3'); await turn(1, false); };
  it('loses its last lines with its levels, and the refit of a lost line ends on nothing', async () => {
    await three();
    await level(2);
    expect(await lines()).toEqual([['food_1', true], ['food_2', false]]);
    // A second line under refit, and the level that carries it is lost.
    await turn(1, true);
    expect((await fit(1, 'food_3')).instant).toBe(false);
    const [end] = await events('retool_complete');
    await level(1);
    expect(await lines()).toEqual([['food_1', true]]);
    await tx((c) => baseHandlers(config.TIME_SCALE).retool_complete!(c, { id: end.id, kind: 'retool_complete', dueAt: end.due_at, payload: end.payload }));
    expect(await lines()).toEqual([['food_1', true]]);
    // The level comes back without its food: the line is free, and fitted at once.
    await level(2);
    expect(await fit(1, 'food_3')).toMatchObject({ status: 200, instant: true });
  });
  it('keeps its lines for the captain who takes it', async () => {
    await three();
    await pool.query('DELETE FROM events');
    await tx(async (c) => {
      await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
      await conquer(c, { id: randomUUID(), actor_id: randomUUID(), body_id: world, owner_id: rival.id, defender_id: owner.id }, 'Frosthaven', Date.now());
    });
    expect(await lines()).toEqual([['food_1', true], ['food_2', false], ['food_3', true]]);
    expect([403, 404]).toContain((await turn(1, true)).status);
    expect((await turn(1, true, rival)).status).toBe(200);
    expect((await panel(rival.id)).map((l) => l.on)).toEqual([true, true, true]);
  });
  it('keeps its lines in the ruins, for the people who come back', async () => {
    await three();
    const before = await lines();
    await tx(async (c) => {
      const snap = await recomputePlanetRates(c, world, Date.now());
      await extinguishPlanet(c, snap, Date.now(), { countRemainingAsDeaths: false });
    });
    expect((await pool.query('SELECT owner_id, population FROM bodies WHERE id=$1', [world])).rows[0]).toEqual({ owner_id: null, population: 0 });
    expect(await lines()).toEqual(before);
    expect([403, 404]).toContain((await turn(1, true)).status);
  });
});
