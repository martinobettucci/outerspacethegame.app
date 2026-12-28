/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import {
  RADAR_QUIET_MINUTES, hullRadar, siteRate, telescopeRangePc,
  type RadarHull, type ServiceRates,
} from '@atg/shared';
import { crossingWindows, type Track } from './probePassages.js';

export type Optics = RadarHull | { telescope: number; rates: ServiceRates };

export function warningRange(scope: Optics) {
  return 'telescope' in scope
    ? telescopeRangePc(scope.telescope, siteRate(scope.rates, 'telescope'))
    : hullRadar(scope).radiusPc;
}

/** A watch starts with a silent census. Clip the roots, not the segment:
 * replanning a turn must give the same root as planning before that turn. */
export function entryTimes(a: Track, b: Track, radius: number, start: number, end: number | null) {
  if ((!a.flight && !b.flight) || (end !== null && end <= start)) return [];
  return crossingWindows(a, b, radius, start)
    .filter(w => w.first > start && (end === null || w.first <= end))
    .map(w => w.first);
}

/** An outgoing rim at this very instant is still a handoff. Two simultaneous
 * incoming rims (including tangencies) must leave one entry to report. */
export function coveredBefore(a: Track, b: Track, radius: number, start: number, at: number) {
  return start < at && crossingWindows(a, b, radius, start)
    .some(w => w.first < at && (w.last === null || w.last >= at));
}

export interface Arrival {
  viewer: string;
  owner: string;
  ship: string;
  formation: string | null;
  crossing: number;
  last: number | null;
  instrument: string;
  name: string;
  captain: string;
  x: number;
  y: number;
}

export interface Warning { first: Arrival; ships: string[] }

/** Input is ordered by crossing and captain. Silent passes never extend
 * the quiet interval. Each member has its own clock even after a split. */
export function groupWarnings(arrivals: Arrival[], scale: number) {
  const wait = RADAR_QUIET_MINUTES * 60_000 / scale;
  const last = new Map<string, number>();
  const lines = new Map<string, Warning>();
  for (const row of arrivals) {
    const { viewer, owner, ship, formation, crossing } = row;
    const key = [viewer, owner, ship].join('/');
    const previous = last.get(key) ?? row.last;
    if (previous !== null && crossing - previous < wait) continue;
    last.set(key, crossing);
    const group = [viewer, owner, crossing, formation ?? ship].join('/');
    const line = lines.get(group);
    if (line) line.ships.push(ship);
    else lines.set(group, { first: row, ships: [ship] });
  }
  return [...lines.values()];
}
