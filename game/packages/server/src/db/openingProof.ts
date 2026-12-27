/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { finishWorks } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2/§12 | docs/BALANCE_LOG.md Round 56 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BALANCE_LOG.md Round 46 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §§12, 19 | docs/DAT.md §14.63 | docs/BALANCE_LOG.md Round 43 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/12 | docs/BALANCE_LOG.md Round 33 */
/** @spec docs/BACKLOG.md#O6-40 | docs/DAT.md §14.63 | docs/DESIGN_GUIDE.md §19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–4 | docs/FLIGHT.md §5/§6 | docs/DESIGN_GUIDE.md §17/§19 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DIPLOMACY.md §8 | docs/FLIGHT.md §1/§3/§5 | docs/DESIGN_GUIDE.md §1/§3/§4/§6/§8/§11/§12/§19. */
/**
 * Measured start, no mature host. Run with the isolated development
 * career launcher, one fresh database for each speed and sequence index.
 * A refused launch is evidence and is never repaired by a stock grant.
 */
import { openingIntervals, prioritiseMetal, type OpeningDates } from './openingIntervals.js';
import type pg from 'pg';
import {
  BUILDINGS,
  TECH_NODES,
  RECIPES,
  HULLS,
  COLONIZER_ITEM_KEY,
  COLONY_MIN_SETTLERS,
  COLONY_SEED_STOCK,
  FOOD_VALUE,
  FOODS,
  mealDays,
  mealsOf,
  foundingSupplies,
  headcount,
  homeAfterLaunch,
  stockRunway,
  COLONY_ESTABLISH_HOURS,
  SETTLER_TRIP_RISK_BASE,
  MIN_CREW,
  canColonizeBody,
  engineTravel,
  loadFracPenalty,
  minimumEmbarkation,
  type BuildingKey,
  type CostBundle,
  type ResourceBundle,
  type ResourceId,
  type SupplyLine,
  type TechNodeKey,
} from '@atg/shared';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { registerPlayer, type RegisterResult } from '../services/players.js';
import { visibleBodies, type VisibleBody } from '../services/world.js';
import { listComms, pingBack, sendPing } from '../services/comms.js';
import { executeInnateTrade, listInnateOffers, setInnateOffers } from '../services/market.js';
import {
  CommandError,
  demolishBuilding,
  levelUpBuilding,
  placeBuilding,
  setBuildingSettings,
  unlockNode,
  type PlanetDetail,
} from '../services/planets.js';
import {
  assignCrew,
  buildShip,
  fleet,
  listNpcs,
  moveShip,
  provisionShip,
  refuelShip,
  transferCargo,
} from '../services/ships.js';
import { colonizeShip, transferSettlers } from '../services/colonization.js';
import { openPod, podEligibility, podPricing } from '../services/pods.js';
import { loadItemCargo } from '../services/gear.js';
import {
  beginLocalCareer,
  crewService,
  industryShifts,
  MissingLine,
  LOCAL_CAREER_PASSWORD,
  type IndustryHost,
} from './proofIndustry.js';

const scale = config.TIME_SCALE;
const dayMs = gameDaysToRealMs(1, scale);
const endDay = 100;
/** A crewed expedition kept in port for a played launch. Its captain waited
 * two weeks while the residents ate: the pantry holds little more than the load. */
const launchDay = 62;
const fixed = (n: number) => Number(n.toFixed(5));
const distance = (world: PlanetDetail, b: VisibleBody) => Math.hypot(world.x - b.x, world.y - b.y);
type Site = PlanetDetail['buildings'][number];
type Ordered = [BuildingKey, string?];
const hull = HULLS.civil_m;
const colonyHull = 'First Passage';

function add(...invoices: CostBundle[]) {
  const debt: ResourceBundle = {};
  for (const invoice of invoices)
    for (const [k, n] of Object.entries(invoice)) {
      const key = k === 'crystal_any' ? 'crystal_temperate' : (k as ResourceId);
      debt[key] = (debt[key] ?? 0) + n;
    }
  return debt;
}
const fee = (key: BuildingKey) => add(TECH_NODES[key].unlockCost, BUILDINGS[key].placementCost);
/** The load of the first expedition, its food in real meals. */
const colonyLoad = { meals: COLONY_SEED_STOCK.food_2!, water: COLONY_SEED_STOCK.water!, oxygen: COLONY_SEED_STOCK.oxygen! };
/** The meals of a pantry, all at their value for Humans: the Vess find more in it. */
const mealsIn = (s: PlanetDetail) => FOODS.reduce((sum, food) => sum + holds(s, food) * FOOD_VALUE[food].human, 0);
/** The preserved food that brings a pantry to these meals. The residents eat it
 * first, so what it already holds of the other foods stays. */
const mealGoal = (s: PlanetDetail, meals: number): ResourceBundle => {
  const missing = meals - (mealsIn(s) - holds(s, 'food_2'));
  return missing > 0 ? { food_2: missing } : {};
};
const holds = (s: PlanetDetail, r: string) => s.stock[r]?.amount ?? 0;
/** Food and water kept at home once the expedition has taken its share. */
const homeReserve = 5;
/** What the residents eat while the mines and the farm are built. */
const eatenMeanwhile = 12;
/** Without a farm, the same wait is only the hull, the program and the crew. */
const waitWithoutFarm = 20;
/** The cell line closes with a margin over the bill: the Forged at home keep
 * using cells until it is paid, and nothing makes new ones. */
