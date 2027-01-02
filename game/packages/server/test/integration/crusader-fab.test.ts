/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O6-20 | docs/OVERHAUL.md §O6.20 | docs/GAME_BOOK.md §9/14/19 | docs/FLIGHT.md §1–12 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
import { settleShipWorks } from '../../src/services/shipWorks.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import {config} from '../../src/config.js'
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies This test file verifies: docs/MASTER_PLAN.md §W8 (W8e); JOURNAL 2026-07-22 (plan W8e persisté); docs/SCHEMA.md (migration 038). */
/**
 * Intégration W8e — fabrication À BORD du Crusader : ADN complet (tout
 * hôte réputé L3, enhanced d'office), paiement le long du travail
 * (stock de bord, ordre des travaux, pénurie et reprise), item né
 * dans la balance de bord (cap 450) ; équipement d'une coque AMARRÉE
 * (item + coût de bord, immobilisation, undock refusé pendant) ;
 * démontage vers la balance de bord ; coque CONSTRUITE à bord (née
 * amarrée, plein 25 % au stock de bord) ; interdits : non-Crusader,
 * autrui (§10), Crusader-de-Crusader.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { GEAR, shipBuildCost, HULLS } from '@atg/shared';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { registerPlayer } from '../../src/services/players.js';
import { fabricateGearAboard, installGear, uninstallGear } from '../../src/services/gear.js';
import { provisionShip,assignCrew, fleet, transferFuel, moveShip, buildShipAboard, dockAtCrusader, undockFromCrusader } from '../../src/services/ships.js';
import { createTestPool, staffTestHull, readyTestHull, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const run = randomUUID().slice(0, 8);
let owner = '';
let crusaderId = '';
let guestId = '';

const FAST = { timeScale: 1_000_000 };
const handlers = baseHandlers(1_000_000);

async function ship(id: string) {
  const { rows } = await pool.query(`SELECT * FROM ships WHERE id = $1`, [id]);
  return rows[0];
}

/** Draine les échéances et les naissances jusqu'au calme. */
async function drainWork(maxSteps=80):Promise<number>{
  // Without a supply there is no alarm on a dry hold.
  for(let n=0;n<maxSteps;n++){
    const {rows:[edge]}=await pool.query(
      `SELECT due_at FROM events WHERE processed_at IS NULL
        AND kind IN ('work_step','item_fabricated','ship_built')
        ORDER BY due_at,id LIMIT 1`)
    if(!edge)return n
    const result=await processDueEvents(pool,handlers,{nowMs:Math.ceil(+edge.due_at)})
    expect(result.processed).toBeGreaterThan(0)
  }
  return maxSteps
}

beforeAll(async () => {
  pool = await createTestPool();
  const a = await registerPlayer(pool, {
    email: `cf-${run}@test.local`,
    password: 'motdepasse-solide-1',
    displayName: 'Shipwright',
    politics: 'industrialist',
    universeSeed: `cf-universe-${run}`, luckPepper: LUCK_PEPPER,
  });
  owner = a.playerId;
  const { rows: st } = await pool.query(`SELECT x, y FROM bodies WHERE id = $1`, [
    a.spawn.starterPlanetId,
  ]);
  const x = Number(st[0].x) + 120;
  const y = Number(st[0].y) + 120;
  // Crusader de fixture (§15) : infra figée + stock de bord garni.
  const { rows: cr } = await pool.query<{ id: string }>(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
        status, fuel, engine_type, crusader_stock, crusader_pop,
        crusader_infra, cargo)
     VALUES ($1, 'combat', 'l', 'Ark', $2, $3, 'idle',
        '{"cold": 400}', 'cold',
        '{"steel_l": 400, "silicon": 100, "gold": 40, "fuel_cells": 60, "fuel_cold": 120,"food_1":10,"water":10,"oxygen":10}',
        '{"children": 100, "actives": 300, "seniors": 100}',
        '{"residential": 3, "factoriesL3": true}', '{}')
     RETURNING id`,
    [owner, x, y],
  );
  crusaderId = cr[0]!.id;
  const { rows: g } = await pool.query<{ id: string }>(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
        status, fuel, engine_type, accessories, cargo)
     VALUES ($1, 'cargo', 's', 'Skiff', $2, $3, 'idle',
        '{"cold": 30}', 'cold', '[]', '{}')
     RETURNING id`,
    [owner, x, y],
  );
  guestId = g[0]!.id;
  await staffTestHull(pool, guestId);
});

afterAll(async () => {
  await pool.end();
});

