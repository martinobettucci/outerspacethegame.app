/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import type pg from 'pg';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import {
  blueprint,
  COLONIZER_ITEM_KEY,
  type Delivery,
  type Programme,
  outstanding,
  TERRAFORM_HOURS,
} from '@atg/shared';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';
import { commissionWorld } from '../../src/services/civilEngineering.js';
import {
  demolishBuilding,
  deliverResearch,
  unlockNode,
  planetDetail,
} from '../../src/services/planets.js';
import { config } from '../../src/config.js';
let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});
async function colony(node: Programme = 'terraformer', cores = 5) {
  const s = new CombatSite(pool),
    a = await s.player(),
    b = await s.player('Second');
  const world = await s.planet(a),
    building = await s.building(world, node);
  await pool.query("UPDATE bodies SET quality='D' WHERE id=$1", [world]);
  const seat = await s.npc(a, world, 'planet', node === 'terraformer' ? 'pilot' : 'engineer');
  await pool.query("UPDATE npcs SET rarity='rare' WHERE id=$1", [seat]);
  await pool.query('INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,$2)', [
    world,
    node === 'terraformer' ? 'lab' : 'stargate_yard',
  ]);
  const project = blueprint(node, 1);
  await s.stock(world, 'steel_h', project.total.steel);
  await s.stock(world, 'fuel_cells', project.total.cells);
  await s.stock(world, 'crystal_temperate', project.total.crystal);
  await s.stock(world, 'crystal_cold', 120);
  await pool.query(
    'INSERT INTO planet_items(body_id,item_key) SELECT $1,$2 FROM generate_series(1,$3::int)',
    [world, COLONIZER_ITEM_KEY, cores],
  );
  const read = (id = a) => planetDetail(pool, id, world);
  const unlock = () => unlockNode(pool, a, world, node, s.now);
  const launch = () => commissionWorld(pool, a, world, building, 'D', s.now);
  const transfer = async (owner: string) => {
    await pool.query('UPDATE bodies SET owner_id=$1 WHERE id=$2', [owner, world]);
    await pool.query('UPDATE npcs SET owner_id=$1 WHERE id=$2', [owner, seat]);
  };
  return { s, a, b, seat, world, building, project, read, unlock, launch, transfer };
}
describe('project contributions and permanent grades', () => {
  it('rolls back all fungibles if one of five modules is still missing', async () => {
    const { unlock, read, launch } = await colony('terraformer', 4);
    await expect(launch()).rejects.toMatchObject({ code: 'not_unlocked' });
    await expect(unlock()).rejects.toMatchObject({ code: 'insufficient_resources' });
    const detail = await read();
    expect(detail.stock.steel_h?.amount).toBe(2000);
    expect(detail.stock.fuel_cells?.amount).toBe(1500);
    expect(detail.stock.crystal_temperate?.amount).toBe(500);
    expect(detail.colony.stored).toBe(4);
    expect(detail.civil.projects.terraformer.revision).toBe(0);
    expect(detail.tech.unlocked).not.toContain('terraformer');
  });
  it('serializes competing contributions, preserves progress through sale and requires the new owner to qualify', async () => {
    const { s, a, b, world, seat, project, read, transfer } = await colony();
    const p: Delivery = {
      node: 'terraformer',
      revision: 0,
      total: project.total,
      delivery: { steel: 500, cells: 0, crystal: 200, cores: 2 },
    };
    const pay = (id: string, q = p) => deliverResearch(pool, id, world, q, s.now);
    await expect(pay(b)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(pay(a, { ...p, delivery: { ...p.delivery, cores: -1 } })).rejects.toMatchObject({
      code: 'not_available',
    });
    const pair = await Promise.allSettled([pay(a), pay(a)]);
    expect(pair.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const status = (await read()).civil.projects.terraformer;
    expect(status).toEqual({ revision: 1, paid: p.delivery, total: p.total });
    expect((await read()).colony.stored).toBe(3);
    await transfer(b);
    const rest: Delivery = { ...p, revision: 1, delivery: outstanding(status) };
    await expect(pay(a, rest)).rejects.toMatchObject({ code: 'forbidden' });
    await pool.query("UPDATE npcs SET role='soldier' WHERE id=$1", [seat]);
    await expect(pay(b, rest)).rejects.toMatchObject({ code: 'mask_denied' });
    expect((await read(b)).civil.projects.terraformer).toEqual(status);
    await pool.query("UPDATE npcs SET role='pilot' WHERE id=$1", [seat]);
    await expect(pay(b, rest)).resolves.toEqual({ unlocked: true });
    await expect(pay(b, rest)).rejects.toMatchObject({ code: 'already_unlocked' });
    const after = await read(b);
    expect(after.tech.unlocked).toContain(p.node);
    expect(after.colony.stored).toBe(0);
    expect(after.stock.crystal_cold?.amount).toBe(120);
    for (const k of ['steel_h', 'fuel_cells', 'crystal_temperate'])
      expect(after.stock[k]?.amount ?? 0).toBe(0);
  });
  it('fixes the first accepted yard price, refusing a stale preview and an overpayment', async () => {
    const node = 'artificial_planet_yard' as const;
    const { s, a, world, project, read, unlock } = await colony(node, 0);
    const first: Delivery = {
      node,
      revision: 0,
      total: project.total,
      delivery: { steel: 222, cells: 0, crystal: 0, cores: 0 },
    };
    const hall = await s.building(world, 'research_center', 2);
    await expect(deliverResearch(pool, a, world, first)).rejects.toMatchObject({ code: 'not_available' });
    const fixed = blueprint(node, 0.8);
    await deliverResearch(pool, a, world, { ...first, total: fixed.total });
    await pool.query('DELETE FROM buildings WHERE id=$1', [hall]);
    const status = (await read()).civil.projects[node];
    expect(status.total).toEqual(fixed.total);
    expect(status.paid.steel).toBe(222);
    await expect(
      deliverResearch(pool, a, world, {
        ...first,
        revision: 1,
        total: fixed.total,
        delivery: { ...first.delivery, steel: 4000 },
      }),
    ).rejects.toMatchObject({ code: 'not_available' });
    await unlock();
    expect((await read()).stock.steel_h?.amount).toBe(1000);
    expect((await read()).tech.unlocked).toContain(node);
  });
  it('changes only the grade and capacity once, on the global clock', async () => {
    const { s, a, b, world, building, read, unlock, launch, transfer } = await colony();
    await unlock();
    const before = await read();
    expect(before.popCap).toBe(20400);
    await expect(commissionWorld(pool, b, world, building, 'D', s.now)).rejects.toMatchObject({
      code: 'forbidden',
    });
    await expect(commissionWorld(pool, a, world, building, 'B', s.now)).rejects.toMatchObject({
      code: 'not_available',
    });
    expect(
      (await Promise.allSettled([launch(), launch()])).filter((r) => r.status === 'fulfilled'),
    ).toHaveLength(1);
    const edge = await s.edge('terraform_complete', { bodyId: world }, false);
    expect(edge.dueAt.getTime() - s.now).toBe(Math.ceil((TERRAFORM_HOURS * 3600000) / config.TIME_SCALE));
    expect((await read()).civil.cycle?.dueAt).toBe(edge.dueAt.toISOString());
    await s.apply({ ...edge, dueAt: new Date(edge.dueAt.getTime() - 1) });
    expect((await read()).quality).toBe('D');
    await s.apply(edge);
    await s.apply(edge);
    const after = await read();
    expect(after).toMatchObject({
      quality: 'C',
      popCap: 26400,
      climate: before.climate,
      population: before.population,
      civil: { completedAt: edge.dueAt.toISOString(), cycle: null },
    });
    expect(after.deposits).toEqual(before.deposits);
    expect(after.tech.available).toEqual(before.tech.available);
    await pool.query('DELETE FROM buildings WHERE id=$1', [building]);
    const rebuilt = await s.building(world, 'terraformer', 2);
    await transfer(b);
    await expect(commissionWorld(pool, b, world, rebuilt, 'C')).rejects.toMatchObject({
      code: 'not_available',
    });
    expect((await read(b)).quality).toBe('C');
  });
  it.each(['transfer', 'standdown', 'destroy'])(
    'retires the exact receipt on %s, including reacquisition',
    async (reason) => {
      const { s, a, b, world, building, unlock, read, launch, transfer } = await colony();
      await unlock();
      await launch();
      const old = await s.edge('terraform_complete', { bodyId: world }, false);
      let machine = building;
      if (reason === 'transfer') {
        await transfer(b);
        await transfer(a);
      } else if (reason === 'standdown') {
        await pool.query("UPDATE buildings SET status='demolishing' WHERE id=$1", [building]);
        await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [building]);
      } else {
        await pool.query('DELETE FROM buildings WHERE id=$1', [building]);
        machine = await s.building(world, 'terraformer');
      }
      expect((await read()).civil.cycle).toBeNull();
      await commissionWorld(pool, a, world, machine, 'D', s.now);
      await s.apply(old);
      expect((await read()).quality).toBe('D');
      expect((await read()).civil.cycle).not.toBeNull();
      await s.edge('terraform_complete', { bodyId: world });
      expect((await read()).quality).toBe('C');
    },
  );
  it.each([-1, 0, 1])('settles before demolition at due time plus %i ms', async (offset) => {
    const { unlock, launch, a, building, world, s, read } = await colony();
    await unlock();
    await launch();
    const edge = await s.edge('terraform_complete', { bodyId: world }, false);
    await demolishBuilding(pool, a, world, building, {
      nowMs: edge.dueAt.getTime() + offset,
      timeScale: config.TIME_SCALE,
    });
    const after = await read();
    expect(after.civil.cycle).toBeNull();
    expect(after.civil.completedAt).toBe(offset < 0 ? null : edge.dueAt.toISOString());
    await s.apply(edge);
    expect((await read()).quality).toBe(offset < 0 ? 'D' : 'C');
  });
  it('requires an inhabited world to start a cycle', async () => {
    const { unlock, launch, world } = await colony();
    await unlock();
    await pool.query('UPDATE bodies SET population=0 WHERE id=$1', [world]);
    await expect(launch()).rejects.toMatchObject({ code: 'not_available' });
    expect((await pool.query('SELECT FROM terraform_cycles WHERE body_id=$1', [world])).rows).toHaveLength(
      0,
    );
  });
  it.each(['all', 'part'])(
    'values a draining stock after waiting for the world lock (%s)',
    async (mode) => {
      const { a, world, project } = await colony();
      const actor = await pool.connect();
      try {
        await actor.query('BEGIN');
        await actor.query('SELECT FROM bodies WHERE id=$1 FOR UPDATE', [world]);
        const offer: Delivery = {
          node: 'terraformer',
          total: project.total,
          revision: 0,
          delivery: { ...project.total, cores: 0 },
        };
        const command =
          mode === 'all'
            ? unlockNode(pool, a, world, 'terraformer')
            : deliverResearch(pool, a, world, offer);
        let waiting = false;
        for (let n = 0; n < 100; n++) {
          await actor.query('SELECT pg_stat_clear_snapshot()');
          const { rowCount } =
            await actor.query(`SELECT 1 FROM pg_stat_activity WHERE datname=current_database()
        AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`);
          if (rowCount) {
            waiting = true;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 5));
        }
        expect(waiting).toBe(true);
        await actor.query(
          `UPDATE planet_stock SET as_of=clock_timestamp(),rate_t_per_day=$2
        WHERE body_id=$1 AND resource='fuel_cells'`,
          [world, -86400 / config.TIME_SCALE],
        );
        await actor.query('SELECT pg_sleep(0.03)');
        await actor.query('COMMIT');
        await expect(command).rejects.toMatchObject({ code: 'insufficient_resources' });
        const {
          rows: [r],
        } = await actor.query(
          `SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_h'`,
          [world],
        );
        expect(Number(r.amount_t)).toBe(project.total.steel);
        expect(
          (await actor.query('SELECT FROM research_funds WHERE body_id=$1', [world])).rows,
        ).toHaveLength(0);
      } finally {
        await actor.query('ROLLBACK');
        actor.release();
      }
    },
  );
  it('rejects a fixed artificial grade and the natural maximum before spending', async () => {
    const { world, read, unlock } = await colony();
    await pool.query("UPDATE bodies SET quality='A' WHERE id=$1", [world]);
    await expect(unlock()).rejects.toMatchObject({ code: 'not_available' });
    await pool.query(`UPDATE bodies SET quality='C',config='{"artificial":true}' WHERE id=$1`, [world]);
    await expect(unlock()).rejects.toMatchObject({ code: 'not_available' });
    expect((await read()).colony.stored).toBe(5);
  });
});
