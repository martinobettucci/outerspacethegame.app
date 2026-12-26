/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/EXCHANGE.md §4.1/8 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DISASSEMBLE_REFUND_FRACTION, ENGINE_TRAVEL, GEAR, UNINSTALL_HOURS, VEHICLE_CARGO_CONTAINERS } from '@atg/shared';
import { loadConfig } from '../../src/config.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { fabricateGear, fabricateGearAboard, installGear, listPlanetGear, loadItemCargo, uninstallGear } from '../../src/services/gear.js';
import { collectJunk, depositJunkAt } from '../../src/services/junk.js';
import { setConversion } from '../../src/services/conversions.js';
import { fleet, moveShip, transferCargo } from '../../src/services/ships.js';
import { holdBalance } from '../../src/services/combatStorage.js';
import { holdCapacity } from '../../src/services/exchangeBase.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { moveVehicleFreight, vehicleDeck } from '../../src/services/vehicleFreight.js';
import { warehouseAssets } from '../../src/services/exchangeInventory.js';
import { createTestPool, staffServices, studied, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const timeScale = loadConfig(process.env).TIME_SCALE;
const hour = 3_600_000 / timeScale;
let owner: string, home: string, yard: string, store: string, highStore: string;
let nowMs = Date.now();
const clock = () => ({ timeScale, nowMs });

async function settle(at: number) {
  nowMs = at;
  const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs });
  expect(result.failed).toBe(0);
}

async function ship(id: string) {
  return (await pool.query('SELECT * FROM ships WHERE id=$1', [id])).rows[0];
}

async function stored(key: string) {
  return (await pool.query('SELECT id FROM planet_items WHERE body_id=$1 AND item_key=$2', [home, key]))
    .rows.map((row) => row.id);
}

async function makeHull(category = 'cargo', size = 'm') {
  const { rows } = await pool.query(
    `INSERT INTO ships (owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,fuel,engine_type)
     SELECT $1,$2,$3,$4,x,y,'warehoused',id,'{"cold":20}','cold' FROM bodies WHERE id=$5 RETURNING id`,
    [owner, category, size, 'Hold ' + randomUUID().slice(0, 6), home],
  );
  return rows[0].id as string;
}

async function stockItem(key: string) {
  return (await pool.query('INSERT INTO planet_items(body_id,item_key) VALUES($1,$2) RETURNING id',
    [home, key])).rows[0].id as string;
}

async function fit(id: string, key: string) {
  const { completesAt } = await installGear(pool, owner, id, key, clock());
  expect(+completesAt).toBe(nowMs + GEAR[key]!.installHours * hour);
  await settle(+completesAt);
}

async function view(id: string) {
  return (await fleet(pool, owner, nowMs)).find((v) => v.id === id)!;
}

beforeAll(async () => {
  pool = await createTestPool();
  const run = randomUUID();
  const player = await registerPlayer(pool, {
    email: 'hold-' + run + '@test.local', password: randomUUID(), displayName: 'Stevedore',
    politics: 'scientific', universeSeed: run, luckPepper: LUCK_PEPPER,
  });
  owner = player.playerId;
  home = player.spawn.starterPlanetId;
  async function building(key: string, level: number, tile: number) {
    return (await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
       VALUES($1,$2,$3,$4,'active',0) RETURNING id`, [home, key, level, tile],
    )).rows[0].id as string;
  }
  yard = await building('shipyard', 1, 0);
  store = await building('warehouse', 1, 1);
  highStore = await building('warehouse', 3, 2);
  await staffServices(pool, home);
  for (const resource of ['steel_l', 'fuel_cells', 'ore']) {
    await pool.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,500,now())
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=500,rate_t_per_day=0,as_of=now()`,
      [home, resource],
    );
  }
  await studied(pool, home, 'cargo_netting');
  nowMs = Date.now();
});
afterAll(async () => { await pool?.end(); });

