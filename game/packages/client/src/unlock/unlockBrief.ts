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
  resolveCost,
  TECH_NODES,
  unitBuildCost,
  type BuildingKey,
  type CostBundle,
  type ResourceBundle,
  type ResourceId,
  type TechNodeKey,
  type UnitKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { enablesMachining } from '../components/Machining';
import { acceptsSurface } from '../plans/designs';

export type BriefWorld = Pick<
  PlanetDetail,
  'climate' | 'stock' | 'tiles' | 'buildings' | 'deposits' | 'tech' | 'colony' | 'civil'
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
  | { kind: 'district'; open: boolean; free: number }
  | { kind: 'port'; open: boolean };

/** Reasons why building must wait. None of them forbids the unlock. */
export type Wait = 'materials' | 'plot' | 'district' | 'port' | 'deposit' | 'surface' | 'max';

/** What forbids the unlock itself, whatever is paid. */
export type Bar = { why: 'dna' | 'governance' } | { why: 'prerequisite'; needs: TechNodeKey[] };

export interface UnlockBrief {
  kind: 'building' | 'unit' | 'programme';
  known: boolean;
  bar: Bar | null;
  /** Printed plans here, when a plan pays for this unlock. */
  plans: number | null;
  price: MaterialLine[];
  payable: boolean;
  /** Paid later, for one building, one unit or one further colonizer. */
  build: MaterialLine[];
  /** The construction is paid step by step by the machining line. */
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

export function unlockBar({ tech }: Pick<BriefWorld, 'tech'>, node: TechNodeKey): Bar | null {
  if (!tech.available.includes(node)) return { why: 'dna' };
  if (!tech.maskAllowed.includes(node)) return { why: 'governance' };
  const needs = TECH_NODES[node].prerequisites.filter((key) => !tech.unlocked.includes(key));
  return needs.length ? { why: 'prerequisite', needs } : null;
}

/** 'instalments' is a programme: its deliveries are reviewed on their own bill. */
export type Payment = 'materials' | 'plan' | 'instalments';

/** `delivery` is what a programme takes from the store with this payment. */
export function unlockBrief(
  world: BriefWorld,
  node: TechNodeKey,
  payment: Payment = 'materials',
  delivery: ResourceBundle = {},
): UnlockBrief {
  const kind =
    TECH_NODES[node].kind === 'building' ? 'building' : TECH_NODES[node].kind === 'unit_card' ? 'unit' : 'programme';
  const plans = payment === 'plan' ? (world.tech.plans?.[node as BuildingKey] ?? 0) : null;
  const price = payment !== 'materials' ? [] : lines(unlockPrice(node, world.tech.researchCostFactor), world, new Map());
  const spent = new Map<string, number>(Object.entries(delivery));
  for (const line of price) spent.set(line.key, line.need);

  const cost =
    kind === 'building'
      ? BUILDINGS[node as BuildingKey].placementCost
      : kind === 'unit'
        ? unitBuildCost(node.replace(/^unit_/, '') as UnitKey, 1)
        : (world.colony?.cost ?? {});
  const build = lines(cost, world, spent);

  const taken = new Set(world.buildings.flatMap((b) => (b.tileIndex === null ? [] : [b.tileIndex]))).size;
  const free = Math.max(0, world.tiles - taken);
  const open = (key: BuildingKey) => world.buildings.some((b) => b.key === key && b.status === 'active');
  const site: Site =
    kind === 'unit'
      ? { kind: 'district', open: open('military_district'), free }
      : kind === 'programme'
        ? { kind: 'port', open: open('spaceport') }
        : BUILDINGS[node as BuildingKey].usesTile
          ? { kind: 'plot', free, total: world.tiles }
          : { kind: 'none' };

  const instalments = kind === 'building' && enablesMachining(world);
  const waits: Wait[] = [];
  // The first colonizer is free: the price of a further one is only information.
  if (kind !== 'programme' && !instalments && build.some((line) => line.missing)) waits.push('materials');
  if (site.kind === 'plot' && !site.free) waits.push('plot');
  if (site.kind === 'district' && !site.open) waits.push('district');
  if (site.kind === 'port' && !site.open) waits.push('port');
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
    known: world.tech.unlocked.includes(node),
    bar: unlockBar(world, node),
    plans,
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
  JSON.stringify([brief.plans === null, ...[brief.price, brief.build].map((part) => part.map((l) => [l.key, l.need]))]);
