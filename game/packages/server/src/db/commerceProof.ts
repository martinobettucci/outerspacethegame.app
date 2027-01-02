/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O6-93 | docs/DAT.md §14.1 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 (both rooms at level 3) */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§7 | docs/OVERHAUL.md §O6.1 | docs/DIPLOMACY.md §7 | docs/FLIGHT.md §5 | docs/DESIGN_GUIDE.md §6/§8/§11 */
/**
 * Historical preparation of a fresh local demonstration. The helper requires
 * a loopback atg_dev_proof_ database with test endpoints off. The market has
 * no orders, no display and no public warehouse when the player signs in.
 */
import type pg from 'pg';
import {randomUUID} from 'node:crypto'
import {custodyInventory,packSubject} from '../custody/deposit.js'
import { DOCK_DWELL_HOURS_MAX, GEAR } from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { exchangeBoard } from '../services/exchangeBoard.js';
import { fabricateGear } from '../services/gear.js';
import { placeBuilding, setBuildingSettings } from '../services/planets.js';
import { registerPlayer } from '../services/players.js';
import { landShip, moveShip, refuelShip, transferCargo } from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { awaitArrival, careers, LOCAL_CAREER_PASSWORD, seedIndustry } from './proofIndustry.js';

/** The two buildings with a room are paid up to their last level before the opening.
 * The technology of the usual world stops its warehouse at level 2: this captain
 * has the same seams on a world that allows both. */
const greatRooms = {
  ...careers.commerce,
  email: 'exchange-428@atg.local',
  facilities: careers.commerce.facilities.map((site): typeof site =>
    site[0] === 'spaceport' || site[0] === 'warehouse' ? [site[0], 3] : site),
  // The third levels take twice the usual months. Without a mayor the town
  // passes a thousand and eats its meals before the opening (O6.95, DAT
  // §14.198): it keeps the sizes of the last wait.
  town: { low: 370, high: 575 },
};

export async function seedCommerce(pool: pg.Pool, sealed=false, rooms=false) {
  const timeScale = config.TIME_SCALE;
  if(sealed&&timeScale!==1)throw Error('Use calendar time for a mature local receipt.')
  const arrivalBase=Date.now()-gameDaysToRealMs(11,timeScale)
  const host=await seedIndustry(pool,'commerce',arrivalBase-gameDaysToRealMs(sealed?65:0,timeScale),'fresh',undefined,
    rooms ? greatRooms : careers.commerce);
  const options = () => ({ nowMs: host.nowMs, timeScale });
  const world = await host.detail();
  const port = world.buildings.find((b) => b.key === 'spaceport' && b.status === 'active');
  if (!port) throw new Error('The trading port has no active berth.');
  await setBuildingSettings(pool, host.playerId, host.bodyId, port.id, {
    landing: 'everyone', dwellHours: DOCK_DWELL_HOURS_MAX, reservedForSelf: 0,
  }, host.nowMs);
  if(sealed){
    // Historical simulation in an empty development universe. Nothing
    // shortens either waiting period or changes an existing receipt.
    const {completesAt}=await fabricateGear(pool,host.playerId,host.bodyId,'plan_mine',options())
    await host.tick(+completesAt)
    const reserve=()=>custodyInventory(pool,host.playerId,host.bodyId,host.nowMs)
    const card=(await reserve()).goods.find(g=>GEAR[g.key]?.design==='mine')
    if(!card)throw Error('No printed plan at this port.')
    const order=await packSubject(pool,host.playerId,{hostId:host.bodyId,subjectId:card.id,kind:'card',requestId:randomUUID()},{at:host.nowMs,scale:timeScale})
    await host.tick(order.dueMs)
    await host.tick(arrivalBase)
    const held=(await reserve()).goods.find(g=>g.id===card.id)?.receipt
    if(held?.phase!=='sealed'||!held.unlockMs||held.unlockMs>arrivalBase)throw Error('Calendar wait incomplete.')
    console.log(JSON.stringify({phase:held.phase,gameHours:(held.dueMs-held.orderedMs)/3600000,days:(arrivalBase-held.dueMs)/86400000}))
  }
  const items = ['junk_collector', 'metamorphic_hull', 'hull_patch_kit', 'electrolysis_vat', 'kedge_winch'];
  let latest = host.nowMs;
  for (const key of items) {
    const { completesAt } = await fabricateGear(pool, host.playerId, host.bodyId, key, options());
    latest = Math.max(latest, completesAt.getTime());
  }
  await host.tick(latest);

  // The neighbouring freighter purchases and builds its own telescope.
  // Choose only an observed destination, then pay the full loaded flight cost.
  const guest = await registerPlayer(pool, {
    email: 'freight-87@atg.local', displayName: 'Outbound', password: LOCAL_CAREER_PASSWORD,
    politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, host.nowMs);
  const guestHome = guest.spawn.starterPlanetId;
  const shipId = guest.spawn.cargoShipId;
  const telescope = await placeBuilding(pool, guest.playerId, guestHome, 'telescope', 0, options());
  await host.tick(plannedEnd(telescope));
  const sky = await visibleBodies(pool, guest.playerId);
  const destination = sky.find((b) => b.id === host.bodyId && b.ownerName === 'Portmaster');
  if (!destination) throw new Error('The freighter cannot see the host from its own telescope.');
  await refuelShip(pool, guest.playerId, shipId, { nowMs: host.nowMs });
  await transferCargo(pool, guest.playerId, shipId,
    { resource: 'ore', tons: sealed?2:3, direction: 'load' }, { nowMs: host.nowMs });
  const flight = await moveShip(pool, guest.playerId, shipId, { bodyId: destination.id }, options());
  await awaitArrival(pool, host, shipId);
  await landShip(pool, guest.playerId, shipId, options());
  await host.tick(Date.now());

  // Read only projections exposed to the two players. Preparation never
  // posts a price, changes a display or settles a trade on their behalf.
  const owner = await exchangeBoard(pool, host.playerId, host.bodyId, host.nowMs);
  const visitor = await exchangeBoard(pool, guest.playerId, host.bodyId, host.nowMs);
  const site = owner.selected;
  if (!site || !site.hospitality || !site.markets.some((m) => m.level >= 2 && m.slots.every((s) => !s))
      || !site.warehouses.some((w) => !w.public)
      || !items.every((key) => site.assets.some((a) => a.key === key && a.kind === 'item' && !a.public))) {
    throw new Error('The opening exchange or private inventory is incomplete.');
  }
  const hauler = visitor.ports.find((p) => p.id === host.bodyId)?.ships.find((s) => s.id === shipId);
  if (!hauler?.docked || hauler.cargo.ore !== (sealed?2:3) || !visitor.selected?.canTrade
      || visitor.selected.publicWarehouse || visitor.selected.assets.length) {
    throw new Error('The visitor must arrive with cargo and no view of the private inventory.');
  }
  const elapsedDays = (host.nowMs - host.registeredAtMs) / gameDaysToRealMs(1, timeScale);
  console.log(`[commerce] ${destination.name} · Portmaster / Outbound · ${elapsedDays.toFixed(2)} game days · ${flight.distancePc.toFixed(1)} pc · ${flight.fuelBurned.toFixed(2)} u`);
  return { host, guest };
}
