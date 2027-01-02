/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/GAME_BOOK.md §§9–11 */
/**
 * The breakdown of every resource on a real world: buildings, the three peoples,
 * ships above, repairs of the owner beside an unsigned visitor, a garrison and the Forged
 * workshop. Its lines add up to the rate that the simulation wrote, also when a
 * stock runs out, and what is said to be taken once a day is what the day takes.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UNIT_UPKEEP_CELLS_PER_DAY, type ResourceId } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { planetDetail, type PlanetDetail } from '../../src/services/planets.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const DAY = 86_400_000 / config.TIME_SCALE;

async function transaction<T>(work: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const value = await work(c); await c.query('COMMIT'); return value; }
  catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
const stores = { ore: 200, silicon: 200, water: 200, oxygen: 200, food_1: 200, food_3: 200, med_1: 50, fuel_cells: 200,
  steel_l: 200, steel_h: 50, fuel_cold: 100, hydrogen: 200, carbon: 200 };

/** A cold world of 600 residents where everything that can take from a store does. */
async function busyWorld(owner?: string) {
  const s = new CombatSite(pool), captain = owner ?? await s.player('Keeper'), guest = await s.player('Visitor');
  const world = await s.planet(captain, { size: 'm' });
  await pool.query(`UPDATE bodies SET climate='cold',population=600,pop_children=120,pop_seniors=80,illness=0,chassis_order=3,
    peoples='{"forged":{"actives":100,"seniors":1},"vess":{"children":40,"actives":100,"seniors":20}}' WHERE id=$1`, [world]);
  for (const [resource, tons] of Object.entries(stores)) await s.stock(world, resource, tons);
  await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,'ore',5000,5000,$2)", [world, new Date(s.now)]);
  for (const [key, recipe, workforce] of [['mine', 'extract:ore', 35], ['farm', 'food_1', 30], ['smelter', 'steel_l', 30]] as const) {
    const id = await s.building(world, key);
    await pool.query('UPDATE buildings SET recipe=$2,workforce=$3 WHERE id=$1', [id, recipe, workforce]);
  }
  const shop = await s.building(world, 'workshop', 2);
  await pool.query('UPDATE buildings SET workforce=28 WHERE id=$1', [shop]);
  await s.building(world, 'spaceport', 3);
  await pool.query("INSERT INTO planet_facilities(body_id,repairs) VALUES($1,'everyone') ON CONFLICT(body_id) DO UPDATE SET repairs='everyone'", [world]);
  await s.ship(captain, 'Worn hull', { dock: world, size: 'm', hp: 20 });
  await s.ship(guest, 'Guest hull', { dock: world, size: 'm', hp: 20 });
  await s.ship(captain, 'Overhead', { hover: world, size: 'm' });
  const units = [await s.unit(captain, world, 'turret_light', 1, true), await s.unit(captain, world, 'turret_light', 1, true)];
  await pool.query('UPDATE ground_units SET service_at=$2 WHERE id=ANY($1)', [units, new Date(s.now + DAY)]);
  return { s, captain, guest, world, units };
}
const rebase = (world: string, at: number) => transaction((c) => recomputePlanetRates(c, world, at));
const sum = (detail: PlanetDetail, resource: string) => {
  const entry = detail.ledger[resource as ResourceId];
  const side = (lines: { tPerDay: number }[] = []) => lines.reduce((total, line) => total + line.tPerDay, 0);
  return side(entry?.made) - side(entry?.used);
};
/** Against the figure served and against the figure written for the simulation. */
async function agrees(owner: string, world: string, at: number) {
  await rebase(world, at);
  const detail = await planetDetail(pool, owner, world, at);
  const { rows } = await pool.query('SELECT resource,rate_t_per_day FROM planet_stock WHERE body_id=$1', [world]);
  expect(rows.length).toBeGreaterThan(5);
  for (const row of rows) expect(sum(detail, row.resource), row.resource).toBeCloseTo(Number(row.rate_t_per_day), 6);
  for (const [resource, { ratePerDay }] of Object.entries(detail.stock))
    expect(Math.abs(sum(detail, resource) - ratePerDay), resource).toBeLessThanOrEqual(0.005 + 1e-9);
  return detail;
}

