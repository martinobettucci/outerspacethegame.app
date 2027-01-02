/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/MANUAL_PLAN.md §10.82 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/**
 * Berths for projected distress signals on the tactical chart.
 *
 * Everything here is in CSS pixels of the current frame: inputs are already
 * projected, and the clearance is a screen distance whatever the zoom.
 * The layout is stateless and deterministic, so a frame depends only on its
 * contacts, never on their order or on the previous frame.
 */

import type { FieldArc } from '../debrisField';

export type Disc = { x: number; y: number; r: number };
export type Contact = Disc & {
  id: string; kind: 'wreck' | 'junk';
  containers?: boolean;
  fragments?: boolean;
};
/** `x`/`y` is where the marker is drawn; the origin is where the signal is. */
export type Plot = Contact & {
  originX: number;
  originY: number;
  /** A field along an orbit, and the discs that cover it.
   * @spec docs/BACKLOG.md#O1-67 | docs/DAT.md §14.83 */
  arc?: FieldArc;
  beads?: readonly Disc[];
};

type Point = { x: number; y: number };
type Identity = Pick<Contact, 'id' | 'kind'>;
/** A free position, with its offset from the origin in thousandths of a pixel. */
type Berth = Point & { far: number; dx: number; dy: number };

/** Edge-to-edge clearance between a marker and any other disc. */
const GAP = 6;
/** Smallest pointer target radius, for markers drawn smaller than that. */
const MIN_HIT_RADIUS = 22;
/** Berths sit this far outside the clearance, to absorb float rounding. */
const SLACK = 1e-6;
/** Below this distance two centres count as the same point. */
const COINCIDENT = 1e-3;
/** Grid cell size; discs with a larger radius are listed apart. */
const CELL = 64;
/** The search radius doubles from the first reach to the last, then stops. */
const FIRST_REACH = 48;
const LAST_REACH = 1536;
/** Beyond this many neighbours the search gives up rather than stall a frame. */
const CROWD = 160;

const usable = (d: Disc): boolean =>
  Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.r) && d.r > 0;

/** Wrecks before junk, then ID by code unit so that locale plays no part. */
function byRank(a: Identity, b: Identity): number {
  if (a.kind !== b.kind) return a.kind === 'wreck' ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** Discs indexed by the cell of their centre. */
class BlockerGrid {
  private readonly cells = new Map<string, Disc[]>();
  private readonly wide: Disc[] = [];

  add(disc: Disc): void {
    if (disc.r > CELL) {
      this.wide.push(disc);
      return;
    }
    const key = `${Math.floor(disc.x / CELL)}:${Math.floor(disc.y / CELL)}`;
    const bucket = this.cells.get(key);
    if (bucket) bucket.push(disc);
    else this.cells.set(key, [disc]);
  }

  /** Discs whose edge lies closer than `range` to the point. */
  near(x: number, y: number, range: number): Disc[] {
    const touches = (d: Disc): boolean => Math.hypot(d.x - x, d.y - y) < range + d.r;
    const found = this.wide.filter(touches);
    const collect = (bucket: readonly Disc[]): void => {
      for (const disc of bucket) if (touches(disc)) found.push(disc);
    };

    // Indexed discs have a radius of at most CELL, hence the wider window.
    const side = Math.ceil((2 * (range + CELL)) / CELL) + 1;
    if (side * side > this.cells.size) {
      // Also keeps absurdly large ranges bounded by what is on the chart.
      for (const bucket of this.cells.values()) collect(bucket);
      return found;
    }
    const column = Math.floor((x - range - CELL) / CELL);
    const row = Math.floor((y - range - CELL) / CELL);
    for (let i = 0; i < side; i += 1) {
      for (let j = 0; j < side; j += 1) {
        const bucket = this.cells.get(`${column + i}:${row + j}`);
        if (bucket) collect(bucket);
      }
    }
    return found;
  }
}

/** Nearest coordinate that keeps the marker in view, or the middle if none does. */
const inset = (value: number, r: number, size: number): number =>
  size < 2 * r ? size / 2 : Math.min(Math.max(value, r), size - r);

/** Nearest first; equal distances go right, then up, so that ties never flicker. */
const byDistance = (a: Berth, b: Berth): number => a.far - b.far || b.dx - a.dx || a.dy - b.dy;

/**
 * Nearest free centre within `reach` of the marker's origin.
 *
 * `rings` are the blockers grown by the marker radius and the clearance: the
 * centre may lie on a ring but not inside one. When the origin is taken, the
 * nearest free point is one of: the origin pushed straight out of a ring, a
 * crossing of two rings, or a crossing of a ring with the frame margin. Testing
 * those points gives the exact answer, without sampling steps that would make
 * markers jump while zooming.
 */
function nearestBerth(
  { x, y, r }: Disc,
  rings: readonly Disc[],
  width: number,
  height: number,
  reach: number,
): Point | undefined {
  let best: Berth | undefined;

  const offer = (px: number, py: number): void => {
    const distance = Math.hypot(px - x, py - y);
    // Written so that NaN is refused too.
    if (!(distance <= reach)) return;
    if (px < r || px > width - r || py < r || py > height - r) return;
    const berth: Berth = {
      x: px,
      y: py,
      far: Math.round(distance * 1000),
      dx: Math.round((px - x) * 1000),
      dy: Math.round((py - y) * 1000),
    };
    if (best && byDistance(berth, best) >= 0) return;
    const free = rings.every((q) => (px - q.x) ** 2 + (py - q.y) ** 2 >= q.r ** 2);
    if (free) best = berth;
  };

  rings.forEach((a, index) => {
    const ra = a.r + SLACK;

    // Straight out of the ring; a shared centre has no direction, so go right.
    const depth = Math.hypot(x - a.x, y - a.y);
    if (depth > COINCIDENT) {
      offer(a.x + ((x - a.x) / depth) * ra, a.y + ((y - a.y) / depth) * ra);
    } else {
      offer(a.x + ra, a.y);
    }

    // Along the frame margin.
    for (const edge of [r, width - r]) {
      const h = Math.sqrt(ra ** 2 - (edge - a.x) ** 2);
      offer(edge, a.y - h);
      offer(edge, a.y + h);
    }
    for (const edge of [r, height - r]) {
      const h = Math.sqrt(ra ** 2 - (edge - a.y) ** 2);
      offer(a.x - h, edge);
      offer(a.x + h, edge);
    }

    // In the notch between two rings.
    for (let i = 0; i < index; i += 1) {
      const b = rings[i];
      if (!b) continue;
      const rb = b.r + SLACK;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d === 0 || d > ra + rb) continue;
      const along = (d ** 2 + ra ** 2 - rb ** 2) / (2 * d);
      const h = Math.sqrt(ra ** 2 - along ** 2);
      const ux = (b.x - a.x) / d;
      const uy = (b.y - a.y) / d;
      offer(a.x + ux * along - uy * h, a.y + uy * along + ux * h);
      offer(a.x + ux * along + uy * h, a.y + uy * along - ux * h);
    }
  });

  return best;
}

