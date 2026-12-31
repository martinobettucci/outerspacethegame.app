/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O5-50 | docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/**
 * Every order of a captain that takes one good out of the store of one world.
 * Prices come from the shared catalogues and conditions from the rules that the
 * order keys read, so a new price appears here without a list to maintain.
 * Only what the world can order now is returned.
 */
import {
  ALL_TECH_KEYS, ALL_UNIT_KEYS, AMMUNITION, ARTIFICIAL_LAND, BUILDINGS, BUILD_FUEL_FRACTION, CHARTER_CELLS,
  CHARTER_FOUNDERS, CHASSIS_COST, CLIMATE_CRYSTAL, FINE_FOOD, FOODS, GEAR, GENERIC_MINE, HABITAT, HULLS,
  INNATE_TRADABLE, OVERHAUL_COST, PROBE, RECIPES, STAPLE_FOOD, STARGATE_COST, STARGATE_SPLIT_COST, TECH_NODES, UNITS,
  isProgramme,
  buildableSizes, discountedUnlockCost, farmLineLimit, hasLivingResidents, headcount, isFood, peopleCounts, probeBuildCost,
  recipesForBuilding, resolveCost, shipBuildCost, shotCost, technologySubject, unitBuildCost, yardExitOf,
  type Assembly, type BuildingKey, type CostBundle, type HullCategory, type HullSize, type RecipeId,
  type ResourceId, type TechNodeKey, type UnitKey,
} from '@atg/shared';
import type { JunkFieldView, ManualOfferView, PlanetBuilding, PlanetDetail, ShipView, StargateView } from '../api';
import { computeCardStates, legalSurface } from '../components/CardHand';
import { censusOf } from '../components/colonyCensus';
import { fittingAdvice } from '../components/fittingAdvice';
import { gearPicture } from '../components/gearPicture';
import {
  canFitStored, canLevelUp, canProvision, canRefuel, canRepair, canRetool, freeMarketSlot, gateChoices, gearLimit,
  governmentRefuses, hasMerchants, levelCapOf, studyOf,
} from '../components/orderRules';
import { nodeState } from '../components/TechTree';
import { productionBlock } from '../combat/productionBlock';
import { mineReason } from '../components/GenericMine';
import { projectData } from '../engineering/projects';
import { levelMark, recipeName, titleTerm } from '../i18n/catalogue';
import { textFor } from '../i18n/language';
import { printingDesk } from '../plans/designs';
import { stockUseLabels } from '../i18n/stockUseLabels';
import type { Language } from '../i18n/terms';

export const USE_GROUPS = ['build', 'level', 'make', 'print', 'unlock', 'production', 'feed', 'sell'] as const;
export type UseGroup = (typeof USE_GROUPS)[number];

/** Where a press goes. `mark` names the block that holds the order key there. */
export type UsePlace =
  | { at: 'card'; building: BuildingKey }
  | { at: 'panel'; buildingId: string; mark: string; hull?: { category: HullCategory; size: HullSize }; item?: string;
    good?: ResourceId; slot?: number }
  | { at: 'tech'; node: TechNodeKey }
  | { at: 'stats'; mark: 'training' }
  | { at: 'inspector'; mark: string; good?: ResourceId; want?: ResourceId }
  | { at: 'ship'; shipId: string; mark: 'refuel' | 'provision' | 'fit'; item?: string }
  | { at: 'ship'; shipId: string; mark: 'unload'; good: ResourceId }
  | { at: 'ship'; shipId: string; mark: `convert:${string}` | 'scoop' | 'nox'; reverse?: boolean }
  | { at: 'chart'; bodyId: string; mark: 'probe'; level: 1 | 2 | 3 }
  | { at: 'defense'; bodyId: string; mark: 'garrison' | 'production'; unit?: UnitKey; level?: number; vehicle?: string }
  | { at: 'market'; tab: 'recruit' | 'auctions'; mark: string; bodyId: string; pay?: ResourceId }
  | { at: 'bourse'; mark: 'bourse'; bodyId: string; give: ResourceId; get?: never }
  | { at: 'bourse'; mark: 'bourse'; bodyId: string; get: ResourceId; give?: never }
  | { at: 'charters'; mark: 'charter' };