describe('the resource breakdown of a world', () => {
  it('adds up to the rate of every resource with everyone at the table', async () => {
    const { s, captain, world } = await busyWorld();
    const detail = await agrees(captain, world, s.now);
    const sources = Object.values(detail.ledger).flatMap((entry) => [...entry!.made, ...entry!.used].map((l) => 'people' in l.source ? `${l.source.kind}:${l.source.people}` : l.source.kind));
    for (const wanted of ['building', 'people:human', 'people:forged', 'people:vess', 'hoverCrew:human', 'hoverFuel', 'repair'])
      expect(sources, wanted).toContain(wanted);
    expect(sources).not.toContain('repairVisitor');
    // Every line of a building names one that stands here.
    const standing = new Set(detail.buildings.map((b) => b.id));
    for (const entry of Object.values(detail.ledger))
      for (const { source } of [...entry!.made, ...entry!.used]) if (source.kind === 'building') expect(standing.has(source.id)).toBe(true);
  });

  it('still adds up when the stocks run out, one by one and together', async () => {
    const { s, captain, world } = await busyWorld();
    for (const gone of Object.keys(stores)) {
      await s.stock(world, gone, 0);
      await agrees(captain, world, s.now);
      await s.stock(world, gone, stores[gone as keyof typeof stores]);
    }
    await pool.query('UPDATE planet_stock SET amount_t=0,rate_t_per_day=0 WHERE body_id=$1', [world]);
    await agrees(captain, world, s.now);
  });

  it('says once a day exactly what the workshop and the garrison take', async () => {
    const { s, captain, world, units } = await busyWorld();
    const detail = await agrees(captain, world, s.now);
    const taken = (by: string) => Object.fromEntries(Object.entries(detail.ledger).flatMap(([resource, entry]) =>
      entry!.daily.filter((d) => d.by === by).map((d) => [resource, d.tonnes])));
    const bill = taken('workshop');
    expect(Object.keys(bill).sort()).toEqual(['fuel_cells', 'silicon', 'steel_l']);
    expect(detail.ledger.fuel_cells!.daily).toContainEqual({ by: 'garrison', tonnes: 2 * UNIT_UPKEEP_CELLS_PER_DAY, units: 2 });

    const store = async () => Object.fromEntries((await pool.query(
      'SELECT resource,amount_t FROM planet_stock WHERE body_id=$1', [world])).rows.map((r) => [r.resource, Number(r.amount_t)]));
    const before = await store();
    await transaction((c) => baseHandlers()['pop_daily']!(c, { id: '0', kind: 'pop_daily', payload: { bodyId: world }, dueAt: new Date(s.now) } as never));
    const after = await store();
    for (const [resource, tonnes] of Object.entries(bill)) expect(before[resource]! - after[resource]!, resource).toBeCloseTo(tonnes, 6);

    // Each unit at its own hour, by the event that pays it.
    const cells = after.fuel_cells!;
    for (const unit of units) {
      await pool.query('UPDATE ground_units SET service_at=$2 WHERE id=$1', [unit, new Date(s.now)]);
      await transaction((c) => baseHandlers()['combat_ground']!(c, { id: '0', kind: 'combat_ground',
        payload: { phase: 'service', unitId: unit, ready: s.now }, dueAt: new Date(s.now) } as never));
    }
    expect(cells - (await store()).fuel_cells!).toBeCloseTo(2 * UNIT_UPKEEP_CELLS_PER_DAY, 6);
  });

  it('promises nothing to a garrison without cells', async () => {
    const { s, captain, world } = await busyWorld();
    await s.stock(world, 'fuel_cells', UNIT_UPKEEP_CELLS_PER_DAY * 1.5);
    await pool.query('UPDATE bodies SET chassis_order=0 WHERE id=$1', [world]);
    const daily = (await agrees(captain, world, s.now)).ledger.fuel_cells!.daily.filter((d) => d.by === 'garrison');
    expect(daily).toEqual([{ by: 'garrison', tonnes: UNIT_UPKEEP_CELLS_PER_DAY, units: 1 }]);
  });

  it('goes to the owner alone, by direct request', async () => {
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const join = async (displayName: string) => {
        const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
          displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'militarist' } });
        const raw = made.headers['set-cookie'];
        return { id: made.json().playerId as string, headers: { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! } };
      };
      const owner = await join('Keeper'), stranger = await join('Stranger');
      const { s, world } = await busyWorld(owner.id);
      // The most that a stranger can be: a guest in port, with a hull above.
      await s.ship(stranger.id, 'Curious', { dock: world, size: 'm', hp: 20 });
      await s.ship(stranger.id, 'Curious above', { hover: world, size: 'm' });
      await rebase(world, Date.now());
      const own = await app.inject({ method: 'GET', url: '/planets/' + world, headers: owner.headers });
      expect(own.statusCode).toBe(200);
      expect(own.json().ledger.water.used.length).toBeGreaterThan(0);
      for (const [headers, status] of [[stranger.headers, 403], [{}, 401]] as const) {
        const refused = await app.inject({ method: 'GET', url: '/planets/' + world, headers });
        expect(refused.statusCode).toBe(status);
        for (const word of ['ledger', 'tPerDay', 'repairVisitor']) expect(refused.body).not.toContain(word);
      }
      for (const url of ['/galaxy', '/fleet', '/me', `/planets/${world}/items`, `/planets/${world}/vehicles`]) {
        const res = await app.inject({ method: 'GET', url, headers: stranger.headers });
        for (const word of ['"ledger"', 'tPerDay', 'repairVisitor']) expect(res.body, url).not.toContain(word);
      }
    } finally { await app.close(); }
  });
});
