/** @spec docs/BACKLOG.md#O2-39 | docs/BALANCE_LOG.md Round 39 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/BALANCE_LOG.md Round 42 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/FLIGHT.md §§1–6/12 | docs/DESIGN_GUIDE.md §§1–8/11–12/17/19 | docs/BALANCE_LOG.md Rounds 9–12 */
import { BUILDINGS, BUILD_HOURS_BY_LEVEL, DEMOLISH_HOURS, DEMOLISH_REFUND_RATIO, type BuildingKey } from '../buildings.js';
import { STARTER_PRE_UNLOCKED, TECH_NODES, archetypeAllows, planetTechAvailability, type TechNodeKey } from '../techtree.js';
import { HULLS, PROBE, BUILD_FUEL_FRACTION, MIN_CREW, SHIP_BUILD_HOURS, shipBuildCost, probeBuildCost,
  buildableSizes, containersUsedTotal } from '../ships.js';
import { packMeals } from '../meals.js';
import { crewMeals, crewNeeds, STARTER_ALLOWANCE_DAYS } from '../crewSupplies.js';
import { apportionPeoples, residentTotals } from '../residents.js';
import { flightDrive, returnPassage } from '../flight.js';
import { jobsOptimal, boardingCapacity, hasResidents } from '../popv2.js';
import { BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL } from '../constants.js';
import { EFFICIENCY_MU, STORAGE_BRAKE_START } from '../formulas.js';
import { minimumEmbarkation, settlerTripRisk, settlerLosses, apportionResidents, COLONIZER_ITEM_KEY,
  canSettleWithHull, canColonizeBody } from '../colonization.js';
import { RECIPES, COLONY_MIN_SETTLERS, COLONY_ESTABLISH_HOURS } from '../recipes.js';
import { POD_MIN_ACCOUNT_AGE_DAYS, POD_DAILY_CAP, rollPodNpc, podPrices } from '../pods.js';
import { ALL_RESOURCE_IDS, resolveCost, type ResourceId, type ResourceBundle } from '../resources.js';
import { SeededStream } from '../rng.js';
import { DAY_MS, STUDY_SEED, civic, count, entries, mass, settleDay, shift, starterWorld, type Line, type ShiftObserver } from './starterWorld.js';

export const OPENINGS = ['idle', 'life', 'control', 'reserve', 'early', 'paired'] as const;
export type Opening = typeof OPENINGS[number];
export type History = 'fresh' | 'returning';
export type Milestone = 'starterShip' | 'probe' | 'survey' | 'trade' | 'firstFlight' | 'ore2' | 'ore3' |
  'smelter' | 'housing' | 'secondSmelter' | 'refinery' | 'port' | 'yard' | 'firstBuild' | 'colonyKit' |
  'refill' | 'crew' | 'embark' | 'landfall' | 'owned';
type Dates = Partial<Record<Milestone, number>>;
export type Snapshot = {
  population: number; stock: ResourceBundle; natural: number; illness: number; unemployment: number;
  famine: number; births: number; employed: number; vacancies: number; storage: number; noOrePath: boolean;
};
export interface OpeningOptions {
  policy?: Opening;
  history?: History;
  scale?: 1 | 3600;
  /** Use the first yard order for Cargo S and end there. This is a separate career. */
  cargoFirst?: boolean;
  /** Counterfactual, tested on the Civil M hull only. */
  civilSteel?: number;
  /** Counterfactual minimum extraction reserve, never added to usable stock. */
  oreFloor?: number;
  /** Stop building surplus steel at the last invoice, then sell surplus carbon to the pod shop. */
  diversify?: boolean;
  /** If neither wild world is temperate, pay for and carry an extra tonne of oxygen. */
  allowExtreme?: boolean;
  /** Record each six-hour staffing decision in addition to command receipts. */
  traceShifts?: boolean;
  /** Follow ordinary accounts beyond day ten to observe delayed milestones. */
  horizon?: number;
  /** A starting world of three peoples instead of humans only. */
  mixed?: boolean;
  /** Mixed teams never settle: the lowest output they can have. */
  newTeams?: boolean;
  observe?: ShiftObserver;
}

