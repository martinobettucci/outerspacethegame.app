/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** A continuation of the paid occupation career. No hull, trade, movement,
 * title, descent, alert or historical event is written directly. */
import { HULLS, MIN_CREW, POD_MIN_ACCOUNT_AGE_DAYS, TRADES, rollSize, type ResourceId, type TradeTargets } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { combatBoard } from '../services/combatIntel.js';
import { fabricateGear, installGear } from '../services/gear.js';
import { groundCommand } from '../services/groundCommands.js';
import { surveyed } from '../services/groundAccess.js';
import { groundDesk, groundReadings } from '../services/groundReadings.js';
import { orderTrades } from '../services/mixedColony.js';
import { placeBuilding } from '../services/planets.js';
import { openPod, podDay, podPricing } from '../services/pods.js';
import {
  anchorTransferFuel, assignCrew, buildProbe, buildShip, fleet, landShip, moveShip, provisionShip, refuelShip,
  retrieveShip, scoopProbeFuel, warehouseShip,
} from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { groundCruise, groundDeskCourse, groundTank, groundDrill, groundSchool, groundCall, leafletCourse } from './groundCourse.js';
import { awaitQuay, crewService, Settlement, type IndustryHost } from './proofIndustry.js';

const timeScale = config.TIME_SCALE;
const days = (n: number) => Math.round(gameDaysToRealMs(n, timeScale));
const at = (host: IndustryHost) => ({ nowMs: host.nowMs, timeScale });

/** The combat career retains an ore mine. Only pay for the next pod when
 * the mines have delivered it, and draw the officer in the ordinary way. */
async function recruit(story: Settlement) {
  const { host, pool } = story;
  const { prices } = await podPricing(pool);
  const world = await story.world;
  const options: ResourceId[] = ['ore', 'steel_h', 'carbon', 'silicon', 'steel_l'];
  const resource = options.find(r => (world.stock[r]?.amount ?? 0) >= prices[r]) ?? 'ore';
  if (resource === 'ore') await story.produce({ ore: Math.ceil(prices.ore) + 2 });
  const result = await openPod(pool, host.playerId, { planetId: host.bodyId, resource },
    { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs });
  return result.npc.id;
}

/** Draw the diplomat while the home mines can still replenish each
 * payment. Respect the rolling daily limit. No officer is manufactured,
 * and the recruits who stay behind keep their normal personal bonds. */
export async function recruitEnvoy(story:Settlement) {
  const { host,pool } = story;
  const opens = host.registeredAtMs + days(POD_MIN_ACCOUNT_AGE_DAYS);
  if (host.nowMs < opens) await story.pass(opens-host.nowMs);
  while (host.nowMs < story.end) {
    const day = await podDay(pool,host.playerId,host.nowMs);
    if (!day.left && day.freeInMs != null) {
      await story.pass(day.freeInMs+1);
      continue;
    }
    const { prices } = await podPricing(pool);
    const goods:ResourceId[] = ['ore','silicon','carbon'];
    const resource = goods.sort((a,b) => prices[a]-prices[b])[0]!;
    if (((await story.world).stock[resource]?.amount ?? 0) < prices[resource] + 45) {
      await story.produce({ [resource]:Math.ceil(prices[resource])+50 });
      continue;
    }
    const {npc} = await openPod(pool,host.playerId,{planetId:host.bodyId,resource},
      {universeSeed:config.UNIVERSE_SEED,nowMs:host.nowMs});
    if (npc.role === 'diplomat') return npc.id;
  }
  throw Error('No diplomat recruited before the crossing.');
}

