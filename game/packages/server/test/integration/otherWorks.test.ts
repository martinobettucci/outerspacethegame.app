/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** Exercise the real commands, stock lines, locks and dated effects at both
 * deployments' rates. Use exact instants, never elapsed wall-clock sleeps. */
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GEAR, STARGATE_SPLIT_COST, siteQuote, toGrams, usedGrams } from '@atg/shared';
import { config } from '../../src/config.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { batchProcessRunning, setConversion } from '../../src/services/conversions.js';
import { moveStock } from '../../src/services/exchangeBase.js';
import { fabricateGear, installGear } from '../../src/services/gear.js';
import { commandAboard } from '../../src/services/orderActions.js';
import { abandonWork, commandWork, planetDetail } from '../../src/services/planets.js';
import { proposeStargate, respondStargateProposal } from '../../src/services/stargates.js';
import { fleet, transferCargo, transferFuel } from '../../src/services/ships.js';
import { orderSiteRepair } from '../../src/services/structureRepair.js';
import { workRow } from '../../src/services/works.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull, studied } from './helpers.js';

let pool: pg.Pool;
const deployment = config.TIME_SCALE;
const useScale = (value: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = value; };
beforeAll(async () => { pool = await createTestPool(); });
afterEach(() => useScale(deployment));
afterAll(() => pool.end());

