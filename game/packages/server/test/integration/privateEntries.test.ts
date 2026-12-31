/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FREE_GROUND_BUFFER, GEAR, WAREHOUSE_L1_CAPACITY, toTonnes } from '@atg/shared';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { lockFleets } from '../../src/services/hullLocks.js';
import { config } from '../../src/config.js';
import { gameHoursMs } from '../../src/services/combatRules.js';
import { exchangeTransaction, putGear } from '../../src/services/exchangeBase.js';
import { refreshAllyUnits } from '../../src/services/combatGround.js';
import { garrisonWorld } from '../../src/services/combatIntel.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { assignDisplay } from '../../src/services/exchangeInventory.js';
import { fabricateGear, listPlanetGear, unloadItemCargo, uninstallGear } from '../../src/services/gear.js';
import { demolishBuilding, maybeGrantFreeColonizer, planetDetail, setBuildingSettings } from '../../src/services/planets.js';
import { destroyBuilding } from '../../src/services/combatDamage.js';
import { accessDossier } from '../../src/services/diplomacyAccess.js';
import { convertExpedition } from '../../src/services/settlement.js';
import { warehouseShip } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, studied } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function port() {
  const s = new CombatSite(pool), owner = await s.player(), observer = await s.player();
  const bodyId = await s.planet(owner);
  // Storing a hull needs an active spaceport on its world.
  await s.building(bodyId, 'spaceport');
  const display = await s.building(bodyId, 'warehouse', 2);
  const visibility = (room: string, value: 'public' | 'private', at: number = s.now) =>
    setBuildingSettings(pool, owner, bodyId, room, { visibility: value }, at);
  await visibility(display, 'public');
  await s.ship(observer, 'Onlooker', { category: 'cargo', dock: bodyId });
  const browse = async () => {
    const { selected } = await exchangeBoard(pool, observer, bodyId, s.now);
    expect(selected).toMatchObject({ canBrowse: true, canTrade: true });
    return selected!;
  };
  const cell = async (id: string) => s.row('SELECT status,warehouse_id FROM ground_units WHERE id=$1', [id]);
  const hull = (id: string) => s.row('SELECT status,warehouse_id,guest_parked FROM ships WHERE id=$1', [id]);
  const reserve = async (room: string | null, count: number) => {
    for (let i = 0; i < count; i++) {
      const unit = await s.unit(owner, bodyId, 'turret_light');
      if (room) await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE id=$1', [unit, room]);
    }
  };
  return { s, owner, observer, bodyId, display, visibility, browse, cell, hull, reserve };
}

