/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O6-83 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/OVERHAUL.md §O6.1/§O6.15 */
import type pg from 'pg';
import {
  BASE_SKY_PC,
  TELESCOPE_SCOPE_PC_PER_LEVEL,
  PROBE_SCAN_PC,
  SHIP_SCAN_PC,
} from '../services/world.js';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { fabricateGear, installGear, uninstallGear } from '../services/gear.js';
import { combatTransaction } from '../services/combatRules.js';
import { depositJunkAt, dumpCargo, visibleDerelicts, visibleJunkFields } from '../services/junk.js';
import { registerPlayer } from '../services/players.js';
import { placeBuilding } from '../services/planets.js';
import {
  moveShip,
  refuelShip,
  transferCargo,
  warehouseShip,
  retrieveShip,
  assignCrew,
  setFleePolicy,
} from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { LOCAL_CAREER_PASSWORD, Settlement, careers, beginLocalCareer } from './proofIndustry.js';

/** Light steel left in store, with some margin over the 90 T of the two
 * repair accessories (studies of 20 and 40 T, pieces of 10 and 20 T). */
const ACCESSORY_STEEL_T = 100;

/** Tonnes of debris around the lost hauler: one scoop takes them all. */
const DEBRIS_T = 2;

/** Prepare an accident at an observable midpoint between the two systems.
 * The crew spends its ordinary ration, without writing any reserve, damage,
 * equipment, waypoint, status or deadline directly. All recovery is left
 * to the player. The same first hauler can carry one accessory at a time. */
