/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
import * as T from 'three';
import { bankAtHorizon } from './frame';
import type { RoomPlan } from '../../../interior/roomPlan';
import { ENDS, FLIGHTS, flightsAt, FLOORS, HOUSE, LANE, LIFT_AT, roofAt, ROOFS, RUN, SLABS, STEP, type Flight } from './homesPlan';
import { tone } from './homesRooms';
import type { Kit, V3 } from './kit';
import type { Opening } from './lens';
import { hue, lamp } from './machines';

/** The house itself: floors, walls with their windows, roofs, stairs, rails and the shaft of the
 * lift. All of it is one part, `house`: its pieces are let into each other. */
type Point = readonly [x: number, y: number];
const D = HOUSE.depth, PLANKS = [0x8d6340, 0x9a6d47, 0x83593a, 0xa27550] as const;
const box = (x0: number, x1: number, y0: number, y1: number): Point[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const slope = (x0: number, x1: number, low: number, under: number, corners: readonly number[]): Point[] => [[x0, low], [x1, low], ...[x1, ...corners, x0].map((x): Point => [x, roofAt(x) - under])];

/** Windows of the back wall, by body. The first ones let the sun in. */
const LIGHTS: readonly (readonly Point[])[][] = [
  [slope(9.75, 13.1, 6.95, 0.5, [10]), box(6.9, 13.1, 3.95, 6.2), box(14.25, 15.75, 1.35, 2.75), box(3.1, 4.7, 5.45, 6.05), box(14.2, 15.8, 5.45, 6.05)],
  [box(20.7, 30.5, 0.85, 2.9), slope(21, 29.3, 5.55, 0.42, [23.4])],
  [box(31.8, 35.4, 1.1, 2.75), box(36, 41, 1.45, 2.75), box(31.9, 35.2, 5.5, 6.1), box(37.2, 40.4, 5.5, 6.1)],
];
const ROUND = { x: 6.9, y: 8.75, r: 0.6 } as const;
const WALLS: readonly (readonly Point[])[] = [
  [[0, 0], [20, 0], ...[...ROOFS[0]!].reverse()], [[20.2, 0], [31, 0], ...[...ROOFS[1]!].reverse().slice(0, 2), [20.2, roofAt(20.4)]], box(31, 42, 0, FLOORS[2]),
];
const edges = (hole: readonly Point[]) => ({ x0: Math.min(...hole.map((p) => p[0])), x1: Math.max(...hole.map((p) => p[0])), y0: Math.min(...hole.map((p) => p[1])), y1: Math.max(...hole.map((p) => p[1])) });

/** Bars of a window, as high as the window is at their place. */
function pane(k: Kit, hole: readonly Point[]) {
  const { x0, x1, y0, y1 } = edges(hole), wood = tone.dark, z = -D - 0.06, flat = hole.length === 4;
  const top = (x: number) => (flat ? y1 : Math.min(y1, roofAt(Math.min(x1, Math.max(x0, x))) - (x0 < 20 ? 0.5 : 0.42)));
  hole.forEach((a, i) => { const b = hole[(i + 1) % hole.length]!; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) k.rod('concrete', wood, [a[0], a[1], z], [b[0], b[1], z], 0.05, 0.05, 6); });
  for (let i = 1, n = Math.max(1, Math.round((x1 - x0) / 0.95)); i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.box('concrete', wood, [x, (y0 + top(x)) / 2, z], [0.055, top(x) - y0, 0.07], { bevel: 0 }); }
  for (let y = y0 + 1.15; y < y1 - 0.3; y += 1.15) {
    // A bar stops where the roof comes down.
    const xs = Array.from({ length: 41 }, (_, i) => x0 + ((x1 - x0) * i) / 40).filter((x) => top(x) >= y);
    if (xs.length > 1) k.box('concrete', wood, [(xs[0]! + xs.at(-1)!) / 2, y, z], [xs.at(-1)! - xs[0]!, 0.05, 0.06], { bevel: 0 });
  }
  k.box('concrete', tone.pale, [(x0 + x1) / 2, y0 - 0.03, -D + 0.05], [x1 - x0 + 0.16, 0.05, 0.18], { bevel: 0.01 });
}
export function walls(k: Kit, level: number) {
  k.part('house', () => {
    for (let b = 0; b < level; b++) {
      const shape = new T.Shape(WALLS[b]!.map(([x, y]) => new T.Vector2(x, y))), holes = LIGHTS[b]!;
      for (const h of holes) shape.holes.push(new T.Path(h.map(([x, y]) => new T.Vector2(x, y))));
      if (!b) shape.holes.push(new T.Path().absarc(ROUND.x, ROUND.y, ROUND.r, 0, Math.PI * 2, true));
      k.add('concrete', b === 1 ? 0xb9b29c : tone.plaster, new T.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -D - 0.2));
      for (const h of holes) pane(k, h);
    }
    k.add('concrete', tone.dark, new T.TorusGeometry(ROUND.r, 0.05, 6, 30).translate(ROUND.x, ROUND.y, -D - 0.04));
    for (const a of [0, Math.PI / 2]) k.rod('concrete', tone.dark, [ROUND.x - Math.cos(a) * ROUND.r, ROUND.y - Math.sin(a) * ROUND.r, -D - 0.06], [ROUND.x + Math.cos(a) * ROUND.r, ROUND.y + Math.sin(a) * ROUND.r, -D - 0.06], 0.025, 0.025, 6);
    // Side walls, and between two bodies a wall with a door and a window.
    const side = (x: number, w: number, high: number, inner: boolean, last = false) => {
      const piece = (z0: number, z1: number, y0: number, y1: number) => k.box('concrete', tone.plaster, [x + w / 2, (y0 + y1) / 2, (z0 + z1) / 2], [w, y1 - y0, z1 - z0], { bevel: 0.01 });
      if (!inner) piece(-D, 0, 0, high);
      else {
        piece(-D, -8.2, 0, high); piece(-6.7, -4.35, 0, high); piece(-0.45, 0, 0, high);
        piece(-8.2, -6.7, 2.35, high); piece(-4.35, -0.45, 2.75, high); piece(-4.35, -0.45, 0, 0.45);
        // The way out, until the next wing opens there.
        if (last) { k.box('concrete', tone.clay, [x + w / 2, 1.17, -7.45], [0.07, 2.34, 1.48], { bevel: 0.012 }); k.rod('steel', hue.steel, [x - 0.05, 1.05, -6.95], [x + 0.02, 1.05, -6.95], 0.03, 0.03, 9); }
        for (const z of [-3.05, -1.75]) k.box('concrete', tone.dark, [x + w / 2, 1.6, z], [0.07, 2.3, 0.06], { bevel: 0 });
      }
      k.box('shade', 0x1d2228, [x + w / 2, high / 2, 0.03], [w + 0.02, high, 0.06], { bevel: 0.012 });
    };
    side(-0.2, 0.2, 4.2, false);
    side(20, 0.2, level > 1 ? ROOFS[1]![0]![1] - 0.05 : 4.2, true, level === 1);
    if (level > 1) side(31, 0.2, level > 2 ? FLOORS[2] : 5.9, true, level === 2);
    if (level > 2) side(42, 0.2, FLOORS[2], false);
    // Wood along the foot of the wall.
    for (const [from, x0, x1] of [[1, 8.2, 11.15], [1, 12.65, 20], [2, 20.2, 31], [3, 31.2, 42]] as const) if (from <= level) { k.box('concrete', tone.wood, [(x0 + x1) / 2, 0.42, -D + 0.012], [x1 - x0, 0.84, 0.024], { bevel: 0 }); k.box('concrete', tone.pale, [(x0 + x1) / 2, 0.85, -D + 0.02], [x1 - x0, 0.045, 0.04], { bevel: 0 }); }
    if (level > 2) k.box('concrete', tone.plaster, [36.6, FLOORS[2] + 0.35, -D - 0.1], [10.8, 0.7, 0.2], { bevel: 0.02 });
    // The children's floor ends in a low wall under the roof.
    k.box('concrete', tone.plaster, [4.15, FLOORS[2] + 0.42, -D / 2], [0.1, 0.84, D], { bevel: 0.01 });
  });
}

