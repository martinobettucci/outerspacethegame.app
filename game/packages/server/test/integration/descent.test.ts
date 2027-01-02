/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O4-21 | docs/COMBAT.md §§1,5,29.2,29.6 | docs/DAT.md §14.138 */
import { COMBAT, junkCellOf } from '@atg/shared';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { combatBoard } from '../../src/services/combatIntel.js';
import { combatReports } from '../../src/services/combatReports.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function approach(armour = true, hp = 180) {
  const s = new CombatSite(pool);
  const a = await s.player(), b = await s.player();
  const bodyId = await s.planet(b);
  const spare = await s.planet(b, {dx:20});
  const base = await s.planet(a, {dx:-25});
  await s.npc(a, base);
  await s.building(base, 'military_district', 2);
  const shipId = await s.ship(a, 'Bird', {hover:bodyId, hp, cargo:{ore:3}});
  if (armour) await pool.query(`UPDATE ships SET upgrades='{"armor":2}' WHERE id=$1`, [shipId]);
  const order = {action:'occupy' as const, bodyId, shipId};
  const submit = () => s.order(a, order);
  const hold = () => s.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]);
  const edge = (landing:string) => s.edge('combat_operation', {landing});
  return {s,a,b,bodyId,spare,shipId,submit,hold,order,edge};
}

it('masks a hidden gun on review and acceptance, and turns back without preparation only at the edge', async () => {
  const {s,a,b,bodyId,submit,hold,edge,shipId} = await approach(false);
  const before = await combatBoard(pool,a,s.now);
  await s.unit(b,bodyId,'tank_ground',1,true);
  const after = await combatBoard(pool,a,s.now);
  expect(after.targets).toEqual(before.targets);
  expect(after.ships).toEqual(before.ships);
  expect(await submit()).toBeUndefined();
  const op = (await hold())!;
  expect(op.kind).toBe('occupy');
  expect(JSON.stringify(await combatReports(pool,a))).not.toContain('tank');
  await edge(op.id);
  expect(await hold()).toBeUndefined();
  expect(await s.row('SELECT status,hull_hp FROM ships WHERE id=$1',[shipId]))
    .toMatchObject({status:'hovering', hull_hp:180});
});

it('fires only in band, projects the replay once, and blocks transfer while the screen remains', async () => {
  const {s,a,b,bodyId,submit,hold,edge,shipId} = await approach();
  const gun = await s.unit(b,bodyId,'tank_ground',1,true);
  await submit();
  const op = (await hold())!;
  expect(await s.row('SELECT 1 FROM hostilities WHERE $1 IN (player_a,player_b)',[a])).toBeDefined();
  await edge(op.id);
  expect((await combatReports(pool,a)).some(r => r.hits.length)).toBe(false);
  const shot = await edge(op.id);
  await s.apply(shot);
  await edge(op.id);
  const attack = (await combatReports(pool,a)).filter(r => r.hits.length);
  expect(attack).toHaveLength(2);
  expect(attack[0]!.hits[0]!.replay?.from).toEqual({kind:'screen'});
  expect(JSON.stringify(attack)).not.toContain(gun);
  const defense = (await combatReports(pool,b)).find(r => r.hits.length);
  expect(defense!.hits[0]!.replay?.from).toMatchObject({kind:'unit',ownId:gun});
  expect(await s.row('SELECT status FROM ships WHERE id=$1',[shipId])).toMatchObject({status:'docked'});
  await s.edge('combat_operation',{id:op.id});
  expect(await s.row('SELECT owner_id FROM bodies WHERE id=$1',[bodyId])).toMatchObject({owner_id:b});
});

it('loses crew and reservation on lethal fire and reports the loose share once', async () => {
  const {s,a,b,bodyId,submit,hold,edge,shipId} = await approach(true,10);
  await s.npc(a,shipId,'ship','pilot');
  await s.npc(a,shipId,'ship','scientist');
  await s.unit(b,bodyId,'turret_light',1,true);
  await submit();
  await edge((await hold())!.id);
  expect(await s.count('SELECT id FROM ships WHERE id=$1',[shipId])).toBe(0);
  expect(await s.count('SELECT id FROM npcs WHERE bound_host_id=$1',[shipId])).toBe(0);
  expect(await hold()).toBeUndefined();
  const field = await s.row('SELECT floating FROM junk_fields WHERE cell_x=$1 AND cell_y=$2',
    [junkCellOf(s.x), junkCellOf(s.y)]);
  expect(field?.floating).toEqual({ ore: 3 * COMBAT.cargoSurvival });
  for (const player of [a,b]) {
    const losses = (await combatReports(pool,player)).filter(r => r.kind === 'lost');
    expect(losses.flatMap(r => r.hits.map(hit => hit.floating))).toEqual([field?.floating]);
  }
});

it('serialises competing landings at one port', async () => {
  const {s,a,b,bodyId,submit,order} = await approach();
  await s.unit(b,bodyId,'turret_light',1,true);
  const second = await s.ship(a,'Second',{hover:bodyId});
  const results = await Promise.allSettled([submit(),s.order(a,{...order,shipId:second})]);
  expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.find(r => r.status === 'rejected')).toMatchObject({reason:{code:'not_available'}});
});

