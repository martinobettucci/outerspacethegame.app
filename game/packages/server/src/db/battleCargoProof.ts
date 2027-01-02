/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { config } from '../config.js';
import { activeForeignAssets, foreignCraft } from '../gen/spawn.js';
import { combatCommand } from '../services/combatOrders.js';
import { combatBoard } from '../services/combatIntel.js';
import { placeBuilding } from '../services/planets.js';
import { registerPlayer } from '../services/players.js';
import {
  assignCrew, buildShip, fleet, moveShip, provisionShip, refuelShip, setFleePolicy,
  transferCargo, undockShip, warehouseShip,
} from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { plannedEnd } from './finishWorks.js';
import { nearbyMeridian } from './meetingPair.js';
import { awaitArrival, LOCAL_CAREER_PASSWORD, seedIndustry } from './proofIndustry.js';

/** Three independent captains. Stop before the first shot. No field,
 * casualty, war, report or salvage is seeded. The two visitors see the
 * same destination through telescopes they each pay for. */
export async function seedBattleCargo(pool: pg.Pool) {
  const scale = config.TIME_SCALE;
  const end = Date.now();
  const host = await seedIndustry(pool, 'flight', end - gameDaysToRealMs(12, scale), 'returning-local');
  const at = () => ({ nowMs: host.nowMs, timeScale: scale });
  const register = (email: string, displayName: string) => registerPlayer(pool, {
    email, displayName, politics: 'civic', password: LOCAL_CAREER_PASSWORD,
    universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, host.nowMs);
  // The visitor of the raider stage comes here empty. A different
  // captain brings two full boxes. Use the same short trip as the
  // meeting career to leave enough fuel for a loaded approach.
  const visitor = await register('freight-87@atg.local', 'Sillage');
  const c = await pool.connect();
  let email: string;
  try {
    const next = randomUUID();
    const worlds = await activeForeignAssets(c, next);
    const ships = await foreignCraft(c, next);
    const { rows } = await c.query("SELECT x, y, r_nova FROM bodies WHERE body_type='star'");
    email = (await nearbyMeridian(config.UNIVERSE_SEED, host.spawn.pocketCenter, worlds, ships, rows)).email;
  } finally { c.release(); }
  const hauler = await register(email, 'Outbound');
  const { playerId, bodyId, spawn } = host;
  await warehouseShip(pool, playerId, spawn.cargoShipId, at());
  const fighter = await buildShip(pool, playerId, bodyId, { category: 'combat', size: 's', name: 'Grapnel' }, at());
  let ready = +fighter.completesAt;
  for (const captain of [hauler, visitor]) {
    const glass = await placeBuilding(pool, captain.playerId, captain.spawn.starterPlanetId, 'telescope', 0, at());
    ready = Math.max(ready, plannedEnd(glass));
  }
  await host.tick(ready);
  // The homeward alarm and the standing combat withdrawal are separate
  // orders. Only the loaded captain chooses to hold through the volleys.
  await combatCommand(pool, hauler.playerId, {
    action: 'policy', shipId: hauler.spawn.cargoShipId, posture: 'hold', priority: 'focus',
    retaliate: false, evade: false,
  }, host.nowMs);
  for (const resource of ['ore', 'carbon'] as const)
    await transferCargo(pool, hauler.playerId, hauler.spawn.cargoShipId, { resource, tons: 1, direction: 'load' }, at());
  for (const captain of [hauler, visitor]) {
    const ship = captain.spawn.cargoShipId;
    if (!(await visibleBodies(pool, captain.playerId)).some(b => b.id === bodyId))
      throw Error('The visitor cannot see the destination.');
    await setFleePolicy(pool, captain.playerId, ship, false);
    await moveShip(pool, captain.playerId, ship, { bodyId }, at());
  }
  for (const captain of [hauler, visitor]) await awaitArrival(pool, host, captain.spawn.cargoShipId);
  await host.tick(Math.max(host.nowMs, end));
  const gun = (await fleet(pool, playerId)).find(s => s.name === 'Grapnel');
  if (gun?.status !== 'docked') throw Error('The fighter is missing at the port.');
  await assignCrew(pool, playerId, gun.id, spawn.pilotNpcId);
  await refuelShip(pool, playerId, gun.id);
  await provisionShip(pool, playerId, gun.id);
  await undockShip(pool, playerId, gun.id);
  const scope = await combatBoard(pool, playerId);
  const target = scope.contacts.find(s => s.id === hauler.spawn.cargoShipId);
  const policy = (await combatBoard(pool, hauler.playerId)).ships.find(s => s.id === hauler.spawn.cargoShipId);
  const cargo = (await fleet(pool, hauler.playerId)).find(s => s.id === hauler.spawn.cargoShipId);
  const free = (await fleet(pool, visitor.playerId)).find(s => s.id === visitor.spawn.cargoShipId);
  if (!scope.ships.find(s => s.id === gun.id)?.stats.canFire || !target || target.protected || policy?.evade !== false ||
      cargo?.hoverBodyId !== bodyId || cargo.cargo.ore !== 1 || cargo.cargo.carbon !== 1 ||
      free?.hoverBodyId !== bodyId || free.status !== 'hovering' || free.junkCollector || !free.containers ||
      Object.keys(free.cargo).length || free.itemCargo.length)
    throw Error('The two freighters and the gun must be ready above the port.');
}
