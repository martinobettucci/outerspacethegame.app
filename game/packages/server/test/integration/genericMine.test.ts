/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/DAT.md §14.153 | docs/SCHEMA.md §147 */
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASIC_RESOURCES, GENERIC_MINE, draftShift, refusals, settleShift, type Notice } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { settleIndustrialShifts } from '../../src/db/migrate.js';
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import { conquer } from '../../src/services/combatPlunder.js';
import {
  abandonWork, commandWork, demolishBuilding, placeBuilding, planetDetail, restructureMine, retoolBuilding, setBuildingSettings, type PlanetDetail,
} from '../../src/services/planets.js';
import { orderSiteRepair } from '../../src/services/structureRepair.js';
import { createSession } from '../../src/services/sessions.js';
import { withSavedClock } from '../../src/sim/devClock.js';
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

describe.each([1, 3600])('Autonomous Generic Mine at ×%i', timeScale => {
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
    // A level 3 team of 175 reaches the peak on this census. The combat
    // world's default of 5000 would require a larger crew.
    await pool.query('UPDATE bodies SET population=1000, pop_children=0, pop_seniors=0 WHERE id=$1', [world]);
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

  it.each([
    { state: 'staffed', hands: 175, old: 2, hp: null },
    { state: 'empty', hands: 0, old: 0, hp: null },
    { state: 'damaged', hands: 125, old: 1.25, hp: 100 },
    { state: 'converting', hands: 175, old: 0, hp: null },
  ])('settles the saved lines once at migration 175 and returns without rehiring ($state)', async ({ state, hands, old, hp }) => {
    const file = '175_autonomous_mine.sql';
    const sql = (name: string) => readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8');
    const cut = site.now + day / 4;
    const conversion = state === 'converting';
    if (conversion) await restructureMine(pool, owner, world, mine, { ...opts(), workers: 20 });
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // The settlement reads every world with the line, those of the other cases too: hold them in order first.
      await c.query('SELECT id FROM bodies ORDER BY id FOR UPDATE');
      await c.query(await sql('return/' + file));
      // Keep the paid instant exact even when the real clock moves between queries.
      // Both the calendar and the migration receipt are restored by the final rollback.
      await c.query('TRUNCATE dev_clock');
      await c.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
        VALUES(1,$1,0,$2,$3,0,$2)`, [timeScale, site.now, cut]);
      const saved = async () => (await c.query(`SELECT b.workforce,b.recipe,b.combat_hp,b.staffed_at,b.status,
          w.uncrewed_industries,work.workers,work.done_ms,work.turn_at
        FROM buildings b JOIN bodies w ON w.id=b.body_id
        LEFT JOIN works work ON work.building_id=b.id AND work.closed_at IS NULL WHERE b.id=$1`, [mine])).rows[0];
      let oreRate = 0;
      if (!conversion) {
        await c.query('UPDATE buildings SET recipe=$1, workforce=$2, combat_hp=$3 WHERE id=$4',
          [GENERIC_MINE.recipe, hands, hp, mine]);
        // Preserve the neighbouring mine's own withdrawal or its missing-crew warning.
        if (state === 'staffed' || state === 'empty') {
          if (state === 'staffed') {
            const vein = await c.query("SELECT rate_t_per_day FROM deposits WHERE body_id=$1 AND resource='ore'", [world]);
            oreRate = -Number(vein.rows[0].rate_t_per_day);
            expect(oreRate).toBeGreaterThan(0);
          }
          await c.query("UPDATE buildings SET recipe='extract:ore',workforce=$2 WHERE id=$1", [spare, hands]);
        }
        await c.query('UPDATE bodies SET uncrewed_industries=$2 WHERE id=$1',
          [world, state === 'empty' ? [GENERIC_MINE.recipe, 'mine'] : [GENERIC_MINE.recipe]]);
        await c.query(`INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
          SELECT $1, good, 5, $4::double precision + CASE WHEN good='ore' THEN $5::double precision ELSE 0 END, $3
          FROM unnest($2::text[]) AS basket(good)
          ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=5,rate_t_per_day=EXCLUDED.rate_t_per_day,as_of=EXCLUDED.as_of`,
        [world, BASIC_RESOURCES, new Date(site.now), old, oreRate]);
        await c.query("UPDATE deposits SET rate_t_per_day=$2 WHERE body_id=$1 AND resource='ore'", [world, -oreRate]);
      }
      const before = await saved();
      await c.query(await sql(file));
      await withSavedClock(pool, c, timeScale, async paidAt => {
        expect(paidAt).toBe(cut);
        await settleIndustrialShifts(c, paidAt, GENERIC_MINE.recipe);
      });
      await c.query('INSERT INTO schema_migrations(name) VALUES($1)', [file]);
      if (conversion) {
        expect(await saved()).toEqual(before);
        expect(before).toMatchObject({ recipe: 'extract:ore', workforce: 175, status: 'constructing', workers: 20 });
      } else {
        expect(await saved()).toMatchObject({ workforce: 0, staffed_at: null, combat_hp: hp,
          uncrewed_industries: state === 'empty' ? ['mine'] : [] });
        const verify = async (ms: number) => {
          const { rows } = await c.query(`SELECT resource,amount_t,rate_t_per_day,as_of FROM planet_stock
            WHERE body_id=$1 AND resource=ANY($2::text[])`, [world, BASIC_RESOURCES]);
          expect(rows).toHaveLength(BASIC_RESOURCES.length);
          for (const line of rows) {
            const vein = line.resource === 'ore' ? oreRate : 0;
            const expected = 5 + (old + vein) / 4 + (2 + vein) * (ms - cut) / day;
            expect(Number(line.amount_t), line.resource).toBeCloseTo(expected, 8);
            expect(Number(line.rate_t_per_day), line.resource).toBeCloseTo(2 + vein, 8);
            expect(line.as_of.getTime()).toBe(ms);
          }
          const ore = await c.query(
            "SELECT amount_t,rate_t_per_day,as_of FROM deposits WHERE body_id=$1 AND resource='ore'", [world]);
          expect(Number(ore.rows[0].amount_t)).toBeCloseTo(900 - oreRate * (ms - site.now) / day, 8);
          expect(Number(ore.rows[0].rate_t_per_day)).toBeCloseTo(-oreRate, 8);
          expect(ore.rows[0].as_of.getTime()).toBe(ms);
        };
        await verify(cut);
        await recomputePlanetRates(c, world, cut + day);
        await verify(cut + day);
        await c.query('SAVEPOINT forbidden_assignment');
        await expect(c.query('UPDATE buildings SET workforce=1 WHERE id=$1', [mine]))
          .rejects.toMatchObject({ code: '23514', constraint: 'buildings_autonomous_mine' });
        await c.query('ROLLBACK TO SAVEPOINT forbidden_assignment');
      }
      const migrated = await saved();
      await c.query(await sql('return/' + file));
      expect(await saved()).toEqual(migrated);
      expect((await c.query('SELECT 1 FROM schema_migrations WHERE name=$1', [file])).rowCount).toBe(0);
      if (!conversion) await c.query('UPDATE buildings SET workforce=1 WHERE id=$1', [mine]);
    } finally { await c.query('ROLLBACK'); c.release(); }
  });

  it('runs alone, refuses an assignment in either language and follows the ordered pace and brake', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(site.now);
    const get = async () => {
      const result = await api.inject({ method: 'GET', url: '/planets/' + world, headers: { cookie: captain } });
      expect(result.statusCode).toBe(200);
      return result.json<PlanetDetail>();
    };
    const index = async () => {
      const result = await api.inject({ method: 'GET', url: '/me', headers: { cookie: captain } });
      expect(result.statusCode).toBe(200);
      return result.json<{ planets: { id: string; uncrewedIndustries: string[] }[] }>()
        .planets.find(p => p.id === world)!.uncrewedIndustries;
    };
    const apply = (workforce: number | undefined, runPct = 100, cookie = captain, lang = 'en') =>
      api.inject({ method: 'PATCH', url: path(), headers: { cookie, 'x-atg-language': lang },
        payload: { ...(workforce !== undefined && { workforce }), runPct } });
    const check = (planet: PlanetDetail, each: number, limiting: string) => {
      expect(planet.buildings.find(b => b.id === mine)).toMatchObject({
        recipe: GENERIC_MINE.recipe, status: 'active', level: GENERIC_MINE.level, workforce: 0,
        workforceOptimal: 0, workforceU: null, limiting, effBatchesPerDay: Math.round(each * BASIC_RESOURCES.length * 100) / 100,
      });
      for (const good of BASIC_RESOURCES) {
        const made = planet.ledger[good]?.made.filter(line => line.source.kind === 'building' && line.source.id === mine);
        expect(made, good).toHaveLength(1);
        expect(made![0]!.tPerDay, good).toBeCloseTo(each, 9);
      }
      expect(planet.deposits.find(d => d.resource === 'ore')).toMatchObject({ ratePerDay: 0, remainingT: 900 });
    };
    try {
      expect((await apply(0)).statusCode).toBe(200);
      const order = await post(path() + '/generic-mine');
      expect(order.statusCode).toBe(200);
      const end = Date.parse(order.json().completesAt);
      expect(end).toBe(site.now + 3 * day);
      clock.mockReturnValue(end);
      check(await get(), 2, 'ok');
      expect((await row())!.recipe).toBe('extract:ore');
      await site.edge('construction_complete', { buildingId: mine });
      expect(await index()).toEqual([]);
      clock.mockReturnValue(end + day);
      const ready = await get();
      check(ready, 2, 'ok');
      expect(ready.stock.lithium).toMatchObject({ amount: 2, ratePerDay: 2 });
      expect(ready.storageNext?.atMs).toBeGreaterThan(end + day);
      expect((await apply(175, 100, visitor)).statusCode).toBe(403);
      expect((await apply(0.5)).statusCode).toBe(400);
      for (const lang of ['en', 'fr'] as const) {
        const refusal = refusals.notices.autonomousMine;
        for (const workers of [1, 175, 1001]) {
          const response = await apply(workers, 0, captain, lang);
          expect(response.statusCode).toBe(400);
          expect(response.json()).toMatchObject({ error: 'workforce_invalid', message: refusal[lang], detail: { key: refusal.key } });
        }
      }
      await expect(assignBuildingPost(pool, owner, world, mine, randomUUID(), end + day))
        .rejects.toMatchObject({ code: 'not_available', refusal: refusals.notices.autonomousMine });
      expect(await row()).toMatchObject({ workforce: 0, run_pct: 100 });
      const preview = settleShift(draftShift(ready.shift!, { buildingId: mine, workforce: 0, runPct: 50 })).rates;
      expect((await apply(undefined, 50)).statusCode).toBe(200);
      const half = await get();
      check(half, 1, 'ok');
      expect(half.buildings.find(b => b.id === mine)!.effBatchesPerDay)
        .toBe(preview.industries.find(b => b.buildingId === mine)!.effBatchesPerDay);
      clock.mockReturnValue(end + 1.5 * day);
      expect((await apply(0, 0)).statusCode).toBe(200);
      clock.mockReturnValue(end + 2 * day);
      const stopped = await get();
      check(stopped, 0, 'paused');
      expect(stopped.stock.lithium).toMatchObject({ amount: 2.5, ratePerDay: 0 });
      expect(await index()).toEqual([]);
      const fill = 0.85 * stopped.storageCapT - stopped.storageUsedT;
      await pool.query("UPDATE planet_stock SET amount_t=amount_t+$2 WHERE body_id=$1 AND resource='ore'", [world, fill]);
      expect((await apply(0, 50)).statusCode).toBe(200);
      check(await get(), Math.exp(-0.5), 'storage_brake');
    } finally { clock.mockRestore(); }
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
    await expect(pool.query("UPDATE buildings SET recipe='generic_mine',workforce=0 WHERE id=$1", [loser]))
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
    expect(view.idle.find(p => p.buildingId === mine)).toMatchObject({ recipe: GENERIC_MINE.recipe, workforce: 0 });
    expect(await row()).toMatchObject({ workforce: before!.workforce, staffed_at: before!.staffed_at });
    await expect(setBuildingSettings(pool, owner, world, mine, { workforce: 0 }, middle))
      .rejects.toMatchObject({ code: 'workforce_invalid', refusal: refusals.notices.mineCrewReserved });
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
      workforce: 0, workforceOptimal: 0, works: null, completesAt: null, demolition: { returns: { ore: 64, carbon: 12, silicon: 12 } } });
    expect(due.stock.lithium!.ratePerDay).toBe(1);
    expect((await row())!.recipe).toBe('extract:ore');
    const event = await site.edge('construction_complete', { buildingId: mine });
    await site.apply(event);
    expect(await row()).toMatchObject({ level: 3, tile_index: before!.tile_index, status: 'active',
      recipe: GENERIC_MINE.recipe, workforce: 0, run_pct: 50, staffed_at: null,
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

  it('stops only while the repair runs and restarts the stored rate once at the paid alarm', async () => {
    const end = (await start()).completesAt!.getTime();
    await site.edge('construction_complete', { buildingId: mine });
    const lithium = () => site.row(
      "SELECT amount_t, rate_t_per_day, as_of FROM planet_stock WHERE body_id=$1 AND resource='lithium'", [world]);
    const inspect = async (ms: number) => (await read(ms)).buildings.find(b => b.id === mine)!;
    const { maxHp } = (await inspect(end)).condition;
    await pool.query('UPDATE buildings SET combat_hp=$2, incident_at=$3, condition_revision=condition_revision+1 WHERE id=$1',
      [mine, maxHp - 100, new Date(end)]);
    const at = end + day / 2;
    const hurt = await inspect(at);
    expect(hurt).toMatchObject({ workforce: 0, workforceOptimal: 0, effBatchesPerDay: GENERIC_MINE.totalPerDay });
    const { revision, repairOre } = hurt.condition;
    await orderSiteRepair(pool, owner, world, mine, { revision, ore: repairOre }, at);
    const alarm = await site.edge('structure_mended', { buildingId: mine }, false);
    const due = alarm.dueAt.getTime();
    expect(due).toBeGreaterThan(at);
    expect((await inspect(due - 1)).effBatchesPerDay ?? 0).toBe(0);
    expect(await lithium()).toMatchObject({ amount_t: 1, rate_t_per_day: 0, as_of: new Date(at) });
    await site.apply(alarm);
    await site.apply(alarm);
    expect(await lithium()).toMatchObject({ amount_t: 1, rate_t_per_day: 2, as_of: alarm.dueAt });
    expect(await inspect(due)).toMatchObject({ workforce: 0, workforceOptimal: 0, limiting: 'ok',
      effBatchesPerDay: GENERIC_MINE.totalPerDay, condition: { repairDueAt: null, hp: maxHp } });
    expect((await read(due + day)).stock.lithium!.amount).toBeCloseTo(3, 8);
  });

  it('keeps the original crew through suspension, then releases both crews at the accelerated end', async () => {
    const { completesAt } = await restructureMine(pool, owner, world, mine, { ...opts(), workers: 100 });
    const end = completesAt!.getTime();
    expect(end).toBeLessThan(site.now + 3 * day);
    const during = await read(site.now);
    const work = during.buildings.find(b => b.id === mine)!.works!;
    expect(work).toMatchObject({ kind: 'generic', workers: 100 });
    expect(during.shift?.assigned).toBe(350);
    expect(during.demographics.onWorks).toBe(100);
    await commandWork(pool, owner, world, work.id, { action: 'suspend' }, site.now + 100);
    const paused = await read(site.now + 200);
    expect(paused.demographics.onWorks).toBe(0);
    expect(paused.buildings.find(b => b.id === mine)).toMatchObject({ workforce: 175, works: { state: 'suspended' } });
    await commandWork(pool, owner, world, work.id, { action: 'resume' }, site.now + 200);
    const due = (await row())!.completes_at.getTime();
    expect(due).toBeCloseTo(end + 100, -1);
    expect((await read(due - 1)).demographics.onWorks).toBe(100);
    await rebase(due);
    const done = await read(due);
    expect(done.shift?.assigned).toBe(175);
    expect(done.demographics.onWorks).toBe(0);
    expect(done.buildings.find(b => b.id === mine)).toMatchObject({ workforce: 0, effBatchesPerDay: 24 });
    expect(await row()).toMatchObject({ workforce: 0, staffed_at: null, recipe: GENERIC_MINE.recipe });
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
    expect((await read(end, guest)).buildings.find(b => b.id === mine))
      .toMatchObject({ recipe: GENERIC_MINE.recipe, workforce: 0, workforceOptimal: 0 });
    // Exercise the same database change of title without any exchange of goods.
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world, owner]);
    await rebase(end);
    expect((await read(end)).buildings.find(b => b.id === mine)).toMatchObject({ recipe: GENERIC_MINE.recipe, level: 3, workforce: 0, workforceOptimal: 0 });
    await expect(restructureMine(pool, owner, world, spare, opts(end))).rejects.toMatchObject({ code: 'max_instances' });
  });
});
