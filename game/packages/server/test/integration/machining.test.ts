/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  BUILDINGS,
  COMBAT,
  toTonnes, toGrams,
  resolveCost,
  CLIMATE_CRYSTAL,
  type Climate,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { lockFleets } from '../../src/services/hullLocks.js';
import { registerPlayer } from '../../src/services/players.js';
import { buildShip, pendingShipBuilds } from '../../src/services/ships.js';
import { placeBuilding, demolishBuilding } from '../../src/services/planets.js';
import { destroyBuilding, physicalMass } from '../../src/services/combatDamage.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { listWorkOrders, orderMaterials } from '../../src/services/workOrders.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
let pool: pg.Pool;
const timeScale = 3600;
const deployed = config.TIME_SCALE;
const setScale = (scale: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = scale; };
const one = async (q: string, args: unknown[] = []) => (await pool.query(q, args)).rows[0];
async function tick(nowMs: number) {
  const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs, batchSize: 300 });
  expect(result.failed).toBe(0);
}
async function colony(withLine = true) {
  setScale(timeScale);
  const seed = randomUUID();
  const p = await registerPlayer(pool, {
    displayName: 'Foundry' + seed.slice(0, 5),
    politics: 'industrialist',
    email: seed + '@test.local',
    password: 'Test-flight-47',
    universeSeed: seed, luckPepper: LUCK_PEPPER,
  });
  const owner = p.playerId,
    home = p.spawn.starterPlanetId,
    nowMs = Date.now();
  const climate = (await one('SELECT climate FROM bodies WHERE id=$1', [home])).climate as Climate;
  const crystal = CLIMATE_CRYSTAL[climate];
  const add = async (key: string, tile: number, level = 3) =>
    (
      await one(
        `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,recipe,config)
      VALUES ($1,$2,$3,$4,'active',0,$5,'{"investedPaid":{}}') RETURNING id`,
        [home, key, level, tile, key === 'smelter' ? 'steel_l' : null],
      )
    ).id as string;
  const stock = async (resource: string, value?: number) => {
    if (value != null)
      await pool.query(
        `INSERT INTO planet_stock (body_id,resource,amount_t,rate_t_per_day,as_of)
      VALUES ($1,$2,$3,0,$4) ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=EXCLUDED.as_of`,
        [home, resource, value, new Date(nowMs)],
      );
    return Number(
      (await one('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [home, resource]))
        ?.amount_t ?? 0,
    );
  };
  const remove = async (id: string, at: number, x = 3532) => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await lockFleets(c, [], [home]);
      await destroyBuilding(c, id, { x, y: 5464 }, at);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  };
  const line = withLine ? await add('smelter', 0) : null;
  await pool.query(
    "INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'stargate_yard'),($1,'depot') ON CONFLICT DO NOTHING",
    [home],
  );
  const gates = () => placeBuilding(pool, owner, home, 'stargate_yard', 1, { nowMs, timeScale });
  const work = () => listWorkOrders(pool, home, owner);
  const next = async (id: string) =>
    Number(
      (
        await one(
          "SELECT due_at FROM events WHERE processed_at IS NULL AND kind='ship_built' AND payload->>'workId'=$1 ORDER BY due_at LIMIT 1",
          [id],
        )
      ).due_at,
    );
  return { owner, home, nowMs, climate, crystal, add, stock, remove, line, gates, work, next };
}
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => { setScale(deployed); return pool.end(); });

const HULL = { category: 'cargo', size: 's', name: 'Morning Sea' } as const;

it('resolves a generic crystal once and waits for the material before paying anything', async () => {
  const { owner, home, crystal, stock, work, next, add, nowMs } = await colony();
  await add('shipyard', 1, 1);
  await stock('steel_l', 200);
  await stock('fuel_cells', 200);
  await stock(crystal, 0);
  // The ship order keeps its own bill. Its unstaffed smelter adds no steel while it waits.
  await stock('ore', 0);
  await buildShip(pool, owner, home, HULL, { nowMs, timeScale });
  const [ticket] = await work();
  expect(ticket).toMatchObject({ name: HULL.name, position: 1, stepsDone: 0, status: 'running' });
  const stored = await one('SELECT * FROM works WHERE id=$1', [ticket!.id]);
  expect(Number(stored.started_at)).toBe(nowMs);
  const cost = await combatTransaction(pool, async c => {
    const bill = await orderMaterials(c, home, { ...toTonnes(stored.price), crystal_any: 10, [crystal]: 2 });
    await c.query("UPDATE works SET price=$2,state='waiting' WHERE id=$1", [ticket!.id, toGrams(bill)]);
    await c.query("UPDATE planet_stock SET rate_t_per_day=0 WHERE body_id=$1", [home]);
    await recomputePlanetRates(c, home, nowMs);
    return bill;
  });
  expect((await work())[0]).toMatchObject({ status: 'starved', stepsDone: 0 });
  expect((await work())[0]!.nextCost).not.toHaveProperty('crystal_any');
  expect(await stock('steel_l')).toBeCloseTo(200, 8);
  await stock(crystal, 12);
  await combatTransaction(pool, c => recomputePlanetRates(c, home, nowMs));
  await tick((await next(ticket!.id)) + 30_000);
  expect(await work()).toEqual([]);
  expect(await one('SELECT 1 AS built FROM ships WHERE name=$1 AND owner_id=$2', [HULL.name, owner])).toEqual({ built: 1 });
  expect(await stock(crystal)).toBeCloseTo(0, 7);
  expect(await stock('steel_l')).toBeCloseTo(200 - cost.steel_l!, 7);
});

