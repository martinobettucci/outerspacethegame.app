/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** What puts one good into the store or into a local hold. This reading never
 * issues an order, reads the clock or asks for another world's inventory. */
import {
  ALL_GEAR_KEYS, BASIC_RESOURCES, BUILDINGS, CLIMATE_CRYSTAL, GEAR, GENERATOR_CELLS, GENERIC_MINE, NOX_MATERIAL,
  RECIPES, TRACE_MINING_T_PER_DAY, conversionOf, disassemblyRefund, farmLineLimit, isGenerator, isLiveJunk,
  junkScoop, recipesForBuilding, recycleReturns,
  type BuildingKey, type GearDef, type RecipeDef, type ResourceId, type TechNodeKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { computeCardStates, legalSurface, type CardState } from '../components/CardHand';
import { censusOf } from '../components/colonyCensus';
import { fittingAdvice } from '../components/fittingAdvice';
import { gearPicture } from '../components/gearPicture';
import { mineReason } from '../components/GenericMine';
import {
  canDisassemble, canFitStored, canLevelUp, canRecycle, canRetool, canScoopHere, canUnload, freeMarketSlot,
  gearLimit, governmentRefuses, hasMerchants, levelCapOf, RECYCLE_DEFAULT, recyclingPlan, stoppedAt, studyOf,
} from '../components/orderRules';
import { sameCell } from '../components/recovery';
import { nodeState } from '../components/TechTree';
import { levelMark, titleTerm } from '../i18n/catalogue';
import { textFor } from '../i18n/language';
import { stockUseLabels } from '../i18n/stockUseLabels';
import { technologyLabels } from '../i18n/technologyLabels';
import type { Language } from '../i18n/terms';
import { buildingPicture, shipPicture, type StockTile, type UsePlace, type UsesReading } from './stockUses';

export const SOURCE_GROUPS = ['produce', 'build', 'ship', 'recover', 'trade', 'locked'] as const;
export type GoodSource = StockTile & { group: (typeof SOURCE_GROUPS)[number] };
type Reading = Pick<UsesReading, 'planet' | 'ships' | 'gear' | 'offers' | 'junkFields'>;
type Route = Pick<GoodSource, 'group' | 'place' | 'lock'>;

const named = (...parts: string[]) => parts.join(' · ');
const panel = (site: PlanetBuilding, mark: string) => ({ at: 'panel' as const, buildingId: site.id, mark });
const available = (site: PlanetBuilding) => canRetool(site) && !site.works && !site.condition?.abandoned &&
  site.condition?.hp !== 0;
const seamOf = (planet: PlanetDetail, good: ResourceId) => planet.deposits.find((d) => d.resource === good);

/** The file is the one the technology chart shows, including a design held on paper. */
function locked(planet: PlanetDetail, node: TechNodeKey, lang: Language, missing?: string): Route {
  const state = nodeState(planet, node), labels = technologyLabels[lang].states;
  const words = stockUseLabels[lang];
  const lock = missing ?? (state === 'unlocked' ? words.noPlot
    : state === 'unlockable' ? words.unlock
    : state === 'governance-blocked' ? words.government
    : state === 'prereq-blocked' || state === 'resource-blocked' ? labels[state].title
    : labels[state].short);
  return { group: 'locked', lock, place: { at: 'tech', node } };
}

/** A building can offer several recipes for the same good. Prefer the one
 * already running. A change at a farm shares the level with its other lines. */
function industry(site: PlanetBuilding, good: ResourceId, recipes: RecipeDef[]) {
  const pace = BUILDINGS[site.key].batchesPerDayByLevel?.[site.level - 1];
  if (!pace) return;
  if (site.lines) {
    const line = site.lines.find((l) => RECIPES[l.recipe].outputs[good]);
    if (line?.readyAt) return;
    const busy = site.lines.filter((l) => l.on && !l.readyAt).length;
    const free = site.lines.length < farmLineLimit(site.level);
    // Change leads to the first line that is not being refitted. A new
    // line, or a switch on a stopped one, also shares the day's work.
    const replaced = !line && !free ? site.lines.find((l) => !l.readyAt) : undefined;
    if (!line && !free && !replaced) return;
    const parts = Math.max(1, busy + ((line ?? replaced)?.on ? 0 : 1));
    const recipe = line ? RECIPES[line.recipe] : recipes[0]!;
    return { mark: line ? 'line:' + line.recipe : free ? 'line-add' : 'line-change',
      amount: pace * recipe.outputs[good]! / parts, current: !!line };
  }
  const running = recipes.find((r) => r.id === site.recipe);
  return { mark: running ? 'pace' : 'recipe', amount: pace * (running ?? recipes[0]!).outputs[good]!, current: !!running };
}

/** The site already on the right recipe comes before retooling another.
 * A seam reserved by works or a ruin cannot be taken by a second site. */
function buildingSource(good: ResourceId, planet: PlanetDetail, card: CardState, sites: PlanetBuilding[],
  lang: Language): GoodSource | undefined {
  const key = card.key;
  const generator = isGenerator(key) && good === 'fuel_cells';
  const extraction = key === 'mine' && BASIC_RESOURCES.some((r) => r === good) ||
    key === 'crystal_extractor' && CLIMATE_CRYSTAL[planet.climate] === good;
  const recipes = recipesForBuilding(key).filter((r) => !r.extraction && (r.outputs[good] ?? 0) > 0);
  if (!generator && !extraction && !recipes.length) return;
  const seam = extraction ? seamOf(planet, good) : undefined;
  const recipe = 'extract:' + good;
  if (extraction && (planet.civil?.artificial || (seam ? seam.remainingT <= 0 : key !== 'mine'))) return;
  const taken = seam && planet.buildings.find((s) => s.recipe === recipe && s.status !== 'demolishing');
  if (taken && !available(taken)) return;
  const base = { id: 'building:' + key, name: titleTerm(lang, key), picture: buildingPicture(key) };
  const choices = sites.filter((s) => s.key === key && s.recipe !== GENERIC_MINE.recipe && !s.burn && (!taken || taken.id === s.id))
    .flatMap((site) => {
      if (generator) {
        if (!planet.power?.sites.some((g) => g.buildingId === site.id)) return [];
        return [{ site, current: true, mark: 'power', amount: GENERATOR_CELLS[site.level - 1]! }];
      }
      if (extraction) {
        const current = site.recipe === recipe;
        const pace = BUILDINGS[key].batchesPerDayByLevel![site.level - 1]!;
        return [{ site, current, mark: current ? 'pace' : 'recipe',
          amount: seam ? Math.min(seam.remainingT, pace) : TRACE_MINING_T_PER_DAY }];
      }
      const line = industry(site, good, recipes);
      return line ? [{ site, ...line }] : [];
    }).sort((a, b) => Number(b.current) - Number(a.current) || b.amount - a.amount);
  const choice = choices[0];
  if (choice) return { ...base, group: 'produce', per: 'day', amount: choice.amount,
    name: choice.current ? base.name : named(base.name, stockUseLabels[lang].retool),
    place: panel(choice.site, choice.mark) };

  if ((extraction && !seam) || !legalSurface(planet, key)) return;
  const cap = BUILDINGS[key].maxInstances;
  if (cap && planet.buildings.filter((s) => s.key === key).length >= cap) return;
  return card.status === 'placeable'
    ? { ...base, amount: null, group: 'build', place: { at: 'card', building: key } }
    : { ...base, amount: null, ...locked(planet, key, lang) };
}

function production(good: ResourceId, planet: PlanetDetail, sites: PlanetBuilding[], lang: Language): GoodSource[] {
  const cards = computeCardStates(planet, textFor(lang), lang);
  const sources: GoodSource[] = [];
  for (const card of cards) {
    const source = buildingSource(good, planet, card, sites, lang);
    if (!source) continue;
    // The local crystal is the first step, even on a world short of plots.
    if (good === 'fuel_cells' && card.key === 'refinery' && !planet.buildings.some((site) =>
      site.key === 'refinery' || site.key === 'crystal_extractor')) {
      const first = cards.find((c) => c.key === 'crystal_extractor')!;
      const extractor = buildingSource(CLIMATE_CRYSTAL[planet.climate], planet, first, sites, lang);
      if (extractor) {
        source.name = extractor.name + ' → ' + source.name;
        if (source.group === 'build' || extractor.group === 'locked') {
          source.group = extractor.group;
          source.lock = extractor.lock;
          source.place = extractor.place;
        }
      }
    }
    sources.push(source);
  }
  if (BASIC_RESOURCES.some((r) => r === good) && !planet.civil?.artificial) {
    const mine = sites.find((s) => s.key === 'mine' && s.recipe === GENERIC_MINE.recipe) ??
      sites.find((s) => s.key === 'mine' && s.level === GENERIC_MINE.level && !mineReason(planet, s, lang));
    if (mine) sources.push({ id: 'generic', group: 'produce', name: titleTerm(lang, GENERIC_MINE.recipe),
      picture: '/generated/models/generic-mine-3.webp', amount: TRACE_MINING_T_PER_DAY, per: 'day',
      place: panel(mine, mine.recipe === GENERIC_MINE.recipe ? 'pace' : 'generic') });
  }
  return sources;
}

/** A bought part needs no local study. Research and the host's level matter
 * only when this world has to make the part itself. */
function makeRoute(def: GearDef, reading: Reading, sites: PlanetBuilding[], lang: Language): Route {
  const { planet, gear } = reading;
  const study = studyOf(planet, def.key);
  if (study) return locked(planet, study.node, lang);
  const words = stockUseLabels[lang];
  const host = sites.filter((s) => s.key === def.fabricator).sort((a, b) => b.level - a.level)[0];
  if (!host) return locked(planet, def.fabricator, lang, planet.tech.unlocked.includes(def.fabricator) ? words.missingHost : undefined);
  const mark = 'make:' + def.key;
  if (gearLimit(def, host.level, study, !!planet.colony?.researched) === 'level') {
    const required = def.fabricatorMinLevel!;
    const government = governmentRefuses(host.key, required, planet.tech.governingArchetypes);
    const cap = levelCapOf(planet, host.key);
    const rises = cap >= required && canLevelUp(host, cap) && !government;
    return { group: 'locked', lock: government ? words.government : words.level(levelMark(lang, required)),
      place: panel(host, rises ? 'level' : mark) };
  }
  if (gear?.privateFree === 0) return { group: 'locked', lock: words.storeFull, place: panel(host, mark) };
  return { group: 'ship', place: panel(host, mark) };
}

function accessories(good: ResourceId, reading: Reading, sites: PlanetBuilding[], lang: Language): GoodSource[] {
  const { planet, gear, ships, junkFields } = reading;
  const words = stockUseLabels[lang];
  const local = ships.filter((s) => !s.custody && !s.mission && s.status !== 'transit' &&
    (stoppedAt(s) === planet.id || (s.status === 'idle' && !stoppedAt(s) && sameCell(planet, s))));
  const sources: GoodSource[] = [];
  for (const item of ALL_GEAR_KEYS) {
    // conversionOf reads CONVERSIONS and applies the grade of the real article.
    const conversion = conversionOf(item);
    const reverse = !!(conversion?.mode === 'continuous' && conversion.reversible && conversion.input[good]);
    const nox = item === 'harvest_rig' && good === NOX_MATERIAL && CLIMATE_CRYSTAL[planet.climate] === good &&
      !planet.civil?.artificial && (seamOf(planet, good)?.remainingT ?? 0) > 0;
    const debris = item === 'junk_collector' && good === 'junk';
    if (!conversion?.output[good] && !reverse && !nox && !debris) continue;
    const def = GEAR[item]!;
    const id = 'gear:' + item, picture = gearPicture(item);
    const name = reverse ? named(titleTerm(lang, item), words.reverse) : titleTerm(lang, item);
    const base = { id, name, picture, amount: null };
    const fitted = local.filter((s) => s.accessories.includes(item));
    if (debris) {
      // Only a real field with a collector in its cell has a recoverable mass.
      const ready = fitted.flatMap((ship) => {
        const field = junkFields?.find((f) => sameCell(f, ship) && isLiveJunk(f.amountT));
        if (!field || !canScoopHere(ship)) return [];
        const { load } = junkScoop(field.amountT, ship.accessories, ship);
        return load > 0 ? [{ ship, load }] : [];
      }).sort((a, b) => b.load - a.load)[0];
      if (ready) sources.push({ ...base, name: named(words.debris, ready.ship.name), group: 'recover', amount: ready.load,
        place: { at: 'ship', shipId: ready.ship.id, mark: 'scoop' } });
    } else {
      const ship = nox ? fitted.find((s) => s.harvestRig && (s.noxSource?.id === planet.id || s.noxWork?.world === planet.id))
        : fitted[0];
      if (ship) {
        sources.push({ ...base, name: named(name, ship.name), group: 'ship', place: { at: 'ship', shipId: ship.id,
          mark: nox ? 'nox' : `convert:${item}`, ...(reverse && { reverse }) } });
      }
    }
    // A second rig cannot put a docked ship into orbit, restore a spent
    // field or free a full hold. Wait for the real control on this hull.
    if (fitted.length) continue;
    const stored = gear?.items.some((i) => i.itemKey === item && i.count > 0);
    const hull = stored && local.find((s) => canFitStored(s) && !fittingAdvice(s, def, lang));
    if (hull) {
      sources.push({ ...base, name: named(words.fit, name), group: 'ship',
        place: { at: 'ship', shipId: hull.id, mark: 'fit', item } });
      continue;
    }
    const route = makeRoute(def, reading, sites, lang);
    const host = titleTerm(lang, def.fabricator);
    sources.push({ ...base, ...route, name: route.group === 'ship' ? named(words.make, name)
      : route.place.at === 'panel' || (route.place.at === 'tech' && route.place.node === def.fabricator)
        ? named(name, host) : name });
  }
  return sources;
}

// Skip the day-by-day forecast for goods that neither kind of chassis returns.
const recycledGoods = recycleReturns({ worn: 1, inService: 1 });

function recovery(good: ResourceId, reading: Reading, sites: PlanetBuilding[], lang: Language): GoodSource[] {
  const { planet, gear, ships } = reading;
  const words = stockUseLabels[lang];
  const sources: GoodSource[] = [];
  for (const ship of ships) {
    const amount = ship.cargo[good] ?? 0;
    if (amount > 0 && canUnload(ship, (id) => id === planet.id)) {
      sources.push({ id: 'unload:' + ship.id, group: 'recover', name: named(words.unload, ship.name),
        picture: shipPicture(ship), amount, place: { at: 'ship', shipId: ship.id, mark: 'unload', good } });
    }
  }
  const store = sites.find((s) => s.key === 'warehouse');
  if (store) for (const { itemKey, count } of gear?.items ?? []) {
    const def = GEAR[itemKey];
    if (count < 1 || !def || !canDisassemble(def)) continue;
    const amount = disassemblyRefund(def)[good] ?? 0;
    const id = 'disassemble:' + itemKey;
    if (amount > 0) sources.push({ id, group: 'recover', name: named(words.disassemble, titleTerm(lang, itemKey)),
      amount, picture: gearPicture(itemKey), place: { ...panel(store, id), item: itemKey } });
  }
  const shop = sites.find((s) => s.key === 'workshop');
  const forged = shop && planet.peoples && censusOf(planet)?.forged;
  if (shop && forged && recycledGoods[good] && canRecycle(planet.peoples.workshop.capacity, forged, planet.population)) {
    const amount = recyclingPlan(planet, RECYCLE_DEFAULT, forged).returns[good] ?? 0;
    if (amount > 0) sources.push({ id: 'recycle', group: 'recover', name: words.recycle,
      amount, picture: buildingPicture(shop.key), place: panel(shop, 'recycle') });
  }
  return sources;
}

function trade(good: ResourceId, reading: Reading, sites: PlanetBuilding[], lang: Language): GoodSource[] {
  const { planet, offers } = reading;
  const words = stockUseLabels[lang], powers = planet.tech.governingArchetypes;
  const sources: GoodSource[] = [];
  const picture = buildingPicture('market');
  for (const market of sites) {
    if (market.key !== 'market' || !market.marketSlots) continue;
    // The visitor gives what this market buys. Do not edit a different post
    // or send a buyer to the deposit keys of a liquidity pool.
    const posted = market.marketSlots.slice(0, market.level).findIndex((slot) => slot && !('mode' in slot) && slot.give === good);
    const slot = posted >= 0 ? posted : freeMarketSlot(market);
    if (slot !== null) {
      sources.push({ id: 'market:' + market.id, group: 'trade', name: words.buy, amount: null, picture,
        place: { ...panel(market, 'market'), good, slot } });
    }
  }
  if (powers.includes('mercantile')) sources.push({ id: 'bourse', group: 'trade', name: words.bourse,
    amount: null, picture: buildingPicture('commerce_district'), place: { at: 'bourse', mark: 'bourse', bodyId: planet.id, get: good } });
  if (hasMerchants(powers)) sources.push({ id: 'hospitality', group: 'trade', name: words.hospitality,
    amount: null, picture: buildingPicture('commerce_district'), place: { at: 'inspector', mark: 'hospitality', want: good } });
  for (const offer of offers) {
    if (offer.bodyId !== planet.id || offer.status !== 'open' || offer.giveResource !== good || !(offer.giveTons > 0)) continue;
    const id = 'offer:' + offer.id;
    sources.push({ id, group: 'trade', name: words.offerFrom(offer.buyerName ?? words.buyer), amount: offer.giveTons,
      picture, place: { at: 'inspector', mark: id } });
  }
  return sources;
}

/** One tile per source, at the first available step. A stored part that can
 * both make a good and return it by disassembly keeps the earlier route. */
export function goodSources(good: ResourceId, reading: Reading, lang: Language): GoodSource[] {
  const { planet } = reading;
  const sites = planet.buildings.filter(available);
  const tiles = [
    ...production(good, planet, sites, lang),
    ...accessories(good, reading, sites, lang),
    ...recovery(good, reading, sites, lang),
    ...trade(good, reading, sites, lang),
  ];
  const bySource = new Map<string, GoodSource>();
  for (const group of SOURCE_GROUPS) for (const tile of tiles) {
    if (tile.group !== group) continue;
    const key = tile.id.replace(/^disassemble:/, 'gear:');
    if (!bySource.has(key)) bySource.set(key, tile);
  }
  return [...bySource.values()];
}
