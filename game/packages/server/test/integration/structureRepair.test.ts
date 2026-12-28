/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { conditionAt, EMERGENCY_HOURS } from '@atg/shared';
import { config } from '../../src/config.js';
import { gameHoursMs, isUnderSiege } from '../../src/services/combatRules.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { orderSiteRepair } from '../../src/services/structureRepair.js';
import { demolishBuilding, levelUpBuilding, planetDetail } from '../../src/services/planets.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(async () => {
  await pool.end();
});

async function front() {
  const s = new CombatSite(pool),
    enemy = await s.player(),
    owner = await s.player(),
    bodyId = await s.planet(owner);
  const buildingId = await s.building(bodyId, 'depot');
  await s.ship(owner, 'Guardian', { size: 'l', hover: bodyId });
  const read = async (at: number, who = owner) =>
    (await planetDetail(pool, who, bodyId, at)).buildings.find((b) => b.id === buildingId)!;
  const repair = (at: number, revision: number, ore: number, who = owner) =>
    orderSiteRepair(pool, who, bodyId, buildingId, { revision, ore }, at);
  const stock = async () =>
    Number(
      (await s.row("SELECT amount_t FROM planet_stock WHERE resource='ore' AND body_id=$1", [bodyId]))
        ?.amount_t,
    );
  const hit = async (at: number) => {
    const ship = await s.ship(enemy, 'Hammer', { size: 'l', hp: 6, hover: bodyId });
    await s.order(enemy, { action: 'raid', bodyId, shipIds: [ship] }, at);
    await expect(repair(at, 0, 1)).rejects.toThrow(/siege/);
    const edge = await s.nextRound(ship);
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    return edge.dueAt.getTime();
  };
  return { s, enemy, owner, bodyId, buildingId, read, repair, stock, hit };
}

