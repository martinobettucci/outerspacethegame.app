/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  BUILDINGS,
  COMBAT,
  MACHINING_STEPS,
  resolveCost,
  CLIMATE_CRYSTAL,
  type Climate,
} from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { registerPlayer } from '../../src/services/players.js';
import { buildShip, pendingShipBuilds } from '../../src/services/ships.js';
import { placeBuilding, demolishBuilding } from '../../src/services/planets.js';
import { destroyBuilding, physicalMass } from '../../src/services/combatDamage.js';
import { listWorkOrders } from '../../src/services/workOrders.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';
let pool: pg.Pool;
const timeScale = 3600;
const one = async (q: string, args: unknown[] = []) => (await pool.query(q, args)).rows[0];
async function tick(nowMs: number) {
  const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs, batchSize: 300 });
  expect(result.failed).toBe(0);
}
async function colony(withLine = true) {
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
          "SELECT due_at FROM events WHERE processed_at IS NULL AND kind='work_step' AND payload->>'orderId'=$1 ORDER BY due_at LIMIT 1",
          [id],
        )
      ).due_at,
    );
  return { owner, home, nowMs, climate, crystal, add, stock, remove, line, gates, work, next };
}
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

it('converts an old generic order and resumes only when the complete instalment is available', async () => {
  const { home, climate, crystal, gates, stock, work, next, nowMs } = await colony();
  const price = resolveCost(BUILDINGS.stargate_yard.placementCost, climate);
  for (const [key, tons] of Object.entries(price)) await stock(key, key === crystal ? 0 : tons);
  const { buildingId } = await gates();
  const [ticket] = await work();
  expect(ticket).toMatchObject({
    name: 'stargate_yard',
    targetId: buildingId,
    position: 1,
    stepsDone: 0,
    status: 'running',
  });
  expect(ticket!.nextCost).not.toHaveProperty('crystal_any');
  const stored = await one('SELECT * FROM work_orders WHERE id=$1', [ticket!.id]);
  expect(stored.cost).toEqual(price);
  expect(Number(stored.created_at)).toBe(nowMs);
  // A pre-upgrade order had the catalogue alias and a separate local key.
  await pool.query('UPDATE work_orders SET cost=$2 WHERE id=$1', [
    ticket!.id,
    { ...BUILDINGS.stargate_yard.placementCost, [crystal]: 2 },
  ]);
  await tick(await next(ticket!.id));
  expect((await work())[0]).toMatchObject({ status: 'starved', stepsDone: 0 });
  expect(await stock('steel_h')).toBeCloseTo(price.steel_h!, 8);
  expect(await stock('fuel_cells')).toBeCloseTo(price.fuel_cells!, 8);
  await stock(crystal, price[crystal]! + 2);
  await tick((await next(ticket!.id)) + 7000);
  expect(await work()).toEqual([]);
  const active = await one('SELECT status,config FROM buildings WHERE body_id=$1 AND id=$2', [
    home,
    buildingId,
  ]);
  expect(active.status).toBe('active');
  expect(active.config.investedPaid[crystal]).toBeCloseTo(price[crystal]! + 2, 7);
  expect(active.config.investedPaid.crystal_any).toBeUndefined();
  for (const key of Object.keys(price)) expect(await stock(key)).toBeCloseTo(0, 7);
});

it.each(['attack', 'demolition'])(
  'keeps the active worksite alive on line loss by %s, in command order',
  async (reason) => {
    const { home, owner, stock, line, add, work, next, gates, climate, nowMs, remove } = await colony();
    const price = resolveCost(BUILDINGS.stargate_yard.placementCost, climate);
    for (const [key, tons] of Object.entries(price)) await stock(key, tons);
    await stock('ore', 1000);
    const { buildingId } = await gates();
    const second = await placeBuilding(pool, owner, home, 'depot', 2, { timeScale, nowMs });
    const [a, b] = await work();
    expect(a!.targetId).toBe(buildingId);
    expect(b).toMatchObject({ status: 'queued', position: 2, targetId: second.buildingId });
    const due = await next(a!.id);
    await tick(due);
    expect((await work())[0]?.stepsDone).toBe(1);
    if (reason === 'attack') await remove(line!, due + 1);
    else await demolishBuilding(pool, owner, home, line!, { timeScale, nowMs: due + 1 });
    await tick(due + 1000);
    const parked = await work();
    expect(parked).toHaveLength(2);
    expect(parked.every((w) => w.status === 'no_line' && w.position === null)).toBe(true);
    expect(await stock('steel_h')).toBeCloseTo(price.steel_h! * (1 - 1 / MACHINING_STEPS), 6);
    const newLine = await add('smelter', 3);
    await tick(due + 1450);
    expect((await work())[0]).toMatchObject({ factoryId: newLine, status: 'running' });
    await tick(due + 20000);
    expect(await work()).toEqual([]);
    const { rows } = await pool.query('SELECT status FROM buildings WHERE id=ANY($1::uuid[])', [
      [buildingId, second.buildingId],
    ]);
    expect(rows.map((r) => r.status)).toEqual(['active', 'active']);
    expect(await stock('steel_h')).toBeCloseTo(0, 7);
  },
);

it('scraps only paid material, destroys the target once and discards stale steps', async () => {
  const { stock, climate, remove, next, gates, work } = await colony();
  const price = resolveCost(BUILDINGS.stargate_yard.placementCost, climate);
  for (const [key, tons] of Object.entries(price)) await stock(key, tons);
  const { buildingId } = await gates();
  const ticket = (await work())[0]!;
  const due = await next(ticket.id);
  await tick(due);
  await remove(buildingId, due + 1, 9696);
  await remove(buildingId, due + 3, 9696);
  await tick(due + 7000);
  expect(await work()).toEqual([]);
  const junk = await one('SELECT sum(amount_t) amount FROM junk_fields WHERE abs(x-9696)<10');
  expect(Number(junk.amount)).toBeCloseTo(
    (physicalMass(price) * COMBAT.salvageFraction) / MACHINING_STEPS,
    6,
  );
  expect(await stock('steel_h')).toBeCloseTo(price.steel_h! * (1 - 1 / MACHINING_STEPS), 7);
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
    expect((await pending())[0]?.completesAt === null).toBe(partial);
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
