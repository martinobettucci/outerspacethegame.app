/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
// lifters.ts
import * as T from 'three';

/*
 * Conventions
 * - tick(seconds) takes ABSOLUTE elapsed seconds. An internal clock integrates the
 *   differences, so releasing `still` resumes exactly where the motion froze.
 * - Drone model axes: +z nose, +y up, +x port. The model is about .09 units long.
 * - Scale: a 1.5 m drone at .09 units gives 1 unit = 16.7 m, so g = 9.81 / 16.7 = .59 units/s^2.
 * - Six meshes, one material each, no shadow casting: six draw calls.
 */

const G = 0.59;
const DRAG = 0.35;
const PITCH_SHARE = 0.6; // part of the longitudinal lean taken by the body; nacelles do the rest

const DECK = 0.003; // just above y=0, so a host surface at y=0 cannot z-fight
const FLOOR = DECK + 0.0012;
const PAD = DECK + 0.003;
const REST = PAD + 0.0345; // body centre when standing on its feet
const HOLD = 0.34; // hover altitude; all lateral flight happens above it
const TOP = 1.36;
const FADE_LOW = 0.95;
const FADE_HIGH = 1.33;

const LANE_X = 0.15;
const PAD_Z = 0.16;
const ARC_X = 0.065;
const HEADING_X = 0.11; // rounder ellipse for heading: limits yaw rate at the tight ends

const SLOT = 37; // seconds per sortie and lane at full load; the longest sortie is 36.2 s
const DRONES = 2;
const JETS = 4;
const DRONE_LAMPS = 5;
const CRATE_DROP = 0.031;
const CRATE_HANG = -0.0205;
const NOZZLE = -0.0103;
const TAU = Math.PI * 2;

const CRATE_TINTS: readonly number[] = [0xe07a2f, 0x3f8fa8, 0xc9b458, 0xa34a3f, 0x6f8f5a];

const NACELLES: readonly (readonly [number, number, number])[] = [
  [0.033, 0.003, 0.024],
  [-0.033, 0.003, 0.024],
  [0.033, 0.003, -0.024],
  [-0.033, 0.003, -0.024],
];

const STACK: readonly (readonly [number, number, number])[] = [
  [-0.185, 0, 0.16],
  [-0.155, 0, 0.16],
  [-0.125, 0, 0.16],
  [-0.185, 0, 0.2],
  [-0.155, 0, 0.2],
  [-0.185, 1, 0.16],
];

type P3 = readonly [number, number, number];
type Station = readonly [z: number, halfW: number, halfH: number, y: number, chamfer: number];
type Shade = number | ((y: number, out: T.Color) => void);
type Part = readonly [geometry: T.BufferGeometry, shade: Shade];

interface Pose {
  x: number;
  y: number;
  z: number;
  heading: number;
}

interface Sortie {
  readonly start: number;
  readonly inbound: number; // end of approach arc
  readonly descend: number; // end of arrival hover
  readonly touch: number;
  readonly lift: number;
  readonly hold: number; // end of vertical climb
  readonly depart: number; // end of departure hover
  readonly end: number;
  readonly dir: number;
  readonly sweepIn: number;
  readonly sweepOut: number;
  readonly crateIn: boolean;
  readonly crateOut: boolean;
  readonly tintIn: number;
  readonly tintOut: number;
  readonly phase: number;
}

interface Lane {
  readonly index: number;
  readonly side: number;
  readonly origin: number;
  slotIndex: number;
  sortie: Sortie;
}

/* ---------------------------------------------------------------- maths */

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

const smoother = (x: number): number => {
  const c = clamp01(x);
  return c * c * c * (c * (c * 6 - 15) + 10);
};

/** Rest to cruise: integral of a smootherstep velocity ramp, then constant speed. */
const launch = (x: number): number => {
  if (x <= 0) return 0;
  const ramp = 0.6;
  const q = x / ramp;
  const travelled = q < 1 ? ramp * q * q * q * q * (q * (q - 3) + 2.5) : ramp * 0.5 + (x - ramp);
  return travelled / (1 - ramp * 0.5);
};

const pulse = (cycles: number, sharpness: number): number =>
  Math.pow(0.5 + 0.5 * Math.cos(TAU * cycles), sharpness);

const wrapAngle = (a: number): number => a - TAU * Math.round(a / TAU);