it.each(['withdraw','peace','title','grace','sanctuary'] as const)('stops before the next shot on %s', async change => {
  const {s,a,b,bodyId,submit,hold,edge} = await approach();
  await s.unit(b,bodyId,'tank_ground',1,true);
  await submit();
  const op = (await hold())!;
  await edge(op.id);
  if (change === 'sanctuary') {
    await s.building(bodyId,'diplomatic_district',3);
    await s.npc(b,bodyId,'planet','diplomat');
  }
  if (change === 'withdraw') await s.order(a,{action:'cancel',operationId:op.id});
  if (change === 'peace') await pool.query('DELETE FROM hostilities WHERE $1 IN (player_a,player_b)',[a]);
  if (change === 'title') {
    // The garrison follows the title, as in a real transfer.
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[bodyId,a]);
    await pool.query('UPDATE ground_units SET owner_id=$2 WHERE body_id=$1',[bodyId,a]);
  }
  if (change === 'grace') await pool.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1',[bodyId,new Date(s.now)]);
  await edge(op.id);
  expect(await hold()).toBeUndefined();
  expect((await combatReports(pool,a)).some(r => r.hits.length)).toBe(false);
});

it('refuses the last planet even if it was not a starter', async () => {
  const {spare,submit} = await approach();
  await pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1',[spare]);
  await expect(submit()).rejects.toThrow(/last planet/);
});

it('refuses a pending truce rather than revoking it', async () => {
  const {a,b,submit} = await approach();
  await pool.query(`INSERT INTO hostilities(player_a,player_b,begun_at,truce_by)
    VALUES (least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid),now(),$2)`,[a,b]);
  await expect(submit()).rejects.toThrow(/truce/);
});

it.each(['foreign','size','fuel','crew','hover'] as const)('checks %s on the direct command', async change => {
  const {s,a,b,bodyId,order} = await approach();
  const shipId = await s.ship(change === 'foreign' ? b : a, 'Other', {
    size:change === 'size' ? 's' : 'm', hover:change === 'hover' ? undefined : bodyId,
    fuel:change === 'fuel' ? 0 : 50, crew:change === 'crew' ? 0 : 3,
  });
  const reason = {foreign:/under your command/,size:/medium/,fuel:/fuel/,crew:/crew/,hover:/hover/i};
  await expect(s.order(a,{...order,shipId})).rejects.toThrow(reason[change]);
});

it('refuses a sanctuary even when fully prepared', async () => {
  const {s,b,bodyId,submit} = await approach();
  await s.building(bodyId,'diplomatic_district',3);
  await s.npc(b,bodyId,'planet','diplomat');
  await expect(submit()).rejects.toThrow(/Sanctuary/);
});

it('refuses an active siege even on a different hull', async () => {
  const {s,a,b,bodyId,submit} = await approach();
  await s.unit(b,bodyId,'turret_light',1,true);
  const ship = await s.ship(a,'Escort',{hover:bodyId});
  await s.order(a,{action:'raid',bodyId,shipIds:[ship]});
  await expect(submit()).rejects.toThrow(/siege/);
});

it('uses only a recent own raid at the target and never adds a hover shot under cover', async () => {
  const {s,a,b,bodyId,shipId,hold,edge} = await approach(false);
  const escort = await s.ship(a,'Escort',{hover:bodyId});
  await s.unit(b,bodyId,'turret_light',1,true);
  await s.unit(b,bodyId,'turret_light',1,true);
  await s.order(a,{action:'raid',bodyId,shipIds:[escort]});
  const first = await s.nextRound(escort);
  const board = await combatBoard(pool,a,first.dueAt.getTime());
  expect(board.ships.find(ship => ship.id === shipId)?.descent?.cover).toBe(true);
  // End the raid without changing the observed replay or the surviving gun.
  await pool.query('DELETE FROM combat_engagements WHERE body_id=$1',[bodyId]);
  await s.order(a,{action:'occupy',bodyId,shipId},first.dueAt.getTime());
  const op = (await hold())!;
  await edge(op.id);
  expect(await s.row('SELECT hull_hp FROM ships WHERE id=$1',[shipId])).toMatchObject({hull_hp:180});
  expect(await hold()).toBeDefined();
});

it('returns an ordinary refusal for a second order on the same hull', async () => {
  const {submit} = await approach();
  await submit();
  await expect(submit()).rejects.toThrow(/committed/);
});

it('does not let a captain occupy their own colony', async () => {
  const {s,a,bodyId,submit} = await approach();
  await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[bodyId,a]);
  await expect(submit()).rejects.toThrow(/foreign/);
});

it('checks an orbital guard on the scheduled edge, before any shot', async () => {
  const {s,a,b,bodyId,submit,hold,edge} = await approach();
  await s.ship(b,'Guard',{hover:bodyId});
  await s.unit(b,bodyId,'turret_light',1,true);
  await submit();
  await edge((await hold())!.id);
  expect(await hold()).toBeUndefined();
  expect((await combatReports(pool,a)).some(r => r.hits.length)).toBe(false);
});
