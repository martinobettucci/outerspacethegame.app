/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
import type { ChassisHold } from '@atg/shared';
import type { PlanetDetail } from '../../../api';

/** What stands on the fixture. No reading at all leaves the hull of the studies. */
export type WorkshopJob = 'hull' | 'item' | 'vehicle' | 'frame';
export type ShopWorld = Partial<Pick<PlanetDetail, 'machining' | 'peoples'>>;

/** The first order in progress owns the fixture. Without one, the workshop turns to
 * the standing work on the Forged, unless a missing part or bed holds all of it. */
export function workshopJob(id: string, world: ShopWorld): WorkshopJob | null {
  const order = world.machining?.find(o => o.status === 'running' && (o.hostId === id || o.factoryId === id));
  if (order) return order.kind === 'ship' ? 'hull' : order.kind === 'item' ? 'item' : 'vehicle';
  return workingOnForged(world) ? 'frame' : null;
}

/** A chassis may be on a couch while an article is on the fixture. */
export function workingOnForged(world: ShopWorld): boolean {
  const shop = world.peoples?.workshop;
  if (!shop || !(shop.capacity > 0)) return false;
  // Forged taken apart at the next count are on the fixture too.
  const apart = (shop.recycle?.today.worn ?? 0) + (shop.recycle?.today.inService ?? 0);
  return apart > 0 || shop.overhauls > 0 || (shop.order > 0 && !shop.hold);
}

/** What an empty fixture waits for. Null while there is a part on it. */
export type ShopStop = ChassisHold | 'order';
export const shopStop = (id: string, world: ShopWorld): ShopStop | null =>
  workshopJob(id, world) ? null : world.peoples?.workshop.hold ?? 'order';
