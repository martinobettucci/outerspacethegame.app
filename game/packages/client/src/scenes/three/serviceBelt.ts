/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import * as T from 'three';

type Frame = { t: number; duty: number; drive: number; still: boolean; haul: number };
/** Polar placement: a = bearing, r = radial (+X local), z = tangential offset, y = up. */
type Pose = {
  a: number;
  r: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
};
type Move = (f: Frame, p: Pose) => void;
type Glow = (f: Frame) => number;
type Item = { p: Pose; c: T.Color; move: Move | null; glow: Glow | null };
type Batch = { mesh: T.InstancedMesh; items: Item[]; moves: boolean; glows: boolean };

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const BAYS = 12;
const STEP = TAU / BAYS;
const DECK = 0.062; // top of the bolted deck plates
const PAD = 0.07; // top of the engraved mooring plates
const HAUL_R = 2.2;
const DRUM_R = 0.026;

const GUN = 0x59636c;
const DARK = 0x23292e;
const STEEL = 0x8d979e;
const MACHINE = 0x46525a;
const ORANGE = 0xa85f2a;
const AMBER = 0xffa02e;
const PAINTS: readonly number[] = [0x4d5c66, 0x5b6468, 0x3d4b56, 0x6a5a4e, 0x59624f, 0x7a4f35];

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let n = Math.imul(s ^ (s >>> 15), 1 | s);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

/** Monotone-eased sine: stays in [-1, 1] and lingers at both ends of travel. */
function dwell(x: number): number {
  const s = Math.sin(x);
  return s * (1.5 - 0.5 * s * s);
}

/** Exactly zero when undriven, so parked poses never depend on time. */
function swing(f: Frame, speed: number, phase: number): number {
  return f.drive === 0 ? 0 : f.drive * dwell(f.t * speed + phase);
}

function lamp(f: Frame, phase: number): number {
  if (f.still) return f.duty * 0.6;
  const beat = Math.max(0, Math.cos(f.t * 2.6 + phase));
  return f.duty * (0.2 + 0.8 * beat * beat * beat);
}

function at(
  a: number,
  r: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  rx = 0,
  ry = 0,
  rz = 0,
): Pose {
  return { a, r, y, z, sx, sy, sz, rx, ry, rz };
}

// ---------------------------------------------------------------- geometry

function lathe(profile: ReadonlyArray<readonly [number, number]>, segments: number): T.LatheGeometry {
  return new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    segments,
  );
}

/** Extrudes an XY shape upward: shape X is radial, extrusion is +Y. */
function plate(shape: T.Shape, height: number, curveSegments: number): T.BufferGeometry {
  return new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments }).rotateX(
    -HALF,
  );
}

function arcSlot<P extends T.Path>(path: P, r0: number, r1: number, a0: number, a1: number): P {
  path.absarc(0, 0, r1, a0, a1, false);
  path.absarc(0, 0, r0, a1, a0, true);
  path.closePath();
  return path;
}

function deckGeometry(): T.BufferGeometry {
  return lathe(
    [
      [2.012, 0.012],
      [2.888, 0.012],
      [2.9, 0.024],
      [2.9, 0.058],
      [2.892, 0.066],
      [2.846, 0.066],
      [2.842, 0.052],
      [2.3, 0.052],
      [2.296, 0.064],
      [2.268, 0.064],
      [2.264, 0.046],
      [2.136, 0.046],
      [2.132, 0.064],
      [2.104, 0.064],
      [2.1, 0.054],
      [2.066, 0.054],
      [2.062, 0.066],
      [2.008, 0.066],
      [2, 0.058],
      [2, 0.024],
      [2.012, 0.012],
    ],
    192,
  );
}

function deckPlateGeometry(): T.BufferGeometry {
  const half = Math.PI / 36 - 0.0011;
  return plate(arcSlot(new T.Shape(), 2.306, 2.838, -half, half), 0.01, 4);
}

function mooringGeometry(): T.BufferGeometry {
  const x = 0.15,
    z = 0.17,
    c = 0.04;
  const shape = new T.Shape([
    new T.Vector2(-x + c, -z),
    new T.Vector2(x - c, -z),
    new T.Vector2(x, -z + c),
    new T.Vector2(x, z - c),
    new T.Vector2(x - c, z),
    new T.Vector2(-x + c, z),
    new T.Vector2(-x, z - c),
    new T.Vector2(-x, -z + c),
  ]);
  for (let i = 0; i < 4; i++) {
    shape.holes.push(arcSlot(new T.Path(), 0.062, 0.069, i * HALF + 0.12, (i + 1) * HALF - 0.12));
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    shape.holes.push(arcSlot(new T.Path(), i % 6 === 0 ? 0.074 : 0.081, 0.092, a - 0.022, a + 0.022));
  }
  return plate(shape, PAD - DECK, 4);
}