const key = 'cargo_netting', price = GEAR[key]!.fabricationCost.steel_l!;
const grams = (t: number) => Math.round(t * 1_000_000);
async function workshop(scale: number, stock = 0) {
  useScale(scale);
  const s = new CombatSite(pool), owner = await s.player(), outsider = await s.player('Other');
  const body = await s.planet(owner), hostId = await s.building(body, 'warehouse');
  await studied(pool, body, key);
  await s.stock(body, 'steel_l', stock);
  const start = s.now, hour = 3_600_000 / scale;
  const onWorld = <T>(action: (c: pg.PoolClient) => Promise<T>) => combatTransaction(pool, async c => {
    await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [body]);
    return action(c);
  });
  const settle = (at: number) => onWorld(c => recomputePlanetRates(c, body, at));
  const add = (tons: number, at: number) => onWorld(c => moveStock(c, body, { steel_l: tons }, at));
  const open = (at = start) => fabricateGear(pool, owner, body, key, { nowMs: at, timeScale: scale, hostId });
  const rows = async () => (await pool.query(
    'SELECT * FROM works WHERE body_id=$1 AND closed_at IS NULL ORDER BY started_at,seq', [body])).rows;
  const stockGrams = async () => grams(Number((await s.row(
    "SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [body]))!.amount_t));
  const count = () => s.count('SELECT FROM planet_items WHERE body_id=$1 AND item_key=$2', [body, key]);
  const act = (id: string, action: 'suspend' | 'resume', at: number, who = owner) =>
    commandWork(pool, who, body, id, { action }, at);
  const abandon = (id: string, at: number, who = owner) =>
    abandonWork(pool, who, body, id, { nowMs: at, timeScale: scale });
  await settle(start);
  return { s, owner, outsider, body, hostId, start, hour, onWorld, settle, add, open, rows, stockGrams, count, act, abandon };
}

describe.each([1, 3600])('orders on one clock at ×%i', scale => {
  it('accepts an empty store, resumes on a real credit and delivers exactly once at the paid instant', async () => {
    const t = await workshop(scale);
    await t.open();
    const [job] = await t.rows();
    expect(job).toMatchObject({ state: 'waiting', due_at: null, waiting_for: ['steel_l'] });
    expect(await t.stockGrams()).toBe(0);
    const at = t.start + t.hour;
    await t.add(price, at);
    const [alive] = await t.rows();
    expect(+alive!.due_at).toBe(at + Number(job!.total_ms));
    const event = await t.s.edge('item_fabricated', { workId: job!.id }, false);
    await t.settle(+event.dueAt - 1);
    expect(await t.count()).toBe(0);
    const last = workRow((await t.rows())[0]!);
    expect(last.doneMs).toBe(last.totalMs - 1);
    expect(await t.stockGrams() + usedGrams(last).steel_l!).toBe(grams(price));
    await t.s.apply(event);
    await t.s.apply(event);
    expect(await t.rows()).toEqual([]);
    expect(await t.count()).toBe(1);
    expect(await t.stockGrams()).toBe(0);
  });

  it('keeps a pause through a credit and an old alarm, then refunds half the grams once', async () => {
    const t = await workshop(scale, price);
    await t.open();
    const [job] = await t.rows();
    expect(await t.stockGrams()).toBe(grams(price));
    const event = await t.s.edge('item_fabricated', { workId: job!.id }, false);
    const at = t.start + Math.floor(Number(job!.total_ms) / 3) + 1;
    await t.act(job!.id, 'suspend', at);
    const paused = workRow((await t.rows())[0]!);
    const paid = usedGrams(paused).steel_l!;
    expect(paid).toBeGreaterThan(0);
    expect(await t.stockGrams()).toBe(grams(price) - paid);
    await t.add(1, at + t.hour);
    await t.s.apply(event);
    const later = +event.dueAt + t.hour;
    expect((await planetDetail(pool, t.owner, t.body, later)).orders[0]).toMatchObject({
      state: 'suspended', doneMs: paused.doneMs, endsAt: null, waitingFor: [],
    });
    expect(await t.count()).toBe(0);
    await t.act(job!.id, 'resume', later);
    const end = later + t.hour;
    await t.settle(end);
    const earned = usedGrams(workRow((await t.rows())[0]!)).steel_l!;
    expect(earned).toBeGreaterThan(paid);
    const [a, b] = await Promise.all([t.abandon(job!.id, end), t.abandon(job!.id, end)]);
    expect(a).toEqual(b);
    expect(toGrams(a.returned).steel_l).toBe(Math.floor(earned / 2));
    expect(await t.stockGrams()).toBe(grams(price + 1) - earned + Math.floor(earned / 2));
    expect(await t.rows()).toEqual([]);
    expect(await t.s.count("SELECT FROM events WHERE processed_at IS NULL AND payload->>'workId'=$1", [job!.id])).toBe(0);
  });

  it('serializes two real orders competing for the last tonne, conserving every gram', async () => {
    const t = await workshop(scale, 1);
    await Promise.all([t.open(), t.open()]);
    const initial = await t.rows();
    expect(initial).toHaveLength(2);
    expect(initial[0]!.state).toBe('running');
    expect(initial[1]!.state).toBe('waiting');
    await t.settle(t.start + 8 * t.hour);
    const stopped = (await t.rows()).map(workRow);
    expect(stopped.map(w => w.state)).toEqual(['waiting', 'waiting']);
    expect(stopped[0]!.doneMs).toBeGreaterThan(0);
    expect(stopped[1]!.doneMs).toBe(0);
    expect(await t.stockGrams() + stopped.reduce((g, w) => g + usedGrams(w).steel_l!, 0)).toBe(1_000_000);
  });

  it('checks the current owner on reads and writes and transfers a suspended order on conquest', async () => {
    const t = await workshop(scale, 100);
    await t.open();
    const [job] = await t.rows(), at = t.start + t.hour;
    for (const action of ['suspend', 'resume'] as const)
      await expect(t.act(job!.id, action, at, t.outsider)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(t.abandon(job!.id, at, t.outsider)).rejects.toMatchObject({ code: 'forbidden' });
    await t.act(job!.id, 'suspend', at);
    const saved = (await t.rows())[0]!;
    const invader = await t.s.ship(t.outsider, 'Landing');
    await t.onWorld(c => conquer(c, { id: randomUUID(), body_id: t.body, actor_id: invader,
      owner_id: t.outsider, defender_id: t.owner }, 'Frosthaven', at + t.hour));
    expect((await t.rows())[0]).toMatchObject({ id: job!.id, state: 'suspended', done_ms: saved.done_ms });
    await expect(t.abandon(job!.id, at + t.hour)).rejects.toMatchObject({ code: 'forbidden' });
    await t.act(job!.id, 'resume', at + t.hour, t.outsider);
    await t.s.edge('item_fabricated', { workId: job!.id });
    expect(await t.count()).toBe(1);
    expect(await t.rows()).toEqual([]);
  });

  it('delivers an old paid item on its own date without opening or charging a work', async () => {
    const t = await workshop(scale, 7);
    const due = new Date(t.start + 3 * t.hour);
    await pool.query("INSERT INTO events(kind,due_at,payload) VALUES('item_fabricated',$1,$2)",
      [due, { bodyId: t.body, itemKey: key, hostId: t.hostId }]);
    await t.settle(+due - 1);
    expect(await t.count()).toBe(0);
    expect((await t.s.edge('item_fabricated', { bodyId: t.body })).dueAt).toEqual(due);
    expect(await t.count()).toBe(1);
    expect(await t.stockGrams()).toBe(7_000_000);
    expect(await t.rows()).toEqual([]);
  });

  it('frees the foundry at the last prepaid delivery, without buying a second turn', async () => {
    const t = await workshop(scale, 200);
    await t.s.npc(t.owner, t.body);
    const foundry = await t.s.building(t.body, 'weapon_foundry', 2);
    await t.s.stock(t.body, 'fuel_cells', 100);
    const itemKey = 'weapon_l2', host = { bodyId: t.body, hostId: foundry, itemKey };
    for (const n of [1, 2]) await pool.query(
      "INSERT INTO events(kind,due_at,payload) VALUES('item_fabricated',$1,$2)",
      [new Date(t.start + n * t.hour), host]);
    const receipt = await fabricateGear(pool, t.owner, t.body, itemKey, { nowMs: t.start, timeScale: scale, hostId: foundry });
    const length = +receipt.completesAt - t.start;
    const queued = async () => (await t.rows())[0]!;
    expect(await queued()).toMatchObject({ state: 'waiting', due_at: null });
    await t.s.edge('item_fabricated', host);
    expect(await queued()).toMatchObject({ state: 'waiting', due_at: null });
    const last = await t.s.edge('item_fabricated', host);
    expect(await t.stockGrams()).toEqual(200_000_000);
    expect(await queued()).toMatchObject({ state: 'running', due_at: new Date(+last.dueAt + length) });
    expect(Number((await queued()).done_ms)).toBe(0);
    await t.s.edge('item_fabricated', host);
    expect(await t.stockGrams()).toEqual(grams(200 - GEAR[itemKey]!.fabricationCost.steel_l!));
    expect(await t.rows()).toEqual([]);
  });

  it('converts only the unpaid fraction of a former workshop and preserves a paid event through 154', async () => {
    const t = await workshop(scale, 12);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      // Replay 154 on the former table, then roll the technical site back.
      await c.query(`DROP TABLE works;
        DROP TRIGGER works_lost ON buildings;
        DROP FUNCTION works_lost();
        ALTER TABLE work_orders DROP CONSTRAINT work_orders_kind_check;
        ALTER TABLE work_orders ADD CONSTRAINT work_orders_kind_check CHECK (kind IN ('ship','item','unit','building'))`);
      const migration = async (name: string) => c.query(await readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8'));
      await migration('139_works.sql');
      await migration('149_construction_pace.sql');
      const { rows: [line] } = await c.query(
        "INSERT INTO buildings(body_id,key,level,status,workforce,tile_index) VALUES($1,'smelter',3,'active',0,1) RETURNING id", [t.body]);
      const { rows: [legacy] } = await c.query(
        `INSERT INTO work_orders(body_id,factory_building_id,kind,payload,cost,steps_done,steps_total)
          VALUES($1,$2,'item',$3,$4,4,20) RETURNING id`,
        [t.body, line.id, { bodyId: t.body, hostId: t.hostId, itemKey: key },
          { steel_l: price, crystal_any: 10, crystal_temperate: 2 }]);
      const due = new Date(t.start + t.hour);
      await c.query("INSERT INTO events(kind,due_at,payload) VALUES('work_step',$1,$2),('item_fabricated',$1,$3)",
        [due, { orderId: legacy.id, stepMs: t.hour }, { bodyId: t.body, itemKey: key }]);
      await migration('154_other_works.sql');
      const { rows: [r] } = await c.query('SELECT * FROM works WHERE id=$1', [legacy.id]);
      expect(r.price).toEqual({ steel_l: grams(price), crystal_temperate: grams(12) });
      expect(usedGrams(workRow(r))).toEqual({ steel_l: grams(3), crystal_temperate: grams(2.4) });
      expect((await c.query("SELECT FROM events WHERE payload->>'orderId'=$1", [legacy.id])).rowCount).toBe(0);
      expect((await c.query("SELECT due_at FROM events WHERE kind='item_fabricated' AND payload->>'bodyId'=$1", [t.body])).rows)
        .toEqual([{ due_at: due }]);
      await c.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'crystal_temperate',9.6,$2)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=9.6,rate_t_per_day=0,as_of=$2`, [t.body, r.as_of]);
      await recomputePlanetRates(c, t.body, +r.as_of);
      const end = await recomputePlanetRates(c, t.body, +r.as_of + 16 * t.hour);
      expect(toGrams(end!.stocks)).toMatchObject({ steel_l: 0, crystal_temperate: 0 });
    } finally { await c.query('ROLLBACK'); c.release(); }
  });

  it('withdraws a shared gate once, leaving each owner the exact half of their own crystal', async () => {
    const t = await workshop(scale);
    const other = await t.s.planet(t.outsider, { dx: 30 });
    await pool.query("UPDATE bodies SET climate='cold' WHERE id=$1", [other]);
    await t.s.building(t.body, 'stargate_yard');
    const sides = [[t.body, t.owner, 'crystal_temperate'], [other, t.outsider, 'crystal_cold']] as const;
    for (const [body,, crystal] of sides) {
      await t.s.stock(body, 'oxygen', 100);
      await t.s.stock(body, 'fuel_cells', STARGATE_SPLIT_COST.fuel_cells!);
      await t.s.stock(body, 'steel_h', STARGATE_SPLIT_COST.steel_h!);
      await t.s.stock(body, crystal, STARGATE_SPLIT_COST.crystal_any!);
    }
    const { proposalId } = await proposeStargate(pool, t.owner, t.body, other);
    const { gateId } = await respondStargateProposal(pool, t.outsider, proposalId, true,
      { nowMs: t.start, timeScale: scale });
    const read = async (world: string) => (await t.s.row(
      'SELECT * FROM works WHERE body_id=$1 AND gate_id=$2', [world, gateId]))!;
    const early = await read(t.body), length = Number(early.total_ms);
    const due = await t.s.edge('stargate_built', { gateId, bodyId: t.body }, false);
    await t.act(early.id, 'suspend', t.start + Math.floor(length / 5));
    const at = t.start + Math.floor(length / 3), options = { nowMs: at, timeScale: scale };
    const away = await read(other);
    await expect(abandonWork(pool, t.owner, other, away.id, options)).rejects.toMatchObject({ code: 'forbidden' });
    await abandonWork(pool, t.outsider, other, away.id, options);
    await t.s.apply(due);
    expect(await t.s.count('SELECT FROM stargates WHERE id=$1', [gateId])).toBe(0);
    for (const [body, owner, crystal] of sides) {
      const row = await read(body), spent = usedGrams(workRow(row))[crystal]!;
      expect(Number(row.done_ms)).toBe(Math.floor(length / (body === t.body ? 5 : 3)));
      expect(spent).toBeGreaterThan(0);
      const again = await abandonWork(pool, owner, body, row.id, options);
      expect(again).toEqual(row.receipt);
      expect(grams(again.returned[crystal]!)).toBe(Math.floor(spent / 2));
      const { amount_t } = (await t.s.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2',
        [body, crystal]))!;
      expect(grams(Number(amount_t))).toBe(grams(STARGATE_SPLIT_COST.crystal_any!) - spent + Math.floor(spent / 2));
    }
  });

  it('cancels a damaged site without repairing it or spending ore at the signature', async () => {
    const t = await workshop(scale);
    const { rows: [b] } = await pool.query('UPDATE buildings SET combat_hp=1 WHERE id=$1 RETURNING *', [t.hostId]);
    const ore = siteQuote(b.level, 1, false).repairOre;
    await t.s.stock(t.body, 'ore', 0);
    await orderSiteRepair(pool, t.owner, t.body, t.hostId, { revision: b.condition_revision, ore }, t.start);
    const [job] = await t.rows();
    expect(job).toMatchObject({ kind: 'repair', state: 'waiting', due_at: null });
    await t.abandon(job!.id, t.start + 1);
    const still = await t.s.row('SELECT combat_hp,repair_due_at FROM buildings WHERE id=$1', [t.hostId]);
    expect(Number(still!.combat_hp)).toBe(1);
    expect(still!.repair_due_at).toBeNull();
  });

  it('restores the very same fitting, even on a repeated abandon', async () => {
    const t = await workshop(scale);
    const ship = await t.s.ship(t.owner, 'Barge', { dock: t.body, status: 'warehoused', category: 'cargo', size: 'm' });
    await staffTestHull(pool, ship);
    await t.s.building(t.body, 'spaceport');
    const { rows: [part] } = await pool.query('INSERT INTO planet_items(body_id,item_key) VALUES($1,$2) RETURNING id', [t.body, key]);
    await installGear(pool, t.owner, ship, key, { nowMs: t.start, timeScale: scale });
    expect(await t.count()).toBe(0);
    const [job] = await t.rows();
    expect(job!.state).toBe('waiting');
    await t.abandon(job!.id, t.start + t.hour);
    await t.abandon(job!.id, t.start + t.hour);
    expect(await t.s.row('SELECT id FROM planet_items WHERE body_id=$1 AND item_key=$2', [t.body, key])).toEqual(part);
    expect(await t.count()).toBe(1);
    const hull = await t.s.row('SELECT installing_item,accessory_ids FROM ships WHERE id=$1', [ship]);
    expect(hull!.installing_item).toBeNull();
    expect(hull!.accessory_ids).not.toHaveProperty(key);
  });

  it('settles fuel before a transfer, restarts a dry winch and returns half to the engine tank', async () => {
    const t = await workshop(scale);
    const tug = await t.s.ship(t.owner, 'Tug', { category: 'cargo', size: 's', fuel: 0.5, cargo: { fuel_cold: 1 } });
    const donor = await t.s.ship(t.owner, 'Tender', { category: 'cargo', size: 's', fuel: 5 });
    for (const id of [tug, donor]) await staffTestHull(pool, id);
    await pool.query(`UPDATE ships SET accessories='["kedge_winch"]',fuel_rate_u_per_day=0,
      fuel_as_of=$2,survival='{"food_2":4,"water":4,"oxygen":1}' WHERE id=$1`, [tug, new Date(t.start)]);
    const snapshot = async () => (await t.s.row('SELECT * FROM ships WHERE id=$1', [tug]))!;
    const start = await snapshot();
    const { state } = await setConversion(pool, t.owner, tug,
      { itemKey: 'kedge_winch', runPct: 100, target: { x: start.x + 12, y: start.y } },
      { nowMs: t.start, timeScale: scale });
    const job = state!.workId!;
    expect(job).toBeTruthy();
    expect((await snapshot()).fuel.cold).toBe(0.5);
    const mid = t.start + 12 * t.hour;
    const projected = (await fleet(pool, t.owner, mid)).find(x => x.id === tug)!;
    expect(projected.fuel.cold).toBe(0.25);
    expect(projected.cargo.fuel_cold).toBe(1);
    expect(projected.aboard!.works[0]!.taken.fuel_cold).toBe(0.25);
    const sent = await transferFuel(pool, t.owner, tug, { toShipId: donor, units: 1, nowMs: mid });
    expect(sent.transferred).toBe(0.25);
    const status = () => t.s.row('SELECT state,done_ms FROM works WHERE id=$1', [job]);
    expect((await status())!.state).toBe('waiting');
    const idle = mid + t.hour;
    await transferFuel(pool, t.owner, donor, { toShipId: tug, units: 1, nowMs: idle });
    expect((await status())!.state).toBe('running');
    expect(Number((await status())!.done_ms)).toBe(12 * t.hour);
    await commandAboard(pool, t.owner, tug, job, 'suspend', idle);
    const back = await commandAboard(pool, t.owner, tug, job, 'abandon', idle);
    expect(back).toMatchObject({ returned: { fuel_cold: 0.125 } });
    const closed = await snapshot();
    expect(closed.fuel.cold).toBeCloseTo(1.125, 9);
    expect(closed.cargo.fuel_cold).toBe(1);
    expect(closed.x).toBe(start.x);
    expect(closed.conversions).toEqual({});
  });

  it('keeps a batch still during shortage and suspension, and credits its hold once', async () => {
    const t = await workshop(scale);
    await t.s.building(t.body, 'spaceport');
    const id = await t.s.ship(t.owner, 'Lab', { category: 'cargo', size: 'l', dock: t.body });
    await t.s.stock(t.body, 'junk', 20);
    await staffTestHull(pool, id);
    await pool.query(`UPDATE ships SET docked_at=now()-interval '10 days',accessories='["smelting_run"]',survival='{"food_2":4,"water":4,"oxygen":1}' WHERE id=$1`, [id]);
    const { state } = await setConversion(pool, t.owner, id, { itemKey: 'smelting_run', runPct: 100 },
      { nowMs: t.start, timeScale: scale });
    const job = state!.workId!;
    const view = async () => (await t.s.row('SELECT * FROM ships WHERE id=$1', [id]))!;
    expect(batchProcessRunning(await view(), t.start + t.hour)).toBe('smelting_run');
    await expect(commandAboard(pool, t.outsider, id, job, 'resume', t.start)).rejects.toMatchObject({ code: 'forbidden' });
    const at = t.start + t.hour;
    await transferCargo(pool, t.owner, id, { direction: 'load', resource: 'junk', tons: 20 }, { nowMs: at });
    expect((await view()).cargo).toEqual({ junk: 20 });
    await commandAboard(pool, t.owner, id, job, 'suspend', at + 6 * t.hour);
    expect((await view()).cargo).toEqual({ junk: 10 });
    const release = at + 18 * t.hour;
    await commandAboard(pool, t.owner, id, job, 'resume', release);
    const event = await t.s.edge('conversion_edge', { workId: job });
    expect(+event.dueAt).toBe(release + 6 * t.hour);
    await t.s.apply(event);
    expect((await view()).cargo).toEqual({ steel_l: 11 });
    expect(batchProcessRunning(await view(), +event.dueAt)).toBeNull();
  });
});