const cellMargin = 3;
/** What the pantry must hold before the cell line closes for good. The margin
 * is set aside once: a world that has already lost its silicon mine lives on
 * it, and owes only the bill. */
const lastCells = ({ fuel_cells }: ResourceBundle, margin = cellMargin): ResourceBundle =>
  (fuel_cells ? { fuel_cells: fuel_cells + margin } : {});
/** The crew takes its own air, and the residents keep breathing. */
const airForTravel = 8;
/** People keep eating between the order and the last batch. */
const spareInputs = 7;
const covers = (s: PlanetDetail, bill: ResourceBundle) =>
  Object.entries(bill).every(([key, n]) => holds(s, key) >= n);

interface Milestones extends OpeningDates {
  contactDays?: number;
  firstTradeDays?: number;
  firstTradePc?: number;
  firstTradeReturnDeficit?: number;
  replacementShifts?: number;
  recruitmentWaitDays?: number;
  suppliesReadyDays?: number;
  firstTradeBlocked?: string;
  colonyCrewMissing?: number;
  colonyBlocked?: string;
}

export const policies = [
  'control',
  'reserve',
  'early',
  'dual',
  'paired',
  'steady',
  'priority',
  'late',
] as const;
type Policy = (typeof policies)[number];

class Shortfall extends Error {}

/** A single sequential decision log. Reading a discovery does not grant
 * the destination. Each departure or purchase goes through its service. */
class Opening {
  private readonly stats: Milestones = {};
  private readonly waypoints = [1, 3, 7, 8, 15, 30, 45, 60, 75, 90];
  private saleAt?: number;
  private destination?: VisibleBody;
  private housing = false;
  private readonly started = Date.now();

  constructor(
    private readonly pool: pg.Pool,
    private readonly owner: IndustryHost,
    private readonly merchant: RegisterResult,
    private readonly index: number,
    private readonly policy: Policy,
    private readonly atLaunch: boolean,
  ) {}

  get opts() {
    return { nowMs: this.owner.nowMs, timeScale: scale };
  }
  get day() {
    return (this.owner.nowMs - this.owner.registeredAtMs) / dayMs;
  }

  private line(phase: string, extra: Record<string, unknown> = {}) {
    console.info(
      JSON.stringify({
        career: 'opening',
        index: this.index,
        policy: this.policy,
        scale,
        phase,
        elapsedGameDays: fixed(this.day),
        elapsedRealSecondsAtScale: fixed((this.owner.nowMs - this.owner.registeredAtMs) / 1000),
        ...extra,
      }),
    );
  }

  private async measure(phase: string) {
    const world = await this.owner.detail();
    const stock: Record<string, number> = {};
    for (const key of [
      'ore',
      'carbon',
      'silicon',
      'steel_l',
      'uranium',
      'lithium',
      'crystal_temperate',
      'fuel_cells',
      'fuel_hot',
      'fuel_cold',
      'fuel_gas',
      'oxygen',
      'hydrogen',
      'water',
      'sulfur',
      ...FOODS,
    ])
      stock[key] = fixed(holds(world, key));
    this.line(phase, {
      residents: world.population,
      workers: world.workforceAssigned,
      available: world.workforceAssignable,
      unemployment: fixed(world.demographics.unemploymentRate),
      housing: world.demographics.residentialLevel,
      birthsPerDay: fixed(world.demographics.birthsPerDay),
      capacityT: world.storageCapT,
      storedT: fixed(world.storageUsedT),
      stock,
      mortalityClocks: Object.keys(world.clockDeadlines),
      active: world.buildings
        .filter((b) => b.status === 'active')
        .map((b) => [b.recipe ?? b.key, b.level, b.workforce, b.runPct])
        .sort(),
    });
  }

  private async next(untilMs: number) {
    const limit = this.owner.registeredAtMs + Math.round(dayMs * (this.atLaunch ? launchDay : endDay));
    if (untilMs > limit) throw new Shortfall('The observation period ended before the planned launch.');
    while (this.owner.nowMs < untilMs) {
      const checkpoint =
        this.owner.registeredAtMs + Math.round((this.waypoints[0] ?? Number.POSITIVE_INFINITY) * dayMs);
      const next = Math.min(untilMs, this.saleAt ?? Number.POSITIVE_INFINITY, checkpoint);
      await this.owner.tick(next);
      if (next === this.saleAt) {
        this.saleAt = undefined;
        await this.trade();
      }
      if (next === checkpoint) {
        this.waypoints.shift();
        await this.measure('checkpoint');
      }
    }
  }

