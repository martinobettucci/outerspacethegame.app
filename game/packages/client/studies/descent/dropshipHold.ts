/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * dropshipHold: a tactical troop shuttle, from approach to lowered ramp.
 *
 * AXES (all units are local to the returned `group`)
 *   -X  bow            +X  stern, where the ramp opens
 *   +Y  up             Y=0 ground plane under the landed craft
 *   ±Z  flanks         X=0, Z=0 centre of the craft
 *
 * INTEGRATION
 *   const ship = dropshipHold(seed);
 *   parent.add(ship.group);                     // the parent places, turns, scales `group`
 *   ship.tick(clock, altitude, doors, reduced); // once per rendered frame
 *   parent.remove(ship.group); ship.dispose();
 *
 * STATUS INPUTS
 *   seconds   Absolute scene time, not a frame delta. Only sway, thrust shimmer and
 *             hazard pulses read it.
 *   altitude  Height above the landed position, clamped to 0..5. The craft moves inside
 *             `group`; the transform of `group` itself is never written.
 *   doors     Ramp opening, clamped to 0..1 and linear in hinge angle, so any easing
 *             belongs to the caller. Ignored until the landing gear has fully settled.
 *   reduced   Reduced motion: level attitude, no sway, steady lamps. Altitude, gear and
 *             ramp still follow their inputs because they carry meaning.
 *   NaN keeps the last valid value; infinities clamp to the nearest bound.
 *
 * The pose is a closed-form function of those inputs. There is no integration step, so
 * slow, fast, skipped or rewound frames all give the same picture for the same inputs.
 *
 * OWNERSHIP
 *   This module owns every geometry and material below `group` and creates them once.
 *   `dispose()` releases exactly those and detaches the craft from `group`. Objects the
 *   caller added to `group`, and the link between `group` and its parent, stay untouched.
 *   No scene light, texture, transparency or renderer setting is used.
 */
import * as THREE from 'three';

export interface DropshipHold {
  readonly group: THREE.Group;
  tick(seconds: number, altitude: number, doors: number, reduced: boolean): void;
  dispose(): void;
}

/** Published measurements, for staging troops, cameras and shadows around the craft. */
export const DROPSHIP_HOLD_METRICS = Object.freeze({
  length: 2.35,
  width: 1.57,
  height: 0.92,
  floorY: 0.27,
  rampTipX: 1.68,
  rampTipY: 0,
  rampWidth: 0.76,
  maxAltitude: 5,
  /** At or below this altitude the craft counts as settled and the ramp may open. */
  contactAltitude: 0.002,
});

// ---------------------------------------------------------------------------
// Mechanism constants
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SIDES = [1, -1] as const;

const FLOOR_Y = DROPSHIP_HOLD_METRICS.floorY;
const HINGE_X = 1.12;
const HINGE_Y = 0.252;
const HINGE_RADIUS = 0.018;
const RAMP_HALF_WIDTH = DROPSHIP_HOLD_METRICS.rampWidth / 2;
const RAMP_RUN = DROPSHIP_HOLD_METRICS.rampTipX - HINGE_X;
const RAMP_DROP = HINGE_Y - DROPSHIP_HOLD_METRICS.rampTipY;
const RAMP_LENGTH = Math.sqrt(RAMP_RUN * RAMP_RUN + RAMP_DROP * RAMP_DROP);
const RAMP_OPEN = -Math.atan2(RAMP_DROP, RAMP_RUN);
const RAMP_CLOSED = (125 * Math.PI) / 180;

/** Two-stage telescopic actuators: hull anchor, lug on the ramp, length of one stage. */
const ANCHOR_X = 0.72;
const ANCHOR_Y = 0.48;
const LUG_U = 0.2;
const LUG_V = 0.06;
const STAGE = 0.235;
const ACTUATOR_Z = 0.355;

const GEAR_PIVOT_Y = 0.28;
const GEAR_LEG = 0.25;
const GEAR_SOLE = 0.03;
const GEAR_STROKE = 0.03;
const GEAR_STOW = (100 * Math.PI) / 180;
const GEAR_DOOR_SWING = (100 * Math.PI) / 180;
const BELLY_Y = 0.215;
const BAY_AHEAD = 0.3;
const BAY_BEHIND = 0.06;
const BAY_HALF_WIDTH = 0.07;
const FRONT_GEAR_X = -0.56;
const FRONT_GEAR_Z = 0.27;
const REAR_GEAR_X = 0.85;
const REAR_GEAR_Z = 0.59;

const NACELLE_X = -0.42;
const NACELLE_Y = 0.52;
const NACELLE_Z = 0.64;
const ENGINE_X = 0.16;
const ENGINE_Y = 0.56;
const ENGINE_Z = 0.625;

const HOLD_FRONT_X = -0.35;
const HOLD_HALF_WIDTH = 0.385;
const HOLD_TOP_Y = 0.763;
const FLOOR_END_X = 1.098;

/**
 * Every oscillation completes a whole number of cycles per loop, so wrapping the clock
 * is seamless and very large timestamps keep their precision.
 */
const LOOP_SECONDS = 600;
const HAZARD_CYCLES = 720; // 1.2 Hz, well below the 3 Hz photosensitivity threshold
const SWAY_CYCLES = 66;
const DRIFT_CYCLES = 42;
const SHIMMER_CYCLES = 390;

// ---------------------------------------------------------------------------
// Small vector kit (construction only)
// ---------------------------------------------------------------------------

type Vec3 = readonly [number, number, number];
type Quad = readonly [Vec3, Vec3, Vec3, Vec3];
type Profile = readonly (readonly [radius: number, height: number])[];

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3): number => Math.sqrt(dot(a, a));
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const unit = (a: Vec3): Vec3 => {
  const size = length(a);
  return size > 0 ? scale(a, 1 / size) : [0, 1, 0];
};
const centre = ([a, b, c, d]: Quad): Vec3 => scale(add(add(a, b), add(c, d)), 0.25);

/** Bilinear point: u runs a→b, v runs a→d. */
const within = ([a, b, c, d]: Quad, u: number, v: number): Vec3 => mix(mix(a, b, u), mix(d, c, u), v);

const region = (quad: Quad, u0: number, u1: number, v0: number, v1: number): Quad => [
  within(quad, u0, v0),
  within(quad, u1, v0),
  within(quad, u1, v1),
  within(quad, u0, v1),
];

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const smooth = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Clamps to a range; NaN, including the result of a missing argument, yields `fallback`. */
const bounded = (value: number, min: number, max: number, fallback: number): number => {
  const limited = Math.min(max, Math.max(min, value));
  return Number.isNaN(limited) ? fallback : limited;
};

// ---------------------------------------------------------------------------
// Paint and weathering
// ---------------------------------------------------------------------------

interface Tone {
  /** Linear colour of the finish. */
  readonly base: Vec3;
  /** Linear colour showing where the finish has chipped away. */
  readonly bare: Vec3;
  readonly dirt: number;
  readonly chips: number;
}

