/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { plannedEnd } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O3-2 | docs/BACKLOG.md#O6-32 | docs/BOURSE.md §§1–6/9/10 | docs/BROADCAST.md §7 | docs/AUDIO_PLAN.md §11 | docs/DESIGN_SYSTEM_APP.md §14.21 | docs/MANUAL_PLAN.md §5 | docs/OVERHAUL.md §O6.32 */
import type pg from 'pg';
import { config } from '../config.js';
import { bourseDesk } from '../bourse/readings.js';
import { configureAccess } from '../services/diplomacyAccess.js';
import { registerPlayer } from '../services/players.js';
import { placeBuilding } from '../services/planets.js';
import { fleet, landShip, moveShip, refuelShip } from '../services/ships.js';
import { visibleBodies } from '../services/world.js';
import { beginLocalCareer, careers, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/**
 * Two fresh local neighbours before an agreement. A return visit by the
 * first Sovereign is history. The second player must still make a visit,
 * discover the place, trade, hire a pilot and ship the cargo in play.
 * No orders, prices, exchange openings, grants or extra resources.
 */
export async function seedFreight(pool: pg.Pool) {
  const scale = config.TIME_SCALE;
  const captain = await beginLocalCareer(pool, careers.commerce, Date.now(), 15);
  const opts = () => ({ nowMs: captain.nowMs, timeScale: scale });
  const guest = await registerPlayer(pool, {
    email: 'freight-87@atg.local', displayName: 'Outbound', password: LOCAL_CAREER_PASSWORD,
    politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, captain.nowMs);
  const home = captain.bodyId;
  const away = guest.spawn.starterPlanetId;
  let ready = captain.nowMs;
  for (const [pilot, body, vessel] of [
    [captain.playerId, home, captain.spawn.cargoShipId],
    [guest.playerId, away, guest.spawn.cargoShipId],
  ] as const) {
    const site = await placeBuilding(pool,pilot,body,'telescope',0,opts());
    ready=Math.max(ready,plannedEnd(site));
    await refuelShip(pool,pilot,vessel,opts());
  }
  await captain.tick(ready);
  for (const [pilot, body, visitor] of [
    [captain.playerId, home, guest.playerId],
    [guest.playerId, away, captain.playerId],
  ] as const) {
    const sky = await visibleBodies(pool, pilot);
    if (!sky.some(b=>b.ownerId===visitor)) throw new Error('No contact on the actual sky.');
    await configureAccess(pool,pilot,body,{kind:'permit',guestId:visitor,settings:{ally:true,combat:false,banned:false}});
  }
  for(const bodyId of [away,home]){
    const leg = await moveShip(pool, captain.playerId,captain.spawn.personalShipId,{bodyId},opts());
    await captain.tick(+leg.arrivesAt);
    console.info('Official visit',leg.distancePc,leg.fuelBurned);
  }
  const returning = (await fleet(pool,captain.playerId,captain.nowMs)).find(s=>s.id===captain.spawn.personalShipId);
  if(returning?.status==='hovering') await landShip(pool,captain.playerId,captain.spawn.personalShipId,opts());
  await captain.tick(Date.now());
  for(const pilot of [captain.playerId,guest.playerId]){
    const desk=await bourseDesk(pool,pilot);
    if(desk.places.some(p=>p.open)||desk.orders.length||desk.trips.length||desk.positions.length) throw Error('A price or shipment already exists.');
    console.info(JSON.stringify({places:desk.places.map(p=>[p.name,p.canOpen]),ships:desk.ships.map(s=>s.name),ore:desk.depots[0]?.stock.ore,silicon:desk.depots[0]?.stock.silicon}));
  }
}
