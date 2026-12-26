/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
import { deckScale } from './orbitalPlatform';
import type { Field } from './planetRelief';

/** Something else that already stands beside the parcels, and its reach. */
export interface Standing {
  x: number;
  z: number;
  reach: number;
}
export interface SettlementPlot extends Standing {
  /** Radius of the glass and of its ring wall, porches excluded. */
  radius: number;
}
/** Capstan ring of the orbital deck, in deck units. */
const DECK_EDGE = 1.99;
const RADIUS = 0.36;
/** Porches and steps reach a little further than the ring wall. */
const SKIRT = 1.24;

/** The dome keeps one place for the life of a world: it depends on the shape of
 * the parcel grid alone. On natural ground it stands off the corner nearest the
 * camera at rest, where no roof hides it and no pier is ever moored. On an
 * orbital deck that corner belongs to the capstans, so it takes the middle of
 * the widest free bank. */
export function settlementPlot(grid: Pick<Field, 'cols' | 'rows'>, artificial = false): SettlementPlot {
  const w = grid.cols / 2,
    d = grid.rows / 2;
  if (!artificial) return { x: w + 0.43, z: d + 0.43, radius: RADIUS, reach: RADIUS * SKIRT };
  const room = DECK_EDGE * deckScale(grid.cols, grid.rows) - Math.min(w, d);
  const radius = Math.min(RADIUS, room / 2 / SKIRT);
  const reach = radius * SKIRT;
  const bank = Math.min(w, d) + reach;
  return d <= w ? { x: 0, z: bank, radius, reach } : { x: bank, z: 0, radius, reach };
}

/** Pixels to raise the resting view of a shallow window, so that it shows the
 * whole dome. `room` runs from the middle of the board to the lower edge. The
 * resting view looks at the foreground corner, 30° above the ground. */
export function domeLift(plot: SettlementPlot, room: number, scale: number) {
  const foot = ((plot.x + plot.z) * Math.SQRT1_2 + plot.reach) * 0.5 * scale;
  return Math.min(48, Math.max(0, foot + 6 - room));
}
