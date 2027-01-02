/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 */
import type { GalaxyBody, JunkFieldView } from '../api';
import { seedOf, TAU } from './three/atelier';
import { orbitReach, type Plate } from './three/chartOrbit';

export const debrisFamilies = ['hull', 'cargo', 'engine', 'solar', 'slag'] as const;
export type DebrisFamily = (typeof debrisFamilies)[number];
/** The identifier alone decides, so every captain sees the same wreckage and
 * a reload changes nothing. */
export const debrisFamily = (id: string): DebrisFamily => debrisFamilies[seedOf(id) % debrisFamilies.length]!;

// The reading of a pile thins at every poll. Rebuild the models only
// when the field or its outline has changed.
export function sameDebrisPicture(a: readonly JunkFieldView[], b: readonly JunkFieldView[]) {
  return a === b || (a.length === b.length && a.every((field, i) => {
    const next = b[i]!;
    return field.id === next.id && field.x === next.x && field.y === next.y &&
      field.amountT === next.amountT && !!field.floating === !!next.floating;
  }));
}

/** A field this close to a planet lies on its orbit. */
export const ORBIT_FIELD_PC = 1;
export function fieldWorld<B extends Pick<GalaxyBody, 'id' | 'bodyType' | 'x' | 'y'>>(
  field: Pick<JunkFieldView, 'x' | 'y'>,
  bodies: readonly B[],
): B | undefined {
  let best: B | undefined,
    reach = ORBIT_FIELD_PC;
  for (const body of bodies) {
    if (body.bodyType !== 'planet') continue;
    const d = Math.hypot(body.x - field.x, body.y - field.y);
    if (d < reach || (d === reach && (!best || body.id < best.id))) {
      best = body;
      reach = d;
    }
  }
  return best;
}

type Point = { x: number; y: number };
type Disc = Point & { r: number };
type Box = Point & { w: number; h: number };
/** An arc of the orbit in screen pixels. `half` is its half angle. */
export type FieldArc = { x: number; y: number; reach: number; angle: number; half: number; band: number };
/** The rings that ships use around one world. */
export type Belt = { disc: Disc; ring: number; hull: number; plate?: Plate };

/** Half thickness and half length of an arc, for a field of radius r. */
const BAND = 0.5,
  LENGTH = 1.9;
const MARGIN = 8,
  STEPS = 72,
  BEADS = 7;
/** What a field gives up before it leaves the place it already has. */
const HABIT = 40;

export const arcPoint = (arc: FieldArc, turn: number, across = 0): Point => ({
  x: arc.x + (arc.reach + across) * Math.cos(arc.angle + turn),
  y: arc.y + (arc.reach + across) * Math.sin(arc.angle + turn),
});

/** Discs along the arc. They reserve its place and receive the pointer. */
export function arcBeads(arc: FieldArc): Disc[] {
  return Array.from({ length: BEADS }, (_, i) => ({
    ...arcPoint(arc, arc.half * ((2 * i) / (BEADS - 1) - 1)),
    r: arc.band,
  }));
}

