/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/SCHEMA.md §170 */
/**
 * A retool and the conversion to an Autonomous Generic Mine take a construction crew, on the real base:
 * the order, the running works, their abandon, the refusals and the migration.
 * With three foods a farm has at most one line in refit, so two lines with
 * their own crew are proved on the engine (`test/unit/constructionPace`).
 */
import { readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GENERIC_MINE, RETOOL_HOURS, refusals } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { fillRetoolTerms } from '../../src/db/migrate.js';
import {
  abandonWork, commandWork, planetDetail, restructureMine, retoolBuilding,
} from '../../src/services/planets.js';
import { createSession } from '../../src/services/sessions.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool, api: FastifyInstance;
const deployed = config.TIME_SCALE;
beforeAll(async () => { pool = await createTestPool(); api = await buildServer({ pool, config }); });
afterEach(() => { config.TIME_SCALE = deployed; });
afterAll(async () => { await api.close(); await pool.end(); });

async function tx<T>(body: (client: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const result = await body(c);
    await c.query('COMMIT');
    return result;
  } catch (error) {
    await c.query('ROLLBACK');
    throw error;
  } finally { c.release(); }
}

const sql = (name: string) => readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8');

describe.each([1, 3600])('crews on retools at ×%i', timeScale => {
  const day = 86_400_000 / timeScale;
  const hour = day / 24;
  const retoolMs = RETOOL_HOURS * hour;
  let site: CombatSite, owner: string, rival: string, world: string;
  let mine: string, farm: string, yard: string, deep: string;

  beforeEach(async () => {
    config.TIME_SCALE = timeScale;
    site = new CombatSite(pool);
    // A militarist government has no instant retool.
    owner = await site.player('Fitter');
    rival = await site.player('Rival');
    await site.planet(owner, { starter: true, dx: 900 });
    world = await site.planet(owner);
    mine = await site.building(world, 'mine', 1);
    farm = await site.building(world, 'farm', 3);
    yard = await site.building(world, 'shipyard', 2);
    deep = await site.building(world, 'mine', 3);
    await pool.query("UPDATE buildings SET recipe='extract:ore' WHERE id=$1", [mine]);
    await pool.query("UPDATE buildings SET recipe='extract:gold' WHERE id=$1", [deep]);
    await pool.query(`UPDATE buildings SET recipe='food_1',
      lines='[{"recipe":"food_1","on":true},{"recipe":"food_2","on":true}]' WHERE id=$1`, [farm]);
    await pool.query("UPDATE buildings SET recipe='engine_hot' WHERE id=$1", [yard]);
    await pool.query('UPDATE bodies SET population=2000, pop_children=0, pop_seniors=0 WHERE id=$1', [world]);
    await pool.query('UPDATE buildings SET staffed_at=NULL WHERE body_id=$1', [world]);
    for (const r of ['carbon', 'water', 'phosphor', 'sulfur', 'silicon', 'ore']) await site.stock(world, r, 80);
    await rebase(site.now);
  });

  const rebase = (at: number) => tx(c => recomputePlanetRates(c, world, at));
  const read = (at: number, who = owner) => planetDetail(pool, who, world, at);
  const building = (id: string) => site.row('SELECT * FROM buildings WHERE id=$1', [id]);
  const works = (id: string) => site.row(
    'SELECT * FROM works WHERE (building_id=$1 OR host_id=$1) AND closed_at IS NULL', [id]);
  const retool = (id: string, recipe: string, workers?: number, line?: number, at = site.now) =>
    retoolBuilding(pool, owner, world, id, recipe, { nowMs: at, timeScale, workers, line });
  const crew = async (id: string, workers: number, at: number, who = owner) =>
    commandWork(pool, who, world, (await works(id))!.id, { action: 'workers', workers }, at);
  const due = async (id: string) => (await building(id))!.completes_at.getTime() as number;
  const onWorks = async (at: number) => (await read(at)).demographics.onWorks;

  it('signs the crew with the order, reads it like a construction and delivers sooner', async () => {
    const { completesAt } = await retool(mine, 'extract:silicon', 20);
    const end = site.now + Math.round(0.7 * retoolMs);
    expect(completesAt!.getTime()).toBe(end);
    expect(await works(mine)).toMatchObject({ kind: 'retool', workers: 20, requested_workers: 20,
      terms: { key: 'retool', level: 1, industry: 1, engineer: 0 } });
    const view = await read(site.now);
    expect(view.demographics.onWorks).toBe(20);
    expect(view.orders.find(w => w.kind === 'retool')).toMatchObject({ workers: 20, level: 1, state: 'running',
      terms: { industry: 1, rank: 0 } });
    expect(view.buildings.find(b => b.id === mine)).toMatchObject({ status: 'retooling',
      startedAt: new Date(site.now).toISOString(), completesAt: new Date(end).toISOString() });
    // The posted workers of the mine stay its own: the crew is drawn besides them.
    expect((await building(mine))!.workforce).toBe(50);
    await site.edge('retool_complete', { buildingId: mine });
    expect(await building(mine)).toMatchObject({ status: 'active', recipe: 'extract:silicon' });
    expect(await works(mine)).toBeUndefined();
    expect(await onWorks(end + 1)).toBe(0);
  });

  it('takes a crew half way, gives the same end however often it is read, and keeps what is done', async () => {
    const { completesAt } = await retool(mine, 'extract:silicon');
    expect(completesAt!.getTime()).toBe(site.now + retoolMs);
    expect(await works(mine)).toMatchObject({ workers: 0, requested_workers: 0 });
    const mid = site.now + retoolMs / 2;
    await crew(mine, 20, mid);
    const end = mid + Math.ceil(0.35 * retoolMs);
    expect(await due(mine)).toBe(end);
    for (let i = 1; i <= 40; i++) await rebase(mid + Math.floor(i * (end - mid - 1) / 41));
    expect(await due(mine)).toBe(end);
    // The start on screen never moves with the end.
    expect((await read(mid)).buildings.find(b => b.id === mine)!.startedAt).toBe(new Date(site.now).toISOString());
    await crew(mine, 0, end - 1);
    expect(await due(mine)).toBeGreaterThan(end - 1);
    await site.edge('retool_complete', { buildingId: mine });
    expect(await building(mine)).toMatchObject({ status: 'active', recipe: 'extract:silicon' });
  });

  it('keeps the other line of a farm at work while one line refits with its crew', async () => {
    await retool(farm, 'food_3', 50, 0);
    // Half a level 3 crew: two thirds of the saving.
    expect(await works(farm)).toMatchObject({ workers: 50, terms: { level: 3 } });
    const lines = (await read(site.now)).buildings.find(b => b.id === farm)!.lines!;
    expect(lines[0]!.effBatchesPerDay ?? 0).toBe(0);
    expect(lines[0]).toMatchObject({ recipe: 'food_3',
      startedAt: new Date(site.now).toISOString(), readyAt: new Date(site.now + Math.round(0.8 * retoolMs)).toISOString() });
    expect(lines[1]!.effBatchesPerDay).toBeGreaterThan(0);
    const mid = site.now + Math.round(retoolMs / 4);
    await crew(farm, 100, mid);
    const moved = (await read(mid)).buildings.find(b => b.id === farm)!.lines!;
    expect(moved[0]!.startedAt).toBe(new Date(site.now).toISOString());
    expect(Date.parse(moved[0]!.readyAt!)).toBeLessThan(Date.parse(lines[0]!.readyAt!));
    // The old food of the refitted line stays reserved: no second refit.
    await expect(retool(farm, 'food_1', 1, 1, mid)).rejects.toMatchObject({ code: 'recipe_invalid' });
  });

  it('fits a free line at once and takes nobody, whatever the crew asked', async () => {
    await pool.query(`UPDATE buildings SET lines='[{"recipe":"food_1","on":true}]' WHERE id=$1`, [farm]);
    expect(await retool(farm, 'food_2', 100, 1)).toEqual({ instant: true, completesAt: null });
    expect(await works(farm)).toBeUndefined();
    expect(await onWorks(site.now)).toBe(0);
  });

  it('tools a shipyard with the crew of its level', async () => {
    const { completesAt } = await retool(yard, 'engine_cold', 50);
    expect(completesAt!.getTime()).toBe(site.now + Math.round(0.7 * retoolMs));
    await expect(crew(yard, 51, site.now)).rejects.toMatchObject({
      code: 'workforce_invalid', refusal: refusals.notices.worksCrewAvailable(50) });
  });

  it('speeds up the conversion with a level 3 crew and keeps the original crew on abandonment', async () => {
    for (const good of Object.keys(GENERIC_MINE.cost)) await site.stock(world, good, 120);
    await rebase(site.now);
    const original = (await building(deep))!;
    const { completesAt } = await restructureMine(pool, owner, world, deep, { nowMs: site.now, timeScale, workers: 100 });
    const length = Math.round(0.7 * GENERIC_MINE.hours * hour);
    expect(completesAt!.getTime()).toBe(site.now + length);
    const work = (await read(site.now)).buildings.find(b => b.id === deep)!.works!;
    expect(work).toMatchObject({ kind: 'generic', workers: 100, level: 3, totalMs: length, price: GENERIC_MINE.cost });
    // The same goods leave the store faster.
    expect(work.perDay.ore).toBeCloseTo(GENERIC_MINE.cost.ore * day / length, 6);
    const middle = site.now + length / 2;
    const receipt = await abandonWork(pool, owner, world, work.id, { nowMs: middle, timeScale });
    expect(receipt.returned.ore).toBeCloseTo(GENERIC_MINE.cost.ore / 4, 4);
    expect(await onWorks(middle)).toBe(0);
    expect(await building(deep)).toMatchObject({ status: 'active', recipe: 'extract:gold',
      workforce: original.workforce, staffed_at: original.staffed_at });
  });

  it('frees the crew of an abandoned retool and keeps the old recipe', async () => {
    await retool(mine, 'extract:silicon', 20);
    const { id } = (await works(mine))!;
    const at = site.now + Math.round(hour);
    await abandonWork(pool, owner, world, id, { nowMs: at, timeScale });
    expect(await site.row('SELECT workers,requested_workers,closed_at FROM works WHERE id=$1', [id]))
      .toMatchObject({ workers: 0, requested_workers: 0 });
    expect(await building(mine)).toMatchObject({ status: 'active', recipe: 'extract:ore', completes_at: null });
    expect(await onWorks(at)).toBe(0);
  });

  it('suspends and resumes a retool with its crew, thins it with the adults and follows a new owner', async () => {
    await retool(mine, 'extract:silicon', 20);
    const { id } = (await works(mine))!;
    const control = (action: 'suspend' | 'resume', at: number, who = owner) =>
      commandWork(pool, who, world, id, { action }, at);
    expect(await control('suspend', site.now + 100)).toEqual({ state: 'suspended', workers: 0 });
    await expect(crew(mine, 1, site.now + 101)).rejects.toMatchObject({ code: 'not_available' });
    expect(await control('resume', site.now + 200)).toEqual({ state: 'running', workers: 20 });
    // Fewer adults than posts and crew: the works keep what is left and remember the order.
    const { rows: [posts] } = await pool.query(
      'SELECT sum(workforce)::int AS assigned FROM buildings WHERE body_id=$1', [world]);
    await pool.query('UPDATE bodies SET population=$2 WHERE id=$1', [world, posts.assigned + 8]);
    await rebase(site.now + 300);
    expect(await works(mine)).toMatchObject({ workers: 8, requested_workers: 20 });
    await expect(crew(mine, 9, site.now + 301)).rejects.toMatchObject({
      refusal: refusals.notices.worksCrewAvailable(8) });
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world, rival]);
    await rebase(site.now + 400);
    expect(await works(mine)).toMatchObject({ workers: 8, requested_workers: 20 });
    await expect(crew(mine, 0, site.now + 401)).rejects.toMatchObject({ code: 'forbidden' });
    expect(await crew(mine, 4, site.now + 402, rival)).toEqual({ state: 'running', workers: 4 });
  });

  it('changes at once under industrialists alone, with no crew and no works', async () => {
    await pool.query("UPDATE players SET politics='industrialist' WHERE id=$1", [owner]);
    // The commander docked here is the whole government.
    await site.ship(owner, 'Flag', { category: 'personal', dock: world });
    expect(await retool(mine, 'extract:silicon', 20)).toEqual({ instant: true, completesAt: null });
    expect(await works(mine)).toBeUndefined();
    expect(await onWorks(site.now)).toBe(0);
  });

  it('refuses a stranger, too many adults, a part of a person and a world without free adults over HTTP', async () => {
    const original = (await building(deep))!;
    const cookie = async (id: string) => 'atg_session=' + (await createSession(pool, id)).token;
    const original = (await building(deep))!;
    const ours = await cookie(owner), theirs = await cookie(rival);
    const post = (url: string, who: string, payload: object, lang = 'en') => api.inject({
      method: 'POST', url: '/planets/' + world + url, payload, headers: { cookie: who, 'x-atg-language': lang } });
    const retoolUrl = `/buildings/${mine}/retool`, convert = `/buildings/${deep}/generic-mine`;
    for (const [url, payload] of [[retoolUrl, { recipe: 'extract:silicon' }], [convert, {}]] as const) {
      expect((await post(url, theirs, { ...payload, workers: 1 })).statusCode).toBe(403);
      for (const workers of [0.5, -1, '3'])
        expect((await post(url, ours, { ...payload, workers })).statusCode).toBe(400);
    }
    for (const lang of ['en', 'fr'] as const) {
      const many = await post(retoolUrl, ours, { recipe: 'extract:silicon', workers: 21 }, lang);
      expect(many.statusCode).toBe(400);
      expect(many.json().message).toBe(refusals.notices.worksCrewAvailable(20)[lang]);
      expect((await post(convert, ours, { workers: 101 }, lang)).json().message)
        .toBe(refusals.notices.worksCrewAvailable(100)[lang]);
    }
    const { rows: [posts] } = await pool.query(
      'SELECT sum(workforce)::int AS assigned FROM buildings WHERE body_id=$1', [world]);
    await pool.query('UPDATE bodies SET population=$2 WHERE id=$1', [world, posts.assigned]);
    const none = await post(retoolUrl, ours, { recipe: 'extract:silicon', workers: 1 });
    expect(none.json().message).toBe(refusals.notices.worksCrewAvailable(0).en);
    // A refused order changes nothing.
    expect(await building(mine)).toMatchObject({ status: 'active', recipe: 'extract:ore' });
    expect(await building(deep)).toMatchObject({ status: 'active', recipe: 'extract:gold',
      workforce: original.workforce, staffed_at: original.staffed_at });
    expect(await site.count('SELECT FROM works WHERE body_id=$1', [world])).toBe(0);
    expect((await post(retoolUrl, ours, { recipe: 'extract:silicon', workers: 0 })).statusCode).toBe(200);
    const { id } = (await works(mine))!;
    expect((await post(`/works/${id}/workers`, theirs, { workers: 0 })).statusCode).toBe(403);
  });

  it('gives the works opened before 170 their terms without moving them, and returns when no crew is left', async () => {
    await retool(mine, 'extract:silicon');
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'prefabrication_1') ON CONFLICT DO NOTHING",
      [world]);
    // A government of 25 % less signed this one, before terms existed.
    const signed = Math.round(0.75 * retoolMs);
    await pool.query('UPDATE works SET total_ms=$2, terms=NULL WHERE host_id=$1', [mine, signed]);
    const before = (await works(mine))!;
    const c = await pool.connect();
    const row = async () => (await c.query('SELECT * FROM works WHERE id=$1', [before.id])).rows[0];
    try {
      await c.query('BEGIN');
      // The worlds of the other cases keep their crews: call them back here.
      await c.query('UPDATE works SET workers=0,requested_workers=0 WHERE host_id<>$1 AND requested_workers>0', [mine]);
      await c.query(await sql('return/170_retool_crew.sql'));
      await c.query('SAVEPOINT former');
      await expect(c.query('UPDATE works SET workers=1,requested_workers=1 WHERE id=$1', [before.id]))
        .rejects.toMatchObject({ code: '23514' });
      await c.query('ROLLBACK TO SAVEPOINT former');
      await c.query(await sql('170_retool_crew.sql'));
      await fillRetoolTerms(c, day);
      expect(await row()).toMatchObject({ total_ms: before.total_ms, done_ms: before.done_ms,
        terms: { key: 'retool', level: 1, dayMs: day, industry: 0.75, engineer: 0, agreed: true, studied: 1 } });
      await recomputePlanetRates(c, world, site.now + 100);
      // The study already learned does not shorten it by itself.
      expect(Number((await row()).total_ms)).toBe(signed);
      await c.query('UPDATE works SET workers=20,requested_workers=20 WHERE id=$1', [before.id]);
      await recomputePlanetRates(c, world, site.now + 100);
      expect(Number((await row()).total_ms)).toBe(Math.round(0.75 * 0.7 * retoolMs));
      await c.query('SAVEPOINT crewed');
      await expect(c.query(await sql('return/170_retool_crew.sql')))
        .rejects.toThrow(/crew is still ordered/);
      await c.query('ROLLBACK TO SAVEPOINT crewed');
      for (const bad of [{ studied: 4 }, { studied: '1' }]) {
        await c.query('SAVEPOINT bad');
        await expect(c.query('UPDATE works SET terms=terms||$2::jsonb WHERE id=$1', [before.id, JSON.stringify(bad)]))
          .rejects.toMatchObject({ code: '23514', constraint: 'works_terms' });
        await c.query('ROLLBACK TO SAVEPOINT bad');
      }
    } finally { await c.query('ROLLBACK'); c.release(); }
  });
});
