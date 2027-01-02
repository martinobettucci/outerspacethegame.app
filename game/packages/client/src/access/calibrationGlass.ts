/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/**
 * Calibration glass: an early-1990s analogue CRT scope for the bridge.
 *
 * - Faces +Z and stays inside x ±1.65, y ±1.08, z ±0.28 (root space).
 * - Shading is baked into vertex colours, so it needs no light, texture or
 *   environment map. All metal is real geometry.
 * - `step(seconds, reduce)` takes ABSOLUTE elapsed seconds, not a delta. The
 *   image is a pure function of (seed, seconds, reduce).
 */
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Sphere,
  SphereGeometry,
  Vector3,
} from 'three';

export interface CalibrationGlass {
  /** Add this to the scene. Place, rotate or scale it freely. */
  readonly root: Group;
  /**
   * Shows the image for an absolute time. With `reduce`, shows one fixed image
   * that does not depend on time. A non-finite time leaves the image unchanged.
   */
  readonly step: (seconds: number, reduce: boolean) => void;
  /** Frees every GPU resource and detaches the root. Safe to call again. */
  readonly dispose: () => void;
}

// ---------------------------------------------------------------- dimensions

const TAU = Math.PI * 2;

const SCREEN_X = -0.52;
const SCREEN_RADIUS = 0.82;
const SCREEN_EDGE_Z = 0.04;
const SCREEN_SAG = 0.1;

/** Bold ink sits above fine ink, so crossings never fight for depth. */
const FINE_INK_LIFT = 0.002;
const BOLD_INK_LIFT = 0.003;
const TRAIL_LIFT = 0.008;
const SPOT_LIFT = 0.014;
const GLASS_LIFT = 0.045;

const BEZEL_RADIUS = 0.95;

// -------------------------------------------------------------- Lissajous 3:2

const FIGURE_SECONDS = 12;
/** A whole number of figures, so wrapping the clock leaves no seam. */
const CYCLE_SECONDS = FIGURE_SECONDS * 8;
const TRAIL_SECONDS = 4.2;
const TRAIL_SAMPLES = 224;
const REACH_X = 0.54;
const REACH_Y = 0.48;
/**
 * The figure collapses onto a single line when its lean reaches ±π/4. Drift
 * plus seed offset stays below 0.3, so the beam never comes to a halt.
 */
const LEAN_DRIFT = 0.18;
const LEAN_SEED = 0.1;
const STILL_LEVEL = 0.62;

/** Cross-section of the trail: signed offset from the beam, and brightness. */
const TRAIL_LANES: readonly (readonly [offset: number, weight: number])[] = [
  [-0.042, 0],
  [-0.012, 0.34],
  [0, 1],
  [0.012, 0.34],
  [0.042, 0],
];

// ------------------------------------------------------------------- palette

const BRASS = new Color(0xdcb05c);
const ENAMEL = new Color(0x3a5a66);
const RUBBER = new Color(0x1a2225);
const INK = new Color(0x86c4c2);
const CYAN = new Color(0x4ff5ee);
const GREEN = new Color(0x6dff9a);
const AMBER = new Color(0xffb545);

// ------------------------------------------------------------------- helpers

type Point = readonly [x: number, y: number, z: number];
type Ring = readonly [radius: number, z: number, flute?: number];
/** Writes the linear colour of one vertex, given in root space. */
type Paint = (position: Vector3, normal: Vector3, out: Color) => void;

function at<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`No element at ${index}`);
  return value;
}

/** Mulberry32: small deterministic generator returning values in [0, 1). */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Height of the phosphor surface; x and y are relative to the screen axis. */
function domeZ(x: number, y: number): number {
  return SCREEN_EDGE_Z + SCREEN_SAG * (1 - (x * x + y * y) / (SCREEN_RADIUS * SCREEN_RADIUS));
}

function moved(x: number, y: number, z = 0, angle = 0): Matrix4 {
  return new Matrix4().makeRotationZ(angle).setPosition(x, y, z);
}

// ------------------------------------------------------------------ geometry

/**
 * Joins closed counter-clockwise loops. Listed from the front centre outwards
 * and then backwards, they produce outward-facing triangles. Repeating a loop
 * splits its normals and gives a hard edge.
 */