function sum(...bundles: ResourceBundle[]) {
  const result: ResourceBundle = {};
  for (const bundle of bundles) for (const [id, n] of entries(bundle))
    result[id] = (result[id] ?? 0) + n;
  return result;
}

class Shortfall extends Error {}
const epsilon = 1e-8;

/** A paid, fixed policy. No world is rerolled. All changes are private to the run.
 * A six-hour decision cadence permits fully funded input reservations. After L3 we
 * reserve the entire machining invoice before a job and serialize construction:
 * no unpaid work, no borrowing from future output and no queue contention. */
export function opening(index: number, options: OpeningOptions = {}) {
  const { policy = 'reserve', history = 'returning', scale = 1, horizon = 90 } = options;
  const ship = options.cargoFirst ? HULLS.cargo_s : HULLS.civil_m;
  const hullCost = { ...shipBuildCost(ship, 1) };
  if (options.civilSteel !== undefined) hullCost.steel_l = options.civilSteel;
  if ((options.cargoFirst && options.civilSteel !== undefined) || !OPENINGS.includes(policy) || !['fresh', 'returning'].includes(history) || ![1, 3600].includes(scale) ||
      !Number.isSafeInteger(options.oreFloor ?? 0) || (options.oreFloor ?? 0) < 0 || !Number.isInteger(horizon) || horizon < 10 || horizon > 120 ||
      !Number.isSafeInteger(hullCost.steel_l) || hullCost.steel_l! <= 0)
    throw new RangeError('Invalid opening study');
  const world = starterWorld(index, options.mixed);
  world.newTeams = options.newTeams ?? false;
  const { seed, fuel, stock } = world;
  const initial = { ...stock };
  const originalOre = world.deposits.ore!;
  const injected = Math.max(0, (options.oreFloor ?? 0) - originalOre);
  world.deposits.ore = originalOre + injected;
  const dna = planetTechAvailability(seed);
  const known = new Set(STARTER_PRE_UNLOCKED);
  const sites: Line[] = [];
  const dates: Dates = { starterShip: 0 };
  const state = { over: 0, illness: 0, deadlines: {} };
  const losses = { natural: 0, unemployment: 0, famine: 0, illness: 0, births: 0 };
  const audit: Array<{ day: number; event: string; stock: ResourceBundle }> = [];
  const log = (event: string) => audit.push({ day, event, stock: { ...stock } });
  const snapshots: Snapshot[] = [];
  const crew: number[] = [];
  const dayMs = DAY_MS / scale;
  const distance = world.neighbor;
  let expeditionClimate: string | null = null;
  let day = 0, blocked: string | null = null, bill: ResourceBundle = {};
  const reserve = policy !== 'control';
  let stage = 'opening', burned = 0, returnShort = 0;
  let maxStorage = mass(stock) / world.cap, missing = 0, deadInTransit = 0, tank = 0;
  let goals: ResourceBundle = {};
  const metal = BUILDINGS.smelter;
  const uranium = metal.unlockCost.uranium! + (policy === 'paired' ? 2 : 1) * metal.placementCost.uranium!;
  const lithium = BUILDINGS.crystal_extractor.unlockCost.lithium! + BUILDINGS.crystal_extractor.placementCost.lithium!;
  const uses = (r: ResourceId) => stock[r] ?? 0;
  const has = (cost: ResourceBundle) => entries(cost).every(([r, n]) => uses(r) + epsilon >= n);
  const tiles = () => sites.filter(b => BUILDINGS[b.key].usesTile).length;
  const orePath = () => sites.some(b => b.output === 'ore') ||
    (uses('ore') >= BUILDINGS.mine.placementCost.ore! && tiles() < world.tiles);
  function pay(cost: ResourceBundle) {
    if (!has(cost)) throw new Shortfall('unpaid ' + stage);
    for (const [r, n] of entries(cost)) stock[r] = Math.max(0, uses(r) - n);
  }
  function advance(hours: number) {
    if (!(hours > 0) || hours % 6) throw new RangeError('Invalid shift');
    for (let h = 0; h < hours; h += 6) {
      if (day >= horizon) throw new Shortfall('horizon: ' + stage);
      if (options.traceShifts) log('shift');
      const rates = shift(world, sites, goals, 0.25, options.observe);
      day += 0.25;
      maxStorage = Math.max(maxStorage, mass(stock) / world.cap);
      if (day % 1) continue;
      const stats = settleDay(world, sites, rates, day, scale, state);
      for (const name of Object.keys(losses) as (keyof typeof losses)[]) losses[name] += stats[name];
      if (day <= 10) {
        const ideal = sites.filter(b => b.active).reduce((n, b) =>
          n + Math.round(EFFICIENCY_MU * jobsOptimal(b.key, b.level, count(world.pyramid))), 0);
        snapshots.push({ ...losses, stock: { ...stock }, population: count(world.pyramid), employed: stats.workers,
          vacancies: Math.max(0, ideal - stats.workers), storage: mass(stock) / world.cap, noOrePath: !orePath() });
      }
      if (!hasResidents(count(world.pyramid))) throw new Shortfall('extinction');
      if (Object.keys(state.deadlines).length) throw new Shortfall('survival');
    }
  }
  function waitFor(label: string, cost: ResourceBundle) {
    stage = label;
    bill = cost;
    goals = { ore: Math.max(90, cost.ore ?? 0), carbon: 35, lithium, uranium,
      silicon: 45, crystal_temperate: 45, fuel_cells: 90, steel_l: Math.max(130, cost.steel_l ?? 0) };
    if (options.diversify && label === 'learn colony_program') goals.steel_l = cost.steel_l!;
    // Preserve the immediate invoice as well as future raw inputs.
    for (const [r, n] of entries(cost)) goals[r] = Math.max(goals[r] ?? 0, n);
    while (!has(cost)) {
      if (mass(stock) >= world.cap) throw new Shortfall('storage');
      if (entries(cost).some(([r, n]) => n > uses(r) + epsilon && !sites.some(b => b.active && b.output === r)))
        throw new Shortfall('missing line: ' + label);
      advance(6);
    }
  }
  function save(label: string, cost: ResourceBundle) {
    waitFor(label, cost);
    pay(cost);
    log(label);
    bill = {};
  }
  function research(key: TechNodeKey) {
    if (known.has(key)) return;
    if (!dna.available.has(key) || !archetypeAllows('civic', key) ||
        TECH_NODES[key].prerequisites.some(k => !known.has(k))) throw new Shortfall('research: ' + key);
    save('learn ' + key, resolveCost(TECH_NODES[key].unlockCost, 'temperate'));
    known.add(key);
  }
  type Order = [BuildingKey, ResourceId?, Line['recipe']?];
  function build(...orders: Order[]) {
    const group: Line[] = [];
    for (const [key, output, recipe] of orders) {
      const def = BUILDINGS[key];
      if (def.usesTile && tiles() >= world.tiles) throw new Shortfall('tiles: ' + key);
      if ((def.maxInstances ?? Infinity) <= sites.filter(b => b.key === key).length)
        throw new Shortfall('instance limit: ' + key);
      if (recipe && (!RECIPES[recipe].buildings.includes(key) || !output)) throw new Error('Bad recipe');
      if (!recipe && output && sites.some(b => b.output === output)) throw new Error('Duplicate mine');
      research(key);
      save('build ' + (output ?? key), resolveCost(def.placementCost, 'temperate'));
      const line: Line = { key, output, recipe, level: 1, workforce: 0, runPct: 0, active: false };
      sites.push(line);
      group.push(line);
    }
    advance(BUILD_HOURS_BY_LEVEL[0] * civic.industrialDuration);
    for (const b of group) b.active = true;
  }
  function promote(level: 2 | 3) {
    const mine = sites.find(b => b.output === 'ore')!;
    if (mine.level !== level - 1 || dna.maxLevel.get('mine')! < level) throw new Shortfall('ore ceiling');
    save('ore ' + level, BUILDINGS.mine.levelUpCost[level === 2 ? 0 : 1]);
    mine.active = false;
    mine.workforce = 0;
    advance(BUILD_HOURS_BY_LEVEL[level - 1]!);
    mine.level = level;
    mine.active = true;
    dates[level === 2 ? 'ore2' : 'ore3'] = day;
  }
  function removeMine(id: ResourceId) {
    const i = sites.findIndex(s => s.output === id && s.key === 'mine' && s.level === 1);
    if (i < 0) throw new Error('Not a temporary line');
    sites.splice(i, 1);
    stock.ore = uses('ore') + BUILDINGS.mine.placementCost.ore! * DEMOLISH_REFUND_RATIO;
    log('release ' + id);
    advance(DEMOLISH_HOURS);
  }
  function instruments() {
    stage = 'probe';
    pay(probeBuildCost(1));
    const units = Math.min(uses(fuel), PROBE.tankU * BUILD_FUEL_FRACTION);
    pay({ [fuel]: units });
    dates.probe = day;
    const pc = world.wild[0]!.pc;
    if (pc * PROBE.burnUPerPc > units) throw new Shortfall('probe fuel');
    dates.survey = day + Math.ceil(dayMs * pc / PROBE.speedPcPerDay) / dayMs;
    log('probe');
    if (distance > BASE_SKY_PC + TELESCOPE_SCOPE_PC_PER_LEVEL) return;
    const cargo = HULLS.cargo_s;
    const drive = flightDrive({ hullCategory: 'cargo', hullSize: 's', engineType: null, containers: cargo.containers,
      used: 1, upgrades: {}, accessories: ['metamorphic_hull'], conversions: {} }, 0, false, 86_400_000)!;
    const fill = Math.min(uses(fuel), drive.tank);
    // The control refuels and loads BEFORE the navigation check. An
    // unsuccessful loaded departure leaves the ore and fuel aboard.
    pay({ [fuel]: fill, ore: 1 });
    const crewDays = STARTER_ALLOWANCE_DAYS;
    const leg = returnPassage(distance, { ...drive, usable: fill, crewDays });
    if (leg.arrivalFuel >= -epsilon && leg.outboundDays < crewDays) {
      dates.firstFlight = day;
      dates.trade = day + Math.ceil(leg.outboundDays * dayMs) / dayMs;
      burned = leg.burn;
      returnShort = Math.max(0, -leg.fuelMargin);
    }
    log('freighter');
  }
  function industry() {
    const early = policy === 'early', paired = policy === 'paired';
    build(['telescope'], ['probe_pad'], ['mine', 'ore'], ['mine', 'carbon'], ['mine', 'uranium'],
      ['mine', 'lithium'], ['mine', 'silicon']);
    instruments();
    promote(2);
    function smelter() { build(['smelter', 'steel_l', 'steel_l']); }
    if (early) { smelter(); dates.smelter = day; }
    promote(3);
    if (!early) { smelter(); dates.smelter = day; }
    if (paired) waitFor('second furnace input', { uranium: metal.placementCost.uranium! });
    removeMine('uranium');
    if (dna.available.has('residential')) {
      build(['residential']);
      dates.housing = day;
    }
    if (paired) { smelter(); dates.secondSmelter = day; }
    const extractor = BUILDINGS.crystal_extractor;
    research('crystal_extractor');
    waitFor('hold lithium', { lithium: extractor.placementCost.lithium! });
    removeMine('lithium');
    build(['crystal_extractor', 'crystal_temperate']);
    build(['refinery', 'fuel_cells', 'cells_from_temperate']);
    dates.refinery = day;
    build(['spaceport']);
    dates.port = day;
    if (tiles() >= world.tiles) {
      const need = sum(BUILDINGS.shipyard.unlockCost, BUILDINGS.shipyard.placementCost,
        TECH_NODES.colony_program.unlockCost, hullCost);
      goals.fuel_cells = need.fuel_cells!;
      while (uses('fuel_cells') + epsilon < need.fuel_cells!) advance(6);
      removeMine('silicon');
    }
    build(['shipyard']);
    dates.yard = day;
    if (!buildableSizes(1).includes(ship.size)) throw new Shortfall('yard size');
    save(options.cargoFirst ? 'Cargo S' : 'Civil M', hullCost);
    if (options.diversify) goals.steel_l = TECH_NODES.colony_program.unlockCost.steel_l!;
    advance(SHIP_BUILD_HOURS[ship.size]);
    dates.firstBuild = day;
    tank = Math.min(uses(fuel), BUILD_FUEL_FRACTION * ship.tankU);
    pay({ [fuel]: tank });
    log('birth');
    if (options.cargoFirst) return;
    research('colony_program');
    if (!sites.some(b => b.active && b.key === 'spaceport')) throw new Shortfall('no active port');
    dates.colonyKit = day;
  }
  function refill() {
    const fill = Math.min(uses(fuel), ship.tankU - tank);
    pay({ [fuel]: fill });
    tank += fill;
    dates.refill = day;
    log('refill');
  }
  function recruit() {
    // The wait is counted in game days, like `day` (O6.54): the clock speed does not move it.
    // A hull ready before that date waits for its crew while the mines work (O6.49).
    const opensOn = history === 'fresh' ? POD_MIN_ACCOUNT_AGE_DAYS : 0;
    if (day < opensOn) {
      stage = 'account age';
      goals = { ore: 150 };
      while (day < opensOn) advance(6);
    }
    if (MIN_CREW.m > POD_DAILY_CAP) throw new Shortfall('pod quota');
    if (reserve) refill();
    // Fixed, disclosed outside census plus the home's remaining stock.
    // Reprice after each hire. No borrowing, grants or free NPCs.
    const sector = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 1000]));
    for (let i = 0; i < MIN_CREW.m; ) {
      const prices = podPrices(sum(sector, stock));
      const id = ALL_RESOURCE_IDS.filter(k => !k.startsWith('food_') && k !== 'water' && k !== 'fuel_cells' &&
        (!reserve || (!k.startsWith('fuel_') && k !== 'oxygen' && k !== 'hydrogen')))
        .sort((a, b) => uses(b) / prices[b] - uses(a) / prices[a])[0];
      if (id === undefined) throw new Shortfall('no payable pod resource');
      if (uses(id) + epsilon < prices[id]) {
        missing++;
        bill = { [id]: prices[id] };
        if (!reserve) throw new Shortfall('pod price');
        stage = 'pod replacement';
        goals = options.diversify ? { ore: 150, carbon: 150 } : { ore: 150 };
        advance(6);
        continue;
      }
      pay({ [id]: prices[id] });
      bill = {};
      const podStream = new SeededStream(STUDY_SEED, 'pod:captain-' + index + ':' + (i + 1));
      const npc = rollPodNpc(podStream);
      crew.push(npc.role === 'pilot' ? npc.statRolls.settler_risk_reduction ?? 0 : 0);
      i++;
      log('hire ' + id);
    }
    dates.crew = day;
    if (!reserve) refill();
  }
  function land() {
    const legal = world.wild.filter(w => canColonizeBody({ bodyType: 'planet', ownerId: null,
      climate: w.climate }).ok).sort((a, b) => a.pc - b.pc);
    const target = legal.find(w => w.climate === 'temperate') ?? (options.allowExtreme ? legal[0] : undefined);
    if (!target) throw new Shortfall(options.allowExtreme ? 'no legal target' : 'no temperate target');
    expeditionClimate = target.climate;
    const settlers = minimumEmbarkation();
    const available = boardingCapacity(world.pyramid);
    if (count(available) < settlers + 100 || settlers > ship.pax!) throw new Shortfall('home reserve');
    const seats = apportionResidents(available, settlers);
    const party = world.folk ? residentTotals(apportionPeoples(world.folk, seats)) : seats;
    if (count(party) !== settlers || !canSettleWithHull(ship) || crew.length < MIN_CREW.m)
      throw new Shortfall('embarkation');
    const stores = crewNeeds({ human: crew.length, forged: 0, vess: 0 }, ship.survivalCrewDays);
    stage = 'expedition stores';
    const air = target.climate === 'temperate' ? 0 : 1;
    // Real meals from the foods of the world, the fine one first.
    const meals = packMeals(world.stock, crewMeals({ human: crew.length, forged: 0, vess: 0 }, ship.survivalCrewDays));
    if (meals.short) throw new Shortfall('expedition meals');
    pay({ ...meals.draw, water: stores.water, oxygen: stores.oxygen + air });
    const used = containersUsedTotal({ oxygen: air }, [COLONIZER_ITEM_KEY]);
    if (used > ship.containers) throw new Shortfall('colonizer freight');
    const drive = flightDrive({ hullCategory: ship.category, hullSize: ship.size, engineType: null, used, containers: ship.containers,
      upgrades: {}, accessories: ['metamorphic_hull'], conversions: {} }, 0, false, 86_400_000)!;
    const trip = returnPassage(target.pc, { ...drive, usable: tank, crewDays: ship.survivalCrewDays });
    if (trip.arrivalFuel < -epsilon || trip.outboundDays >= ship.survivalCrewDays) throw new Shortfall('voyage fuel');
    dates.embark = day;
    log('embark');
    deadInTransit = settlerLosses(settlers, settlerTripRisk(crew) * civic.settlerRisk, 0).deaths;
    const landfall = day + Math.ceil(trip.outboundDays * dayMs) / dayMs;
    if (landfall > horizon) throw new Shortfall('horizon: arrival');
    dates.landfall = landfall;
    if (settlers - deadInTransit < COLONY_MIN_SETTLERS) throw new Shortfall('arrival headcount');
    const owned = landfall + COLONY_ESTABLISH_HOURS / 24;
    if (owned > horizon) throw new Shortfall('horizon: settlement');
    dates.owned = owned;
  }
  log('spawn');
  try {
    if (policy === 'idle') advance(10 * 24);
    else if (policy === 'life') {
      build(['telescope'], ['probe_pad'], ['mine', 'ore'], ['mine', 'carbon'], ['mine', 'silicon'],
        ['mine', 'hydrogen'], ['mine', 'oxygen']);
      instruments();
      build(['waterworks', 'water', 'water']);
      build(['farm', 'food_3', 'food_3']);
      if (dna.available.has('residential')) {
        build(['residential']);
        dates.housing = day;
      }
      goals = { ore: 100, carbon: 42, hydrogen: 50, oxygen: 25, silicon: 25, food_3: 20, water: 55 };
    } else {
      industry();
      if (!options.cargoFirst) { recruit(); land(); }
    }
  } catch (reason) {
    if (!(reason instanceof Shortfall)) throw reason;
    blocked = reason.message;
    log(blocked);
  }
  if (day < 10) advance((10 - day) * 24);
  if (snapshots.length !== 10) throw new Error('Incomplete opening ' + seed);
  return { index, policy, history, scale, firstHull: options.cargoFirst ? 'cargo_s' : 'civil_m', initial, seed, size: world.size, quality: world.quality,
    tiles: world.tiles, fuel, distance, dates, blocked, bill, missing, deadInTransit, crew: crew.length,
    burned, returnShort, tank, snapshots, audit, maxStorage, brake: maxStorage > STORAGE_BRAKE_START,
    expeditionClimate, temperate: world.wild.some(w => w.climate === 'temperate'),
    originalOre, injected, oreLeft: world.deposits.ore!, finalStock: { ...stock }, folk: world.folk, table: world.table, populationAtDecision: count(world.pyramid) };
}
