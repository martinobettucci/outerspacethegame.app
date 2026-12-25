/** @spec docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
import { samePosition } from '@atg/shared';
import type { GalaxyBody, ShipView } from '../api';

type Craft = Pick<ShipView, 'hullCategory' | 'dockedBodyId' | 'hoverBodyId' | 'x' | 'y'>;
type World = Pick<GalaxyBody, 'id' | 'owned' | 'ally' | 'x' | 'y'>;

/** The server refuses the personal craft any other destination. */
export const mayVisit = (ship: Pick<Craft, 'hullCategory'>, world?: Pick<World, 'owned' | 'ally'>) =>
  ship.hullCategory !== 'personal' || !!(world?.owned || world?.ally);

/** Worlds this craft may be sent to. Where it already is does not count. */
export function destinations<W extends World>(ship: Craft, worlds: readonly W[]): W[] {
  if (ship.hullCategory !== 'personal') return [...worlds];
  return worlds.filter(
    (w) =>
      mayVisit(ship, w) &&
      w.id !== ship.dockedBodyId &&
      w.id !== ship.hoverBodyId &&
      !samePosition(ship, w),
  );
}

/** Only the personal craft can be left without anywhere to go. */
export const grounded = (ship: Craft, worlds: readonly World[]) =>
  ship.hullCategory === 'personal' && !destinations(ship, worlds).length;
