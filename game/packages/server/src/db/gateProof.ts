/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §12 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-36 | docs/BACKLOG.md#O2-24 | docs/DAT.md §§14.16/14.51 | docs/GAME_BOOK.md §§6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 */
/** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6/22/27 | docs/DESIGN_GUIDE.md §9.3 | docs/FLIGHT.md §16 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6–§O6.7 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §3/§5/§9.3/§17/§19 */
/** Historical steps for a new dev-only Sovereign. All quantities are public
 * account readings. Work, research and movement go through normal services. */
import type pg from 'pg';
import {
  COLONY_SEED_STOCK,
  MIN_CREW,
  minimumEmbarkation,
  emptyResidents,
  COLONIZER_ITEM_KEY,
  BUILDINGS,
  TECH_NODES,
  STARGATE_COST,
  HARVEST_D_SAFE_PC,
  GAME_DAY_SECONDS,
  harvestYieldPerDay,
} from '@atg/shared';
import {
  foundersCargo, larderGoals, needsLarder, openLarder, shortStores, storesOf, storesRefusal,
  TABLE_DAYS, tableGoals,
} from './careerStores.js';
import { fitCollector } from './flareProof.js';
import { lostGateWorld } from './lostGateWorld.js';
import { buildStargate } from '../services/stargates.js';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { awaitQuay, beginLocalCareer, crewService, keepTown, Settlement, gatePlayer } from './proofIndustry.js';
import { retoolBuilding, unlockNode } from '../services/planets.js';
import {
  buildShip,morphShield,warehouseShip,retrieveShip,
  fleet,
  refuelShip,
  provisionShip,
  assignCrew,
  listNpcs,
  moveShip,
} from '../services/ships.js';
import { openPod, podPricing } from '../services/pods.js';
import { loadItemCargo, fabricateGear,installGear } from '../services/gear.js';
import { transferSettlers, colonizeShip } from '../services/colonization.js';
import { visibleBodies } from '../services/world.js';

const day = gameDaysToRealMs(1, config.TIME_SCALE);
const days = (d: number) => Math.round(day * d);

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * The histories whose long foundry feeds a larger town: the home link, and
 * those that pay more than it from the same home. */
const moreThanLink = (stage: string) => ['founders', 'freight', 'lost'].includes(stage);
const longFoundry = (mobile: boolean, stage: string) => !mobile && (stage === 'link' || moreThanLink(stage));

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * The town a gate history keeps. A convoy needs residents left for its colony.
 * The carrier and the home link keep a larger one: homes closed early leave the
 * foundry with a town that only ages. The histories that pay more than the home
 * link keep the largest. */
export function gateTown(mobile: boolean, stage: string) {
  if (stage === 'supply') return { low: 480, high: 720 };
  if (moreThanLink(stage)) return { low: 720, high: 1050 };
  return mobile || longFoundry(mobile, stage) ? { low: 500, high: 800 } : { low: 375, high: 642 };
}

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * That larger town eats a larger harvest. */
const moreMeals = (mobile: boolean, stage: string) => longFoundry(mobile, stage) ? 65 : 0;

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * Carbon stored before the carbon mine closes: the fields of the second
 * harvest, the home opened for it, and for a larger town one more that its
 * mayor may open late. */
export function gateCarbon(mobile: boolean, stage: string) {
  const more = moreMeals(mobile, stage);
  return 265 + more + (more ? 2 : 1) * BUILDINGS.residential.placementCost.carbon!;
}

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * Game days kept for the second settlement. The lost gate also builds its link
 * and sends its collector to the old sun. */
export const gateVoyageDays = (stage: string) => stage === 'lost' ? 18 : 12;

