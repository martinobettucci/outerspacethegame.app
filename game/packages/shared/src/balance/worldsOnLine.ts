/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/BALANCE_LOG.md Round 32 */
/**
 * Worlds met by a straight leg: the segment from `from` to `to` passes
 * within `radiusPc` of the world, between its two ends. A world behind the
 * start, beyond the end, or sitting at an end is not met. Met worlds are
 * returned in the order they are reached along the leg.
 */
export interface LinePoint {
  x: number;
  y: number;
}

export function worldsOnLine<T extends LinePoint>(
  from: LinePoint,
  to: LinePoint,
  worlds: readonly T[],
  radiusPc: number,
): T[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0 || radiusPc < 0) return [];

  const radiusSq = radiusPc * radiusPc;
  const met: { world: T; along: number; index: number }[] = [];
  for (let index = 0; index < worlds.length; index++) {
    const world = worlds[index]!;
    const rx = world.x - from.x;
    const ry = world.y - from.y;
    const along = (rx * dx + ry * dy) / lengthSq;
    if (!(along > 0 && along < 1)) continue;
    const cross = rx * dy - ry * dx;
    if ((cross * cross) / lengthSq <= radiusSq) {
      met.push({ world, along, index });
    }
  }
  met.sort((a, b) => a.along - b.along || a.index - b.index);
  return met.map((entry) => entry.world);
}