  private async queue(...orders: Ordered[]) {
    const world = await this.owner.detail();
    const free = Array.from({ length: world.tiles }, (_v, i) => i).filter((slot) =>
      world.buildings.every((s) => s.tileIndex !== slot),
    );
    const { playerId, bodyId, nowMs } = this.owner;
    const known = new Set(world.tech.unlocked);
    for (const [key, recipe] of orders) {
      if (!known.has(key)) {
        await unlockNode(this.pool, playerId, bodyId, key, nowMs);
        known.add(key);
      }
      const tile = free.shift();
      if (tile === undefined) throw new Shortfall(`No free tile for ${key}.`);
      await placeBuilding(this.pool, playerId, bodyId, key, tile, { ...this.opts, recipe });
    }
    await this.delivered();
  }
  private async close(matches: (s: Site) => boolean) {
    const world = await this.owner.detail();
    const { playerId, bodyId } = this.owner;
    let at = this.owner.nowMs;
    for (const s of world.buildings.filter(matches)) {
      const { completesAt } = await demolishBuilding(this.pool, playerId, bodyId, s.id, this.opts);
      at = Math.max(at, completesAt.getTime());
    }
    await this.next(at);
  }
  private async expandOre() {
    const world = await this.owner.detail();
    const ore = world.buildings.find((b) => b.recipe === 'extract:ore')!;
    await levelUpBuilding(this.pool, this.owner.playerId, this.owner.bodyId, ore.id, this.opts);
    await this.delivered();
  }

  private async hail() {
    const { playerId, spawn } = this.owner;
    const world = await this.owner.detail();
    const seen = await visibleBodies(this.pool, playerId);
    this.destination = seen
      .filter((b) => b.bodyType === 'planet' && !b.ownerId && b.climate === 'temperate' && !b.annihilated)
      .sort((a, b) => distance(world, a) - distance(world, b))[0];
    const port = seen.find((b) => b.id === this.merchant.spawn.starterPlanetId);
    if (!port) {
      this.stats.firstTradeBlocked = 'The paid instrument cannot see the outpost.';
      this.line('no contact', { reason: this.stats.firstTradeBlocked });
      return;
    }
    const hail = await sendPing(this.pool, playerId, port.id);
    const answer = await pingBack(this.pool, this.merchant.playerId, hail.pingId);
    if (!(await listComms(this.pool, playerId)).channels.some((c) => c.id === answer.channelId)) {
      throw new Error('The reply failed to establish a channel.');
    }
    this.stats.contactDays = fixed(this.day);
    const pc = distance(world, port);
    this.stats.firstTradePc = fixed(pc);
    const cargo = HULLS.cargo_s;
    const load = loadFracPenalty(1, cargo.containers, ['metamorphic_hull']);
    const hauler = (await fleet(this.pool, playerId, this.owner.nowMs)).find((s) => s.id === spawn.cargoShipId);
    const engine = engineTravel('cargo', hauler?.engineType);
    this.line('returned hail', {
      destination: port.name,
      pc: fixed(pc),
      loadedFuel: fixed(pc * cargo.burnUPerPc * load.burnMult * engine.burn),
      tank: cargo.tankU,
      loadedDays: fixed(pc / (cargo.speedPcPerDay * load.speedMult * engine.speed)),
      wild: this.destination?.name ?? null,
      wildPc: this.destination ? fixed(distance(world, this.destination)) : null,
    });

    await setInnateOffers(this.pool, this.merchant.playerId, port.id, [
      { sell: 'water', want: 'ore', price: 1, keepFloorT: 10 },
    ]);
    await refuelShip(this.pool, playerId, spawn.cargoShipId, this.opts);
    await transferCargo(
      this.pool,
      playerId,
      spawn.cargoShipId,
      { resource: 'ore', tons: 1, direction: 'load' },
      this.opts,
    );
    try {
      const flight = await moveShip(
        this.pool,
        playerId,
        spawn.cargoShipId,
        { bodyId: port.id },
        this.opts,
      );
      this.saleAt = flight.arrivesAt.getTime();
      this.line('first freight departure', { fuel: fixed(flight.fuelBurned) });
    } catch (reason) {
      if (!(reason instanceof CommandError)) throw reason;
      this.stats.firstTradeBlocked = reason.message;
      this.line('first freight refusal', { code: reason.code, reason: reason.message });
    }
  }

  private async trade() {
    const { playerId, spawn, nowMs } = this.owner;
    const body = this.merchant.spawn.starterPlanetId;
    try {
      const offers = await listInnateOffers(this.pool, playerId, body, nowMs);
      const offer = offers.find((o) => o.sell === 'water' && o.want === 'ore');
      if (!offer) throw new Error('No hospitality order at the quoted destination.');
      const result = await executeInnateTrade(
        this.pool,
        playerId,
        body,
        offer.offerIndex,
        spawn.cargoShipId,
        1,
        {
          nowMs,
          expected: { sell: offer.sell, want: offer.want, maxT: 1 },
        },
      );
      const ship = (await fleet(this.pool, playerId, nowMs)).find((s) => s.id === spawn.cargoShipId);
      if (
        !ship ||
        ship.hoverBodyId !== body ||
        (ship.cargo.water ?? 0) !== result.boughtT ||
        (ship.cargo.ore ?? 0) !== 0
      )
        throw new Error('Physical cargo did not settle.');
      this.stats.firstTradeDays = fixed(this.day);
      const remaining = ship.fuel[ship.fuelType] ?? 0;
      const journey = loadFracPenalty(1, ship.containers, ship.accessories);
      const returnCost = (this.stats.firstTradePc ?? 0) * HULLS.cargo_s.burnUPerPc * journey.burnMult *
        engineTravel('cargo', ship.engineType).burn;
      this.stats.firstTradeReturnDeficit = fixed(Math.max(0, returnCost - remaining));
      this.line('first physical exchange', {
        ...result,
        remainingFuel: fixed(remaining),
        returnCost: fixed(returnCost),
        returnDeficit: this.stats.firstTradeReturnDeficit,
      });
    } catch (reason) {
      if (!(reason instanceof CommandError)) throw reason;
      this.stats.firstTradeBlocked = reason.message;
      this.line('first exchange refusal', { code: reason.code, reason: reason.message });
    }
  }