export function floors(k: Kit, level: number) {
  const L = ENDS[level - 1]!;
  k.part('house', () => {
    // Planks on the ground, tiles in the kitchen and in the laundry.
    for (const [x0, x1, wet] of [[0, 6.6, true], [6.6, L, false]] as const) {
      if (wet) for (let i = 0; i < 11; i++) for (let j = 0; j < 15; j++) k.box('tiles', (i + j) % 2 ? 0xb9ad95 : 0x8f7f68, [x0 + (i + 0.5) * 0.6, -0.02, -(j + 0.5) * 0.6], [0.592, 0.04, 0.592], { bevel: 0 });
      else for (let j = 0; j < 30; j++) for (let x: number = x0, n = j; x < x1; n++) { const end = Math.min(x1, x + 2.4 + ((n * 7) % 5) * 0.5); k.box('concrete', PLANKS[(n * 3 + j) % 4]!, [(x + end) / 2, -0.02, -(j + 0.5) * 0.3], [end - x - 0.006, 0.04, 0.294], { bevel: 0 }); x = end; }
    }
    k.box('concrete', 0x3a332c, [L / 2, -0.09, -D / 2], [L, 0.1, D], { bevel: 0 });
    for (const s of SLABS) {
      if (s.level > level) continue;
      const y = FLOORS[s.floor], w = s.x1 - s.x0, d = s.z1 - s.z0, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, roof = s.level === 3 && s.floor === 2;
      k.box('concrete', tone.white, [x, y - 0.13, z], [w, HOUSE.slab - 0.04, d], { bevel: 0 });
      if (roof) k.box('tiles', 0x9c9484, [x, y - 0.015, z], [w, 0.03, d], { bevel: 0 });
      else for (let j = 0, n = Math.max(1, Math.round(d / 0.3)); j < n; j++) k.box('concrete', PLANKS[(j * 3 + s.floor) % 4]!, [x, y - 0.015, s.z1 - ((j + 0.5) * d) / n], [w, 0.03, d / n - 0.006], { bevel: 0 });
      // Beams across the depth, and the edge of the cut.
      for (let i = 0, n = Math.max(1, Math.round(w / 1.5)); i < n && d > 4; i++) k.box('concrete', tone.wood, [s.x0 + ((i + 0.5) * w) / n, y - HOUSE.slab - 0.06, z], [0.12, 0.14, d - 0.1], { bevel: 0.01 });
      if (s.z1 === 0) k.box('shade', 0x1d2228, [x, y - 0.13, 0.03], [w, 0.28, 0.06], { bevel: 0.015 });
    }
  });
}