export interface StockTile {
  id: string;
  name: string;
  picture: string;
  /** Null when the captain chooses the quantity. */
  amount: number | null;
  per?: 'day' | 'shot';
  place: UsePlace;
  lock?: string;
  short?: boolean;
}

export interface StockUse extends StockTile {
  group: UseGroup;
  /** The store holds less than the amount. The use stays listed. */
  short: boolean;
}

export interface UsesReading {
  planet: PlanetDetail;
  gear: { items: readonly { itemKey: string; count: number }[]; privateFree?: number;
    fabricating: readonly { itemKey: string; hostId?: string | null }[] } | null;
  ships: readonly ShipView[];
  /** Only fields already visible to this captain on the chart. */
  junkFields?: readonly JunkFieldView[];
  gates: readonly StargateView[];
  ownWorlds: readonly { id: string; name: string }[];
  foreignWorlds: readonly { id: string; name: string }[];
  proposals: readonly { id: string; toBodyId: string; fromBodyName: string }[];
  offers: readonly ManualOfferView[];
  /** Read when the window opens. Null while unknown. */
  pods: { prices: Record<string, number>; eligibility: { eligible: boolean } } | null;
  assembly: Pick<Assembly, 'factions'> | null;
}

const model = (name: string) => '/generated/models/' + name + '.webp';
export const buildingPicture = (key: BuildingKey) => model('building-' + key + '-1');
export const shipPicture = (ship: ShipView) => model('hull-' + (ship.hullCategory === 'probe' ? 'probe_' + (ship.probeLevel || 1)
  : ship.hullCategory === 'personal' ? 'personal' : ship.hullCategory + '_' + ship.hullSize));

export function techPicture(node: TechNodeKey): string {
  const subject = technologySubject(node);
  if (TECH_NODES[node].kind === 'unit_card') return model('unit-' + subject + '-1');
  if (GEAR[subject]) return gearPicture(subject);
  if (subject === 'colony_program') return model('gear-colonizer');
  if (TECH_NODES[node].kind === 'study') return buildingPicture('research_center');
  return buildingPicture(subject as BuildingKey);
}