describe('Private arrivals and the view from the dock', () => {
  it('holds a paid line when only displays have room, retries once and leaves publication to its owner', async () => {
    const { s, owner, observer, bodyId, display, visibility, browse, reserve } = await port();
    await s.npc(owner, bodyId);
    const districtId = await s.building(bodyId, 'military_district', 2);
    const store = await s.building(bodyId, 'warehouse');
    await reserve(null, FREE_GROUND_BUFFER.s);
    await reserve(store, WAREHOUSE_L1_CAPACITY.s);
    await s.stock(bodyId, 'steel_l', 100);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'unit_turret_light')", [bodyId]);
    await s.order(owner, { action: 'unit_build', bodyId, districtId, key: 'turret_light', level: 2 });
    const read = () => garrisonWorld(pool, owner, bodyId, s.now);
    const initial = await read();
    const queue = initial.lines[0]!.jobs[0]!.id;
    const price = toTonnes((await s.row("SELECT price FROM works WHERE payload->>'queue'=$1", [queue]))!.price).steel_l!;
    expect(price).toBeGreaterThan(0);
    const event = await s.edge('combat_ground', { queue });
    const blocked = await read();
    expect(blocked.lines[0]!.jobs[0]).toMatchObject({ id: queue, blocked: true });
    expect(blocked.privateFree?.s).toBe(0);
    const planet = await planetDetail(pool, owner, bodyId, s.now);
    expect(planet.vehicles.privateFree).toEqual(blocked.privateFree);
    await expect(planetDetail(pool, observer, bodyId, s.now)).rejects.toMatchObject({ code: 'forbidden' });
    expect(blocked.stored.s).toBeLessThan(blocked.capacity.s);
    expect((await browse()).assets).toEqual([]);
    expect(await garrisonWorld(pool, observer, bodyId, s.now)).not.toHaveProperty('privateFree');
    const extra = await s.building(bodyId, 'warehouse');
    await visibility(extra, 'public');
    await visibility(extra, 'private');
    await s.edge('combat_ground', { queue });
    await s.apply(event);
    const finished = await read();
    expect(finished.lines[0]!.jobs).toHaveLength(0);
    expect(finished.supplies.steel_l).toBeCloseTo(initial.supplies.steel_l! - price, 5);
    const units = finished.units.filter(u => u.level === 2);
    expect(units).toHaveLength(1);
    const assetId = units[0]!.id;
    expect((await s.row('SELECT warehouse_id FROM ground_units WHERE id=$1', [assetId]))?.warehouse_id).toBe(extra);
    const board = await browse();
    expect(board.assets).toEqual([]);
    expect(board.warehouses.map(w => w.id)).toEqual([display]);
    const input = { bodyId, kind: 'unit' as const, assetId, warehouseId: display };
    await expect(assignDisplay(pool, observer, input)).rejects.toMatchObject({ code: 'forbidden' });
    await assignDisplay(pool, owner, input);
    expect((await browse()).assets.map(a => a.id)).toEqual([assetId]);
  });

  it('rechecks the destination during withdrawal and keeps a returned vehicle off display', async () => {
    const { s, owner, bodyId, cell, visibility, browse, reserve } = await port();
    const store = await s.building(bodyId, 'warehouse');
    const unitId = await s.unit(owner, bodyId, 'turret_light', 1, true);
    await s.order(owner, { action: 'unit_change', bodyId, unitId, direction: 'withdraw' });
    expect(await cell(unitId)).toMatchObject({ status: 'returning', warehouse_id: store });
    await visibility(store, 'public');
    await s.edge('combat_ground', { unitId, phase: 'deploy' });
    expect(await cell(unitId)).toMatchObject({ status: 'stored', warehouse_id: null });
    await reserve(null, FREE_GROUND_BUFFER.s - 1);
    const next = await s.unit(owner, bodyId, 'turret_light', 1, true);
    await expect(s.order(owner, { action: 'unit_change', bodyId, unitId: next, direction: 'withdraw' }))
      .rejects.toThrow(/make a .*private/i);
    expect((await browse()).assets).toEqual([]);
  });

  it('locks the destination while a revoked guest deployment returns to storage', async () => {
    const { s, bodyId, browse, cell } = await port();
    const guest = await s.player('Engineer');
    const room = await s.building(bodyId, 'warehouse');
    const unitId = await s.unit(guest, bodyId, 'turret_light');
    await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE id=$1', [unitId, room]);
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES($1,true)', [bodyId]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [bodyId, guest]);
    await s.order(guest, { action: 'unit_change', bodyId, unitId, direction: 'install' });
    await pool.query('UPDATE planet_permits SET ally=false WHERE body_id=$1 AND guest_id=$2', [bodyId, guest]);
    await exchangeTransaction(pool, async c => {
      await refreshAllyUnits(c, [guest], s.now);
      // Require a real write lock, not the key share taken by a foreign key.
      await expect(pool.query('SELECT id FROM bodies WHERE id=$1 FOR NO KEY UPDATE NOWAIT', [bodyId]))
        .rejects.toMatchObject({ code: '55P03' });
    });
    expect(await cell(unitId)).toMatchObject({ status: 'stored', warehouse_id: room });
    expect((await browse()).assets).toEqual([]);
  });

  it('keeps a withdrawal available for pickup if its only private place becomes public', async () => {
    const { s, owner, bodyId, cell, visibility, browse, reserve } = await port();
    const store = await s.building(bodyId, 'warehouse');
    await reserve(null, FREE_GROUND_BUFFER.s);
    const unitId = await s.unit(owner, bodyId, 'turret_light', 1, true);
    await s.order(owner, { action: 'unit_change', bodyId, unitId, direction: 'withdraw' });
    await visibility(store, 'public');
    await s.edge('combat_ground', { unitId, phase: 'deploy' });
    expect(await cell(unitId)).toMatchObject({ status: 'escrow', warehouse_id: null });
    expect((await browse()).assets).toEqual([]);
    const shipId = await s.ship(owner, 'Relief', { category: 'cargo', size: 'm', dock: bodyId });
    await s.order(owner, { action: 'unit_transfer', direction: 'load', bodyId, unitId, shipId });
    expect(await cell(unitId)).toMatchObject({ status: 'cargo', warehouse_id: null });
  });

  it('refuses a large hull at a public-only store even when the owner names the display', async () => {
    const { s, owner, display, bodyId, hull, browse, visibility } = await port();
    const id = await s.ship(owner, 'Kestrel', { dock: bodyId, category: 'cargo', size: 'l', crew: 1 });
    await expect(warehouseShip(pool, owner, id)).rejects.toThrow(/make a .*private/i);
    await expect(warehouseShip(pool, owner, id, { warehouseId: display })).rejects.toThrow(/private/i);
    expect(await hull(id)).toMatchObject({ status: 'docked', warehouse_id: null });
    expect((await browse()).assets).toEqual([]);
    await visibility(display, 'private');
    await warehouseShip(pool, owner, id);
    expect(await hull(id)).toMatchObject({ status: 'warehoused', warehouse_id: display });
  });

  it('parks hulls in private rooms before the shared buffer and preserves the crew on refusal', async () => {
    const { s, owner, display, bodyId, hull, reserve, browse } = await port();
    const ship = () => s.ship(owner, 'Clipper', { dock: bodyId, category: 'cargo', size: 's', crew: 1 });
    const store = await s.building(bodyId, 'warehouse');
    const first = await ship();
    await warehouseShip(pool, owner, first);
    expect(await hull(first)).toMatchObject({ status: 'warehoused', warehouse_id: store });
    await reserve(store, WAREHOUSE_L1_CAPACITY.s - 1);
    await reserve(null, FREE_GROUND_BUFFER.s - 1);
    const second = await ship();
    await warehouseShip(pool, owner, second);
    expect(await hull(second)).toMatchObject({ status: 'warehoused', warehouse_id: null });
    const third = await ship();
    await expect(warehouseShip(pool, owner, third)).rejects.toThrow(/make a .*private/i);
    await expect(warehouseShip(pool, owner, third, { warehouseId: display })).rejects.toMatchObject({ code: 'not_available' });
    expect(await hull(third)).toMatchObject({ status: 'docked', warehouse_id: null });
    expect(await s.count("SELECT 1 FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", [third])).toBe(1);
    expect((await browse()).assets).toEqual([]);
  });

  it('never parks guests on a display or in the owner buffer and never advertises guest stock', async () => {
    const { s, owner, bodyId, display, browse, hull, visibility } = await port();
    const guest = await s.player('Guest');
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [bodyId, guest]);
    await pool.query('INSERT INTO planet_facilities(body_id,parking) VALUES($1,true)', [bodyId]);
    const store = await s.building(bodyId, 'warehouse');
    const optIn = (id: string) => pool.query(`UPDATE buildings SET config=config || '{"guestParking":true}' WHERE id=$1`, [id]);
    await optIn(display);
    const guestShip = await s.ship(guest, 'Visitor', { category: 'cargo', size: 's', dock: bodyId });
    await expect(warehouseShip(pool, guest, guestShip)).rejects.toMatchObject({ code: 'not_available' });
    const shipId = await s.ship(guest, 'Freighter', { category: 'cargo', size: 'm', dock: bodyId });
    const unitId = await s.unit(guest, bodyId, 'turret_light');
    await s.order(guest, { action: 'unit_transfer', direction: 'load', bodyId, unitId, shipId });
    const unload = { action: 'unit_transfer', direction: 'unload', bodyId, unitId, shipId } as const;
    await expect(s.order(guest, unload)).rejects.toMatchObject({ code: 'not_available' });
    expect(await s.row('SELECT status,ship_id FROM ground_units WHERE id=$1', [unitId]))
      .toMatchObject({ status: 'cargo', ship_id: shipId });
    await optIn(store);
    await pool.query('UPDATE planet_facilities SET parking=false WHERE body_id=$1', [bodyId]);
    await expect(s.order(guest, unload)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(warehouseShip(pool, guest, guestShip)).rejects.toMatchObject({ code: 'forbidden' });
    await pool.query('UPDATE planet_facilities SET parking=true WHERE body_id=$1', [bodyId]);
    await s.order(guest, unload);
    expect(await s.row('SELECT status,warehouse_id FROM ground_units WHERE id=$1', [unitId]))
      .toMatchObject({ status: 'stored', warehouse_id: store });
    await warehouseShip(pool, guest, guestShip);
    expect(await hull(guestShip)).toMatchObject({ warehouse_id: store, guest_parked: true });
    const room = async () => (await accessDossier(pool, owner, bodyId)).warehouses.find(w => w.id === store);
    expect(await room()).toMatchObject({ accepts: true, public: false });
    await visibility(store, 'public');
    expect(await room()).toMatchObject({ accepts: true, public: true });
    expect((await browse()).assets).toEqual([]);
    for (const [kind, assetId] of [['ship', guestShip], ['unit', unitId]] as const) {
      await expect(assignDisplay(pool, owner, { bodyId, assetId, kind, warehouseId: display })).rejects.toThrow();
    }
  });
});