describe('surviving a bombardment', () => {
  it('lets a dying attacker fire, cools the site without new damage, serializes payment and clears one scar', async () => {
    const { s, enemy, owner, bodyId, buildingId, read, repair, stock, hit } = await front();
    expect((await read(s.now)).condition).toMatchObject({
      hp: 1500,
      revision: 0,
      repairOre: 0,
      incidentAt: null,
    });
    await expect(repair(s.now, 0, 2)).rejects.toThrow(/condition/);
    const at = await hit(s.now);
    const hitState = (await read(at)).condition;
    expect(hitState).toMatchObject({
      hp: 1280,
      revision: 1,
      repairOre: 2,
      incidentAt: at,
      abandoned: false,
      repairDueAt: null,
    });
    expect(conditionAt(hitState, at, config.TIME_SCALE).hot).toBe(1);
    const cool = at + gameHoursMs(6);
    expect(conditionAt((await read(cool)).condition, cool, config.TIME_SCALE).hot).toBe(0);
    expect((await read(cool)).condition.hp).toBe(1280);
    await s.stock(bodyId, 'ore', 1.8);
    expect(await stock()).toBeCloseTo(1.8, 6);
    await expect(repair(cool, 1, 2, enemy)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(repair(cool, 0, 2)).rejects.toThrow(/condition/);
    await expect(repair(cool, 1, 1)).rejects.toThrow(/condition/);
    const outcomes = await Promise.allSettled([repair(cool, 1, 2), repair(cool, 1, 2)]);
    expect(outcomes.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await stock()).toBeCloseTo(1.8, 6);
    await s.stock(bodyId, 'ore', 9);
    await combatTransaction(pool, c => recomputePlanetRates(c, bodyId, cool));
    const due = cool + gameHoursMs(EMERGENCY_HOURS);
    const busy = await read(due - 1);
    expect(busy.condition).toMatchObject({ repairDueAt: due, hp: 1280, revision: 2 });
    await expect(levelUpBuilding(pool, owner, bodyId, buildingId)).rejects.toThrow(/Repairs/);
    await expect(demolishBuilding(pool, owner, bodyId, buildingId)).rejects.toThrow(/Repairs/);
    const event = await s.edge('structure_mended', { buildingId });
    expect(event.dueAt.getTime()).toBe(due);
    await s.apply(event);
    const done = await read(due);
    expect(done.condition).toMatchObject({
      repairDueAt: null,
      incidentAt: null,
      abandoned: false,
      hp: 1500,
      revision: 3,
      repairOre: 0,
    });
    expect(done.workforce).toBe(busy.workforce);
    expect(await stock()).toBe(7);
  });
  it('invalidates the repair on the next hit, preserving only what it took and leaving a later job alone', async () => {
    const { s, bodyId, buildingId, read, repair, stock, hit } = await front();
    await s.stock(bodyId, 'ore', 12);
    const at = await hit(s.now);
    await repair(at, 1, 2);
    const first = await s.edge('structure_mended', { buildingId }, false);
    const next = await hit(at + 1);
    expect(next).toBeLessThan(first.dueAt.getTime());
    expect((await read(next)).condition).toMatchObject({
      revision: 3,
      hp: 1060,
      incidentAt: next,
      repairDueAt: null,
      repairOre: 3,
    });
    await repair(next, 3, 3);
    await s.apply(first);
    expect((await read(first.dueAt.getTime())).condition).toMatchObject({
      revision: 4,
      hp: 1060,
      repairDueAt: next + gameHoursMs(2),
    });
    await s.edge('structure_mended', { buildingId, revision: 4 });
    await s.apply(first);
    expect((await read(next + gameHoursMs(2))).condition).toMatchObject({
      revision: 5,
      hp: 1500,
      repairDueAt: null,
    });
    const spent = Math.floor(2_000_000 * (next - at) / gameHoursMs(EMERGENCY_HOURS));
    expect(Math.round(await stock() * 1_000_000)).toBe(9_000_000 - spent);
  });

  it('keeps lost HP through sale and abandonment, rejects an old owner and charges for a ruin only once', async () => {
    const { s, bodyId, buildingId, read, repair, stock, hit, owner } = await front();
    await s.stock(bodyId, 'ore', 12);
    const at = await hit(s.now);
    await repair(at, 1, 2);
    const buyer = await s.player();
    const assign = (who: string | null, now: number) => combatTransaction(pool, async c => {
      await recomputePlanetRates(c, bodyId, now);
      await c.query('UPDATE bodies SET owner_id=$1 WHERE id=$2', [who, bodyId]);
      await recomputePlanetRates(c, bodyId, now);
    });
    await assign(buyer, at);
    const event = await s.edge('structure_mended', { buildingId });
    const arrived = event.dueAt.getTime();
    expect((await read(arrived, buyer)).condition).toMatchObject({
      hp: 1280,
      abandoned: false,
      revision: 3,
      repairOre: 2,
      repairDueAt: null,
    });
    await expect(repair(arrived, 3, 2, owner)).rejects.toMatchObject({ code: 'forbidden' });
    await repair(arrived, 3, 2, buyer);
    await assign(null, arrived);
    await assign(owner, arrived);
    const second = await s.edge('structure_mended', { buildingId, revision: 4 });
    const when = second.dueAt.getTime();
    await s.apply(event);
    expect((await read(when)).condition).toMatchObject({
      hp: 1280,
      abandoned: true,
      revision: 6,
      repairOre: 3,
      repairDueAt: null,
    });
    await repair(when, 6, 3);
    await s.edge('structure_mended', { buildingId, revision: 7 });
    expect((await read(when + gameHoursMs(2))).condition).toMatchObject({
      hp: 1500,
      abandoned: false,
      incidentAt: null,
      revision: 8,
      repairOre: 0,
    });
    expect(await stock()).toBe(9);
  });
  it('never applies an old completion to a replacement on the same tile', async () => {
    const { s, bodyId, buildingId, repair, hit } = await front();
    await s.stock(bodyId, 'ore', 9);
    const at = await hit(s.now);
    await repair(at, 1, 2);
    let next = at;
    for (let i = 0; i < 6; i++) next = await hit(next + 1);
    expect(await s.row('SELECT id FROM buildings WHERE id=$1', [buildingId])).toBeUndefined();
    const other = await s.building(bodyId, 'depot');
    await hit(next + 1);
    await s.edge('structure_mended', { buildingId });
    expect(
      await s.row('SELECT combat_hp,condition_revision FROM buildings WHERE id=$1', [other]),
    ).toMatchObject({ combat_hp: 1280, condition_revision: 1 });
  });
  it('does not disclose a buyer’s stock or orders to a seller already reading the site', async () => {
    const { s, owner, bodyId, buildingId } = await front();
    await s.stock(bodyId, 'ore', 12);
    const buyer = await s.player();
    const swap = await pool.connect();
    let pending: Promise<Awaited<ReturnType<typeof planetDetail>>> | undefined;
    try {
      await swap.query('BEGIN');
      await swap.query('LOCK TABLE buildings IN ACCESS EXCLUSIVE MODE');
      pending = planetDetail(pool, owner, bodyId, s.now);
      const expires = Date.now() + 2500;
      for (;;) {
        await swap.query('SELECT pg_stat_clear_snapshot()');
        const { rowCount } =
          await swap.query(`SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()
        AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`);
        if (rowCount) break;
        if (Date.now() > expires) throw Error('Missing interleaving');
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      await swap.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [bodyId, buyer]);
      await swap.query("UPDATE planet_stock SET amount_t=19 WHERE body_id=$1 AND resource='ore'", [
        bodyId,
      ]);
      await swap.query('UPDATE buildings SET combat_hp=20,repair_due_at=$2 WHERE id=$1', [
        buildingId,
        new Date(s.now + 50000),
      ]);
      await swap.query('COMMIT');
      const earlier = await pending;
      expect(earlier.stock.ore?.amount).toBe(12);
      expect(earlier.buildings[0]?.condition).toMatchObject({ revision: 0, repairDueAt: null, hp: 1500 });
      const later = await planetDetail(pool, buyer, bodyId, s.now);
      expect(later.stock.ore?.amount).toBe(19);
      expect(later.buildings[0]?.condition.hp).toBe(20);
      await expect(planetDetail(pool, owner, bodyId, s.now)).rejects.toMatchObject({ code: 'forbidden' });
    } catch (error) {
      await swap.query('ROLLBACK');
      await pending?.catch(() => undefined);
      throw error;
    } finally {
      swap.release();
    }
  });
});