export async function prepareGroundFleet(pool: pg.Pool, host: IndustryHost, end: number, desk = false, envoyId?:string) {
  const { playerId, bodyId, spawn } = host;
  const story = new Settlement(pool, host, 'combat', end, 'Ground convoy');
  await orderTrades(pool, playerId, bodyId, groundSchool.velix, host.nowMs);
  // A pad has no tile and can always reach the grade of a tanker.
  await placeBuilding(pool, playerId, bodyId, 'probe_pad', null, at(host));
  await story.finished();
  for (const level of [1, 2]) await story.upgrade(b => b.key === 'probe_pad' && b.level === level);
  await crewService(pool, host, 'shipyard');
  for (const order of [
    { category: 'combat', size: 'm', name: 'Comet Watch' },
    { category: 'civil', size: 's', name: 'Morning Ferry' },
    ...(desk ? [{ category: 'civil', size: 's', name: 'Evening Ferry' } as const] : []),
  ] as const) {
    const keel = await buildShip(pool, playerId, bodyId, order, at(host));
    await host.tick(+keel.completesAt);
  }
  const ships = await fleet(pool, playerId, host.nowMs);
  const actor = ships.find(s => s.name === 'Comet Watch');
  const civil = ships.find(s => s.name === 'Morning Ferry');
  const second = desk ? ships.find(s => s.name === 'Evening Ferry') : undefined;
  if (actor?.status !== 'docked' || civil?.status !== 'docked' || (desk && second?.status !== 'docked'))
    throw Error('All convoy berths must be ready.');
  for (const ferry of second ? [civil,second] : [civil]) {
    const kit = await fabricateGear(pool, playerId, bodyId, groundTank, at(host));
    await host.tick(+kit.completesAt);
    await warehouseShip(pool, playerId, ferry.id, at(host));
    const fit = await installGear(pool, playerId, ferry.id, groundTank, at(host));
    await host.tick(+fit.completesAt);
    const berth = await retrieveShip(pool, playerId, ferry.id, at(host));
    await host.tick(+berth.readyAt);
  }
  await story.produce({ ore: 230 });
  await crewService(pool, host, 'probe_pad');
  const { probeId } = await buildProbe(pool, playerId, bodyId, { ...at(host), level: 3 });
  await assignCrew(pool, playerId, civil.id, spawn.pilotNpcId, at(host));
  for (let i = 0; i < MIN_CREW.m; i++)
    await assignCrew(pool, playerId, actor.id, i===0 && envoyId ? envoyId : await recruit(story), at(host));
  if (second) await assignCrew(pool, playerId, second.id, await recruit(story), at(host));
  await refuelShip(pool, playerId, actor.id, at(host));
  await refuelShip(pool, playerId, civil.id, at(host));
  await provisionShip(pool, playerId, actor.id, at(host));
  await crewService(pool, host, 'spaceport');
  await awaitQuay(pool, host, civil.id);
  if (second) {
    await awaitQuay(pool, host, second.id);
    await crewService(pool, host, 'telescope');
  }
  return { actorId: actor.id, shipId: civil.id, reliefId:second?.id, probeId, leaflet:!!envoyId };
}

async function embark(pool: pg.Pool, host: IndustryHost, shipId:string, trades:TradeTargets) {
  const { playerId, bodyId } = host;
  const review = await groundCommand(pool, playerId, { action: 'review',
    draft: { kind: 'load', shipId, bodyId, trades } }, host.nowMs);
  if (!('reviewId' in review)) throw Error('Missing departure review.');
  const result = await groundCommand(pool, playerId, { action: 'confirm', shipId, reviewId: review.reviewId }, host.nowMs);
  if (!('partyId' in result) || !result.partyId) throw Error('No party embarked.');
  await provisionShip(pool, playerId, shipId, at(host));
  return result.partyId;
}

/** Both histories have finished taking turns. Only the common clock can
 * advance them from here. Leave the first order to the captain on a desk
 * visit. Otherwise reach the first posting or the surrender window. */