export async function seedGate(pool: pg.Pool, mobile = false, radio = false, stage = 'link') {
  const decks = mobile && !radio && stage === 'decks';
  if (!decks && !['link', 'founders', 'short-pier', 'supply', 'lost', 'freight'].includes(stage))
    throw Error('Use link, founders, supply, short-pier, freight or lost for the gate career.');
  const lost = stage === 'lost';
  const freight = stage === 'freight';
  const founders = !decks && stage !== 'link' && !lost && !freight;
  const shortPier = stage === 'short-pier';
  const convoy = stage === 'supply';
  // Keep the entire industrial history, with enough elapsed time for one more keel.
  const end = Date.now() - (decks ? days(6) : 0);
  const history=radio?{...gatePlayer,email:'exchange-176@atg.local',displayName:'Portmaster'}
    :lost?{...gatePlayer,email:lostGateWorld().email}:gatePlayer
  // At normal speed the industrial history itself covers the crew's
  // eligibility period. No extra age is needed for this new account.
  if (lost && config.TIME_SCALE !== 1) throw Error('Use TIME_SCALE=1 for gate lost.');
  // The radio history hires a large crew before it builds and fits its freighter.
  // The pods are a draw: the hiring ends up to a month later from one run to the
  // next, which seven hundred days did not always hold.
  const host = await beginLocalCareer(
    pool, history, end, radio ? 760 : mobile ? 660 : lost ? 980 : 970, lost ? 'fresh' : 'returning-local',
  );
  const { playerId, bodyId } = host;
  // The crews breathe part of the bottled oxygen. An expedition that founds a
  // colony takes its founding supplies too.
  const settles = !mobile && !radio && (stage === 'link' || lost);
  const story = new Settlement(pool, host, 'gate', end, undefined, undefined,
    settles ? { oxygen: 30 + COLONY_SEED_STOCK.oxygen! } : {});
  const far = lost
    ? (await visibleBodies(pool, playerId)).find(
        (b) => host.spawn.wildPlanetIds.includes(b.id) && b.climate === 'temperate',
      )
    : undefined;
  if (lost) {
    if (!far) throw Error('A temperate neighbour is required.');
    await prepareGateSun(pool, history.email, far.id);
  }
  try {
    const initial = await story.world;
    console.log(
      JSON.stringify({
        name: initial.name,
        tiles: initial.tiles,
        available: initial.tech.maxLevel,
        deposits: initial.deposits.map((d) => [d.resource, d]),
        price: TECH_NODES.colony_program.unlockCost,
      }),
    );
    await story.start();
    await story.mark('crystal line');
    await story.produce({ ore: 120, steel_l: 55, carbon: 40 });
    await story.build(['depot', 3], ['mine', 1, 'extract:uranium']);
    await story.mark('fourth depot');
    await story.produce({ ore: 170, steel_l: 90, fuel_cells: 45, uranium: 50 }, [
      'telescope',
      'spaceport',
      'shipyard',
    ]);
    await story.mark('shipyard research');

    // Prepare the lighting and framework before changing the smelter.
    await story.upgrade((b) => b.recipe === 'extract:ore');
    await story.produce({ ore: 485, carbon: 95, steel_l: 342, uranium: 150, fuel_cells: 180 });
    await story.mark('light phase one');
    await unlockNode(pool, playerId, bodyId, 'colony_program', host.nowMs);
    await story.close((b) => b.key === 'residential');
    await story.build(['spaceport']);
    await story.settleLine();
    const light = convoy || freight ? 880 : radio ? 840 : lost ? 810 : founders && !shortPier ? 750 : 678;
    await story.produce({ ore: 390, carbon: 42, steel_l: light, uranium: 185, fuel_cells: 200 });
    await story.mark('light phase two');
    await story.close((b) => b.recipe === 'extract:carbon');
    await story.build(['shipyard', 2]);
    await story.settleLine();
    if (!mobile) {
      await crewService(pool, host, 'shipyard');
      const ticket = await buildShip(
        pool,
        playerId,
        bodyId,
        { category: 'civil', size: 'm', name: 'Invitation' },
        story.opts,
      );
      await host.tick(+ticket.completesAt);
      await story.settleLine();
      const civil = (await fleet(pool, playerId, host.nowMs)).find((v) => v.name === 'Invitation');
      if (!civil) throw Error('Missed vessel.');
      // Allow for the launch fill of the large freighter. Divide
      // the finite starter gas instead of filling the tender first.
      await refuelShip(pool, playerId, civil.id, convoy?{...story.opts,units:15}:story.opts);
      await story.mark('civil hull and reserve ready');
    }
    await story.close((b) => b.key === 'spaceport');
    await story.build(['residential']);
    await story.settleLine();
    const smelter = (await story.world).buildings.find((b) => b.key === 'smelter')!;
    const changed = await retoolBuilding(pool, playerId, bodyId, smelter.id, 'steel_h', story.opts);
    if (changed.completesAt) await host.tick(+changed.completesAt);
    await story.produce({ steel_h: 105 });
    await story.upgrade((b) => b.key === 'shipyard');
    await story.settleLine();
    await story.mark('shipyard L3');

    // Build the first train of cells. Store silicon for the next growing
    // season before the glassworks and their mines yield the terrain.
    const book = BUILDINGS.stargate_yard;
    // The extra tonnes of meals, with the carbon and silicon their fields spend.
    const more = moreMeals(mobile, stage);
    await story.produce({ ore: 120, crystal_temperate: 210, silicon: (radio ? 325 : 252) + more, fuel_cells: 505, uranium: 150 });
    await story.mark('fuel-cell reserve');
    await story.close(
      (b) =>
        b.key === 'residential' ||
        b.recipe === 'extract:silicon' ||
        b.key === 'refinery' ||
        b.key === 'crystal_extractor',
    );
    await story.build(
      ['mine', 1, 'extract:oxygen'],
      ['mine', 1, 'extract:hydrogen'],
      ['mine', 1, 'extract:carbon'],
    );
    await story.produce({ ore: 100, carbon: gateCarbon(mobile, stage), oxygen: 90, hydrogen: 172 });
    await story.close((b) => b.recipe === 'extract:carbon');
    await story.build(['waterworks', 1, 'water']);
    await story.produce({ ore: 90, water: 312 });
    // Rotate crops while the next oxygen run is dormant.
    await story.produce({ ore: 80, oxygen: 198, hydrogen: 85 });
    await story.close((b) => b.recipe === 'extract:oxygen');
    await story.build(['farm', 1, 'food_3'], ['residential']);
    await story.produce({ water: 105, food_3: 265 + more });
    await story.mark('second harvest');
    await story.close((b) => b.key === 'farm' || b.key === 'residential');
    await story.build(['mine', 1, 'extract:oxygen']);
    await story.produce({ water: 265, ore: 95, hydrogen: 22, oxygen: 13 });
    await story.close(
      (b) => b.recipe === 'extract:oxygen' || b.recipe === 'extract:hydrogen' || b.key === 'waterworks',
    );
    await story.build(
      ['mine', 1, 'extract:uranium'],
      ['mine', 1, 'extract:uranium'],
      ['mine', 1, 'extract:uranium'],
    );
    await story.mark('four trace mines');
    // The convoy also pays a large berth, a warehouse and a large hauler within
    // the same history. Its mayor keeps a larger town, so that the foundry stays
    // staffed beside the depots (O5.23) and residents remain for the colony.
    const town = gateTown(mobile, stage);
    const shiftHousing = keepTown(story, () => town);
    const heavy = async (target: number) => {
      let shift = 0;
      while (((await story.world).stock.steel_h?.amount ?? 0) + 1e-8 < target) {
        if (++shift > 100) throw Error('Insufficient heavy production.');
        await shiftHousing();
        const latest = await story.world;
        const batch = Math.min(target, Math.floor(latest.stock.steel_h?.amount ?? 0) + 38);
        await story.produce({ steel_h: batch, ore: 42 });
        if (shift % 8 === 0) await story.mark('foundry ' + target);
      }
    };
    if (mobile) {
      // Use the original crewed shuttle. Two large complements would
      // exceed the real ten-pod limit in this history. The crew is hired before
      // the heavy foundry: full depots take the hands the ore mine needs, and the
      // same pods cost twice the days afterwards.
      for (let i = 0; i < MIN_CREW.l; i++) {
        const price = (await podPricing(pool)).prices.ore;
        if (!Number.isFinite(price)) throw Error('No price for native ore.');
        // Hiring lasts long enough to empty a world without homes.
        await story.produce({ ore: Math.ceil(price) + 60 }, [], shiftHousing);
        const hired = await openPod(
          pool,
          playerId,
          { planetId: bodyId, resource: 'ore' },
          { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs },
        );
        console.log(JSON.stringify({ index: i, day: +story.age.toFixed(1), expense: hired.paid, role: hired.npc.role }));
      }
      await heavy(435);
      await story.mark('naval reserve');
      const mines = (await story.world).buildings
        .filter((b) => b.recipe === 'extract:uranium')
        .slice(0, 3);
      await story.close((b) => mines.some((m) => m.id === b.id));
      await story.build(['spaceport'], ['mine', 1, 'extract:oxygen']);
      await story.settleLine();
      await story.produce({ ore: 110, oxygen: 138 }, [], shiftHousing);
      const transport = (await fleet(pool, playerId, host.nowMs)).find((s) => s.hullCategory === 'cargo');
      if (!transport) throw Error('Missing starting shuttle.');
      await story.produce({ ore: 180 }, [], shiftHousing);
      await story.mark('supply crew ready');
      if(radio){
        // A small freighter sheds its radio chemistry when stripping
        // the morph hull for a winch. Build the first compatible size.
        await story.produce({ore:275})
        await story.upgrade(b=>b.key==='spaceport')
        await story.produce({ore:310})
        await story.upgrade(b=>b.key==='spaceport')
        await story.produce({ore:310})
        await story.close(b=>b.recipe==='extract:uranium'||b.recipe==='extract:oxygen'||b.key==='smelter')
        await story.build(['workshop',2],['warehouse'],['telescope',2])
        const rig=await fabricateGear(pool,playerId,bodyId,'harvest_rig',story.opts)
        await host.tick(+rig.completesAt)
        await crewService(pool, host, 'shipyard');
        const job=await buildShip(pool,playerId,bodyId,{category:'cargo',size:'l',name:'Longshore'},story.opts)
        await host.tick(+job.completesAt)
        const ship=(await fleet(pool,playerId,host.nowMs)).find(v=>v.name==='Longshore')
        if(!ship)throw Error('Missing production receipt for Longshore')
        const id=ship.id
        if(ship.status!=='warehoused')await warehouseShip(pool,playerId,id,story.opts)
        const fit=await installGear(pool,playerId,id,'harvest_rig',story.opts)
        await host.tick(+fit.completesAt)
        const berth=await retrieveShip(pool,playerId,id,story.opts)
        await host.tick(+berth.readyAt)
        for(const npc of (await listNpcs(pool,playerId)).filter(n=>!n.boundHostId).slice(0,MIN_CREW.l))
           await assignCrew(pool,playerId,id,npc.id,story.opts)
        const shield=await morphShield(pool,playerId,id,'radio',story.opts)
        await host.tick(+shield.completesAt)
        await refuelShip(pool,playerId,id,story.opts)
        await provisionShip(pool,playerId,id,story.opts)
        await story.mark('Longshore radio crewed')
      }
      host.arrived?.();
      while (host.nowMs < end) {
        // The radio history has no carbon left to open a home at this late hour.
        if (!radio) await shiftHousing();
        const world = await story.world;
        await story.run(world, {}, 1);
        await story.pass(Math.min(days(3), end - host.nowMs));
      }
      await story.mark(radio?'ready for a protected flight':'ready to build a carrier');
      const final = await story.world;
      const ships = await fleet(pool, playerId, end);
      if(radio){
         const ship=ships.find(v=>v.name==='Longshore')
         if(!ship?.harvestRig||!ship.shields.radio||ship.crewCount<MIN_CREW.l)
           throw Error('Longshore is not flightworthy')
         console.log(JSON.stringify({name:ship.name,fuel:ship.fuel,shields:ship.shields,crew:ship.crewCount,hull:ship.hull}))
         return
      }
      if (
        ships.some((s) => s.crusader) ||
        ships.find((s) => s.id === transport.id)?.crewCount !== MIN_CREW.s ||
        (await listNpcs(pool, playerId)).filter((n) => !n.boundHostId).length < MIN_CREW.l ||
        (final.stock.steel_h?.amount ?? 0) < 400 ||
        (final.stock.steel_l?.amount ?? 0) < 20 ||
        (final.stock.fuel_cells?.amount ?? 0) < 200 ||
        final.machining.length ||
        Object.keys(final.clockDeadlines).length
      )
        throw Error('The yard is not ready.');
      if (decks) {
        const { prepareDeck } = await import('./crusaderDeckProof.js');
        await prepareDeck(story, transport.id);
        return;
      }
      console.log(
        JSON.stringify({
          mode: 'mobile',
          fuel: final.stock['fuel_' + transport.engineType]?.amount,
          ships: ships.map((s) => [s.name, s.status, s.crewCount]),
        }),
      );
      return;
    }
    const civil = (await fleet(pool, playerId, host.nowMs)).find((v) => v.name === 'Invitation');
    if (!civil) throw Error('Missing civil hull.');
    await heavy(book.unlockCost.steel_h!);
    await story.mark('yard programme funded');
    await unlockNode(pool, playerId, bodyId, 'stargate_yard', host.nowMs);
    await story.mark('gate research paid');

    const required = book.placementCost.steel_h! + STARGATE_COST.steel_h!;
    await heavy(required + 8);
    await story.mark('two construction bills smelted');
    // The foundry left the ore mine at rest. The three sites below are paid from
    // the store as they rise: their ore comes first, as a player would do.
    await story.produce({ ore: 60 }, [], shiftHousing);
    await shiftHousing();
    const retire = new Set(
      (await story.world).buildings
        .filter((b) => b.recipe === 'extract:uranium')
        .slice(0, 3)
        .map((b) => b.id),
    );
    await story.close((b) => retire.has(b.id));
    await story.build(
      ['mine', 1, 'extract:silicon'],
      ['crystal_extractor', 1, 'extract:crystal_temperate'],
      ['refinery', 1, 'cells_from_temperate'],
    );
    const crystals = book.placementCost.crystal_any! + STARGATE_COST.crystal_any!;
    const cells = book.placementCost.fuel_cells! + STARGATE_COST.fuel_cells!;
    // Keep an extra payroll in local ore. Never sell the connecting stock.
    for (let i = 1; i <= 5; i++) {
      await shiftHousing();
      await story.produce({
        ore: 70 + i * 32,
        silicon: 36,
        crystal_temperate: Math.ceil((i * crystals) / 5) + 2,
        fuel_cells: Math.ceil((i * cells) / 5) + 5,
      });
    }
    if (lost) {
      // The second freighter and the rig must leave both gate bills intact.
      await story.produce({ ore: 260, silicon: 60, crystal_temperate: crystals + 10, fuel_cells: cells + 20 });
    }
    await story.mark('both links financed');
    await story.close(
      (b) =>
        b.key === 'smelter' ||
        b.key === 'refinery' ||
        ['extract:silicon', 'extract:uranium'].includes(b.recipe ?? ''),
    );
    await story.build(['telescope'], ['spaceport']);
    // Invitation occupies a medium berth when the rig leaves the workshop.
    if (lost || (founders && !shortPier)) {
      await story.produce({ore:160})
      await story.upgrade(b=>b.key==='spaceport')
      await story.mark('medium return berth paid')
    }
    if (freight) {
      // Finance an actual spare hull at home. The player chooses its
      // carrier and the destination only after the history has ended.
      await story.produce({ ore: 160 });
      await story.build(['warehouse']);
      await story.settleLine();
      await crewService(pool, host, 'shipyard');
      const spare = await buildShip(pool, playerId, bodyId, {
        category: 'civil', size: 's', name: 'Kestrel',
      }, story.opts);
      await host.tick(+spare.completesAt);
      const ships = await fleet(pool, playerId, host.nowMs);
      const hull = ships.find(v => v.name === 'Kestrel');
      const carrier = ships.find(v => v.name === 'First hauler');
      if (!hull || !carrier) throw Error('Missing freight pair.');
      await warehouseShip(pool, playerId, hull.id, story.opts);
      await story.mark('spare hull in storage');
    }
    if(convoy){
      await story.produce({ore:320})
      await story.upgrade(b=>b.key==='spaceport')
      await story.build(['warehouse'])
      await story.settleLine()
      const pioneer=(await fleet(pool,playerId,host.nowMs)).find(v=>v.name==='First hauler')
      if(!pioneer)throw Error('Missing first freight pilot')
      await warehouseShip(pool,playerId,pioneer.id,story.opts)
      await crewService(pool, host, 'shipyard');
      const keel=await buildShip(pool,playerId,bodyId,{category:'cargo',size:'l',name:'Freightline'},story.opts)
      await host.tick(+keel.completesAt)
      const vessel=(await fleet(pool,playerId,host.nowMs)).find(v=>v.name==='Freightline')
      if(!vessel)throw Error('Missing cargo production record')
      if(vessel.status==='warehoused'){
        const deck=await retrieveShip(pool,playerId,vessel.id,story.opts)
        await host.tick(+deck.readyAt)
      }
      await story.mark('large approach and warehouse paid')
    }
    const here = await story.world;
    const distance = (b: { x: number; y: number }) => Math.hypot(b.x - here.x, b.y - here.y);
    const target = far ?? (await visibleBodies(pool, playerId))
      .filter((b) => b.bodyType === 'planet' && b.climate === 'temperate' && !b.ownerId && !b.annihilated)
      .sort((a, b) => distance(a) - distance(b))[0];
    if (!target) throw Error('Missing temperate destination.');
    console.info(
      JSON.stringify({
        contact: target.name,
        pc: distance(target),
        colonizer: here.colony,
        relay: here.tech.unlocked.includes('stargate_yard'),
      }),
    );
    await crewService(pool, host, 'spaceport');
    await awaitQuay(pool, host, civil.id);
    if (!founders) await loadItemCargo(pool, playerId, civil.id, COLONIZER_ITEM_KEY);
    const recruits = MIN_CREW.m + (convoy ? MIN_CREW.l - MIN_CREW.s : lost ? MIN_CREW.s : 0);
    for (let i = 0; i < recruits; i++) {
      const quotes = await podPricing(pool);
      const fee = quotes.prices.ore;
      if (!Number.isFinite(fee)) throw Error('No price for native ore.');
      await story.produce({ ore: Math.ceil(fee) + 55 });
      const hired = await openPod(
        pool,
        playerId,
        { planetId: bodyId, resource: 'ore' },
        { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs },
      );
      console.info(JSON.stringify({ localDay: story.age, recruit: hired.npc.role, expense: hired.paid }));
    }
    const roster = (await listNpcs(pool, playerId)).filter((n) => !n.boundHostId);
    for (const n of roster.slice(0, MIN_CREW.m))
      await assignCrew(pool, playerId, civil.id, n.id, story.opts);
    if(convoy){
      const vessel=(await fleet(pool,playerId,host.nowMs)).find(v=>v.name==='Freightline')
      if(!vessel)throw Error('Missing cargo vessel')
      for(const person of roster.slice(MIN_CREW.m,MIN_CREW.m+MIN_CREW.l))
         await assignCrew(pool,playerId,vessel.id,person.id,story.opts)
      await refuelShip(pool,playerId,vessel.id,story.opts)
      await provisionShip(pool,playerId,vessel.id,story.opts)
      await story.produce({ore:100})
      await story.mark('Freightline provisioned')
    }
    if (lost) {
      await story.produce({ ore: 135 });
      await story.build(['workshop', 2], ['stargate_yard']);
      await fitCollector(pool, host);
      await refuelShip(pool, playerId, host.spawn.cargoShipId, { ...story.opts, units: 25 });
      await crewService(pool, host, 'shipyard');
      const second = await buildShip(
        pool, playerId, bodyId, { category: 'cargo', size: 's', name: 'Daybreak' }, story.opts,
      );
      await host.tick(+second.completesAt);
      await story.settleLine();
      const ship = (await fleet(pool, playerId, host.nowMs)).find((v) => v.name === 'Daybreak');
      if (!ship) throw Error('Missing second freighter.');
      for (const npc of roster.slice(MIN_CREW.m, recruits))
        await assignCrew(pool, playerId, ship.id, npc.id, story.opts);
      await provisionShip(pool, playerId, ship.id, story.opts);
    }
    await story.mark('flight crew');

    // Leave only the travel and establishment interval for the second
    // settlement. The parent world must survive the entire dated history.
    const voyage = days(gateVoyageDays(stage));
    // @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198. A founding party takes
    // its supplies from this world on the day it leaves, after the wait.
    const cargo = founders ? foundersCargo(stage) : undefined;
    let larder = !!cargo && needsLarder(await story.world, cargo, (end - host.nowMs) / day);
    if (larder && !(await openLarder(story))) {
      console.info(JSON.stringify({ stage: 'larder', refused: 'No free plot for the food works.' }));
      larder = false;
    }
    // With a larder the story only waits once its stores are full.
    let stocked = !larder;
    if (stocked) host.arrived?.(voyage);
    while (end - host.nowMs > voyage) {
      await shiftHousing();
      const state = await story.world;
      if (Object.keys(state.clockDeadlines).length) throw Error('Life support during refitting.');
      if (!stocked && !shortStores(storesOf(state), emptyResidents(), { cargo }).length) {
        host.arrived?.(voyage);
        stocked = true;
      }
      // A larder is planned over the days that pass before the next shift.
      if (larder) await story.run(state, larderGoals(storesOf(state)), 4, 4);
      else await story.run(state, {}, 1);
      await story.pass(Math.min(days(4), end - host.nowMs - voyage));
    }
    // Stores that never filled leave no day to spare: the margin says so.
    if (!stocked) host.arrived?.(voyage);
    // @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198. From here the lines
    // keep the table only, through the last steps and until the player comes.
    if (larder) {
      const table = await story.world;
      await story.run(table, tableGoals(table, TABLE_DAYS), TABLE_DAYS, TABLE_DAYS);
    }
    if (!(await story.world).buildings.some((b) => b.key === 'residential'))
      await story.build(['residential']);
    if(founders)await host.tick(end)
    const launch = await story.world;
    const passengers = minimumEmbarkation();
    if (launch.population < passengers + 100) throw Error('Reserve residents.');
    const children = Math.floor((passengers * launch.pyramid.children) / launch.population);
    const seniors = Math.floor((passengers * launch.pyramid.seniors) / launch.population);
    await crewService(pool, host, 'spaceport');
    await awaitQuay(pool, host, civil.id);
    await transferSettlers(
      pool,
      playerId,
      civil.id,
      { direction: 'embark', children, seniors, actives: passengers - children - seniors },
      story.opts,
    );
    await provisionShip(pool, playerId, civil.id, story.opts);
    if(founders){
      const ship=(await fleet(pool,playerId,host.nowMs)).find(v=>v.id===civil.id)
      if(!ship||ship.crewCount<MIN_CREW.m||ship.settlers!==passengers||Object.keys(launch.clockDeadlines).length)throw Error('Missing settlers or voyage supplies.')
      // The sum of the departure review, on what the world holds once all are aboard.
      const home = await story.world;
      const short = shortStores(storesOf(home), ship.settlerPeoples, { cargo });
      if (short.length) throw Error(storesRefusal('gate ' + stage, ship.name, home.name, short));
      await story.mark('Invitation ready with a founding party')
      console.log(JSON.stringify({name:ship.name,passengers,crew:ship.crewCount,from:launch.name,days:story.age,scale:config.TIME_SCALE}))
      return
    }
    const departure = await moveShip(pool, playerId, civil.id, { bodyId: target.id }, story.opts);
    await host.tick(+departure.arrivesAt);
    const landing = await colonizeShip(pool, playerId, civil.id, story.opts);
    await host.tick(+landing.completesAt);
    if (lost) {
      await crewService(pool, host, 'stargate_yard');
      const gate = await buildStargate(pool, playerId, bodyId, target.id, story.opts);
      await host.tick(+gate.completesAt);
      const sun = (await visibleBodies(pool, playerId)).find((b) => b.id === host.spawn.starId);
      if (!sun?.flaring) throw Error('No warning from the old sun.');
      const approach = await moveShip(
        pool, playerId, host.spawn.cargoShipId, { x: sun.x + HARVEST_D_SAFE_PC, y: sun.y }, story.opts,
      );
      await host.tick(+approach.arrivesAt);
    }
    if (host.nowMs > end) throw Error('Settlement after opening.');
    await host.tick(end);
    const second = await host.detail();
    const destination = (await visibleBodies(pool, playerId)).find((p) => p.id === target.id);
    if (
      destination?.ownerId !== playerId ||
      second.machining.length ||
      Object.keys(second.clockDeadlines).length
    )
      throw Error('No stable second endpoint.');
    await story.run(second, {}, 1);
    if (lost) {
      const ships = await fleet(pool, playerId, end);
      const collector = ships.find((v) => v.id === host.spawn.cargoShipId);
      const traveller = ships.find((v) => v.name === 'Daybreak');
      const gate = await pool.query(
        `SELECT 1 FROM stargates g JOIN bodies s ON s.id=$3 JOIN bodies w ON w.id=g.b_body_id
         WHERE g.a_body_id=$1 AND g.b_body_id=$2 AND g.status='active'
         AND (w.x-s.x)^2+(w.y-s.y)^2 < s.r_nova^2`,
        [bodyId, target.id, host.spawn.starId],
      );
      if (!gate.rowCount || !collector?.harvestRig || collector.status !== 'idle' || collector.harvestingStarId ||
          traveller?.status !== 'docked' || traveller.dockedBodyId !== bodyId ||
          [collector, traveller].some((v) => v.crewCount < MIN_CREW.s || (v.fuel[v.fuelType] ?? 0) <= 0))
        throw Error('The one-way demonstration is not ready.');
    }
    await story.mark(lost ? 'gate online, collector on station' : 'link ready to commission');
    console.info(
      JSON.stringify({
        home: second.name,
        destination: target.name,
        pc: departure.distancePc,
        burn: departure.fuelBurned,
        days: story.age,
        scale: config.TIME_SCALE,
        from: new Date(host.registeredAtMs),
        endedAt: new Date(end),
        ready: true,
      }),
    );
  } catch (error) {
    await story.mark('stopped');
    const latest = await story.world;
    console.log(
      JSON.stringify({
        sites: latest.buildings.map((b) => [b.key, b.level, b.recipe, b.workforce, b.runPct, b.limiting]),
        queue: latest.machining,
        live: latest.clockDeadlines,
      }),
    );
    throw error;
  }
}