  /** Reserve only material we still intend to spend. A recipe that is
   * not built yet needs a small initial inventory for the first shift. */
  private async staff(world: PlanetDetail, debt: ResourceBundle, length: number) {
    const goals = { ...debt };
    const produces = (recipe: string) =>
      world.buildings.some((s) => s.status === 'active' && s.recipe === recipe);
    const steady = this.policy === 'steady' || this.policy === 'paired';
    if (steady && produces('steel_l')) {
      // Retain a small reserve of input materials ahead of foundry orders.
      // Draw on it for by-products only after protecting the current bill.
      goals.ore = (goals.ore ?? 0) + 25;
      goals.carbon = (goals.carbon ?? 0) + 10;
    }
    if (!produces('steel_l')) {
      const initial = Math.min(60, goals.steel_l ?? 0);
      goals.carbon = (goals.carbon ?? 0) + initial * RECIPES.steel_l.inputs.carbon!;
      delete goals.steel_l;
    }
    if (!produces('cells_from_temperate')) {
      const batches = Math.max(0, (goals.fuel_cells ?? 0) - holds(world, 'fuel_cells')) / RECIPES.cells_from_temperate.outputs.fuel_cells!;
      goals.silicon = (goals.silicon ?? 0) + batches * RECIPES.cells_from_temperate.inputs.silicon!;
      delete goals.fuel_cells;
    }
    const { days, plan } = industryShifts(world, goals, length);
    if (steady) {
      const furnaces = plan.filter((job) => job.site.recipe === 'steel_l');
      const duty = Math.max(
        0,
        Math.min(
          100,
          Math.floor(((holds(world, 'ore') - 5) * 50) / Math.max(1, furnaces.length * 10 * days)),
          Math.floor((holds(world, 'carbon') * 100) / Math.max(1, furnaces.length * 10 * days)),
        ),
      );
      for (const row of furnaces) row.runPct = Math.min(row.runPct, duty);
    }
    if (this.policy === 'priority' || this.policy === 'late') prioritiseMetal(plan);
    for (const { site, workforce, runPct } of plan) {
      if (workforce === site.workforce && runPct === site.runPct) continue;
      await setBuildingSettings(
        this.pool,
        this.owner.playerId,
        this.owner.bodyId,
        site.id,
        { workforce, runPct },
        this.owner.nowMs,
      );
    }
    return days;
  }

  private async save(bill: ResourceBundle, later: ResourceBundle = {}) {
    const total = add(bill, later);
    for (;;) {
      const world = await this.owner.detail();
      if (Object.keys(world.clockDeadlines).length)
        throw new Shortfall('The home world has exhausted its supplies.');
      if (world.storageU >= 1) throw new Shortfall('Full storage halted production.');
      if (covers(world, bill)) {
        await this.staff(world, total, 1);
        return;
      }
      let days: number;
      try {
        days = await this.staff(world, total, 1);
      } catch (reason) {
        if (!(reason instanceof MissingLine)) throw reason;
        await this.reopen(reason.resource);
        continue;
      }
      await this.next(this.owner.nowMs + Math.round(days * dayMs));
    }
  }

  /** A mine closed too early is opened again, on the tile of a furnace, or
   * of the yard once the hull is out, when no other is free. A good that no mine gives stops the career. */
  private async reopen(resource: ResourceId) {
    const world = await this.owner.detail();
    if (!['hydrogen', 'oxygen', 'sulfur', 'silicon', 'carbon'].includes(resource))
      throw new Shortfall(`Nothing here makes ${resource}.`);
    // The ore mines still turn: a few hours pay for the new one.
    if (holds(world, 'ore') < BUILDINGS.mine.placementCost.ore!) await this.save(BUILDINGS.mine.placementCost as ResourceBundle);
    if (world.buildings.filter((b) => b.tileIndex !== null).length >= world.tiles) {
      const spare = world.buildings.filter((b) => b.recipe === 'steel_l').at(-1) ??
        world.buildings.find((b) => b.key === 'shipyard' && this.stats.hullBuiltDays !== undefined);
      if (!spare) throw new Shortfall(`No free tile to mine ${resource}.`);
      await this.close((b) => b.id === spare.id);
    }
    this.line('mine opened again', { resource });
    await this.queue(['mine', 'extract:' + resource]);
    await this.delivered();
  }

  private async research(key: TechNodeKey) {
    await unlockNode(this.pool, this.owner.playerId, this.owner.bodyId, key, this.owner.nowMs);
  }