describe('W8e — fabrication d\'items à bord', () => {
  it('gardes : seul un Crusader fabrique ; autrui refusé (§10)', async () => {
    await expect(
      fabricateGearAboard(pool, owner, guestId, 'cargo_netting', FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    const b = await registerPlayer(pool, {
      email: `cf-b-${run}@test.local`,
      password: 'motdepasse-solide-2',
      displayName: 'Interloper',
      politics: 'mercantile',
      universeSeed: `cf-universe-${run}`, luckPepper: LUCK_PEPPER,
    });
    await expect(
      fabricateGearAboard(pool, b.playerId, crusaderId, 'cargo_netting', FAST),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('ADN complet : un grade ENHANCED se fabrique d\'office, coût prélevé au fil du travail', async () => {
    const before = await ship(crusaderId);
    const steelBefore = Number(before.crusader_stock.steel_l);
    const r = await fabricateGearAboard(
      pool, owner, crusaderId, 'cargo_netting_enhanced', FAST,
    );
    expect(r.completesAt).toBeTruthy();
    await drainWork();
    const after = await ship(crusaderId);
    expect(after.crusader_items?.cargo_netting_enhanced).toBe(1);
    // Coût intégral débité au terme (enhanced = coût ×2).
    const cost = GEAR.cargo_netting_enhanced!.fabricationCost.steel_l!;
    expect(steelBefore - Number(after.crusader_stock.steel_l)).toBeCloseTo(cost, 6);
  });

  it('starved : stock à sec → l\'ordre attend, réapprovisionné → il finit', async () => {
    // Vide l'or du bord puis commande un item qui en veut.
    await pool.query(
      `UPDATE ships SET crusader_stock = crusader_stock - 'gold' WHERE id = $1`,
      [crusaderId],
    );
    await fabricateGearAboard(pool, owner, crusaderId, 'haggler_matrix', FAST);
    expect(await drainWork(20)).toBe(0); // mise en attente sans scrutation
    const { rows: order } = await pool.query(
      `SELECT state FROM works WHERE ship_id = $1 AND closed_at IS NULL`,
      [crusaderId],
    );
    expect(order[0]?.state).toBe('waiting');
    await pool.query(
      `UPDATE ships SET crusader_stock = jsonb_set(crusader_stock, '{gold}', '40')
       WHERE id = $1`,
      [crusaderId],
    );
    await combatTransaction(pool, c => settleShipWorks(c, crusaderId, Date.now()));
    await drainWork();
    const after = await ship(crusaderId);
    expect(after.crusader_items?.haggler_matrix).toBe(1);
    const { rows: left } = await pool.query(
      `SELECT count(*)::int AS n FROM works WHERE ship_id = $1 AND closed_at IS NULL`,
      [crusaderId],
    );
    expect(left[0].n).toBe(0);
  });
});

describe('W8e — équipement d\'une coque AMARRÉE', () => {
  it('install : item de la balance de bord + coût au stock, undock REFUSÉ pendant, accessoire monté au terme', async () => {
    await dockAtCrusader(pool, owner, guestId, crusaderId);
    const r = await installGear(pool, owner, guestId, 'cargo_netting_enhanced', FAST);
    expect(r.completesAt).toBeTruthy();
    const host = await ship(crusaderId);
    expect(host.crusader_items?.cargo_netting_enhanced ?? 0).toBe(0); // consommé
    await expect(
      undockFromCrusader(pool, owner, guestId),
    ).rejects.toMatchObject({ code: 'not_available' }); // immobilisée
    await drainWork();
    await new Promise((r2) => setTimeout(r2, 80));
    await processDueEvents(pool, handlers);
    const guest = await ship(guestId);
    expect(guest.accessories).toContain('cargo_netting_enhanced');
    expect(guest.installing_item).toBeNull();
  });

  it('uninstall : l\'accessoire démonté retourne à la balance de BORD', async () => {
    await uninstallGear(pool, owner, guestId, 'cargo_netting_enhanced', FAST);
    await new Promise((r) => setTimeout(r, 80));
    await processDueEvents(pool, handlers);
    const guest = await ship(guestId);
    expect(guest.accessories).not.toContain('cargo_netting_enhanced');
    const host = await ship(crusaderId);
    expect(host.crusader_items?.cargo_netting_enhanced).toBe(1);
  });
});

describe('W8e — coque construite à bord', () => {
  it('Crusader-de-Crusader refusé ; une cargo_s naît AMARRÉE, plein 25 % au stock de bord', async () => {
    await expect(
      buildShipAboard(pool, owner, crusaderId, { category: 'combat', size: 'l', name: 'Ark II' }, FAST),
    ).rejects.toMatchObject({ code: 'not_available' });
    const before = await ship(crusaderId);
    const fuelBefore = Number(before.crusader_stock.fuel_cold ?? 0);
    const r = await buildShipAboard(
      pool, owner, crusaderId,
      { category: 'cargo', size: 's', name: 'Lighter', engine: 'cold' },
      FAST,
    );
    expect(r.cost).toEqual(shipBuildCost(HULLS.cargo_s, 3));
    await drainWork();
    const { rows: born } = await pool.query(
      `SELECT * FROM ships WHERE owner_id = $1 AND name = 'Lighter'`,
      [owner],
    );
    expect(born[0]).toBeTruthy();
    expect(born[0].status).toBe('docked');
    expect(born[0].follow_ship_id).toBe(crusaderId);
    expect(born[0].accessories).toContain('metamorphic_hull');
    // Plein de naissance : 25 % de 60 u = 15 u puisés au stock de bord.
    expect(Number(born[0].fuel.cold)).toBeCloseTo(HULLS.cargo_s.tankU * 0.25, 6);
    const after = await ship(crusaderId);
    expect(
      fuelBefore - Number(after.crusader_stock.fuel_cold ?? 0),
    ).toBeCloseTo(HULLS.cargo_s.tankU * 0.25, 6);
  });
});

describe('Mobile berth continuity',()=>{
  let docked:string, overflow:string;
  const recruit=async()=>String((await pool.query(
    "INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES('she',1,$1,'human','pilot','common') RETURNING id",[owner],
  )).rows[0].id);
  it('can staff a new hull at either berth; a duplicate vessel name does not select the wrong ship',async()=>{
    const first=(await pool.query("SELECT * FROM ships WHERE follow_ship_id=$1 AND name='Lighter'",[crusaderId])).rows[0];
    docked=first.id;
    const free=await recruit();
    await assignCrew(pool,owner,docked,free);
    await expect(undockFromCrusader(pool,owner,docked)).rejects.toThrow(/no food aboard/);
    const stockBefore=(await ship(crusaderId)).crusader_stock;
    const supplies=await provisionShip(pool,owner,docked);
    const stockAfter=(await ship(crusaderId)).crusader_stock;
    expect(supplies.stores.oxygen).toBeGreaterThan(0);
    expect(stockBefore.oxygen-stockAfter.oxygen).toBeCloseTo(supplies.loaded.oxygen,8);
    expect(stockBefore.food_1-stockAfter.food_1).toBeCloseTo(supplies.loaded.food_1,8);
    expect(stockBefore.water-stockAfter.water).toBeCloseTo(supplies.loaded.water,8);
    await expect(assignCrew(pool,owner,docked,await recruit())).rejects.toThrow(/occupied/);
    const host=await ship(crusaderId);
    await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,follow_ship_id)
         SELECT $1,'cargo','s','Standby', $2, $3, 'docked',$4 FROM generate_series(1,4)`,
      [owner,host.x,host.y,crusaderId],
    );
    await pool.query("UPDATE ships SET fuel_as_of=$2 WHERE id=$1",[docked,new Date(1000)]);
    await buildShipAboard(pool,owner,crusaderId,{category:'cargo',size:'s',name:'Lighter',engine:'cold'},FAST);
    await drainWork();
    const pair=(await pool.query("SELECT * FROM ships WHERE follow_ship_id=$1 AND name='Lighter'",[crusaderId])).rows;
    expect(pair).toHaveLength(2);
    const escort=pair.find(row=>row.id!==docked);
    expect(escort.status).toBe('hovering');
    overflow=escort.id;
    expect((await ship(docked)).fuel_as_of.getTime()).toBe(1000);
    await expect(assignCrew(pool,owner,overflow,free)).rejects.toThrow(/character is already assigned/);
    await pool.query(`UPDATE ships SET survival='{"food_2":1,"water":1}' WHERE id=$1`,[overflow]);
    await assignCrew(pool,owner,overflow,await recruit());
    await transferFuel(pool,owner,docked,{toShipId:overflow,units:1});
    const served=await ship(overflow);
    expect(served.survival_watch).toBeNull();
    expect(Number(served.fuel_rate_u_per_day)).toBe(0);
    expect(served.survival.food_2).toBe(1);
  });

  it('uses the moving host coordinates for detached ships; no cargo transfer or new appointment at the old berth',async()=>{
    const host=await ship(crusaderId);
    await readyTestHull(pool,crusaderId);
    const t=Date.now();
    const x=Number(host.x),y=Number(host.y);
    const { arrivesAt }=await moveShip(pool,owner,crusaderId,{x:x+24,y},{nowMs:t,timeScale:config.TIME_SCALE});
    const middle=(t+arrivesAt.getTime())/2;
    const atSea=await fleet(pool,owner,middle);
    for(const id of [crusaderId,docked,overflow]){
      expect(atSea.find(s=>s.id===id)!.x).toBeCloseTo(x+12,6);
    }
    await expect(assignCrew(pool,owner,overflow,await recruit(),{nowMs:middle})).rejects.toThrow(/carrier to stop/);
    await expect(transferFuel(pool,owner,guestId,{toShipId:docked,units:1,nowMs:middle})).rejects.toThrow(/carrier to stop/);
    await undockFromCrusader(pool,owner,docked,{nowMs:middle});
    expect(Number((await ship(docked)).x)).toBeCloseTo(x+12,6);
    await moveShip(pool,owner,overflow,{x:x+18,y},{nowMs:middle,timeScale:config.TIME_SCALE});
    const detached=await ship(overflow);
    expect(detached.follow_ship_id).toBeNull();
    expect(Number(detached.origin_x)).toBeCloseTo(x+12,6);
    expect(detached.survival_watch).toEqual({ human: 1, forged: 0, vess: 0 });
  });
});
