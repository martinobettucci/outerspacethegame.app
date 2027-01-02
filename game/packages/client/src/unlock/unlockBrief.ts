/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.94 | docs/MANUAL_PLAN.md §§5, 10.76 */
/**
 * What one unlock pays, what it allows and what it leaves to pay. Read again
 * from every reading of the world, so an open review never shows an old price.
 * The server alone decides whether the order is accepted.
 */
import {
  BUILDINGS,
  CLIMATE_CRYSTAL,
  discountedUnlockCost,
  foreignPlot,
  GEAR,
  resolveCost,
  TECH_NODES,
  technologySubject,
  unitBuildCost,
  type BuildingKey,
  type SchemaLevel,
  type CostBundle,
  type ResourceBundle,
  type ResourceId,
  type TechNodeKey,
  type UnitKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { allPlots, freeShorePlots, occupiedLots, plotsFor } from '../scenes/lots';
import { foreignCap, heldSchemas, readerLines, schemaHere } from '../plans/schemaHere';
import type { Language } from '../i18n/terms';
import { acceptsSurface } from '../plans/designs';
import { forecastWorks } from './worksForecast';

export type BriefWorld = Pick<
  PlanetDetail,
  'climate' | 'worksStore' | 'ledger' | 'stock' | 'tiles' | 'buildings' | 'deposits' | 'tech' | 'colony' | 'civil' | 'land'
>;

export interface MaterialLine {
  key: ResourceId;
  need: number;
  held: number;
  missing: number;
}

/** Where the thing goes once it is unlocked. */
export type Site =
  | { kind: 'plot'; free: number; total: number }
  | { kind: 'none' }
  /** A design that the DNA lacks: only on artificial land. */
  | { kind: 'shore'; free: number; total: number }
  /** Learned as a step: this world has no place for it. */
  | { kind: 'never' }
  | { kind: 'district'; open: boolean; free: number }
  | { kind: 'port'; open: boolean }
  /** The building that makes an accessory, at the level the recipe asks for. */
  | { kind: 'host'; key: BuildingKey; level: number; open: boolean };

/** Reasons why building must wait. None of them forbids the unlock. */
export type Wait = 'materials' | 'copy' | 'host' | 'plot' | 'district' | 'port' | 'deposit' | 'surface' | 'max' | 'shore' | 'never';

/** What forbids the unlock itself, whatever is paid. */
export type Bar = { why: 'dna' | 'governance' } | { why: 'prerequisite'; needs: TechNodeKey[] };

export interface UnlockBrief {
  kind: 'building' | 'unit' | 'programme' | 'accessory' | 'study';
  known: boolean;
  bar: Bar | null;
  /** Printed plans here, when a plan pays for this unlock. */
  plans: number | null;
  /** The plan that pays, by the level it carries, and what it brings here. */
  schema: { level: SchemaLevel; lines: (lang: Language) => string[] } | null;
  price: MaterialLine[];
  payable: boolean;
  /** Paid later, for one building, one unit, one further colonizer or one copy. */
  build: MaterialLine[];
  /** The store supplies this copy or unit as the work progresses. */
  instalments: boolean;
  site: Site;
  waits: Wait[];
}

const DUST = 1e-9;

function lines(cost: CostBundle, world: BriefWorld, spent: ReadonlyMap<string, number>): MaterialLine[] {
  return Object.entries(resolveCost(cost, world.climate)).map(([id, amount]) => {
    const key = id as ResourceId;
    const need = amount ?? 0;
    const held = Math.max(0, (world.stock[key]?.amount ?? 0) - (spent.get(key) ?? 0));
    return { key, need, held, missing: need - held > DUST ? need - held : 0 };
  });
}

export function unlockPrice(node: TechNodeKey, factor?: number): CostBundle {
  return discountedUnlockCost(TECH_NODES[node].unlockCost, factor);
}

export function unlockBar({ tech }: Pick<BriefWorld, 'tech'>, node: TechNodeKey, withPlan = false): Bar | null {
  if (!withPlan && !tech.available.includes(node)) return { why: 'dna' };
  if (!tech.maskAllowed.includes(node)) return { why: 'governance' };
  const needs = TECH_NODES[node].prerequisites.filter((key) => !tech.unlocked.includes(key));
  return needs.length ? { why: 'prerequisite', needs } : null;
}

const KINDS = {
  building: 'building', unit_card: 'unit', program: 'programme', accessory: 'accessory', study: 'study',
} as const satisfies Record<(typeof TECH_NODES)[TechNodeKey]['kind'], UnlockBrief['kind']>;

/** 'instalments' is a programme: its deliveries are reviewed on their own bill. */
export type Payment = 'materials' | 'plan' | 'instalments';

/** `delivery` is what a programme takes from the store with this payment. */
export function unlockBrief(
  world: BriefWorld,
  node: TechNodeKey,
  payment: Payment = 'materials',
  delivery: ResourceBundle = {},
): UnlockBrief {
  const kind = KINDS[TECH_NODES[node].kind];
  const subject = technologySubject(node);
  const recipe = kind === 'accessory' ? GEAR[subject]! : null;
  const plans = payment === 'plan' ? (world.tech.plans?.[node as BuildingKey] ?? 0) : null;
  const held = payment === 'plan' ? heldSchemas(world, node as BuildingKey) : undefined;
  const read = held && schemaHere(world, node as BuildingKey, held.reads);
  const price = payment !== 'materials' ? [] : lines(unlockPrice(node, world.tech.researchCostFactor), world, new Map());
  const spent = new Map<string, number>(Object.entries(delivery));
  for (const line of price) spent.set(line.key, line.need);

  const cost =
    kind === 'building'
      ? BUILDINGS[node as BuildingKey].placementCost
      : kind === 'unit'
        ? unitBuildCost(subject as UnitKey, 1)
        : recipe
          ? recipe.fabricationCost
          : kind === 'study' ? {} : (world.colony?.cost ?? {});
  const build = lines(cost, world, spent);

  const plots = allPlots(world.buildings, world.tiles);
  const free = Math.max(0, plots - occupiedLots(world.buildings, plots).size);
  const natural = kind === 'building' && !foreignPlot(node as BuildingKey);
  const place = (key: BuildingKey): Site =>
    read?.place === 'shore' || foreignCap(world, key) !== undefined && foreignPlot(key)
      ? { kind: 'shore', free: freeShorePlots(world.buildings, world.tiles).length, total: plots - world.tiles }
      : read?.place === 'never' || read?.place === 'refused' ? { kind: 'never' }
      : !BUILDINGS[key].usesTile ? { kind: 'none' }
      : { kind: 'plot', free: plotsFor(world, key).size, total: natural ? world.tiles : plots };
  const open = (key: BuildingKey, level = 1) =>
    world.buildings.some((b) => b.key === key && b.status === 'active' && b.level >= level);
  const hostLevel = recipe?.fabricatorMinLevel ?? 1;
  const site: Site =
    kind === 'unit'
      ? { kind: 'district', open: open('military_district'), free }
      : kind === 'programme'
        ? { kind: 'port', open: open('spaceport') }
        : recipe
          ? { kind: 'host', key: recipe.fabricator, level: hostLevel, open: open(recipe.fabricator, hostLevel) }
          : kind === 'building' ? place(node as BuildingKey) : { kind: 'none' };

  const instalments = kind === 'accessory' || kind === 'unit';
  const waits: Wait[] = [];
  // The first colonizer is free: the price of a further one is only information.
  // A building is warned for its first hour only, and never refused (DAT §14.143).
  const lacking = kind === 'building'
    ? forecastWorks(world, node as BuildingKey, 1, { spent }).short.length > 0
    : kind !== 'programme' && build.some((line) => line.missing);
  if (lacking) waits.push(recipe ? 'copy' : 'materials');
  if (site.kind === 'plot' && !site.free) waits.push('plot');
  if (site.kind === 'shore' && !site.free) waits.push('shore');
  if (site.kind === 'never') waits.push('never');
  if (site.kind === 'district' && !site.open) waits.push('district');
  if (site.kind === 'port' && !site.open) waits.push('port');
  if (site.kind === 'host' && !site.open) waits.push('host');
  if (kind === 'building') {
    const key = node as BuildingKey;
    const def = BUILDINGS[key];
    if (!acceptsSurface(world, key)) waits.push('surface');
    else if (key === 'crystal_extractor') {
      const crystal = CLIMATE_CRYSTAL[world.climate];
      const tapped = world.buildings.some((b) => b.recipe === 'extract:' + crystal && b.status !== 'demolishing');
      if (tapped || !world.deposits.some((d) => d.resource === crystal)) waits.push('deposit');
    }
    if (def.maxInstances && world.buildings.filter((b) => b.key === key).length >= def.maxInstances) waits.push('max');
  }

  return {
    kind,
    // A better plan still teaches something to a world that knows the design.
    known: world.tech.unlocked.includes(node) && !read?.gain,
    bar: unlockBar(world, node, payment === 'plan'),
    plans,
    schema: held ? { level: held.reads, lines: (lang) => readerLines(world, node as BuildingKey, lang, false) } : null,
    price,
    payable: payment === 'plan' ? !!plans : price.every((line) => !line.missing),
    build,
    instalments,
    site,
    waits,
  };
}

/** The prices agreed to. Stock moves all the time and is not part of it. */
export const termsOf = (brief: UnlockBrief) =>
  JSON.stringify([brief.plans === null, brief.schema?.level, ...[brief.price, brief.build].map((part) => part.map((l) => [l.key, l.need]))]);