  private async produce() {
    const sector = await this.owner.detail();
    this.housing = sector.tech.available.includes('residential');
    const housingFee = this.housing ? fee('residential') : {};
    const industry = add(fee('crystal_extractor'), fee('refinery'));
    const expansion = add(TECH_NODES.colony_program.unlockCost, hull.buildCost);
    const portAndYard = add(fee('spaceport'), fee('shipyard'));
    const dual = this.policy === 'dual' || this.policy === 'paired';
    const early = this.policy === 'early' || this.policy === 'dual';
    const late = this.policy === 'late';
    const second = dual || late ? BUILDINGS.smelter.placementCost : {};
    const later = add(portAndYard, expansion);
    const rest = add(fee('smelter'), housingFee, industry, later, second);
    const [ore2, ore3] = BUILDINGS.mine.levelUpCost;
    this.line('pocket', {
      planet: sector.name,
      size: sector.size,
      quality: sector.quality,
      tiles: sector.tiles,
      governance: sector.governance.g,
      residential: this.housing,
      starterCount: this.owner.spawn.starterPlanetIds.length,
      deposits: sector.deposits.map((d) => d.resource).sort(),
      directBillAfterMines: add(rest, ore2, ore3),
    });
    await this.measure('registered');
    await this.queue(
      ['telescope'],
      ['mine', 'extract:ore'],
      ['mine', 'extract:carbon'],
      ['mine', 'extract:uranium'],
      ['mine', 'extract:lithium'],
      ['mine', 'extract:silicon'],
    );
    await this.hail();
    await this.save(ore2, add(ore3, rest));
    await this.expandOre();
    if (early) {
      await this.save(fee('smelter'), add(ore3, housingFee, industry, later, second));
      await this.queue(['smelter', 'steel_l']);
      await this.measure('light steel online');
    }
    await this.save(ore3, early ? add(housingFee, industry, later, second) : rest);
    await this.expandOre();
    await this.measure('maximum ore grade');

    if (!early) {
      await this.save(fee('smelter'), add(housingFee, industry, later, late ? second : {}));
      await this.queue(['smelter', 'steel_l']);
    }
    if (dual || late) await this.save(second, add(housingFee, industry, later));
    await this.close((s) => s.recipe === 'extract:uranium');
    if (this.policy === 'dual') {
      await this.queue(['smelter', 'steel_l']);
      await this.measure('twin foundries');
    } else if (!early) await this.measure('light steel online');
    if (this.housing) {
      await this.save(housingFee, add(industry, later, this.policy === 'paired' || late ? second : {}));
      await this.queue(['residential']);
    }
    if (this.policy === 'paired') {
      await this.save(second, add(industry, later));
      await this.queue(['smelter', 'steel_l']);
      await this.measure('twin foundries after housing');
    }
    await this.save(industry, late ? add(later, second) : later);
    await this.close((s) => s.recipe === 'extract:lithium');
    await this.queue(
      ['crystal_extractor', 'extract:crystal_temperate'],
      ['refinery', 'cells_from_temperate'],
    );
    await this.measure('refinery online');
    if (late) {
      // The uranium mine has been retired. Its last shift was reserved above.
      await this.save(second, later);
      await this.queue(['smelter', 'steel_l']);
      await this.measure('twin foundries after refining');
    }
    await this.save(fee('spaceport'), add(fee('shipyard'), expansion));
    await this.queue(['spaceport']);
    await this.measure('first spaceport');
    // The yard's tile stays free for two weeks. Trace mining is slow, so
    // it starts here on the sulfur of the founding meals, unless a
    // second foundry already uses that tile.
    if (dual || late) await this.save(fee('shipyard'), expansion);
    else {
      const meals = (await this.stocked()) ? 0 : await this.missingMeals();
      if (meals) {
        await this.queue(['mine', 'extract:sulfur']);
        await this.delivered();
      }
      await this.save(fee('shipyard'), meals ? { ...expansion, sulfur: meals + 2 * spareInputs } : expansion);
      if (meals) await this.close((s) => s.recipe === 'extract:sulfur');
    }
    if (dual || late) {
      // The second foundry borrows a tile from the yard. Finish the
      // cell order before retiring the silicon mine on a small world.
      const here = await this.owner.detail();
      if (here.buildings.filter((b) => b.tileIndex !== null).length >= here.tiles) {
        await this.save(lastCells(expansion), { ...expansion, fuel_cells: 0 });
        await this.close((s) => s.recipe === 'extract:silicon');
      }
    }
    await this.queue(['shipyard']);
    this.stats.shipyardDays = fixed(this.day);
    await this.measure('first shipyard');
    let farmed = !(await this.stocked());
    const supplies = farmed ? await this.provision(expansion) : {};
    await this.save(hull.buildCost, add(TECH_NODES.colony_program.unlockCost, supplies));
    const { playerId, bodyId } = this.owner;
    await crewService(this.pool, this.owner, 'shipyard');
    const build = await buildShip(
      this.pool,
      playerId,
      bodyId,
      { category: 'civil', size: 'm', name: colonyHull },
      this.opts,
    );
    this.stats.hullOrderDays = fixed(this.day);
    this.line('Civil M ordered', { cost: build.cost });
    await this.next(build.completesAt.getTime());
    this.stats.hullBuiltDays = fixed(this.day);
    this.line('Civil M completed');
    // The residents may already be eating the part that stays at home.
    const share = (world: PlanetDetail) => ({ ...mealGoal(world, colonyLoad.meals + 1), water: colonyLoad.water + 1 });
    const pantry = await this.owner.detail();
    if (!farmed && !covers(pantry, share(pantry))) {
      await this.provision(TECH_NODES.colony_program.unlockCost);
      farmed = true;
    }
    await this.save(share(await this.owner.detail()), TECH_NODES.colony_program.unlockCost);
    this.stats.suppliesReadyDays = fixed(this.day);
    await this.measure('founding supplies stocked');
    await this.save(TECH_NODES.colony_program.unlockCost);
    await this.research('colony_program');
    const ready = await this.owner.detail();
    if (!ready.colony.issued || !ready.colony.stored)
      throw new Error('The free colonizer was not issued.');
    await this.staff(ready, {}, 1);
    await this.measure('free colonizer issued');
  }

