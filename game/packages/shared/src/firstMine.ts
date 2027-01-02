/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §§6.0, 17 | docs/DESIGN_SYSTEM_APP.md §14.79 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §9 | docs/DAT.md §14 */
/**
 * The ore a colony keeps for its first ore mine. This rule only informs: an
 * order panel asks it what the order leaves behind, and the server never
 * refuses an order because of it.
 */
import { GENERIC_MINE } from './genericMine.js';
import { BUILDINGS } from './buildings.js';
import { discountedUnlockCost } from './diplomacy.js';
import { unusedGrams, workDone, type PacedWork } from './pacedWorks.js';
import { TECH_NODES } from './techtree.js';

export const ORE_MINE_RECIPE = 'extract:ore';

/** The part of a world the rule reads. A planet detail satisfies it. */
export interface FirstMineWorld {
  id: string;
  tiles: number;
  stock: Readonly<Record<string, { amount: number } | undefined>>;
  buildings: readonly { status: string; recipe: string | null; works?: { id: string; kind?: string } | null }[];
  /** Works under way, which still take their ore from the store. */
  worksStore?: { queue: readonly PacedWork[] };
  deposits: readonly { resource: string; remainingT: number }[];
  tech: { unlocked: readonly string[]; researchCostFactor?: number };
  civil?: { artificial?: boolean };
}

/** The part of a ship the rule reads. A fleet row satisfies it. */
export interface OreCarrier {
  id: string;
  cargo: Readonly<Record<string, number | undefined>>;
  dockedBodyId: string | null;
  hoverBodyId: string | null;
  mission: { destBodyId: string | null } | null;
}

export interface OreOrder {
  /** Ore this order takes from the world, in tonnes. */
  oreT: number;
  /** Taken along the way: accepted even when the stock cannot cover it yet. */
  instalments?: boolean;
  /** Recipe of the site being placed, when the order places one. */
  recipe?: string | null;
  /** Technology being researched, when the order is research. */
  node?: string;
}

export interface FirstMineShortfall {
  /** Ore left on the world once the order and the open works have taken theirs. */
  leavesT: number;
  /** Ore the first mine still needs there. */
  needsT: number;
  /** The mine must be researched first, and needsT includes that research. */
  research: boolean;
  /** The mine is being built: without its ore, it stops. */
  underWay?: true;
}

const givesOre = (b: FirstMineWorld['buildings'][number]) => b.status !== 'demolishing'
  && (b.recipe === ORE_MINE_RECIPE || b.recipe === GENERIC_MINE.recipe || b.works?.kind === 'generic');

/** Includes a mine changing from a different material to all basic goods. */
export function hasOreIncome(world: Pick<FirstMineWorld, 'buildings'>): boolean {
  return world.buildings.some(givesOre);
}

/** Own ore aboard a ship at this world or on its way to it. The ship that an
 * order is loading does not count: its ore is about to leave. */
export function oreCargoBound(
  worldId: string,
  ships: readonly OreCarrier[],
  loadingShipId?: string,
): boolean {
  return ships.some(
    (ship) =>
      ship.id !== loadingShipId &&
      (ship.cargo.ore ?? 0) > 0 &&
      (ship.mission ? ship.mission.destBodyId : (ship.dockedBodyId ?? ship.hoverBodyId)) === worldId,
  );
}

/** An ore mine can bring something in here: a sealed habitat refuses
 * extraction and an exhausted ore deposit yields nothing. */
function canMineOre(world: FirstMineWorld): boolean {
  const seam = world.deposits.find((d) => d.resource === 'ore');
  return world.tiles > 0 && !world.civil?.artificial && (!seam || seam.remainingT > 0);
}

/**
 * What an order leaves when that is less than the first ore mine needs, or
 * null when there is nothing to say. An order the stock cannot pay returns
 * null too: its own panel already names the missing material.
 */
export function firstMineShortfall(
  world: FirstMineWorld,
  order: OreOrder,
  cargoBound: boolean,
): FirstMineShortfall | null {
  if (!(order.oreT > 0) || order.recipe === ORE_MINE_RECIPE || order.recipe === GENERIC_MINE.recipe) return null;
  if (cargoBound || !canMineOre(world)) return null;
  const held = (world.stock.ore?.amount ?? 0) - order.oreT;
  if (held < -1e-9 && !order.instalments) return null;
  const open = (world.worksStore?.queue ?? []).filter((w) => !w.prepaid && !workDone(w));
  const toTake = (w: PacedWork) => (unusedGrams(w).ore ?? 0) / 1e6;
  // A mine under way gives ore once its own ore is taken. Any other mine does already.
  const mines = world.buildings.filter(givesOre);
  const rising = mines.map((b) => b.status === 'constructing' ? open.find((w) => w.id === b.works?.id) : undefined);
  if (rising.some((w) => !w)) return null;
  // A paused mine cannot be the first to supply ore while another can go on.
  const first = rising.find(w => w?.state !== 'suspended') ?? rising[0];
  const left = held - open.reduce((sum, w) => sum + (w === first || w.state === 'suspended' ? 0 : toTake(w)), 0);
  const research = !first && order.node !== 'mine' && !world.tech.unlocked.includes('mine');
  const needsT = first ? toTake(first) :
    (BUILDINGS.mine.placementCost.ore ?? 0) +
    (research
      ? (discountedUnlockCost(TECH_NODES.mine.unlockCost, world.tech.researchCostFactor).ore ?? 0)
      : 0);
  const leavesT = Math.max(0, left);
  return leavesT + 1e-9 < needsT ? { leavesT, needsT, research, ...(first && { underWay: true as const }) } : null;
}
