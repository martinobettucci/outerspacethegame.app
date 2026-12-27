/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  COLONIZER_ITEM_KEY, COMBAT, flightDrive, HULLS, JUNK_CARCASS_T, unitBuildCost, WAREHOUSE_L1_CAPACITY, type FreightOrder, type HullSize,
} from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { config } from '../../src/config.js';
import { buildServer } from '../../src/api/server.js';
import { createSale } from '../../src/services/exchange.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { destroyShip, physicalMass } from '../../src/services/combatDamage.js';
import { combatBoard, garrisonWorld } from '../../src/services/combatIntel.js';
import { moveVehicleFreight, vehicleDeck } from '../../src/services/vehicleFreight.js';
import { landShip, moveShip, retrieveShip, warehouseShip } from '../../src/services/ships.js';
import { convertExpedition } from '../../src/services/settlement.js';
import { startClaim } from '../../src/services/junk.js';
import { loadItemCargo } from '../../src/services/gear.js';
import { createTestPool, staffTestHull } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function site(size: HullSize = 'm') {
  const s = new CombatSite(pool), owner = await s.player(), world = await s.planet(owner);
  const carrier = await s.ship(owner, 'Barque', { dock: world, category: 'cargo', size });
  const pack = (size: HullSize = 's') => s.ship(owner, 'Lark', {
    dock: world, category: 'civil', size, status: 'warehoused', hp: 27,
  });
  const transfer = (
    vehicleId: string, direction: FreightOrder['direction'] = 'load',
    kind: FreightOrder['kind'] = 'ship', bodyId = world, shipId = carrier, player = owner,
  ) => combatTransaction(pool, c => moveVehicleFreight(c, player, shipId, { vehicleId, kind, bodyId, direction }, s.now));
  const read = (id: string) => s.row('SELECT * FROM ships WHERE id=$1', [id]);
  const deck = () => vehicleDeck(pool, owner, { shipId: carrier });
  return { s, owner, world, carrier, pack, transfer, read, deck };
}

