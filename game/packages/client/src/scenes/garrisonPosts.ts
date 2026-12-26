/** @spec docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
import type { PlanetDetail } from '../api';

export type StationedUnit = NonNullable<PlanetDetail['groundUnits']>[number] & { code: string };

/** The marker number follows the sorted identifiers, like the posts on the
 * perimeter, so a unit has the same number with and without the 3D picture.
 * The power state stays the one the server sends, also on a sealed world:
 * a powered defense still returns fire there. */
export function stationedUnits(planet: Pick<PlanetDetail, 'groundUnits'>): StationedUnit[] {
  return [...(planet.groundUnits ?? [])]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((unit, i) => ({ ...unit, code: 'G' + (i + 1) }));
}