/** The edge of an arc, as an SVG path. */
export function arcEdge(arc: FieldArc, across: number): string {
  const from = arcPoint(arc, -arc.half, across),
    to = arcPoint(arc, arc.half, across),
    r = (arc.reach + across).toFixed(1);
  return `M${from.x.toFixed(1)} ${from.y.toFixed(1)}A${r} ${r} 0 0 1 ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

/** Angles from -PI to PI. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

/** The clearest stretch of orbit outside the rings of the ships. The arc
 * never crosses those rings or the detour they make around the name plate.
 * Everything else is avoided when there is room, never by dropping the field. */
export function placeArc(
  id: string,
  r: number,
  { disc, ring, hull, plate }: Belt,
  taken: readonly Disc[],
  boxes: readonly Box[],
  frame: { width: number; height: number },
  scope?: (p: Point) => number,
  kept?: number,
): FieldArc {
  const band = r * BAND,
    home = (seedOf(id) / 2 ** 32) * TAU;
  let choice: FieldArc | undefined,
    best = Infinity;
  // Only what the arc can reach at any angle.
  const limit = ring + 4 * hull + 6 * r + (plate ? Math.hypot(plate.x, plate.y) + plate.w : 0);
  const near = taken.filter((other) => {
    const d = Math.hypot(other.x - disc.x, other.y - disc.y);
    return d >= 0.5 && d < limit + other.r;
  });
  const nearest = ring + hull,
    half = Math.min(1.05, (r * LENGTH) / (nearest + MARGIN + band)),
    // A hull beside the arc also counts, by its own width.
    span = Math.min(Math.PI, half + (hull + band) / nearest);
  /** How far the ring of the ships reaches beside an arc at this angle. */
  const edge = (angle: number) => {
    let outer = nearest;
    for (let i = -8; i <= 8; i++) outer = Math.max(outer, orbitReach(ring, angle + (i * span) / 8, hull, plate) + hull);
    return outer;
  };
  // Every term but the habit adds to the cost, so an offer stops as soon as it
  // can no longer win. The view asks again at each movement of the camera.
  const offer = (angle: number, outer: number, out: number, bonus: number) => {
    let cost = (outer - nearest) * 0.8 + out * 0.35 + 6 * Math.abs(wrap(angle - home)) / Math.PI - bonus;
    if (cost >= best) return;
    const arc = { x: disc.x, y: disc.y, reach: outer + MARGIN + band + out, angle, half, band };
    for (const bead of arcBeads(arc)) {
      for (const other of near) {
        const room = bead.r + other.r + 4,
          dx = bead.x - other.x,
          dy = bead.y - other.y;
        if (dx * dx + dy * dy < room * room) cost += 3 * (room - Math.hypot(dx, dy));
      }
      for (const box of boxes) {
        const dx = Math.max(box.x - bead.x, 0, bead.x - box.x - box.w),
          dy = Math.max(box.y - bead.y, 0, bead.y - box.y - box.h);
        cost += 3 * Math.max(0, bead.r - Math.hypot(dx, dy));
      }
      cost += 2 * Math.max(0, bead.r - Math.min(bead.x, bead.y, frame.width - bead.x, frame.height - bead.y));
      if (scope) cost += 1.5 * Math.max(0, bead.r + 3 - scope(bead));
      if (cost >= best) return;
    }
    best = cost;
    choice = arc;
  };
  const edges: number[] = [];
  const held = kept === undefined ? 0 : edge(kept);
  for (const out of [0, r, 2 * r, 3 * r]) {
    if (kept !== undefined) offer(kept, held, out, HABIT);
    // No other angle can cost less than its distance out.
    if (best <= out * 0.35) continue;
    for (let i = 0; i < STEPS; i++) {
      const angle = (i * TAU) / STEPS;
      offer(angle, (edges[i] ??= edge(angle)), out, 0);
    }
  }
  return choice!;
}

/** Side, lid, ribs and the two door bars of the same stacked boxes on
 * displays where the three-dimensional chart cannot start. */
export function drawClosedCargo(
  c: CanvasRenderingContext2D, x: number, y: number, width: number, scattered = false,
) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.scale(width / 24, width / 24);
  if (scattered) {
    // In orbit the arc already carries the fragments. In open space
    // leave the paired roofs clear inside the same field radius.
    c.fillStyle = '#c59f75';
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4 + 0.15, d = n % 2 ? 17 : 19;
      const s = n % 3 ? 1.8 : 2.8;
      c.fillRect(d * Math.cos(a) - s / 2, d * Math.sin(a) - s / 2, s, s);
    }
  }
  c.lineWidth = 0.9;
  for (const tier of [1, -1]) {
    const left = -11 + tier, top = tier * 4 - 2;
    c.fillStyle = tier > 0 ? '#39625f' : '#9a6a36';
    c.fillRect(left, top, 19, 6);
    c.strokeStyle = '#eddab8';
    c.strokeRect(left, top, 19, 6);
    c.beginPath();
    for (const dx of [3, 7, 11, 15]) {
      c.moveTo(left + dx, top + 0.5);
      c.lineTo(left + dx, top + 5.5);
    }
    c.stroke();
    c.beginPath();
    c.moveTo(left, top);
    c.lineTo(left + 3, top - 2);
    c.lineTo(left + 22, top - 2);
    c.lineTo(left + 19, top);
    c.closePath();
    c.fillStyle = '#908778';
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(left + 22, top - 2);
    c.lineTo(left + 22, top + 4);
    c.lineTo(left + 19, top + 6);
    c.lineTo(left + 19, top);
    c.closePath();
    c.fillStyle = '#414d53';
    c.fill();
    c.stroke();
  }
  c.restore();
}