function hash(base: number, ...keys: readonly number[]): number {
  let h = base | 0;
  for (const key of keys) {
    h = Math.imul(h ^ (key + 0x9e3779b9), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}

/** Cyclic read that satisfies noUncheckedIndexedAccess without assertions. */
function at<V>(list: readonly V[], i: number): V {
  const value = list[((i % list.length) + list.length) % list.length];
  if (value === undefined) throw new RangeError('lifters: empty list');
  return value;
}

/* ------------------------------------------------------------- modelling */

/** Lofts chamfered rectangles along z, flat shaded. */
function loft(stations: readonly Station[]): T.BufferGeometry {
  const out: number[] = [];
  const tri = (a: P3, b: P3, c: P3): void => {
    out.push(...a, ...b, ...c);
  };
  const cap = (ring: readonly P3[], front: boolean): void => {
    for (let i = 1; i < ring.length - 1; i++) {
      const b = at(ring, front ? i : i + 1);
      const c = at(ring, front ? i + 1 : i);
      tri(at(ring, 0), b, c);
    }
  };
  let previous: readonly P3[] | undefined;
  for (const [z, w, h, y, c] of stations) {
    const ring: readonly P3[] = [
      [w, y - h + c, z],
      [w, y + h - c, z],
      [w - c, y + h, z],
      [c - w, y + h, z],
      [-w, y + h - c, z],
      [-w, y - h + c, z],
      [c - w, y - h, z],
      [w - c, y - h, z],
    ];
    if (previous === undefined) {
      cap(ring, false);
    } else {
      for (let i = 0; i < ring.length; i++) {
        const a0 = at(previous, i);
        const a1 = at(previous, i + 1);
        const b0 = at(ring, i);
        const b1 = at(ring, i + 1);
        tri(a0, a1, b1);
        tri(a0, b1, b0);
      }
    }
    previous = ring;
  }
  if (previous !== undefined) cap(previous, true);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(out, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Box with every edge chamfered. */
function block(w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0): T.BufferGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const g = loft([
    [-hd, hw - c, hh - c, 0, c * 0.6],
    [-hd + c, hw, hh, 0, c],
    [hd - c, hw, hh, 0, c],
    [hd, hw - c, hh - c, 0, c * 0.6],
  ]);
  g.translate(x, y, z);
  return g;
}

function tube(
  top: number,
  bottom: number,
  h: number,
  segments: number,
  x: number,
  y: number,
  z: number,
): T.BufferGeometry {
  const g = new T.CylinderGeometry(top, bottom, h, segments);
  g.translate(x, y, z);
  return g;
}

function strut(from: P3, to: P3, radius: number): T.BufferGeometry {
  const a = new T.Vector3(...from);
  const b = new T.Vector3(...to);
  const axis = b.clone().sub(a);
  const g = new T.CylinderGeometry(radius, radius, axis.length(), 6);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()));
  const mid = a.add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** Merges parts into one vertex-coloured, non-indexed geometry and frees the sources. */
function weld(parts: readonly Part[]): T.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const colour: number[] = [];
  const c = new T.Color();
  for (const [geometry, shade] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = flat.getAttribute('position');
    const n = flat.getAttribute('normal');
    if (typeof shade === 'number') c.setHex(shade);
    for (let i = 0; i < p.count; i++) {
      if (typeof shade !== 'number') shade(p.getY(i), c);
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      colour.push(c.r, c.g, c.b);
    }
    if (flat !== geometry) flat.dispose();
    geometry.dispose();
  }
  const merged = new T.BufferGeometry();
  merged.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  merged.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  merged.setAttribute('color', new T.Float32BufferAttribute(colour, 3));
  return merged;
}

function hullGeometry(): T.BufferGeometry {
  const shell = 0xd5dbe0;
  const graphite = 0x2a3138;
  const accent = 0xf08a24;
  const parts: Part[] = [
    [
      loft([
        [-0.045, 0.007, 0.0045, 0.001, 0.002],
        [-0.036, 0.013, 0.0085, 0, 0.0035],
        [-0.008, 0.0155, 0.0095, 0, 0.004],
        [0.016, 0.0145, 0.009, 0, 0.004],
        [0.033, 0.009, 0.0062, -0.0008, 0.0028],
        [0.045, 0.0035, 0.0026, -0.002, 0.0012],
      ]),
      shell,
    ],
    [
      loft([
        [-0.006, 0.0162, 0.0102, 0, 0.0042],
        [-0.001, 0.0162, 0.0102, 0, 0.0042],
      ]),
      accent,
    ],
    [
      loft([
        [0.008, 0.0075, 0.0022, 0.0088, 0.001],
        [0.018, 0.0082, 0.003, 0.0086, 0.0012],
        [0.034, 0.004, 0.0018, 0.0048, 0.0008],
      ]),
      0x0c1a26,
    ],
    [block(0.009, 0.005, 0.034, 0.001, 0, 0.0105, -0.016), graphite],
  ];
  for (const s of [-1, 1]) {
    parts.push([block(0.005, 0.008, 0.018, 0.001, s * 0.0165, 0.001, -0.016), graphite]);
    parts.push([block(0.06, 0.0035, 0.0065, 0.0008, 0, 0.003, s * 0.024), graphite]);
    parts.push([block(0.02, 0.002, 0.003, 0.0004, 0, -0.0103, s * 0.009), accent]);
    const fin = block(0.0016, 0.012, 0.01, 0.0004);
    fin.rotateZ(-s * 0.35);
    fin.translate(s * 0.008, 0.012, -0.037);
    parts.push([fin, accent]);
    for (const e of [-1, 1]) {
      parts.push([
        strut([s * 0.0125, -0.006, e * 0.016], [s * 0.019, -0.033, e * 0.02], 0.0011),
        graphite,
      ]);
      parts.push([tube(0.0026, 0.003, 0.0015, 8, s * 0.019, -0.03375, e * 0.02), graphite]);
    }
  }
  return weld(parts);
}

function nacelleGeometry(): T.BufferGeometry {
  const hub = new T.CylinderGeometry(0.0028, 0.0028, 0.018, 8);
  hub.rotateZ(Math.PI / 2);
  return weld([
    [tube(0.0064, 0.0074, 0.013, 14, 0, 0, 0), 0xc7ced4],
    [tube(0.0058, 0.0066, 0.002, 14, 0, 0.0075, 0), 0xf08a24],
    [tube(0.005, 0.005, 0.0006, 14, 0, 0.0088, 0), 0x0b0e12],
    [tube(0.006, 0.0046, 0.004, 14, 0, -0.0085, 0), 0x1b2026],
    [hub, 0x2a3138],
  ]);
}

function crateGeometry(): T.BufferGeometry {
  const parts: Part[] = [[block(0.023, 0.019, 0.032, 0.0014), 0xdedede]];
  for (const z of [-0.0095, 0, 0.0095]) {
    parts.push([block(0.0242, 0.0202, 0.0026, 0.0005, 0, 0, z), 0x8f8f8f]);
  }
  for (const s of [-1, 1]) {
    parts.push([block(0.012, 0.009, 0.0012, 0.0003, 0, 0, s * 0.0163), 0x3a3a3a]);
  }
  return weld(parts);
}

/** Unit-length plume along -y; brightness falls to black at the tip. */
function plumeGeometry(): T.BufferGeometry {
  const outer = new T.CylinderGeometry(0.0046, 0.0022, 1, 12, 6, true);
  const inner = new T.CylinderGeometry(0.0027, 0.0006, 1, 10, 6, true);
  outer.translate(0, -0.5, 0);
  inner.translate(0, -0.5, 0);
  return weld([
    [
      outer,
      (y, c) => {
        const k = clamp01(1 + y);
        c.setRGB(0.12, 0.42, 1).multiplyScalar(k * k);
      },
    ],
    [
      inner,
      (y, c) => {
        c.setRGB(0.75, 0.95, 1).multiplyScalar(clamp01(1 + y));
      },
    ],
  ]);
}

/** Bright core inside two dim shells: a layered halo with no texture. */
function lampGeometry(): T.BufferGeometry {
  return weld([
    [new T.IcosahedronGeometry(1, 1), 0xffffff],
    [new T.IcosahedronGeometry(2, 1), (_y, c) => void c.setRGB(0.16, 0.16, 0.16)],
    [new T.IcosahedronGeometry(3.2, 1), (_y, c) => void c.setRGB(0.05, 0.05, 0.05)],
  ]);
}

function apronGeometry(): T.BufferGeometry {
  const parts: Part[] = [[block(0.6, 0.048, 0.6, 0.006, 0, DECK - 0.024, 0), 0x2f373f]];
  const grid = [-0.215, -0.0715, 0.0715, 0.215];
  grid.forEach((x, i) => {
    grid.forEach((z, j) => {
      const tone = (i + j) % 2 === 0 ? 0x46515b : 0x3f4953;
      parts.push([block(0.141, 0.002, 0.141, 0.0006, x, DECK + 0.0002, z), tone]);
    });
  });
  for (const s of [-1, 1]) {
    const px = s * LANE_X;
    const pz = s * PAD_Z;
    parts.push([tube(0.068, 0.07, 0.004, 40, px, DECK + 0.001, pz), 0x262d34]);
    const ring = new T.RingGeometry(0.056, 0.0605, 40);
    ring.rotateX(-Math.PI / 2);
    ring.translate(px, PAD + 0.0008, pz);
    parts.push([ring, 0xe8edf0]);
    // Freight-lift hatch: crates travel through it into the slab.
    parts.push([block(0.044, 0.0012, 0.031, 0.0003, px, PAD + 0.0002, pz), 0x0d1115]);
    for (let k = 0; k < 8; k++) {
      const angle = ((k + 0.5) / 8) * TAU;
      const dash = block(0.009, 0.0012, 0.0028, 0.0003);
      dash.rotateY(-angle);
      dash.translate(px + Math.cos(angle) * 0.047, PAD + 0.0004, pz + Math.sin(angle) * 0.047);
      parts.push([dash, 0xf0a524]);
    }
    // Low kerbs and charging pylons, well clear of both vertical corridors.
    parts.push([block(0.56, 0.006, 0.006, 0.0015, 0, FLOOR + 0.002, s * 0.29), 0x59656f]);
    parts.push([block(0.006, 0.006, 0.56, 0.0015, s * 0.29, FLOOR + 0.002, 0), 0x59656f]);
    parts.push([block(0.012, 0.03, 0.012, 0.002, s * 0.265, FLOOR + 0.015, s * 0.05), 0x7a868f]);
    parts.push([block(0.013, 0.004, 0.013, 0.001, s * 0.265, FLOOR + 0.024, s * 0.05), 0xf08a24]);
  }
  for (let i = -3; i <= 3; i++) {
    parts.push([block(0.022, 0.0012, 0.004, 0.0003, i * 0.036, FLOOR + 0.0004, 0), 0xd9b23a]);
  }
  // Dispatch office, below .1 while lateral traffic stays above HOLD.
  parts.push([block(0.1, 0.03, 0.06, 0.003, 0.17, FLOOR + 0.015, -0.19), 0x8d99a3]);
  parts.push([block(0.102, 0.008, 0.062, 0.001, 0.17, FLOOR + 0.02, -0.19), 0x0f2433]);
  parts.push([block(0.084, 0.006, 0.046, 0.0015, 0.17, FLOOR + 0.032, -0.19), 0x55616b]);
  parts.push([block(0.022, 0.01, 0.018, 0.002, 0.148, FLOOR + 0.038, -0.19), 0x6d7a84]);
  parts.push([strut([0.2, 0.034, -0.2], [0.2, 0.09, -0.2], 0.0013), 0xb8c2ca]);
  parts.push([tube(0.008, 0.002, 0.004, 12, 0.2, 0.066, -0.2), 0xd5dbe0]);
  return weld(parts);
}

/* ------------------------------------------------------------- materials */

/** Standard material with a per-instance opacity attribute. */
function fadingMaterial(): T.MeshStandardMaterial {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.25,
    roughness: 0.45,
    transparent: true,
    depthWrite: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
  };
  material.customProgramCacheKey = () => 'lifters-instance-fade';
  return material;
}