const key = 'hull_patch_kit';
async function atelier() {
  const fixture = await port();
  const { s, owner, bodyId } = fixture;
  const recipe = GEAR[key]!;
  const factory = await s.building(bodyId, recipe.fabricator, recipe.fabricatorMinLevel ?? 1);
  await studied(pool, bodyId, key);
  for (const [resource, count] of Object.entries(recipe.fabricationCost)) await s.stock(bodyId, resource, count * 5);
  const print = () => fabricateGear(pool, owner, bodyId, key, { nowMs: s.now, timeScale: config.TIME_SCALE });
  const gear = () => listPlanetGear(pool, owner, bodyId);
  const fill = (n: number) => pool.query(
    "INSERT INTO planet_items(body_id,item_key) SELECT $1,'claim_rig' FROM generate_series(1,$2)", [bodyId, n],
  );
  return { ...fixture, factory, print, gear, fill };
}

describe('Private item capacity', () => {
  it('blocks new jobs and cargo before payment with only public space, then delivers the same object privately', async () => {
    const { s, bodyId, owner, print, gear, fill, browse } = await atelier();
    await fill(FREE_GROUND_BUFFER.items);
    const ship = await s.ship(owner, 'Lighter', { category: 'cargo', dock: bodyId });
    const id = randomUUID();
    await pool.query('UPDATE ships SET item_cargo=$2,item_cargo_ids=$3 WHERE id=$1', [ship, JSON.stringify([key]), JSON.stringify([id])]);
    await expect(print()).rejects.toThrow(/make a .*private/i);
    await expect(unloadItemCargo(pool, owner, ship, key)).rejects.toThrow(/make a .*private/i);
    expect(await s.row('SELECT item_cargo,item_cargo_ids FROM ships WHERE id=$1', [ship]))
      .toEqual({ item_cargo: [key], item_cargo_ids: [id] });
    expect(await gear()).toMatchObject({ privateFree: 0, fabricating: [] });
    const store = await s.building(bodyId, 'warehouse');
    await unloadItemCargo(pool, owner, ship, key);
    expect(await s.row('SELECT warehouse_id FROM planet_items WHERE id=$1', [id])).toEqual({ warehouse_id: store });
    expect((await gear()).privateFree).toBe(WAREHOUSE_L1_CAPACITY.items - 1);
    expect((await browse()).assets).toEqual([]);
  });

  it('retains two paid jobs across a visibility change and delivers each exactly once when space returns', async () => {
    const { s, bodyId, print, gear, fill, visibility, browse } = await atelier();
    await fill(FREE_GROUND_BUFFER.items);
    const store = await s.building(bodyId, 'warehouse');
    await print();
    await print();
    await visibility(store, 'public');
    const filter = { bodyId, itemKey: key };
    await s.edge('item_fabricated', filter);
    await s.edge('item_fabricated', filter);
    const waiting = await gear();
    expect(waiting.fabricating).toHaveLength(2);
    expect(waiting.fabricating.every(t => t.waitingForStorage)).toBe(true);
    expect(waiting.items.some(t => t.itemKey === key)).toBe(false);
    expect((await browse()).assets).toEqual([]);
    await visibility(store, 'private');
    await pool.query(
      `INSERT INTO planet_items(body_id,item_key,warehouse_id)
       SELECT $1,'claim_rig',$2 FROM generate_series(1,$3)`, [bodyId, store, WAREHOUSE_L1_CAPACITY.items - 1],
    );
    await s.edge('item_fabricated', filter);
    await s.edge('item_fabricated', filter);
    const oneFree = await gear();
    expect(oneFree.fabricating).toHaveLength(1);
    expect(oneFree.privateFree).toBe(0);
    expect(oneFree.items.filter(t => t.itemKey === key)).toHaveLength(1);
    await pool.query(
      `DELETE FROM planet_items WHERE id=(
        SELECT id FROM planet_items WHERE warehouse_id=$1 AND item_key='claim_rig' LIMIT 1
      )`, [store],
    );
    await s.edge('item_fabricated', filter);
    expect((await gear()).fabricating).toEqual([]);
    expect(await s.count('SELECT id FROM planet_items WHERE body_id=$1 AND warehouse_id=$2 AND item_key=$3',
      [bodyId, store, key])).toBe(2);
    expect((await browse()).assets).toEqual([]);
  });

  it.each(['demolition', 'bombardment'] as const)('keeps a finished paid item waiting for space after the %s of its factory', async loss => {
    const { s, owner, factory, bodyId, print, gear, fill, visibility } = await atelier();
    await fill(FREE_GROUND_BUFFER.items);
    const store = await s.building(bodyId, 'warehouse');
    await print();
    await visibility(store, 'public');
    const filter = { bodyId, itemKey: key };
    await s.edge('item_fabricated', filter);
    expect((await gear()).fabricating).toMatchObject([{ hostId: factory, waitingForStorage: true }]);
    if (loss === 'demolition') await demolishBuilding(pool, owner, bodyId, factory, { nowMs: s.now, timeScale: config.TIME_SCALE });
    else await exchangeTransaction(pool, async c => { await lockFleets(c, [], [bodyId]); await destroyBuilding(c, factory, { x: s.x, y: s.y }, s.now); });
    expect((await gear()).fabricating).toMatchObject([{ hostId: null, waitingForStorage: true }]);
    await visibility(store, 'private');
    await s.edge('item_fabricated', filter);
    expect(await gear()).toMatchObject({ fabricating: [], items: expect.arrayContaining([{ itemKey: key, count: 1 }]) });
  });

  it('delivers after a siege an item finished during it, even if the factory falls in between', async () => {
    const { s, owner, observer, factory, bodyId, print, gear } = await atelier();
    await print();
    const filter = { bodyId, itemKey: key };
    const { dueAt } = await s.edge('item_fabricated', filter, false);
    const siege = await s.row(
      `INSERT INTO combat_engagements(body_id,initiator_id,defender_id,mode,started_at,next_at)
       VALUES($1,$2,$3,'raid',$4,$5) RETURNING id`, [bodyId, observer, owner, new Date(s.now), dueAt]);
    await s.edge('item_fabricated', filter);
    expect((await gear()).items).toEqual([]);
    await exchangeTransaction(pool, async c => { await lockFleets(c, [], [bodyId]); await destroyBuilding(c, factory, { x: s.x, y: s.y }, s.now); });
    await pool.query('DELETE FROM combat_engagements WHERE id=$1', [siege!.id]);
    await s.edge('item_fabricated', filter);
    expect(await gear()).toMatchObject({ fabricating: [], items: [{ itemKey: key, count: 1 }] });
  });

  it('still cancels unfinished work with its factory', async () => {
    const { s, factory, bodyId, print, gear } = await atelier();
    await print();
    await exchangeTransaction(pool, async c => { await lockFleets(c, [], [bodyId]); await destroyBuilding(c, factory, { x: s.x, y: s.y }, s.now); });
    expect((await gear()).fabricating).toEqual([]);
  });

  it('gives the first free place to the item that finished first, even if a later one is due before its retry', async () => {
    const { s, bodyId, print, gear, fill, visibility } = await atelier();
    await fill(FREE_GROUND_BUFFER.items);
    const store = await s.building(bodyId, 'warehouse');
    await print();
    await print();
    const { rows: [first, second] } = await pool.query(
      `SELECT id,due_at,payload->>'workId' AS work FROM events WHERE kind='item_fabricated' AND processed_at IS NULL AND payload->>'bodyId'=$1 ORDER BY id`, [bodyId]);
    // The second copy completes halfway to the first retry, by its own clock.
    await pool.query('UPDATE works SET total_ms=total_ms+$2,due_at=$3 WHERE id=$1',
      [second.work, gameHoursMs(0.5), new Date(+first.due_at + gameHoursMs(0.5))]);
    await pool.query('UPDATE events SET due_at=$2 WHERE id=$1',
      [second.id, new Date(+first.due_at + gameHoursMs(0.5))]);
    await visibility(store, 'public');
    const filter = { bodyId, itemKey: key };
    await s.edge('item_fabricated', filter);
    await visibility(store, 'private', +first.due_at);
    await pool.query(
      `INSERT INTO planet_items(body_id,item_key,warehouse_id)
       SELECT $1,'claim_rig',$2 FROM generate_series(1,$3)`, [bodyId, store, WAREHOUSE_L1_CAPACITY.items - 1]);
    expect((await s.edge('item_fabricated', filter)).payload.workId).toBe(second.work);
    expect((await gear()).fabricating).toHaveLength(2);
    const retried = await s.edge('item_fabricated', filter);
    expect(retried.payload.finishedAtMs).toBe(+first.due_at);
    const left = await gear();
    expect(left.fabricating).toHaveLength(1);
    expect(left.items).toContainEqual({ itemKey: key, count: 1 });
    expect((await s.edge('item_fabricated', filter, false)).payload.finishedAtMs)
      .toBe(+first.due_at + gameHoursMs(0.5));
  });

  it('charges one private slot from a stalled machining order through paid delivery', async () => {
    const { s, bodyId, print, gear, fill, visibility, browse } = await atelier();
    const room = await s.building(bodyId, 'warehouse');
    await s.building(bodyId, 'smelter', 3);
    await fill(FREE_GROUND_BUFFER.items);
    const supplies = Object.entries(GEAR[key]!.fabricationCost);
    for (const [resource] of supplies) await s.stock(bodyId, resource, 0);
    await print();
    const job = await s.row("SELECT state,done_ms FROM works WHERE body_id=$1 AND kind='item' AND closed_at IS NULL", [bodyId]);
    expect((await gear()).privateFree).toBe(WAREHOUSE_L1_CAPACITY.items - 1);
    expect(job!.state).toBe('waiting');
    expect(Number(job!.done_ms)).toBe(0);
    for (const [resource, count] of supplies) await s.stock(bodyId, resource, count * 2);
    await exchangeTransaction(pool, c => recomputePlanetRates(c, bodyId, s.now));
    const completed = await gear();
    expect(completed.fabricating).toHaveLength(1);
    expect(completed.privateFree).toBe(WAREHOUSE_L1_CAPACITY.items - 1);
    await visibility(room, 'public');
    await s.edge('item_fabricated', { bodyId, itemKey: key });
    expect((await gear()).fabricating[0]?.waitingForStorage).toBe(true);
    expect((await browse()).assets).toEqual([]);
    await visibility(room, 'private');
    await s.edge('item_fabricated', { bodyId, itemKey: key });
    const final = await gear();
    expect(final.privateFree).toBe(WAREHOUSE_L1_CAPACITY.items - 1);
    expect(final.fabricating).toEqual([]);
    expect(final.items).toContainEqual({ itemKey: key, count: 1 });
    for (const [resource, count] of supplies) {
      const row = await s.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [bodyId, resource]);
      expect(Number(row!.amount_t)).toBeCloseTo(count, 5);
    }
    expect((await browse()).assets).toEqual([]);
  });

  it('keeps the last private place reserved for a pending delivery even during a manual move', async () => {
    const { s, bodyId, display, owner, print, gear, fill } = await atelier();
    await fill(FREE_GROUND_BUFFER.items - 1);
    await print();
    const item = await s.row("INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,'claim_rig',$2) RETURNING id",
      [bodyId, display]);
    await expect(assignDisplay(pool, owner, { bodyId, assetId: item!.id, kind: 'item', warehouseId: null }))
      .rejects.toThrow(/reserved/i);
    await s.edge('item_fabricated', { bodyId, itemKey: key });
    expect((await gear()).privateFree).toBe(0);
    expect(await s.count('SELECT 1 FROM planet_items WHERE body_id=$1 AND warehouse_id IS NULL', [bodyId]))
      .toBe(FREE_GROUND_BUFFER.items);
  });
});

