/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §7/§8 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DESIGN_GUIDE.md §6/§9.2/§10/§19 */
import type pg from 'pg';
import { combatDistance, type GroundWorld } from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { combatBoard, garrisonWorld } from '../services/combatIntel.js';
import { combatCommand } from '../services/combatOrders.js';
import { registerPlayer } from '../services/players.js';
import { assignCrew, buildShip, moveShip, provisionShip, refuelShip, undockShip, warehouseShip } from '../services/ships.js';
import { bestCrew, LOCAL_CAREER_PASSWORD, seedIndustry } from './proofIndustry.js';

/** The shared career builder enforces fresh loopback development, the
 * isolated proof prefix, disabled test endpoints and historical time.
 * This module never writes game state outside normal player commands.
 * Deployment and the engagement are left to visible controls. */
export async function seedCombat(pool: pg.Pool) {
  const scale = config.TIME_SCALE;
  const day = gameDaysToRealMs(1, scale);
  const end = Date.now();
  const host = await seedIndustry(pool,'combat',end - Math.round(12 * day));
  const { playerId, bodyId, spawn } = host;
  const departure = host.nowMs;
  const visitor = await registerPlayer(pool, {
    email: 'combat-watch@atg.local', displayName: 'Vanguard', password: LOCAL_CAREER_PASSWORD,
    politics: 'industrialist', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, departure);
  const flight = await moveShip(pool, visitor.playerId, visitor.spawn.cargoShipId,
    { bodyId }, { nowMs: departure, timeScale: scale });
  if (flight.arrivesAt.getTime() > end) throw new Error('The visitor cannot reach Velix within this history.');

  const stored = await warehouseShip(pool,playerId,spawn.cargoShipId,{ nowMs: departure });
  if (!stored.crewReleased) throw new Error('The home carrier had no pilot to transfer.');
  const fighter = await buildShip(pool,playerId,bodyId,
    { category:'combat', size:'s', name:'Watchkeeper of the Eastern Approach' },
    { nowMs: departure, timeScale: scale });

  await bestCrew(pool,host,'military_district');
  const ground = () => garrisonWorld(pool,playerId,bodyId,host.nowMs);
  const key = 'turret_light';
  const site: GroundWorld = await ground();
  const card = site.cards.find((entry) => entry.key === key);
  const line = site.lines.find((entry) => !!entry.durationMs);
  if (!card?.available || card.missing.length || !line?.durationMs || !site.military) {
    throw new Error(`No working military line at ${site.name}. ${JSON.stringify({card, lines:site.lines, military:site.military})}`);
  }
  if (!card.unlocked) await combatCommand(pool,playerId,{ action:'unit_unlock',bodyId,key },host.nowMs);
  for (let n=0; n<2; n++) {
    await combatCommand(pool,playerId,{ action:'unit_build',bodyId,key,districtId:line.id,level:1 },host.nowMs);
  }
  const first = (await ground()).lines.find((entry) => entry.id === line.id)?.jobs[0]?.readyAt;
  if (!first || first > end || fighter.completesAt.getTime() > end) {
    throw new Error('Assembly cannot finish in the demonstration history.');
  }
  await host.tick(first);
  const prepared = (await ground()).units.find((unit) => unit.status === 'stored' && unit.key === key);
  if (!prepared) throw new Error('The first turret did not reach storage.');
  await combatCommand(pool,playerId,{ action:'unit_change',bodyId,unitId:prepared.id,direction:'install' },host.nowMs);
  await host.tick(end);

  // The actual crew assignment and launch use the current game time.
  const built = (await combatBoard(pool,playerId)).ships.find((ship) => ship.category === 'combat');
  if (!built || built.status !== 'docked') throw new Error('The paid fighter did not reach port.');
  await assignCrew(pool,playerId,built.id,spawn.pilotNpcId);
  await refuelShip(pool,playerId,built.id);
  await provisionShip(pool,playerId,built.id);
  await undockShip(pool,playerId,built.id);

  const board = await combatBoard(pool,playerId);
  const lead = board.ships.find((ship) => ship.id === built.id);
  const contact = board.contacts.find((ship) => ship.id === visitor.spawn.cargoShipId);
  const garrison = await garrisonWorld(pool,playerId,bodyId);
  if (!lead?.stats.canFire || lead.status !== 'hovering' || !contact || contact.protected ||
      combatDistance(lead,contact) > lead.stats.rangePc || !garrison.units.some((u) => u.powered) ||
      !garrison.units.some((u) => u.status === 'stored')) {
    throw new Error(`Combat career unavailable. ${JSON.stringify({
      ready:lead?.stats.canFire, status:lead?.status, visitor:contact?.status, protected:contact?.protected,
      units:garrison.units.map((unit) => [unit.status,unit.powered]),
    })}`);
  }
  console.log(JSON.stringify({
    career:'combat', host:'Battalion', visitor:'Vanguard', world:garrison.name,
    startedAt:new Date(host.registeredAtMs).toISOString(), visitorDepartedAt:new Date(departure).toISOString(),
    actualArrival:flight.arrivesAt.toISOString(), assembledAt:fighter.completesAt.toISOString(),
    observedAt:new Date(board.nowMs).toISOString(), scale,
    elapsedGameDays:+((end-host.registeredAtMs)/day).toFixed(2),
    visitorPc:+flight.distancePc.toFixed(2), visitorGameDays:+((flight.arrivesAt.getTime()-departure)/day).toFixed(3),
    visitorFuel:+flight.fuelBurned.toFixed(2), paidHull:fighter.cost, guns:garrison.units.length,
    lineHours:+(line.durationMs*scale/3_600_000).toFixed(2), crew:lead.crew,
    ready:lead.stats.canFire, attack:lead.stats.air, contactGrade:contact.tier,
  }));
}
