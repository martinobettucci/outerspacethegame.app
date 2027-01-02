/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
import type { Vec2 } from '@atg/shared';

/** One relative linear segment. Return the closed interval, in fractions
 * of the segment, during which the target is inside a moving sensor. */
export function detectionSpan(a: Vec2, b: Vec2, r: number): [number, number] | null {
  const vx = b.x - a.x,
    vy = b.y - a.y;
  const speed = vx * vx + vy * vy;
  const c = a.x * a.x + a.y * a.y - r * r;
  if (speed === 0) return c <= 0 ? [0, 1] : null;
  const dot = a.x * vx + a.y * vy;
  const d = dot * dot - speed * c;
  if (d < 0) return null;
  const root = Math.sqrt(d);
  const from = Math.max(0, (-dot - root) / speed),
    to = Math.min(1, (-dot + root) / speed);
  return to < from ? null : [from, to];
}

/** First uncovered millisecond after combining *intervals*, not adding
 * sight radii. Two sensors can hand off at an inclusive boundary. */
export function firstBlackout(from: number, until: number, spans: [number, number][]): number | null {
  let edge = from - 1;
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const begin = Math.ceil(a - 1e-5),
      end = Math.floor(b + 1e-5);
    if (begin > edge + 1) break;
    edge = Math.max(edge, end);
  }
  return edge >= until ? null : edge + 1;
}