export async function seedRecovery(pool: pg.Pool, collector = false, twins = false) {
  const scale = config.TIME_SCALE;
  const end = Date.now();
  const host = await beginLocalCareer(pool, careers.commerce, end, 350);
  const build = new Settlement(pool, host, 'commerce', end);
  await build.start();
  const owner = host.playerId;
  const now = () => ({ nowMs: host.nowMs, timeScale: scale });
  const guest = await registerPlayer(
    pool,
    {
      email: 'freight-87@atg.local',
      displayName: 'Outbound',
      password: LOCAL_CAREER_PASSWORD,
      politics: 'civic',
      universeSeed: config.UNIVERSE_SEED,
      luckPepper: config.LUCK_PEPPER,
    },
    host.nowMs,
  );
  const cargo = guest.spawn.cargoShipId;
  const glass = await placeBuilding(
    pool,
    guest.playerId,
    guest.spawn.starterPlanetId,
    'telescope',
    0,
    now(),
  );
  await host.tick(plannedEnd(glass));
  const sky = await visibleBodies(pool, guest.playerId);
  const from = sky.find((b) => b.id === guest.spawn.starterPlanetId);
  const to = sky.find((b) => b.id === host.bodyId);
  if (!from || !to) throw Error('Rendezvous outside the telescope range');
  const point = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  let companion: Awaited<ReturnType<typeof registerPlayer>> | undefined;
  if (twins) {
    companion = await registerPlayer(
      pool,
      {
        email: 'station-1@atg.local',
        displayName: 'Eastern Freight',
        password: LOCAL_CAREER_PASSWORD,
        politics: 'civic',
        universeSeed: config.UNIVERSE_SEED,
        luckPepper: config.LUCK_PEPPER,
      },
      host.nowMs,
    );
    // Select a reachable meeting point before either captain signs a flight.
    const delta = companion.spawn.pocketCenter;
    const dx = delta.x - point.x,
      dy = delta.y - point.y;
    const range = Math.hypot(dx, dy);
    if (range > 225) {
      point.x += (dx * (range - 225)) / range;
      point.y += (dy * (range - 225)) / range;
    }
  }
  await refuelShip(pool, guest.playerId, cargo, now());
  await transferCargo(pool, guest.playerId, cargo, { resource: 'ore', tons: 3, direction: 'load' }, now());
  await setFleePolicy(pool, guest.playerId, cargo, false);
  const departure = host.nowMs;
  const flight = await moveShip(pool, guest.playerId, cargo, point, now());
  let other: string | undefined;
  if (companion) {
    const arrival = companion;
    other = arrival.spawn.cargoShipId;
    const rendezvous = { x: point.x + 0.55, y: point.y };
    const distance = Math.hypot(
      arrival.spawn.pocketCenter.x - rendezvous.x,
      arrival.spawn.pocketCenter.y - rendezvous.y,
    );
    console.info(JSON.stringify({ phase: 'companion flight', distance }));
    await refuelShip(pool, arrival.playerId, other, now());
    await setFleePolicy(pool, arrival.playerId, other, false);
    await moveShip(pool, arrival.playerId, other, rendezvous, now());
  }
  await host.tick(flight.arrivesAt.getTime());
  // An original starter hauler has two tonnes of provisions per store.
  // Let the home settlement grow in parallel with the long wait at sea.
  const late = departure + Math.round(gameDaysToRealMs(194, scale));
  if (late > end - Math.ceil(gameDaysToRealMs(6, scale))) throw Error('Missing drift interval');
  const key = collector ? 'junk_collector' : 'claim_rig';
  const work = new Settlement(pool, host, 'commerce', late, undefined, undefined, undefined, [key]);
  await work.finance();
  await work.present();
  const spill = twins
    ? null
    : await dumpCargo(pool, guest.playerId, cargo, { resource: 'ore', tons: 2 }, now());
  // Cargo thrown out scatters. A field needs a battle, which this career has not
  // fought, so the ordinary entry point of a lost hull leaves one beside the hauler.
  if (!twins) await combatTransaction(pool, db => depositJunkAt(db, point.x, point.y, DEBRIS_T, host.nowMs));
  const w = await host.detail();
  const rescuer = host.spawn.cargoShipId;
  console.info(
    JSON.stringify({ gold: w.stock.gold?.amount, steel: w.stock.steel_l?.amount, site: w.name, fit: key }),
  );
  const rig = await fabricateGear(pool, owner, host.bodyId, key, now());
  await host.tick(rig.completesAt.getTime());
  const storage = await warehouseShip(pool, owner, rescuer, now());
  if (storage.crewReleased !== 1) throw Error('Missing tug pilot');
  const strip = await uninstallGear(pool, owner, rescuer, 'metamorphic_hull', now());
  await host.tick(strip.completesAt.getTime());
  const fit = await installGear(pool, owner, rescuer, key, now());
  await host.tick(fit.completesAt.getTime());
  const retrieve = await retrieveShip(pool, owner, rescuer, now());
  await host.tick(retrieve.readyAt.getTime());
  await assignCrew(pool, owner, rescuer, host.spawn.pilotNpcId, now());
  // The rig was paid out of the reserve. The captain still studies and makes
  // two repair accessories afterwards: 90 T of light steel in all.
  if (!collector && !twins)
    await new Settlement(pool, host, 'commerce', end).produce({ steel_l: ACCESSORY_STEEL_T });
  await host.tick(end);
  const scopes = {
    baseSkyPc: BASE_SKY_PC,
    telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
    probePc: PROBE_SCAN_PC,
    shipPc: SHIP_SCAN_PC,
  };
  const derelicts = await visibleDerelicts(pool, owner, scopes);
  const fields = await visibleJunkFields(pool, owner, scopes, end);
  console.info(
    JSON.stringify({
      phase: 'lost contact',
      spentDays: (end - departure) / gameDaysToRealMs(1, scale),
      point,
      distance: flight.distancePc,
      spill,
      derelicts,
      fields,
    }),
  );
  if (other && !derelicts.some((w) => w.id === other)) throw Error('Missing second hull');
  if (!derelicts.some((w) => w.id === cargo) || (!twins && !fields.length))
    throw Error('Recovery contact unavailable');
}