/** Sheets of the roof on their rafters. The wing has glass between its ribs. */
export function roofs(k: Kit, level: number) {
  const over = 0.35, deep = D + 0.5;
  // The ridges close where two slopes meet.
  k.part('house', () => ROOFS.slice(0, Math.min(2, level)).forEach((line, body) => { const [x, y] = line[1]!; k.box(body ? 'steel' : 'tiles', body ? 0x55605f : 0x5d3226, [x, y + 0.13, -D / 2 - 0.15], [0.3, 0.1, deep], { bevel: 0.03 }); k.box('shade', 0x1d2228, [x, y + 0.02, 0.03], [0.24, 0.26, 0.062], { bevel: 0.02 }); }));
  k.part('house', () => ROOFS.slice(0, Math.min(2, level)).forEach((line, body) => line.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = line[i]!, long = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a), glass = body === 1;
    // `u` along the slope, `v` out of the house.
    const at = (u: number, v: number, z: number): V3 => [x0 + Math.cos(a) * u + nx * v, y0 + Math.sin(a) * u + ny * v, z];
    const low = i === 0 && body === 0 ? over : 0, high = i === 1 && body === 0 && level === 1 ? over : 0, mid = (long + high - low) / 2, all = long + low + high;
    if (glass) for (let n = Math.round(long / 1.05), q = 0; q <= n; q++) k.box('steel', 0x55605f, at((q * long) / n, 0.05, -D / 2), [0.06, 0.1, deep - 0.4], { rot: [0, 0, a], bevel: 0 });
    else {
      k.box('concrete', 0x6d4a38, at(mid, 0.05, -D / 2 - 0.15), [all, 0.06, deep - 0.2], { rot: [0, 0, a], bevel: 0 });
      for (let q = 0, n = Math.round(all / 0.42); q < n; q++) k.box('tiles', q % 3 ? 0x6b3b2c : 0x7a4634, at(-low + ((q + 0.5) * all) / n, 0.12, -D / 2 - 0.15), [all / n + 0.05, 0.05, deep], { rot: [0, 0, a - 0.05], bevel: 0.01 });
    }
    for (const z of glass ? [-0.1, -3, -6, -8.9] : [-0.12, -2.9, -5.7, -8.6]) k.box(glass ? 'steel' : 'concrete', glass ? 0x55605f : tone.wood, at(long / 2, glass ? 0.05 : -0.06, z), [long, 0.16, 0.12], { rot: [0, 0, a], bevel: 0.01 });
    k.box('shade', 0x1d2228, at(mid, 0.05, 0.03), [all, 0.26, 0.06], { rot: [0, 0, a], bevel: 0.02 });
  })));
}
export function glazing(k: Kit, level: number) {
  k.part('house', () => {
    for (let b = 0; b < level; b++) for (const h of LIGHTS[b]!) k.add('glass', 0xbfdcea, new T.ShapeGeometry(new T.Shape(h.map(([x, y]) => new T.Vector2(x, y)))).translate(0, 0, -D - 0.1));
    k.add('glass', 0xbfdcea, new T.CircleGeometry(ROUND.r, 28).translate(ROUND.x, ROUND.y, -D - 0.1));
    if (level > 1) for (const [[x0, y0], [x1, y1]] of [[ROOFS[1]![0]!, ROOFS[1]![1]!], [ROOFS[1]![1]!, ROOFS[1]![2]!]] as const)
      k.box('glass', 0xa9cfe0, [(x0 + x1) / 2, (y0 + y1) / 2 + 0.06, -D / 2], [Math.hypot(x1 - x0, y1 - y0), 0.02, D], { rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)], bevel: 0 });
    for (const x of level > 1 ? [20.1, 31.1] : [20.1]) k.box('glass', 0xbfdcea, [x, 1.6, -2.4], [0.02, 2.3, 3.9], { bevel: 0 });
  });
}