it('keeps returned hardware, barter deliveries and the first colony kit in the private room', async () => {
  const { s, owner, bodyId, browse } = await atelier();
  const store = await s.building(bodyId, 'warehouse');
  const id = randomUUID(), barter = randomUUID();
  const hull = await s.ship(owner, 'Sparrow', { category: 'cargo', dock: bodyId });
  await warehouseShip(pool, owner, hull);
  await pool.query('UPDATE ships SET accessories=$2,accessory_ids=$3 WHERE id=$1',
    [hull, JSON.stringify([key]), { [key]: id }]);
  await uninstallGear(pool, owner, hull, key, { nowMs: s.now, timeScale: config.TIME_SCALE });
  await s.edge('item_uninstalled', { shipId: hull });
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'colony_program')", [bodyId]);
  await exchangeTransaction(pool, async c => {
    await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [bodyId]);
    await putGear(c, bodyId, key, barter);
    expect(await maybeGrantFreeColonizer(c, bodyId)).toBe(true);
  });
  const result = await pool.query('SELECT id,item_key,warehouse_id FROM planet_items WHERE body_id=$1', [bodyId]);
  expect(result.rows).toHaveLength(3);
  expect(result.rows.map(row => row.id)).toEqual(expect.arrayContaining([id, barter]));
  expect(result.rows.every(row => row.warehouse_id === store)).toBe(true);
  expect((await browse()).assets).toEqual([]);
});