describe('vehicle freight · one physical manifest', () => {
  it('flies a weighted mixed hold to a second world and restores serials, damage, fittings and supplies', async () => {
    const { s, owner, world, carrier, pack, transfer, read, deck } = await site();
    const destination = await s.planet(owner, { dx: 4 });
    await staffTestHull(pool, carrier);
    await pool.query(`UPDATE ships SET survival='{"food_2":2,"water":2,"oxygen":2}' WHERE id=$1`, [carrier]);
    const hull = await pack('l'), unit = await s.unit(owner, world, 'tank_ground', 2);
    await pool.query(`UPDATE ships SET accessories='["ballast_shielding"]',upgrades='{"armor":2}' WHERE id=$1`, [hull]);
    const before = (await read(hull))!;
    await transfer(hull);
    await s.order(owner, { action: 'unit_transfer', direction: 'load', unitId: unit, bodyId: world, shipId: carrier });
    expect(await read(hull)).toMatchObject({
      status: 'cargo', owner_id: null, freight_ship_id: carrier, docked_body_id: null, warehouse_id: null,
    });
    expect((await deck()).carriers[0]).toMatchObject({ used: 6, containers: 6 });
    expect((await deck()).carriers[0]).not.toHaveProperty('issuedName');
    await pool.query("UPDATE ships SET issued_name='hauler' WHERE id=$1", [carrier]);
    expect((await deck()).carriers[0]).toMatchObject({ name: 'Barque', issuedName: 'hauler' });
    await expect(retrieveShip(pool, owner, hull)).rejects.toThrow();
    await expect(transfer(hull)).rejects.toThrow();
    const flight = await moveShip(pool, owner, carrier, { bodyId: destination }, {
      nowMs: s.now, timeScale: config.TIME_SCALE,
    });
    const drive = flightDrive({
      hullCategory: 'cargo', hullSize: 'm', engineType: (await read(carrier))!.engine_type, used: 6, containers: 6, accessories: [], upgrades: {}, conversions: {},
    }, s.now, false)!;
    expect(flight.fuelBurned).toBeCloseTo(drive.burnPerPc * 4);
    expect(await deck()).toMatchObject({ port: null, carriers: [{ blocked: 'dock', used: 6 }] });
    expect((await deck()).vehicles.map(v => v.id).sort()).toEqual([unit, hull].sort());
    await expect(transfer(hull, 'unload')).rejects.toThrow();
    await s.edge('ship_arrival', { shipId: carrier });
    await expect(transfer(hull, 'unload', 'ship', destination)).rejects.toThrow();
    await landShip(pool, owner, carrier, { nowMs: +flight.arrivesAt + 1, timeScale: config.TIME_SCALE });
    await expect(transfer(hull, 'unload', 'ship', destination)).rejects.toThrow(/storage/);
    expect((await read(carrier))?.vehicle_containers).toBe(6);
    const store = await s.building(destination, 'warehouse');
    await transfer(hull, 'unload', 'ship', destination);
    await transfer(unit, 'unload', 'unit', destination);
    expect(await read(hull)).toMatchObject({
      status: 'warehoused', owner_id: owner, docked_body_id: destination, warehouse_id: store,
      freight_ship_id: null, x: s.x + 4, y: s.y, hull_hp: 27, accessories: before.accessories,
      upgrades: before.upgrades, fuel: before.fuel, survival: before.survival,
    });
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1', [unit])).toMatchObject({
      owner_id: owner, status: 'stored', body_id: destination, level: 2, warehouse_id: store, ship_id: null,
    });
    expect((await read(carrier))?.vehicle_containers).toBe(0);
    expect((await vehicleDeck(pool, owner, { bodyId: world })).vehicles).toHaveLength(0);
  });

  it('shares the fitted hold with partial resources and loose articles and prohibits nesting', async () => {
    const { s, owner, world, carrier, pack, transfer, read, deck } = await site('s');
    const medium = await pack('m'), other = await pack();
    await pool.query(`UPDATE ships SET cargo='{"ore":0.1}',item_cargo='["armor_l2"]' WHERE id=$1`, [carrier]);
    await expect(transfer(medium)).rejects.toThrow(/containers/);
    await pool.query(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [carrier]);
    await transfer(medium);
    expect((await deck()).carriers[0]).toMatchObject({ used: 4, containers: 4 });
    await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES ($1,'armor_l2')", [world]);
    await expect(loadItemCargo(pool, owner, carrier, 'armor_l2')).rejects.toThrow();
    await expect(transfer(other)).rejects.toThrow(/containers/);
    await pool.query("UPDATE ships SET status='warehoused' WHERE id=$1", [carrier]);
    const tender = await s.ship(owner, 'Tender', { dock: world, category: 'cargo', size: 'l' });
    await expect(transfer(carrier, 'load', 'ship', world, tender)).rejects.toThrow(/Empty/);
    await expect(pool.query('UPDATE ships SET vehicle_containers=1 WHERE id=$1', [medium]))
      .rejects.toMatchObject({ constraint: 'inert_freight' });
    expect(await read(medium)).toMatchObject({ freight_ship_id: carrier });
  });

  it('shares space with sealed Bourse parcels without counting them as vehicles or breaking a reservation', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site('s');
    const destination = await s.planet(owner, { dx: 4 }), client = await s.player();
    const small = await pack(), medium = await pack('m'), reserved = await pack();
    await pool.query('INSERT INTO bourse_places(body_id) VALUES($1)', [world]);
    const trip = await s.row(`INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,
        amount_mt,owed_mt,created_at)
      VALUES(gen_random_uuid(),$1,$2,'ore',$1,$3,1000,0,now()) RETURNING id`, [world, owner, destination]);
    await pool.query('INSERT INTO bourse_parcels(trip_id,ship_id,containers) VALUES($1,$2,1)', [trip!.id, carrier]);
    await pool.query(`INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,amount_mt,
        owed_mt,created_at,carrier_id,reward_body_id,reward_resource,reward_mt,reserved_ship_id,load_until)
      VALUES(gen_random_uuid(),$1,$2,'ore',$1,$3,1000,0,now(),$4,$1,'ore',1,$5,now()+interval '1 hour')`,
      [world, client, destination, owner, reserved]);
    expect((await deck()).vehicles.filter(v => v.carrierId)).toHaveLength(0);
    await expect(transfer(reserved)).rejects.toThrow(/operation/);
    expect((await s.row('SELECT carrier_id FROM bourse_trips WHERE reserved_ship_id=$1', [reserved]))?.carrier_id)
      .toBe(owner);
    await transfer(small);
    expect((await deck()).carriers[0]).toMatchObject({ used: 2, containers: 3, sealedContainers: 1 });
    await expect(transfer(medium)).rejects.toThrow(/containers/);
    await transfer(small, 'unload');
    expect((await read(carrier))?.vehicle_containers).toBe(1);
    expect((await s.row('SELECT ship_id FROM bourse_parcels WHERE trip_id=$1', [trip!.id]))?.ship_id).toBe(carrier);
  });

  it('preserves both types of freight when a Civil expedition is consumed on a world with no free berths', async () => {
    const { s, owner, world, pack, transfer, read } = await site();
    const home = await s.planet(owner, { dx: 4 });
    const ship = await s.ship(owner, 'Founders', { category: 'civil', size: 'l', dock: world });
    const hull = await pack('m'), unit = await s.unit(owner, world, 'turret_light');
    await pool.query('UPDATE ships SET item_cargo=$2 WHERE id=$1', [ship, JSON.stringify([COLONIZER_ITEM_KEY])]);
    await transfer(hull, 'load', 'ship', world, ship);
    await transfer(unit, 'load', 'unit', world, ship);
    expect((await read(ship))?.vehicle_containers).toBe(3);
    const planet = await s.row('SELECT * FROM bodies WHERE id=$1', [home]);
    const expedition = await read(ship);
    await combatTransaction(pool, async c => {
      await lockFleets(c, [ship], [home]);
      await convertExpedition(c, planet!, expedition!, [], s.now);
      await c.query('DELETE FROM ships WHERE id=$1', [ship]);
    });
    expect(await read(hull)).toMatchObject({
      status: 'warehoused', owner_id: owner, docked_body_id: home, freight_ship_id: null, warehouse_id: null,
    });
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1', [unit])).toMatchObject({
      status: 'stored', owner_id: owner, body_id: home, ship_id: null, warehouse_id: null,
    });
  });

  it('fills a free private berth before the overflow when an expedition lands two hulls', async () => {
    const { s, owner, world, pack, transfer, read } = await site();
    const home = await s.planet(owner, { dx: 4 });
    const room = await s.building(home, 'warehouse');
    const ship = await s.ship(owner, 'Founders', { category: 'civil', size: 'l', dock: world });
    const hulls = [await pack('m'), await pack('m')];
    for (let taken = 1; taken < WAREHOUSE_L1_CAPACITY.m; taken++) {
      const unit = await s.unit(owner, home, 'tank_ground');
      await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE id=$1', [unit, room]);
    }
    await pool.query(`UPDATE ships SET accessories='["cargo_netting"]',item_cargo=$2 WHERE id=$1`,
      [ship, JSON.stringify([COLONIZER_ITEM_KEY])]);
    for (const hull of hulls) await transfer(hull, 'load', 'ship', world, ship);
    const planet = await s.row('SELECT * FROM bodies WHERE id=$1', [home]);
    await combatTransaction(pool, async c => {
      await lockFleets(c, [ship], [home]);
      await convertExpedition(c, planet!, (await read(ship))!, [], s.now);
      await c.query('DELETE FROM ships WHERE id=$1', [ship]);
    });
    const berths = [];
    for (const hull of hulls) berths.push((await read(hull))?.warehouse_id);
    expect(berths.sort()).toEqual([room, null]);
    for (const hull of hulls) expect(await read(hull)).toMatchObject({ status: 'warehoused', owner_id: owner });
  });

  it('serializes competing loads and the last exact-size reservation across carriers', async () => {
    const { s, owner, world, carrier, pack, transfer, read } = await site();
    const second = await s.ship(owner, 'Second', { dock: world, category: 'cargo' });
    const a = await pack(), b = await pack();
    const race = await Promise.allSettled([transfer(a), transfer(a, 'load', 'ship', world, second)]);
    expect(race.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    const first = (await read(a))?.freight_ship_id, last = first === carrier ? second : carrier;
    await transfer(b, 'load', 'ship', world, last);
    const reserve = await s.unit(owner, world, 'turret_light');
    await pool.query("UPDATE ground_units SET status='installing' WHERE id=$1", [reserve]);
    const results = await Promise.allSettled([
      transfer(a, 'unload', 'ship', world, first), transfer(b, 'unload', 'ship', world, last),
    ]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((await read(first))?.vehicle_containers + (await read(last))?.vehicle_containers).toBe(1);
    expect((await garrisonWorld(pool, owner, world, s.now)).stored.s).toBe(2);
  });

  it('never sends an automatic delivery to public display, even when it is the only room', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site();
    const publicRoom = await s.building(world, 'warehouse', 3);
    await pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [publicRoom]);
    const large = await pack('l'), light = await s.unit(owner, world, 'turret_light');
    await transfer(large);
    await transfer(light, 'load', 'unit');
    await transfer(light, 'unload', 'unit');
    expect((await s.row('SELECT warehouse_id FROM ground_units WHERE id=$1', [light]))?.warehouse_id).toBeNull();
    expect((await deck()).port?.delivery.ship.l).toBe('full');
    await expect(transfer(large, 'unload')).rejects.toThrow(/private storage/i);
    expect((await read(carrier))?.vehicle_containers).toBe(4);
    const privateRoom = await s.building(world, 'warehouse');
    await transfer(large, 'unload');
    expect((await read(large))?.warehouse_id).toBe(privateRoom);
  });

  it('separates garrison and parking consents, keeps private rooms private and preserves pickup after revocation', async () => {
    const { s, owner, world, carrier, pack, transfer, read, deck } = await site();
    const host = await s.player('Host'), here = await s.planet(host, { dx: 9 });
    await s.building(here, 'warehouse', 3);
    const guestRoom = await s.building(here, 'warehouse');
    const hull = await pack(), unit = await s.unit(owner, world, 'turret_light');
    await transfer(hull);
    await transfer(unit, 'load', 'unit');
    await pool.query('UPDATE ships SET docked_body_id=$2 WHERE id=$1', [carrier, here]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [here, owner]);
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES($1,true)', [here]);
    // A garrison permit reserves room for ground units. It never admits a stored hull.
    expect((await deck()).port?.delivery).toMatchObject({ ship: { s: 'parking' }, unit: { s: null } });
    await expect(transfer(hull, 'unload', 'ship', here)).rejects.toThrow(/allows parking/);
    await transfer(unit, 'unload', 'unit', here);
    await transfer(unit, 'load', 'unit', here);
    await pool.query('UPDATE planet_facilities SET parking=true,garrison=false WHERE body_id=$1', [here]);
    await expect(transfer(unit, 'unload', 'unit', here)).rejects.toThrow(/guest vehicle/);
    await expect(transfer(hull, 'unload', 'ship', here)).rejects.toThrow(/guest hull/);
    expect((await deck()).port?.delivery).toMatchObject({ ship: { s: 'full' }, unit: { s: 'full' } });
    await pool.query(`UPDATE buildings SET config='{"guestParking":true}' WHERE id=$1`, [guestRoom]);
    await transfer(hull, 'unload', 'ship', here);
    await transfer(unit, 'unload', 'unit', here);
    expect(await read(hull)).toMatchObject({ warehouse_id: guestRoom, owner_id: owner, guest_parked: true });
    expect(await s.row('SELECT warehouse_id FROM ground_units WHERE id=$1', [unit])).toEqual({ warehouse_id: guestRoom });
    await expect(vehicleDeck(pool, owner, { bodyId: here })).rejects.toThrow();
    await expect(vehicleDeck(pool, host, { shipId: carrier })).rejects.toThrow();
    expect((await vehicleDeck(pool, host, { bodyId: here })).vehicles).toEqual([]);
    await pool.query('UPDATE planet_permits SET ally=false,banned=true WHERE body_id=$1', [here]);
    await transfer(hull, 'load', 'ship', here);
    await transfer(unit, 'load', 'unit', here);
    await expect(transfer(unit, 'unload', 'unit', here)).rejects.toThrow(/reserves/);
  });

  it('rejects a stale location, wrong title, crew, pending launch, sale, custody and siege in either direction', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site();
    const rival = await s.player(), here = await s.planet(owner, { dx: 20 });
    const other = await s.ship(rival, 'Off limits', { dock: world, category: 'cargo', status: 'warehoused' });
    const away = await s.ship(owner, 'Far', { dock: here, category: 'cargo', status: 'warehoused' });
    await expect(transfer(other)).rejects.toThrow();
    await expect(transfer(away)).rejects.toThrow();
    const crewed = await pack();
    await s.npc(owner, crewed, 'ship', 'pilot');
    await expect(transfer(crewed)).rejects.toThrow(/crew/);
    const launching = await pack();
    await pool.query(`INSERT INTO events(kind,due_at,payload)
      VALUES('ship_retrieved',now(),jsonb_build_object('shipId',$1::text))`, [launching]);
    await expect(transfer(launching)).rejects.toThrow(/operation/);
    const yard = await s.building(world, 'warehouse'), market = await s.building(world, 'market');
    const listed = await pack();
    await pool.query(`INSERT INTO exchange_listings(body_id,market_id,slot_index,seller_id,warehouse_id,asset_kind,asset_id,
          lot,resource,reserve_t,bond_cells,created_at)
        VALUES ($1,$2,0,$3,$4,'ship',$5,'{}','ore',1,1,now())`, [world, market, owner, yard, listed]);
    await expect(transfer(listed)).rejects.toThrow(/sale/);
    for (const phase of ['packing', 'sealed']) {
      const sealed = await pack();
      await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
          label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
        SELECT universe,$1,gen_random_uuid(),'ship',$2,$3,'Lark',$4,0,1,
          CASE WHEN $4='packing' THEN 0 ELSE 1 END,
          CASE WHEN $4='sealed' THEN 1 END,CASE WHEN $4='sealed' THEN 5184000001 END FROM observation_origin`,
        [owner, sealed, world, phase]);
      expect((await deck()).vehicles.find(v => v.id === sealed)?.blocked).toBe('sealed');
      await expect(transfer(sealed)).rejects.toThrow(/seal/);
    }
    const a = await pack(), b = await pack();
    await transfer(a);
    await pool.query(`INSERT INTO combat_engagements(body_id,initiator_id,defender_id,mode,started_at,next_at)
      VALUES($1,$2,$3,'raid',now(),now())`, [world, rival, owner]);
    await expect(transfer(b)).rejects.toThrow(/siege/);
    await expect(transfer(a, 'unload')).rejects.toThrow(/siege/);
    expect((await read(carrier))?.vehicle_containers).toBe(1);
  });

  it('reveals only the packed model at telescope grade three, never a second contact or a private serial', async () => {
    const { s, carrier, pack, transfer } = await site();
    const observer = await s.player(), world = await s.planet(observer, { starter: true, dx: 2 });
    const tower = await s.building(world, 'telescope', 2);
    const hull = await pack('m');
    await transfer(hull);
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL WHERE id=$1", [carrier]);
    const inspect = async () => (await combatBoard(pool, observer, s.now)).contacts;
    const mid = await inspect();
    expect(mid.find(v => v.id === carrier)?.tier).toBe(2);
    expect(mid.find(v => v.id === carrier)).not.toHaveProperty('manifest');
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [tower]);
    const high = await inspect();
    expect(high.find(v => v.id === carrier)?.manifest?.hulls).toEqual([{ category: 'civil', size: 'm' }]);
    expect(high.find(v => v.id === hull)).toBeUndefined();
    expect(JSON.stringify(high)).not.toContain(hull);
    expect(JSON.stringify(high)).not.toContain('Lark');
  });

  it('honours a stopped world for the owner and deposits while keeping guest pickup open', async () => {
    const { s, owner, world, carrier, pack, transfer, deck } = await site();
    const local = await pack(), guest = await s.player('Guest');
    const transport = await s.ship(guest, 'Transport', { dock: world, category: 'cargo' });
    const reserve = await s.ship(guest, 'Reserve', { dock: world, category: 'civil', status: 'warehoused' });
    await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
        label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
      SELECT universe,$1,gen_random_uuid(),'world',$2,$2,'Port','sealed',0,1,1,1,5184000001
        FROM observation_origin`, [owner, world]);
    expect((await deck()).port).toMatchObject({ pickupPaused: true, delivery: { ship: { s: 'paused' } } });
    await expect(transfer(local, 'load', 'ship', world, carrier)).rejects.toThrow();
    const view = await vehicleDeck(pool, guest, { shipId: transport });
    expect(view.port).toMatchObject({ pickupPaused: false, delivery: { ship: { m: 'paused' } } });
    expect(view.vehicles.map(v => v.id)).toEqual([reserve]);
    await transfer(reserve, 'load', 'ship', world, transport, guest);
    await expect(transfer(reserve, 'unload', 'ship', world, transport, guest)).rejects.toThrow();
    expect((await vehicleDeck(pool, guest, { shipId: transport })).vehicles[0]?.carrierId).toBe(transport);
  });

  it('refuses sealed units through the common command as well as a busy or unavailable carrier', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site();
    const locked = await s.unit(owner, world, 'turret_light');
    await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
        label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
      SELECT universe,$1,gen_random_uuid(),'unit',$2,$3,'Turret','sealed',0,1,1,1,5184000001
        FROM observation_origin`, [owner, locked, world]);
    await expect(transfer(locked, 'load', 'unit')).rejects.toThrow(/seal/);
    await expect(s.order(owner, { action: 'unit_transfer', direction: 'load', unitId: locked, bodyId: world,
      shipId: carrier })).rejects.toThrow(/seal/);
    const spare = await pack();
    await pool.query("UPDATE ships SET installing_item='armor_l2' WHERE id=$1", [carrier]);
    expect((await deck()).carriers[0]?.blocked).toBe('busy');
    await expect(transfer(spare)).rejects.toThrow(/operation/);
    expect((await read(carrier))?.vehicle_containers).toBe(0);
    const personal = await s.ship(owner, 'Flag', { category: 'personal', dock: world });
    await expect(transfer(spare, 'load', 'ship', world, personal)).rejects.toThrow();
    await expect(vehicleDeck(pool, owner, { shipId: personal })).rejects.toThrow();
    expect((await read(spare))?.status).toBe('warehoused');
  });

  it('moves a mixed manifest with a boarded carrier and leaves its former owner no personal retrieval', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site();
    const hull = await pack(), unit = await s.unit(owner, world, 'turret_light');
    await transfer(hull);
    await transfer(unit, 'load', 'unit');
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL WHERE id=$1", [carrier]);
    const next = await s.player(), gunner = await s.ship(next, 'Boarders', { dx: 0.3 });
    await s.order(next, { action: 'board', shipId: gunner, targetId: carrier });
    const action = await s.row("SELECT id FROM combat_operations WHERE actor_id=$1", [gunner]);
    const edge = await s.edge('combat_operation', { id: action!.id });
    await s.apply(edge);
    await expect(deck()).rejects.toThrow();
    await expect(retrieveShip(pool, owner, hull)).rejects.toThrow();
    const current = await vehicleDeck(pool, next, { shipId: carrier });
    expect(current.vehicles.map(v => v.id).sort()).toEqual([unit, hull].sort());
    expect((await read(carrier))?.vehicle_containers).toBe(2);
    expect(await read(hull)).toMatchObject({ status: 'cargo', owner_id: null, freight_ship_id: carrier });
    expect((await s.row('SELECT owner_id FROM ground_units WHERE id=$1', [unit]))?.owner_id).toBe(next);
  });

  it('keeps cargo inert when stranded and follows the current title through a derelict interval', async () => {
    const { s, owner, world, carrier, pack, transfer, deck, read } = await site();
    const hull = await pack(), unit = await s.unit(owner, world, 'turret_light');
    await transfer(hull);
    await transfer(unit, 'load', 'unit');
    await pool.query("UPDATE ships SET status='stranded',docked_body_id=NULL WHERE id=$1", [carrier]);
    expect((await deck()).vehicles).toHaveLength(2);
    await expect(transfer(hull, 'unload')).rejects.toThrow();
    await pool.query("UPDATE ships SET status='derelict',owner_id=NULL WHERE id=$1", [carrier]);
    await expect(deck()).rejects.toThrow();
    await expect(transfer(unit, 'unload', 'unit')).rejects.toThrow();
    const next = await s.player(), home = await s.planet(next, { dx: 8 });
    const tug = await s.ship(next, 'Rescuer', { category: 'cargo' });
    await pool.query(`UPDATE ships SET claim_rig=true,accessories='["claim_rig"]' WHERE id=$1`, [tug]);
    await expect(startClaim(pool, next, tug, hull)).rejects.toThrow();
    await startClaim(pool, next, tug, carrier, { nowMs: s.now, timeScale: config.TIME_SCALE });
    await s.edge('salvage_claimed', { shipId: tug, targetId: carrier });
    expect(await read(carrier)).toMatchObject({ status: 'idle', owner_id: next, vehicle_containers: 2 });
    expect((await vehicleDeck(pool, next, { shipId: carrier })).vehicles.map(v => v.id).sort())
      .toEqual([unit, hull].sort());
    await pool.query("UPDATE ships SET status='docked',docked_body_id=$2 WHERE id=$1", [carrier, home]);
    await expect(transfer(hull, 'unload', 'ship', home)).rejects.toThrow();
    await transfer(hull, 'unload', 'ship', home, carrier, next);
    await transfer(unit, 'unload', 'unit', home, carrier, next);
    expect((await read(hull))?.owner_id).toBe(next);
    expect((await s.row('SELECT owner_id FROM ground_units WHERE id=$1', [unit]))?.owner_id).toBe(next);
  });

  it.each(['combat', 'nova'] as const)('loses the manifest once with the parent during %s', async cause => {
    const { s, owner, world, carrier, pack, transfer, read } = await site();
    const hull = await pack(), unit = await s.unit(owner, world, 'tank_ground', 2);
    await transfer(hull);
    await transfer(unit, 'load', 'unit');
    const location = { x: s.x + 10, y: s.y };
    const parent = (await read(carrier))!;
    const lose = () => combatTransaction(pool, c => destroyShip(c, parent, location, s.now, cause));
    expect(await lose()).toBe(2);
    expect(await lose()).toBe(0);
    expect(await read(hull)).toBeUndefined();
    expect(await s.row('SELECT id FROM ground_units WHERE id=$1', [unit])).toBeUndefined();
    const debris = await s.row('SELECT amount_t FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
      [location.x * 2, location.y * 2]);
    const expected = cause === 'nova' ? JUNK_CARCASS_T.m! + JUNK_CARCASS_T.s!
      : COMBAT.salvageFraction * (physicalMass(HULLS.cargo_m.buildCost) +
        physicalMass(HULLS.civil_s.buildCost) + physicalMass(unitBuildCost('tank_ground', 2)));
    expect(debris?.amount_t).toBeCloseTo(expected);
  });
});

describe('vehicle freight · what the trip must not change', () => {
  const plan = { combat_posture: 'hold', combat_priority: 'weakest', combat_retaliate: false, combat_evade: false, combat_tactic: 'escort' };
  const defaults = { combat_posture: 'respond', combat_priority: 'focus', combat_retaliate: true, combat_evade: true, combat_tactic: 'battery' };
  async function armed() {
    const base = await site(), { s, owner, world } = base;
    const hull = await s.ship(owner, 'Falx', { dock: world, category: 'combat', size: 's', status: 'warehoused', crew: 0 });
    await pool.query(`UPDATE ships SET combat_posture=$2,combat_priority=$3,combat_retaliate=$4,combat_evade=$5,combat_tactic=$6
      WHERE id=$1`, [hull, ...Object.values(plan)]);
    return { ...base, hull };
  }

  it('returns a hull to the same captain with its standing orders, not the defaults of a sale', async () => {
    const { hull, transfer, read } = await armed();
    expect(await read(hull)).toMatchObject(plan);
    await transfer(hull);
    await transfer(hull, 'unload');
    expect(await read(hull)).toMatchObject(plan);
  });

  it('gives a captor the standing defaults and never the orders of the previous captain', async () => {
    const { s, hull, carrier, transfer, read } = await armed();
    await transfer(hull);
    const next = await s.player(), home = await s.planet(next, { dx: 6 });
    await pool.query('UPDATE ships SET owner_id=$2,docked_body_id=$3 WHERE id=$1', [carrier, next, home]);
    await transfer(hull, 'unload', 'ship', home, carrier, next);
    expect(await read(hull)).toMatchObject({ owner_id: next, ...defaults });
  });

  it('stops climate wear in the hold and in the store at both ends', async () => {
    const { s, owner, world, carrier, transfer, read, deck } = await site();
    await pool.query("UPDATE bodies SET climate='hot' WHERE id=$1", [world]);
    await s.building(world, 'spaceport', 2);
    const hull = await s.ship(owner, 'Ember', { dock: world, category: 'civil', size: 's', hp: 30 });
    await pool.query('UPDATE ships SET hull_as_of=$2,hull_wear_hp_per_day=-5 WHERE id=$1', [hull, new Date(s.now)]);
    await warehouseShip(pool, owner, hull, { nowMs: s.now });
    await transfer(hull);
    expect(await read(hull)).toMatchObject({ hull_wear_hp_per_day: 0, fuel_rate_u_per_day: 0, survival_watch: null });
    const later = s.now + 30 * 86_400_000;
    expect((await vehicleDeck(pool, owner, { shipId: carrier }, later)).vehicles[0]?.hp).toBeCloseTo(30);
    expect((await deck()).vehicles[0]?.hp).toBeCloseTo(30);
  });
});

describe('vehicle freight · refusals kept from Garrison', () => {
  it('still tells which part of a ground order is wrong', async () => {
    const { s, owner, world, carrier } = await site();
    const order = (unitId: string, direction: 'load' | 'unload', shipId = carrier) =>
      s.order(owner, { action: 'unit_transfer', direction, unitId, bodyId: world, shipId });
    const posted = await s.unit(owner, world, 'turret_light', 1, true), reserve = await s.unit(owner, world, 'turret_light');
    await expect(order(posted, 'load')).rejects.toMatchObject({ code: 'not_available', message: expect.stringMatching(/reserve or a unit awaiting/) });
    await expect(order(reserve, 'unload')).rejects.toMatchObject({ code: 'not_available', message: expect.stringMatching(/not aboard/) });
    const stranger = await s.unit(await s.player(), world, 'turret_light');
    await expect(order(stranger, 'load')).rejects.toMatchObject({ code: 'not_found', message: expect.stringMatching(/no longer yours/) });
    await pool.query("UPDATE ships SET status='idle',docked_body_id=NULL WHERE id=$1", [carrier]);
    await expect(order(reserve, 'load')).rejects.toMatchObject({ code: 'not_found', message: expect.stringMatching(/Dock a carrier/) });
  });
});

describe('vehicle freight · other commands and other accounts', () => {
  it('keeps a loaded carrier off the Exchange until its vehicles are ashore', async () => {
    const { s, owner, world, carrier, pack, transfer, read } = await site();
    const market = await s.building(world, 'market'), room = await s.building(world, 'warehouse', 3);
    await pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [room]);
    const hull = await pack();
    await transfer(hull);
    await pool.query("UPDATE ships SET status='warehoused',warehouse_id=$2 WHERE id=$1", [carrier, room]);
    const sell = () => createSale(pool, owner, {
      bodyId: world, marketId: market, slotIndex: 0, kind: 'ship', assetId: carrier, resource: 'ore', reserveT: 1, bond: 0,
    }, s.now);
    await expect(sell()).rejects.toThrow(/Unload the hold/);
    expect(await read(hull)).toMatchObject({ status: 'cargo', freight_ship_id: carrier });
    await pool.query('DELETE FROM ships WHERE id=$1', [hull]);
    // Empty again, the same request only stops at its deliberately wrong bond.
    await expect(sell()).rejects.toThrow(/bond/);
  });

  it('cannot be raced by a redeployment, a storage order or a sale', async () => {
    const { s, owner, world, carrier, pack, transfer, read } = await site();
    await s.building(world, 'warehouse', 3);
    await s.building(world, 'spaceport', 2);
    const opts = { nowMs: s.now, timeScale: config.TIME_SCALE };
    for (let i = 0; i < 6; i++) {
      const hull = await pack();
      const race = await Promise.allSettled([transfer(hull), retrieveShip(pool, owner, hull, opts)]);
      expect(race.filter(r => r.status === 'fulfilled')).toHaveLength(1);
      const launching = await s.count(`SELECT FROM events WHERE kind='ship_retrieved' AND processed_at IS NULL
        AND payload->>'shipId'=$1`, [hull]);
      expect((await read(hull))?.status).toBe(launching ? 'warehoused' : 'cargo');
      await pool.query('DELETE FROM ships WHERE id=$1', [hull]);
      await pool.query("DELETE FROM events WHERE payload->>'shipId'=$1", [hull]);
      expect((await read(carrier))?.vehicle_containers).toBe(0);
    }
    const last = await pack();
    await Promise.allSettled([transfer(last), warehouseShip(pool, owner, carrier, { nowMs: s.now })]);
    const aboard = (await read(last))?.freight_ship_id === carrier;
    expect(await read(carrier)).toMatchObject({ status: 'warehoused', vehicle_containers: aboard ? 1 : 0 });
  });

  it('authenticates every route and never opens a manifest, a port or a hull to another account', async () => {
    const { s, owner, world, carrier, pack, transfer, read } = await site();
    const hull = await pack(), unit = await s.unit(owner, world, 'turret_light');
    await transfer(hull);
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const routes = [
        ['GET', '/ships/' + carrier + '/vehicles'], ['GET', '/planets/' + world + '/vehicles'],
        ['POST', '/ships/' + carrier + '/vehicle-freight'],
      ] as const;
      const order = { bodyId: world, vehicleId: hull, kind: 'ship', direction: 'unload' };
      for (const [method, url] of routes)
        expect((await app.inject({ method, url, ...(method === 'POST' && { payload: order }) })).statusCode).toBe(401);
      const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        displayName: 'Prowler', email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'militarist',
      } });
      const raw = made.headers['set-cookie'];
      const headers = { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! };
      const rival = made.json().playerId as string;
      const own = await s.ship(rival, 'Skulk', { dock: world, category: 'cargo' });
      for (const [method, url] of routes) {
        const res = await app.inject({ method, url, headers, ...(method === 'POST' && { payload: order }) });
        expect(res.statusCode).toBe(404);
        expect(res.body).not.toMatch(/Lark|Barque/);
      }
      // With a legitimate carrier in the same port, foreign property stays out of reach.
      const post = (vehicleId: string, kind: string, direction: string) => app.inject({
        method: 'POST', url: '/ships/' + own + '/vehicle-freight', headers, payload: { bodyId: world, vehicleId, kind, direction },
      });
      const spare = await pack();
      for (const [id, kind] of [[spare, 'ship'], [hull, 'ship'], [unit, 'unit']] as const)
        for (const direction of ['load', 'unload']) expect((await post(id, kind, direction)).statusCode).toBe(404);
      const deck = await app.inject({ method: 'GET', url: '/ships/' + own + '/vehicles', headers });
      expect(deck.json()).toMatchObject({ vehicles: [], port: { own: false } });
      expect(deck.body).not.toMatch(/Lark|Barque/);
      expect(await read(hull)).toMatchObject({ freight_ship_id: carrier });
      expect((await read(spare))?.owner_id).toBe(owner);
      const stray = await s.ship(rival, 'Drift', { category: 'cargo' });
      const say = async (language: string) => (await app.inject({
        method: 'POST', url: '/ships/' + stray + '/vehicle-freight', headers: { ...headers, 'x-atg-language': language },
        payload: { bodyId: world, vehicleId: spare, kind: 'ship', direction: 'load' },
      })).body;
      expect(await say('en')).toContain('Dock a carrier with cargo space here.');
      expect(await say('fr')).toContain('Mettez ici à quai un transporteur');
    } finally { await app.close(); }
  });
});