  /** Every site is finished, late when a good was short. */
  private delivered() {
    return finishWorks(() => this.owner.detail(), (at) => this.next(at));
  }

  /** The pantry already holds the load, what the residents eat until the
   * launch and two weeks for those who stay. No farm is needed first. */
  private async stocked() {
    const world = await this.owner.detail();
    return mealsIn(world) >= colonyLoad.meals + homeReserve + waitWithoutFarm * mealsOf(world.table.needs) &&
      holds(world, 'water') >= colonyLoad.water + homeReserve +
        waitWithoutFarm * Math.max(0, -(world.stock.water?.ratePerDay ?? 0));
  }

  private async missingMeals() {
    return Math.max(0, colonyLoad.meals + homeReserve + eatenMeanwhile - mealsIn(await this.owner.detail()));
  }

  /** The founding supplies leave with the settlers, and nobody lives on an
   * empty pantry. The cell line has done its work: its tiles raise the
   * inputs, then a farm and a waterworks turn them into meals. */
  private async provision(later: ResourceBundle) {
    const goal = colonyLoad.meals + homeReserve;
    const before = await this.owner.detail();
    const meals = await this.missingMeals();
    const water = Math.max(0, goal + eatenMeanwhile + meals - holds(before, 'water'));
    const mining = before.buildings.some((b) => b.recipe === 'extract:silicon');
    await this.save(lastCells(later, mining ? cellMargin : 0), { ...later, fuel_cells: 0 });
    await this.close((b) => ['extract:silicon', 'extract:crystal_temperate', 'cells_from_temperate'].includes(b.recipe ?? ''));
    const here = await this.owner.detail();
    if (here.tiles - here.buildings.filter((b) => b.tileIndex !== null).length < 3) {
      const spare = here.buildings.filter((b) => b.recipe === 'steel_l').at(-1);
      await this.close((b) => b.id === spare?.id);
    }
    const mines = holds(here, 'sulfur') < meals + spareInputs
      ? ['hydrogen', 'oxygen', 'sulfur'] as const : ['hydrogen', 'oxygen'] as const;
    const works = add(fee('waterworks'), fee('farm'));
    await this.save(add(...mines.map(() => BUILDINGS.mine.placementCost)), add(works, later));
    await this.queue(...mines.map((good) => ['mine', 'extract:' + good] as Ordered));
    await this.delivered();
    await this.measure('supply mines online');
    // One ton of water binds two tons of hydrogen and one of oxygen.
    const inputs = add(works, {
      hydrogen: 2 * (water + spareInputs), oxygen: water + spareInputs + colonyLoad.oxygen + airForTravel,
      sulfur: meals + spareInputs, carbon: meals + spareInputs,
    });
    await this.save(inputs, later);
    // Hydrogen keeps flowing: the residents drink until the last batch.
    await this.close((b) => mines.some((good) => good !== 'hydrogen' && b.recipe === 'extract:' + good));
    await this.queue(['waterworks', 'water'], ['farm', 'food_2']);
    await this.delivered();
    await this.measure('farm and waterworks online');
    return { ...mealGoal(await this.owner.detail(), goal), water: goal } satisfies ResourceBundle;
  }