export async function takeGround(pool: pg.Pool, clock: IndustryHost, host: IndustryHost, target: string,
  { actorId, shipId, probeId, reliefId, leaflet }: Awaited<ReturnType<typeof prepareGroundFleet>>) {
  const { playerId, bodyId } = host;
  const here = await host.detail();
  const sky = await visibleBodies(pool, playerId);
  const rysh = sky.find(b => b.id === target);
  const star = sky.find(b => b.id === host.spawn.starId);
  if (!rysh || !star) throw Error('The crossing needs Rysh and the home star in sight.');
  const pc = Math.hypot(rysh.x - here.x, rysh.y - here.y);
  const { station, meeting, units } = groundCruise(here, star);
  if (!reliefId && !leaflet) await groundCommand(pool, clock.playerId, { action: 'standing', bodyId: target, version: 0,
    instructions: { call: groundCall, priority: [], leaflet: 'refuse' } }, host.nowMs);

  // The host's turn scheduler has closed. Use the common clock at the
  // quay too, even if a change in staffing has just added a wait.
  const port = { ...host, get nowMs() { return clock.nowMs; }, tick:clock.tick };
  async function fill(id:string, amount:number) {
    const outward = await moveShip(pool, playerId, probeId, station, at(host));
    await clock.tick(+outward.arrivesAt);
    await scoopProbeFuel(pool, playerId, probeId, at(host));
    const probe = await moveShip(pool, playerId, probeId, meeting, at(host));
    await clock.tick(+probe.arrivesAt);
    await provisionShip(pool, playerId, id, at(host));
    const out = await moveShip(pool, playerId, id, meeting, at(host));
    await clock.tick(+out.arrivesAt);
    const transfer = await anchorTransferFuel(pool, playerId, probeId, { toShipId:id, units:amount, ...at(host) });
    await clock.tick(+transfer.endsAt);
    const back = await moveShip(pool, playerId, id, { bodyId }, at(host));
    await clock.tick(+back.arrivesAt);
    await landShip(pool, playerId, id, at(host));
    await awaitQuay(pool, port, id);
  }
  await fill(shipId,reliefId ? groundDeskCourse.units[0] : units);
  if (reliefId) {
    await fill(reliefId,groundDeskCourse.units[1]);
    await clock.tick(Date.now());
    await embark(pool,host,reliefId,groundDeskCourse.relief);
    await crewService(pool, port, 'telescope');
    const c = await pool.connect();
    try {
      const desk = await groundDesk(c,playerId,host.nowMs);
      const carrier = desk.carriers.find(s => s.shipId === shipId);
      const home = desk.worlds.find(w => w.bodyId === bodyId);
      const { first } = groundDeskCourse;
      if (!home || !carrier || carrier.manifest || carrier.quayOpensAt || carrier.bodyId !== bodyId ||
          Math.min(home.portLimit ?? 0,carrier.capacity) < rollSize(first) ||
          TRADES.some(k => home.available[k] < first[k])) throw Error('No first party ready at Velix.');
      const contacts = await surveyed(c,playerId,target,rysh,false,host.nowMs);
      if (contacts.length < 2) throw Error('The Velix telescope cannot name two sites on Rysh.');
      const meals = (await port.detail()).stock.food_3;
      if (!meals || meals.amount + 14 * Math.min(0,meals.ratePerDay) < 0) throw Error('Velix needs two weeks of meals for the visit.');
    } finally { c.release(); }
    await moveShip(pool,playerId,actorId,{bodyId:target},at(host));
    await moveShip(pool,playerId,reliefId,{bodyId:target},at(host));
    console.info(JSON.stringify({stage:'ground desk',pc,first:groundDeskCourse.first}));
    return;
  }

  const hours = leaflet ? leafletCourse.approachHours : 1.5;
  await clock.tick(Date.now() - days(pc / HULLS.combat_m.speedPcPerDay + hours / 24));
  const partyId = await embark(pool,host,shipId,leaflet ? leafletCourse.party : groundDrill);
  const watch = await moveShip(pool, playerId, actorId, { bodyId: target }, at(host));
  const ferry = await moveShip(pool, playerId, shipId, { bodyId: target }, at(host));
  await clock.tick(Math.max(+watch.arrivesAt, +ferry.arrivesAt));
  const attack = await groundCommand(pool, playerId, { action: 'land', bodyId: target,
    actorId, shipId, partyId, priority: [] }, host.nowMs);
  if (!('operationId' in attack) || !attack.operationId) throw Error('No ground operation.');
  await clock.tick(Date.now());
  const c = await pool.connect();
  try {
    for (const owner of [playerId, clock.playerId]) {
      const [front] = await groundReadings(c, owner, host.nowMs, attack.operationId);
      const board = await combatBoard(c, owner, host.nowMs);
      if (front?.phase !== 'fighting' || front.hour < 1 || board.groundAlert?.incident !== attack.operationId)
        throw Error('Expected both private readings and alerts from the live operation on Rysh.');
      if (leaflet && (front.side==='attack' ? front.leaflet?.phase!=='ready' : !!front.leaflet))
        throw Error('Only the diplomat should have the surrender order at Rysh.');
      console.info(JSON.stringify({ stage: leaflet ? 'leaflet' : 'ground', side: front.side, hour: front.hour, pc, phase: front.phase }));
    }
  } finally { c.release(); }
}