/** A low rail along a void: posts, a bar on top, glass under it. */
function rail(k: Kit, floor: number, a: Point, b: Point) {
  const y = FLOORS[floor]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 1.3)), at = (t: number, h: number): V3 => [a[0] + (b[0] - a[0]) * t, y + h, a[1] + (b[1] - a[1]) * t], along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  k.part('house', () => {
    for (let i = 0; i <= n; i++) k.rod('steel', tone.iron, at(i / n, 0), at(i / n, 0.96), 0.018, 0.018, 7);
    k.rod('concrete', tone.wood, at(0, 0.98), at(1, 0.98), 0.03, 0.03, 9);
    k.box('glass', 0xc6dfe6, at(0.5, 0.5), along ? [long - 0.06, 0.74, 0.012] : [0.012, 0.74, long - 0.06], { bevel: 0 });
  });
}
export function rails(k: Kit, level: number) {
  const near = LANE.z + 0.64, far = LANE.z - 0.64, gallery = FLIGHTS[0]!.x - RUN, loft = FLIGHTS[1]!.x - RUN;
  rail(k, 1, [gallery - 0.05, -0.12], [gallery - 0.05, near]); rail(k, 1, [gallery + 0.1, far], [13.35, far]); rail(k, 1, [13.45, -0.12], [13.45, near]);
  rail(k, 2, [loft - 0.05, -0.12], [loft - 0.05, near]); rail(k, 2, [loft + 0.1, far], [12.75, far]); rail(k, 2, [12.75, far - 0.05], [12.75, LIFT_AT.front - 0.05]);
  // Round the stairs of the wings: on both sides, and at the end over their foot.
  for (const [from, id] of [[2, 'three'], [3, 'four'], [3, 'five']] as const) {
    if (from > level) continue;
    const f = FLIGHTS.find((o) => o.id === id)!, floor = f.floor + 1, top = f.x - RUN;
    rail(k, floor, [top + 0.1, near], [f.x + 0.05, near]); rail(k, floor, [top + 0.1, far], [f.x + 0.05, far]); rail(k, floor, [f.x + 0.05, near], [f.x + 0.05, far]);
  }
  if (level > 1) rail(k, 1, [29.95, -0.12], [29.95, -D + 0.1]);
  if (level > 2) { rail(k, 2, [31.1, -0.12], [31.1, -D + 0.1]); rail(k, 2, [41.95, -0.12], [41.95, -D + 0.1]); }
}

