/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6–§O6.7 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §3/§5/§9.3/§17/§19 */
/** Historical steps for a new dev-only Sovereign. All quantities are public
 * account readings. Work, research and movement go through normal services. */
import type pg from 'pg';
import {
  MIN_CREW,
  minimumEmbarkation,
  COLONIZER_ITEM_KEY,
  BUILDINGS,
  TECH_NODES,
  STARGATE_COST,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { beginLocalCareer, Settlement, gatePlayer } from './proofIndustry.js';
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

export async function seedGate(pool: pg.Pool, mobile = false,radio=false,founders=false,shortPier=false,convoy=false) {
  const end = Date.now();
  const history=radio?{...gatePlayer,email:'exchange-176@atg.local',displayName:'Portmaster'}:gatePlayer
  const host = await beginLocalCareer(pool, history, end, radio?615:mobile ? 590 : 920, 'returning-local');
  const { playerId, bodyId } = host;
  const story = new Settlement(pool, host, 'gate', end);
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
    await story.produce({ ore: 390, carbon: 42, steel_l: convoy?880:radio?840:founders&&!shortPier?750:678, uranium: 185, fuel_cells: 200 });
    await story.mark('light phase two');
    await story.close((b) => b.recipe === 'extract:carbon');
    await story.build(['shipyard', 2]);
    await story.settleLine();
    if (!mobile) {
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
    await story.produce({ ore: 120, crystal_temperate: 210, silicon: radio?295:212, fuel_cells: 505, uranium: 150 });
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
    await story.produce({ ore: 100, carbon: 265, oxygen: 90, hydrogen: 172 });
    await story.close((b) => b.recipe === 'extract:carbon');
    await story.build(['waterworks', 1, 'water']);
    await story.produce({ ore: 90, water: 312 });
    // Rotate crops while the next oxygen run is dormant.
    await story.produce({ ore: 80, oxygen: 198, hydrogen: 85 });
    await story.close((b) => b.recipe === 'extract:oxygen');
    await story.build(['farm', 1, 'food_3'], ['residential']);
    await story.produce({ water: 105, food_3: 265 });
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
    const shiftHousing = async () => {
      const world = await story.world;
      const housed = world.buildings.some((b) => b.key === 'residential');
      if (housed && world.population > 642) await story.close((b) => b.key === 'residential');
      if (!housed && world.population < 375) await story.build(['residential']);
    };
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
      // exceed the real ten-pod limit in this history.
      await heavy(435);
      await story.mark('naval reserve');
      const mines = (await story.world).buildings
        .filter((b) => b.recipe === 'extract:uranium')
        .slice(0, 3);
      await story.close((b) => mines.some((m) => m.id === b.id));
      await story.build(['spaceport'], ['mine', 1, 'extract:oxygen']);
      await story.settleLine();
      await story.produce({ ore: 110, oxygen: 138 });
      const transport = (await fleet(pool, playerId, host.nowMs)).find((s) => s.hullCategory === 'cargo');
      if (!transport) throw Error('Missing starting shuttle.');
      for (let i = 0; i < MIN_CREW.l; i++) {
        const price = (await podPricing(pool)).prices.ore;
        if (!Number.isFinite(price)) throw Error('No price for native ore.');
        await story.produce({ ore: Math.ceil(price) + 60 });
        const hired = await openPod(
          pool,
          playerId,
          { planetId: bodyId, resource: 'ore' },
          { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs },
        );
        console.log(JSON.stringify({ index: i, expense: hired.paid, role: hired.npc.role }));
      }
      await story.produce({ ore: 180 });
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
      while (host.nowMs < end) {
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
    await story.mark('both links financed');
    await story.close(
      (b) =>
        b.key === 'smelter' ||
        b.key === 'refinery' ||
        ['extract:silicon', 'extract:uranium'].includes(b.recipe ?? ''),
    );
    await story.build(['telescope'], ['spaceport']);
    if(founders&&!shortPier){
      await story.produce({ore:160})
      await story.upgrade(b=>b.key==='spaceport')
      await story.mark('medium return berth paid')
    }
    if(convoy){
      await story.produce({ore:320})
      await story.upgrade(b=>b.key==='spaceport')
      await story.build(['warehouse'])
      await story.settleLine()
      const pioneer=(await fleet(pool,playerId,host.nowMs)).find(v=>v.name==='First hauler')
      if(!pioneer)throw Error('Missing first freight pilot')
      await warehouseShip(pool,playerId,pioneer.id,story.opts)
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
    const target = (await visibleBodies(pool, playerId))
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
    if (!founders) await loadItemCargo(pool, playerId, civil.id, COLONIZER_ITEM_KEY);
    const recruits=convoy?MIN_CREW.l+MIN_CREW.m-MIN_CREW.s:MIN_CREW.m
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
    await story.mark('flight crew');

    // Leave only the travel and establishment interval for the second
    // settlement. The parent world must survive the entire dated history.
    while (end - host.nowMs > days(12)) {
      await shiftHousing();
      const state = await story.world;
      if (Object.keys(state.clockDeadlines).length) throw Error('Life support during refitting.');
      await story.run(state, {}, 1);
      await story.pass(Math.min(days(4), end - host.nowMs - days(12)));
    }
    if (!(await story.world).buildings.some((b) => b.key === 'residential'))
      await story.build(['residential']);
    if(founders)await host.tick(end)
    const launch = await story.world;
    const passengers = minimumEmbarkation();
    if (launch.population < passengers + 100) throw Error('Reserve residents.');
    const children = Math.floor((passengers * launch.pyramid.children) / launch.population);
    const seniors = Math.floor((passengers * launch.pyramid.seniors) / launch.population);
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
      await story.mark('Invitation ready with a founding party')
      console.log(JSON.stringify({name:ship.name,passengers,crew:ship.crewCount,from:launch.name,days:story.age,scale:config.TIME_SCALE}))
      return
    }
    const departure = await moveShip(pool, playerId, civil.id, { bodyId: target.id }, story.opts);
    await host.tick(+departure.arrivesAt);
    const landing = await colonizeShip(pool, playerId, civil.id, story.opts);
    await host.tick(+landing.completesAt);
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
    await story.mark('link ready to commission');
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