/** A newly generated wild world is always outside its sun's blast. Rotate
 * the untouched class S sun around its own primary. With a 3:4 bearing
 * offset, every neighbour at 18–60 pc lies inside 40 pc but outside the
 * 20 pc climate field. Keep both worlds and the actual nova rules intact. */
export async function prepareGateSun(pool: pg.Pool, email: string, far: string) {
  const url = new URL(pool.options.connectionString ?? config.DATABASE_URL);
  const proof = !config.ATG_TEST_ENDPOINTS && email === lostGateWorld().email &&
    /^\/atg_dev_proof_gatelost_[0-9]+$/.test(url.pathname);
  const technical = /^e2e-gatelost-[a-z0-9-]+@test\.local$/.test(email) &&
    /^\/atg_dev_e2e_[a-z0-9_]+$/.test(url.pathname);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.protocol !== 'postgres:' ||
      url.search || url.hash || !(proof || technical))
    throw Error('Use a new local lost-gate fixture.');
  const seed = (kind: string) => `${config.UNIVERSE_SEED}:${kind}:${email}`;
  // Only the played career needs an old sun at login. The instrumented
  // suite uses its normal stock endpoint after both gate ends are online.
  // Allow 20 seconds to see the intake before the worker schedules Starfall.
  const remaining = proof ? harvestYieldPerDay(HARVEST_D_SAFE_PC) * 20 / GAME_DAY_SECONDS : null;
  const result = await pool.query(
    `WITH bearing AS (
       SELECT h.x,h.y,atan2(f.y-h.y,f.x-h.x)+atan2(3,4) AS angle
       FROM bodies h, bodies f WHERE h.seed=$1 AND h.is_starter AND f.id=$2
         AND starts_with(f.seed,$3) AND f.body_type='planet' AND f.owner_id IS NULL
         AND f.colonized_at IS NULL AND f.climate='temperate'
         AND NOT EXISTS (SELECT 1 FROM buildings WHERE body_id=h.id)
         AND (SELECT count(*) FROM ships WHERE owner_id=h.owner_id)=2
         AND (SELECT count(*) FROM ships WHERE owner_id=h.owner_id
                AND status='docked' AND docked_body_id=h.id AND docked_at=created_at)=2
     )
     UPDATE bodies s SET star_fuel_stock=COALESCE($4,s.star_fuel_stock),
       x=b.x+s.r_nova*cos(b.angle), y=b.y+s.r_nova*sin(b.angle)
     FROM bearing b WHERE s.seed=$5 AND s.body_type='star' AND s.star_class='s'
       AND current_database()=$6
       AND (s.x-b.x)^2+(s.y-b.y)^2 BETWEEN s.r_nova^2-0.000001 AND s.r_nova^2+0.000001
       AND s.star_fuel_stock=s.star_fuel_initial
       AND s.star_fuel_initial>1000 AND COALESCE(s.star_fuel_rate_u_per_day,0)=0
       AND NOT EXISTS (SELECT 1 FROM ships WHERE harvesting_star_id=s.id)`,
    [seed('starter'), far, seed('wild') + ':', remaining, seed('star'), url.pathname.slice(1)],
  );
  if (result.rowCount !== 1) throw Error('Expected a new sun and a virgin destination.');
}
