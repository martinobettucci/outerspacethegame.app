/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §29.6 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/DESIGN_GUIDE.md §6/§8–§10 | docs/MANUAL_PLAN.md §6 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GEAR, HULLS, efficiency, unitBuildCost } from '@atg/shared';
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import { lockFleets } from '../../src/services/hullLocks.js';
import { garrisonWorld } from '../../src/services/combatIntel.js';
import { refreshAllyUnits, storedGroundCount } from '../../src/services/combatGround.js';
import { combatReports } from '../../src/services/combatReports.js';
import { assertOffSiege, combatTransaction, gameHoursMs, isUnderSiege } from '../../src/services/combatRules.js';
import { contactAtRest } from '../../src/services/combatWatch.js';
import { fabricateGear, installGear, loadItemCargo, uninstallGear } from '../../src/services/gear.js';
import { planetDetail } from '../../src/services/planets.js';
import { config } from '../../src/config.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function military(s: CombatSite, owner: string) {
  const bodyId = await s.planet(owner, { dx: -25 });
  await s.npc(owner, bodyId);
  const districtId = await s.building(bodyId, 'military_district', 2);
  return { bodyId, districtId };
}

describe('O4 · ground industry and logistics', () => {
  it('reads the team of a district and a foundry as the industries do, and keeps a queued duration', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    const { bodyId, districtId } = await military(s, owner);
    const line = async () => (await garrisonWorld(pool, owner, bodyId, s.now)).lines[0]!;
    const speed = async () => (await line()).durationMs;
    const humans = (await speed())!;
    // Every able resident is a Forged without cells: nobody is in service.
    await pool.query(`UPDATE bodies SET peoples='{"forged":{"actives":4530}}' WHERE id=$1`, [bodyId]);
    // A line with nobody at work keeps the slowest pace, it never stops.
    expect(await speed()).toBeGreaterThan(humans * 2);
    for (const resource of ['fuel_cells', 'water', 'silicon']) await s.stock(bodyId, resource, 100);
    expect(await speed()).toBeCloseTo(humans / 1.04, -1);
    // A team changed just now works at nine tenths until its first day ends.
    await pool.query('UPDATE buildings SET staffed_at=$2 WHERE id=$1', [districtId, new Date(s.now)]);
    const fresh = (await speed())!, settled = humans / 1.04, day = 86_400_000 / config.TIME_SCALE;
    expect(fresh).toBeCloseTo(Math.min(settled * 1.04 / 0.9, settled + day * (1 - 0.9 / 1.04)), -1);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES ($1,'unit_turret_light')", [bodyId]);
    await s.stock(bodyId, 'steel_l', 100);
    await s.order(owner, { action: 'unit_build', bodyId, districtId, key: 'turret_light', level: 1 });
    await pool.query('UPDATE buildings SET staffed_at=NULL WHERE id=$1', [districtId]);
    expect((await line()).jobs[0]!.durationMs).toBe(fresh);
    // The foundry takes its duration from the same team.
    const foundry = await s.building(bodyId, 'weapon_foundry', 2);
    await s.stock(bodyId, 'steel_l', 200);
    const made = async () => (await fabricateGear(pool, owner, bodyId, 'weapon_l2',
      { nowMs: s.now, timeScale: config.TIME_SCALE, hostId: foundry })).completesAt.getTime() - s.now;
    const first = await made();
    await pool.query("DELETE FROM events WHERE kind='item_fabricated' AND payload->>'hostId'=$1", [foundry]);
    await pool.query(`UPDATE bodies SET peoples='{}' WHERE id=$1`, [bodyId]);
    expect((await made()) / first).toBeCloseTo(1.04, 3);
  });

  it('takes an order from Forged on standby, and refuses only a line set to zero', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    const { bodyId, districtId } = await military(s, owner);
    await s.stock(bodyId, 'steel_l', 100);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES ($1,'unit_turret_light')", [bodyId]);
    await pool.query(`UPDATE bodies SET peoples='{"forged":{"actives":4530}}' WHERE id=$1`, [bodyId]);
    const order = { action: 'unit_build' as const, bodyId, districtId, key: 'turret_light' as const, level: 1 };
    await s.order(owner, order);
    expect((await garrisonWorld(pool, owner, bodyId, s.now)).lines[0]!.jobs).toHaveLength(1);
    // Cells for the article, no water: the Forged have no coolant and stay on standby.
    await s.stock(bodyId, 'fuel_cells', 100);
    const crew = (await planetDetail(pool, owner, bodyId)).buildings.find((b) => b.id === districtId)!.service;
    expect(crew!.present).toBe(0);
    expect(crew!.rate).toBeCloseTo(efficiency(0), 9);
    // The whole crew of the building is on standby, for want of water alone.
    const { workforce } = (await planetDetail(pool, owner, bodyId)).buildings.find((b) => b.id === districtId)!;
    expect(crew).toMatchObject({ standby: workforce, lacks: ['water'] });
    // The foundry takes its order from the same crew.
    const foundry = await s.building(bodyId, 'weapon_foundry', 2);
    const make = () => fabricateGear(pool, owner, bodyId, 'weapon_l2',
      { nowMs: s.now, timeScale: config.TIME_SCALE, hostId: foundry });
    expect((await make()).completesAt.getTime()).toBeGreaterThan(s.now);
    // The refusal names the setting that causes it, never the crew.
    await pool.query('UPDATE buildings SET run_pct=0 WHERE id=ANY($1::uuid[])', [[districtId, foundry]]);
    await expect(s.order(owner, order)).rejects.toMatchObject({
      code: 'workforce_invalid', message: 'Raise the production rate of the district.',
    });
    await pool.query("DELETE FROM events WHERE kind='item_fabricated' AND payload->>'hostId'=$1", [foundry]);
    await expect(make()).rejects.toMatchObject({
      code: 'workforce_invalid', message: 'Raise the production rate of the foundry.',
    });
  });

  it('uses the permanent card, charges once, serializes jobs and keeps a blocked output', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    const { bodyId, districtId } = await military(s, owner);
    const order = { action: 'unit_build' as const, bodyId, districtId, key: 'turret_light' as const, level: 2 };
    await s.stock(bodyId, 'steel_l', 100);
    await expect(s.order(owner, order)).rejects.toMatchObject({ code: 'not_unlocked' });
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES ($1,'unit_turret_light'),($1,'unit_cannon')", [bodyId]);
    await expect(s.order(owner, { ...order, key: 'cannon' })).rejects.toThrow(/warehouse/);
    await expect(s.order(owner, { ...order, level: 3 })).rejects.toThrow(/variant/);
    await s.order(owner, order);
    await s.order(owner, order);
    const world = await garrisonWorld(pool, owner, bodyId, s.now);
    expect(world.slots).toBe(48);
    expect(world.supplies.steel_l).toBeCloseTo(100, 5);
    expect(world.lines[0]?.jobs).toHaveLength(2);
    const [head, second] = world.lines[0]!.jobs;
    expect(head?.readyAt).toBe(s.now + head!.durationMs);
    expect(second?.readyAt).toBeNull();
    const occupied = await s.unit(owner, bodyId, 'turret_light');
    await s.unit(owner, bodyId, 'turret_light');
    const event = await s.edge('combat_ground', { queue: head!.id });
    expect((await s.row('SELECT blocked FROM unit_queue WHERE id=$1', [head!.id]))?.blocked).toBe(true);
    await pool.query('DELETE FROM ground_units WHERE id=$1', [occupied]);
    await s.edge('combat_ground', { queue: head!.id });
    await s.apply(event);
    expect(await storedGroundCount(pool, bodyId, 's')).toBe(2);
    const [remaining] = (await garrisonWorld(pool, owner, bodyId, event.dueAt.getTime())).lines[0]!.jobs;
    expect(remaining?.readyAt).toBeGreaterThan(event.dueAt.getTime());
    expect((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [bodyId]))!.amount_t)
      .toBeCloseTo(100 - unitBuildCost('turret_light', 2).steel_l!, 5);
    await pool.query('DELETE FROM ground_units WHERE body_id=$1', [bodyId]);
    await s.edge('combat_ground', { queue: second!.id });
    expect((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [bodyId]))!.amount_t)
      .toBeCloseTo(100 - 2 * unitBuildCost('turret_light', 2).steel_l!, 5);
    expect(await s.row('SELECT 1 FROM unit_queue WHERE id=$1', [head!.id])).toBeUndefined();
  });

  it('reserves three teams, uses warehouse clocks and powers defenses only after paying cells', async () => {
    const s = new CombatSite(pool), owner = await s.player(), bodyId = await s.planet(owner);
    const store = await s.building(bodyId, 'warehouse');
    const units = [];
    for (let i = 0; i < 4; i++) units.push(await s.unit(owner, bodyId, 'turret_light'));
    await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE body_id=$1', [bodyId, store]);
    const install = (unitId: string) => s.order(owner, { action: 'unit_change', bodyId, unitId, direction: 'install' });
    for (const id of units.slice(0, 3)) await install(id);
    await expect(install(units[3]!)).rejects.toThrow(/teams/);
    expect(await storedGroundCount(pool, bodyId, 's', store)).toBe(4);
    const unitId = units[0]!;
    const deploy = await s.edge('combat_ground', { unitId, phase: 'deploy' });
    expect(deploy.dueAt.getTime()).toBe(s.now + gameHoursMs(1 / 6));
    expect((await s.row('SELECT * FROM ground_units WHERE id=$1', [unitId])))
      .toMatchObject({ status: 'installed', powered: false, warehouse_id: null });
    await s.stock(bodyId, 'fuel_cells', 1);
    const service = await s.edge('combat_ground', { unitId, phase: 'service' });
    await s.apply(service);
    const report = await garrisonWorld(pool, owner, bodyId, service.dueAt.getTime());
    expect(report.units.find((u) => u.id === unitId)?.powered).toBe(true);
    expect(report.supplies.fuel_cells).toBeCloseTo(0.8, 6);
    await s.order(owner, { action: 'unit_change', bodyId, unitId, direction: 'withdraw' }, service.dueAt.getTime());
    const returning = await s.edge('combat_ground', { unitId, phase: 'deploy' });
    expect(returning.dueAt.getTime()).toBe(service.dueAt.getTime() + gameHoursMs(6));
    expect((await s.row('SELECT * FROM ground_units WHERE id=$1', [unitId])))
      .toMatchObject({ status: 'stored', powered: false, service_at: null });
  });

  it('treats a large vehicle as four containers on every transfer, including ordinary gear', async () => {
    const s = new CombatSite(pool), owner = await s.player(), bodyId = await s.planet(owner);
    const store = await s.building(bodyId, 'warehouse');
    const unitId = await s.unit(owner, bodyId, 'tank_combined');
    await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE id=$1', [unitId, store]);
    const shipId = await s.ship(owner, 'Barque', { dock: bodyId, category: 'cargo', cargo: { ore: 2 } });
    const load = { action: 'unit_transfer' as const, bodyId, unitId, shipId, direction: 'load' as const };
    await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES ($1,'armor_l2')", [bodyId]);
    await s.order(owner, load);
    expect((await s.row('SELECT vehicle_containers FROM ships WHERE id=$1', [shipId]))?.vehicle_containers).toBe(4);
    await expect(loadItemCargo(pool, owner, shipId, 'armor_l2')).rejects.toMatchObject({ code: 'not_available' });
    await pool.query("UPDATE buildings SET status='demolishing' WHERE id=$1", [store]);
    await expect(s.order(owner, { ...load, direction: 'unload' })).rejects.toThrow(/storage/);
    await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [store]);
    await s.order(owner, { ...load, direction: 'unload' });
    expect((await s.row('SELECT vehicle_containers FROM ships WHERE id=$1', [shipId]))?.vehicle_containers).toBe(0);
    expect(await storedGroundCount(pool, bodyId, 'l')).toBe(1);
  });

  it('impounds a revoked ally immediately, preserves the host balance, then returns local custody', async () => {
    const s = new CombatSite(pool), host = await s.player(), guest = await s.player();
    const bodyId = await s.planet(host), unitId = await s.unit(guest, bodyId, 'tank_ground', 2, true);
    await pool.query('INSERT INTO planet_permits(body_id, guest_id, ally) VALUES ($1,$2,true)', [bodyId, guest]);
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES ($1,true)', [bodyId]);
    const policy = { action: 'unit_policy' as const, bodyId, unitId, posture: 'respond' as const, priority: 'focus' as const };
    await expect(s.order(host, policy)).rejects.toMatchObject({ code: 'not_available' });
    await s.order(guest, policy);
    await combatTransaction(pool, async (c) => {
      await c.query('UPDATE planet_permits SET ally=false,banned=true WHERE body_id=$1 AND guest_id=$2', [bodyId, guest]);
      await refreshAllyUnits(c, [guest], s.now);
    });
    const detained = await s.row('SELECT * FROM ground_units WHERE id=$1', [unitId]);
    expect(detained).toMatchObject({ status: 'impounded', powered: true, posture: 'hold' });
    expect(detained!.transition_at.getTime()).toBe(s.now + gameHoursMs(72));
    expect((await garrisonWorld(pool, host, bodyId)).occupied).toBe(2);
    await expect(s.order(guest, policy)).rejects.toMatchObject({ code: 'not_available' });
    const edge = await s.edge('combat_ground', { phase: 'impound', unitId });
    await s.apply(edge);
    expect((await s.row('SELECT * FROM ground_units WHERE id=$1', [unitId])))
      .toMatchObject({ status: 'escrow', powered: false, owner_id: guest });
    expect((await garrisonWorld(pool, host, bodyId)).occupied).toBe(0);
  });

  it('allows a Crusader refit only in friendly orbit and never lands it', async () => {
    const s = new CombatSite(pool), owner = await s.player(), bodyId = await s.planet(owner);
    await s.building(bodyId, 'warehouse');
    const id = await s.ship(owner, 'Citadel', { size: 'l', hover: bodyId });
    for (const [resource, tons] of Object.entries(GEAR.weapon_l3!.installCost)) await s.stock(bodyId, resource, tons + 20);
    await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES ($1,'weapon_l3')", [bodyId]);
    await installGear(pool, owner, id, 'weapon_l3', { nowMs: s.now });
    await expect(installGear(pool, owner, id, 'weapon_l3')).rejects.toThrow(/existing refit/);
    await s.edge('item_installed', { shipId: id });
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [id]))
      .toMatchObject({ status: 'hovering', docked_body_id: null, upgrades: { weapon: 3 } });
    await pool.query(`UPDATE ships SET accessories='["ballast_shielding"]' WHERE id=$1`, [id]);
    await uninstallGear(pool, owner, id, 'ballast_shielding', { nowMs: s.now + 1_000_000 });
    await s.edge('item_uninstalled', { shipId: id });
    expect(await s.count("SELECT 1 FROM planet_items WHERE body_id=$1 AND item_key='ballast_shielding'", [bodyId])).toBe(1);
  });

  it('counts each off-siege hour, expires stale holds and lets the owner recover a banned reserve',async()=>{
    const s=new CombatSite(pool),host=await s.player(),first=await s.player(),second=await s.player(),raider=await s.player();
    const bodyId=await s.planet(host),store=await s.building(bodyId,'warehouse');
    const one=await s.unit(first,bodyId,'tank_ground',1,true);
    const two=await s.unit(second,bodyId,'tank_ground',1,true);
    await s.unit(host,bodyId,'turret_light',1,true);
    const carrier=await s.ship(first,'Relief',{dock:bodyId,category:'cargo'});
    const warship=await s.ship(raider,'Hammer',{hover:bodyId,size:'l'});
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES ($1,true)',[bodyId]);
    await pool.query(`INSERT INTO planet_permits(body_id,guest_id,ally,banned)
         VALUES ($1,$2,false,true),($1,$3,true,false)`,[bodyId,first,second]);
    await combatTransaction(pool,c=>refreshAllyUnits(c,[host],s.now));
    const original=await s.edge('combat_ground',{phase:'impound',unitId:one},false);
    const start=s.now+gameHoursMs(12);
    await s.order(raider,{action:'raid',bodyId,shipIds:[warship]},start);
    await combatTransaction(pool,async c=>{
      await c.query('UPDATE planet_permits SET ally=false,banned=true WHERE body_id=$1 AND guest_id=$2',[bodyId,second]);
      await refreshAllyUnits(c,[second],start);
    });
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1',[two])).toMatchObject({status:'impounded',transition_at:null});
    const end=(await s.nextRound(warship)).dueAt.getTime();
    expect(await isUnderSiege(pool,bodyId)).toBe(false);
    const dueOne=original.dueAt.getTime()+end-start;
    const dueTwo=end+gameHoursMs(72);
    expect((await s.row('SELECT transition_at FROM ground_units WHERE id=$1',[one]))?.transition_at.getTime()).toBe(dueOne);
    expect((await s.row('SELECT transition_at FROM ground_units WHERE id=$1',[two]))?.transition_at.getTime()).toBe(dueTwo);
    await s.apply(original);
    expect((await s.row('SELECT status FROM ground_units WHERE id=$1',[one]))?.status).toBe('impounded');
    await s.edge('combat_ground',{phase:'impound',unitId:one,ready:dueOne});
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1',[one])).toMatchObject({status:'stored',warehouse_id:store});
    const retrieve={action:'unit_transfer' as const,bodyId,unitId:one,shipId:carrier,direction:'load' as const};
    await s.order(first,retrieve,dueOne);
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1',[one])).toMatchObject({status:'cargo',ship_id:carrier});
    await expect(s.order(first,{...retrieve,direction:'unload'},dueOne)).rejects.toThrow(/reserves/);
  });
});

