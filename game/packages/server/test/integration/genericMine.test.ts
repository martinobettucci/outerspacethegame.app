/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/DAT.md §14.153 | docs/SCHEMA.md §147 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BASIC_RESOURCES, GENERIC_MINE, refusals, type Notice } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { conquer } from '../../src/services/combatPlunder.js';
import {
  abandonWork, demolishBuilding, placeBuilding, planetDetail, restructureMine, retoolBuilding, setBuildingSettings,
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

describe.each([1, 3600])('generic mine at ×%i', timeScale => {
  const day = 86_400_000 / timeScale;
  let site: CombatSite, owner: string, guest: string, world: string, mine: string, spare: string;
  let captain: string, visitor: string;
  const opts = (nowMs = site.now) => ({ timeScale, nowMs });
  const start = () => restructureMine(pool, owner, world, mine, opts());
  const rebase = (at: number) => tx(c => recomputePlanetRates(c, world, at));
  const read = (at: number, who = owner) => planetDetail(pool, who, world, at);
  const row = () => site.row('SELECT * FROM buildings WHERE id=$1', [mine]);
  const stock = async (n: number) => {
    for (const good of Object.keys(GENERIC_MINE.cost)) await site.stock(world, good, n);
  };
  const path = (id = mine) => `/planets/${world}/buildings/${id}`;
  const post = (url: string, cookie = captain, lang = 'en', payload?: object) =>
    api.inject({ method: 'POST', url, headers: { cookie, 'x-atg-language': lang }, ...(payload && { payload }) });
  async function refusal(reason: Notice, id = mine, cookie = captain, status = 409) {
    for (const lang of ['en', 'fr'] as const) {
      const result = await post(path(id) + '/generic-mine', cookie, lang);
      expect(result.statusCode).toBe(status);
      expect(result.json()).toMatchObject({ message: reason[lang], detail: { key: reason.key } });
    }
  }

  beforeEach(async () => {
    config.TIME_SCALE = timeScale;
    site = new CombatSite(pool);
    owner = await site.player('Quarry');
    guest = await site.player('Trader');
    captain = 'atg_session=' + (await createSession(pool, owner)).token;
    visitor = 'atg_session=' + (await createSession(pool, guest)).token;
    await site.planet(owner, { starter: true, dx: 900 });
    world = await site.planet(owner);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'mine') ON CONFLICT DO NOTHING", [world]);
    await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,'ore',1000,900,$2),($1,'gold',1000,0,$2)", [world, new Date(site.now)]);
    mine = await site.building(world, 'mine', 3);
    spare = await site.building(world, 'mine', 3);
    await pool.query(`UPDATE buildings SET recipe=CASE WHEN id=$2 THEN 'extract:ore' ELSE 'extract:gold' END,
      config='{"investedPaid":{"ore":80}}',staffed_at=$3,workforce=175 WHERE body_id=$1`,
    [world, mine, new Date(site.now - day)]);
    await stock(120);
    await rebase(site.now);
  });

  it('refuses every invalid order at the endpoint in both languages and keeps the two ordinary recipes', async () => {
    const n = refusals.notices;
    const url = path() + '/generic-mine';
    expect((await post(url, '')).statusCode).toBe(401);
    expect((await post(url, captain, 'en', { price: 0 })).statusCode).toBe(400);
    expect((await post(path('wrong') + '/generic-mine')).statusCode).toBe(400);
    await refusal(n.planetNotYours, mine, visitor, 403);
    await refusal(n.buildingNotFound, randomUUID(), captain, 404);
    await refusal(n.genericMineOnly, await site.building(world, 'depot', 3));
    for (const level of [1, 2]) await refusal(n.genericMineLevel, await site.building(world, 'mine', level));
    for (const status of ['constructing', 'retooling', 'demolishing']) {
      await pool.query('UPDATE buildings SET status=$2 WHERE id=$1', [mine, status]);
      await refusal(n.siteBeActiveFreeStructural);
    }
    await pool.query("UPDATE buildings SET status='active', abandoned_at=now() WHERE id=$1", [mine]);
    await refusal(n.genericMineRuined);
    await pool.query("UPDATE buildings SET abandoned_at=NULL, repair_due_at=now()+interval '1 hour' WHERE id=$1", [mine]);
    await refusal(n.repairsAreProgress);
    await pool.query('UPDATE buildings SET repair_due_at=NULL WHERE id=$1', [mine]);
    expect((await post(path() + '/retool', captain, 'en', { recipe: GENERIC_MINE.recipe })).json())
      .toMatchObject({ error: 'recipe_invalid' });
    expect((await post(`/planets/${world}/build`, captain, 'en',
      { building: 'mine', tileIndex: 10, recipe: GENERIC_MINE.recipe })).json()).toMatchObject({ error: 'recipe_invalid' });
    await pool.query(`UPDATE bodies SET config=coalesce(config,'{}')||'{"artificial":true}'::jsonb WHERE id=$1`, [world]);
    await refusal(n.noDepositsOrTraceExtraction);
    expect(await row()).toMatchObject({ recipe: 'extract:ore', status: 'active' });
    expect(await site.count('SELECT 1 FROM works WHERE body_id=$1', [world])).toBe(0);
  });

  it('serialises two simultaneous orders and enforces the same rule below the service', async () => {
    const results = await Promise.all([mine, spare].map(id => post(path(id) + '/generic-mine')));
    expect(results.map(r => r.statusCode).sort()).toEqual([200, 409]);
    const winner = results[0]!.statusCode === 200 ? mine : spare;
    const loser = winner === mine ? spare : mine;
    await refusal(refusals.notices.genericMineTaken, loser);
    await refusal(refusals.notices.siteBeActiveFreeStructural, winner);
    expect(await site.count("SELECT 1 FROM works WHERE body_id=$1 AND kind='generic' AND closed_at IS NULL", [world])).toBe(1);
    await expect(pool.query("UPDATE buildings SET recipe='generic_mine' WHERE id=$1", [loser]))
      .rejects.toMatchObject({ code: '23505', constraint: 'buildings_one_generic_mine' });
    await expect(pool.query("UPDATE buildings SET level=2 WHERE id=$1", [winner]))
      .rejects.toMatchObject({ code: '23514' });
    await site.edge('construction_complete', { buildingId: winner });
    await refusal(refusals.notices.alreadyGenericMine, winner);
    await refusal(refusals.notices.genericMineTaken, loser);
    await expect(pool.query(`UPDATE buildings SET status='constructing', config=config||'{"genericMine":true}'::jsonb WHERE id=$1`, [loser]))
      .rejects.toMatchObject({ code: '23505', constraint: 'buildings_one_generic_mine' });
    const reverse = await post(path(winner) + '/retool', captain, 'fr', { recipe: 'extract:silicon' });
    expect(reverse.statusCode).toBe(409);
    expect(reverse.json().message).toBe(refusals.notices.alreadyGenericMine.fr);
    expect((await post(path(winner) + '/levelup')).json().error).toBe('max_level');
  });

  it('accepts an empty store and wakes automatically when the goods arrive', async () => {
    await stock(0);
    const response = await post(path() + '/generic-mine');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ completesAt: null });
    const at = site.now + day;
    const waiting = (await read(at)).buildings.find(b => b.id === mine)!;
    expect(waiting.works).toMatchObject({ kind: 'generic', state: 'waiting', doneMs: 0 });
    expect(waiting.works!.waitingFor).toEqual(expect.arrayContaining(Object.keys(GENERIC_MINE.cost)));
    await stock(120);
    await rebase(at);
    const event = await site.edge('construction_complete', { buildingId: mine });
    expect(event.dueAt.getTime()).toBe(at + 3 * day);
    expect(await row()).toMatchObject({ status: 'active', recipe: GENERIC_MINE.recipe });
  });

  it('keeps the concession, abandons once and never honours a superseded end', async () => {
    const before = await row();
    await start();
    const stale = await site.edge('construction_complete', { buildingId: mine }, false);
    const middle = site.now + day * 1.5;
    const view = await read(middle);
    const work = view.buildings.find(b => b.id === mine)!.works!;
    expect(work).toMatchObject({ kind: 'generic', taken: { ore: 24, carbon: 12, silicon: 12 } });
    expect(view.idle.find(p => p.buildingId === mine)?.recipe).toBe(GENERIC_MINE.recipe);
    expect(view.deposits.find(d => d.resource === 'ore')).toMatchObject({ ratePerDay: 0, remainingT: 900 });
    await expect(placeBuilding(pool, owner, world, 'mine', 3, { ...opts(middle), recipe: 'extract:ore' }))
      .rejects.toMatchObject({ code: 'deposit_taken' });
    await expect(retoolBuilding(pool, owner, world, spare, 'extract:ore', opts(middle)))
      .rejects.toMatchObject({ code: 'deposit_taken' });
    const refund = await abandonWork(pool, owner, world, work.id, opts(middle));
    expect(refund).toMatchObject({ kind: 'generic', returned: { ore: 12, carbon: 6, silicon: 6 }, clearedAt: null });
    expect(await abandonWork(pool, owner, world, work.id, opts(middle))).toEqual(refund);
    expect((await read(middle)).stock.ore!.amount).toBeCloseTo(108, 4);
    expect(await row()).toMatchObject({ status: 'active', recipe: 'extract:ore', level: 3, tile_index: before!.tile_index,
      staffed_at: before!.staffed_at, workforce: before!.workforce, config: { investedPaid: { ore: 80 } } });
    expect((await read(middle)).deposits.find(d => d.resource === 'ore')!.ratePerDay).toBeLessThan(0);
    await restructureMine(pool, owner, world, spare, opts(middle));
    await site.apply(stale);
    expect((await row())!.recipe).toBe('extract:ore');
  });

  it('changes at the paid millisecond, frees the seam, and refunds the whole investment once', async () => {
    await pool.query('UPDATE buildings SET run_pct=50 WHERE id=$1', [mine]);
    const before = await row();
    const end = (await start()).completesAt!.getTime();
    expect(end - site.now).toBe(3 * day);
    const early = await read(end - 1);
    expect(early.buildings.find(b => b.id === mine)).toMatchObject({ status: 'constructing', recipe: 'extract:ore' });
    expect(early.stock.lithium?.amount ?? 0).toBe(0);
    const due = await read(end);
    expect(due.buildings.find(b => b.id === mine)).toMatchObject({ recipe: GENERIC_MINE.recipe, status: 'active',
      works: null, completesAt: null, demolition: { returns: { ore: 64, carbon: 12, silicon: 12 } } });
    expect(due.stock.lithium!.ratePerDay).toBe(1);
    expect((await row())!.recipe).toBe('extract:ore');
    const event = await site.edge('construction_complete', { buildingId: mine });
    await site.apply(event);
    expect(await row()).toMatchObject({ level: 3, tile_index: before!.tile_index, status: 'active',
      recipe: GENERIC_MINE.recipe, workforce: before!.workforce, run_pct: 50, staffed_at: before!.staffed_at,
      config: { investedPaid: { ore: 128, carbon: 24, silicon: 24 } } });
    const ready = await read(end);
    expect(ready.stock.ore!.amount).toBeCloseTo(72, 4);
    expect(ready.stock.lithium!.amount).toBe(0);
    for (const good of BASIC_RESOURCES) expect(ready.ledger[good]!.made)
      .toContainEqual(expect.objectContaining({ source: { kind: 'building', id: mine }, tPerDay: 1 }));
    const later = await read(end + day);
    expect(later.stock.lithium!.amount).toBeCloseTo(1, 4);
    expect(later.deposits.find(d => d.resource === 'ore')).toMatchObject({ remainingT: 900, ratePerDay: 0 });
    await placeBuilding(pool, owner, world, 'mine', 4, { ...opts(end + day), recipe: 'extract:ore' });
    const demolished = await demolishBuilding(pool, owner, world, mine, opts(end + day));
    expect(demolished.refunded).toEqual({ ore: 64, carbon: 12, silicon: 12 });
    await expect(restructureMine(pool, owner, world, spare, opts(end + day))).rejects.toMatchObject({ code: 'max_instances' });
    await site.edge('demolition_complete', { buildingId: mine });
    await expect(restructureMine(pool, owner, world, spare, opts(demolished.completesAt.getTime()))).resolves.toBeDefined();
  });

  it('splits a late rate update at delivery and ignores the earlier event thereafter', async () => {
    const end = (await start()).completesAt!.getTime();
    const old = await site.edge('construction_complete', { buildingId: mine }, false);
    const preview = await read(end + day);
    expect(preview.stock.lithium!.amount).toBeCloseTo(2, 4);
    expect(preview.stock.ore!.amount).toBeCloseTo(74, 4);
    await rebase(end + day);
    await site.apply(old);
    const later = await read(end + day);
    expect(later.stock.lithium!.amount).toBeCloseTo(2, 4);
    expect(later.stock.ore!.amount).toBeCloseTo(74, 4);
    expect(later.deposits.find(d => d.resource === 'ore')!.remainingT).toBe(900);
  });

  it('settles the former run setting before a late order can replace it', async () => {
    const end = (await start()).completesAt!.getTime();
    await setBuildingSettings(pool, owner, world, mine, { runPct: 0 }, end + day);
    const paused = await read(end + 2 * day);
    expect(paused.stock.lithium).toMatchObject({ amount: 2, ratePerDay: 0 });
    for (const good of BASIC_RESOURCES) expect(paused.ledger[good]!.made)
      .toContainEqual(expect.objectContaining({ source: { kind: 'building', id: mine }, tPerDay: 0 }));
  });

  it('keeps the work on conquest and the finished mine on a change of title without payment', async () => {
    // The conqueror keeps a quarter. Leave enough to pay for the last two days.
    await stock(200);
    await rebase(site.now);
    const end = (await start()).completesAt!.getTime();
    await tx(async c => {
      await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [world]);
      await conquer(c, { id: randomUUID(), actor_id: randomUUID(), body_id: world, owner_id: guest, defender_id: owner },
        'Frosthaven', site.now + day);
    });
    const captured = (await read(site.now + day, guest)).buildings.find(b => b.id === mine)!;
    expect(captured.works).toMatchObject({ kind: 'generic', doneMs: day });
    await expect(abandonWork(pool, owner, world, captured.works!.id, opts(site.now + day)))
      .rejects.toMatchObject({ code: 'forbidden' });
    await site.edge('construction_complete', { buildingId: mine });
    expect((await read(end, guest)).buildings.find(b => b.id === mine)!.recipe).toBe(GENERIC_MINE.recipe);
    // Exercise the same database change of title without any exchange of goods.
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world, owner]);
    await rebase(end);
    expect((await read(end)).buildings.find(b => b.id === mine)).toMatchObject({ recipe: GENERIC_MINE.recipe, level: 3 });
    await expect(restructureMine(pool, owner, world, spare, opts(end))).rejects.toMatchObject({ code: 'max_instances' });
  });
});