function loft(
  loops: number,
  points: number,
  sample: (loop: number, point: number) => Point,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let loop = 0; loop < loops; loop += 1) {
    for (let point = 0; point < points; point += 1) {
      positions.push(...sample(loop, point));
      if (loop === loops - 1) continue;
      const next = (point + 1) % points;
      const a = loop * points + point;
      const b = a + points;
      const c = (loop + 1) * points + next;
      const d = loop * points + next;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Lathe-turned part around Z, optionally fluted like a knob grip. */
function turned(profile: readonly Ring[], segments: number, flutes = 0): BufferGeometry {
  return loft(profile.length, segments, (loop, point) => {
    const [radius, z, flute = 0] = at(profile, loop);
    const angle = (point / segments) * TAU;
    const reach = radius * (1 - flute * (0.5 + 0.5 * Math.cos(angle * flutes)));
    return [reach * Math.cos(angle), reach * Math.sin(angle), z];
  });
}

/** Gives every inner edge of a profile a machined, hard-edged look. */
function crisp(profile: readonly Ring[]): Ring[] {
  return profile.flatMap((ring, index) =>
    index === 0 || index === profile.length - 1 ? [ring] : [ring, ring],
  );
}

const ARC_STEPS = 8;
const EDGE_STEPS = 12;
const OUTLINE_POINTS = 4 * (ARC_STEPS + EDGE_STEPS);

function roundedOutline(
  halfWidth: number,
  halfHeight: number,
  radius: number,
): (readonly [number, number])[] {
  const corner = (quarter: number, angle: number): readonly [number, number] => [
    (quarter === 0 || quarter === 3 ? 1 : -1) * (halfWidth - radius) + radius * Math.cos(angle),
    (quarter < 2 ? 1 : -1) * (halfHeight - radius) + radius * Math.sin(angle),
  ];
  const outline: (readonly [number, number])[] = [];
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const start = (quarter * Math.PI) / 2;
    const end = start + Math.PI / 2;
    for (let step = 0; step <= ARC_STEPS; step += 1) {
      outline.push(corner(quarter, MathUtils.lerp(start, end, step / ARC_STEPS)));
    }
    const from = corner(quarter, end);
    const to = corner((quarter + 1) % 4, end);
    for (let step = 1; step < EDGE_STEPS; step += 1) {
      const mix = step / EDGE_STEPS;
      outline.push([MathUtils.lerp(from[0], to[0], mix), MathUtils.lerp(from[1], to[1], mix)]);
    }
  }
  return outline;
}

/** Closed rounded slab with a bevelled front edge. */
function slab(
  halfWidth: number,
  halfHeight: number,
  radius: number,
  back: number,
  front: number,
  bevel: number,
  faceLoops: number,
): BufferGeometry {
  const inset = (amount: number) =>
    roundedOutline(halfWidth - amount, halfHeight - amount, Math.max(0, radius - amount));
  const face = inset(bevel);
  const middle = inset(bevel * 0.3);
  const side = inset(0);
  const loops: { outline: typeof face; scale: number; z: number }[] = [];
  for (let loop = 0; loop <= faceLoops; loop += 1) {
    loops.push({ outline: face, scale: loop / faceLoops, z: front });
  }
  loops.push(
    { outline: face, scale: 1, z: front },
    { outline: middle, scale: 1, z: front - bevel * 0.3 },
    { outline: side, scale: 1, z: front - bevel },
    { outline: side, scale: 1, z: back },
    { outline: side, scale: 1, z: back },
    { outline: side, scale: 0, z: back },
  );
  return loft(loops.length, OUTLINE_POINTS, (loop, point) => {
    const { outline, scale, z } = at(loops, loop);
    const [x, y] = at(outline, point);
    return [x * scale, y * scale, z];
  });
}

/** Full disc following the curvature of the tube. */
function domeDisc(loops: number, lift: number): BufferGeometry {
  const segments = 128;
  return loft(loops + 1, segments, (loop, point) => {
    const radius = (SCREEN_RADIUS * loop) / loops;
    const angle = (point / segments) * TAU;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    return [x, y, domeZ(x, y) + lift];
  });
}

function inkRing(radius: number, halfWidth: number, lift: number): BufferGeometry {
  const inner = Math.max(0, radius - halfWidth);
  const outer = radius + halfWidth;
  return turned(
    [
      [inner, domeZ(inner, 0) + lift],
      [outer, domeZ(outer, 0) + lift],
    ],
    128,
  );
}

/** Straight printed stroke that hugs the curvature of the tube. */
function inkStroke(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  halfWidth: number,
  lift: number,
): BufferGeometry {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(length / 0.04));
  const sideX = (-(y1 - y0) / length) * halfWidth;
  const sideY = ((x1 - x0) / length) * halfWidth;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const x = MathUtils.lerp(x0, x1, step / steps);
    const y = MathUtils.lerp(y0, y1, step / steps);
    for (const side of [1, -1]) {
      const px = x + sideX * side;
      const py = y + sideY * side;
      positions.push(px, py, domeZ(px, py) + lift);
    }
    if (step === steps) continue;
    const left = step * 2;
    const right = left + 1;
    indices.push(right, right + 2, left + 2, right, left + 2, left);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function glowDisc(radius: number): BufferGeometry {
  const rings = Array.from({ length: 9 }, (_, index): Ring => [(radius * index) / 8, 0]);
  return turned(rings, 32);
}

/** Bakes parts into a single vertex-coloured geometry: one draw call each. */
class Batch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uv: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  add(part: BufferGeometry, paint: Paint, place: Matrix4 = new Matrix4()): this {
    const positions = part.getAttribute('position');
    const normals = part.getAttribute('normal');
    const normalMatrix = new Matrix3().getNormalMatrix(place);
    const first = this.positions.length / 3;
    const position = new Vector3();
    const normal = new Vector3();
    const color = new Color();
    for (let index = 0; index < positions.count; index += 1) {
      position.fromBufferAttribute(positions, index).applyMatrix4(place);
      normal.fromBufferAttribute(normals, index).applyMatrix3(normalMatrix).normalize();
      paint(position, normal, color);
      this.positions.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      // A small oblique offset also projects the metal down the milled rim.
      this.uv.push(
        (position.x + 0.32 * position.z) * 0.58 + 0.5,
        (position.y + 0.22 * position.z) * 0.58 + 0.5,
      );
      this.colors.push(color.r, color.g, color.b);
    }
    const source = part.getIndex();
    const count = source ? source.count : positions.count;
    for (let index = 0; index < count; index += 1) {
      this.indices.push(first + (source ? source.getX(index) : index));
    }
    part.dispose();
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// ------------------------------------------------------------- baked shading

const EYE = new Vector3(0, 0, 6);
const KEY_LIGHT = new Vector3(-0.45, 0.6, 0.66).normalize();
const RIM_LIGHT = new Vector3(0.8, -0.25, 0.55).normalize();

interface Studio {
  readonly fill: number;
  readonly key: number;
  readonly bounce: number;
}

/** Virtual photo studio: overhead fill, softbox, rim, and glow from the tube. */
function studio(position: Vector3, normal: Vector3): Studio {
  const view = EYE.clone().sub(position).normalize();
  const ray = normal
    .clone()
    .multiplyScalar(2 * normal.dot(view))
    .sub(view);
  const toScreen = new Vector3(SCREEN_X, 0, 0.16).sub(position);
  const distance = toScreen.length();
  const facing = distance > 0 ? Math.max(0, normal.dot(toScreen) / distance) : 0;
  return {
    fill: 0.3 + 0.18 * (ray.y + 1),
    key: 1.5 * Math.max(0, ray.dot(KEY_LIGHT)) ** 16 + 0.4 * Math.max(0, ray.dot(RIM_LIGHT)) ** 10,
    bounce: (0.5 * facing) / (1 + 5 * distance * distance),
  };
}

function setLit(out: Color, base: Color, body: number, gloss: number, bounce: number): void {
  out.setRGB(
    Math.min(1, base.r * body + gloss + CYAN.r * bounce),
    Math.min(1, base.g * body + gloss + CYAN.g * bounce),
    Math.min(1, base.b * body + gloss + CYAN.b * bounce),
  );
}

/** Brass; flat faces get the conic sheen of metal spun around (cx, cy). */
function brass(cx: number, cy: number, tone = 1): Paint {
  return (position, normal, out) => {
    const { fill, key, bounce } = studio(position, normal);
    const angle = Math.atan2(position.y - cy, position.x - cx);
    const spun = normal.z > 0.9 ? 0.45 * Math.abs(Math.cos(angle - 2.2)) ** 8 : 0;
    setLit(out, BRASS, tone * (1.1 * fill + spun + 0.8 * key), 0.2 * tone * key, 0.6 * bounce);
  };
}

function coated(base: Color, shade: (position: Vector3) => number = () => 1): Paint {
  return (position, normal, out) => {
    const { fill, key, bounce } = studio(position, normal);
    const dim = shade(position);
    setLit(out, base, dim * (fill + 0.6 * key), 0.05 * dim * key, 0.2 * dim * bounce);
  };
}

const flat =
  (color: Color, level = 1): Paint =>
  (_position, _normal, out) => {
    out.copy(color).multiplyScalar(level);
  };

function radialGlow(color: Color, cx: number, cy: number, radius: number, level: number): Paint {
  return (position, _normal, out) => {
    const reach = Math.hypot(position.x - cx, position.y - cy) / radius;
    out.copy(color).multiplyScalar(level * Math.max(0, 1 - reach) ** 2);
  };
}

const phosphor: Paint = (position, _normal, out) => {
  const reach = Math.hypot(position.x - SCREEN_X, position.y) / SCREEN_RADIUS;
  const glow = Math.max(0, 1 - reach * reach) ** 1.4;
  out.setRGB(0.002 + 0.008 * glow, 0.014 + 0.066 * glow, 0.018 + 0.072 * glow);
};

/** Softened box function: 1 between low and high, 0 outside. */
function band(value: number, low: number, high: number, soft: number): number {
  return (
    MathUtils.smoothstep(value, low - soft, low + soft) *
    (1 - MathUtils.smoothstep(value, high - soft, high + soft))
  );
}

/** Light added by the front glass: a cyan rim and two window reflections. */
const reflections: Paint = (position, _normal, out) => {
  const x = position.x - SCREEN_X;
  const radius = Math.hypot(x, position.y);
  const angle = Math.atan2(position.y, x);
  const rim = 0.07 * (radius / SCREEN_RADIUS) ** 6;
  const window =
    0.075 * band(radius, 0.55, 0.69, 0.035) * band(angle, 1.85, 2.75, 0.1) +
    0.025 * band(radius, 0.65, 0.71, 0.03) * band(angle, -1.1, -0.6, 0.1);
  out.setRGB(0.15 * rim + 0.8 * window, 0.85 * rim + window, 0.9 * rim + window);
};

// --------------------------------------------------------------------- parts

/** Contact shadow, drawn as an opaque enamel ring just above the panel. */
function addContactShadow(chassis: Batch, x: number, y: number, radius: number, width: number): void {
  const rings = Array.from(
    { length: 7 },
    (_, index): Ring => [radius * 0.96 + ((radius * 0.04 + width) * index) / 6, 0.002],
  );
  const shade = (position: Vector3) => {
    const distance = Math.hypot(position.x - x, position.y - y) - radius;
    return 0.35 + 0.65 * MathUtils.smoothstep(distance, 0, width);
  };
  chassis.add(turned(rings, 96), coated(ENAMEL, shade), moved(x, y));
}

function addBezel(chassis: Batch, metal: Batch): void {
  addContactShadow(chassis, SCREEN_X, 0, BEZEL_RADIUS, 0.055);
  const gasket: Ring[] = [
    [0.785, 0.045],
    [0.79, 0.1],
    [0.802, 0.108],
    [0.832, 0.108],
  ];
  chassis.add(turned(gasket, 144), coated(RUBBER), moved(SCREEN_X, 0));

  const profile = crisp([
    [0.815, 0.03],
    [0.822, 0.17],
    [0.85, 0.2],
    [0.862, 0.2],
    [0.866, 0.19],
    [0.872, 0.19],
    [0.876, 0.2],
    [0.925, 0.2],
    [0.945, 0.18],
    [BEZEL_RADIUS, 0.15],
    [BEZEL_RADIUS, 0],
  ]);
  metal.add(turned(profile, 144), brass(SCREEN_X, 0, 0.72), moved(SCREEN_X, 0));

  const graduation = brass(SCREEN_X, 0, 1.45);
  for (let index = 0; index < 72; index += 1) {
    const major = index % 6 === 0;
    const angle = (index / 72) * TAU;
    metal.add(
      new BoxGeometry(major ? 0.036 : 0.02, major ? 0.009 : 0.005, 0.012),
      graduation,
      moved(SCREEN_X + 0.9 * Math.cos(angle), 0.9 * Math.sin(angle), 0.202, angle),
    );
  }
}

function addKnob(
  chassis: Batch,
  metal: Batch,
  y: number,
  radius: number,
  height: number,
  setting: number,
): void {
  const x = 1.06;
  const low = height - 0.02;
  addContactShadow(chassis, x, y, radius, 0.06);
  const profile = crisp([
    [0, low],
    [radius * 0.62, low],
    [radius * 0.65, low - 0.012],
    [radius * 0.68, low - 0.012],
    [radius * 0.71, low],
    [radius * 0.82, height, 0.02],
    [radius * 0.88, height - 0.012, 0.07],
    [radius * 0.92, 0.07, 0.07],
    [radius * 0.94, 0.05],
    [radius, 0.04],
    [radius, 0],
  ]);
  metal.add(turned(profile, 192, 24), brass(x, y), moved(x, y));

  const start = (225 * Math.PI) / 180;
  const sweep = (270 * Math.PI) / 180;
  const pointer = start - setting * sweep;
  chassis.add(
    new BoxGeometry(radius * 0.44, 0.018, 0.01),
    coated(RUBBER),
    moved(
      x + radius * 0.36 * Math.cos(pointer),
      y + radius * 0.36 * Math.sin(pointer),
      low + 0.001,
      pointer,
    ),
  );
  for (let index = 0; index <= 10; index += 1) {
    const angle = start - (index / 10) * sweep;
    const reach = radius + 0.055;
    metal.add(
      new BoxGeometry(index % 5 === 0 ? 0.045 : 0.028, 0.008, 0.016),
      brass(x, y, 1.3),
      moved(x + reach * Math.cos(angle), y + reach * Math.sin(angle), 0.006, angle),
    );
  }
}

function addScrew(chassis: Batch, metal: Batch, x: number, y: number, angle: number): void {
  const profile = crisp([
    [0, 0.024],
    [0.034, 0.024],
    [0.046, 0.014],
    [0.05, 0],
  ]);
  metal.add(turned(profile, 40), brass(x, y, 0.95), moved(x, y));
  chassis.add(new BoxGeometry(0.066, 0.01, 0.004), coated(RUBBER), moved(x, y, 0.0235, angle));
}

function addLamp(metal: Batch, lamps: Batch, optics: Batch, x: number, color: Color, level: number): void {
  const y = -0.6;
  const collar = crisp([
    [0.03, 0.004],
    [0.032, 0.022],
    [0.04, 0.022],
    [0.047, 0.014],
    [0.047, 0],
  ]);
  metal.add(turned(collar, 40), brass(x, y), moved(x, y));

  const lens = Array.from({ length: 8 }, (_, index): Ring => {
    const angle = (index / 7) * (Math.PI / 2);
    return [0.031 * Math.sin(angle), 0.014 + 0.032 * Math.cos(angle)];
  });
  const lit: Paint = (_position, normal, out) => {
    const facing = Math.max(0, normal.z);
    const core = 0.3 * level * facing ** 8;
    const body = level * (0.35 + 0.55 * facing * facing);
    out.setRGB(
      Math.min(1, color.r * body + core),
      Math.min(1, color.g * body + core),
      Math.min(1, color.b * body + core),
    );
  };
  lamps.add(turned(lens, 28), lit, moved(x, y));
  optics.add(glowDisc(0.095), radialGlow(color, x, y, 0.095, 0.3 * level), moved(x, y, 0.056));
}

function buildScreen(): BufferGeometry {
  const place = moved(SCREEN_X, 0);
  const bold = flat(INK, 0.9);
  const fine = flat(INK, 0.58);
  const screen = new Batch().add(domeDisc(40, 0), phosphor, place);

  for (let index = 1; index <= 4; index += 1) {
    screen.add(inkRing(index * 0.15, 0.0026, FINE_INK_LIFT), fine, place);
  }
  screen.add(inkRing(0.75, 0.0035, BOLD_INK_LIFT), bold, place);
  screen.add(inkRing(0.004, 0.004, BOLD_INK_LIFT), bold, place);

  for (let arm = 0; arm < 4; arm += 1) {
    const angle = (arm * Math.PI) / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    screen.add(
      inkStroke(0.035 * cos, 0.035 * sin, 0.75 * cos, 0.75 * sin, 0.003, BOLD_INK_LIFT),
      bold,
      place,
    );
    for (let tick = 2; tick < 25; tick += 1) {
      // Every fifth tick would land on a ring, which already marks the spot.
      if (tick % 5 === 0) continue;
      const reach = tick * 0.03;
      const half = 0.011;
      screen.add(
        inkStroke(
          reach * cos + half * sin,
          reach * sin - half * cos,
          reach * cos - half * sin,
          reach * sin + half * cos,
          0.002,
          FINE_INK_LIFT,
        ),
        fine,
        place,
      );
    }
  }
  for (let index = 0; index < 36; index += 1) {
    const angle = (index / 36) * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const inner = index % 3 === 0 ? 0.725 : 0.737;
    screen.add(
      inkStroke(inner * cos, inner * sin, 0.75 * cos, 0.75 * sin, 0.0022, FINE_INK_LIFT),
      fine,
      place,
    );
  }
  return screen.build();
}

// ---------------------------------------------------------------------- beam

interface Beam {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** Position and direction of the beam, relative to the screen axis. */
function trace(turn: number, lean: number, out: Beam): void {
  out.x = REACH_X * Math.sin(3 * turn + lean);
  out.y = REACH_Y * Math.sin(2 * turn);
  out.dx = 3 * REACH_X * Math.cos(3 * turn + lean);
  out.dy = 2 * REACH_Y * Math.cos(2 * turn);
}

function buildTrail(): {
  geometry: BufferGeometry;
  positions: BufferAttribute;
  colors: BufferAttribute;
} {
  const lanes = TRAIL_LANES.length;
  const count = (TRAIL_SAMPLES + 1) * lanes;
  const positions = new BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new BufferAttribute(new Float32Array(count * 3), 3);
  positions.setUsage(DynamicDrawUsage);
  const indices: number[] = [];
  for (let sample = 0; sample < TRAIL_SAMPLES; sample += 1) {
    for (let lane = 0; lane < lanes - 1; lane += 1) {
      const a = sample * lanes + lane;
      const b = a + lanes;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setIndex(indices);
  // Fixed envelope of every possible figure: culling stays right with no
  // recomputation while the vertices move.
  const envelope = new Box3(
    new Vector3(SCREEN_X - SCREEN_RADIUS, -SCREEN_RADIUS, SCREEN_EDGE_Z),
    new Vector3(SCREEN_X + SCREEN_RADIUS, SCREEN_RADIUS, SCREEN_EDGE_Z + SCREEN_SAG + 0.02),
  );
  geometry.boundingBox = envelope;
  geometry.boundingSphere = envelope.getBoundingSphere(new Sphere());
  return { geometry, positions, colors };
}

// -------------------------------------------------------------------- public

/** The seed is read as an unsigned 32-bit integer; it varies details only. */
export function calibrationGlass(seed: number): CalibrationGlass {
  const random = seeded(seed);
  const startTurn = random() * TAU;
  const leanOffset = (random() * 2 - 1) * LEAN_SEED;

  const root = new Group();
  root.name = 'calibration-glass';

  const solid = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const glow = new MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    // Otherwise three.js draws transparent double-sided meshes twice.
    forceSinglePass: true,
  });
  const geometries: BufferGeometry[] = [];
  const mount = (parent: Group, name: string, geometry: BufferGeometry, material: MeshBasicMaterial) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    geometries.push(geometry);
    parent.add(mesh);
  };

  const chassis = new Batch().add(slab(1.62, 1.05, 0.14, -0.26, 0, 0.04, 20), coated(ENAMEL));
  const metal = new Batch();
  const lamps = new Batch();
  const optics = new Batch().add(domeDisc(48, GLASS_LIFT), reflections, moved(SCREEN_X, 0));

  addBezel(chassis, metal);
  addKnob(chassis, metal, 0.52, 0.25, 0.25, 0.2 + 0.6 * random());
  addKnob(chassis, metal, -0.14, 0.2, 0.22, 0.2 + 0.6 * random());
  for (const x of [-1.5, 1.5]) {
    for (const y of [-0.92, 0.92]) addScrew(chassis, metal, x, y, random() * Math.PI);
  }
  [GREEN, CYAN, CYAN, CYAN, AMBER].forEach((color, index) => {
    addLamp(metal, lamps, optics, 0.74 + index * 0.16, color, 0.7 + 0.3 * random());
  });
  metal.add(slab(0.014, 0.82, 0.012, 0, 0.03, 0.006, 2), brass(0.56, 0), moved(0.56, 0));
  for (let fin = 0; fin < 9; fin += 1) {
    const x = 0.82 + fin * 0.06;
    metal.add(slab(0.013, 0.06, 0.012, 0, 0.045, 0.007, 2), brass(x, -0.84), moved(x, -0.84));
  }

  mount(root, 'chassis', chassis.build(), solid);
  mount(root, 'brass', metal.build(), solid);
  mount(root, 'screen', buildScreen(), solid);
  mount(root, 'lamps', lamps.build(), solid);
  mount(root, 'optics', optics.build(), glow);

  const trail = buildTrail();
  mount(root, 'trail', trail.geometry, glow);

  const spot = new Group();
  spot.name = 'spot';
  root.add(spot);
  const beadPaint = flat(new Color(0xe2fffd));
  mount(spot, 'bead', new Batch().add(new SphereGeometry(0.02, 20, 12), beadPaint).build(), solid);
  const haloPaint = radialGlow(CYAN, 0, 0, 0.09, 0.8);
  mount(spot, 'halo', new Batch().add(glowDisc(0.09), haloPaint).build(), glow);

  const beam: Beam = { x: 0, y: 0, dx: 0, dy: 0 };
  const forward = new Vector3(0, 0, 1);
  const surfaceNormal = new Vector3();

  /** Trail brightness depends on age only, so it changes with the mode alone. */
  const paintTrail = (still: boolean) => {
    let vertex = 0;
    for (let sample = 0; sample <= TRAIL_SAMPLES; sample += 1) {
      const fresh = 1 - sample / TRAIL_SAMPLES;
      const level = still ? STILL_LEVEL : 0.85 * fresh ** 1.6;
      const heat = still ? 0 : 0.5 * fresh ** 6;
      for (const [, weight] of TRAIL_LANES) {
        const light = level * weight;
        trail.colors.setXYZ(vertex, light * (0.12 + heat), light * 0.92, light * 0.88);
        vertex += 1;
      }
    }
    trail.colors.needsUpdate = true;
  };

  /** Aims `beam`: `seconds` is a clock time, or a point of the still figure. */
  const aim = (seconds: number, still: boolean) => {
    const drift = still ? 0 : LEAN_DRIFT * Math.sin((TAU * seconds) / CYCLE_SECONDS);
    trace(startTurn + (TAU * seconds) / FIGURE_SECONDS, leanOffset + drift, beam);
  };

  const draw = (now: number, still: boolean) => {
    const span = still ? FIGURE_SECONDS : TRAIL_SECONDS;
    let vertex = 0;
    for (let sample = 0; sample <= TRAIL_SAMPLES; sample += 1) {
      aim(now - (sample / TRAIL_SAMPLES) * span, still);
      const speed = Math.hypot(beam.dx, beam.dy) || 1;
      for (const [offset] of TRAIL_LANES) {
        const x = beam.x - (beam.dy / speed) * offset;
        const y = beam.y + (beam.dx / speed) * offset;
        trail.positions.setXYZ(vertex, SCREEN_X + x, y, domeZ(x, y) + TRAIL_LIFT);
        vertex += 1;
      }
    }
    trail.positions.needsUpdate = true;

    aim(now, still);
    const slope = (2 * SCREEN_SAG) / (SCREEN_RADIUS * SCREEN_RADIUS);
    surfaceNormal.set(slope * beam.x, slope * beam.y, 1).normalize();
    spot.position
      .set(SCREEN_X + beam.x, beam.y, domeZ(beam.x, beam.y))
      .addScaledVector(surfaceNormal, SPOT_LIFT);
    spot.quaternion.setFromUnitVectors(forward, surfaceNormal);
  };

  let disposed = false;
  let shownStill: boolean | undefined;
  let shownTime = 0;

  const step = (seconds: number, reduce: boolean) => {
    if (disposed || (!reduce && !Number.isFinite(seconds))) return;
    const now = reduce ? 0 : ((seconds % CYCLE_SECONDS) + CYCLE_SECONDS) % CYCLE_SECONDS;
    // Nothing to redraw: no CPU work and no GPU upload.
    if (shownStill === reduce && shownTime === now) return;
    if (shownStill !== reduce) paintTrail(reduce);
    draw(now, reduce);
    shownStill = reduce;
    shownTime = now;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const geometry of geometries) geometry.dispose();
    solid.dispose();
    glow.dispose();
    spot.clear();
    root.clear();
    root.removeFromParent();
  };

  // Start on the still image, so nothing moves before the first step.
  step(0, true);
  return { root, step, dispose };
}