it.each(['attack', 'demolition'])(
  'keeps the active order alive on line loss by %s, in command order',
  async (reason) => {
    const { home, owner, stock, line, add, work, next, nowMs, remove } = await colony();
    await add('shipyard', 1, 1);
    await add('shipyard', 2, 1);
    await stock('steel_l', 200);
    await stock('fuel_cells', 200);
    await buildShip(pool, owner, home, HULL, { nowMs, timeScale });
    await buildShip(pool, owner, home, { ...HULL, name: 'Evening Sea' }, { nowMs: nowMs + 1, timeScale });
    const [a, b] = await work();
    expect(a!.name).toBe(HULL.name);
    expect(b).toMatchObject({ status: 'queued', position: 2, name: 'Evening Sea' });
    const price = toTonnes((await one('SELECT price FROM works WHERE id=$1', [a!.id])).price).fuel_cells!;
    const span = (await next(a!.id)) - nowMs;
    const take = Math.floor(span / 20);
    const due = nowMs + take;
    await combatTransaction(pool, c => recomputePlanetRates(c, home, due));
    expect((await work())[0]?.stepsDone).toBe(take);
    if (reason === 'attack') await remove(line!, due);
    else await demolishBuilding(pool, owner, home, line!, { timeScale, nowMs: due });
    await tick(due + 1000);
    const parked = await work();
    expect(parked).toHaveLength(2);
    expect(parked.every((w) => w.status === 'no_line' && w.position === null)).toBe(true);
    expect(await stock('fuel_cells')).toBeCloseTo(200 - Math.floor(price * 1e6 * take / span) / 1e6, 6);
    const newLine = await add('smelter', 3);
    await combatTransaction(pool, c => recomputePlanetRates(c, home, due + 1450));
    expect((await work())[0]).toMatchObject({ factoryId: newLine, status: 'running' });
    // The first quote reads a yard nobody has staffed yet. The second one is longer.
    const second = Number((await one('SELECT total_ms FROM works WHERE id=$1', [b!.id])).total_ms);
    await tick(due + 1450 + span + second);
    expect(await work()).toEqual([]);
    expect((await pool.query("SELECT 1 FROM ships WHERE owner_id=$1 AND name IN ('Morning Sea','Evening Sea')", [owner])).rowCount).toBe(2);
    expect(await stock('fuel_cells')).toBeCloseTo(200 - 2 * price, 6);
  },
);

/** @verifies docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
it('leaves the scrap of what a construction had used, once', async () => {
  setScale(timeScale);
  try {
    const { stock, climate, remove, gates, nowMs } = await colony();
    const price = resolveCost(BUILDINGS.stargate_yard.placementCost, climate);
    for (const [key, tons] of Object.entries(price)) await stock(key, tons);
    const { buildingId, completesAt } = await gates();
    const at = Math.round(nowMs + (completesAt!.getTime() - nowMs) / 20);
    await remove(buildingId, at, 9696);
    await remove(buildingId, at + 3, 9696);
    await tick(at + 7000);
    expect(await one('SELECT 1 FROM works WHERE building_id=$1', [buildingId])).toBeUndefined();
    const junk = await one('SELECT sum(amount_t) amount FROM junk_fields WHERE abs(x-9696)<10');
    // The clock counts whole milliseconds: a work of six seconds has no finer share.
    expect(Number(junk.amount) / (physicalMass(price) * COMBAT.salvageFraction)).toBeCloseTo(1 / 20, 3);
    expect(await stock('steel_h') / price.steel_h!).toBeCloseTo(1 - 1 / 20, 3);
  } finally { setScale(deployed); }
});

it.each([true, false])(
  'binds exact shipyard, refuses a mismatched order and cancels work after loss (partial=%s)',
  async (partial) => {
    const { owner, home, add, remove, work, stock, nowMs } = await colony(partial);
    const yard = await add('shipyard', 1, 1);
    const alternate = await add('shipyard', 2, 3);
    await stock('steel_l', 200);
    await stock('fuel_cells', 200);
    const order = { category: 'cargo', size: 's', name: 'Morning Sea', yardId: yard };
    const command = (input: typeof order) => buildShip(pool, owner, home, input, { nowMs, timeScale });
    await expect(command({ ...order, size: 'l' })).rejects.toMatchObject({ code: 'not_available' });
    const receipt = await command(order);
    const pending = () => pendingShipBuilds(pool, owner, home);
    expect((await pending())[0]).toMatchObject({ name: order.name, hostId: yard });
    expect((await pending())[0]?.order).toMatchObject({ factoryId: partial ? expect.any(String) : null });
    await remove(alternate, nowMs + 1);
    expect(await pending()).toHaveLength(1);
    await remove(yard, nowMs + 2);
    await tick(Number(receipt.completesAt) + 1000);
    expect(await pending()).toEqual([]);
    expect(await work()).toEqual([]);
    expect(
      await one('SELECT 1 FROM ships WHERE name=$1 AND owner_id=$2', [order.name, owner]),
    ).toBeUndefined();
  },
);