  private async launch() {
    this.stats.colonyHardwareDays = fixed(this.day);
    const { playerId, bodyId, nowMs } = this.owner;
    const ship = (await fleet(this.pool, playerId, nowMs)).find((v) => v.name === colonyHull);
    if (!ship) throw new Error('The paid Civil M is missing.');
    const eligible = await podEligibility(this.pool, playerId, nowMs);
    const required = MIN_CREW.m;
    const crew = (await listNpcs(this.pool, playerId)).filter((v) => !v.boundHostId);
    this.stats.colonyCrewMissing = Math.max(0, required - crew.length - ship.crewCount);
    this.line('launch assessment', {
      crew: ship.crewCount,
      free: crew.length,
      required,
      eligible: eligible.eligible,
      settlers: COLONY_MIN_SETTLERS,
      target: this.destination?.name ?? null,
      settlementDays: COLONY_ESTABLISH_HOURS / 24,
      unmodifiedRisk: SETTLER_TRIP_RISK_BASE,
    });
    await crewService(this.pool, this.owner, 'spaceport');
    await loadItemCargo(this.pool, playerId, ship.id, COLONIZER_ITEM_KEY);
    if (!eligible.eligible && this.stats.colonyCrewMissing > 0) {
      // Everything else is ready. The mines keep working until the account
      // is old enough for its first recruit.
      const opensAt = new Date(eligible.eligibleAt).getTime();
      this.stats.recruitmentWaitDays = fixed((opensAt - nowMs) / dayMs);
      this.line('recruitment age', { waitDays: this.stats.recruitmentWaitDays });
      while (this.owner.nowMs < opensAt) {
        const world = await this.owner.detail();
        await this.staff(world, { ore: holds(world, 'ore') + 40 }, 1);
        await this.next(Math.min(opensAt, this.owner.nowMs + Math.round(dayMs)));
      }
    }
    const prepaid = this.policy !== 'control';
    if (prepaid) {
      this.line('reserve crossing fuel', await refuelShip(this.pool, playerId, ship.id, this.opts));
      await this.measure('fuel secured');
    }
    const missing = this.stats.colonyCrewMissing;
    for (let i = 0; i < missing; ) {
      const pricing = await podPricing(this.pool);
      const detail = await this.owner.detail();
      // The oxygen of the settlers is not for sale.
      const spare = (key: ResourceId) => holds(detail, key) - (key === 'oxygen' ? colonyLoad.oxygen + airForTravel : 0);
      const resource = (Object.keys(pricing.prices) as ResourceId[])
        .filter((r) => !r.startsWith('food_') && r !== 'water' && r !== 'fuel_cells')
        .sort((a, b) => spare(b) / pricing.prices[b] - spare(a) / pricing.prices[a])[0]!;
      // Every sequence waits for a price it cannot pay yet, as a player would.
      if (spare(resource) < pricing.prices[resource]) {
        // Spend a real shift on accessible material. The next offer uses
        // the next actual census, including the cost of any prior hire.
        if (detail.storageU >= 1 || Object.keys(detail.clockDeadlines).length)
          throw new Shortfall('Refusing to starve the home world for a recruit.');
        this.line('recruitment shortfall', {
          resource,
          price: pricing.prices[resource],
          available: holds(detail, resource),
        });
        const duration = await this.staff(
          detail,
          { ore: holds(detail, 'ore') + 40 },
          0.5,
        );
        this.stats.replacementShifts = (this.stats.replacementShifts ?? 0) + 1;
        await this.next(this.owner.nowMs + Math.round(duration * dayMs));
        continue;
      }
      const pod = await openPod(
        this.pool,
        playerId,
        { planetId: bodyId, resource },
        { universeSeed: config.UNIVERSE_SEED, nowMs: this.owner.nowMs },
      );
      i++;
      this.stats.colonyCrewMissing = missing - i;
      this.line('paid recruitment', { cost: pod.paid, role: pod.npc.role });
    }
    for (const npc of (await listNpcs(this.pool, playerId))
      .filter((n) => !n.boundHostId)
      .slice(0, required - ship.crewCount)) {
      await assignCrew(this.pool, playerId, ship.id, npc.id, this.opts);
    }
    this.stats.colonyCrewMissing = 0;
    // The emergency meals of a Vess need silicon.
    await this.save({ silicon: 0.1 });
    if (this.atLaunch) {
      await this.next(this.owner.registeredAtMs + Math.round(dayMs * launchDay));
      this.line('ready to launch', { ship: colonyHull });
      return;
    }
    await crewService(this.pool, this.owner, 'spaceport');
    const { pyramid, population } = await this.owner.detail();
    const travellers = minimumEmbarkation();
    if (population < travellers + 100) {
      throw new Shortfall('Fewer than 100 residents would remain at home.');
    }
    const children = Math.floor((travellers * pyramid.children) / population);
    const seniors = Math.floor((travellers * pyramid.seniors) / population);
    await transferSettlers(
      this.pool,
      playerId,
      ship.id,
      {
        direction: 'embark',
        children,
        seniors,
        actives: travellers - children - seniors,
      },
      this.opts,
    );
    if (!prepaid) await refuelShip(this.pool, playerId, ship.id, this.opts);
    await provisionShip(this.pool, playerId, ship.id, this.opts);
    // Crew and settlers took rations of their own. Wait until the port can
    // load the founding supplies and still leave something for the residents.
    const left = 2;
    const air = colonyLoad.oxygen + left;
    const pantry = await this.owner.detail();
    // One ton of water binds one ton of oxygen, and a ton of meals one of water.
    const bound = Math.max(0, colonyLoad.meals + left - mealsIn(pantry)) + Math.max(0, colonyLoad.water + left - holds(pantry, 'water'));
    if (holds(pantry, 'oxygen') < air + bound) {
      // The last batches of water also bind oxygen. The hull is paid, so
      // one furnace makes room for a mine.
      const furnace = (await this.owner.detail()).buildings.filter((b) => b.recipe === 'steel_l').at(-1);
      await this.save(BUILDINGS.mine.placementCost);
      await this.close((b) => b.id === furnace?.id);
      await this.queue(['mine', 'extract:oxygen']);
      await this.delivered();
    }
    await this.save({
      ...mealGoal(await this.owner.detail(), colonyLoad.meals + left),
      water: colonyLoad.water + left,
      oxygen: air,
    }).catch(async (reason: unknown) => {
      // A mine that is already closed can leave the last bite short. Go
      // with less at home as long as the expedition itself is supplied.
      const world = await this.owner.detail();
      if (!(reason instanceof Shortfall) || !covers(world, { ...mealGoal(world, colonyLoad.meals), water: colonyLoad.water, oxygen: colonyLoad.oxygen })) throw reason;
      this.line('left with a smaller reserve');
    });
    const destination = await this.reachable(ship.id);
    // The warning a captain reads before this launch (DESIGN_GUIDE §12).
    const home = await this.owner.detail();
    const aboard = (await fleet(this.pool, playerId, this.owner.nowMs)).find((v) => v.id === ship.id)!.settlerPeoples;
    const { lines } = foundingSupplies(
      Object.fromEntries(Object.entries(home.stock).map(([key, line]) => [key, line.amount])), [aboard]);
    const taken = (key: SupplyLine['key']) => lines.find((line) => line.key === key)?.tons ?? 0;
    this.line('left at home', {
      aboard: Object.fromEntries(Object.entries(aboard).map(([people, ages]) => [people, fixed(headcount(ages))])),
      load: Object.fromEntries(lines.map((line) => [line.key, fixed(line.tons)])),
      days: Object.fromEntries((['food', 'water', 'oxygen'] as const).map((key) => {
        const reading = home.survivalForecasts[key];
        if (key === 'food') {
          const loaded = lines.find((line) => line.key === 'food')?.foods ?? {};
          const kept = Object.fromEntries(FOODS.map((food) => [food, holds(home, food) - (loaded[food] ?? 0)]));
          const days = mealDays(kept, home.table.needs, home.table.arrivals, home.table.guests);
          return [key, days === Infinity ? null : fixed(days)];
        }
        const runway = reading && stockRunway(reading.amountT - taken(key), reading.ratePerDay);
        return [key, runway === null ? null : fixed(runway)];
      })),
      warned: homeAfterLaunch({ stock: home.stock, breathes: home.survivalForecasts.oxygen !== null, table: home.table },
        { expeditions: [aboard] }).map((low) => low.key),
    });
    const flight = await moveShip(
      this.pool,
      playerId,
      ship.id,
      { bodyId: destination.id },
      this.opts,
    );
    this.stats.colonyLaunchDays = fixed(this.day);
    this.line('settlers departed', { fuel: flight.fuelBurned, travellers });
    await this.next(flight.arrivesAt.getTime());
    this.stats.arrivalDays = fixed(this.day);
    this.line('settlers arrived');
    const settlement = await colonizeShip(this.pool, playerId, ship.id, this.opts);
    await this.next(settlement.completesAt.getTime());
    const acquired = (await visibleBodies(this.pool, playerId)).find((w) => w.id === settlement.bodyId);
    if (acquired?.ownerId !== playerId)
      throw new Shortfall('The expedition did not establish the colony.');
    this.stats.secondWorldDays = fixed(this.day);
    this.line('second world', { name: acquired.name });
  }