function glowMaterial(): T.MeshBasicMaterial {
  return new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    fog: false,
  });
}

function instanced(
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
  count: number,
): T.InstancedMesh {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.frustumCulled = false; // instance bounds change every frame
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

function fadeAttribute(mesh: T.InstancedMesh): T.InstancedBufferAttribute {
  const attribute = new T.InstancedBufferAttribute(new Float32Array(mesh.count).fill(1), 1);
  attribute.setUsage(T.DynamicDrawUsage);
  mesh.geometry.setAttribute('aFade', attribute);
  return attribute;
}

/* ----------------------------------------------------------- flight plan */

function plan(base: number, lane: number, slotIndex: number, slot: number): Sortie {
  const r = (n: number): number => hash(base, lane, slotIndex, n);
  const inbound = 6.8 + 0.8 * r(0);
  const descend = inbound + 1.4 + 1.2 * r(1);
  const touch = descend + 3.4;
  const lift = touch + 5.2 + r(2) + (r(3) < 0.3 ? 4 : 0); // occasional long wait
  const hold = lift + 3.2;
  const depart = hold + 0.9 + 0.7 * r(4);
  const end = depart + 6.8 + 0.8 * r(5);
  const job = r(6); // deliver, collect or exchange
  return {
    start: r(7) * (slot - end),
    inbound,
    descend,
    touch,
    lift,
    hold,
    depart,
    end,
    dir: r(8) < 0.5 ? -1 : 1,
    sweepIn: 3.5 + 1.2 * r(9),
    sweepOut: 3.5 + 1.2 * r(10),
    crateIn: job < 0.4 || job >= 0.7,
    crateOut: job >= 0.4,
    tintIn: at(CRATE_TINTS, Math.floor(r(11) * CRATE_TINTS.length)),
    tintOut: at(CRATE_TINTS, Math.floor(r(12) * CRATE_TINTS.length)),
    phase: r(13) * TAU,
  };
}

/** Closed-form path, C2 in time, so the derived attitude is continuous. */
function locate(s: Sortie, side: number, u: number, out: Pose): void {
  let y = REST;
  let theta = 0;
  let bulge = s.dir;
  let alongZ = -1;
  if (u < s.inbound) {
    const q = launch(1 - u / s.inbound);
    theta = s.sweepIn * q;
    bulge = -s.dir;
    alongZ = 1;
    y = HOLD + (TOP - HOLD) * q;
  } else if (u < s.descend) {
    y = HOLD;
  } else if (u < s.touch) {
    y = HOLD + (REST - HOLD) * smoother((u - s.descend) / (s.touch - s.descend));
  } else if (u < s.lift) {
    y = REST;
  } else if (u < s.hold) {
    y = REST + (HOLD - REST) * smoother((u - s.lift) / (s.hold - s.lift));
  } else if (u < s.depart) {
    y = HOLD;
  } else {
    const q = launch((u - s.depart) / (s.end - s.depart));
    theta = s.sweepOut * q;
    y = HOLD + (TOP - HOLD) * q;
  }
  const padZ = side * PAD_Z;
  const airborne = smoother((y - REST) / 0.16);
  const a = s.phase;
  const driftX = 0.003 * Math.sin(1.9 * u + a) + 0.0012 * Math.sin(3.3 * u + 2.1 * a);
  const driftZ = 0.003 * Math.sin(1.7 * u + 1.7 * a) + 0.0012 * Math.sin(3.1 * u + 0.6 * a);
  out.x = side * LANE_X + bulge * ARC_X * Math.sin(theta) + airborne * driftX;
  out.y = y + airborne * 0.002 * Math.sin(1.3 * u + a);
  out.z = padZ * Math.cos(theta) + airborne * driftZ;
  out.heading =
    Math.atan2(s.dir * HEADING_X * Math.cos(theta), alongZ * padZ * Math.sin(theta)) +
    airborne * 0.03 * Math.sin(0.9 * u + a);
}

/* ------------------------------------------------------------- component */

export function lifters(
  seed: number,
  load: number,
): { root: T.Group; tick(seconds: number, still: boolean): void } {
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const base = Math.trunc(safeSeed) ^ Math.floor((safeSeed - Math.floor(safeSeed)) * 0x7fffffff);
  const density = Number.isFinite(load) ? clamp01(load) : 0;
  const flying = density > 0;
  const slot = flying ? SLOT / density : SLOT;

  const root = new T.Group();
  root.name = 'lifters';

  const apron = new T.Mesh(
    apronGeometry(),
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.65 }),
  );
  apron.name = 'apron';
  apron.receiveShadow = true;

  const padLampCount = DRONES * 4;
  const deckLampCount = padLampCount + 5;
  const hulls = instanced('hulls', hullGeometry(), fadingMaterial(), DRONES);
  const nacelles = instanced('nacelles', nacelleGeometry(), fadingMaterial(), DRONES * JETS);
  const crates = instanced('crates', crateGeometry(), fadingMaterial(), STACK.length + DRONES);
  const jets = instanced('jets', plumeGeometry(), glowMaterial(), DRONES * JETS);
  const lamps = instanced('lamps', lampGeometry(), glowMaterial(), deckLampCount + DRONES * DRONE_LAMPS);
  const hullFade = fadeAttribute(hulls);
  const nacelleFade = fadeAttribute(nacelles);
  const crateFade = fadeAttribute(crates);
  hulls.visible = flying;
  nacelles.visible = flying;
  jets.visible = flying;
  root.add(apron, hulls, nacelles, crates, jets, lamps);

  // Per-component scratch objects: nothing is allocated per frame except on a new sortie.
  const matrix = new T.Matrix4();
  const collapsed = new T.Matrix4().makeScale(0, 0, 0);
  const identity = new T.Quaternion();
  const body = new T.Vector3();
  const bodyQ = new T.Quaternion();
  const inverseQ = new T.Quaternion();
  const gimbalQ = new T.Quaternion();
  const euler = new T.Euler(0, 0, 0, 'YXZ');
  const xAxis = new T.Vector3(1, 0, 0);
  const point = new T.Vector3();
  const size = new T.Vector3();
  const thrust = new T.Vector3();
  const colour = new T.Color();
  const before: Pose = { x: 0, y: 0, z: 0, heading: 0 };
  const now: Pose = { x: 0, y: 0, z: 0, heading: 0 };
  const after: Pose = { x: 0, y: 0, z: 0, heading: 0 };

  STACK.forEach(([x, level, z], i) => {
    point.set(x, FLOOR + 0.0101 + level * 0.0202, z);
    crates.setMatrixAt(i, matrix.compose(point, identity, size.set(1, 1, 1)));
    const tint = at(CRATE_TINTS, Math.floor(hash(base, 91, i) * CRATE_TINTS.length));
    crates.setColorAt(i, colour.setHex(tint));
  });

  const opening = plan(base, 0, 0, slot);
  // The first drone is mid-turnaround at t=0, so an initially still scene is populated.
  const firstOrigin = opening.start + (opening.touch + opening.lift) / 2;
  const lanes: readonly Lane[] = [
    { index: 0, side: 1, origin: firstOrigin, slotIndex: 0, sortie: opening },
    {
      index: 1,
      side: -1,
      origin: firstOrigin + slot / 2,
      slotIndex: 0,
      sortie: plan(base, 1, 0, slot),
    },
  ];

  /** Places a lamp at `point`. */
  const lamp = (i: number, sx: number, sy: number, hex: number, power: number): void => {
    lamps.setMatrixAt(i, matrix.compose(point, identity, size.set(sx, sy, sx)));
    lamps.setColorAt(i, colour.setHex(hex).multiplyScalar(power));
  };

  const hide = (d: number): void => {
    hulls.setMatrixAt(d, collapsed);
    hullFade.setX(d, 0);
    for (let j = 0; j < JETS; j++) {
      const i = d * JETS + j;
      nacelles.setMatrixAt(i, collapsed);
      nacelleFade.setX(i, 0);
      jets.setMatrixAt(i, collapsed);
      jets.setColorAt(i, colour.setRGB(0, 0, 0));
    }
    crates.setMatrixAt(STACK.length + d, collapsed);
    crates.setColorAt(STACK.length + d, colour.setRGB(1, 1, 1));
    crateFade.setX(STACK.length + d, 0);
    for (let j = 0; j < DRONE_LAMPS; j++) {
      const i = deckLampCount + d * DRONE_LAMPS + j;
      lamps.setMatrixAt(i, collapsed);
      lamps.setColorAt(i, colour.setRGB(0, 0, 0));
    }
  };

  /** Draws one drone and returns how strongly its pad lights should respond. */
  const drawDrone = (lane: Lane, t: number): number => {
    const d = lane.index;
    const local = t + lane.origin;
    const slotIndex = Math.floor(local / slot);
    if (slotIndex !== lane.slotIndex) {
      lane.slotIndex = slotIndex;
      lane.sortie = plan(base, d, slotIndex, slot);
    }
    const s = lane.sortie;
    const u = local - slotIndex * slot - s.start;
    if (u < 0 || u > s.end) {
      hide(d);
      return 0;
    }
    locate(s, lane.side, u, now);
    const fade = 1 - smoother((now.y - FADE_LOW) / (FADE_HIGH - FADE_LOW));
    if (fade < 0.004) {
      hide(d);
      return 0;
    }

    // Required specific thrust: acceleration + drag compensation + weight.
    const h = 1 / 60;
    locate(s, lane.side, u - h, before);
    locate(s, lane.side, u + h, after);
    const accel = (m: number, c: number, p: number): number => (p - 2 * c + m) / (h * h);
    const speed = (m: number, p: number): number => (p - m) / (2 * h);
    thrust.set(
      accel(before.x, now.x, after.x) + DRAG * speed(before.x, after.x),
      G + accel(before.y, now.y, after.y),
      accel(before.z, now.z, after.z) + DRAG * speed(before.z, after.z),
    );
    const yawAccel =
      (wrapAngle(after.heading - now.heading) - wrapAngle(now.heading - before.heading)) / (h * h);

    const sin = Math.sin(now.heading);
    const cos = Math.cos(now.heading);
    const forward = thrust.x * sin + thrust.z * cos;
    const lateral = thrust.x * cos - thrust.z * sin;
    euler.set(
      Math.atan((PITCH_SHARE * forward) / thrust.y),
      now.heading,
      -Math.atan(lateral / thrust.y),
      'YXZ',
    );
    bodyQ.setFromEuler(euler);
    body.set(now.x, now.y, now.z);
    hulls.setMatrixAt(d, matrix.compose(body, bodyQ, size.set(1, 1, 1)));
    hullFade.setX(d, fade);

    // The crate sinks into, or rises out of, the slab; it is swapped while fully buried.
    const drop = smoother((u - s.touch - 0.7) / 1.4) - smoother((u - s.lift + 2.9) / 1.4);
    const swapped = u > (s.touch + s.lift - 0.8) / 2;
    const carrying = swapped ? s.crateOut : s.crateIn;
    const crate = STACK.length + d;
    if (carrying) {
      point.set(0, CRATE_HANG, 0).applyQuaternion(bodyQ).add(body);
      point.y -= drop * CRATE_DROP;
      crates.setMatrixAt(crate, matrix.compose(point, bodyQ, size.set(1, 1, 1)));
      crateFade.setX(crate, fade);
    } else {
      crates.setMatrixAt(crate, collapsed);
      crateFade.setX(crate, 0);
    }
    crates.setColorAt(crate, colour.setHex(swapped ? s.tintOut : s.tintIn));

    // Engines spool down after touchdown and are back at full power before lift-off.
    const spool = 1 - 0.92 * (smoother((u - s.touch) / 0.9) - smoother((u - s.lift + 1.3) / 1.3));
    const mass = 1 + (carrying ? 0.2 * (1 - drop) : 0);
    const throttle = (thrust.length() / G) * mass * spool;

    // Nacelles supply the thrust direction the body lean leaves over, plus yaw authority.
    thrust.applyQuaternion(inverseQ.copy(bodyQ).invert());
    const gimbal = Math.atan2(thrust.z, thrust.y);
    const yawTrim = 0.2 * Math.tanh(0.3 * yawAccel);
    const c = clamp01((u - s.lift + 2.6) / 1.4);
    const check = 0.35 * Math.sin(TAU * c) * Math.sin(Math.PI * c) ** 2;
    for (let j = 0; j < JETS; j++) {
      const i = d * JETS + j;
      const [px, py, pz] = at(NACELLES, j);
      gimbalQ.setFromAxisAngle(xAxis, gimbal + check - Math.sign(px) * yawTrim);
      gimbalQ.premultiply(bodyQ);
      point.set(px, py, pz).applyQuaternion(bodyQ).add(body);
      nacelles.setMatrixAt(i, matrix.compose(point, gimbalQ, size.set(1, 1, 1)));
      nacelleFade.setX(i, fade);

      const flicker = 1 + 0.05 * Math.sin(41 * u + j * 2.3) + 0.03 * Math.sin(27 * u + j * 4.1);
      const width = 0.75 + 0.22 * Math.min(throttle, 1.3);
      size.set(width, (0.008 + 0.022 * Math.min(throttle, 1.4)) * flicker, width);
      const nozzleX = point.x;
      const nozzleY = point.y;
      const nozzleZ = point.z;
      point.set(0, NOZZLE, 0).applyQuaternion(gimbalQ);
      point.x += nozzleX;
      point.y += nozzleY;
      point.z += nozzleZ;
      jets.setMatrixAt(i, matrix.compose(point, gimbalQ, size));
      jets.setColorAt(i, colour.setRGB(1, 1, 1).multiplyScalar(throttle * flicker * fade));
    }

    // Port red, starboard green, white double strobe, red beacon, jet wash on the pad.
    const first = deckLampCount + d * DRONE_LAMPS;
    const mount = (x: number, y: number, z: number): void => {
      point.set(x, y, z).applyQuaternion(bodyQ).add(body);
    };
    const nav = fade * (0.55 + 0.45 * pulse(u / 1.8, 2));
    mount(0.043, 0.003, 0.024);
    lamp(first, 0.0014, 0.0014, 0xff2a1c, nav);
    mount(-0.043, 0.003, 0.024);
    lamp(first + 1, 0.0014, 0.0014, 0x27ff6a, nav);
    mount(0, 0.0145, -0.036);
    lamp(
      first + 2,
      0.0017,
      0.0017,
      0xffffff,
      fade * 1.6 * (pulse(u / 1.5, 60) + pulse(u / 1.5 - 0.14, 60)),
    );
    mount(0, 0.0142, -0.006);
    lamp(first + 3, 0.0016, 0.0016, 0xff3020, fade * (0.12 + 1.3 * pulse(u / 1.1 + 0.4, 14)));
    const height = Math.max(0, now.y - REST);
    point.set(lane.side * LANE_X, PAD + 0.0015, lane.side * PAD_Z);
    lamp(
      first + 4,
      0.012 + 0.012 * (1 - Math.exp(-height / 0.1)),
      0.0004,
      0x4aa8ff,
      0.5 * throttle * fade * Math.exp(-height / 0.06),
    );
    return fade * (1 - clamp01(now.y / 1.4));
  };

  const drawDeckLamps = (lane: Lane, t: number, activity: number): void => {
    for (let j = 0; j < 4; j++) {
      const angle = ((j + 0.5) / 4) * TAU;
      point.set(
        lane.side * LANE_X + Math.cos(angle) * 0.0645,
        PAD + 0.0015,
        lane.side * PAD_Z + Math.sin(angle) * 0.0645,
      );
      lamp(
        lane.index * 4 + j,
        0.0016,
        0.0016,
        0xffb040,
        0.25 + 1.1 * activity * pulse(t / 1.6 - j / 4, 4),
      );
    }
  };

  const touchColours = (mesh: T.InstancedMesh): void => {
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  const draw = (t: number): void => {
    for (const lane of lanes) {
      let activity = 0;
      if (flying) activity = drawDrone(lane, t);
      else hide(lane.index);
      drawDeckLamps(lane, t, activity);
    }
    const obstacle = 0.2 + 0.9 * pulse(t / 2.4, 6);
    for (let j = 0; j < 4; j++) {
      point.set(j % 2 === 0 ? -0.28 : 0.28, 0.009, j < 2 ? -0.28 : 0.28);
      lamp(padLampCount + j, 0.0018, 0.0018, 0xff3a24, obstacle);
    }
    point.set(0.2, 0.0915, -0.2);
    lamp(padLampCount + 4, 0.0018, 0.0018, 0xff3a24, 0.2 + 0.9 * pulse(t / 2.4 + 0.5, 6));

    for (const mesh of [hulls, nacelles, crates, jets, lamps]) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of [crates, jets, lamps]) touchColours(mesh);
    hullFade.needsUpdate = true;
    nacelleFade.needsUpdate = true;
    crateFade.needsUpdate = true;
  };

  let clock = 0;
  let last = 0;
  draw(clock);

  return {
    root,
    tick(seconds: number, still: boolean): void {
      if (!Number.isFinite(seconds)) return;
      const elapsed = Math.max(0, seconds - last);
      last = seconds;
      if (still || elapsed === 0) return;
      clock += elapsed;
      draw(clock);
    },
  };
}