/** sRGB hex to linear, done here so the result does not depend on ColorManagement. */
const linear = (hex: number): Vec3 => {
  const channel = (byte: number): number => {
    const s = byte / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [channel((hex >> 16) & 255), channel((hex >> 8) & 255), channel(hex & 255)];
};

const tone = (base: number, bare: number, dirt: number, chips: number): Tone => ({
  base: linear(base),
  bare: linear(bare),
  dirt,
  chips,
});

const WHITE = tone(0xdad8cf, 0x77736c, 0.52, 0.85);
const GREY = tone(0x8f9496, 0x5d5a56, 0.5, 0.8);
const SEAM = tone(0x2b2f33, 0x47443f, 0.35, 0.2);
const OXIDE = tone(0x8c3d2b, 0x6c6660, 0.5, 0.9);
const IRON = tone(0x6d6761, 0xa59c90, 0.55, 0.6);
const DARK_IRON = tone(0x312f2e, 0x5a5550, 0.45, 0.4);
const RUST = tone(0x70482f, 0x8a7e72, 0.55, 0.45);
const STEEL = tone(0xb6b9ba, 0xd0d0cc, 0.2, 0.2);
const HAZARD_YELLOW = tone(0xd49c22, 0x6d675f, 0.45, 0.8);
const HAZARD_BLACK = tone(0x1c1c1d, 0x55514c, 0.3, 0.6);
const DECK = tone(0x57524a, 0x968c7d, 0.6, 0.7);
const LINING = tone(0x7b7463, 0x5c564c, 0.5, 0.5);

interface Weathering {
  /** Next value of the seeded sequence, in [0, 1). */
  random(): number;
  /** Continuous seeded value noise, in [0, 1). */
  noise(x: number, y: number, z: number): number;
}

const normaliseSeed = (seed: number): number =>
  Number.isFinite(seed) ? (Math.trunc(seed) ^ Math.trunc((seed % 1) * 0x7fffffff)) >>> 0 : 0;

function createWeathering(seed: number): Weathering {
  const key = normaliseSeed(seed);
  let state = key;

  const random = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const lattice = (x: number, y: number, z: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ key;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const noise = (x: number, y: number, z: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smooth(0, 1, x - ix);
    const fy = smooth(0, 1, y - iy);
    const fz = smooth(0, 1, z - iz);
    const blend = (a: number, b: number, t: number): number => a + (b - a) * t;
    const layer = (k: number): number =>
      blend(
        blend(lattice(ix, iy, k), lattice(ix + 1, iy, k), fx),
        blend(lattice(ix, iy + 1, k), lattice(ix + 1, iy + 1, k), fx),
        fy,
      );
    return blend(layer(iz), layer(iz + 1), fz);
  };

  return { random, noise };
}

// ---------------------------------------------------------------------------
// Surface: accumulates one merged, vertex-coloured triangle buffer
// ---------------------------------------------------------------------------

interface Vertex {
  readonly p: Vec3;
  readonly c: Vec3;
}

/** Grid lines with a narrow border band, so edge wear stays near plate edges. */
const cuts = (divisions: number): number[] => {
  if (divisions <= 1) return [0, 1];
  const lines = [0, 0.06];
  for (let i = 1; i < divisions; i += 1) lines.push(i / divisions);
  lines.push(0.94, 1);
  return lines;
};

const divisionsFor = (size: number): number => Math.min(4, Math.max(1, Math.round(size / 0.08)));

const DEGENERATE = 1e-18;

class Surface {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly weathering: Weathering;

  constructor(weathering: Weathering) {
    this.weathering = weathering;
  }

  /** Planar (or nearly planar) face. `out` only selects which side is visible. */
  patch(quad: Quad, out: Vec3, finish: Tone, nu = 1, nv = 1, brightness = 1): void {
    const [a, b, c, d] = quad;
    const raw = cross(sub(c, a), sub(d, b));
    if (dot(raw, raw) < DEGENERATE) return;
    const facing = unit(raw);
    const normal = dot(facing, out) < 0 ? scale(facing, -1) : facing;

    const us = cuts(nu);
    const vs = cuts(nv);
    let previous: Vertex[] = [];
    vs.forEach((v, row) => {
      const current = us.map((u, column) => {
        const border = row === 0 || column === 0 || row === vs.length - 1 || column === us.length - 1;
        return this.vertex(within(quad, u, v), finish, border ? 1 : 0.15, brightness);
      });
      for (let i = 1; i < current.length; i += 1) {
        const p0 = previous[i - 1];
        const p1 = previous[i];
        const p2 = current[i];
        const p3 = current[i - 1];
        if (!p0 || !p1 || !p2 || !p3) continue;
        this.triangle(p0, p1, p2, normal, normal, normal);
        this.triangle(p0, p2, p3, normal, normal, normal);
      }
      previous = current;
    });
  }

  /** Raised armour plate with a bevelled rim, seated on `quad`. */
  plate(quad: Quad, out: Vec3, lift: number, finish: Tone, brightness = 1): void {
    const [a, b, c, d] = quad;
    const raw = cross(sub(c, a), sub(d, b));
    if (dot(raw, raw) < DEGENERATE) return;
    const facing = unit(raw);
    const rise = scale(facing, dot(facing, out) < 0 ? -lift : lift);
    const width = Math.min(length(sub(b, a)), length(sub(c, d)));
    const depth = Math.min(length(sub(d, a)), length(sub(c, b)));
    const bevel = Math.min(lift * 0.8, width * 0.2, depth * 0.2);
    const inset = (corner: Vec3, next: Vec3, last: Vec3): Vec3 =>
      add(
        add(corner, rise),
        add(scale(unit(sub(next, corner)), bevel), scale(unit(sub(last, corner)), bevel)),
      );
    const ta = inset(a, b, d);
    const tb = inset(b, c, a);
    const tc = inset(c, d, b);
    const td = inset(d, a, c);
    const heart = centre(quad);
    const rim = (p: Vec3, q: Vec3, tq: Vec3, tp: Vec3): void =>
      this.patch([p, q, tq, tp], sub(mix(p, q, 0.5), heart), finish, 1, 1, brightness);

    this.patch([ta, tb, tc, td], out, finish, divisionsFor(width), divisionsFor(depth), brightness);
    rim(a, b, tb, ta);
    rim(b, c, tc, tb);
    rim(c, d, td, tc);
    rim(d, a, ta, td);
  }

  /** Dark undercoat plus a grid of separate plates. No plate exceeds `lift`. */
  armour(quad: Quad, out: Vec3, columns: number, rows: number, lift: number, finishes: readonly Tone[]): void {
    const [a, b, , d] = quad;
    const gapU = 0.003 / Math.max(length(sub(b, a)), 0.02);
    const gapV = 0.003 / Math.max(length(sub(d, a)), 0.02);
    this.patch(quad, out, SEAM);
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < rows; row += 1) {
        const cell = region(
          quad,
          column / columns + gapU,
          (column + 1) / columns - gapU,
          row / rows + gapV,
          (row + 1) / rows - gapV,
        );
        const pick = Math.floor(this.weathering.random() * finishes.length);
        const finish = finishes[pick] ?? WHITE;
        const height = lift * (0.65 + 0.35 * this.weathering.random());
        this.plate(cell, out, height, finish, 0.88 + 0.18 * this.weathering.random());
      }
    }
  }

  /** Convex six-faced solid; corners of `lower` and `upper` correspond. */
  solid(lower: Quad, upper: Quad, finish: Tone, brightness = 1): void {
    const [a, b, c, d] = lower;
    const [e, f, g, h] = upper;
    const heart = mix(centre(lower), centre(upper), 0.5);
    const face = (quad: Quad): void => {
      const nu = divisionsFor(length(sub(quad[1], quad[0])));
      const nv = divisionsFor(length(sub(quad[3], quad[0])));
      this.patch(quad, sub(centre(quad), heart), finish, nu, nv, brightness);
    };
    face(lower);
    face(upper);
    face([a, b, f, e]);
    face([b, c, g, f]);
    face([c, d, h, g]);
    face([d, a, e, h]);
  }

  /** Axis-aligned box; the two corners may be given in any order. */
  box(p: Vec3, q: Vec3, finish: Tone, brightness = 1): void {
    this.solid(
      [
        [p[0], p[1], p[2]],
        [q[0], p[1], p[2]],
        [q[0], p[1], q[2]],
        [p[0], p[1], q[2]],
      ],
      [
        [p[0], q[1], p[2]],
        [q[0], q[1], p[2]],
        [q[0], q[1], q[2]],
        [p[0], q[1], q[2]],
      ],
      finish,
      brightness,
    );
  }

  /**
   * Turned part around `axis`. The visible side lies to the right of the profile when it
   * climbs along the axis: climb outside, cross the lip inwards, descend inside.
   */
  lathe(origin: Vec3, axis: Vec3, profile: Profile, finish: Tone, sides = 20): void {
    const up = unit(axis);
    const reference: Vec3 = Math.abs(up[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const right = unit(sub(reference, scale(up, dot(reference, up))));
    const forward = cross(up, right);
    const spoke = (index: number): Vec3 => {
      const angle = ((index % sides) / sides) * TAU;
      return add(scale(right, Math.cos(angle)), scale(forward, Math.sin(angle)));
    };

    for (let i = 1; i < profile.length; i += 1) {
      const from = profile[i - 1];
      const to = profile[i];
      if (!from || !to) continue;
      const dr = to[0] - from[0];
      const dh = to[1] - from[1];
      const run = Math.sqrt(dr * dr + dh * dh);
      if (run < 1e-9) continue;
      const rows = Math.min(5, Math.max(1, Math.ceil(run / 0.08)));
      const at = (direction: Vec3, row: number): Vertex => {
        const t = row / rows;
        const p = add(add(origin, scale(up, from[1] + dh * t)), scale(direction, from[0] + dr * t));
        return this.vertex(p, finish, row === 0 || row === rows ? 0.8 : 0.2, 1);
      };
      for (let side = 0; side < sides; side += 1) {
        const s0 = spoke(side);
        const s1 = spoke(side + 1);
        const n0 = unit(add(scale(s0, dh), scale(up, -dr)));
        const n1 = unit(add(scale(s1, dh), scale(up, -dr)));
        for (let row = 0; row < rows; row += 1) {
          const a = at(s0, row);
          const b = at(s1, row);
          const c = at(s1, row + 1);
          const d = at(s0, row + 1);
          this.triangle(a, b, c, n0, n1, n1);
          this.triangle(a, c, d, n0, n1, n0);
        }
      }
    }
  }

  /** Capped cylinder between two points. */
  rod(from: Vec3, to: Vec3, radius: number, finish: Tone, sides = 10): void {
    const axis = sub(to, from);
    const run = length(axis);
    this.lathe(
      from,
      axis,
      [
        [0, 0],
        [radius, 0],
        [radius, run],
        [0, run],
      ],
      finish,
      sides,
    );
  }

  build(coloured: boolean): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    if (coloured) geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private vertex(p: Vec3, finish: Tone, edge: number, brightness: number): Vertex {
    const { noise } = this.weathering;
    const broad = noise(p[0] * 5, p[1] * 5, p[2] * 5);
    const fine = noise(p[0] * 27 + 11, p[1] * 27, p[2] * 27);
    const streak = noise(p[0] * 34, p[1] * 4 + 7, p[2] * 34);
    const soot = 1 - finish.dirt * (0.55 * broad + 0.35 * streak);
    const chip = clamp01((edge * 0.55 + fine * 0.75 - 0.78) * 4) * finish.chips;
    const [r, g, b] = mix(scale(finish.base, soot * brightness), finish.bare, chip);
    return { p, c: [clamp01(r), clamp01(g), clamp01(b)] };
  }

  /** Winding always follows the supplied normals, so callers cannot turn a face inside out. */
  private triangle(a: Vertex, b: Vertex, c: Vertex, na: Vec3, nb: Vec3, nc: Vec3): void {
    const geometric = cross(sub(b.p, a.p), sub(c.p, a.p));
    if (dot(geometric, geometric) < DEGENERATE) return;
    this.push(a, na);
    if (dot(geometric, add(add(na, nb), nc)) < 0) {
      this.push(c, nc);
      this.push(b, nb);
    } else {
      this.push(b, nb);
      this.push(c, nc);
    }
  }

  private push(vertex: Vertex, normal: Vec3): void {
    this.positions.push(vertex.p[0], vertex.p[1], vertex.p[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.colours.push(vertex.c[0], vertex.c[1], vertex.c[2]);
  }
}

// ---------------------------------------------------------------------------
// Fixed structure
// ---------------------------------------------------------------------------

interface Fixed {
  readonly paint: Surface;
  readonly iron: Surface;
  readonly glass: Surface;
  readonly hold: Surface;
  readonly cargoLamp: Surface;
  readonly hazardA: Surface;
  readonly hazardB: Surface;
  readonly drive: Surface;
}

/** X of the sloping stern plane, which contains the hinge line and the closed ramp. */
const sternX = (y: number): number =>
  HINGE_X + ((y - HINGE_Y) * Math.cos(RAMP_CLOSED)) / Math.sin(RAMP_CLOSED);

const STERN_OUT: Vec3 = [Math.sin(RAMP_CLOSED), -Math.cos(RAMP_CLOSED), 0];

/** Half section at +Z: keel edge, chine, shoulder, roof edge. */
const BOW: Quad = [
  [-1.15, 0.36, 0.24],
  [-1.15, 0.4, 0.3],
  [-1.15, 0.475, 0.3],
  [-1.15, 0.5, 0.22],
];
const CHEEK: Quad = [
  [-0.86, BELLY_Y, 0.36],
  [-0.86, 0.32, 0.45],
  [-0.86, 0.6, 0.44],
  [-0.86, 0.7, 0.28],
];
const SHOULDER: Quad = [
  [-0.5, BELLY_Y, 0.38],
  [-0.5, 0.3, 0.47],
  [-0.5, 0.68, 0.46],
  [-0.5, 0.82, 0.34],
];
const WAIST: Quad = [
  [0.3, BELLY_Y, 0.38],
  [0.3, 0.3, 0.47],
  [0.3, 0.7, 0.46],
  [0.3, 0.84, 0.36],
];
const STERN: Quad = [
  [1.075, BELLY_Y, 0.38],
  [sternX(0.3), 0.3, 0.47],
  [sternX(0.7), 0.7, 0.46],
  [sternX(0.84), 0.84, 0.36],
];

const flip = (p: Vec3, side: number): Vec3 => [p[0], p[1], p[2] * side];
const flipQuad = ([a, b, c, d]: Quad, side: number): Quad => [
  flip(a, side),
  flip(b, side),
  flip(c, side),
  flip(d, side),
];
/** Quad spanning both flanks from two points of a half section. */
const across = (a: Vec3, b: Vec3): Quad => [a, b, flip(b, -1), flip(a, -1)];

const HULL_FINISHES = [WHITE, WHITE, WHITE, GREY] as const;
const LOWER_FINISHES = [GREY, GREY, WHITE] as const;

function buildHullSpan(kit: Fixed, from: Quad, to: Quad, columns: number, bellyOpen: boolean): void {
  for (const side of SIDES) {
    const [a0, a1, a2, a3] = flipQuad(from, side);
    const [b0, b1, b2, b3] = flipQuad(to, side);
    kit.paint.armour([a0, b0, b1, a1], [0, -1, side], columns, 1, 0.01, LOWER_FINISHES);
    kit.paint.armour([a1, b1, b2, a2], [0, 0, side], columns, 2, 0.012, HULL_FINISHES);
    kit.paint.armour([a2, b2, b3, a3], [0, 1, side], columns, 1, 0.012, HULL_FINISHES);
  }
  kit.paint.armour(across(from[3], to[3]), [0, 1, 0], columns, 3, 0.012, HULL_FINISHES);
  if (!bellyOpen) {
    kit.paint.armour(across(from[0], to[0]), [0, -1, 0], columns, 3, 0.01, LOWER_FINISHES);
  }
}

/** Recessed gear well: four inward walls and a ceiling, open at the belly. */
function buildWell(iron: Surface, pivotX: number, z: number, top: number): void {
  const x0 = pivotX - BAY_AHEAD;
  const x1 = pivotX + BAY_BEHIND;
  const z0 = z - BAY_HALF_WIDTH;
  const z1 = z + BAY_HALF_WIDTH;
  const wall = (ax: number, az: number, bx: number, bz: number, out: Vec3): void =>
    iron.patch(
      [
        [ax, BELLY_Y, az],
        [bx, BELLY_Y, bz],
        [bx, top, bz],
        [ax, top, az],
      ],
      out,
      DARK_IRON,
      3,
      2,
    );
  wall(x0, z0, x0, z1, [1, 0, 0]);
  wall(x1, z0, x1, z1, [-1, 0, 0]);
  wall(x0, z0, x1, z0, [0, 0, 1]);
  wall(x0, z1, x1, z1, [0, 0, -1]);
  iron.patch(
    [
      [x0, top, z0],
      [x1, top, z0],
      [x1, top, z1],
      [x0, top, z1],
    ],
    [0, -1, 0],
    DARK_IRON,
    3,
    2,
  );
}

const flat = (x0: number, x1: number, y: number, z0: number, z1: number): Quad => [
  [x0, y, z0],
  [x1, y, z0],
  [x1, y, z1],
  [x0, y, z1],
];

function buildHull(kit: Fixed): void {
  const { paint, iron, hazardA, hazardB } = kit;
  buildHullSpan(kit, BOW, CHEEK, 2, false);
  buildHullSpan(kit, CHEEK, SHOULDER, 2, true);
  buildHullSpan(kit, SHOULDER, WAIST, 4, false);
  buildHullSpan(kit, WAIST, STERN, 4, false);

  // Belly around the two forward gear wells.
  const wellInner = FRONT_GEAR_Z - BAY_HALF_WIDTH;
  const wellOuter = FRONT_GEAR_Z + BAY_HALF_WIDTH;
  paint.armour(flat(-0.86, -0.5, BELLY_Y, -wellInner, wellInner), [0, -1, 0], 2, 2, 0.01, LOWER_FINISHES);
  for (const side of SIDES) {
    paint.patch(
      [
        [-0.86, BELLY_Y, wellOuter * side],
        [-0.5, BELLY_Y, wellOuter * side],
        flip(SHOULDER[0], side),
        flip(CHEEK[0], side),
      ],
      [0, -1, 0],
      GREY,
      3,
      1,
    );
    buildWell(iron, FRONT_GEAR_X, FRONT_GEAR_Z * side, 0.4);
  }

  // Blunt bow with an exposed iron ram.
  paint.patch(across(BOW[0], BOW[1]), [-1, 0, 0], GREY, 1, 4);
  paint.patch(across(BOW[1], BOW[2]), [-1, 0, 0], GREY, 1, 4);
  paint.patch(across(BOW[2], BOW[3]), [-1, 0, 0], WHITE, 1, 4);
  iron.box([-1.175, 0.385, -0.25], [-1.14, 0.45, 0.25], IRON);
  for (let i = 0; i < 8; i += 1) {
    const z = -0.24 + i * 0.06;
    paint.box([-1.168, 0.452, z + 0.002], [-1.14, 0.468, z + 0.058], i % 2 ? HAZARD_BLACK : HAZARD_YELLOW);
  }
  for (const side of SIDES) {
    iron.box([-1.17, 0.36, 0.16 * side], [-1.13, 0.388, 0.2 * side], RUST);
    hazardB.box([-1.168, 0.474, 0.17 * side], [-1.14, 0.488, 0.21 * side], STEEL);
  }

  // Dorsal spine; its sensor block carries the highest point of the craft.
  paint.solid(
    flat(-0.42, 0.46, 0.83, -0.13, 0.13),
    flat(-0.4, 0.38, 0.885, -0.09, 0.09),
    GREY,
  );
  paint.armour(flat(-0.38, 0.36, 0.885, -0.085, 0.085), [0, 1, 0], 4, 1, 0.008, HULL_FINISHES);
  iron.box([-0.1, 0.88, -0.05], [0.08, DROPSHIP_HOLD_METRICS.height, 0.05], IRON);
  for (let i = 0; i < 6; i += 1) {
    const x = 0.48 + i * 0.034;
    iron.box([x, 0.842, -0.21], [x + 0.018, 0.862, 0.21], i % 3 === 1 ? RUST : DARK_IRON);
  }

  for (const side of SIDES) {
    // Boarding hatch, grab rails, external lines and whip antenna.
    paint.box([-0.17, 0.33, 0.466 * side], [-0.03, 0.56, 0.49 * side], WHITE);
    paint.box([-0.155, 0.47, 0.488 * side], [-0.045, 0.53, 0.495 * side], OXIDE);
    iron.rod([-0.055, 0.42, 0.497 * side], [-0.055, 0.46, 0.497 * side], 0.004, STEEL, 6);
    iron.rod([0.0, 0.37, 0.492 * side], [0.16, 0.37, 0.492 * side], 0.009, RUST, 8);
    iron.rod([0.0, 0.395, 0.491 * side], [0.2, 0.395, 0.491 * side], 0.006, IRON, 8);
    iron.rod([-0.3, 0.862, 0.26 * side], [0.2, 0.872, 0.27 * side], 0.005, STEEL, 6);
    iron.rod([-0.3, 0.82, 0.26 * side], [-0.3, 0.864, 0.26 * side], 0.005, STEEL, 6);
    iron.rod([0.2, 0.83, 0.27 * side], [0.2, 0.874, 0.27 * side], 0.005, STEEL, 6);
    iron.rod([0.44, 0.84, 0.25 * side], [0.45, 0.912, 0.25 * side], 0.003, STEEL, 6);
    // Trunnion block that carries the gimballed nacelle.
    paint.box([NACELLE_X - 0.1, 0.44, 0.45 * side], [NACELLE_X + 0.1, 0.6, 0.48 * side], GREY);
    iron.rod(
      [NACELLE_X, NACELLE_Y, 0.44 * side],
      [NACELLE_X, NACELLE_Y, 0.49 * side],
      0.052,
      IRON,
      16,
    );
  }
  hazardA.box([-0.04, 0.192, -0.03], [0.04, 0.21, 0.03], STEEL);
}

function buildCanopy(kit: Fixed): void {
  const { glass, iron, paint } = kit;
  const sill: Vec3 = [-0.94, 0.635, 0.1];
  const cheek: Vec3 = [-0.87, 0.675, 0.145];
  const brow: Vec3 = [-0.85, 0.785, 0.075];
  const corner: Vec3 = [-0.82, 0.795, 0.088];
  const aftSill: Vec3 = [-0.62, 0.77, 0.145];
  const aftTop: Vec3 = [-0.62, 0.865, 0.09];

  glass.patch(across(sill, brow), [-1, 0.6, 0], STEEL);
  paint.patch(across(brow, corner), [0, 1, 0], WHITE, 1, 2);
  paint.armour(across(corner, aftTop), [0, 1, 0], 2, 1, 0.008, HULL_FINISHES);
  for (const side of SIDES) {
    const [s, c, k, b] = flipQuad([sill, cheek, corner, brow], side);
    const rearSill = flip(aftSill, side);
    const rearTop = flip(aftTop, side);
    glass.patch([s, c, k, b], [-1, 0.3, side], STEEL);
    glass.patch([c, rearSill, rearTop, k], [0, 0.3, side], STEEL);
    const post = 0.006;
    iron.rod(s, b, post, IRON, 6);
    iron.rod(c, k, post, IRON, 6);
    iron.rod(s, c, post, IRON, 6);
    iron.rod(b, k, post, IRON, 6);
    iron.rod(c, rearSill, post, IRON, 6);
    iron.rod(k, rearTop, post, IRON, 6);
    iron.rod(mix(c, rearSill, 0.5), mix(k, rearTop, 0.5), post, IRON, 6);
  }
  iron.rod(sill, flip(sill, -1), 0.007, IRON, 6);
  iron.rod(brow, flip(brow, -1), 0.007, IRON, 6);
  // Fairing that blends the cockpit into the dorsal spine.
  paint.solid(
    [
      [-0.62, 0.76, -0.145],
      [-0.62, 0.76, 0.145],
      [-0.4, 0.8, 0.12],
      [-0.4, 0.8, -0.12],
    ],
    [
      [-0.62, 0.865, -0.09],
      [-0.62, 0.865, 0.09],
      [-0.4, 0.885, 0.09],
      [-0.4, 0.885, -0.09],
    ],
    GREY,
  );
}

function buildEngines(kit: Fixed): void {
  const { paint, iron, drive, hazardA } = kit;
  for (const side of SIDES) {
    const z = ENGINE_Z * side;
    const origin: Vec3 = [ENGINE_X, ENGINE_Y, z];
    const aft: Vec3 = [1, 0, 0];
    const collar = (from: number, to: number, seat: number, crest: number): Profile => [
      [seat, from],
      [crest, from + 0.01],
      [crest, to - 0.01],
      [seat, to],
    ];
    paint.lathe(
      origin,
      aft,
      [
        [0.104, 0.06],
        [0.114, 0],
        [0.128, 0],
        [0.15, 0.06],
        [0.15, 0.66],
        [0.142, 0.7],
      ],
      GREY,
    );
    paint.lathe(origin, aft, collar(0.09, 0.32, 0.149, 0.16), WHITE);
    paint.lathe(origin, aft, collar(0.35, 0.4, 0.149, 0.157), OXIDE);
    paint.lathe(origin, aft, collar(0.43, 0.62, 0.149, 0.16), WHITE);
    iron.lathe(
      origin,
      aft,
      [
        [0.142, 0.7],
        [0.142, 0.76],
        [0.128, 0.9],
        [0.122, 1.005],
        [0.118, 1.015],
        [0.106, 1.015],
        [0.098, 0.9],
      ],
      IRON,
    );
    iron.lathe(origin, aft, collar(0.79, 0.83, 0.132, 0.147), RUST);
    iron.lathe(origin, aft, collar(0.94, 0.965, 0.12, 0.131), DARK_IRON);
    drive.lathe(
      origin,
      aft,
      [
        [0.099, 0.905],
        [0, 0.88],
      ],
      STEEL,
    );

    // Intake: dark fan plate, spinner and stator vanes.
    iron.lathe(
      origin,
      aft,
      [
        [0, 0.055],
        [0.107, 0.055],
      ],
      DARK_IRON,
    );
    iron.lathe(
      origin,
      aft,
      [
        [0, 0.005],
        [0.022, 0.025],
        [0.034, 0.055],
      ],
      STEEL,
      12,
    );
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * TAU;
      const reach: Vec3 = [0.035, Math.cos(angle) * 0.108, Math.sin(angle) * 0.108];
      iron.rod(add(origin, [0.035, 0, 0]), add(origin, reach), 0.0045, IRON, 5);
    }
    // Longitudinal clamps across the armour gaps.
    for (let i = 0; i < 6; i += 1) {
      const angle = ((i + 0.5) / 6) * TAU;
      const y = ENGINE_Y + Math.cos(angle) * 0.15;
      const cz = z + Math.sin(angle) * 0.15;
      iron.rod([ENGINE_X + 0.3, y, cz], [ENGINE_X + 0.45, y, cz], 0.009, IRON, 6);
    }

    // Pylon and swept fin.
    iron.box([0.32, 0.5, 0.45 * side], [0.86, 0.62, 0.5 * side], DARK_IRON);
    paint.solid(
      flat(0.62, 1.02, 0.7, z - 0.014, z + 0.014),
      flat(0.84, 1.08, 0.88, z - 0.008, z + 0.008),
      WHITE,
    );
    iron.rod([1.024, 0.71, z], [1.081, 0.875, z], 0.008, IRON, 6);
    hazardA.box([0.92, 0.878, z - 0.011], [1.0, 0.895, z + 0.011], STEEL);
  }
}

/** Armoured sponsons under the engines; they house the aft landing gear. */
function buildSponsons(kit: Fixed): void {
  const { paint, iron } = kit;
  const inner = 0.46;
  const outer = 0.7;
  const top = 0.42;
  const bayX0 = REAR_GEAR_X - BAY_AHEAD;
  const bayX1 = REAR_GEAR_X + BAY_BEHIND;
  const bayZ0 = REAR_GEAR_Z - BAY_HALF_WIDTH;
  const bayZ1 = REAR_GEAR_Z + BAY_HALF_WIDTH;
  for (const side of SIDES) {
    const down: Vec3 = [0, -1, 0];
    const strip = (x0: number, x1: number, z0: number, z1: number): void =>
      paint.patch(flat(x0, x1, BELLY_Y, z0 * side, z1 * side), down, GREY, 3, 2);
    paint.armour(
      flipQuad(
        [
          [0.24, BELLY_Y, outer],
          [1, BELLY_Y, outer],
          [1, top, outer],
          [0.12, top, outer],
        ],
        side,
      ),
      [0, 0, side],
      5,
      1,
      0.014,
      HULL_FINISHES,
    );
    paint.armour(
      flipQuad(
        [
          [0.24, BELLY_Y, inner],
          [0.24, BELLY_Y, outer],
          [0.12, top, outer],
          [0.12, top, inner],
        ],
        side,
      ),
      [-1, -0.5, 0],
      2,
      1,
      0.012,
      LOWER_FINISHES,
    );
    paint.armour(
      flipQuad(
        [
          [1, BELLY_Y, inner],
          [1, BELLY_Y, outer],
          [1, top, outer],
          [1, top, inner],
        ],
        side,
      ),
      [1, 0, 0],
      2,
      1,
      0.012,
      LOWER_FINISHES,
    );
    paint.patch(flat(0.12, 1, top, inner * side, outer * side), [0, 1, 0], GREY, 4, 2);
    strip(0.24, bayX0, inner, outer);
    strip(bayX1, 1, inner, outer);
    strip(bayX0, bayX1, inner, bayZ0);
    strip(bayX0, bayX1, bayZ1, outer);
    buildWell(iron, REAR_GEAR_X, REAR_GEAR_Z * side, 0.39);
  }
}

/** Stern frame, hinge knuckles and door jambs around the ramp opening. */
function buildSternFrame(kit: Fixed): void {
  const { paint, iron, hazardB } = kit;
  const at = (y: number, z: number): Vec3 => [sternX(y), y, z];
  const sillEdge: Vec3 = [FLOOR_END_X, FLOOR_Y, HOLD_HALF_WIDTH];

  iron.patch(across(STERN[0], sillEdge), [1, 0, 0], IRON, 1, 4);
  paint.patch(across(at(0.84, 0.36), at(HOLD_TOP_Y, HOLD_HALF_WIDTH)), STERN_OUT, GREY, 1, 4);
  for (const side of SIDES) {
    const jamb = flipQuad([at(0.3, 0.47), at(0.7, 0.46), at(0.7, HOLD_HALF_WIDTH), at(0.3, HOLD_HALF_WIDTH)], side);
    paint.patch(jamb, STERN_OUT, SEAM);
    for (let i = 0; i < 8; i += 1) {
      const strip = region(jamb, i / 8 + 0.004, (i + 1) / 8 - 0.004, 0.06, 0.94);
      paint.plate(strip, STERN_OUT, 0.028, i % 2 ? HAZARD_BLACK : HAZARD_YELLOW);
    }
    paint.patch(
      flipQuad([at(0.7, 0.46), at(0.84, 0.36), at(HOLD_TOP_Y, HOLD_HALF_WIDTH), at(0.7, HOLD_HALF_WIDTH)], side),
      STERN_OUT,
      GREY,
      2,
      1,
    );
    iron.patch(flipQuad([STERN[0], at(0.3, 0.47), at(0.3, HOLD_HALF_WIDTH), sillEdge], side), [1, 0, 0], IRON);
    hazardB.box([0.725, 0.787, 0.27 * side], [0.762, 0.81, 0.34 * side], STEEL);
    // End caps of the hinge pin.
    iron.rod(
      [HINGE_X, HINGE_Y, RAMP_HALF_WIDTH * side],
      [HINGE_X, HINGE_Y, (RAMP_HALF_WIDTH + 0.022) * side],
      0.023,
      STEEL,
      12,
    );
    // Hull brackets for the ramp actuators.
    iron.box([ANCHOR_X - 0.03, ANCHOR_Y - 0.03, 0.372 * side], [ANCHOR_X + 0.03, ANCHOR_Y + 0.03, 0.388 * side], IRON);
    iron.rod([ANCHOR_X, ANCHOR_Y, 0.335 * side], [ANCHOR_X, ANCHOR_Y, 0.38 * side], 0.008, STEEL, 8);
  }
  forEachKnuckle((index, z0, z1) => {
    if (index % 2) return;
    iron.rod([HINGE_X, HINGE_Y, z0], [HINGE_X, HINGE_Y, z1], HINGE_RADIUS, IRON, 12);
    iron.box([1.084, 0.238, z0], [HINGE_X, 0.262, z1], IRON);
  });
}

/** Nine interleaved knuckles: even ones belong to the hull, odd ones to the ramp. */
function forEachKnuckle(visit: (index: number, z0: number, z1: number) => void): void {
  const count = 9;
  const pitch = (RAMP_HALF_WIDTH * 2) / count;
  for (let i = 0; i < count; i += 1) {
    const z = -RAMP_HALF_WIDTH + i * pitch;
    visit(i, z + 0.0015, z + pitch - 0.0015);
  }
}

function buildHold(kit: Fixed): void {
  const { hold, cargoLamp } = kit;
  const sternTop = sternX(HOLD_TOP_Y);

  // Deck plates finish exactly at the published floor height.
  const deckBase = FLOOR_Y - 0.006;
  hold.patch(flat(HOLD_FRONT_X, FLOOR_END_X, deckBase, -HOLD_HALF_WIDTH, HOLD_HALF_WIDTH), [0, 1, 0], SEAM);
  const deck = flat(HOLD_FRONT_X, FLOOR_END_X, deckBase, -HOLD_HALF_WIDTH, HOLD_HALF_WIDTH);
  for (let column = 0; column < 7; column += 1) {
    for (let row = 0; row < 3; row += 1) {
      const cell = region(deck, column / 7 + 0.002, (column + 1) / 7 - 0.002, row / 3 + 0.004, (row + 1) / 3 - 0.004);
      hold.plate(cell, [0, 1, 0], 0.006, DECK, (column + row) % 2 ? 1 : 0.9);
    }
  }
  hold.patch(flat(HOLD_FRONT_X, sternTop, HOLD_TOP_Y, -HOLD_HALF_WIDTH, HOLD_HALF_WIDTH), [0, -1, 0], LINING, 4, 4);

  // Forward bulkhead with a crew door at human scale.
  const bulkhead: Quad = [
    [HOLD_FRONT_X, FLOOR_Y - 0.006, -HOLD_HALF_WIDTH],
    [HOLD_FRONT_X, FLOOR_Y - 0.006, HOLD_HALF_WIDTH],
    [HOLD_FRONT_X, HOLD_TOP_Y, HOLD_HALF_WIDTH],
    [HOLD_FRONT_X, HOLD_TOP_Y, -HOLD_HALF_WIDTH],
  ];
  hold.patch(bulkhead, [1, 0, 0], LINING, 4, 3);
  hold.box([HOLD_FRONT_X, FLOOR_Y, -0.065], [HOLD_FRONT_X + 0.012, 0.49, 0.065], DARK_IRON);
  hold.box([HOLD_FRONT_X, FLOOR_Y + 0.004, -0.052], [HOLD_FRONT_X + 0.018, 0.478, 0.052], DECK);

  for (const side of SIDES) {
    const wall = HOLD_HALF_WIDTH * side;
    hold.patch(
      [
        [HOLD_FRONT_X, FLOOR_Y - 0.006, wall],
        [sternX(FLOOR_Y), FLOOR_Y - 0.006, wall],
        [sternTop, HOLD_TOP_Y, wall],
        [HOLD_FRONT_X, HOLD_TOP_Y, wall],
      ],
      [0, 0, -side],
      LINING,
      4,
      4,
    );
    for (let i = 0; i < 6; i += 1) {
      const x = -0.27 + i * 0.18;
      hold.box([x, FLOOR_Y, 0.366 * side], [x + 0.022, HOLD_TOP_Y, wall], DARK_IRON);
    }
    // Fold-down bench and its brackets.
    hold.box([-0.3, 0.313, 0.325 * side], [0.62, 0.323, 0.38 * side], DECK);
    for (let i = 0; i < 4; i += 1) {
      const x = -0.24 + i * 0.26;
      hold.rod([x, 0.314, 0.332 * side], [x, 0.275, 0.38 * side], 0.004, STEEL, 6);
    }
    hold.rod([-0.32, 0.55, 0.36 * side], [0.6, 0.55, 0.36 * side], 0.005, STEEL, 6);
    // Amber cargo lamps: ceiling runs and a low marker by the sill.
    hold.box([-0.3, 0.75, 0.232 * side], [0.7, HOLD_TOP_Y, 0.268 * side], DARK_IRON);
    cargoLamp.box([-0.28, 0.744, 0.24 * side], [0.68, 0.752, 0.26 * side], STEEL);
    cargoLamp.box([0.78, 0.295, 0.377 * side], [0.9, 0.307, 0.384 * side], STEEL);
  }
}

// ---------------------------------------------------------------------------
// Moving assemblies, each built around its own joint
// ---------------------------------------------------------------------------

/** Origin: hinge axis. +X along the ramp, +Y on the walking side. */
function buildRamp(paint: Surface, iron: Surface, lamp: Surface): void {
  const toe = RAMP_LENGTH - 0.1;
  const under = -0.03;
  const deckAt = (u: number): number => HINGE_RADIUS * (1 - u / RAMP_LENGTH);
  const slice = (u: number, v: number): readonly [Vec3, Vec3] => [
    [u, v, -RAMP_HALF_WIDTH],
    [u, v, RAMP_HALF_WIDTH],
  ];
  const slab = (surface: Surface, u0: number, v0: number, u1: number, v1: number, finish: Tone): void => {
    const [a, b] = slice(u0, v0);
    const [d, c] = slice(u1, v1);
    const [e, f] = slice(u0, deckAt(u0));
    const [h, g] = slice(u1, deckAt(u1));
    surface.solid([a, b, c, d], [e, f, g, h], finish);
  };
  slab(paint, 0.022, under, toe, under, GREY);
  // The toe closes to a knife edge, so the ramp meets the ground at exactly one line.
  slab(iron, toe, under, RAMP_LENGTH, 0, IRON);

  paint.armour(flat(0.06, 0.46, under, -0.36, 0.36), [0, -1, 0], 2, 4, 0.012, HULL_FINISHES);
  for (let i = 0; i < 9; i += 1) {
    const u = 0.07 + i * 0.054;
    iron.box([u, deckAt(u) - 0.004, -0.3], [u + 0.012, deckAt(u) + 0.005, 0.3], i % 4 === 2 ? RUST : STEEL);
  }
  for (const side of SIDES) {
    for (let i = 0; i < 9; i += 1) {
      const u = 0.05 + i * 0.05;
      paint.box(
        [u + 0.001, deckAt(u) - 0.004, 0.352 * side],
        [u + 0.049, deckAt(u) + 0.007, RAMP_HALF_WIDTH * side],
        i % 2 ? HAZARD_BLACK : HAZARD_YELLOW,
      );
    }
    for (const z of [0.339, 0.366]) {
      iron.box([LUG_U - 0.016, 0, z * side], [LUG_U + 0.016, LUG_V + 0.012, (z + 0.006) * side], IRON);
    }
    iron.rod([LUG_U, LUG_V, 0.336 * side], [LUG_U, LUG_V, 0.376 * side], 0.007, STEEL, 8);
    iron.box([0.43, under - 0.01, 0.363 * side], [0.47, under, 0.379 * side], STEEL);
    lamp.box([0.505, deckAt(0.505) - 0.002, 0.315 * side], [0.535, deckAt(0.505) + 0.006, 0.345 * side], STEEL);
  }
  forEachKnuckle((index, z0, z1) => {
    if (index % 2 === 0) return;
    iron.rod([0, 0, z0], [0, 0, z1], HINGE_RADIUS, STEEL, 12);
    iron.box([0, -0.012, z0], [0.05, 0.013, z1], IRON);
  });
}

/** Origin: gimbal centre. Thrust leaves along -Y. `side` tells where the hull is. */
function buildNacelle(paint: Surface, iron: Surface, lift: Surface, side: number): void {
  const origin: Vec3 = [0, 0, 0];
  const up: Vec3 = [0, 1, 0];
  paint.lathe(
    origin,
    up,
    [
      [0.12, -0.075],
      [0.137, -0.055],
      [0.137, 0.105],
      [0.13, 0.155],
      [0.118, 0.165],
      [0.108, 0.125],
    ],
    GREY,
  );
  const band = (from: number, to: number, finish: Tone): void =>
    paint.lathe(
      origin,
      up,
      [
        [0.136, from],
        [0.145, from + 0.008],
        [0.145, to - 0.008],
        [0.136, to],
      ],
      finish,
    );
  band(-0.045, 0.035, WHITE);
  band(0.045, 0.1, WHITE);
  iron.lathe(
    origin,
    up,
    [
      [0.082, -0.1],
      [0.092, -0.17],
      [0.102, -0.17],
      [0.112, -0.12],
      [0.125, -0.07],
    ],
    IRON,
  );
  iron.lathe(
    origin,
    up,
    [
      [0.105, -0.142],
      [0.114, -0.136],
      [0.114, -0.124],
      [0.105, -0.118],
    ],
    RUST,
  );
  iron.lathe(
    origin,
    up,
    [
      [0.11, 0.122],
      [0, 0.122],
    ],
    DARK_IRON,
  );
  iron.lathe(
    origin,
    up,
    [
      [0.032, 0.122],
      [0.02, 0.146],
      [0, 0.156],
    ],
    STEEL,
    12,
  );
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * TAU;
    iron.rod(
      [0, 0.137, 0],
      [Math.cos(angle) * 0.111, 0.137, Math.sin(angle) * 0.111],
      0.0045,
      IRON,
      5,
    );
  }
  lift.lathe(
    origin,
    up,
    [
      [0, -0.09],
      [0.084, -0.104],
    ],
    STEEL,
  );
  // Trunnion shaft and yoke cheeks on the hull side.
  iron.rod([0, 0, -0.11 * side], [0, 0, -0.18 * side], 0.034, STEEL, 14);
  iron.box([-0.06, -0.025, -0.125 * side], [0.06, 0.025, -0.146 * side], IRON);
}

/** Origin: retraction pivot of one gear pair. The leg hangs along -Y. */
function buildStruts(iron: Surface, z: number): void {
  for (const side of SIDES) {
    const c = z * side;
    iron.rod([0, 0, c - 0.05], [0, 0, c + 0.05], 0.018, STEEL, 12);
    iron.rod([0, 0.005, c], [0, -0.15, c], 0.021, IRON, 14);
    iron.rod([0, -0.138, c], [0, -0.156, c], 0.026, RUST, 14);
    iron.rod([0, -0.03, c], [0, -0.045, c], 0.025, DARK_IRON, 14);
    iron.rod([0.004, -0.11, c - 0.024], [0.004, -0.01, c - 0.042], 0.006, IRON, 6);
    iron.rod([0.004, -0.11, c + 0.024], [0.004, -0.01, c + 0.042], 0.006, IRON, 6);
  }
}

function buildPistons(iron: Surface, z: number): void {
  for (const side of SIDES) {
    const c = z * side;
    iron.rod([0, -0.08, c], [0, -GEAR_LEG, c], 0.013, STEEL, 12);
    iron.rod([0, -GEAR_LEG + 0.022, c], [0, -GEAR_LEG + 0.01, c], 0.018, IRON, 12);
  }
}

/** Origin: ankle. The sole is GEAR_SOLE below it and stays level at every leg angle. */
function buildFeet(iron: Surface, z: number): void {
  for (const side of SIDES) {
    const c = z * side;
    iron.solid(
      flat(-0.05, 0.05, -GEAR_SOLE, c - 0.045, c + 0.045),
      flat(-0.036, 0.036, -0.01, c - 0.032, c + 0.032),
      IRON,
    );
    iron.rod([0, 0, c - 0.026], [0, 0, c + 0.026], 0.011, STEEL, 10);
    for (const cheek of [-0.024, 0.018]) {
      iron.box([-0.014, -0.014, c + cheek], [0.014, 0.012, c + cheek + 0.006], DARK_IRON);
    }
  }
}

/** Origin: middle of the outboard hinge edge. The panel reaches inboard. */
function buildGearDoor(paint: Surface, side: number): void {
  const half = (BAY_AHEAD + BAY_BEHIND) / 2 - 0.002;
  const reach = -(BAY_HALF_WIDTH * 2 - 0.002) * side;
  paint.box([-half, -0.006, 0], [half, 0, reach], GREY);
  paint.armour(flat(-half, half, -0.006, 0, reach), [0, -1, 0], 3, 1, 0.005, LOWER_FINISHES);
  for (const x of [-0.12, 0, 0.12]) {
    paint.rod([x - 0.02, 0, 0], [x + 0.02, 0, 0], 0.006, IRON, 8);
  }
}

/** Origin: hull eye of the actuator. Stages extend along +X. */
function buildActuatorStage(iron: Surface, radius: number, finish: Tone, eye: 'near' | 'far' | 'none'): void {
  for (const side of SIDES) {
    const z = ACTUATOR_Z * side;
    iron.rod([0, 0, z], [STAGE, 0, z], radius, finish, 12);
    if (eye !== 'none') {
      const x = eye === 'near' ? 0 : STAGE;
      iron.rod([x, 0, z - 0.009], [x, 0, z + 0.009], 0.013, IRON, 10);
    }
    if (eye !== 'far') {
      iron.rod([STAGE - 0.012, 0, z], [STAGE, 0, z], radius + 0.0025, DARK_IRON, 12);
    }
  }
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

interface GearPair {
  readonly leg: THREE.Group;
  readonly piston: THREE.Mesh;
  readonly foot: THREE.Mesh;
  readonly doorLeft: THREE.Mesh;
  readonly doorRight: THREE.Mesh;
}

const coloured = (roughness: number, metalness: number): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });

const lamp = (body: number, glow: number, roughness = 0.4, metalness = 0.1): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({ roughness, metalness });
  const [r, g, b] = linear(body);
  const [er, eg, eb] = linear(glow);
  material.color.setRGB(r, g, b);
  material.emissive.setRGB(er, eg, eb);
  return material;
};

