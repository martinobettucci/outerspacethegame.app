/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** The census of a world, read the same way by every screen that shows it. */
import { forgedPace, headcount, type People, type Pyramid, type Residents } from '@atg/shared';
import type { PlanetDetail } from '../api';

export const countsOf = (census: Residents): Record<People, number> =>
  ({ human: headcount(census.human), forged: headcount(census.forged), vess: headcount(census.vess) });

/** The counts of the orders are apportioned to whole posts. The ages follow the actual census. */
export const censusOf = (planet: Pick<PlanetDetail, 'peoples'> & Partial<Pick<PlanetDetail, 'ageForecast' | 'shift'>>): Residents =>
  planet.ageForecast?.points[0]?.residents ?? planet.shift?.world?.residents ?? planet.peoples.counts;

/** The stored active and senior bands also hold the Forged, who have no age. */
export function livingAges(all: Pyramid, forged?: Pick<Pyramid, 'actives' | 'seniors'> | null): Pyramid {
  return forged ? {
    children: all.children,
    actives: Math.max(0, all.actives - forged.actives),
    seniors: Math.max(0, all.seniors - forged.seniors),
  } : all;
}

/** Enough Forged are worn out to call for a workshop, and this world has none. */
export function lacksWorkshop(planet: Pick<PlanetDetail, 'peoples' | 'ageForecast' | 'buildings'>): boolean {
  return !!planet.ageForecast && !planet.buildings.some(b => b.key === 'workshop')
    && forgedPace(censusOf(planet).forged, planet.ageForecast.movements.forged).warn;
}