describe('Local fabrication and hold extensions at TIME_SCALE=' + timeScale, () => {
  it('pins orders to the selected host, its status and its local level', async () => {
    const order = (hostId: string, key = 'cargo_netting') =>
      fabricateGear(pool, owner, home, key, { ...clock(), hostId });
    await expect(order(yard)).rejects.toMatchObject({ code: 'not_available' });
    await expect(order(randomUUID())).rejects.toMatchObject({ code: 'not_available' });
    await expect(order(store, 'cargo_netting_enhanced')).rejects.toMatchObject({ code: 'not_available' });
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [store]);
    await expect(order(store)).rejects.toMatchObject({ code: 'not_available' });
    await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [store]);
    await expect(order(store, 'constructor')).rejects.toMatchObject({ code: 'not_found' });
    const first = await order(store);
    const second = await order(highStore, 'cargo_netting_enhanced');
    const queue = (await listPlanetGear(pool, owner, home)).fabricating;
    expect(queue).toEqual(expect.arrayContaining([
      expect.objectContaining({ itemKey: 'cargo_netting', hostId: store }),
      expect.objectContaining({ itemKey: 'cargo_netting_enhanced', hostId: highStore }),
    ]));
    await settle(Math.max(+first.completesAt, +second.completesAt));
    expect(await stored('cargo_netting')).toHaveLength(1);
    expect(await stored('cargo_netting_enhanced')).toHaveLength(1);
  });

  it('delivers and fits at their exact edges, replaces in place and preserves the returning copy', async () => {
    const id = await makeHull();
    const order = await fabricateGear(pool, owner, home, 'cargo_l1', { ...clock(), hostId: yard });
    expect(+order.completesAt).toBe(nowMs + 24 * hour);
    await settle(+order.completesAt - 1);
    expect(await stored('cargo_l1')).toHaveLength(0);
    await settle(+order.completesAt);
    const [copy] = await stored('cargo_l1');
    expect(copy).toBeTruthy();
    await expect(installGear(pool, randomUUID(), id, 'cargo_l1', clock())).rejects.toMatchObject({ code: 'forbidden' });
    const job = await installGear(pool, owner, id, 'cargo_l1', clock());
    expect(await stored('cargo_l1')).toHaveLength(0);
    await settle(+job.completesAt - 1);
    expect((await view(id)).containers).toBe(6);
    await settle(+job.completesAt);
    expect((await view(id)).containers).toBe(12);
    expect((await ship(id)).accessory_ids.cargo_l1).toBe(copy);
    const client = await pool.connect();
    try {
      const assets = await warehouseAssets(client, { id: home, owner_id: owner }, owner, nowMs);
      expect(assets.find((a) => a.id === id)?.equipment).toContain('cargo_l1');
    } finally { client.release(); }
    const high = await fabricateGear(pool, owner, home, 'cargo_l2', { ...clock(), hostId: yard });
    expect(+high.completesAt).toBe(nowMs + 72 * hour);
    await settle(+high.completesAt);
    const [second] = await stored('cargo_l2');
    await fit(id, 'cargo_l2');
    expect((await view(id)).containers).toBe(18);
    expect((await ship(id)).accessory_ids).toEqual({ cargo_l2: second });
    expect(await stored('cargo_l1')).not.toContain(copy);
    for (const key of ['cargo_l1', 'cargo_l2']) {
      await expect(installGear(pool, owner, id, key, clock())).rejects.toMatchObject({ code: 'not_available' });
    }
    await expect(uninstallGear(pool, owner, id, 'cargo_l1', clock())).rejects.toMatchObject({ code: 'not_available' });
    const removal = await uninstallGear(pool, owner, id, 'cargo_l2', clock());
    expect(+removal.completesAt).toBe(nowMs + UNINSTALL_HOURS * hour);
    await settle(+removal.completesAt - 1);
    expect((await view(id)).containers).toBe(18);
    await settle(+removal.completesAt);
    expect((await view(id)).containers).toBe(6);
    expect((await ship(id)).accessory_ids).toEqual({});
    expect(await stored('cargo_l2')).toEqual([second]);
  });

  it('rejects other hulls and occupied bays before taking the part and permits a direct L2', async () => {
    const id = await makeHull('cargo', 's');
    const civil = await makeHull('civil', 'm');
    const key = 'cargo_l2';
    const copy = await stockItem(key);
    await expect(installGear(pool, owner, civil, key, clock())).rejects.toThrow(/cargo hull/i);
    await pool.query(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [id]);
    await expect(installGear(pool, owner, id, key, clock())).rejects.toThrow(/slots full/i);
    expect(await stored(key)).toContain(copy);
    await pool.query(`UPDATE ships SET accessories='[]' WHERE id=$1`, [id]);
    await fit(id, key);
    expect((await view(id)).containers).toBe(9);
  });

  it('uses the enlarged hold for resource, item, vehicle and trade checks, with netting added last', async () => {
    const id = await makeHull();
    await pool.query(
      `UPDATE ships SET upgrades='{"cargo":1}',accessories='["cargo_netting_enhanced"]',
       status='docked',vehicle_containers=2 WHERE id=$1`, [id],
    );
    const load = (tons: number) => transferCargo(pool, owner, id, { direction: 'load', resource: 'ore', tons }, { nowMs });
    await load(10.2);
    await stockItem('claim_rig');
    await loadItemCargo(pool, owner, id, 'claim_rig');
    const row = await ship(id);
    expect(holdCapacity(row)).toBe(14);
    expect(holdBalance(row)).toEqual({ containers: 14, used: 14 });
    expect((await view(id)).containers).toBe(14);
    await expect(load(1)).rejects.toMatchObject({ code: 'not_available' });
    await expect(loadItemCargo(pool, owner, id, 'claim_rig')).rejects.toMatchObject({ code: 'not_available' });
  });

  it('guards both removal edges, including rounded stacks, items and vehicles, without losing the fitting', async () => {
    const id = await makeHull();
    const copy = randomUUID();
    await pool.query(
      `UPDATE ships SET upgrades='{"cargo":1,"engine":2}',accessories='["cargo_netting_enhanced"]',
       accessory_ids=$2,cargo='{"ore":3.2,"water":0.1}',item_cargo='["claim_rig"]',vehicle_containers=3 WHERE id=$1`,
      [id, { cargo_l1: copy }],
    );
    await expect(uninstallGear(pool, owner, id, 'cargo_l1', clock())).rejects.toThrow(/Unload/);
    await pool.query('UPDATE ships SET vehicle_containers=2 WHERE id=$1', [id]);
    const removal = await uninstallGear(pool, owner, id, 'cargo_l1', clock());
    await pool.query('UPDATE ships SET vehicle_containers=3 WHERE id=$1', [id]);
    await settle(+removal.completesAt);
    expect(await ship(id)).toMatchObject({ installing_item: null, upgrades: { cargo: 1 }, accessory_ids: { cargo_l1: copy } });
    expect(await stored('cargo_l1')).not.toContain(copy);
    const net = await uninstallGear(pool, owner, id, 'cargo_netting_enhanced', clock());
    await settle(+net.completesAt);
    expect((await view(id)).containers).toBe(12);
    await pool.query(`UPDATE ships SET cargo='{"ore":2}' WHERE id=$1`, [id]);
    const retry = await uninstallGear(pool, owner, id, 'cargo_l1', clock());
    await settle(+retry.completesAt);
    expect((await ship(id)).upgrades).toEqual({ engine: 2 });
    expect((await view(id)).containers).toBe(6);
    expect(await stored('cargo_l1')).toContain(copy);
  });

  it('reserves the carrier copy, fits an extension on a guest and returns the same copy', async () => {
    const host = await makeHull('combat', 'l');
    const guest = await makeHull('cargo', 'l');
    const copy = randomUUID();
    await pool.query(
      `UPDATE ships SET status='idle',docked_body_id=NULL,crusader_infra='{"factoriesL3":true}',
        crusader_stock='{"steel_l":120,"aluminium":40}',crusader_items='{"cargo_l1":1}',
        crusader_item_ids=$2 WHERE id=$1`, [host, { cargo_l1: [copy] }],
    );
    await pool.query("UPDATE ships SET status='docked',docked_body_id=NULL,follow_ship_id=$2 WHERE id=$1", [guest, host]);
    await fit(guest, 'cargo_l1');
    expect((await view(guest)).containers).toBe(48);
    expect((await ship(host)).crusader_items).toEqual({});
    const removal = await uninstallGear(pool, owner, guest, 'cargo_l1', clock());
    await settle(+removal.completesAt);
    expect((await view(guest)).containers).toBe(24);
    expect((await ship(host)).crusader_item_ids).toEqual({ cargo_l1: [copy] });
    await expect(fabricateGearAboard(pool, owner, host, 'colonizer', clock())).rejects.toMatchObject({ code: 'not_available' });
    for (const key of ['docking_clamps', 'kedge_winch']) {
      const job = await fabricateGearAboard(pool, owner, host, key, clock());
      await settle(+job.completesAt);
      expect((await ship(host)).crusader_items[key]).toBe(1);
      await fit(guest, key);
      expect((await ship(guest)).accessories).toContain(key);
    }
  });

  it('retains the selected site through the level-three machining queue and charges the published cost', async () => {
    const { rows: [factory] } = await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
       VALUES($1,'smelter',3,3,'active',0) RETURNING id`, [home],
    );
    const bill = async () => (await pool.query(
      "SELECT resource,amount_t FROM planet_stock WHERE body_id=$1 AND resource IN ('steel_l','fuel_cells') ORDER BY resource",
      [home],
    )).rows.map((r) => Number(r.amount_t));
    const before = await bill();
    const count = (await stored('cargo_l1')).length;
    const job = await fabricateGear(pool, owner, home, 'cargo_l1', { ...clock(), hostId: yard });
    expect(await bill()).toEqual(before);
    const matching = (await listPlanetGear(pool, owner, home)).fabricating.find((t) => t.itemKey === 'cargo_l1');
    expect(matching).toMatchObject({ hostId: yard, order: { hostId: yard, factoryId: factory.id, stepsDone: 0 } });
    await settle(+job.completesAt - 1);
    expect(await stored('cargo_l1')).toHaveLength(count);
    await settle(+job.completesAt);
    expect(await stored('cargo_l1')).toHaveLength(count + 1);
    const after = await bill();
    expect(before[0]! - after[0]!).toBeCloseTo(GEAR.cargo_l1!.fabricationCost.fuel_cells!);
    expect(before[1]! - after[1]!).toBeCloseTo(GEAR.cargo_l1!.fabricationCost.steel_l!);
  });

  it('credits 44 T from the vat while keeping space for the vehicle', async () => {
    const vat = await makeHull('cargo', 'l');
    await pool.query(
      `UPDATE ships SET status='docked', upgrades='{"cargo":1}', accessories='["electrolysis_vat"]',
       cargo='{"water":20}', vehicle_containers=4 WHERE id=$1`, [vat],
    );
    const batch = await setConversion(pool, owner, vat, { itemKey: 'electrolysis_vat', runPct: 100 }, clock());
    expect(batch.state?.processEndsAtMs).toBe(nowMs + 12 * hour);
    await settle(batch.state!.processEndsAtMs! + 1);
    expect((await ship(vat)).cargo).toEqual({ oxygen: 22, hydrogen: 22 });
    expect(holdBalance(await ship(vat))).toEqual({ containers: 48, used: 48 });
  });

  it('collects beyond the bare hull ceiling and respects occupied containers', async () => {
    const collector = await makeHull('cargo', 'l');
    const { rows: [position] } = await pool.query(
      `UPDATE ships SET status='idle', docked_body_id=NULL, junk_collector=true, upgrades='{"cargo":1}',
       accessories='["junk_collector","ore_hopper_enhanced","cargo_netting_enhanced"]',
       cargo='{"ore":0.2}', item_cargo='["claim_rig"]' WHERE id=$1 RETURNING x,y`, [collector],
    );
    const client = await pool.connect();
    try {
      await depositJunkAt(client, Number(position.x), Number(position.y), 100, nowMs, owner);
    } finally { client.release(); }
    const result = await collectJunk(pool, owner, collector, clock());
    expect(result).toEqual({ collected: 48, fieldLeftT: 52 });
    expect(holdBalance(await ship(collector))).toEqual({ containers: 50, used: 50 });
  });

  it('recycles a detached hold once if there is no space to store the physical item', async () => {
    const id = await makeHull();
    const copy = randomUUID();
    await pool.query(`UPDATE ships SET upgrades='{"cargo":2}',accessory_ids=$2 WHERE id=$1`, [id, { cargo_l2: copy }]);
    const inventory = await listPlanetGear(pool, owner, home);
    const used = inventory.items.reduce((sum, item) => sum + item.count, 0);
    await pool.query(
      "INSERT INTO planet_items(body_id,item_key) SELECT $1,'mooring_winch' FROM generate_series(1,$2::integer)",
      [home, inventory.capacity - used],
    );
    const steel = async () => Number((await pool.query(
      "SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [home],
    )).rows[0].amount_t);
    const start = await steel();
    const job = await uninstallGear(pool, owner, id, 'cargo_l2', clock());
    await settle(+job.completesAt);
    await settle(+job.completesAt);
    expect((await view(id)).containers).toBe(6);
    expect(await stored('cargo_l2')).not.toContain(copy);
    expect((await steel()) - start).toBeCloseTo(GEAR.cargo_l2!.fabricationCost.steel_l! * DISASSEMBLE_REFUND_FRACTION);
  });

  it('charges and schedules a real departure against the fitted hold', async () => {
    const run = randomUUID();
    const pilot = await registerPlayer(pool, {
      email: 'pilot-' + run + '@test.local', password: randomUUID(), displayName: 'Pilot',
      politics: 'scientific', universeSeed: run, luckPepper: LUCK_PEPPER,
    });
    const id = pilot.spawn.cargoShipId;
    const { rows: [origin] } = await pool.query(
      `UPDATE ships SET upgrades='{"cargo":2}', cargo='{"ore":3}' WHERE id=$1 RETURNING x,y,engine_type`, [id],
    );
    const x = Number(origin.x), y = Number(origin.y);
    const start = Date.now();
    const leg = await moveShip(pool, pilot.playerId, id, { x: x > 12 ? x - 12 : x + 12, y },
      { nowMs: start, timeScale });
    // 3 of 9 spaces occupied. A bare Cargo S would burn 4.5 u over these 12 pc.
    // The spawn draws the engine, whose fuel weighs on speed and burn (O2.29).
    const engine = ENGINE_TRAVEL[origin.engine_type as keyof typeof ENGINE_TRAVEL];
    expect(leg.distancePc).toBeCloseTo(12);
    expect(leg.fuelBurned).toBeCloseTo(3.5 * engine.burn);
    expect(Math.abs(+leg.arrivesAt - start - (12 / (22.8 * engine.speed)) * 24 * hour)).toBeLessThanOrEqual(1);
  });

  it('lets a vehicle use the enlarged hold and keeps the grade while that vehicle needs it', async () => {
    const carrier = await makeHull('cargo', 's');
    const parcel = await makeHull('civil', 'l');
    const at = (status: string) => pool.query('UPDATE ships SET status=$2 WHERE id=$1', [carrier, status]);
    const move = (direction: 'load' | 'unload') => combatTransaction(pool, (c) => moveVehicleFreight(
      c, owner, carrier, { bodyId: home, kind: 'ship', vehicleId: parcel, direction }, nowMs,
    ));
    const cost = VEHICLE_CARGO_CONTAINERS.l;
    expect(cost).toBeGreaterThan(3);
    await at('docked');
    await expect(move('load')).rejects.toThrow(/containers/);
    await at('warehoused');
    await stockItem('cargo_l2');
    await fit(carrier, 'cargo_l2');
    await at('docked');
    await move('load');
    expect((await vehicleDeck(pool, owner, { shipId: carrier }, nowMs)).carriers[0])
      .toMatchObject({ used: cost, containers: 9 });
    await at('warehoused');
    await expect(uninstallGear(pool, owner, carrier, 'cargo_l2', clock())).rejects.toMatchObject({ code: 'not_available' });
    expect(await ship(parcel)).toMatchObject({ status: 'cargo', freight_ship_id: carrier });
  });
});
