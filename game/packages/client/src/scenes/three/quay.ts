/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { ARTIFICIAL_LAND, landPlots } from '@atg/shared';
import type { ParcelPoint } from './parcelLayout';
import type { Field } from './planetRelief';

/** The artificial land of a world, in plot units. The deck is level with the
 * natural plots, so that a building, its marks and a click read alike on both.
 * The first plot stands off the far end of the near bank: the dome keeps the
 * other end, and a service pier never comes here. */
export const QUAY = {
  /** Open shore between the last natural plot and the deck, for the guns. */
  gap: 0.5,
  /** Edge beam around the plots. */
  rim: 0.05,
  /** Strip of pumps and cabinets on the sea side. */
  service: 0.34,
  /** Plots of the largest structure. */
  most: 3,
  /** Top of the deck. */
  top: -0.004,
  /** Underside of the deck beams. */
  under: -0.16,
  bridge: 0.26,
  /** Water kept free around the deck, buoys included. */
  water: 0.34,
} as const;

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
/** Distance from a point to a rectangle, zero inside. */
export const offRect = (r: Rect, x: number, z: number) =>
  Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
export const clearOf = (rects: readonly Rect[], x: number, z: number, radius: number) =>
  rects.every((r) => offRect(r, x, z) >= radius);
const meet = (a: Rect, b: Rect) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
export const meetsAny = (rects: readonly Rect[], r: Rect) => rects.some((q) => meet(q, r));

type Plan = Pick<Field, 'cols' | 'rows'>;
/** Centres of all the plots that the largest structure can open. */
export function quayPlots({ cols, rows }: Plan): ParcelPoint[] {
  const z = rows / 2 + QUAY.gap + QUAY.rim + 0.5;
  return Array.from({ length: QUAY.most }, (_, i) => ({ x: i - cols / 2 - 0.04, z }));
}
export const bridgeAt = ({ cols, rows }: Plan) => ({ x: -cols / 2 + 0.3, z: rows / 2 + QUAY.gap / 2 });
/** The deck and its bridge for a number of cells, works included. */
export function quayRects(grid: Plan, cells: number): Rect[] {
  if (cells <= 0) return [];
  const [first] = quayPlots(grid), bridge = bridgeAt(grid), half = 0.5 + QUAY.rim;
  return [
    { minX: first!.x - half, maxX: first!.x + cells - 1 + half, minZ: first!.z - half, maxZ: first!.z + half + QUAY.service },
    { minX: bridge.x - QUAY.bridge / 2, maxX: bridge.x + QUAY.bridge / 2, minZ: grid.rows / 2, maxZ: first!.z - half },
  ];
}
/** A pier never takes the place of the structure, built or not: no pad moves
 * on the day it is ordered. A caisson reaches .53 from its centre. */
export const quayReserve = (grid: Plan, x: number, z: number) => clearOf(quayRects(grid, QUAY.most), x, z, 0.56);

/** Ground under and around the deck: a rocky foot on the land side, then open
 * water deep enough for the boats. Infinity where nothing is cut. */
export function quayFloor(rects: readonly Rect[]) {
  const [deck, bridge] = rects;
  if (!deck || !bridge) return undefined;
  return (x: number, z: number) => {
    const out = offRect(deck, x, z), over = offRect(bridge, x, z);
    const foot = -0.24 - 0.95 * Math.max(0, z - deck.minZ);
    const cut = out > 0.6 ? Infinity : Math.max(-0.78, foot) + 1.3 * Math.max(0, out - 0.06);
    return Math.min(cut, over > 0.3 ? Infinity : -0.07 + 1.6 * over);
  };
}

type Site = { key: string; status: string; level: number; upgradeTo?: number | null };
/** What stands of the structure, read from its building alone: the colony, a
 * battle and a survey draw the same deck. */
export function quayState(land: Site | null | undefined) {
  if (!land || land.key !== ARTIFICIAL_LAND) return { plots: 0, cells: 0, works: false };
  const plots = landPlots(land);
  const works = land.status === 'constructing' || land.status === 'demolishing';
  return { plots, cells: Math.min(QUAY.most, plots + (works ? 1 : 0)), works };
}