describe('O4 · siege, boarding and control', () => {
  it('gives a dying screen its volley, locks storage only during siege and spares the building', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player(), bodyId = await s.planet(b);
    const depot = await s.building(bodyId, 'depot');
    const screen = await s.unit(b, bodyId, 'turret_light', 1, true);
    const asset = await s.unit(b, bodyId, 'tank_ground');
    const flagship = await s.ship(a, 'Aegis', { size: 'l', hover: bodyId });
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    await s.order(a, { action: 'raid', bodyId, shipIds: [flagship] });
    await expect(assertOffSiege(pool, bodyId)).rejects.toThrow(/siege/);
    await expect(s.order(b, { action: 'unit_change', bodyId, unitId: asset, direction: 'install' })).rejects.toThrow(/siege/);
    await expect(s.order(a, { action: 'retreat', shipId: flagship })).rejects.toThrow(/Structures/);
    await s.nextRound(flagship);
    expect(await s.row('SELECT * FROM ground_units WHERE id=$1', [screen])).toBeUndefined();
    expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [flagship]))?.hull_hp).toBe(HULLS.combat_l.armorHp - 40);
    expect((await s.row('SELECT combat_hp FROM buildings WHERE id=$1', [depot]))?.combat_hp).toBeNull();
    const blinded=(await combatReports(pool,a)).find((r)=>r.kind==='lost');
    const informed=(await combatReports(pool,b)).find((r)=>r.kind==='lost');
    expect(blinded?.title).toBe('Destroyed · Defense screen');
    expect(JSON.stringify(blinded)).not.toContain(screen);
    expect(JSON.stringify(blinded)).not.toMatch(/turret|unit_key|depot/i);
    expect(blinded?.hits.find((h)=>h.source==='Aegis')?.replay).toEqual({
      from:{kind:'ship',category:'combat',size:'l',ownId:flagship},to:{kind:'screen'},
      sourceLost:false,targetLost:true,returnDamage:40,
    });
    expect(informed?.hits.find((h)=>h.target==='Aegis')?.replay).toEqual({
      from:{kind:'unit',key:'turret_light',level:1,ownId:screen},to:{kind:'ship',category:'combat',size:'l'},
      sourceLost:true,targetLost:false,returnDamage:220,
    });
    expect(await isUnderSiege(pool, bodyId)).toBe(false);
    await s.order(a, { action: 'raid', bodyId, shipIds: [flagship] });
    await s.nextRound(flagship);
    expect((await s.row('SELECT combat_hp FROM buildings WHERE id=$1', [depot]))?.combat_hp).toBe(1_280);
    const buildingHit=(await combatReports(pool,a)).find((r)=>r.kind==='round');
    expect(buildingHit?.hits[0]?.target).toBe('Surface structure');
    expect(buildingHit?.hits[0]?.replay?.to).toEqual({kind:'structure'});
    expect(JSON.stringify(buildingHit)).not.toMatch(/depot/i);
  });

  it('refuses a crewed, fueled boarding, rejects broken proximity, then transfers a surviving crew and cargo once', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const shipId = await s.ship(a, 'Prize crew');
    const targetId = await s.ship(b, 'Cargo', { category: 'cargo', crew: 1, hp: 83, dx: 0.3, cargo: { ore: 2 } });
    const order = { action: 'board' as const, shipId, targetId };
    await expect(s.order(a, order)).rejects.toThrow(/crewed/);
    await pool.query("UPDATE ships SET fuel='{}' WHERE id=$1", [targetId]);
    await s.order(a, order);
    const first = await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId]);
    await pool.query('UPDATE ships SET x=x+2 WHERE id=$1', [targetId]);
    await pool.query('UPDATE ships SET x=x-2 WHERE id=$1', [targetId]);
    await s.edge('combat_operation', { id: first!.id });
    expect((await s.row('SELECT owner_id FROM ships WHERE id=$1', [targetId]))?.owner_id).toBe(b);
    const next = s.now + gameHoursMs(3);
    await s.order(a, order, next);
    const hold = await s.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]);
    expect(hold!.due_at.getTime()).toBe(next + gameHoursMs(2));
    const edge = await s.edge('combat_operation', { id: hold!.id });
    await s.apply(edge);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [targetId]))
      .toMatchObject({ owner_id: a, cargo: { ore: 2 }, combat_posture: 'respond', hull_hp: 83 });
    expect((await s.row('SELECT owner_id FROM npcs WHERE bound_host_id=$1', [targetId]))?.owner_id).toBe(a);
    expect((await combatReports(pool, a)).filter((r) => r.title.includes('Ship seized'))).toHaveLength(1);
  });

  it('enforces grace and military authority, and breaks a hold on the return of a defender', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player(), bodyId = await s.planet(b);
    const shipId = await s.ship(a, 'Bird', { hover: bodyId });
    await s.planet(b, { dx: 25 });
    const order = { action: 'occupy' as const, shipId, bodyId };
    await expect(s.order(a, order)).rejects.toThrow(/militarist/);
    await military(s, a);
    await pool.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1', [bodyId, new Date(s.now)]);
    await expect(s.order(a, order)).rejects.toThrow(/grace/);
    await pool.query('UPDATE bodies SET colonized_at=NULL WHERE id=$1', [bodyId]);
    await s.order(a, order);
    const hold = await s.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]);
    const defender = await s.ship(b, 'Guard', { hover: bodyId });
    await combatTransaction(pool, async (c) => { await lockFleets(c, [defender]); await contactAtRest(c, defender, s.now + 1); });
    expect(await s.row('SELECT * FROM combat_operations WHERE id=$1', [hold!.id])).toBeUndefined();
    expect((await s.row('SELECT status FROM ships WHERE id=$1', [shipId]))?.status).toBe('hovering');
    await s.edge('combat_operation', { id: hold!.id });
    expect((await s.row('SELECT owner_id FROM bodies WHERE id=$1', [bodyId]))?.owner_id).toBe(b);
  });

  it('settles an appointment racing the actual end of an occupation on the same title', async () => {
    const s = new CombatSite(pool), winner = await s.player(), owner = await s.player();
    await military(s, winner);
    const world = await s.planet(owner);
    await s.planet(owner, { dx: 25 });
    const shipId = await s.ship(winner, 'Nightfall', { hover: world });
    const site = await s.building(world, 'depot');
    const person = (await s.row(`INSERT INTO npcs(owner_id,gender,face,people,role,rarity)
      VALUES($1,'he',1,'human','engineer','rare') RETURNING id`, [owner]))!.id;
    await s.order(winner, { action: 'occupy', shipId, bodyId: world });
    const hold = await s.row('SELECT id FROM combat_operations WHERE actor_id=$1', [shipId]);
    const end = await s.edge('combat_operation', { id: hold!.id }, false);
    const [post, conquest] = await Promise.allSettled([
      assignBuildingPost(pool, owner, world, site, person, end.dueAt.getTime()), s.apply(end),
    ]);
    expect(conquest).toMatchObject({ status: 'fulfilled' });
    expect(await s.row('SELECT owner_id FROM bodies WHERE id=$1', [world])).toEqual({ owner_id: winner });
    const result = await s.row('SELECT owner_id,building_id FROM npcs WHERE id=$1', [person]);
    if (post.status === 'fulfilled') expect(result).toEqual({ owner_id: winner, building_id: site });
    else {
      expect(post.reason).toMatchObject({ code: 'not_found' });
      expect(result).toEqual({ owner_id: owner, building_id: null });
    }
  });

  it('preserves local balances, escorts, escrow refunds, historical grants and binds through occupation', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player(), ally = await s.player();
    await military(s, a);
    const bodyId = await s.planet(b);
    const peoples = { forged: { children: 0, actives: 600, seniors: 0 }, vess: { children: 0, actives: 900, seniors: 0 } };
    await pool.query('UPDATE bodies SET free_colonizer_granted=true,peoples=$2 WHERE id=$1', [bodyId, peoples]);
    const governor = await s.npc(b, bodyId, 'planet', 'merchant');
    const market = await s.building(bodyId, 'market');
    const warehouse = await s.building(bodyId, 'warehouse');
    const merchant = await s.npc(b, market, 'building', 'merchant');
    await s.stock(bodyId, 'ore', 80);
    const shipId = await s.ship(a, 'Bird', { hover: bodyId });
    const captured = await s.ship(ally, 'Reserve', { dock: bodyId, status: 'warehoused', crew: 2 });
    await pool.query(
      `UPDATE ships SET auto_trade='[{"resource":"water","belowT":1,"buyT":1}]',
        combat_posture='all',combat_retaliate=false,combat_evade=false WHERE id=$1`, [captured],
    );
    const parked = await s.ship(ally, 'Courier', { dock: bodyId, category: 'cargo' });
    const installed = await s.unit(ally, bodyId, 'turret_light', 1, true);
    await pool.query('UPDATE ground_units SET powered=false WHERE id=$1', [installed]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES ($1,$2,true)', [bodyId, ally]);
    await pool.query('INSERT INTO planet_facilities(body_id,garrison) VALUES ($1,true)', [bodyId]);
    await pool.query(
      "INSERT INTO planet_items(body_id,item_key,warehouse_id) SELECT $1,'armor_l2',$2 FROM generate_series(1,3)",
      [bodyId, warehouse],
    );
    const itemId = randomUUID();
    const listing = await s.row(
      `INSERT INTO exchange_listings(body_id,market_id,slot_index,seller_id,warehouse_id,asset_kind,asset_id,
          lot,resource,reserve_t,bond_cells,created_at)
        VALUES ($1,$2,0,$3,$4,'item',$5,$6,'ore',1,1,$7) RETURNING id`,
      [bodyId, market, b, warehouse, itemId, JSON.stringify({ kind: 'item', id: itemId, key: 'armor_l2' }), new Date(s.now)],
    );
    await pool.query('INSERT INTO exchange_bids(listing_id,bidder_id,max_t,placed_at) VALUES ($1,$2,8,$3)',
      [listing!.id, ally, new Date(s.now)]);
    await s.planet(b, { dx: 25 });
    await s.order(a, { action: 'occupy', shipId, bodyId });
    const hold = await s.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]);
    expect(hold!.due_at.getTime()).toBe(s.now + gameHoursMs(24));
    expect((await s.row('SELECT status FROM ships WHERE id=$1', [shipId]))?.status).toBe('docked');
    const edge = await s.edge('combat_operation', { id: hold!.id });
    await s.apply(edge);
    expect(await s.row('SELECT * FROM bodies WHERE id=$1', [bodyId])).toMatchObject({
      owner_id: a, free_colonizer_granted: true, population: 5000, peoples,
    });
    expect(await s.count('SELECT id FROM npcs WHERE id=ANY($1::uuid[]) AND owner_id=$2', [[governor,merchant],a])).toBe(2);
    expect(await s.row('SELECT owner_id,building_id FROM npcs WHERE id=$1', [merchant]))
      .toEqual({ owner_id: a, building_id: market });
    expect(await s.count('SELECT id FROM npcs WHERE bound_host_id=$1 AND owner_id=$2', [captured,a])).toBe(2);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [captured])).toMatchObject({
      owner_id:a, auto_trade:[], combat_posture:'respond', combat_priority:'focus', combat_retaliate:true, combat_evade:true,
    });
    expect((await s.row('SELECT owner_id FROM ships WHERE id=$1', [parked]))?.owner_id).toBe(ally);
    expect((await s.row('SELECT owner_id FROM ground_units WHERE id=$1', [installed]))?.owner_id).toBe(a);
    expect(await s.count('SELECT * FROM planet_permits WHERE body_id=$1', [bodyId])).toBe(0);
    expect((await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'", [bodyId]))?.amount_t).toBeCloseTo(20);
    expect((await s.row("SELECT tons FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='plunder' AND resource='ore'", [bodyId,b]))?.tons).toBeCloseTo(60);
    expect((await s.row("SELECT tons FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='refund'", [bodyId,ally]))?.tons).toBeCloseTo(8);
    expect((await s.row('SELECT status FROM exchange_listings WHERE id=$1', [listing!.id]))?.status).toBe('void');
    const stored = await s.count('SELECT id FROM planet_items WHERE body_id=$1', [bodyId]);
    const claims = await s.count('SELECT id FROM exchange_claims WHERE body_id=$1 AND item_id IS NOT NULL', [bodyId]);
    expect(stored! + claims!).toBe(4);
    expect(stored).toBeLessThanOrEqual(1);
  });
});
