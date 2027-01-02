/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import {
  isLiveJunk, JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, legPoint, legProgress, type LegBend, type Plot,
} from '@atg/shared';

export interface Track extends Plot {
  flight?: { to: Plot; departMs: number; arriveMs: number; bends: LegBend[] };
}

export interface Passage {
  first: number;
  /** A stationary watch has no planned exit. */
  last: number | null;
}

export function trackPoint(track: Track, ms: number): Plot {
  const f = track.flight;
  return f ? legPoint(track, f.to, legProgress(f.departMs, f.arriveMs, ms, f.bends))
    : { x: track.x, y: track.y };
}

/** The instant at which the chart stops drawing an unrefreshed field. */
export function debrisEndMs(tonnes: number, asOfMs: number, scale: number) {
  if (!isLiveJunk(tonnes)) return asOfMs;
  const days = Math.log(JUNK_FIELD_EPSILON_T / tonnes) / Math.log(JUNK_DECAY_KEEP_PER_DAY);
  return asOfMs + days * 86_400_000 / scale;
}

function relative(probe: Track, target: Track, ms: number) {
  const a = trackPoint(probe, ms), b = trackPoint(target, ms);
  return { x: b.x - a.x, y: b.y - a.y };
}

/** At the rim of a second instrument, the side of the crossing matters.
 * Use the direction of relative travel on the piece ending here. Looking
 * back one tick would miss even a complete short visit. */
export function inRangeAt(a: Track, b: Track, radius: number, ms: number, before: boolean) {
  const edge = relative(a, b, ms);
  const pc = Math.hypot(edge.x, edge.y);
  if (!before || pc !== radius) return pc <= radius;
  let knot = -Infinity;
  for (const { flight } of [a, b]) {
    if (!flight) continue;
    for (const time of [flight.departMs, ...flight.bends.map(b => b.atMs), flight.arriveMs]) {
      if (time < ms && time > knot) knot = time;
    }
  }
  if (!Number.isFinite(knot)) return true;
  const from = relative(a, b, knot);
  const dx = edge.x - from.x, dy = edge.y - from.y;
  return (dx === 0 && dy === 0) || edge.x * dx + edge.y * dy > 0;
}

/** Parameterise relative motion by share of the segment. The perpendicular
 * distance uses a cross product to avoid subtracting two long squared legs. */
function chord(a: Plot, b: Plot, radius: number): [number, number] | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (!length) return Math.hypot(a.x, a.y) <= radius ? [0, 1] : null;
  const distance = Math.abs(a.x * dy - a.y * dx) / length;
  if (distance > radius) return null;
  const centre = -(a.x * dx + a.y * dy) / length;
  const half = Math.sqrt((radius - distance) * (radius + distance));
  const first = Math.max(0, (centre - half) / length);
  const last = Math.min(1, (centre + half) / length);
  return first <= last ? [first, last] : null;
}

/** Whole visits, in real milliseconds. No stepping or rounding to a tick.
 * A change makes a new version, so a zero-lifetime version sees nothing. */
export function crossingWindows(
  probe: Track, target: Track, radius: number, start: number, end: number | null = null,
): Passage[] {
  if (end !== null && end <= start) return [];
  const cuts = new Set([start]);
  for (const { flight } of [probe, target]) {
    if (!flight) continue;
    for (const t of [flight.departMs, ...flight.bends.map(b => b.atMs), flight.arriveMs]) {
      if (t > start && (end === null || t < end)) cuts.add(t);
    }
  }
  if (end !== null) cuts.add(end);
  const visits: Passage[] = [];
  function add(first: number, last: number | null) {
    const previous = visits.at(-1);
    if (previous && previous.last === first) previous.last = last;
    else visits.push({ first, last });
  }

  let from = start, a = relative(probe, target, from);
  for (const to of [...cuts].sort((a, b) => a - b).slice(1)) {
    const b = relative(probe, target, to);
    const interval = chord(a, b, radius);
    if (interval) add(from + interval[0] * (to - from), from + interval[1] * (to - from));
    from = to;
    a = b;
  }
  if (end === null && Math.hypot(a.x, a.y) <= radius) add(from, null);
  return visits;
}
