/** @spec docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 | docs/DESIGN_GUIDE.md §11.4 | docs/MANUAL_PLAN.md §10.178 */
/**
 * The board of goods of the recruitment screen: its order, the good chosen on it
 * and what a world lacks. The price is the server's, the store is the reading of
 * the world. Nothing here orders anything.
 */
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';

/** Tonnes of the chosen world, by good. A good absent from it is not held. */
export type PodStore = Partial<Record<ResourceId, number>>;

export interface PodBoard {
  /** Goods the world holds: the payable ones first, then those too few. */
  board: ResourceId[];
  /** Goods the world does not hold, the cheapest first. */
  absent: ResourceId[];
}

/** The same tolerance as the order on the server. */
export function podPayable(priceT: number, heldT: number): boolean {
  return heldT + 1e-9 >= priceT;
}

const floorTo = (value: number, parts: number) => Math.floor(value * parts + 1e-6) / parts;

/**
 * The two figures written for a good: what is in store, never more than there
 * is, and what is missing, never less than it is. A payable store never reads
 * smaller than the price.
 */
export function podStoreFigures(priceT: number, heldT: number): { heldT: number; missingT: number } {
  const held = Math.max(0, heldT);
  let shown = floorTo(held, 10);
  if (podPayable(priceT, held)) {
    if (shown < priceT) shown = Math.max(priceT, floorTo(held, 100));
    return { heldT: shown, missingT: 0 };
  }
  if (shown >= priceT) shown = floorTo(priceT - 0.1, 10);
  return { heldT: shown, missingT: Math.max(0.1, Math.ceil((priceT - shown) * 10 - 1e-6) / 10) };
}

/**
 * Payable goods first, the lightest share of their store first; then the goods
 * too few, the closest to payable first. Two equal shares keep the order of the
 * catalogue. The sort is stable, so the order of the catalogue decides a tie.
 */
export function podBoard(prices: Record<ResourceId, number>, store: PodStore): PodBoard {
  const held = (good: ResourceId) => store[good] ?? 0;
  const there = ALL_RESOURCE_IDS.filter((good) => floorTo(held(good), 10) > 0);
  const share = (good: ResourceId) => prices[good] / held(good);
  const rank = (good: ResourceId) => (podPayable(prices[good], held(good)) ? 0 : 1);
  return {
    board: [...there].sort((a, b) => rank(a) - rank(b) || share(a) - share(b)),
    absent: ALL_RESOURCE_IDS.filter((good) => !there.includes(good)).sort((a, b) => prices[a] - prices[b]),
  };
}

/**
 * The good chosen when the board is sorted: the one of the player if this world
 * can pay it, else the first of the board.
 */
export function podGood(
  board: PodBoard,
  prices: Record<ResourceId, number>,
  store: PodStore,
  kept?: ResourceId,
): ResourceId {
  if (kept && podPayable(prices[kept], store[kept] ?? 0)) return kept;
  return board.board[0] ?? board.absent[0]!;
}
