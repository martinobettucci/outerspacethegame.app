/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { PLAN_PRINT_HOURS, BUILDINGS, planetTechAvailability, planStockKey } from '@atg/shared';
import { createTestPool, staffServices, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import {
  disassembleGear,
  fabricateGear,
  listPlanetGear,
  loadItemCargo,
  unloadItemCargo,
} from '../../src/services/gear.js';
import { planetDetail, useBuildingPlan, unlockNode } from '../../src/services/planets.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { processDueEvents } from '../../src/sim/events.js';

let pool: pg.Pool;
const universeSeed = 'card-' + randomUUID();
async function player() {
  const p = await registerPlayer(pool, {
    email: randomUUID() + '@test.local',
    password: 'Plan-reader-32',
    displayName: 'Mapper' + randomUUID().slice(0, 7),
    politics: 'scientific',
    universeSeed, luckPepper: LUCK_PEPPER,
  });
  return { id: p.playerId, body: p.spawn.starterPlanetId, ship: p.spawn.cargoShipId };
}
/** The key of a mine schema printed here: it carries the limit of this world. */
async function printed(p: { id: string; body: string }) {
  const { tech } = await planetDetail(pool, p.id, p.body);
  return planStockKey('mine', tech.maxLevel.mine as 1 | 2 | 3);
}
/** Every level of a design. */
async function copies(body: string, design = 'plan_mine') {
  const { rows } = await pool.query(
    "SELECT id FROM planet_items WHERE body_id=$1 AND item_key ~ ('^'||$2||'(_l[23])?$') ORDER BY created_at,id",
    [body, design],
  );
  return rows.map((r) => r.id as string);
}
async function freeOf(body: string, node = 'mine') {
  await pool.query('DELETE FROM tech_unlocks WHERE body_id=$1 AND node_key=$2', [body, node]);
}
async function seedCard(body: string, design = 'plan_mine') {
  return String(
    (
      await pool.query('INSERT INTO planet_items(body_id,item_key) VALUES($1,$2) RETURNING id', [
        body,
        design,
      ])
    ).rows[0].id,
  );
}
async function port(body: string) {
  await pool.query(
    "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES ($1,'spaceport',1,0,'active',0)",
    [body],
  );
  await staffServices(pool, body);
}
async function ore(body: string) {
  return Number(
    (await pool.query("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [body]))
      .rows[0].amount_t,
  );
}
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
describe('A plan travels as a single freight article', () => {
  it('the port pays one base bill, queues a real item and keeps its knowledge', async () => {
    const p = await player();
    await expect(fabricateGear(pool, p.id, p.body, 'plan_mine')).rejects.toMatchObject({
      code: 'not_available',
    });
    await port(p.body);
    const start = Date.now();
    const before = await ore(p.body);
    const { completesAt } = await fabricateGear(pool, p.id, p.body, 'plan_mine', {
      nowMs: start,
      timeScale: 3600,
    });
    expect(+completesAt - start).toBe(PLAN_PRINT_HOURS * 1000);
    expect(await ore(p.body)).toBeCloseTo(before, 6);
    expect(await copies(p.body)).toHaveLength(0);
    await processDueEvents(pool, baseHandlers(), { nowMs: +completesAt - 1 });
    expect(await copies(p.body)).toHaveLength(0);
    await processDueEvents(pool, baseHandlers(), { nowMs: +completesAt });
    expect(before - (await ore(p.body))).toBeCloseTo(BUILDINGS.mine.unlockCost.ore!);
    const [id] = await copies(p.body);
    expect(id).toBeTruthy();
    const after = await planetDetail(pool, p.id, p.body);
    expect(after.tech.plans.mine).toBe(1);
    expect(after.tech.unlocked).toContain('mine');
    const key = await printed(p);
    await expect(disassembleGear(pool, p.id, p.body, key)).rejects.toMatchObject({
      code: 'not_available',
    });
    await expect(useBuildingPlan(pool, p.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'already_unlocked',
    });
    await loadItemCargo(pool, p.id, p.ship, key);
    expect(await copies(p.body)).toHaveLength(0);
    await unloadItemCargo(pool, p.id, p.ship, key);
    expect(await copies(p.body)).toEqual([id]);
  });
  it('must have local knowledge, a planetary port and a suitable surface', async () => {
    const p = await player();
    await port(p.body);
    await freeOf(p.body);
    const before = await ore(p.body);
    await expect(fabricateGear(pool, p.id, p.body, 'plan_mine')).rejects.toMatchObject({
      code: 'not_unlocked',
    });
    await expect(fabricateGear(pool, p.id, p.body, 'plan_terraformer')).rejects.toMatchObject({
      code: 'not_found',
    });
    expect(await ore(p.body)).toBe(before);
    const first = await seedCard(p.body);
    await pool.query('UPDATE bodies SET config=config || \'{"artificial":true}\' WHERE id=$1', [p.body]);
    await expect(useBuildingPlan(pool, p.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'not_available',
    });
    expect(await copies(p.body)).toEqual([first]);
  });
  it('learns from the oldest print once, even with no ore and simultaneous commands', async () => {
    const p = await player();
    await freeOf(p.body);
    await pool.query(
      "UPDATE planet_stock SET amount_t=0,rate_t_per_day=0 WHERE body_id=$1 AND resource='ore'",
      [p.body],
    );
    await seedCard(p.body);
    await seedCard(p.body);
    const ids = await copies(p.body);
    await expect(unlockNode(pool, p.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'insufficient_resources',
    });
    const result = await Promise.allSettled(
      [1, 2, 3, 4].map(() => useBuildingPlan(pool, p.id, p.body, 'mine')),
    );
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await copies(p.body)).toEqual([ids[1]]);
    expect(await ore(p.body)).toBe(0);
    const after = await planetDetail(pool, p.id, p.body);
    expect(after.tech.unlocked.filter((k) => k === 'mine')).toHaveLength(1);
    expect(after.tech.plans.mine).toBe(1);
    expect(after.buildings).toHaveLength(0);
  });
  it('cannot pay with a foreign, different, missing, unlanded or ineligible plan', async () => {
    const p = await player();
    const other = await player();
    await freeOf(p.body);
    const before = await ore(p.body);
    const id = await seedCard(p.body, 'plan_depot');
    await expect(useBuildingPlan(pool, p.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'insufficient_resources',
    });
    expect(await ore(p.body)).toBe(before);
    expect(await copies(p.body, 'plan_depot')).toEqual([id]);
    const mine = await seedCard(p.body);
    await expect(useBuildingPlan(pool, other.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'forbidden',
    });
    await loadItemCargo(pool, p.id, p.ship, 'plan_mine');
    await expect(useBuildingPlan(pool, p.id, p.body, 'mine')).rejects.toMatchObject({
      code: 'insufficient_resources',
    });
    await unloadItemCargo(pool, p.id, p.ship, 'plan_mine');
    await freeOf(p.body, 'depot');
    const plans = await seedCard(p.body, 'plan_warehouse');
    await expect(useBuildingPlan(pool, p.id, p.body, 'warehouse')).rejects.toMatchObject({
      code: expect.stringMatching(/prereq_missing|not_available/),
    });
    expect(await copies(p.body, 'plan_warehouse')).toEqual([plans]);
    await unlockNode(pool, p.id, p.body, 'mine');
    expect(await copies(p.body)).toEqual([mine]);
    expect(before - (await ore(p.body))).toBeCloseTo(BUILDINGS.mine.unlockCost.ore!);
  });
  it('starts on admission after a port lock instead of backdating a stock bill', async () => {
    const p = await player();
    const c = await pool.connect();
    let result: Promise<{ completesAt: Date }> | undefined;
    try {
      await c.query('BEGIN');
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [p.body]);
      result = fabricateGear(pool, p.id, p.body, 'plan_mine', { timeScale: 3600 });
      const until = Date.now() + 3000;
      let waiting = false;
      do {
        waiting =
          (
            await c.query(
              'SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid()=ANY(pg_blocking_pids(pid)) AND datname=current_database()',
            )
          ).rowCount! > 0;
        if (!waiting) await new Promise((r) => setTimeout(r, 10));
      } while (!waiting && Date.now() < until);
      await c.query(
        "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES ($1,'spaceport',1,0,'active',0)",
        [p.body],
      );
      const admitted = Date.now();
      await c.query('COMMIT');
      const ticket = await result;
      expect(waiting).toBe(true);
      expect(+ticket.completesAt).toBeGreaterThanOrEqual(admitted + PLAN_PRINT_HOURS * 1000);
      const {
        rows: [stock],
      } = await c.query("SELECT as_of FROM planet_stock WHERE body_id=$1 AND resource='ore'", [p.body]);
      expect(+stock.as_of).toBeGreaterThanOrEqual(admitted);
    } finally {
      await c.query('ROLLBACK');
      c.release();
      await result?.catch(() => {});
    }
  });

  it('shows one ticket or one article across a finish between inventory reads', async () => {
    const p = await player();
    await port(p.body);
    const { completesAt } = await fabricateGear(pool, p.id, p.body, 'plan_mine', { timeScale: 3600 });
    let completed = false;
    // Interleave a separate transaction, using the real client for every statement.
    const racingPool = {
      connect: async () => {
        const c = await pool.connect();
        return {
          release: () => c.release(),
          query: async (sql: string, params?: unknown[]) => {
            const value = await c.query(sql, params);
            if (!completed && sql.includes('FROM available_planet_items')) {
              completed = true;
              await processDueEvents(pool, baseHandlers(), { nowMs: +completesAt });
            }
            return value;
          },
        };
      },
    } as unknown as pg.Pool;
    const before = await listPlanetGear(racingPool, p.id, p.body);
    expect(completed).toBe(true);
    expect(before.items).toEqual([]);
    expect(before.fabricating.map((row) => row.itemKey)).toEqual([await printed(p)]);
    const after = await listPlanetGear(pool, p.id, p.body);
    expect(after.items).toEqual([{ itemKey: await printed(p), count: 1 }]);
    expect(after.fabricating).toEqual([]);
  });

  it('keeps political and staged research restrictions on both sides of the voyage', async () => {
    const p = await player();
    await port(p.body);
    // Exercise the political mask and the programme rule, not the
    // preceding random-DNA rejection.
    const seed = Array.from({ length: 500 }, (_, i) => 'printing-' + i).find((id) => {
      const nodes = planetTechAvailability(id).available;
      return nodes.has('military_district') && nodes.has('terraformer');
    });
    expect(seed).toBeTruthy();
    await pool.query('UPDATE bodies SET seed=$1 WHERE id=$2', [seed, p.body]);
    await pool.query("UPDATE players SET politics='civic' WHERE id=$1", [p.id]);
    for (const node of ['spaceport', 'military_district', 'lab'])
      await pool.query('INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,$2) ON CONFLICT DO NOTHING', [
        p.body,
        node,
      ]);
    const plan = await seedCard(p.body, 'plan_military_district');
    await expect(fabricateGear(pool, p.id, p.body, 'plan_military_district')).rejects.toMatchObject({
      code: 'mask_denied',
    });
    await freeOf(p.body, 'military_district');
    await expect(useBuildingPlan(pool, p.id, p.body, 'military_district')).rejects.toMatchObject({
      code: 'mask_denied',
    });
    await expect(useBuildingPlan(pool, p.id, p.body, 'terraformer')).rejects.toMatchObject({
      code: 'not_available',
    });
    expect(await copies(p.body, 'plan_military_district')).toEqual([plan]);
  });

  it('finishes all staged payments before delivering exactly one print', async () => {
    const p = await player();
    await port(p.body);
    await pool.query(
      "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES ($1,'smelter',3,2,'active',0)",
      [p.body],
    );
    const now = Date.now(),
      before = await ore(p.body);
    const { completesAt } = await fabricateGear(pool, p.id, p.body, 'plan_mine', {
      timeScale: 3600,
      nowMs: now,
    });
    expect(await ore(p.body)).toBeCloseTo(before);
    expect(await copies(p.body)).toHaveLength(0);
    expect((await listPlanetGear(pool, p.id, p.body)).fabricating[0]?.order).toBeTruthy();
    for (let i = 0; i < 32; i++) {
      await processDueEvents(pool, baseHandlers(), { nowMs: +completesAt - 1 });
    }
    expect(await copies(p.body)).toHaveLength(0);
    for (let i = 0; i < 32; i++) {
      await processDueEvents(pool, baseHandlers(), { nowMs: +completesAt + 25 });
      if ((await copies(p.body)).length) break;
    }
    expect(await copies(p.body)).toHaveLength(1);
    expect(before - (await ore(p.body))).toBeCloseTo(BUILDINGS.mine.unlockCost.ore!);
    expect((await listPlanetGear(pool, p.id, p.body)).fabricating).toHaveLength(0);
  });
});
