/** @spec docs/BACKLOG.md#O4-23 | docs/DAT.md §14.166 | docs/SCHEMA.md §155
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.146 */
import { expect } from 'vitest';
import type pg from 'pg';
import { tradeCounts, type GroundOrder, type GroundReply, type GroundRequest, type PartyReview } from '@atg/shared';
import { config } from '../../src/config.js';
import { groundCommand } from '../../src/services/groundCommands.js';
import { moveShip } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';

export const ordered = (count: number, priority: string[] = []): GroundOrder =>
  ({call:tradeCounts({soldier:count},count),priority,leaflet:'refuse'});

export function review(reply: GroundReply): PartyReview {
  if (!('reviewId' in reply)) throw new Error('Review expected');
  return reply;
}
export function accepted(reply: GroundReply) {
  if (!('accepted' in reply)) throw new Error('Order expected');
  return reply;
}

/** One isolated theatre per example. Coordinates, supplies and the watch
 * permit an actual flight. No party, war or combat state is pre-inserted. */
export async function district(pool: pg.Pool, bare = false) {
  const s = new CombatSite(pool), a = await s.player('South'), b = await s.player('North');
  const bodyId = await s.planet(b);
  const spare = await s.planet(b,{dx:20});
  const base = await s.planet(a,{dx:-1});
  await s.npc(a,base);
  const authority = await s.building(base,'military_district',2);
  await s.building(base,'spaceport',2);
  const post = bare ? '' : await s.building(bodyId,'depot');
  for (const world of [base,bodyId]) {
    await pool.query(`UPDATE bodies SET trades=$2,peoples=$3 WHERE id=$1`,
      [world,{active:{soldier:700,medic:40,engineer:40}}, {vess:{actives:900},forged:{actives:900}}]);
    for (const k of ['water','food_1','food_2','oxygen','fuel_cells']) await s.stock(world,k,5000);
  }
  await s.stock(bodyId,'gold',123.456);
  const actorId = await s.ship(a,'Bridge',{hover:bodyId});
  const civil = async (name = 'Dawn') => {
    const id = await s.ship(a,name,{category:'civil',dock:base,crew:3,dx:-1});
    await pool.query(`UPDATE ships SET upgrades='{"armor":2}',survival=$2 WHERE id=$1`,
      [id,{water:60,oxygen:60,food_1:60,food_2:60,cells:60}]);
    return id;
  };
  const shipId = await civil();
  const order = (request: GroundRequest, at=s.now, who=a) => groundCommand(pool,who,request,at);
  const draft = (ship=shipId, n=120, operationId?:string) =>
    ({kind:'load' as const,shipId:ship,bodyId:base,trades:ordered(n).call,operationId});
  const load = async (ship=shipId, n=120, operationId?:string, at=s.now) => {
    const r = review(await order({action:'review',draft:draft(ship,n,operationId)},at));
    return accepted(await order({action:'confirm',shipId:ship,reviewId:r.reviewId},at)).partyId!;
  };
  const fly = async (ship=shipId, at=s.now) => {
    await moveShip(pool,a,ship,{bodyId},{nowMs:at,timeScale:config.TIME_SCALE});
    const edge = await s.edge('ship_arrival',{shipId:ship});
    await s.apply(edge);
    return edge.dueAt.getTime();
  };
  const start = async () => {
    const partyId = await load();
    const at = await fly();
    const operationId = accepted(await order({action:'land',shipId,actorId,bodyId,partyId,priority:[]},at)).operationId!;
    return { operationId, at, partyId };
  };
  const first = async (live=false) => {
    const {operationId:id,at} = await start();
    if (live) await order({action:'defend',operationId:id,version:0,instructions:ordered(0)},at,b);
    const landing = await s.edge('ground_descent',{id});
    await s.apply(landing);
    expect(await s.row('SELECT phase FROM ground_operations WHERE id=$1',[id])).toMatchObject({phase:'fighting'});
    return {id,touch:landing.dueAt.getTime()};
  };
  const state = (id: string) => s.row('SELECT * FROM ground_operations WHERE id=$1',[id]);
  const ship = (id=shipId) => s.row('SELECT * FROM ships WHERE id=$1',[id]);
  const census = (id=bodyId) => s.row('SELECT owner_id,population,peoples,trades,pop_as_of FROM bodies WHERE id=$1',[id]);
  return { s,a,b,bodyId,spare,base,shipId,actorId,authority,post,order,load,draft,fly,start,first,civil,state,ship,census };
}
export type District = Awaited<ReturnType<typeof district>>;
