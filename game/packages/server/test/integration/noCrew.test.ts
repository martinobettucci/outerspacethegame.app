/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
import { readFile } from 'node:fs/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { BUILDINGS, CLOCK_DAYS, draftShift, settleShift } from '@atg/shared';
import { config } from '../../src/config.js';
import { settleIndustrialShifts } from '../../src/db/migrate.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { localReserve, writeReserve } from '../../src/services/groundCensus.js';
import { lockGround } from '../../src/services/hullLocks.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { placeBuilding, planetDetail, setBuildingSettings } from '../../src/services/planets.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { losePeoples } from '../../src/sim/residents.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull, stockRecord } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const initialScale = config.TIME_SCALE;

describe.each([1, 3600])('The last worker at ×%i', speed => {
  const quarter = gameDaysToRealMs(.25, speed);
  let site: CombatSite, owner: string, home: string, now: number;
  beforeEach(async () => {
    Object.assign(config, { TIME_SCALE: speed });
    site = new CombatSite(pool);
    now = site.now;
    owner = await site.player();
    home = await site.planet(owner);
    await pool.query('UPDATE bodies SET population=1000, pop_children=0, pop_seniors=0 WHERE id=$1', [home]);
    for (const [resource, tonnes] of Object.entries({
      water: 10, food_2: 10, carbon: 50, sulfur: 100, hydrogen: 100, oxygen: 100, ore: 100, steel_l: 4, silicon: 10,
    })) await site.stock(home, resource, tonnes);
    await pool.query(`INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of)
      VALUES ($1,'silicon',1000,1000,$2)`, [home, new Date(now)]);
  });
  afterEach(() => { Object.assign(config, { TIME_SCALE: initialScale }); });

  async function add(tile: number, key: string, recipe: string | null, workforce: number, run = 100) {
    const row = await site.row(`INSERT INTO buildings(body_id,key,level,tile_index,status,recipe,workforce,run_pct)
      VALUES ($1,$2,3,$3,'active',$4,$5,$6) RETURNING id`, [home, key, tile, recipe, workforce, run]);
    return row!.id as string;
  }
  const view = (at = now) => planetDetail(pool, owner, home, at);
  const settle = (at = now) => orderTransaction(pool, c => recomputePlanetRates(c, home, at));
  const apply = (id: string, workforce: number, at: number) =>
    setBuildingSettings(pool, owner, home, id, { workforce }, at);
  const stock = (good: string) => stockRecord(pool, home, good);
  const empty = { workforceU: 0, effBatchesPerDay: 0, limiting: 'no_team' };

  it('settles migration 156 once at the cut, keeping past inputs, output and vein draw', async () => {
    const sql = await readFile(new URL('../../migrations/156_industrial_shifts.sql', import.meta.url), 'utf8');
    await add(0, 'mine', 'extract:silicon', 0);
    await add(1, 'smelter', 'steel_l', 0);
    const cut = now + quarter;
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // Reconstruct the prior schema only inside this rolled-back fixture.
      await c.query('ALTER TABLE bodies DROP COLUMN uncrewed_industries');
      await c.query(`UPDATE planet_stock SET rate_t_per_day=CASE resource
        WHEN 'silicon' THEN 4 WHEN 'steel_l' THEN 2 WHEN 'ore' THEN -4 WHEN 'carbon' THEN -2 ELSE 0 END
        WHERE body_id=$1`, [home]);
      await c.query("UPDATE deposits SET rate_t_per_day=-4 WHERE body_id=$1 AND resource='silicon'", [home]);
      await c.query(sql);
      await settleIndustrialShifts(c, cut);
      // Read the saved lines before any second settlement can conceal a missed upgrade.
      const saved = async (at: number) => {
        const { rows } = await c.query(`SELECT resource,amount_t,rate_t_per_day,as_of FROM planet_stock
          WHERE body_id=$1 AND resource IN ('silicon','steel_l','ore','carbon')
          UNION ALL SELECT 'seam',amount_t,rate_t_per_day,as_of FROM deposits WHERE body_id=$1`, [home]);
        expect(Object.fromEntries(rows.map(r => [r.resource, Number(r.amount_t)])))
          .toEqual({ silicon: 11, steel_l: 4.5, ore: 99, carbon: 49.5, seam: 999 });
        for (const row of rows) {
          expect(Number(row.rate_t_per_day)).toBe(0);
          expect(row.as_of.getTime()).toBe(at);
        }
        const { rows: [body] } = await c.query('SELECT uncrewed_industries FROM bodies WHERE id=$1', [home]);
        expect(body.uncrewed_industries).toEqual(['mine', 'smelter']);
      };
      await saved(cut);
      const snap = (await recomputePlanetRates(c, home, cut + quarter))!;
      expect(snap.rates.industries).toHaveLength(2);
      for (const line of snap.rates.industries) expect(line).toMatchObject(empty);
      await saved(cut + quarter);
    } finally { await c.query('ROLLBACK'); c.release(); }
  });

  it('closes both sides at Apply, preserves the stock and resumes from that exact amount', async () => {
    const id = await add(0, 'smelter', 'steel_l', 1);
    await settle();
    const before = await stock('steel_l');
    expect(before.ratePerDay).toBeGreaterThan(0);
    await apply(id, 0, now + quarter);
    const stopped = await stock('steel_l');
    expect(stopped.asOfMs).toBe(now + quarter);
    expect(stopped.ratePerDay).toBe(0);
    expect(stopped.amount).toBeCloseTo(4 + before.ratePerDay / 4, 6);
    for (const [item, start, ratio] of [['ore', 100, 2], ['carbon', 50, 1]] as const) {
      const row = await stock(item);
      expect(row.amount).toBeCloseTo(start - ratio * (stopped.amount - 4), 6);
      expect(row.ratePerDay).toBe(0);
    }
    const detail = await view(now + 2 * quarter);
    expect(detail.buildings[0]).toMatchObject({ ...empty, workforce: 0 });
    const expected = settleShift(draftShift(detail.shift!, { buildingId: id, workforce: 1, runPct: 100 }));
    await apply(id, 1, now + 2 * quarter);
    const back = await stock('steel_l');
    expect(back.amount).toBe(stopped.amount);
    expect(back.ratePerDay).toBeCloseTo(expected.rates.stockRates.steel_l!, 6);
    expect(back.ratePerDay).toBeGreaterThan(0);
    await settle(now + 3 * quarter);
    expect((await stock('steel_l')).amount).toBeCloseTo(back.amount + back.ratePerDay / 4, 6);
  });

  it('keeps the paid part and clock of a depot when the furnace falls silent', async () => {
    const furnace = await add(0, 'smelter', 'steel_l', 1);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot')", [home]);
    const { buildingId, completesAt } = await placeBuilding(pool, owner, home, 'depot', 1, {
      nowMs: now, timeScale: speed,
    });
    expect(completesAt).not.toBeNull();
    const duration = completesAt!.getTime() - now;
    const cost = BUILDINGS.depot.placementCost.ore!;
    const bill = async (at: number) => (await view(at)).buildings.find(b => b.id === buildingId)!.works!.taken.ore!;
    const half = now + Math.round(duration / 2);
    expect(await bill(half)).toBeCloseTo(cost / 2, 2);
    await apply(furnace, 0, half);
    expect(await bill(half)).toBeCloseTo(cost / 2, 2);
    const frozen = await stock('steel_l');
    expect(frozen.ratePerDay).toBe(0);
    const later = now + Math.round(3 * duration / 4);
    await settle(later);
    expect(await bill(later)).toBeCloseTo(3 * cost / 4, 2);
    expect((await stock('steel_l')).amount).toBe(frozen.amount);
    const order = await site.row('SELECT completes_at FROM buildings WHERE id=$1', [buildingId]);
    expect(order?.completes_at).toEqual(completesAt);
  });

  it('names the stopped supplies and dates their depletion before the owner can lose anyone', async () => {
    const pump = await add(0, 'waterworks', 'water', 0);
    const farm = await add(1, 'farm', 'food_2', 0, 35);
    await settle();
    const stopped = await view();
    for (const kind of ['water', 'food'] as const) {
      const alarm = stopped.survivalForecasts[kind]!;
      expect(alarm.state).toBe('projected');
      const day = gameDaysToRealMs(1, speed);
      const dry = Date.parse(alarm.dryAt!);
      // The first retirement changes the rate even with both sites idle.
      expect((dry - now) / day).toBeGreaterThan(10);
      expect((dry - now) / day).toBeLessThan(12);
      expect(Date.parse(alarm.deathAt!) - dry).toBe(CLOCK_DAYS[kind] * day);
      expect(alarm.cause).toBeUndefined();
    }
    expect(stopped.buildings.find(b => b.id === farm)?.lines?.[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    await apply(pump, 175, now);
    await apply(farm, 175, now);
    // Filling the posts restarts the pump but hydrogen only supplies 50 T
    // of water. The crop can take all of it. Refill before clearing the alarm.
    expect((await view()).survivalForecasts.water?.cause?.resource).toBe('hydrogen');
    await site.stock(home, 'hydrogen', 300);
    await settle();
    expect((await view()).survivalForecasts).toMatchObject({ food: { state: 'stable' }, water: { state: 'stable' } });
    expect((await site.row('SELECT uncrewed_industries FROM bodies WHERE id=$1', [home]))!.uncrewed_industries).toEqual([]);
  });

  it.each(['school', 'standby'])('preserves the assigned worker during %s and wakes the line', async cause => {
    await add(0, 'mine', 'extract:silicon', 1);
    if (cause === 'school') {
      // A paid class keeps the pupil until the end of the lesson.
      await pool.query('UPDATE bodies SET trades=$2 WHERE id=$1', [home, { training: { engineer: 1 } }]);
    } else {
      await pool.query('UPDATE bodies SET peoples=$2 WHERE id=$1', [home, { forged: { actives: 1000 } }]);
    }
    await settle();
    expect((await view()).buildings[0]).toMatchObject({ ...empty, workforce: 1 });
    if (cause === 'school') await pool.query("UPDATE bodies SET trades='{}' WHERE id=$1", [home]);
    else await site.stock(home, 'fuel_cells', 100);
    const back = (await settle())!;
    expect(back.rates.depositRates.silicon).toBeLessThan(0);
    expect(back.buildings[0]!.workforce).toBe(1);
  });

  it.each(['embark', 'death', 'assault'])('loses the last miner on %s and keeps the seam until reassigned', async cause => {
    const id = await add(0, 'mine', 'extract:silicon', 1);
    if (cause === 'death') await pool.query('UPDATE bodies SET peoples=$2 WHERE id=$1', [home, { vess: { actives: 1 } }]);
    if (cause === 'embark') await add(1, 'spaceport', null, 0);
    const opening = (await settle())!;
    expect(opening.rates.depositRates.silicon).toBeLessThan(0);
    const at = now + quarter;
    if (cause === 'embark') {
      const ship = await site.ship(owner, 'Transfer', { dock: home, category: 'civil', size: 'm' });
      await pool.query("UPDATE ships SET docked_at=$2 WHERE id=$1", [ship, new Date(now - 86_400_000)]);
      await staffTestHull(pool, ship);
      const manifest = { children: 0, actives: 1, seniors: 0 };
      await transferSettlers(pool, owner, ship, { ...manifest, direction: 'embark' }, { nowMs: at });
      expect((await stock('silicon')).ratePerDay).toBe(0);
      await transferSettlers(pool, owner, ship, { ...manifest, direction: 'disembark' }, { nowMs: at });
    } else await orderTransaction(pool, async c => {
      await lockGround(c, { ports: [home] });
      const snap = (await recomputePlanetRates(c, home, at))!;
      if (cause === 'death') return losePeoples(c, snap, ['vess'], at);
      // The ground hour writes its losses before the next settlement.
      const reserve = localReserve(snap);
      await writeReserve(c, snap, { ...reserve, residents: { ...reserve.residents,
        human: { ...reserve.residents.human, actives: 999 } } }, { deaths: 1 });
      await recomputePlanetRates(c, home, at);
    });
    const seam = async () => (await site.row("SELECT * FROM deposits WHERE body_id=$1 AND resource='silicon'", [home]))!;
    const frozen = await seam();
    expect(Number(frozen.rate_t_per_day)).toBe(0);
    expect(Number(frozen.amount_t)).toBeCloseTo(1000 + opening.rates.depositRates.silicon! / 4, 6);
    expect((await view(at)).buildings.find(b => b.id === id)).toMatchObject({ ...empty, workforce: 0 });
    await apply(id, 1, at + quarter);
    expect((await seam()).amount_t).toBe(frozen.amount_t);
    expect(Number((await seam()).rate_t_per_day)).toBeLessThan(0);
  });
});