function flight(k: Kit, f: Flight, marker: number) {
  const y0 = FLOORS[f.floor], { count: n, run, rise } = STEP, a = Math.atan2(rise, -run), long = Math.hypot(n * run, n * rise), top = f.x - RUN;
  k.part('flight', () => {
    for (let i = 0; i < n; i++) k.box('concrete', i % 2 ? tone.wood : 0xa27550, [f.x - (i + 0.5) * run, y0 + (i + 1) * rise - 0.02, LANE.z], [run + 0.015, 0.04, LANE.half * 2], { bevel: 0.008 });
    for (const s of [-1, 1]) {
      const z = LANE.z + s * (LANE.half - 0.06);
      k.box('steel', tone.iron, [f.x - RUN / 2 + 0.04, y0 + (n * rise) / 2 - 0.13 + 0.09, z], [long, 0.13, 0.05], { rot: [0, 0, a], bevel: 0.01 });
      const h = LANE.z + s * (LANE.half + 0.045);
      for (const i of [0, 4, 8, 12, 17]) k.rod('steel', tone.iron, [f.x - (i + 0.5) * run, y0 + (i + 1) * rise - 0.05, h], [f.x - (i + 0.5) * run, y0 + (i + 1) * rise + 0.95, h], 0.014, 0.014, 7);
      k.rod('concrete', tone.wood, [f.x - 0.5 * run, y0 + rise + 0.95, h], [top + 0.5 * run, y0 + n * rise + 0.95, h], 0.028, 0.028, 9);
    }
    // A small light under every third step: the stairs are found at night too.
    for (let i = 1; i < n; i += 3) lamp(k, 0xffc27a, 0.4 + 2.2 * marker, [f.x - i * run + 0.004, y0 + (i + 1) * rise - 0.055, LANE.z], [0.012, 0.018, 0.5]);
  });
}
export const stairs = (k: Kit, level: number, marker: number) => flightsAt(level).forEach((f) => flight(k, f, marker));

/** Glass shaft of the lift, open at both landings. */
export function shaft(k: Kit) {
  const { x, z, half: w, deep: d, front } = LIFT_AT, top = FLOORS[1] + 2.75;
  k.part('lift shaft', () => {
    for (const s of [-1, 1]) for (const q of [z - d + 0.03, front - 0.09]) k.box('steel', tone.iron, [x + s * (w - 0.03), top / 2, q], [0.05, top, 0.05], { bevel: 0.008 });
    for (const s of [-1, 1]) k.box('glass', 0xb8dbe8, [x + s * (w - 0.012), top / 2, z - 0.03], [0.012, top, 2 * d - 0.2], { bevel: 0 });
    for (const y of [2.32, FLOORS[1] + 2.32]) k.box('steel', 0x59646a, [x, y, front - 0.09], [2 * w - 0.12, 0.14, 0.05], { bevel: 0.01 });
    k.box('steel', tone.iron, [x, top + 0.03, z - 0.04], [2 * w, 0.06, 2 * d - 0.14], { bevel: 0.012 });
    for (const y of [1.15, FLOORS[1] + 1.15]) lamp(k, 0x7fe0a0, 2, [x + w - 0.03, y, front - 0.06], [0.03, 0.09, 0.012]);
  });
}

