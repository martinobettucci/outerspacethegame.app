/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O6-83 | docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.1, 11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/MANUAL_PLAN.md §10.81 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §12 | docs/OVERHAUL.md §O6.1 */
/** @spec docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.88 */
import type pg from 'pg';
import {
  BUILDINGS,
  resolveCost,
  HABITAT,
  MIN_CREW,
  COLONIZER_ITEM_KEY,
  apportionResidents,
  type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { awaitQuay, beginLocalCareer, crewService, Settlement, gatePlayer, type IndustryHost } from './proofIndustry.js';
import { placeBuilding, unlockNode, planetDetail, deliverResearch, retoolBuilding } from '../services/planets.js';
import {
  buildProbe,
  buildShip,
  fleet,
  refuelShip,
  provisionShip,
  assignCrew,
  listNpcs,
  moveShip,
  transferCargo,
  landShip,
} from '../services/ships.js';
import { openPod, podPricing } from '../services/pods.js';
import { loadItemCargo, unloadItemCargo, fabricateGear } from '../services/gear.js';
import { transferSettlers, colonizeShip } from '../services/colonization.js';
import { deliverHabitat } from '../services/orbitalWorlds.js';
import { visibleBodies } from '../services/world.js';
const day = gameDaysToRealMs(1, config.TIME_SCALE);
const days = (d: number) => Math.round(day * d);
const finalDelivery = { steel: 25, cells: 15, crystal: 8, cores: 0 } as const;
export const pilot = { ...gatePlayer, email: 'atlas-30476766@atg.local', displayName: 'Ringwright' };
async function buildArk(parent: Settlement) {
  const { pool, host } = parent;
  const { playerId, bodyId } = host;
  await parent.mark('fresh starter');
  await parent.start();
  await parent.mark('crystal line');
  await parent.produce({ ore: 120, steel_l: 55, carbon: 40 });
  await parent.build(['depot', 3], ['mine', 1, 'extract:uranium']);
  await parent.produce({ ore: 170, steel_l: 90, fuel_cells: 45, uranium: 50 }, [
    'telescope',
    'spaceport',
    'shipyard',
  ]);
  await parent.upgrade((b) => b.recipe === 'extract:ore');
  await parent.produce({ ore: 485, carbon: 140, steel_l: 342, uranium: 150, fuel_cells: 180 });
  await parent.mark('voyage budget');
  await unlockNode(pool, playerId, bodyId, 'colony_program', host.nowMs);
  await parent.close((b) => b.key === 'residential');
  await parent.build(['spaceport']);
  await parent.produce({ ore: 338, steel_l: 260, carbon: 62, oxygen: 10 });
  await parent.close((b) => b.recipe === 'extract:carbon' || b.recipe === 'extract:uranium');
  await parent.build(['shipyard'], ['telescope']);
  await crewService(pool, host, 'shipyard');
  const ticket = await buildShip(
    pool,
    playerId,
    bodyId,
    { category: 'civil', size: 'm', name: 'Steel Dawn' },
    parent.opts,
  );
  await host.tick(+ticket.completesAt);
  await parent.settleLine();
}

/** Hire at the pods until the ark has its complement, then sign it on. */
/** A founding seats every governor-grade person aboard, for ever. A captain who
 * wants the new council empty keeps those cards ashore. */
async function crewArk(parent: Settlement, arkId: string, officersAshore = false) {
  const { pool, host } = parent;
  const { playerId, bodyId } = host;
  for (let i = 0; i < 8; i++) {
    const fee = (await podPricing(pool)).prices.ore;
    if (!Number.isFinite(fee)) throw Error('No price');
    await parent.produce({ ore: Math.ceil(fee) + 55 });
    const hired = await openPod(
      pool,
      playerId,
      { planetId: bodyId, resource: 'ore' },
      { universeSeed: config.UNIVERSE_SEED, nowMs: host.nowMs },
    );
    console.log(JSON.stringify({ role: hired.npc.role, rarity: hired.npc.rarity, expense: hired.paid }));
    const roster = (await listNpcs(pool, playerId)).filter(
      (n) => !n.boundHostId &&
        (['common', 'uncommon'].includes(n.rarity) || (n.role === 'engineer' && !officersAshore)),
    );
    if (roster.length >= MIN_CREW.m) {
      for (const n of roster.slice(0, MIN_CREW.m))
        await assignCrew(pool, playerId, arkId, n.id, parent.opts);
      break;
    }
  }
}

/** `watch` leaves a probe on station and a colonizer aboard: the captain can
 * still read Draxath after the last departure, then settle it again. */
export async function seedEvacuation(pool: pg.Pool, watch = false) {
  const end = Date.now();
  const host = await beginLocalCareer(pool, pilot, end, watch ? 270 : 257, watch ? 'returning-local' : 'fresh');
  const parent = new Settlement(pool, host, 'gate', end, 'Draxath');
  await buildArk(parent);
  if (watch) {
    await placeBuilding(pool, host.playerId, host.bodyId, 'probe_pad', null, parent.opts);
    await parent.finished();
    await parent.settleLine();
    await buildProbe(pool, host.playerId, host.bodyId, { ...parent.opts, level: 1 });
    const ark = (await fleet(pool, host.playerId, host.nowMs)).find((v) => v.name === 'Steel Dawn')!;
    await awaitQuay(pool, host, ark.id);
    await loadItemCargo(pool, host.playerId, ark.id, COLONIZER_ITEM_KEY);
    await crewArk(parent, ark.id);
    await provisionShip(pool, host.playerId, ark.id, parent.opts);
    await parent.mark('probe on station');
  }
  // This late census may allow the last sailing or protect a residual resident.
  // Never change a cohort to force one outcome.
  await host.tick(end);
  await parent.mark('departure review');
  const world = await parent.world;
  if (!world.embarkable || world.population > 800)
    throw Error('A single ark must have space for all whole travellers.');
  const available = Object.values(world.embarkable).reduce((a,b) => a+b, 0);
  if (!available) throw Error('No travellers are available.');
  console.info('Draxath seats', available, 'remaining', Math.floor(world.population - available));
}

/** The ark, its crew and the first mine of Rysh, by ordinary flights. The
 * caller owns the clock, so another captain can live through the same days. */
export async function settleRysh(
  parent: Settlement,
  beforeLaunch?: (truckId: string) => Promise<void>,
  officersAshore = false,
) {
  const { pool, host } = parent;
  const { playerId, bodyId } = host;
  await buildArk(parent);
  const ships = await fleet(pool, playerId, host.nowMs);
  const ark = ships.find((v) => v.name === 'Steel Dawn')!;
  const truck = ships.find((v) => v.hullCategory === 'cargo')!;
  const flagship = ships.find((v) => v.hullCategory === 'personal')!;
  const here = await parent.world;
  const target = (await visibleBodies(pool, playerId)).find((b) => b.name === 'Rysh' && !b.ownerId)!;
  if (!target) throw Error('Missing temperate settlement.');
  console.log(
    JSON.stringify({
      ships: ships.map((s) => [s.hullCategory, s.status, s.engineType]),
      destination: target.name,
      distance: Math.hypot(target.x - here.x, target.y - here.y),
    }),
  );
  await beforeLaunch?.(truck.id);
  await refuelShip(pool, playerId, ark.id, parent.opts);
  await awaitQuay(pool, host, ark.id);
  await loadItemCargo(pool, playerId, ark.id, COLONIZER_ITEM_KEY);
  await parent.mark('ark equipped');
  await crewArk(parent, ark.id, officersAshore);
  const launch = await parent.world;
  const pop = apportionResidents(
    launch.pyramid,
    Math.max(211, Math.min(490, Math.floor(launch.population) - 105)),
  );
  console.log(JSON.stringify({ pop, available: launch.pyramid }));
  await transferSettlers(pool, playerId, ark.id, { direction: 'embark', ...pop }, parent.opts);
  await provisionShip(pool, playerId, ark.id, parent.opts);
  await awaitQuay(pool, host, ark.id);
  await transferCargo(
    pool,
    playerId,
    ark.id,
    { direction: 'load', resource: 'ore', tons: 1 },
    parent.opts,
  );
  const raw = await moveShip(pool, playerId, ark.id, { bodyId: target.id }, parent.opts);
  await host.tick(+raw.arrivesAt);
  const landing = await colonizeShip(pool, playerId, ark.id, parent.opts);
  await host.tick(+landing.completesAt);
  const colony: IndustryHost = {
    ...host,
    bodyId: target.id,
    get nowMs() {
      return host.nowMs;
    },
    detail: () => planetDetail(pool, playerId, target.id, host.nowMs),
  };
  const story = new Settlement(pool, colony, 'gate', parent.end, 'Rysh');
  await story.mark('new colony');
  const trip = async (shipId: string, dest: string) => {
    const flight = await moveShip(pool, playerId, shipId, { bodyId: dest }, parent.opts);
    await host.tick(+flight.arrivesAt);
    await landShip(pool, playerId, shipId, parent.opts);
    return flight;
  };
  const freight = async (shipId: string, direction: 'load' | 'unload', resource: string, tons: number) => {
    await awaitQuay(pool, host, shipId);
    await transferCargo(pool, playerId, shipId, { direction, resource, tons }, parent.opts);
  };
  await trip(flagship.id, target.id);
  let leg = 0;
  for (let i = 0; i < 3; i++) {
    if (!beforeLaunch) await refuelShip(pool, playerId, truck.id, parent.opts);
    if (i) await trip(truck.id, bodyId);
    await freight(truck.id, 'load', 'ore', 3);
    leg = (await trip(truck.id, target.id)).fuelBurned;
    await freight(truck.id, 'unload', 'ore', 3);
  }
  await story.mark('mine landed');
  await story.build(['mine', 1, 'extract:ore']);
  await story.mark('mine established');
  await bringMeals(story, parent, truck.id, leg, async (run) => {
    // Three holds: two of one good and one of the other, turn about.
    const load: [string, number][] = [['food_3', run % 2 ? 1 : 2], ['water', run % 2 ? 2 : 1]];
    await trip(truck.id, bodyId);
    for (const [resource, tons] of load) await freight(truck.id, 'load', resource, tons);
    await trip(truck.id, target.id);
    for (const [resource, tons] of load) await freight(truck.id, 'unload', resource, tons);
  });
  return { story, truck: truck.id, flagship: flagship.id };
}

/** A party of this size eats its founding stores in under a month (O6.49: 12 T
 * of meals and of water), before a farm can open. The hauler brings more from
 * home while the gas in its tank and on the new world covers the way there and
 * back: home has none left after the departures. */
async function bringMeals(
  colony: Settlement, home: Settlement, truckId: string, leg: number,
  roundTrip: (run: number) => Promise<void>,
) {
  const { pool, host } = home;
  let run = 0;
  for (; run < 2; run++) {
    const truck = (await fleet(pool, host.playerId, host.nowMs)).find((v) => v.id === truckId)!;
    const tank = truck.fuel[truck.fuelType] ?? 0;
    const local = (await colony.world).stock['fuel_' + truck.fuelType]?.amount ?? 0;
    if (tank + local < 2 * leg) break;
    if (tank < 2 * leg && local > 0.01) await refuelShip(pool, host.playerId, truckId, home.opts);
    await roundTrip(run);
  }
  await colony.mark('meals brought, ' + run + ' runs');
}

export async function seedOrbital(pool: pg.Pool, standing = false) {
  const end = Date.now();
  // The town produces the full habitat bill across many shifts. It also
  // needs time to feed the residents and rebuild its departure reserves.
  const host = await beginLocalCareer(pool, pilot, end, 10_000, 'returning-local');
  const parent = new Settlement(pool, host, 'gate', end, 'Draxath');
  let story = parent;
  try {
    ({ story } = await settleRysh(parent));
    await develop(story, standing);
  } catch (reason) {
    await story.mark('failed');
    throw reason;
  }
}

async function develop(s: Settlement, standing: boolean) {
  await harvestRysh(s);
  await expansion(s, standing);
}

/** From a single mine to a colony that feeds itself. The farm comes first: the
 * meals brought from home do not last until the whole industry stands.
 *
 * @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.196. A story with a short
 * window doubles the silicon on traces and raises the hydrogen well at once:
 * the fields and the waterworks would otherwise wait for them. It also keeps
 * its two depots at the second level. */
export async function harvestRysh(s: Settlement, short = false) {
  const { placementCost, levelUpCost } = BUILDINGS.mine;
  await s.produce({ ore: short ? 32 + placementCost.ore! + levelUpCost[0]!.ore! : 32 });
  await s.build(
    ['mine', 1, 'extract:carbon'],
    ['mine', 1, 'extract:hydrogen'],
    ['mine', 1, 'extract:oxygen'],
    ['mine', 1, 'extract:silicon'],
    ...(short ? [['mine', 1, 'extract:silicon'] as ['mine', number, string]] : []),
  );
  if (short) await s.upgrade((b) => b.recipe === 'extract:hydrogen');
  // The research and the plot of the two food works.
  await s.produce({ ore: 23, hydrogen: 16, carbon: 23 });
  await s.build(['waterworks', 1, 'water'], ['farm', 1, 'food_3']);
  await s.produce({ water: 30, food_3: 25 });
  await s.mark('first meals');
  await s.produce({ ore: 64 });
  await s.build(['mine', 1, 'extract:uranium'], ['mine', 1, 'extract:lithium']);
  await s.produce({
    ore: 135,
    carbon: 92,
    hydrogen: 82,
    oxygen: 82,
    uranium: 11,
    lithium: 18,
    silicon: 50,
  });
  await s.mark('mine industry');
  await s.build(['smelter', 1, 'steel_l']);
  await s.build(['residential']);
  await s.upgrade((b) => b.recipe === 'extract:ore');
  // Cultured meals feed the Humans of the colony by half (DESIGN_GUIDE §4.2).
  await s.produce({ ore: 20, water: 77 });
  await s.produce({ water: 35, food_3: 55 });
  await s.produce({ ore: 90, water: 85, steel_l: 35, carbon: 95 });
  await s.close((b) => b.key === 'residential');
  await s.produce({ ore: 160, hydrogen: 110, oxygen: 60, steel_l: 64, carbon: 90, silicon: 63 });
  await s.produce({ water: 118 });
  await s.produce({ food_3: 80, water: 35 });
  await s.mark('food security');
  // The next two upgrades and the housing are paid in carbon as well.
  await s.produce({ carbon: 20 });
  await s.upgrade((b) => (b.recipe === 'extract:hydrogen' && b.level === 1) || b.recipe === 'extract:ore');
  await s.build(['residential'], ['mine', 1, 'extract:silicon']);
  await s.produce({ ore: 115, water: 70, steel_l: 60 });
  await s.build(['depot'], ['depot']);
  await s.close((b) => b.key === 'residential');
  await s.upgrade((b) => b.key === 'depot');
  // The third level of the depots takes a long bill of ore and steel. A short
  // window stops at the second, which already holds its reserve.
  if (!short) {
    await s.produce({ ore: 212, steel_l: 108 });
    await s.upgrade((b) => b.key === 'depot');
  }
  await s.mark('capacity expanded');
  await s.mark('first self sustained harvest');
}

// The whole hull costs more than the store can hold. Plan a few shifts
// ahead and always read back paid grams before ordering the next supplies.
export function yardSupply(work: { price: ResourceBundle; taken: ResourceBundle }) {
  const aim = (good: keyof ResourceBundle, cap: number) =>
    Math.min(cap, Math.ceil(Math.max(0, (work.price[good] ?? 0) - (work.taken[good] ?? 0))));
  return {
    steel_h: aim('steel_h', 240),
    fuel_cells: aim('fuel_cells', 140),
    crystal_temperate: aim('crystal_temperate', 48),
  };
}

// Adjust the schedule at each shift. Farming, glass and cells all use
// silicon. Keep an actual water and silicon buffer between runs.
export async function campaign(
  s: Settlement, goals: ResourceBundle, maxTurns = 160, stopAt?: ResourceBundle, feedYard = false,
) {
  const enough = (line: string, quantity: number) =>
    quantity - (line === 'food_3' || line === 'water' ? 6 : 0);
  for (let i = 0; i < maxTurns; i++) {
    const w = await s.world;
    if (w.storageU >= 1 || Object.keys(w.clockDeadlines).length)
      throw Error('Storage / survival ' + w.storageUsedT + ' ' + JSON.stringify(w.clockDeadlines));
    const housed = w.buildings.some((b) => b.key === 'residential');
    if (w.population < 80) throw Error('No demographic recovery');
    // A laden warehouse needs every depot hand (O5.23). The mayor then keeps a
    // larger town, so that the lines are still staffed beside the depots.
    const town = w.storageUsedT > 2400 ? { low: 640, high: 900 } : { low: 485, high: 760 };
    if (housed && w.population > town.high) {
      await s.close((b) => b.key === 'residential');
      continue;
    }
    if (!housed && w.population < town.low) {
      if ((w.stock.ore?.amount ?? 0) >= 12 && (w.stock.carbon?.amount ?? 0) >= 12) {
        await s.build(['residential']);
        continue;
      }
      const wait = await s.run(w, { ore: 80, carbon: 55 }, 3);
      await s.pass(days(wait));
      continue;
    }
    if (stopAt && Object.entries(stopAt).every(([key, amount]) => (w.stock[key]?.amount ?? 0) >= amount)) {
      await s.run(w, {}, 1);
      return;
    }
    const assembly = feedYard && w.orders.find(work => work.kind === 'habitat');
    if (feedYard && !assembly) {
      if (!w.orbital?.hull.readyAt || w.orbital.hull.assembling) throw Error('Assembly left the yard unfinished.');
      await s.run(w, {}, 1);
      return;
    }
    const book = {
      ore: 60,
      carbon: 55,
      hydrogen: 48,
      oxygen: 30,
      silicon: 36,
      water: 82,
      food_3: 73,
      ...goals,
      ...(assembly && yardSupply(assembly)),
    };
    if (!assembly && Object.entries(book).every(([k, n]) => (w.stock[k]?.amount ?? 0) >= enough(k, n))) {
      await s.run(w, {}, 1);
      return;
    }
    const order: ResourceBundle = {};
    for (const [k, n] of Object.entries(book)) {
      if ((w.stock[k]?.amount ?? 0) >= enough(k, n)) continue;
      // Heavy steel is ordered a shift at a time, what the foundry can turn in
      // the longest one: a player does not mine the uranium of the whole order
      // into the room the steel will need.
      order[k as keyof ResourceBundle] = k === 'steel_h'
        ? Math.min(n + 2, (w.stock.steel_h?.amount ?? 0) + 120) : n + 3;
    }
    // Split the harvest to avoid tying up the last drinking water.
    if ((w.stock.water?.amount ?? 0) < 40 && (w.stock.food_3?.amount ?? 0) > 27) delete order.food_3;
    const span = await s.run(w, order, 6);
    if (i % 20 === 19) await s.mark('factory');
    await s.pass(days(span));
  }
  throw Error('Unmet ' + JSON.stringify(goals));
}
async function expansion(s: Settlement, standing: boolean) {
  const { playerId, bodyId } = s.host;
  await campaign(s, { ore: 240, steel_l: 105 });
  await s.mark('hub');
  await s.build(
    ['crystal_extractor', 1, 'extract:crystal_temperate'],
    ['refinery', 1, 'cells_from_temperate'],
  );
  await s.close((b) => b.recipe === 'extract:lithium');
  await campaign(s, { ore: 420, steel_l: 249, fuel_cells: 90 });
  await s.mark('agencies');
  for (const node of ['spaceport', 'shipyard', 'colony_program'] as const) {
    if (!(await s.world).tech.unlocked.includes(node))
      await unlockNode(s.pool, playerId, bodyId, node, s.host.nowMs);
  }
  await campaign(s, { ore: 425, steel_l: 198, carbon: 155 });
  await s.build(['depot', 3], ['depot', 3]);
  const foundry = (await s.world).buildings.find((b) => b.key === 'smelter')!;
  const changed = await retoolBuilding(s.pool, playerId, bodyId, foundry.id, 'steel_h', s.opts);
  if (changed.completesAt) await s.host.tick(+changed.completesAt);
  await s.mark('heavy');
  await campaign(s, { steel_h: 1000, crystal_temperate: 200, fuel_cells: 500 }, 350);
  await s.mark('gate research');
  await unlockNode(s.pool, playerId, bodyId, 'stargate_yard', s.host.nowMs);
  await s.mark('T4 paid');
  await research(s, standing);
}
async function research(s: Settlement, standing: boolean) {
  const { playerId, bodyId } = s.host;
  await campaign(s, { ore: 216, uranium: 56, steel_h: 35 });
  await s.upgrade((b) => b.recipe === 'extract:uranium' || b.key === 'smelter');
  await s.mark('L2 flux and smelter');
  const node = 'artificial_planet_yard' as const;
  for (let n = 0; n < 10; n++) {
    const w = await s.world;
    if (w.tech.unlocked.includes(node)) break;
    const p = w.civil.projects[node];
    const delivery = {
      steel: Math.min(800, p.total.steel - p.paid.steel),
      cells: Math.min(480, p.total.cells - p.paid.cells),
      crystal: Math.min(160, p.total.crystal - p.paid.crystal),
      cores: 0,
    };
    await campaign(
      s,
      { steel_h: delivery.steel, fuel_cells: delivery.cells, crystal_temperate: delivery.crystal },
      300,
    );
    await deliverResearch(
      s.pool,
      playerId,
      bodyId,
      { node, total: p.total, revision: p.revision, delivery },
      s.host.nowMs,
    );
    await s.mark('industrial licence ' + (n + 1));
  }
  await s.mark('T5 paid');
  await assemble(s, standing);
}
async function assemble(s: Settlement, standing: boolean) {
  // Build storage before accumulating the full charge for the building.
  await campaign(s, { ore: 245, steel_h: 89, fuel_cells: 140 });
  await s.build(['depot', 3]);
  await campaign(s, { ore: 180, steel_h: 540, crystal_temperate: 210, fuel_cells: 1504 }, 420);
  await s.mark('launch infrastructure reserve');
  const spare = (await s.world).buildings.find((b) => b.recipe === 'extract:silicon')!;
  await s.close((b) => b.id === spare.id);
  await s.build(['depot', 3]);
  // The real installation bill takes precedence over intermediate targets
  // when the warehouse can barely accommodate both.
  const installation = resolveCost(
    BUILDINGS.artificial_planet_yard.placementCost,
    (await s.world).climate,
  );
  const reserves: ResourceBundle = {
    ore: 23,
    carbon: 23,
    hydrogen: 14,
    oxygen: 10,
    silicon: 18,
    water: 66,
    food_3: 48,
  };
  for (const [key, n] of Object.entries(installation)) reserves[key as keyof ResourceBundle] = n + 1;
  await campaign(s, reserves, 480, installation);
  await s.mark('installation bill');
  // Retire one depot and free up the area only once the order is ready.
  await s.close((b) => b.key === 'residential');
  await s.build(['artificial_planet_yard']);
  const spareDepot = (await s.world).buildings.find((b) => b.key === 'depot')!;
  await s.close((b) => b.id === spareDepot.id);
  await s.mark('yard available');
  await train(s, standing);
}
async function train(s: Settlement, standing: boolean) {
  const { playerId, bodyId } = s.host;
  const yard = (await s.world).buildings.find((b) => b.key === 'artificial_planet_yard')!;
  const depot = (await s.world).buildings.find((b) => b.key === 'depot')!;
  await s.close((b) => b.id === depot.id);
  await s.build(['mine', 1, 'extract:silicon']);
  // Store the actual modules. Agreeing to a bill no longer clears a slot.
  // The ten places of the ground are then all needed: the part that the
  // founders left behind waits in the hold of the hauler.
  const hauler = (await fleet(s.pool, playerId, s.host.nowMs)).find((v) => v.hullCategory === 'cargo')!;
  const spare = 'metamorphic_hull';
  await loadItemCargo(s.pool, playerId, hauler.id, spare);
  for (let n = (await s.world).colony.stored; n < HABITAT.price.cores; n++) {
    await campaign(s, { carbon: 230, hydrogen: 130 });
    await crewService(s.pool, s.host, 'workshop');
    const part = await fabricateGear(s.pool, playerId, bodyId, COLONIZER_ITEM_KEY, s.opts);
    await s.host.tick(+part.completesAt);
    await s.settleLine();
  }
  const w = await s.world;
  if (w.colony.stored < HABITAT.price.cores) throw Error('The yard needs every completed colonizer.');
  const p = w.orbital!.hull;
  const delivery = standing ? { ...p.total } : {
    steel: p.total.steel - finalDelivery.steel, cells: p.total.cells - finalDelivery.cells,
    crystal: p.total.crystal - finalDelivery.crystal, cores: p.total.cores,
  };
  await crewService(s.pool, s.host, 'artificial_planet_yard');
  const bill = await deliverHabitat(s.pool, playerId, bodyId,
    { id: p.id, buildingId: yard.id, revision: p.revision, total: p.total, delivery }, s.host.nowMs);
  if (standing) {
    if (!bill.assembling) throw Error('Assembly unavailable');
    await campaign(s, {}, 3600, undefined, true);
    await unloadItemCargo(s.pool, playerId, hauler.id, spare);
    await s.mark('habitat delivered');
  } else {
    await s.mark('bill awaiting agreement');
  }
  await provision(s, standing);
}

export async function provision(s: Settlement, standing: boolean) {
  const objective = {
    ore: 125,
    carbon: 95,
    hydrogen: 130,
    oxygen: 60,
    silicon: 72,
    water: 295,
    food_3: 304,
    steel_h: 46,
    crystal_temperate: 26,
    fuel_cells: 330,
  };
  await campaign(s, objective, 400);
  await s.mark('departure reserves');
  // Nothing is left to gather: the story only waits for the opening (O6.95).
  s.host.arrived?.();
  if (s.end - s.host.nowMs < days(6)) throw Error('Not enough time to prepare test residents');
  // Maintain a working world until the date of the opening. The age rule
  // remains independent of the sector clock. All orders use normal services.
  while (true) {
    const w = await s.world;
    const rem = (s.end - s.host.nowMs) / day;
    if (rem < 0.002) break;
    if (w.population < 100 || w.storageU >= 1 || Object.keys(w.clockDeadlines).length)
      throw Error('Unstable living reserves');
    const housed = w.buildings.some((b) => b.key === 'residential');
    if (rem > 1) {
      if (housed && w.population > 640 && rem > 44) {
        await s.close((b) => b.key === 'residential');
        continue;
      }
      if (!housed && (w.population < 415 || rem <= 44)) {
        await s.build(['residential']);
        continue;
      }
    }
    const goal: ResourceBundle = {};
    for (const [key, n] of Object.entries(objective)) {
      if (n - (w.stock[key]?.amount ?? 0) > 35) goal[key as keyof ResourceBundle] = n;
    }
    const dt = Math.min(6, rem);
    await s.run(w, goal, dt);
    await s.pass(Math.min(days(dt), s.end - s.host.nowMs));
  }
  const ready = await s.world;
  await s.mark('orbital opening');
  if (
    ready.orbital?.cabins.issue ||
    !ready.orbital?.hull.id ||
    ready.machining.length ||
    ready.orbital?.hull.assembling || !!ready.orbital?.hull.readyAt !== standing ||
    ready.population < 445
  )
    throw Error('Missing opening reserve ' + JSON.stringify(ready.orbital?.cabins));
  console.log(
    JSON.stringify({
      profile: standing ? 'standing' : 'funding',
      project: ready.orbital.hull,
      crew: ready.orbital.cabins,
      berths: (await fleet(s.pool, s.host.playerId, s.host.nowMs)).map((v) => [v.name, v.status]),
    }),
  );
}