function containerGeometry(length: number, width: number, height: number): T.BufferGeometry {
  const pts: T.Vector2[] = [];
  const ribs = 13;
  const start = -length / 2 + 0.007;
  const pitch = (length - 0.014) / ribs;
  for (const side of [-1, 1]) {
    const push = (x: number, inset: number): void => {
      pts.push(new T.Vector2(-side * x, side * (width / 2 - inset)));
    };
    push(-length / 2, 0);
    for (let k = 0; k < ribs; k++) {
      const x = start + k * pitch;
      push(x, 0);
      push(x + pitch * 0.2, 0.003);
      push(x + pitch * 0.6, 0.003);
      push(x + pitch * 0.8, 0);
    }
    push(length / 2, 0);
  }
  return plate(new T.Shape(pts), height, 1);
}

function capstanGeometry(): T.BufferGeometry {
  const g = lathe(
    [
      [0, 0],
      [0.04, 0],
      [0.04, 0.008],
      [0.03, 0.016],
      [0.024, 0.036],
      [0.025, 0.052],
      [0.034, 0.064],
      [0.036, 0.072],
      [0.03, 0.08],
      [0.012, 0.082],
      [0.01, 0.088],
      [0, 0.088],
    ],
    32,
  );
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    if (y < 0.012 || y > 0.063) continue;
    const whelp = 1 + 0.12 * Math.max(0, Math.cos(8 * Math.atan2(x, z)));
    pos.setXYZ(i, x * whelp, y, z * whelp);
  }
  g.computeVertexNormals();
  return g;
}

/** Skywalk portal frame, thickness centred along the radial axis. */
function ribGeometry(): T.BufferGeometry {
  const w = 0.075,
    h = 0.145,
    c = 0.012;
  const shape = new T.Shape([
    new T.Vector2(-w, 0),
    new T.Vector2(w, 0),
    new T.Vector2(w, h - c),
    new T.Vector2(w - c, h),
    new T.Vector2(-w + c, h),
    new T.Vector2(-w, h - c),
  ]);
  shape.holes.push(
    new T.Path([
      new T.Vector2(-0.057, 0.01),
      new T.Vector2(-0.057, 0.12),
      new T.Vector2(0.057, 0.12),
      new T.Vector2(0.057, 0.01),
    ]),
  );
  return new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false })
    .translate(0, 0, -0.006)
    .rotateY(HALF);
}