it('does not silently consume a public place for a returned accessory or a barter receipt', async () => {
  const { s, owner, bodyId, fill, browse } = await atelier();
  await fill(FREE_GROUND_BUFFER.items);
  const hull = await s.ship(owner, 'Swallow', { category: 'cargo', dock: bodyId });
  await warehouseShip(pool, owner, hull);
  const id = randomUUID();
  await pool.query('UPDATE ships SET accessories=$2,accessory_ids=$3 WHERE id=$1',
    [hull, JSON.stringify([key]), { [key]: id }]);
  await expect(exchangeTransaction(pool, c => putGear(c, bodyId, key))).rejects.toMatchObject({ code: 'not_available' });
  await uninstallGear(pool, owner, hull, key, { nowMs: s.now, timeScale: config.TIME_SCALE });
  const event = await s.edge('item_uninstalled', { shipId: hull });
  expect(event.payload.reserved).toBe(false);
  expect(await s.row('SELECT id FROM planet_items WHERE id=$1', [id])).toBeUndefined();
  expect(await s.row('SELECT accessories FROM ships WHERE id=$1', [hull])).toMatchObject({ accessories: [] });
  expect((await browse()).assets).toEqual([]);
});

it('puts inherited expedition freight in private places instead of loose or displayed stock', async () => {
  const { s, owner, bodyId, browse, cell } = await port();
  const store = await s.building(bodyId, 'warehouse');
  const ship = await s.ship(owner, 'Seeker', { category: 'civil', size: 'm', hover: bodyId });
  const unitId = await s.unit(owner, bodyId, 'turret_light');
  await pool.query("UPDATE ground_units SET status='cargo',body_id=NULL,ship_id=$2 WHERE id=$1", [unitId, ship]);
  const id = randomUUID();
  await pool.query('UPDATE ships SET item_cargo=$2,item_cargo_ids=$3 WHERE id=$1',
    [ship, JSON.stringify(['colonizer', key]), JSON.stringify([randomUUID(), id])]);
  await exchangeTransaction(pool, async c => {
    await lockFleets(c, [ship], [bodyId]);
    const { rows: [world] } = await c.query('SELECT * FROM bodies WHERE id=$1 FOR UPDATE', [bodyId]);
    const { rows: [hull] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [ship]);
    await convertExpedition(c, world, hull, [], s.now);
  });
  expect(await s.row('SELECT warehouse_id FROM planet_items WHERE id=$1', [id])).toEqual({ warehouse_id: store });
  expect(await cell(unitId)).toMatchObject({ status: 'stored', warehouse_id: store });
  expect((await browse()).assets).toEqual([]);
});