/** Ground round the house, its neighbours and the way to them. */
export function yard(k: Kit, L: number, climate: RoomPlan['climate'], lights: number, side = 46) {
  const ground = { temperate: 0x5d6b45, cold: 0x9fabb0, hot: 0x9c7a50, poison: 0x66683f }[climate as string] ?? 0x6b6a5a;
  k.part('yard', () => {
    if (side > 46) bankAtHorizon(k, L, D, side, ground);
    k.box('rock', ground, [L / 2, -0.12, -D - 37.2], [L + 2 * side, 0.12, 74], { bevel: 0 });
    for (const [x0, x1] of [[-46, 0], [L, L + 46]] as const) k.box('rock', ground, [(x0 + x1) / 2, -0.12, -D / 2 - 0.15], [x1 - x0, 0.12, D + 0.2], { bevel: 0 });
    k.box('concrete', 0x8b8272, [L / 2, -0.08, -D - 6], [L + 90, 0.06, 2.4], { bevel: 0 });
    for (let i = 0; i < 9; i++) {
      const x = -36 + i * 13 + ((i * 7) % 5), z = -D - 15 - ((i * 11) % 23), w = 5 + ((i * 3) % 4), h = 2.6 + ((i * 5) % 3);
      k.box('concrete', [0xa89a82, 0x9c8a72, 0xb3a78e][i % 3]!, [x, h / 2, z], [w, h, 5], { bevel: 0.03 });
      for (const s of [-1, 1]) k.box('tiles', 0x5d3428, [x + (s * w) / 4, h + w * 0.21, z], [w * 0.7, 0.16, 5.5], { rot: [0, 0, -s * 0.76], bevel: 0.02 });
      k.box('concrete', 0x9c8a72, [x, h + w * 0.12, z], [w * 0.5, w * 0.24, 4.9], { bevel: 0 });
      for (let q = 0; q < 3; q++) lamp(k, 0xffc27a, 0.15 + 2.4 * lights * ((i + q) % 3 ? 1 : 0.2), [x - w * 0.3 + q * w * 0.3, h * 0.55, z + 2.52], [0.7, 0.8, 0.02]);
    }
    for (let i = 0; i < 14; i++) {
      const x = -30 + i * 7.3, z = -D - 9.5 - ((i * 13) % 9), h = 2.4 + ((i * 5) % 4) * 0.5;
      if (climate === 'hot' && i % 3) continue;
      k.rod('concrete', tone.dark, [x, -0.1, z], [x, h * 0.6, z], 0.12, 0.08, 7);
      for (let q = 0; q < 3; q++) k.add('cloth', climate === 'cold' ? 0x4c6a5c : 0x47683a, new T.IcosahedronGeometry(h * 0.34, 1).scale(1, 0.85, 1).translate(x + (q - 1) * h * 0.2, h * (0.72 + 0.14 * (q % 2)), z + (q - 1) * 0.3));
    }
    for (let i = 0; i < 8; i++) { const x = -12 + i * 8; k.rod('steel', hue.dark, [x, -0.05, -D - 4.2], [x, 1.1, -D - 4.2], 0.035, 0.03, 7); lamp(k, 0xffd9a0, 0.3 + 5 * lights, [x, 1.17, -D - 4.2], [0.14, 0.14, 0.14]); }
  });
}
/** Where the light of the sky comes in, the largest windows first. */
export const openingsOf = (level: number): Opening[] => LIGHTS.slice(0, level).flatMap((all, body) => all.slice(0, body ? 1 : 2)).map((h) => {
  const { x0, x1, y0, y1 } = edges(h);
  return { at: new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, -D), half: new T.Vector2((x1 - x0) / 2, (y1 - y0) / 2), way: new T.Vector3(-0.25, -0.45, 1), color: new T.Color(0xffffff), power: 0 };
});
