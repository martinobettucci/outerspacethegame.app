/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/BALANCE_LOG.md Round 26 | docs/GAME_BOOK.md §9 | docs/DAT.md §14 */
/**
 * The ore a colony keeps for its first ore mine. This rule only informs: an
 * order panel asks it what the order leaves behind, and the server never
 * refuses an order because of it.
 */
import { BUILDINGS } from './buildings.js';
import { discountedUnlockCost } from './diplomacy.js';
import { TECH_NODES } from './techtree.js';

export const ORE_MINE_RECIPE = 'extract:ore';

/** The part of a world the rule reads. A planet detail satisfies it. */
export interface FirstMineWorld {
  id: string;
  tiles: number;
  stock: Readonly<Record<string, { amount: number } | undefined>>;
  buildings: readonly { status: string; recipe: string | null }[];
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
  /** Paid in instalments: accepted even when the stock cannot cover it yet. */
  instalments?: boolean;
  /** Recipe of the site being placed, when the order places one. */
  recipe?: string | null;
  /** Technology being researched, when the order is research. */
  node?: string;
}

export interface FirstMineShortfall {
  /** Ore left on the world once the order is paid. */
  leavesT: number;
  /** Ore the first mine still needs there. */
  needsT: number;
  /** The mine must be researched first, and needsT includes that research. */
  research: boolean;
}

/** Any ore mine that is built, being built or being retooled to ore. */
export function hasOreIncome(world: Pick<FirstMineWorld, 'buildings'>): boolean {
  return world.buildings.some((b) => b.recipe === ORE_MINE_RECIPE && b.status !== 'demolishing');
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
  if (!(order.oreT > 0) || order.recipe === ORE_MINE_RECIPE) return null;
  if (cargoBound || hasOreIncome(world) || !canMineOre(world)) return null;
  const left = (world.stock.ore?.amount ?? 0) - order.oreT;
  if (left < -1e-9 && !order.instalments) return null;
  const research = order.node !== 'mine' && !world.tech.unlocked.includes('mine');
  const needsT =
    (BUILDINGS.mine.placementCost.ore ?? 0) +
    (research
      ? (discountedUnlockCost(TECH_NODES.mine.unlockCost, world.tech.researchCostFactor).ore ?? 0)
      : 0);
  const leavesT = Math.max(0, left);
  return leavesT + 1e-9 < needsT ? { leavesT, needsT, research } : null;
}