export function stockUses(good: ResourceId, reading: UsesReading, lang: Language): StockUse[] {
  const { planet, gear } = reading;
  const words = stockUseLabels[lang];
  const { climate } = planet;
  const held = planet.stock[good]?.amount ?? 0;
  const uses = new Map<string, StockUse>();
  const add = (use: Omit<StockUse, 'short'>) => {
    if (!uses.has(use.id)) uses.set(use.id, { ...use, short: use.amount !== null && held < use.amount });
  };
  /** A price lists a use only when it takes this good. */
  const priced = (cost: CostBundle | undefined, use: Omit<StockUse, 'short' | 'amount' | 'per'>) => {
    const amount = cost ? resolveCost(cost, climate)[good] ?? 0 : 0;
    if (amount > 0) add({ ...use, amount });
  };
  const active = (key: BuildingKey) => planet.buildings.find((b) => b.key === key && b.status === 'active');
  const working = planet.buildings.filter((b) => b.status === 'active');
  const own = (id: string) => id === planet.id;
  const panel = (building: PlanetBuilding, mark: string) => ({ at: 'panel' as const, buildingId: building.id, mark });
  const named = (...parts: string[]) => parts.join(' · ');
  const building = (key: BuildingKey) => titleTerm(lang, key);

  /* Build: the hand, the gates, the habitat and the repairs. */
  for (const card of computeCardStates(planet, textFor(lang), lang)) {
    if (card.status !== 'placeable' || !legalSurface(planet, card.key)) continue;
    priced(BUILDINGS[card.key].placementCost, {
      id: 'build:' + card.key, group: 'build', name: building(card.key), picture: buildingPicture(card.key),
      place: { at: 'card', building: card.key },
    });
  }
  for (const yard of working.filter((b) => b.key === 'stargate_yard')) {
    const choices = gateChoices(yard.level, planet.id, reading.gates, reading.ownWorlds, reading.foreignWorlds);
    if (choices.free <= 0) continue;
    const picture = buildingPicture('stargate_yard');
    if (choices.own.length) priced(STARGATE_COST, { id: 'gate:own', group: 'build', name: words.gateOwn, picture, place: panel(yard, 'gate') });
    if (choices.guests.length) priced(STARGATE_SPLIT_COST,
      { id: 'gate:guest', group: 'build', name: words.gateGuest, picture, place: panel(yard, 'gate-guest') });
  }
  for (const proposal of reading.proposals.filter((p) => p.toBodyId === planet.id)) {
    priced(STARGATE_SPLIT_COST, { id: 'proposal:' + proposal.id, group: 'build', name: words.gateFrom(proposal.fromBodyName),
      picture: buildingPicture('stargate_yard'), place: { at: 'inspector', mark: 'proposal:' + proposal.id } });
  }
  const hull = planet.orbital?.hull;
  const slip = active('artificial_planet_yard');
  if (hull && !hull.assembling && slip && planet.tech.maskAllowed.includes('artificial_planet_yard')) {
    const picture = buildingPicture('artificial_planet_yard');
    if (!hull.readyAt) {
      const { need, blocked } = projectData(planet, 'artificial_planet_yard', hull, lang);
      if (!blocked) priced({ steel_h: need.steel, fuel_cells: need.cells, crystal_any: need.crystal },
        { id: 'habitat:hull', group: 'build', name: words.habitatHull, picture, place: panel(slip, 'habitat') });
    } else if (planet.orbital?.cabins && !planet.orbital.cabins.issue) {
      priced(planet.orbital.cabins.supplies,
        { id: 'habitat:stores', group: 'build', name: words.habitatLoad, picture, place: panel(slip, 'habitat') });
    }
  }
  for (const site of planet.buildings) {
    if (!canRepair(site, !!planet.repairBlocked)) continue;
    priced({ ore: site.condition!.repairOre }, { id: 'repair:' + site.id, group: 'build',
      name: named(words.repair, building(site.key)), picture: buildingPicture(site.key), place: panel(site, 'repair') });
  }

  /* Level up, the permanent mine among them. */
  for (const site of planet.buildings) {
    const def = BUILDINGS[site.key], to = site.level + 1;
    if (canLevelUp(site, levelCapOf(planet, site.key)) && !governmentRefuses(site.key, to, planet.tech.governingArchetypes)) {
      priced(def.levelUpCost[site.level - 1], {
        id: 'level:' + site.key + ':' + to, group: 'level', name: building(site.key) + ' ' + levelMark(lang, to),
        picture: buildingPicture(site.key), place: panel(site, 'level'),
      });
    }
    if (site.key === 'mine' && site.level === GENERIC_MINE.level && !mineReason(planet, site, lang)) {
      priced(GENERIC_MINE.cost, { id: 'generic', group: 'level', name: titleTerm(lang, GENERIC_MINE.recipe),
        picture: model('generic-mine-3'), place: panel(site, 'generic') });
    }
  }

  /* Make: articles, accessories on a hull, units, hulls, probes and Forged. */
  if (gear?.privateFree !== 0) {
    for (const maker of working) {
      for (const def of Object.values(GEAR)) {
        if (def.fabricator !== maker.key || def.design) continue;
        const study = studyOf(planet, def.key);
        if (study || gearLimit(def, maker.level, study, !!planet.colony?.researched)) continue;
        priced(def.key === 'colonizer' && planet.colony ? planet.colony.cost : def.fabricationCost, {
          id: 'make:' + def.key, group: 'make', name: titleTerm(lang, def.key), picture: gearPicture(def.key),
          place: panel(maker, 'make:' + def.key),
        });
      }
    }
    const port = active('spaceport');
    if (port && !gear?.fabricating.some((t) => t.hostId === port.id && t.itemKey.startsWith('plan_'))) {
      for (const design of printingDesk(planet, lang)) {
        const item = Object.values(GEAR).find((d) => d.key === design.key)!;
        priced(item.fabricationCost, { id: 'print:' + design.key, group: 'print', name: design.label,
          picture: design.image, place: { ...panel(port, 'press'), item: design.key } });
      }
    }
  }
  for (const ship of reading.ships) {
    if (!canFitStored(ship) || ship.dockedBodyId !== planet.id || ['probe', 'personal'].includes(ship.hullCategory)) continue;
    for (const { itemKey, count } of gear?.items ?? []) {
      const def = GEAR[itemKey];
      if (!count || !def || def.freightOnly || fittingAdvice(ship, def, lang)) continue;
      priced(def.installCost, { id: 'fit:' + itemKey, group: 'make', name: named(words.fit, titleTerm(lang, itemKey)),
        picture: gearPicture(itemKey), place: { at: 'ship', shipId: ship.id, mark: 'fit', item: itemKey } });
    }
  }
  const district = active('military_district');
  if (district && planet.tech.maskAllowed.includes('military_district')) {
    for (const key of ALL_UNIT_KEYS) {
      const unlocked = planet.tech.unlocked.includes(('unit_' + key) as TechNodeKey);
      if (!unlocked) continue;
      const world = { military: true, capacity: planet.vehicles?.capacity ?? { s: 0, m: 0, l: 0 } };
      for (let level = 1; level <= Math.min(district.level, UNITS[key].levels); level++) {
        if (productionBlock(world, { key, unlocked, available: true, missing: [] }, level,
          { level: district.level, durationMs: district.workforce > 0 ? 1 : null })) continue;
        // One picture by unit: the lowest level that takes this good.
        priced(unitBuildCost(key, level), { id: 'unit:' + key, group: 'make',
          name: titleTerm(lang, key) + ' ' + levelMark(lang, level), picture: model('unit-' + key + '-' + level),
          place: { at: 'defense', bodyId: planet.id, mark: 'production', unit: key, level } });
      }
    }
  }
  const natal = planet.natalEngine;
  for (const yard of working.filter((b) => b.key === 'shipyard')) {
    for (const category of ['cargo', 'civil', 'combat'] as const) {
      for (const size of buildableSizes(yard.level as 1 | 2 | 3)) {
        if (planet.yardExits && yardExitOf(category, size, planet.yardExits) === 'none') continue;
        const id = `${category}_${size}` as const;
        priced(shipBuildCost(HULLS[id], yard.level as 1 | 2 | 3), { id: 'hull:' + id, group: 'make',
          name: titleTerm(lang, category) + ' ' + size.toUpperCase(), picture: model('hull-' + id),
          place: { ...panel(yard, 'hull'), hull: { category, size } } });
      }
    }
  }
  const pad = planet.probes;
  if (pad && pad.maxLevel && pad.built < pad.capacity) {
    for (let level = 1; level <= pad.maxLevel; level++) {
      const cost = { ...probeBuildCost(level as 1 | 2 | 3, pad.materialDiscount) };
      if (natal) {
        const fuel = `fuel_${natal}` as ResourceId;
        cost[fuel] = (cost[fuel] ?? 0) + BUILD_FUEL_FRACTION * PROBE.tankU;
      }
      priced(cost, { id: 'probe', group: 'make', name: words.probe + ' ' + levelMark(lang, level),
        picture: model('hull-probe_' + level), place: { at: 'chart', bodyId: planet.id, mark: 'probe', level: level as 1 | 2 | 3 } });
    }
  }
  const shop = active('workshop');
  const works = planet.peoples?.workshop;
  if (shop && works && works.capacity > 0) {
    const picture = buildingPicture('workshop');
    priced(CHASSIS_COST, { id: 'forged:new', group: 'make', name: words.forged, picture, place: panel(shop, 'workshop') });
    if (planet.peoples.counts && peopleCounts(planet.peoples.counts).forged > 0) {
      priced(OVERHAUL_COST, { id: 'forged:overhaul', group: 'make', name: words.overhaul, picture, place: panel(shop, 'workshop') });
    }
  }

  /* Unlock: the technologies that the chart can open now, and a charter. */
  for (const node of ALL_TECH_KEYS) {
    const state = nodeState(planet, node);
    const programme = isProgramme(node);
    if (state !== 'unlockable' && !(state === 'resource-blocked' && !programme)) continue;
    let cost: CostBundle = discountedUnlockCost(TECH_NODES[node].unlockCost, planet.tech.researchCostFactor);
    if (programme) {
      const { need } = projectData(planet, node, undefined, lang);
      cost = { steel_h: need.steel, fuel_cells: need.cells, crystal_any: need.crystal };
    }
    priced(cost, { id: 'unlock:' + node, group: 'unlock', name: titleTerm(lang, technologySubject(node)),
      picture: techPicture(node), place: { at: 'tech', node } });
  }
  const draft = reading.assembly?.factions.find((f) => !f.mintedAt && f.role === 'owner' && f.seatId === planet.id);
  if (draft && draft.roster.filter((p) => p.role === 'owner' || p.role === 'founder').length >= CHARTER_FOUNDERS) {
    priced({ fuel_cells: CHARTER_CELLS }, { id: 'charter', group: 'unlock', name: words.charter,
      picture: buildingPicture('faction_hq'), place: { at: 'charters', mark: 'charter' } });
  }

  /* Use in production: what a day takes at the full pace of the level. */
  for (const site of working) {
    const def = BUILDINGS[site.key];
    const pace = def.batchesPerDayByLevel?.[site.level - 1];
    if (!pace) continue;
    const daily = (recipe: RecipeId, lines: number, inputShare = 1) => (RECIPES[recipe].inputs[good] ?? 0) * pace / lines * inputShare;
    const work = (id: string, recipe: RecipeId, lines: number, mark: string, inputShare = 1) => {
      const amount = daily(recipe, lines, inputShare);
      if (amount > 0) add({ id, group: 'production', per: 'day', amount,
        name: named(building(site.key), recipeName(lang, recipe)), picture: buildingPicture(site.key), place: panel(site, mark) });
    };
    if (site.lines) {
      const busy = site.lines.filter((line) => line.on).length || 1;
      for (const line of site.lines) work('run:' + site.key + ':' + line.recipe, line.recipe, busy, 'line:' + line.recipe, line.inputShare);
      if (!canRetool(site)) continue;
      const free = site.lines.length < farmLineLimit(site.level);
      for (const food of FOODS) {
        if (site.lines.some((line) => line.recipe === food)) continue;
        work('retool:' + site.key + ':' + food, food, free ? busy + 1 : busy, free ? 'line-add' : 'line-change');
      }
      continue;
    }
    const current = site.recipe && site.recipe in RECIPES ? site.recipe as RecipeId : null;
    if (current) work('run:' + site.key + ':' + current, current, 1, 'pace');
    if (!canRetool(site)) continue;
    for (const recipe of recipesForBuilding(site.key)) {
      if (recipe.id !== current && !recipe.extraction) work('retool:' + site.key + ':' + recipe.id, recipe.id, 1, 'recipe');
    }
  }

  /* Feed or train. */
  const census = planet.peoples?.counts ? censusOf(planet) : null;
  const meals = isFood(good), cells = good === 'fuel_cells';
  if (active('residential') && census && hasLivingResidents(census) && (meals || (cells && headcount(census.forged) > 0))) {
    add({ id: 'training', group: 'feed', name: words.training, amount: null,
      picture: buildingPicture('residential'), place: { at: 'stats', mark: 'training' } });
  }
  for (const ship of reading.ships) {
    const here = ship.dockedBodyId === planet.id || ship.hoverBodyId === planet.id;
    if (!here) continue;
    const aboard = ship.crewPeople;
    const eats = (aboard?.human ?? 0) + (aboard?.vess ?? 0) > 0;
    const taken = good === 'water' ? ship.crewCount > 0 : good === 'oxygen' ? eats : cells ? (aboard?.forged ?? 0) > 0
      : eats && (good === STAPLE_FOOD || (aboard.human > 0 && good === FINE_FOOD.human) || (aboard.vess > 0 && good === FINE_FOOD.vess));
    if (taken && canProvision(ship, reading.ships, own)) {
      add({ id: 'provision:' + ship.id, group: 'feed', name: named(words.provisions, ship.name), amount: null,
        picture: shipPicture(ship), place: { at: 'ship', shipId: ship.id, mark: 'provision' } });
    }
    const room = ship.tankU - (ship.fuel[ship.fuelType] ?? 0);
    if (good === 'fuel_' + ship.fuelType && room > 1e-9 && canRefuel(ship, reading.ships, own)) {
      add({ id: 'refuel:' + ship.id, group: 'feed', name: named(words.refuel, ship.name), amount: room,
        picture: shipPicture(ship), place: { at: 'ship', shipId: ship.id, mark: 'refuel' } });
    }
  }
  for (const unit of planet.groundUnits ?? []) {
    const ammunition = AMMUNITION[unit.key];
    const shot = shotCost(unit.key, unit.level);
    const amount = good === 'ore' ? shot.ore : good === ammunition.mid || good === ammunition.full ? shot.other : 0;
    if (amount > 0) add({ id: 'ammunition:' + unit.key, group: 'feed', per: 'shot', amount,
      name: named(words.ammunition, titleTerm(lang, unit.key)), picture: model('unit-' + unit.key + '-' + unit.level),
      place: { at: 'defense', bodyId: planet.id, mark: 'garrison', unit: unit.key, level: unit.level, vehicle: unit.id } });
  }
  if (cells && planet.civil?.artificial && planet.orbital) {
    add({ id: 'course', group: 'feed', per: 'day', amount: HABITAT.cellsPerDay, name: words.course,
      picture: buildingPicture(ARTIFICIAL_LAND), place: { at: 'inspector', mark: 'course' } });
  }

  /* Sell: the market, the hospitality of merchants, offers and the exchange. */
  const merchants = planet.tech.governingArchetypes;
  const market = active('market');
  if (market?.marketSlots) {
    const picture = buildingPicture('market');
    add({ id: 'market:offer', group: 'sell', name: words.marketOffer, amount: null, picture, place: { ...panel(market, 'market'), good } });
    const pooled = market.marketSlots.some((s) => s && 'mode' in s && (s.pool.x === good || s.pool.y === good));
    if (market.level >= 2 && (pooled || freeMarketSlot(market) !== null)) {
      add({ id: 'market:pool', group: 'sell', name: words.pool, amount: null, picture, place: { ...panel(market, 'pool'), good } });
    }
    if (cells && freeMarketSlot(market) !== null) {
      add({ id: 'auction', group: 'sell', name: words.auction, amount: null, picture,
        place: { at: 'market', tab: 'auctions', mark: 'auction', bodyId: planet.id } });
    }
  }
  if (hasMerchants(merchants) && (INNATE_TRADABLE as readonly string[]).includes(good)) {
    add({ id: 'hospitality', group: 'sell', name: words.hospitality, amount: null,
      picture: buildingPicture('commerce_district'), place: { at: 'inspector', mark: 'hospitality', good } });
  }
  for (const offer of reading.offers) {
    if (offer.bodyId !== planet.id || offer.status !== 'open' || offer.getResource !== good) continue;
    add({ id: 'offer:' + offer.id, group: 'sell', name: words.offerFrom(offer.buyerName ?? words.buyer), amount: offer.getTons,
      picture: buildingPicture('market'), place: { at: 'inspector', mark: 'offer:' + offer.id } });
  }
  if (merchants.includes('mercantile')) {
    add({ id: 'bourse', group: 'sell', name: words.bourse, amount: null,
      picture: buildingPicture('commerce_district'), place: { at: 'bourse', mark: 'bourse', bodyId: planet.id, give: good } });
  }
  const price = reading.pods?.eligibility.eligible ? reading.pods.prices[good] ?? 0 : 0;
  if (price > 0) add({ id: 'recruit', group: 'sell', name: words.recruit, amount: price,
    picture: buildingPicture('market'), place: { at: 'market', tab: 'recruit', mark: 'recruit', bodyId: planet.id, pay: good } });

  return [...uses.values()];
}

/** The groups that have a use, in the order of the window. What takes the most
 * stands first; what the captain sizes stands last. */
export function groupTiles<G extends string, T extends StockTile & { group: G }>(groups: readonly G[], uses: readonly T[]) {
  return groups.map((group) => ({
    group,
    uses: uses.filter((use) => use.group === group),
  })).filter((section) => section.uses.length);
}

export function groupUses(uses: readonly StockUse[]) {
  return groupTiles(USE_GROUPS, [...uses].sort((a, b) =>
    (b.amount ?? -1) - (a.amount ?? -1) || a.name.localeCompare(b.name)));
}