  /** The nearest temperate world the loaded tank can reach. When there is
   * none, the nearest habitable one: its settlers breathe from the stock. */
  private async reachable(shipId: string) {
    const world = await this.owner.detail();
    const ship = (await fleet(this.pool, this.owner.playerId, this.owner.nowMs)).find((v) => v.id === shipId)!;
    const load = loadFracPenalty(1, ship.containers, ship.accessories);
    const reach = (ship.fuel[ship.fuelType] ?? 0) /
      (hull.burnUPerPc * load.burnMult * engineTravel('civil', ship.engineType).burn);
    const wild = (await visibleBodies(this.pool, this.owner.playerId))
      .filter((b) => canColonizeBody({ bodyType: b.bodyType, ownerId: b.ownerId, climate: b.climate, annihilated: b.annihilated }).ok)
      .sort((a, b) => distance(world, a) - distance(world, b));
    const near = wild.filter((b) => distance(world, b) <= reach);
    const chosen = near.find((b) => b.climate === 'temperate') ?? near[0];
    this.line('destination', {
      reachPc: fixed(reach), temperatePc: wild.filter((b) => b.climate === 'temperate').map((b) => fixed(distance(world, b)))[0] ?? null,
      name: chosen?.name ?? null, climate: chosen?.climate ?? null, pc: chosen ? fixed(distance(world, chosen)) : null,
    });
    if (!chosen) throw new Shortfall('No habitable wild world within the reach of the tank.');
    return chosen;
  }

  async run() {
    try {
      await this.produce();
      await this.launch();
    } catch (reason) {
      if (!(reason instanceof CommandError || reason instanceof Shortfall)) throw reason;
      this.stats.colonyBlocked = reason.message;
      this.line('milestone blocked', {
        reason: reason.message,
        code: reason instanceof CommandError ? reason.code : 'planning',
      });
    }
    if (this.day < 45) await this.next(this.owner.registeredAtMs + Math.round(45 * dayMs));
    await this.measure('observation ends');
    this.line('result', {
      ...this.stats,
      intervals: openingIntervals(this.stats),
      durationMs: Date.now() - this.started,
    });
  }
}

export async function seedOpening(
  pool: pg.Pool,
  history: 'fresh' | 'returning-local' = 'fresh',
  policy: Policy = 'control',
  atLaunch = false,
) {
  const index = config.ATG_OPENING_INDEX;
  const owner = await beginLocalCareer(
    pool,
    {
      email: `opening-${index}@atg.local`,
      displayName: 'Pathfinder',
      politics: 'civic',
    },
    Date.now(),
    atLaunch ? launchDay : endDay,
    history,
  );
  const merchant = await registerPlayer(
    pool,
    {
      email: `outpost-${index}@atg.local`,
      displayName: 'Waypoint',
      politics: 'mercantile',
      password: LOCAL_CAREER_PASSWORD,
      universeSeed: config.UNIVERSE_SEED,
      luckPepper: config.LUCK_PEPPER,
    },
    owner.registeredAtMs,
    history,
  );
  await new Opening(pool, owner, merchant, index, policy, atLaunch).run();
}
