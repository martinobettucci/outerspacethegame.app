/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
import type { PlanetBuilding, PlanetDetail } from '../api';
import { efficiency } from '@atg/shared';

export type ShiftSample = Pick<
  PlanetBuilding,
  'key' | 'id' | 'status' | 'tileIndex' | 'workforce' | 'workforceOptimal'
>;
export type Census = Pick<PlanetDetail, 'workforceAssignable' | 'planetEfficiency'> & {
  buildings: readonly ShiftSample[];
};

export function shiftScope(world: Census) {
  const crews = world.buildings.filter(
    (b) => b.status === 'active' && b.workforce > 0 && b.workforceOptimal > 0,
  );
  const assigned = world.buildings.reduce((n, b) => n + b.workforce, 0);
  const adults = world.workforceAssignable;
  const markers = crews.map((b) => {
    const u = b.workforce / b.workforceOptimal;
    return {
      id: b.id,
      workers: b.workforce,
      u,
      e: efficiency(u),
      name: b.key.replace(/_/g, ' ') + (b.tileIndex === null ? '' : ' · ' + (b.tileIndex + 1)),
    };
  });
  const average = markers.length ? world.planetEfficiency : null;
  const label = average === null ? 'No active shifts' : Math.round(100 * average) + '%';
  const jobs = assigned.toLocaleString('en-US') + ' / ' + adults.toLocaleString('en-US');
  const shifts = markers
    .map(
      (m) =>
        m.name + ' at ' + Math.round(m.u * 100) + '% staffing, ' + Math.round(m.e * 100) + '% efficiency',
    )
    .join('. ');
  return {
    markers,
    assigned,
    adults,
    average,
    label,
    jobs,
    description:
      'Assigned including reservations ' + jobs + '. Weighted shift efficiency ' + label + '. ' + shifts,
  };
}
