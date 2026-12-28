/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/GAME_BOOK.md §4/§25 | docs/DESIGN_GUIDE.md §13 | docs/DAT.md §14.104 */

/** One circle of the sight of a captain: an owned sky, a telescope, a ship or a probe. */
export interface SightCircle {
  x: number;
  y: number;
  radius: number;
}
type Point = { x: number; y: number };

/** Parsecs. Two edges closer than this count as touching, and a touch leaves a gap. */
const TOUCH = 1e-9;
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The two points where the edges cross, or none. */
export function circleCrossings(a: SightCircle, b: SightCircle): Point[] {
  const d = gap(a, b);
  if (d === 0 || d > a.radius + b.radius || d < Math.abs(a.radius - b.radius)) return [];
  const along = (d * d + a.radius ** 2 - b.radius ** 2) / (2 * d);
  const across = Math.sqrt(Math.max(0, a.radius ** 2 - along ** 2));
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
  const x = a.x + along * ux, y = a.y + along * uy;
  return [{ x: x - across * uy, y: y + across * ux }, { x: x + across * uy, y: y - across * ux }];
}

/**
 * True when the circles, together, hold every point of the disc.
 *
 * An open area of the disc is bounded by arcs. If there is one, either two
 * edges cross on its border with no third circle over the crossing, or it
 * holds the whole rim of the disc or of a circle that crosses nothing. So it
 * is enough to look at the crossings and at one point of each free rim.
 */
export function discSeen(centre: Point, radius: number, sight: readonly SightCircle[]): boolean {
  const disc = { x: centre.x, y: centre.y, radius };
  const near = sight.filter((c) => gap(c, disc) < c.radius + radius);
  if (near.some((c) => gap(c, disc) + radius <= c.radius)) return true;
  // A circle inside another one adds nothing. Of two equal circles, keep the first.
  const circles = near.filter((c, i) => !near.some((o, j) =>
    i !== j && gap(c, o) + c.radius <= o.radius && (o.radius > c.radius || j < i)));
  const covered = (p: Point) => circles.some((c) => gap(p, c) < c.radius - TOUCH);
  const rims = [disc, ...circles];
  return rims.every((rim, i) => {
    const marks = rims.flatMap((other, j) => (i === j ? [] : circleCrossings(rim, other)))
      .filter((p) => gap(p, disc) <= radius + TOUCH);
    if (marks.length) return marks.every(covered);
    const free = { x: rim.x + rim.radius, y: rim.y };
    return gap(free, disc) > radius + TOUCH || covered(free);
  });
}
