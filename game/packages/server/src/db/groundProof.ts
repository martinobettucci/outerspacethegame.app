/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** A continuation of the paid occupation career. No hull, trade, movement,
 * title, descent, alert or historical event is written directly. */
import { HULLS, MIN_CREW, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { combatBoard } from '../services/combatIntel.js';
import { fabricateGear, installGear } from '../services/gear.js';
import { groundCommand } from '../services/groundCommands.js';
import { groundReadings } from '../services/groundReadings.js';
import { orderTrades } from '../services/mixedColony.js';
import { placeBuilding } from '../services/planets.js';
import { openPod, podPricing } from '../services/pods.js';
import {
  anchorTransferFuel, assignCrew, buildProbe, buildShip, fleet, landShip, moveShip, provisionShip, refuelShip,
  retrieveShip, scoopProbeFuel, warehouseShip,
} from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { groundCruise, groundTank, groundDrill, groundSchool, groundCall } from './groundCourse.js';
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

export async function prepareGroundFleet(pool: pg.Pool, host: IndustryHost, end: number) {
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
  ] as const) {
    const keel = await buildShip(pool, playerId, bodyId, order, at(host));
    await host.tick(+keel.completesAt);
  }
  const ships = await fleet(pool, playerId, host.nowMs);
  const actor = ships.find(s => s.name === 'Comet Watch');
  const civil = ships.find(s => s.name === 'Morning Ferry');
  if (actor?.status !== 'docked' || civil?.status !== 'docked') throw Error('Both berths must be ready.');
  const kit = await fabricateGear(pool, playerId, bodyId, groundTank, at(host));
  await host.tick(+kit.completesAt);
  await warehouseShip(pool, playerId, civil.id, at(host));
  const fit = await installGear(pool, playerId, civil.id, groundTank, at(host));
  await host.tick(+fit.completesAt);
  const berth = await retrieveShip(pool, playerId, civil.id, at(host));
  await host.tick(+berth.readyAt);
  await story.produce({ ore: 230 });
  await crewService(pool, host, 'probe_pad');
  const { probeId } = await buildProbe(pool, playerId, bodyId, { ...at(host), level: 3 });
  await assignCrew(pool, playerId, civil.id, spawn.pilotNpcId, at(host));
  for (let i = 0; i < MIN_CREW.m; i++)
    await assignCrew(pool, playerId, actor.id, await recruit(story), at(host));
  await refuelShip(pool, playerId, actor.id, at(host));
  await refuelShip(pool, playerId, civil.id, at(host));
  await provisionShip(pool, playerId, actor.id, at(host));
  await crewService(pool, host, 'spaceport');
  await awaitQuay(pool, host, civil.id);
  return { actorId: actor.id, shipId: civil.id, probeId };
}

/** Both histories have finished taking turns. Only the common clock can
 * advance them from here. End after the first hour of the same assault. */
export async function takeGround(pool: pg.Pool, clock: IndustryHost, host: IndustryHost, target: string,
  { actorId, shipId, probeId }: Awaited<ReturnType<typeof prepareGroundFleet>>) {
  const { playerId, bodyId } = host;
  const here = await host.detail();
  const sky = await visibleBodies(pool, playerId);
  const rysh = sky.find(b => b.id === target);
  const star = sky.find(b => b.id === host.spawn.starId);
  if (!rysh || !star) throw Error('The crossing needs Rysh and the home star in sight.');
  const pc = Math.hypot(rysh.x - here.x, rysh.y - here.y);
  const { station, meeting, units } = groundCruise(here, star);
  await groundCommand(pool, clock.playerId, { action: 'standing', bodyId: target, version: 0,
    instructions: { call: groundCall, priority: [], leaflet: 'refuse' } }, host.nowMs);
  const outward = await moveShip(pool, playerId, probeId, station, at(host));
  await clock.tick(+outward.arrivesAt);
  await scoopProbeFuel(pool, playerId, probeId, at(host));
  const probe = await moveShip(pool, playerId, probeId, meeting, at(host));
  await clock.tick(+probe.arrivesAt);
  await provisionShip(pool, playerId, shipId, at(host));
  const out = await moveShip(pool, playerId, shipId, meeting, at(host));
  await clock.tick(+out.arrivesAt);
  const transfer = await anchorTransferFuel(pool, playerId, probeId, { toShipId: shipId, units, ...at(host) });
  await clock.tick(+transfer.endsAt);
  const back = await moveShip(pool, playerId, shipId, { bodyId }, at(host));
  await clock.tick(+back.arrivesAt);
  await landShip(pool, playerId, shipId, at(host));
  await awaitQuay(pool, host, shipId);

  // Even the slowest drive arrives with time for the descent and one hour.
  await clock.tick(Date.now() - days(pc / HULLS.combat_m.speedPcPerDay + 1.5 / 24));
  const review = await groundCommand(pool, playerId, { action: 'review',
    draft: { kind: 'load', shipId, bodyId, trades: groundDrill } }, host.nowMs);
  if (!('reviewId' in review)) throw Error('Missing departure review.');
  const loaded = await groundCommand(pool, playerId, { action: 'confirm', shipId, reviewId: review.reviewId }, host.nowMs);
  if (!('partyId' in loaded) || !loaded.partyId) throw Error('No party embarked.');
  await provisionShip(pool, playerId, shipId, at(host));
  const watch = await moveShip(pool, playerId, actorId, { bodyId: target }, at(host));
  const ferry = await moveShip(pool, playerId, shipId, { bodyId: target }, at(host));
  await clock.tick(Math.max(+watch.arrivesAt, +ferry.arrivesAt));
  const attack = await groundCommand(pool, playerId, { action: 'land', bodyId: target,
    actorId, shipId, partyId: loaded.partyId, priority: [] }, host.nowMs);
  if (!('operationId' in attack) || !attack.operationId) throw Error('No ground operation.');
  await clock.tick(Date.now());
  const c = await pool.connect();
  try {
    for (const owner of [playerId, clock.playerId]) {
      const [front] = await groundReadings(c, owner, host.nowMs, attack.operationId);
      const board = await combatBoard(c, owner, host.nowMs);
      if (front?.phase !== 'fighting' || front.hour < 1 || board.groundAlert?.incident !== attack.operationId)
        throw Error('Expected both private readings and alerts from the live operation on Rysh.');
      console.info(JSON.stringify({ stage: 'ground', side: front.side, hour: front.hour, pc, phase: front.phase }));
    }
  } finally { c.release(); }
}