/** Where to draw a marker whose origin is in view. */
function findBerth(marker: Disc, grid: BlockerGrid, width: number, height: number): Point {
  const { x, y, r } = marker;
  const home: Point = { x: inset(x, r, width), y: inset(y, r, height) };
  if (grid.near(home.x, home.y, r + GAP).length === 0) return home;

  const diagonal = Math.hypot(width, height);
  for (let reach = FIRST_REACH; reach <= LAST_REACH; reach *= 2) {
    const blockers = grid.near(x, y, reach + r + GAP + SLACK);
    if (blockers.length > CROWD) break;
    const rings = blockers.map((d) => ({ x: d.x, y: d.y, r: d.r + r + GAP }));
    const berth = nearestBerth(marker, rings, width, height, reach);
    if (berth) return { x: berth.x, y: berth.y };
    if (reach >= diagonal) break;
  }
  // No room: an overlapping signal is still better than a missing one.
  return home;
}

/**
 * Places every signal, in assignment order: the preferred one, then wrecks,
 * then junk, each by ID. IDs must be unique. Draw a leader from
 * `originX`/`originY` to `x`/`y` when the two differ.
 */
export function signalBerths(
  contacts: readonly Contact[],
  obstacles: readonly Disc[],
  width: number,
  height: number,
  preferred?: string | null,
): Plot[] {
  const grid = new BlockerGrid();
  // Sorted so that even float rounding is the same for any input order.
  const bodies = obstacles.filter(usable).sort((a, b) => a.x - b.x || a.y - b.y || a.r - b.r);
  for (const body of bodies) grid.add(body);

  const queue = contacts
    .filter(usable)
    .sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred) || byRank(a, b));
  const inView = (c: Disc): boolean => c.x >= 0 && c.x <= width && c.y >= 0 && c.y <= height;

  // Signals centred outside the view never move. Those that peek in are avoided;
  // the others are too far from the frame margin to block anything.
  for (const contact of queue) if (!inView(contact)) grid.add(contact);

  return queue.map((contact) => {
    const origin = { originX: contact.x, originY: contact.y };
    if (!inView(contact)) return { ...contact, ...origin };
    const { x, y } = findBerth(contact, grid, width, height);
    grid.add({ x, y, r: contact.r });
    return { ...contact, x, y, ...origin };
  });
}

/** Discs that a plot occupies on the screen. */
export const plotDiscs = (plot: Plot): readonly Disc[] => plot.beads ?? [plot];

/** The middle of an arc that the frame does not show whole.
 * @spec docs/BACKLOG.md#O1-67 | docs/DESIGN_SYSTEM_APP.md §14.100 */
export function hiddenArc(plots: readonly Plot[], id: string, frame: { width: number; height: number }) {
  const plot = plots.find((p) => p.id === id);
  if (!plot?.arc) return;
  const whole = plotDiscs(plot).every(
    ({ x, y, r }) => x >= r && y >= r && x <= frame.width - r && y <= frame.height - r,
  );
  return whole ? undefined : { x: plot.x, y: plot.y };
}

/** The signal under the pointer: nearest centre, then wreck, then ID.
 * `within` is the share of a disc that counts. A crowded view can leave no room
 * beside a world: the mark in front of it then answers wherever the pointer is
 * nearer its middle than the middle of the world, in proportion to their sizes. */
export function hitSignal(
  plots: readonly Plot[],
  x: number,
  y: number,
  within = 1,
): Identity | undefined {
  let best: Plot | undefined;
  let bestSquare = Infinity;
  for (const plot of plots) {
    for (const disc of plotDiscs(plot)) {
      if (!usable(disc)) continue;
      const square = (disc.x - x) ** 2 + (disc.y - y) ** 2;
      // Written so that a NaN pointer hits nothing.
      if (!(square <= (Math.max(disc.r, MIN_HIT_RADIUS) * within) ** 2)) continue;
      const tied = best !== undefined && square === bestSquare && byRank(plot, best) < 0;
      if (square < bestSquare || tied) {
        best = plot;
        bestSquare = square;
      }
    }
  }
  return best && { id: best.id, kind: best.kind };
}