/**
 * Builds one troop shuttle. The same seed always yields the same plating and wear.
 * Before the first tick it holds the start of the approach: altitude 5, gear stowed,
 * ramp shut.
 */
export function dropshipHold(seed: number): DropshipHold {
  const weathering = createWeathering(seed);
  const surface = (): Surface => new Surface(weathering);
  const geometries: THREE.BufferGeometry[] = [];

  const hullMaterial = coloured(0.68, 0.2);
  const ironMaterial = coloured(0.47, 0.68);
  const holdMaterial = coloured(0.8, 0.2);
  const [amberR, amberG, amberB] = linear(0xff9a32);
  holdMaterial.emissive.setRGB(amberR, amberG, amberB);
  const canopyMaterial = lamp(0x0f5566, 0x1fb6cf, 0.14, 0.3);
  canopyMaterial.emissiveIntensity = 0.32;
  const cargoMaterial = lamp(0x5a3410, 0xffa53a);
  const hazardMaterialA = lamp(0x5c1d0c, 0xff5a1c);
  const hazardMaterialB = lamp(0x5c1d0c, 0xff5a1c);
  const liftMaterial = lamp(0x2a1a14, 0xff8a4a, 0.7);
  const driveMaterial = lamp(0x2a1a14, 0xff8a4a, 0.7);
  const materials: readonly THREE.Material[] = [
    hullMaterial,
    ironMaterial,
    holdMaterial,
    canopyMaterial,
    cargoMaterial,
    hazardMaterialA,
    hazardMaterialB,
    liftMaterial,
    driveMaterial,
  ];

  const group = new THREE.Group();
  group.name = 'dropship-hold';
  const craft = new THREE.Group();
  craft.name = 'dropship-craft';
  group.add(craft);

  const bake = (source: Surface, material: THREE.MeshStandardMaterial): THREE.BufferGeometry => {
    const geometry = source.build(material.vertexColors);
    geometries.push(geometry);
    return geometry;
  };
  const mount = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshStandardMaterial,
    parent: THREE.Object3D,
    moves = false,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = material.vertexColors;
    mesh.receiveShadow = material.vertexColors;
    mesh.matrixAutoUpdate = moves;
    parent.add(mesh);
    return mesh;
  };
  const joint = (name: string, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  };

  // Fixed structure.
  const kit: Fixed = {
    paint: surface(),
    iron: surface(),
    glass: surface(),
    hold: surface(),
    cargoLamp: surface(),
    hazardA: surface(),
    hazardB: surface(),
    drive: surface(),
  };
  buildHull(kit);
  buildCanopy(kit);
  buildEngines(kit);
  buildSponsons(kit);
  buildSternFrame(kit);
  buildHold(kit);
  mount('hull-plating', bake(kit.paint, hullMaterial), hullMaterial, craft);
  mount('hull-iron', bake(kit.iron, ironMaterial), ironMaterial, craft);
  mount('canopy', bake(kit.glass, canopyMaterial), canopyMaterial, craft);
  mount('cargo-hold', bake(kit.hold, holdMaterial), holdMaterial, craft);
  mount('cargo-lamps', bake(kit.cargoLamp, cargoMaterial), cargoMaterial, craft);
  mount('hazard-lamps-a', bake(kit.hazardA, hazardMaterialA), hazardMaterialA, craft);
  mount('hazard-lamps-b', bake(kit.hazardB, hazardMaterialB), hazardMaterialB, craft);
  mount('drive-throats', bake(kit.drive, driveMaterial), driveMaterial, craft);

  // Gimballed nacelles.
  const createNacelle = (name: string, side: number): THREE.Group => {
    const pivot = joint(name, NACELLE_X, NACELLE_Y, NACELLE_Z * side, craft);
    const paint = surface();
    const iron = surface();
    const throat = surface();
    buildNacelle(paint, iron, throat, side);
    mount(`${name}-plating`, bake(paint, hullMaterial), hullMaterial, pivot);
    mount(`${name}-iron`, bake(iron, ironMaterial), ironMaterial, pivot);
    mount(`${name}-throat`, bake(throat, liftMaterial), liftMaterial, pivot);
    return pivot;
  };
  const nacelleLeft = createNacelle('nacelle-left', 1);
  const nacelleRight = createNacelle('nacelle-right', -1);

  // Landing gear. Both legs of a pair share one hinge axis, hence one mesh per stage.
  const doorSurfaceLeft = surface();
  const doorSurfaceRight = surface();
  buildGearDoor(doorSurfaceLeft, 1);
  buildGearDoor(doorSurfaceRight, -1);
  const doorGeometryLeft = bake(doorSurfaceLeft, hullMaterial);
  const doorGeometryRight = bake(doorSurfaceRight, hullMaterial);
  const createGear = (name: string, x: number, z: number): GearPair => {
    const leg = joint(`${name}-leg`, x, GEAR_PIVOT_Y, 0, craft);
    const struts = surface();
    const pistons = surface();
    const feet = surface();
    buildStruts(struts, z);
    buildPistons(pistons, z);
    buildFeet(feet, z);
    mount(`${name}-struts`, bake(struts, ironMaterial), ironMaterial, leg);
    const piston = mount(`${name}-pistons`, bake(pistons, ironMaterial), ironMaterial, leg, true);
    const foot = mount(`${name}-feet`, bake(feet, ironMaterial), ironMaterial, piston, true);
    foot.position.y = -GEAR_LEG;
    const doorX = x + (BAY_BEHIND - BAY_AHEAD) / 2;
    const hingeZ = z + BAY_HALF_WIDTH;
    const doorLeft = mount(`${name}-door-left`, doorGeometryLeft, hullMaterial, craft, true);
    const doorRight = mount(`${name}-door-right`, doorGeometryRight, hullMaterial, craft, true);
    doorLeft.position.set(doorX, BELLY_Y, hingeZ);
    doorRight.position.set(doorX, BELLY_Y, -hingeZ);
    return { leg, piston, foot, doorLeft, doorRight };
  };
  const gearFront = createGear('gear-front', FRONT_GEAR_X, FRONT_GEAR_Z);
  const gearRear = createGear('gear-rear', REAR_GEAR_X, REAR_GEAR_Z);

  // Ramp and its telescopic actuators.
  const ramp = joint('ramp', HINGE_X, HINGE_Y, 0, craft);
  const rampPaint = surface();
  const rampIron = surface();
  const rampLamp = surface();
  buildRamp(rampPaint, rampIron, rampLamp);
  mount('ramp-plating', bake(rampPaint, hullMaterial), hullMaterial, ramp);
  mount('ramp-iron', bake(rampIron, ironMaterial), ironMaterial, ramp);
  mount('ramp-lamps', bake(rampLamp, hazardMaterialB), hazardMaterialB, ramp);

  const actuator = joint('ramp-actuator', ANCHOR_X, ANCHOR_Y, 0, craft);
  const barrelSurface = surface();
  const middleSurface = surface();
  const rodSurface = surface();
  buildActuatorStage(barrelSurface, 0.014, IRON, 'near');
  buildActuatorStage(middleSurface, 0.0105, STEEL, 'none');
  buildActuatorStage(rodSurface, 0.007, STEEL, 'far');
  mount('ramp-actuator-barrel', bake(barrelSurface, ironMaterial), ironMaterial, actuator);
  const actuatorMiddle = mount('ramp-actuator-middle', bake(middleSurface, ironMaterial), ironMaterial, actuator, true);
  const actuatorRod = mount('ramp-actuator-rod', bake(rodSurface, ironMaterial), ironMaterial, actuator, true);

  const swayPhase = weathering.random() * TAU;
  const driftPhase = weathering.random() * TAU;

  let disposed = false;
  let clock = 0;
  let heldAltitude: number = DROPSHIP_HOLD_METRICS.maxAltitude;
  let heldDoors = 0;

  const poseGear = (pair: GearPair, legAngle: number, extension: number, doorAngle: number): void => {
    pair.leg.rotation.z = legAngle;
    pair.piston.position.y = -extension;
    pair.foot.rotation.z = -legAngle;
    pair.doorLeft.rotation.x = -doorAngle;
    pair.doorRight.rotation.x = doorAngle;
  };

  // Runs every frame: numbers only, no object, array or closure is created here.
  const tick = (seconds: number, altitude: number, doors: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) {
      clock = ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
    }
    heldAltitude = bounded(altitude, 0, DROPSHIP_HOLD_METRICS.maxAltitude, heldAltitude);
    heldDoors = bounded(doors, 0, 1, heldDoors);

    const turn = (clock / LOOP_SECONDS) * TAU;
    const height = heldAltitude <= DROPSHIP_HOLD_METRICS.contactAltitude ? 0 : heldAltitude;
    const opening = height === 0 ? heldDoors : 0;

    // Attitude: nose-up flare and slow sway, both gone before the feet touch.
    const air = reduced ? 0 : smooth(0.15, 1.2, height);
    const sway = Math.sin(turn * SWAY_CYCLES + swayPhase);
    const drift = Math.sin(turn * DRIFT_CYCLES + driftPhase);
    const flare = reduced ? 0 : -0.05 * smooth(0.25, 1.6, height);
    craft.position.set(0, height + air * 0.014 * sway, air * 0.02 * drift);
    craft.rotation.set(air * 0.014 * drift, 0, flare + air * 0.007 * sway);

    // Nacelles swing from forward thrust to vertical lift.
    const tilt = 0.62 * smooth(0.5, 4.2, height);
    const trim = air * 0.05 * drift;
    nacelleLeft.rotation.z = tilt + trim;
    nacelleRight.rotation.z = tilt - trim;

    // Gear doors finish opening before the legs leave their wells. Near the ground the
    // shock struts give way, so the soles rest on Y=0 while the hull sinks its last part.
    const doorAngle = GEAR_DOOR_SWING * (1 - smooth(2.7, 3.4, height));
    const deployed = 1 - smooth(1.2, 2.7, height);
    const legAngle = -GEAR_STOW * (1 - deployed);
    const extension = Math.min(height, GEAR_STROKE) * smooth(0.7, 1, deployed);
    poseGear(gearFront, legAngle, extension, doorAngle);
    poseGear(gearRear, legAngle, extension, doorAngle);

    // Ramp, then the actuator that joins its lug to the hull anchor.
    const rampAngle = RAMP_CLOSED + (RAMP_OPEN - RAMP_CLOSED) * opening;
    ramp.rotation.z = rampAngle;
    const cos = Math.cos(rampAngle);
    const sin = Math.sin(rampAngle);
    const reachX = HINGE_X + LUG_U * cos - LUG_V * sin - ANCHOR_X;
    const reachY = HINGE_Y + LUG_U * sin + LUG_V * cos - ANCHOR_Y;
    const slide = Math.sqrt(reachX * reachX + reachY * reachY) - STAGE;
    actuator.rotation.z = Math.atan2(reachY, reachX);
    actuatorMiddle.position.x = slide * 0.5;
    actuatorRod.position.x = slide;

    // Lamps. Hazards alternate smoothly while the craft or its ramp is moving.
    const activity = Math.max(smooth(0, 0.05, height), 4 * opening * (1 - opening));
    const beat = Math.sin(turn * HAZARD_CYCLES);
    const pulseA = reduced ? 0.45 : Math.pow(0.5 + 0.5 * beat, 3);
    const pulseB = reduced ? 0.45 : Math.pow(0.5 - 0.5 * beat, 3);
    const swing = 0.7 + 0.8 * activity;
    hazardMaterialA.emissiveIntensity = 0.25 + swing * pulseA;
    hazardMaterialB.emissiveIntensity = 0.25 + swing * pulseB;
    cargoMaterial.emissiveIntensity = 0.35 + 1.15 * opening;
    holdMaterial.emissiveIntensity = 0.02 + 0.16 * opening;

    const shimmer = reduced ? 1 : 1 + 0.05 * Math.sin(turn * SHIMMER_CYCLES);
    const cruise = smooth(0.6, 4.5, height);
    liftMaterial.emissiveIntensity = 0.06 + smooth(0, 0.12, height) * (1.15 - 0.45 * cruise) * shimmer;
    driveMaterial.emissiveIntensity = 0.06 + 1.1 * cruise * shimmer;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.remove(craft);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  tick(0, heldAltitude, 0, true);

  return { group, tick, dispose };
}