/** Unit finned motor barrel; its axis is Z. */
function motorGeometry(): T.BufferGeometry {
  const pts: T.Vector2[] = [];
  const fins = 18;
  for (let i = 0; i < fins; i++) {
    for (const [offset, radius] of [
      [0, 0.8],
      [0.25, 1],
      [0.5, 1],
      [0.75, 0.8],
    ] as const) {
      const a = ((i + offset) / fins) * TAU;
      pts.push(new T.Vector2(Math.cos(a) * radius, Math.sin(a) * radius));
    }
  }
  return new T.ExtrudeGeometry(new T.Shape(pts), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
}

function stripeGeometry(): T.BufferGeometry {
  return plate(
    new T.Shape([
      new T.Vector2(-0.5, -0.5),
      new T.Vector2(0.5, 0),
      new T.Vector2(0.5, 0.5),
      new T.Vector2(-0.5, 0),
    ]),
    1,
    1,
  );
}

/** Disc that fades to black at the rim; additive blending makes it a soft pool. */
function poolGeometry(): T.BufferGeometry {
  const g = new T.CircleGeometry(1, 24).rotateX(-HALF);
  const colors = new Float32Array(g.getAttribute('position').count * 3);
  colors.fill(1, 0, 3);
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  return g;
}

// --------------------------------------------------------------- component

export function serviceBelt(seed: number): {
  root: T.Group;
  tick(t: number, duty: number, still: boolean): void;
} {
  const rnd = random(seed);
  const root = new T.Group();
  root.name = 'service-belt';

  const list = (): Item[] => [];
  const L = {
    plates: list(),
    boxes: list(),
    freight: list(),
    cylinders: list(),
    hoops: list(),
    stanchions: list(),
    capstans: list(),
    movingBoxes: list(),
    movingCylinders: list(),
    moorings: list(),
    hazards: list(),
    glass: list(),
    ribs: list(),
    beacons: list(),
    pools: list(),
    strips: list(),
    bolts: list(),
    motors: list(),
  };

  const tint = (hex: number, spread = 0.12): T.Color =>
    new T.Color(hex).multiplyScalar(1 + (rnd() - 0.5) * spread);
  const paint = (): number => PAINTS[Math.floor(rnd() * PAINTS.length)] ?? GUN;
  const add = (
    to: Item[],
    p: Pose,
    hex: number,
    move: Move | null = null,
    glow: Glow | null = null,
  ): void => {
    to.push({ p, c: tint(hex, glow ? 0 : 0.12), move, glow });
  };

  /** Box spanning y0..y1. */
  const slab = (
    a: number,
    r: number,
    z: number,
    y0: number,
    y1: number,
    sx: number,
    sz: number,
    hex: number,
  ): void => add(L.boxes, at(a, r, (y0 + y1) / 2, z, sx, y1 - y0, sz), hex);
  /** Vertical cylinder spanning y0..y1. */
  const post = (a: number, r: number, z: number, y0: number, y1: number, rad: number, hex: number): void =>
    add(L.cylinders, at(a, r, (y0 + y1) / 2, z, rad, y1 - y0, rad), hex);
  const radialRod = (
    a: number,
    r: number,
    y: number,
    z: number,
    rad: number,
    len: number,
    hex: number,
  ): void => add(L.cylinders, at(a, r, y, z, rad, len, rad, 0, 0, HALF), hex);
  const crossRod = (
    a: number,
    r: number,
    y: number,
    z: number,
    rad: number,
    len: number,
    hex: number,
  ): void => add(L.cylinders, at(a, r, y, z, rad, len, rad, HALF), hex);
  const bolt = (a: number, r: number, z: number, y: number): void =>
    add(L.bolts, at(a, r, y + 0.00125, z, 0.004, 0.0025, 0.004), STEEL);

  const beacon = (a: number, r: number, z: number, y: number, phase: number): void => {
    post(a, r, z, y, y + 0.004, 0.009, DARK);
    add(L.beacons, at(a, r, y + 0.004, z), AMBER, null, (f) => 0.07 + 0.93 * lamp(f, phase));
  };
  const pool = (a: number, r: number, z: number, y: number, phase: number): void =>
    add(L.pools, at(a, r, y, z, 0.07, 1, 0.07), AMBER, null, (f) => 0.45 * lamp(f, phase));

  // Deck plating, bolts and edge running lights.
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    add(L.plates, at(a, 0, 0.052, 0), GUN);
    for (const da of [-0.075, 0.075]) {
      bolt(a + da, 2.325, 0, DECK);
      bolt(a + da, 2.8, 0, DECK);
    }
  }
  for (let i = 0; i < 72; i++) {
    const a = ((i + 0.5) / 72) * TAU;
    add(L.stanchions, at(a, 2.872, 0.064, 0), STEEL);
    if (i % 2 === 0) {
      add(
        L.strips,
        at(a + TAU / 144, 2.854, 0.0675, 0, 0.005, 0.003, 0.022),
        0xbfd6dc,
        null,
        (f) => 0.05 + 0.6 * f.duty,
      );
    }
  }
  for (let i = 0; i < 60; i++) add(L.stanchions, at(((i + 0.5) / 60) * TAU, 2.032, 0.064, 0), STEEL);

  // Rails, haul cables and conduits all share one unit torus.
  const hoop = (r: number, y: number, hex: number): void => add(L.hoops, at(0, 0, y, 0, r, r, r), hex);
  for (const r of [2.872, 2.032]) {
    hoop(r, 0.15, STEEL);
    hoop(r, 0.11, GUN);
  }
  hoop(2.222, 0.0605, STEEL);
  hoop(2.178, 0.0605, STEEL);
  hoop(2.818, 0.0665, DARK);
  hoop(2.834, 0.0665, MACHINE);

  // Endless-looking haul line: ferrules run opposite ways on the two strands.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    radialRod(a + TAU / 96, HAUL_R, 0.05, 0, 0.005, 0.1, MACHINE);
    add(L.movingCylinders, at(a, 2.222, 0.0605, 0, 0.0058, 0.0058, 0.014), 0xb0b6b8, (f, p) => {
      p.a = a + f.haul;
    });
    add(L.movingCylinders, at(a, 2.178, 0.0605, 0, 0.0058, 0.0058, 0.014), 0xb0b6b8, (f, p) => {
      p.a = a - f.haul;
    });
  }

  // Sleds are clamped to the outer strand, so their spacing is constant.
  for (let i = 0; i < BAYS; i++) {
    const a = (i + 0.5) * STEP;
    const ride: Move = (f, p) => {
      p.a = a + f.haul;
    };
    const height = 0.03 + rnd() * 0.018;
    add(L.movingBoxes, at(a, HAUL_R, 0.081, 0, 0.15, 0.008, 0.11), MACHINE, ride);
    add(L.movingBoxes, at(a, 2.222, 0.07, 0, 0.016, 0.016, 0.024), DARK, ride);
    add(L.movingBoxes, at(a, 2.165, 0.085 + height / 2, 0, 0.06, height, 0.09), paint(), ride);
    add(L.movingBoxes, at(a, 2.236, 0.1, 0.018, 0.058, 0.03, 0.05), paint(), ride);
    for (const r of [2.118, 2.28]) {
      for (const z of [-0.04, 0.04]) {
        add(L.movingCylinders, at(a, r, 0.07, z, 0.006, 0.006, 0.01, 0, HALF), DARK, (f, p) => {
          p.a = a + f.haul;
          p.rz = (f.haul * HAUL_R) / 0.006;
        });
      }
    }
  }

  // Freight spur: rails, anchored stacks and a working portal crane.
  const buildSpur = (a: number): void => {
    for (const z of [-0.036, 0.036]) slab(a, 2.54, z, DECK, 0.074, 0.5, 0.01, STEEL);
    for (let k = 0; k < 10; k++) slab(a, 2.34 + k * 0.048, 0, DECK, 0.067, 0.014, 0.1, DARK);
    slab(a, 2.795, 0, DECK, 0.1, 0.012, 0.11, MACHINE);
    for (let k = 0; k < 12; k++) {
      for (const z of [-0.06, 0.06]) {
        add(L.hazards, at(a, 2.342 + k * 0.036, DECK, z, 0.009, 0.0009, 0.034, 0, HALF), ORANGE);
      }
    }

    const tallFirst = rnd() < 0.5;
    [2.44, 2.66].forEach((r, slot) => {
      const levels = (slot === 0) === tallFirst || rnd() < 0.45 ? 2 : 1;
      for (let level = 0; level < levels; level++) {
        const y = 0.078 + level * 0.074;
        add(L.freight, at(a, r, y, 0), paint());
        for (const x of [-0.09, 0.09]) {
          for (const z of [-0.037, 0.037]) {
            slab(a, r + x, z, y - 0.004, y + 0.007, 0.012, 0.012, DARK);
            slab(a, r + x, z, y + 0.063, y + 0.071, 0.012, 0.012, DARK);
          }
        }
        for (const z of [-0.024, -0.009, 0.009, 0.024]) {
          slab(a, r + 0.0955, z, y + 0.006, y + 0.064, 0.002, 0.003, STEEL);
        }
      }
      for (const z of [-0.046, 0.046]) {
        for (const x of [-0.08, 0.08]) slab(a, r + x, z, DECK, 0.084, 0.016, 0.01, ORANGE);
        for (const lean of [-0.6, 0.6]) {
          add(L.cylinders, at(a, r + lean * 0.07, 0.11, z, 0.0014, 0.07, 0.0014, 0, 0, lean), STEEL);
        }
      }
    });

    for (const r of [2.36, 2.74]) {
      for (const side of [-1, 1]) {
        slab(a, r, side * 0.085, DECK, 0.068, 0.03, 0.03, DARK);
        slab(a, r, side * 0.085, 0.066, 0.3, 0.014, 0.014, GUN);
        add(L.boxes, at(a, r, 0.284, side * 0.067, 0.008, 0.046, 0.008, (-side * Math.PI) / 4), GUN);
      }
      slab(a, r, 0, 0.297, 0.315, 0.018, 0.19, GUN);
    }
    for (const z of [-0.034, 0.034]) slab(a, 2.55, z, 0.314, 0.326, 0.44, 0.01, STEEL);

    const phase = rnd() * TAU;
    const travel = (f: Frame): number => 2.55 + 0.11 * swing(f, 0.21, phase);
    const lift = (f: Frame): number => 0.018 * swing(f, 0.34, phase * 1.7);
    add(L.movingBoxes, at(a, 2.55, 0.334, 0, 0.05, 0.016, 0.084), MACHINE, (f, p) => {
      p.r = travel(f);
    });
    add(L.movingCylinders, at(a, 2.55, 0.349, 0, 0.008, 0.008, 0.052), STEEL, (f, p) => {
      p.r = travel(f);
      p.rz = lift(f) / 0.008;
    });
    add(L.movingBoxes, at(a, 2.55, 0.262, 0, 0.11, 0.01, 0.06), ORANGE, (f, p) => {
      p.r = travel(f);
      p.y = 0.262 + lift(f);
    });
    for (const z of [-0.02, 0.02]) {
      add(L.movingCylinders, at(a, 2.55, 0.2985, z, 0.0018, 0.0018, 0.063, HALF), DARK, (f, p) => {
        const foot = 0.267 + lift(f);
        p.r = travel(f);
        p.y = (0.33 + foot) / 2;
        p.sz = 0.33 - foot;
      });
    }
    for (const z of [-0.08, 0.08]) {
      const flash = z < 0 ? 0 : Math.PI;
      beacon(a, 2.74, z, 0.315, flash);
      pool(a, 2.74, z * 1.35, DECK + 0.0014, flash);
    }
  };

  // Elevated double-glazed skywalk ending at the inner coupling plane.
  const buildSkywalk = (a: number): void => {
    slab(a, 2.3125, 0, 0.168, 0.178, 0.615, 0.13, MACHINE);
    for (const z of [-0.058, 0.058]) {
      slab(a, 2.3125, z, 0.159, 0.169, 0.6, 0.008, GUN);
      radialRod(a, 2.31, 0.212, z * 0.88, 0.0018, 0.57, STEEL);
      for (const [r, foot] of [
        [2.083, 0.054],
        [2.325, DECK],
      ] as const) {
        post(a, r, z * 0.94, foot, 0.168, 0.008, GUN);
        post(a, r, z * 0.94, foot, foot + 0.006, 0.013, DARK);
      }
    }
    for (let k = 0; k <= 5; k++) add(L.ribs, at(a, 2.02 + k * 0.116, 0.168, 0), GUN);
    slab(a, 2.02, 0, 0.178, 0.288, 0.006, 0.114, DARK);
    for (let k = 0; k < 5; k++) {
      const r = 2.078 + k * 0.116;
      for (const side of [-1, 1]) {
        add(L.glass, at(a, r, 0.2405, side * 0.07, 0.104, 0.125, 0.003), 0xa9c4cc);
        add(L.glass, at(a, r, 0.236, side * 0.061, 0.104, 0.116, 0.003), 0x8fb0ba);
        add(
          L.strips,
          at(a, r, 0.179, side * 0.048, 0.088, 0.002, 0.004),
          0xffd9a3,
          null,
          (f) => 0.04 + 0.86 * f.duty,
        );
      }
      add(L.glass, at(a, r, 0.305, 0, 0.104, 0.003, 0.143), 0xa9c4cc);
      add(L.glass, at(a, r, 0.2945, 0, 0.104, 0.003, 0.125), 0x8fb0ba);
    }
    // Lift vestibule down to the deck.
    slab(a, 2.66, 0, DECK, 0.3, 0.11, 0.15, GUN);
    slab(a, 2.66, 0, 0.3, 0.312, 0.118, 0.158, DARK);
    slab(a, 2.717, 0, DECK, 0.142, 0.006, 0.06, DARK);
    slab(a, 2.735, 0, DECK, 0.066, 0.04, 0.09, STEEL);
    for (const z of [-0.076, 0.076]) {
      for (let k = 0; k < 5; k++) slab(a, 2.66, z, 0.1 + k * 0.012, 0.104 + k * 0.012, 0.07, 0.004, STEEL);
      add(L.strips, at(a, 2.66, 0.235, z, 0.07, 0.022, 0.002), 0xffd9a3, null, (f) => 0.04 + 0.7 * f.duty);
    }
    post(a, 2.64, 0, 0.312, 0.322, 0.028, MACHINE);
    for (let k = -3; k <= 3; k++) {
      add(L.hazards, at(a, 2.772, DECK, k * 0.022, 0.012, 0.0009, 0.022), ORANGE);
    }
    beacon(a, 2.7, -0.06, 0.312, 0);
    beacon(a, 2.7, 0.06, 0.312, Math.PI);
  };

  // Engraved mooring: capstan, warping line, bitts and paired shuttle pallets.
  const buildMooring = (a: number, index: number): void => {
    const r0 = 2.58;
    const phase = rnd() * TAU;
    const warp = (f: Frame): number => 0.085 * swing(f, 0.42, phase);
    slab(a, r0, 0, DECK, DECK + 0.0015, 0.2, 0.2, 0x0e1114);
    add(L.moorings, at(a, r0, DECK, 0), STEEL);
    for (const x of [-0.12, 0.12]) for (const z of [-0.14, 0.14]) bolt(a, r0 + x, z, PAD);
    for (let k = -4; k <= 4; k++) {
      add(L.hazards, at(a, 2.443, PAD, k * 0.024, 0.013, 0.0009, 0.024), ORANGE);
    }

    post(a, r0, 0, PAD, 0.08, 0.05, DARK);
    add(L.capstans, at(a, r0, 0.08, 0), STEEL, (f, p) => {
      p.ry = warp(f) / DRUM_R;
    });
    for (const turn of [0, HALF]) {
      add(L.movingBoxes, at(a, r0, 0.165, 0, 0.074, 0.005, 0.006, 0, turn), GUN, (f, p) => {
        p.ry = turn + warp(f) / DRUM_R;
      });
    }
    slab(a, 2.325, 0, DECK, 0.132, 0.03, 0.08, MACHINE);
    for (const side of [-1, 1]) {
      radialRod(a, 2.455, 0.118, side * DRUM_R, 0.002, 0.25, DARK);
      add(
        L.movingCylinders,
        at(a, 2.44, 0.118, side * DRUM_R, 0.0045, 0.0045, 0.013, 0, HALF),
        0xb0b6b8,
        (f, p) => {
          p.r = 2.44 + side * warp(f);
        },
      );
      post(a, 2.695, side * 0.036, PAD, 0.11, 0.011, GUN);
      post(a, 2.695, side * 0.036, 0.11, 0.116, 0.015, STEEL);

      // Roller bed and pallet; parity makes neighbours work in opposition.
      const z = side * 0.125;
      const parity = side * (index % 2 === 0 ? 1 : -1);
      for (const dz of [-0.032, 0.032]) slab(a, r0, z + dz, PAD, 0.079, 0.19, 0.005, DARK);
      for (let k = -2; k <= 2; k++) crossRod(a, r0 + k * 0.04, 0.075, z, 0.003, 0.058, STEEL);
      const shuttle =
        (x: number): Move =>
        (f, p) => {
          p.r = r0 + x + parity * (0.02 + 0.035 * swing(f, 0.42, phase));
        };
      const rest = r0 + parity * 0.02;
      for (const dz of [-0.02, 0.02]) {
        add(L.movingBoxes, at(a, rest, 0.0805, z + dz, 0.07, 0.005, 0.007), 0x5a4a3a, shuttle(0));
      }
      add(L.movingBoxes, at(a, rest, 0.0845, z, 0.07, 0.003, 0.054), 0x75614b, shuttle(0));
      add(L.movingBoxes, at(a, rest - 0.014, 0.098, z, 0.032, 0.024, 0.04), paint(), shuttle(-0.014));
      add(L.movingBoxes, at(a, rest + 0.019, 0.094, z, 0.026, 0.016, 0.034), paint(), shuttle(0.019));
    }
    crossRod(a, 2.695, 0.096, 0, 0.005, 0.09, GUN);
    post(a, 2.712, 0, PAD, 0.175, 0.004, GUN);
    const flash = index % 2 === 0 ? 0 : Math.PI;
    beacon(a, 2.712, 0, 0.175, flash);
    pool(a, 2.655, 0, PAD + 0.0014, flash);
  };

  // Skid-mounted plant between bays.
  const buildMachine = (a: number, kind: number): void => {
    slab(a, 2.55, 0, DECK, 0.074, 0.3, 0.17, DARK);
    for (const x of [-0.13, 0.13]) for (const z of [-0.075, 0.075]) bolt(a, 2.55 + x, z, 0.074);
    for (const z of [-0.03, 0.03]) radialRod(a, 2.76, 0.0685, z, 0.004, 0.13, MACHINE);

    if (kind === 0) {
      // Hydraulic accumulators with a finned pump motor.
      for (const z of [-0.042, 0.042]) {
        radialRod(a, 2.59, 0.112, z, 0.03, 0.17, GUN);
        for (const x of [-0.06, 0, 0.06]) radialRod(a, 2.59 + x, 0.112, z, 0.032, 0.006, STEEL);
        for (const x of [-0.05, 0.05]) slab(a, 2.59 + x, z, 0.074, 0.094, 0.016, 0.044, MACHINE);
        post(a, 2.59, z, 0.14, 0.158, 0.006, STEEL);
      }
      crossRod(a, 2.59, 0.158, 0, 0.004, 0.092, STEEL);
      add(L.motors, at(a, 2.455, 0.103, 0, 0.026, 0.026, 0.09), MACHINE);
      crossRod(a, 2.455, 0.103, 0.056, 0.018, 0.022, DARK);
      slab(a, 2.455, -0.012, 0.126, 0.14, 0.024, 0.03, GUN);
    } else if (kind === 1) {
      // Motor, reduction gearbox and haul winch on one radial shaft.
      add(L.motors, at(a, 2.46, 0.112, 0, 0.032, 0.032, 0.08, 0, HALF), MACHINE);
      slab(a, 2.54, 0, 0.074, 0.152, 0.07, 0.096, GUN);
      slab(a, 2.54, 0, 0.152, 0.158, 0.05, 0.076, STEEL);
      post(a, 2.54, 0.02, 0.158, 0.17, 0.007, DARK);
      radialRod(a, 2.63, 0.112, 0, 0.008, 0.11, STEEL);
      slab(a, 2.683, 0, 0.074, 0.13, 0.014, 0.04, MACHINE);
      const wind: Move = (f, p) => {
        p.rz = (f.haul * HAUL_R) / DRUM_R;
      };
      add(L.movingCylinders, at(a, 2.627, 0.112, 0, DRUM_R, DRUM_R, 0.07, 0, HALF), STEEL, wind);
      for (const r of [2.591, 2.663]) {
        add(L.movingCylinders, at(a, r, 0.112, 0, 0.035, 0.035, 0.006, 0, HALF), GUN, wind);
      }
    } else {
      // Louvred switchgear with status strips.
      for (const r of [2.45, 2.545, 2.64]) {
        const top = 0.145 + rnd() * 0.055;
        slab(a, r, 0, 0.074, top, 0.084, 0.1, GUN);
        slab(a, r, 0, top, top + 0.005, 0.09, 0.106, DARK);
        post(a, r, 0, top + 0.005, top + 0.012, 0.024, MACHINE);
        for (const z of [-0.051, 0.051]) {
          for (let k = 0; k < 4; k++)
            slab(a, r, z, 0.084 + k * 0.01, 0.088 + k * 0.01, 0.06, 0.004, STEEL);
          add(
            L.strips,
            at(a, r, top - 0.012, z, 0.03, 0.004, 0.003),
            0x9fd0c8,
            null,
            (f) => 0.05 + 0.75 * f.duty,
          );
        }
      }
    }
  };

  const offset = Math.floor(rnd() * 3);
  for (let i = 0; i < BAYS; i++) {
    const a = i * STEP;
    if (i % 3 === 0) buildSkywalk(a);
    else buildSpur(a);
    buildMooring(a + STEP / 2, i);
    buildMachine(a + 0.119, (i * 2 + offset) % 3);
    buildMachine(a - 0.119, (i * 2 + 1 + offset) % 3);
  }

  // ------------------------------------------------------------- batching

  const steel = new T.MeshStandardMaterial({ metalness: 0.6, roughness: 0.42 });
  const facetedSteel = new T.MeshStandardMaterial({ metalness: 0.6, roughness: 0.46, flatShading: true });
  const painted = new T.MeshStandardMaterial({ metalness: 0.25, roughness: 0.62 });
  const glass = new T.MeshStandardMaterial({
    metalness: 0.1,
    roughness: 0.12,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    emissive: 0xffc98a,
    emissiveIntensity: 0,
  });
  const light = new T.MeshBasicMaterial();
  const spill = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });

  const deckMaterial = facetedSteel.clone();
  deckMaterial.color.setHex(MACHINE);
  const deck = new T.Mesh(deckGeometry(), deckMaterial);
  deck.name = 'deck';
  root.add(deck);

  const euler = new T.Euler(0, 0, 0, 'YXZ');
  const quaternion = new T.Quaternion();
  const position = new T.Vector3();
  const scale = new T.Vector3();
  const matrix = new T.Matrix4();
  const color = new T.Color();
  const compose = (p: Pose): T.Matrix4 => {
    const c = Math.cos(p.a),
      s = Math.sin(p.a);
    position.set(c * p.r - s * p.z, p.y, s * p.r + c * p.z);
    quaternion.setFromEuler(euler.set(p.rx, p.ry - p.a, p.rz, 'YXZ'));
    return matrix.compose(position, quaternion, scale.set(p.sx, p.sy, p.sz));
  };

  const batches: Batch[] = [];
  const batch = (
    name: string,
    items: Item[],
    geometry: T.BufferGeometry,
    material: T.Material,
  ): T.InstancedMesh => {
    const mesh = new T.InstancedMesh(geometry, material, items.length);
    const moves = items.some((item) => item.move !== null);
    const glows = items.some((item) => item.glow !== null);
    mesh.name = name;
    mesh.frustumCulled = false; // the ring is one landmark; moving bounds would go stale
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, compose(item.p));
      mesh.setColorAt(i, item.c);
    });
    if (moves) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (glows) mesh.instanceColor?.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    if (moves || glows) batches.push({ mesh, items, moves, glows });
    return mesh;
  };

  const unitBox = new T.BoxGeometry(1, 1, 1);
  batch('plates', L.plates, deckPlateGeometry(), steel);
  batch('boxes', L.boxes, unitBox, steel);
  batch('freight', L.freight, containerGeometry(0.19, 0.084, 0.07), painted);
  batch('cylinders', L.cylinders, new T.CylinderGeometry(1, 1, 1, 14), steel);
  batch('hoops', L.hoops, new T.TorusGeometry(1, 0.0018, 6, 192).rotateX(HALF), steel);
  batch(
    'stanchions',
    L.stanchions,
    lathe(
      [
        [0, 0],
        [0.009, 0],
        [0.009, 0.006],
        [0.0045, 0.009],
        [0.0035, 0.038],
        [0.0065, 0.042],
        [0.0065, 0.05],
        [0.0035, 0.054],
        [0.003, 0.078],
        [0.007, 0.082],
        [0.007, 0.09],
        [0.004, 0.094],
        [0, 0.095],
      ],
      8,
    ),
    steel,
  );
  batch('capstans', L.capstans, capstanGeometry(), steel);
  batch('moving-boxes', L.movingBoxes, unitBox, painted);
  // Eight flat facets keep shaft rotation readable; axis is Z.
  batch(
    'moving-cylinders',
    L.movingCylinders,
    new T.CylinderGeometry(1, 1, 1, 8).rotateX(HALF),
    facetedSteel,
  );
  batch('moorings', L.moorings, mooringGeometry(), steel);
  batch('hazards', L.hazards, stripeGeometry(), painted);
  batch('ribs', L.ribs, ribGeometry(), steel);
  batch('bolts', L.bolts, new T.CylinderGeometry(1, 1, 1, 6), facetedSteel);
  batch('motors', L.motors, motorGeometry(), steel);
  batch(
    'beacons',
    L.beacons,
    lathe(
      [
        [0.007, 0],
        [0.007, 0.01],
        [0.005, 0.015],
        [0, 0.018],
      ],
      12,
    ),
    light,
  );
  batch('strips', L.strips, unitBox, light);
  batch('pools', L.pools, poolGeometry(), spill).renderOrder = 1;
  batch('glass', L.glass, unitBox, glass).renderOrder = 2;

  const frame: Frame = { t: 0, duty: 0, drive: 0, still: true, haul: 0 };

  const tick = (t: number, duty: number, still: boolean): void => {
    frame.still = still;
    frame.t = still || !Number.isFinite(t) ? 0 : t;
    frame.duty = Number.isFinite(duty) ? Math.min(1, Math.max(0, duty)) : 0;
    frame.drive = still ? 0 : frame.duty;
    frame.haul = 0.3 * swing(frame, 0.12, 0);
    glass.emissiveIntensity = 0.3 * frame.duty;

    for (const { mesh, items, moves, glows } of batches) {
      let i = 0;
      for (const item of items) {
        if (item.move) {
          item.move(frame, item.p);
          mesh.setMatrixAt(i, compose(item.p));
        }
        if (item.glow) mesh.setColorAt(i, color.copy(item.c).multiplyScalar(item.glow(frame)));
        i++;
      }
      if (moves) mesh.instanceMatrix.needsUpdate = true;
      if (glows && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  tick(0, 0, true);
  return { root, tick };
}
