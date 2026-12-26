/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Orbital array: a surface hardpoint that fires one very long range beam
 * straight up, towards a high orbit.
 *
 * LOCAL AXES
 *   Y is up and the ground is the plane Y = 0. The piece stands on the origin,
 *   inside a cylinder of radius 0.87 and height 1.8. One outrigger and one open
 *   rail channel face +Z, which is the best side to show to a camera.
 *   Azimuths below are measured from +X towards +Z.
 *
 * INTEGRATION
 *   const array = orbitalArray(siteSeed);
 *   parent.add(array.group);                 // place and scale the parent
 *   array.tick(clock, ready, shotAge, prefersReducedMotion);   // each frame
 *   parent.remove(array.group); array.dispose();               // teardown
 *
 * STATUS INPUTS OF tick()
 *   seconds     Absolute scene clock in seconds, NOT a frame delta.
 *   activation  0 dormant, 1 ready to fire. Clamped.
 *   shotAge     Seconds since the shot. Negative means no shot. The sequence
 *               lasts 2.4 s, after which any larger age also means no shot.
 *   reduced     Reduced motion: no idle motion, recoil or travelling beam. The
 *               shot becomes a dimmer full-height column that fades in and out.
 *   Non-finite numbers fall back to clock 0, dormant, and no shot.
 *
 * The pose is a pure function of those four inputs. Nothing is integrated from
 * one frame to the next, so dropped frames and 240 Hz displays agree.
 *
 * OWNERSHIP
 *   The module owns every geometry, material and instance buffer it creates.
 *   The caller owns the parent, the lights, the renderer, and anything it adds
 *   to `group` or to the `orbitalMuzzle` marker. dispose() detaches the model
 *   from `group` but leaves `group` in its parent.
 */
import * as THREE from 'three';

export interface OrbitalArray {
  readonly group: THREE.Group;
  tick(seconds: number, activation: number, shotAge: number, reduced: boolean): void;
  dispose(): void;
}

/** Dimensions and timings that an integration may need, in local units and seconds. */
export const ORBITAL_ARRAY = {
  height: 1.8,
  radius: 0.87,
  beamTop: 8.5,
  /** The beam front reaches `beamTop` at this age. */
  beamRise: 0.11,
  /** The barrel is fully driven back at this age. */
  recoilPeak: 0.075,
  /** The barrel is back in battery at this age. */
  recoilEnd: 1.7,
  /** Distance travelled by the barrel at full recoil. */
  recoilTravel: 0.2,
  /** End of the afterglow and of the whole sequence. */
  shotDuration: 2.4,
} as const;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Idle motions complete whole cycles over this period, so the wrap is seamless. */
const CLOCK_LOOP = 120;

const PIVOT_Y = 0.62;
const MUZZLE_Y = ORBITAL_ARRAY.height - PIVOT_Y;
/** The beam starts slightly inside the crown, never in mid-air. */
const BEAM_INSET = 0.05;
const DORMANT_LEAN = 0.03;

const VANE_COUNT = 10;
const VANE_HINGE_RADIUS = 0.2;
const VANE_HINGE_Y = 0.18;
const VANE_CLOSED = 0.12;
const VANE_OPEN = 0.593;

const LEG_AZIMUTHS = [90 * DEG, 210 * DEG, 330 * DEG] as const;
/** Between the legs: capacitor banks, drum armour and barrel casings. */
const BAY_AZIMUTHS = [30 * DEG, 150 * DEG, 270 * DEG] as const;
const CELL_OFFSETS = [-22 * DEG, 0, 22 * DEG] as const;
const ANTENNA_AZIMUTH = LEG_AZIMUTHS[1];
const WHIP_AZIMUTH = LEG_AZIMUTHS[2];
const MAST_RADIUS = 0.66;
const ANTENNA_Y = 0.7;

// ---------------------------------------------------------------------------
// Scalar helpers
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

/** Smoothstep of an already normalised ratio, clamped at both ends. */
function smooth(ratio: number): number {
  const t = clamp01(ratio);
  return t * t * (3 - 2 * t);
}

/** Deterministic generator (mulberry32). Uses the integer part of the seed. */
function seededRandom(seed: number): () => number {
  let state = (Number.isFinite(seed) ? seed : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Shot envelopes: functions of the age alone, all 0 when there is no shot
// ---------------------------------------------------------------------------

function recoilAt(age: number): number {
  if (age <= 0) return 0;
  const { recoilPeak, recoilEnd } = ORBITAL_ARRAY;
  if (age < recoilPeak) return Math.sin((age / recoilPeak) * (Math.PI / 2));
  return 1 - smooth((age - recoilPeak) / (recoilEnd - recoilPeak));
}

function heatAt(age: number): number {
  if (age <= 0) return 0;
  const left = 1 - clamp01(age / ORBITAL_ARRAY.shotDuration);
  return smooth(age / 0.07) * left * left;
}

/** Share of the stored charge that the shot has taken and not yet given back. */
function drainAt(age: number): number {
  if (age <= 0) return 0;
  return smooth(age / 0.12) * (1 - smooth((age - 0.5) / (ORBITAL_ARRAY.shotDuration - 0.5)));
}

function beamFrontAt(age: number): number {
  if (age <= 0) return 0;
  const left = 1 - clamp01(age / ORBITAL_ARRAY.beamRise);
  return 1 - left * left;
}

/** Damped sway of the antenna, forced to exactly 0 at the end of the sequence. */
function swayAt(age: number): number {
  if (age <= 0) return 0;
  const left = 1 - clamp01(age / ORBITAL_ARRAY.shotDuration);
  return Math.exp(-3.2 * age) * Math.sin(age * 22) * left;
}

/** Reduced motion: one soft rise and one long fade, with no abrupt flash. */
function calmAt(age: number): number {
  if (age <= 0) return 0;
  return smooth(age / 0.3) * (1 - smooth((age - 0.6) / (ORBITAL_ARRAY.shotDuration - 0.6)));
}

// ---------------------------------------------------------------------------
// Solids: small closed shapes with outward winding and matching unit normals
// ---------------------------------------------------------------------------

type Point = readonly [number, number];

interface Solid {
  readonly positions: number[];
  readonly normals: number[];
  readonly indices: number[];
}

function emptySolid(): Solid {
  return { positions: [], normals: [], indices: [] };
}

function vertexCount(solid: Solid): number {
  return solid.positions.length / 3;
}

function pointAt(points: readonly Point[], index: number): Point {
  const point = points[index % points.length];
  if (!point) throw new RangeError('orbitalArray: empty outline');
  return point;
}

/**
 * Revolves an outline of (radius, y) points around Y. The outline runs upwards
 * on the outside and downwards on the inside. Edges stay crisp along the
 * outline and smooth around the axis.
 */
function revolve(
  outline: readonly Point[],
  closed: boolean,
  segments: number,
  start = 0,
  span = TAU,
): Solid {
  const solid = emptySolid();
  const edges = closed ? outline.length : outline.length - 1;
  for (let edge = 0; edge < edges; edge += 1) {
    const [r0, y0] = pointAt(outline, edge);
    const [r1, y1] = pointAt(outline, edge + 1);
    const length = Math.hypot(r1 - r0, y1 - y0);
    if (length === 0) continue;
    const outward = (y1 - y0) / length;
    const upward = (r0 - r1) / length;
    const first = vertexCount(solid);
    for (let step = 0; step <= segments; step += 1) {
      const azimuth = start + (span * step) / segments;
      const cos = Math.cos(azimuth);
      const sin = Math.sin(azimuth);
      solid.positions.push(r0 * cos, y0, r0 * sin, r1 * cos, y1, r1 * sin);
      solid.normals.push(outward * cos, upward, outward * sin);
      solid.normals.push(outward * cos, upward, outward * sin);
    }
    for (let step = 0; step < segments; step += 1) {
      const a = first + step * 2;
      // A point on the axis collapses one of the two triangles: leave it out.
      if (r0 > 0) solid.indices.push(a, a + 1, a + 2);
      if (r1 > 0) solid.indices.push(a + 2, a + 1, a + 3);
    }
  }
  return solid;
}

/** Part of a revolution of a convex closed outline, with both cut faces capped. */
function sector(outline: readonly Point[], segments: number, centre: number, span: number): Solid {
  const solid = revolve(outline, true, segments, centre - span / 2, span);
  for (const side of [-1, 1] as const) {
    const azimuth = centre + (side * span) / 2;
    const cos = Math.cos(azimuth);
    const sin = Math.sin(azimuth);
    const first = vertexCount(solid);
    for (const [radius, y] of outline) {
      solid.positions.push(radius * cos, y, radius * sin);
      solid.normals.push(-sin * side, 0, cos * side);
    }
    for (let i = 1; i < outline.length - 1; i += 1) {
      if (side > 0) solid.indices.push(first, first + i, first + i + 1);
      else solid.indices.push(first, first + i + 1, first + i);
    }
  }
  return solid;
}

/** Extrudes a convex counter-clockwise (x, y) outline along Z, centred on Z = 0. */
function prism(outline: readonly Point[], depth: number): Solid {
  const solid = emptySolid();
  const half = depth / 2;
  for (let edge = 0; edge < outline.length; edge += 1) {
    const [x0, y0] = pointAt(outline, edge);
    const [x1, y1] = pointAt(outline, edge + 1);
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length === 0) continue;
    const nx = (y1 - y0) / length;
    const ny = (x0 - x1) / length;
    const a = vertexCount(solid);
    solid.positions.push(x0, y0, -half, x1, y1, -half, x0, y0, half, x1, y1, half);
    solid.normals.push(nx, ny, 0, nx, ny, 0, nx, ny, 0, nx, ny, 0);
    solid.indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  for (const side of [-1, 1] as const) {
    const first = vertexCount(solid);
    for (const [x, y] of outline) {
      solid.positions.push(x, y, half * side);
      solid.normals.push(0, 0, side);
    }
    for (let i = 1; i < outline.length - 1; i += 1) {
      if (side > 0) solid.indices.push(first, first + i, first + i + 1);
      else solid.indices.push(first, first + i + 1, first + i);
    }
  }
  return solid;
}

/** Counter-clockwise rectangle with cut corners. */
function chamfered(x0: number, x1: number, y0: number, y1: number, cut: number): Point[] {
  return [
    [x0 + cut, y0],
    [x1 - cut, y0],
    [x1, y0 + cut],
    [x1, y1 - cut],
    [x1 - cut, y1],
    [x0 + cut, y1],
    [x0, y1 - cut],
    [x0, y0 + cut],
  ];
}

/** Box centred on the origin, with its long edges chamfered. */
function block(width: number, height: number, depth: number): Solid {
  const cut = Math.min(width, height) * 0.18;
  return prism(chamfered(-width / 2, width / 2, -height / 2, height / 2, cut), depth);
}

function rod(radius: number, y0: number, y1: number, segments: number, topRadius = radius): Solid {
  return revolve([[0, y0], [radius, y0], [topRadius, y1], [0, y1]], false, segments);
}

function ring(inner: number, outer: number, y0: number, y1: number, segments: number): Solid {
  const cut = Math.min(outer - inner, y1 - y0) * 0.25;
  return revolve(chamfered(inner, outer, y0, y1, cut), true, segments);
}

/** Outline of a tapering armour shell, for sector(). */
function shell(inner: number, low: number, high: number, y0: number, y1: number): Point[] {
  const cut = 0.01;
  return [
    [inner, y0],
    [low - cut, y0],
    [low, y0 + cut],
    [high, y1 - cut],
    [high - cut, y1],
    [inner, y1],
  ];
}

/** Bent pipe drawn in the radial (x, y) plane. */
function pipe(from: Point, bend: Point, to: Point, radius: number): Solid {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(from[0], from[1], 0),
    new THREE.Vector3(bend[0], bend[1], 0),
    new THREE.Vector3(to[0], to[1], 0),
  );
  const tube = new THREE.TubeGeometry(curve, 10, radius, 6, false);
  const position = tube.getAttribute('position');
  const normal = tube.getAttribute('normal');
  const solid = emptySolid();
  for (let i = 0; i < position.count; i += 1) {
    solid.positions.push(position.getX(i), position.getY(i), position.getZ(i));
    solid.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
  }
  const index = tube.getIndex();
  if (index) for (let i = 0; i < index.count; i += 1) solid.indices.push(index.getX(i));
  tube.dispose();
  return solid;
}

/**
 * Pose in a radial frame: X points away from the axis at `azimuth`, Y is up and
 * Z is tangential. `tilt` then turns the part around that tangential axis.
 */
function radial(azimuth: number, radius = 0, y = 0, tangential = 0, tilt = 0): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeRotationY(-azimuth)
    .multiply(new THREE.Matrix4().makeTranslation(radius, y, tangential))
    .multiply(new THREE.Matrix4().makeRotationZ(tilt));
}

/** Turns a prism so that its outline faces outwards and its depth is radial. */
function facing(pose: THREE.Matrix4): THREE.Matrix4 {
  return pose.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
}

type Shade = (x: number, y: number, z: number) => number;

/** Merges posed solids into one geometry and bakes their wear into vertex colours. */
class Sculpt {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly random: () => number;
  private readonly shade: Shade;

  constructor(random: () => number, shade: Shade) {
    this.random = random;
    this.shade = shade;
  }

  add(solid: Solid, pose: THREE.Matrix4, tone: THREE.Color): this {
    const offset = this.positions.length / 3;
    const batch = 0.9 + this.random() * 0.16;
    const vector = new THREE.Vector3();
    for (let i = 0; i < solid.positions.length; i += 3) {
      vector.fromArray(solid.positions, i).applyMatrix4(pose);
      this.positions.push(vector.x, vector.y, vector.z);
      const level = batch * this.shade(vector.x, vector.y, vector.z);
      this.colors.push(clamp01(tone.r * level), clamp01(tone.g * level), clamp01(tone.b * level));
      vector.fromArray(solid.normals, i).transformDirection(pose);
      this.normals.push(vector.x, vector.y, vector.z);
    }
    for (const index of solid.indices) this.indices.push(offset + index);
    return this;
  }

  /** Straight chamfered beam between two (radius, y) points of a radial plane. */
  strut(
    azimuth: number,
    from: Point,
    to: Point,
    thickness: number,
    width: number,
    tone: THREE.Color,
  ): this {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const pose = radial(
      azimuth,
      (from[0] + to[0]) / 2,
      (from[1] + to[1]) / 2,
      0,
      Math.atan2(-dx, dy),
    );
    return this.add(block(thickness, Math.hypot(dx, dy), width), pose, tone);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Unit-height beam: base at Y = 0, tip at Y = 1, dimmer towards the tip. */
function beamGeometry(radius: number, tipLevel: number): THREE.BufferGeometry {
  const solid = revolve([[radius, 0], [radius, 0.55], [radius * 0.72, 0.97], [0, 1]], false, 14);
  const colors: number[] = [];
  for (let i = 0; i < solid.positions.length; i += 3) {
    const level = 1 + (tipLevel - 1) * (solid.positions[i + 1] ?? 0);
    colors.push(level, level, level);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(solid.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(solid.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(solid.indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

export function orbitalArray(seed: number): OrbitalArray {
  const random = seededRandom(seed);

  const ceramicTone = new THREE.Color(0xcfc7b6);
  const graphiteTone = new THREE.Color(0x3d4248);
  const sootTone = new THREE.Color(0x24272b);
  const brassTone = new THREE.Color(0xb98a48);
  const chargeColor = new THREE.Color(0x55e0c8);
  const emberColor = new THREE.Color(0xff6a24);
  const white = new THREE.Color(0xffffff);

  const patinaX = random() * TAU;
  const patinaY = random() * TAU;
  const patinaZ = random() * TAU;
  const worn: Shade = (x, y, z) =>
    0.92 +
    0.08 *
      Math.sin(x * 23 + patinaX) *
      Math.sin(y * 19 + patinaY) *
      Math.sin(z * 21 + patinaZ);
  const dusty: Shade = (x, y, z) => worn(x, y, z) * (0.7 + 0.3 * smooth(y / 0.3));
  const scorched: Shade = (x, y, z) => worn(x, y, z) * (1 - 0.45 * smooth((y - 0.95) / 0.2));
  const plain: Shade = () => 1;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const surface = (
    name: string,
    roughness: number,
    metalness: number,
    emissive = new THREE.Color(0x000000),
  ): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({
      name,
      vertexColors: true,
      roughness,
      metalness,
      emissive,
      emissiveIntensity: 0,
    });
    materials.push(material);
    return material;
  };

  const ceramic = surface('orbitalCeramic', 0.62, 0.06);
  const graphite = surface('orbitalGraphite', 0.52, 0.42);
  const brass = surface('orbitalBrass', 0.38, 0.62);
  const vaneMetal = surface('orbitalVaneMetal', 0.44, 0.55, emberColor);
  const railGlow = surface('orbitalRailGlow', 0.4, 0, chargeColor);
  const cellGlow = surface('orbitalCellGlow', 0.4, 0, chargeColor);

  // Fog is off because it would add its own colour along an additive beam.
  const coreMaterial = new THREE.MeshBasicMaterial({
    name: 'orbitalBeamCore',
    color: 0xeafff8,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const traceMaterial = new THREE.MeshBasicMaterial({
    name: 'orbitalBeamTrace',
    color: 0x4fd9c4,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(coreMaterial, traceMaterial);

  const group = new THREE.Group();
  group.name = 'orbitalArray';
  const rig = new THREE.Group();
  rig.name = 'orbitalRig';
  const cradle = new THREE.Group();
  cradle.name = 'orbitalCradle';
  cradle.position.y = PIVOT_Y;
  const barrel = new THREE.Group();
  barrel.name = 'orbitalBarrel';
  const muzzle = new THREE.Object3D();
  muzzle.name = 'orbitalMuzzle';
  muzzle.position.y = MUZZLE_Y;
  group.add(rig);
  rig.add(cradle);
  cradle.add(barrel);
  barrel.add(muzzle);

  const part = (
    name: string,
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    castShadow: boolean,
  ): THREE.Mesh => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  /** Parts that never move inside their parent keep their identity matrix. */
  const fixed = (mesh: THREE.Mesh): void => {
    mesh.matrixAutoUpdate = false;
  };

  // --- Fixed base -----------------------------------------------------------

  const baseCeramic = new Sculpt(random, dusty);
  const baseGraphite = new Sculpt(random, dusty);
  const baseBrass = new Sculpt(random, dusty);
  const cells = new Sculpt(random, plain);

  baseGraphite.add(
    revolve([[0, 0], [0.7, 0], [0.7, 0.025], [0.67, 0.05], [0, 0.05]], false, 36),
    radial(0),
    graphiteTone,
  );
  // Hollow drum: the breech drops into this well during the recoil.
  baseGraphite.add(
    revolve(
      [[0.4, 0.04], [0.4, 0.3], [0.375, 0.36], [0.235, 0.36], [0.235, 0.1], [0, 0.1]],
      false,
      36,
    ),
    radial(0),
    graphiteTone,
  );
  baseBrass.add(ring(0.376, 0.411, 0.298, 0.326, 36), radial(0), brassTone);

  for (const azimuth of LEG_AZIMUTHS) {
    baseGraphite.strut(azimuth, [0.34, 0.34], [0.7, 0.08], 0.12, 0.16, graphiteTone);
    baseGraphite.add(block(0.25, 0.07, 0.22), radial(azimuth, 0.735, 0.035), sootTone);
    baseCeramic.strut(azimuth, [0.424, 0.366], [0.687, 0.176], 0.03, 0.2, ceramicTone);
    baseBrass.strut(azimuth, [0.585, 0.163], [0.614, 0.142], 0.138, 0.176, brassTone);
    for (const side of [-0.07, 0.07]) {
      baseBrass.add(rod(0.018, 0.066, 0.088, 6), radial(azimuth, 0.8, 0, side), brassTone);
    }
  }

  const bus = pipe([0.56, 0.4], [0.47, 0.54], [0.36, 0.355], 0.012);
  for (const bay of BAY_AZIMUTHS) {
    baseCeramic.add(sector(shell(0.395, 0.445, 0.425, 0.08, 0.34), 10, bay, 70 * DEG), radial(0), ceramicTone);
    for (const offset of CELL_OFFSETS) {
      const azimuth = bay + offset;
      baseCeramic.add(rod(0.068, 0.045, 0.365, 16), radial(azimuth, 0.56), ceramicTone);
      baseBrass.add(ring(0.05, 0.075, 0.36, 0.388, 16), radial(azimuth, 0.56), brassTone);
      baseBrass.add(rod(0.05, 0.36, 0.38, 12), radial(azimuth, 0.56), brassTone);
      baseBrass.add(rod(0.028, 0.375, 0.412, 8), radial(azimuth, 0.56), brassTone);
      baseBrass.add(bus, radial(azimuth), brassTone);
      baseGraphite.add(block(0.02, 0.27, 0.046), radial(azimuth, 0.626, 0.21), sootTone);
      cells.add(block(0.014, 0.25, 0.026), radial(azimuth, 0.634, 0.125), graphiteTone);
    }
  }

  // Yoke cheeks and trunnion bosses, on the X axis.
  const cheek: Point[] = [
    [-0.13, 0],
    [0.13, 0],
    [0.13, 0.1],
    [0.075, 0.38],
    [0.035, 0.42],
    [-0.035, 0.42],
    [-0.075, 0.38],
    [-0.13, 0.1],
  ];
  for (const azimuth of [0, Math.PI]) {
    baseGraphite.add(prism(cheek, 0.08), facing(radial(azimuth, 0.285, 0.34)), graphiteTone);
    const axle = radial(azimuth, 0, PIVOT_Y, 0, -Math.PI / 2);
    baseBrass.add(rod(0.06, 0.32, 0.35, 14), axle, brassTone);
    baseBrass.add(rod(0.03, 0.345, 0.366, 6), axle, brassTone);
  }

  // Fixed part of the antenna array: one mast, and a cluster of three whips.
  baseGraphite.add(rod(0.024, 0.1, ANTENNA_Y, 8, 0.018), radial(ANTENNA_AZIMUTH, MAST_RADIUS), graphiteTone);
  baseBrass.add(ring(0.014, 0.034, 0.665, 0.7, 10), radial(ANTENNA_AZIMUTH, MAST_RADIUS), brassTone);
  for (const [side, height] of [[-0.05, 0.92], [0, 1.12], [0.05, 0.84]] as const) {
    const top = height + random() * 0.06;
    const pose = radial(WHIP_AZIMUTH, MAST_RADIUS, 0, side);
    baseGraphite.add(rod(0.011, 0.1, top, 6, 0.006), pose, graphiteTone);
    baseBrass.add(rod(0.017, 0.17, 0.25, 8), pose, brassTone);
  }

  fixed(part('orbitalBaseCeramic', rig, baseCeramic.build(), ceramic, true));
  fixed(part('orbitalBaseGraphite', rig, baseGraphite.build(), graphite, true));
  fixed(part('orbitalBaseBrass', rig, baseBrass.build(), brass, false));
  const cellGauges = part('orbitalCells', rig, cells.build(), cellGlow, false);
  cellGauges.position.y = 0.085;

  // --- Cradle: carries the barrel and its guides ----------------------------

  const cradleGraphite = new Sculpt(random, worn);
  cradleGraphite.add(ring(0.165, 0.215, -0.1, 0.16, 28), radial(0), graphiteTone);
  for (const azimuth of [0, Math.PI]) {
    cradleGraphite.add(rod(0.055, 0.2, 0.29, 14), radial(azimuth, 0, 0, 0, -Math.PI / 2), sootTone);
  }
  for (const azimuth of LEG_AZIMUTHS) {
    // Guide keys engaged in the barrel channels.
    cradleGraphite.add(block(0.035, 0.28, 0.026), radial(azimuth, 0.151, 0.04), brassTone);
  }
  fixed(part('orbitalCradleGraphite', cradle, cradleGraphite.build(), graphite, true));

  // --- Barrel: slides along the cradle axis ---------------------------------

  const barrelCeramic = new Sculpt(random, scorched);
  const barrelGraphite = new Sculpt(random, scorched);
  const barrelBrass = new Sculpt(random, scorched);
  const barrelGlow = new Sculpt(random, plain);

  for (const bay of BAY_AZIMUTHS) {
    barrelCeramic.add(
      sector(shell(0.095, 0.152, 0.142, -0.2, 0.61), 8, bay, 88 * DEG),
      radial(0),
      ceramicTone,
    );
    barrelCeramic.add(
      sector(shell(0.072, 0.122, 0.108, 0.66, 1.085), 8, bay, 88 * DEG),
      radial(0),
      ceramicTone,
    );
    barrelGraphite.add(
      sector(shell(0.082, 0.118, 0.11, 1.11, 1.175), 6, bay, 62 * DEG),
      radial(0),
      graphiteTone,
    );
  }
  barrelGraphite.add(
    revolve(
      [[0, -0.28], [0.17, -0.28], [0.19, -0.26], [0.19, -0.22], [0.16, -0.2], [0, -0.2]],
      false,
      24,
    ),
    radial(0),
    graphiteTone,
  );
  barrelGraphite.add(
    revolve([[0.1, -0.21], [0.1, 0.64], [0.078, 0.68], [0.078, 1.11], [0, 1.11]], false, 20),
    radial(0),
    sootTone,
  );
  // Recessed rails: a brass pair on either side of a luminous conductor.
  for (const azimuth of LEG_AZIMUTHS) {
    for (const side of [-1, 1]) {
      barrelBrass.add(block(0.03, 0.76, 0.013), radial(azimuth, 0.115, 0.24, side * 0.022), brassTone);
      barrelBrass.add(block(0.026, 0.42, 0.011), radial(azimuth, 0.09, 0.89, side * 0.019), brassTone);
    }
    barrelGlow.add(block(0.02, 0.72, 0.016), radial(azimuth, 0.106, 0.25), graphiteTone);
    barrelGlow.add(block(0.018, 0.4, 0.014), radial(azimuth, 0.083, 0.89), graphiteTone);
  }
  barrelGlow.add(rod(0.06, 1.105, 1.126, 16), radial(0), graphiteTone);
  barrelBrass.add(ring(0.09, 0.158, 0.605, 0.665, 28), radial(0), brassTone);
  barrelBrass.add(ring(0.07, 0.13, 0.8, 0.826, 24), radial(0), brassTone);
  barrelBrass.add(ring(0.07, 0.126, 0.93, 0.952, 24), radial(0), brassTone);
  barrelBrass.add(ring(0.065, 0.124, 1.08, 1.115, 24), radial(0), brassTone);
  // Recoil rods: they slide in the wall of the cradle sleeve.
  for (const azimuth of [Math.PI / 2, -Math.PI / 2]) {
    barrelBrass.add(rod(0.013, -0.215, 0.12, 8), radial(azimuth, 0.18), brassTone);
  }

  fixed(part('orbitalBarrelCeramic', barrel, barrelCeramic.build(), ceramic, true));
  fixed(part('orbitalBarrelGraphite', barrel, barrelGraphite.build(), graphite, true));
  fixed(part('orbitalBarrelBrass', barrel, barrelBrass.build(), brass, false));
  fixed(part('orbitalBarrelGlow', barrel, barrelGlow.build(), railGlow, false));

  // --- Cooling vanes: one instanced blade per hinge -------------------------

  const blade = new Sculpt(random, worn);
  const bladeOutline: Point[] = [
    [-0.043, 0],
    [0.043, 0],
    [0.05, 0.12],
    [0.036, 0.44],
    [0.018, 0.48],
    [-0.018, 0.48],
    [-0.036, 0.44],
    [-0.05, 0.12],
  ];
  blade.add(prism(bladeOutline, 0.014), facing(radial(0)), brassTone);
  for (const side of [-0.018, 0.018]) {
    blade.add(block(0.018, 0.34, 0.008), radial(0, 0.014, 0.24, side), graphiteTone);
  }
  blade.add(block(0.03, 0.036, 0.062), radial(0), sootTone);
  const bladeGeometry = blade.build();
  geometries.push(bladeGeometry);

  const vanes = new THREE.InstancedMesh(bladeGeometry, vaneMetal, VANE_COUNT);
  vanes.name = 'orbitalVanes';
  vanes.castShadow = true;
  vanes.receiveShadow = true;
  vanes.matrixAutoUpdate = false;
  vanes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cradle.add(vanes);

  const hingePositions: THREE.Vector3[] = [];
  const hingeTurns: THREE.Quaternion[] = [];
  const instanceTone = new THREE.Color();
  for (let i = 0; i < VANE_COUNT; i += 1) {
    // The 12 degree offset leaves the antenna between two open vanes.
    const azimuth = 12 * DEG + (TAU * i) / VANE_COUNT;
    hingePositions.push(
      new THREE.Vector3(
        Math.cos(azimuth) * VANE_HINGE_RADIUS,
        VANE_HINGE_Y,
        Math.sin(azimuth) * VANE_HINGE_RADIUS,
      ),
    );
    hingeTurns.push(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -azimuth),
    );
    vanes.setColorAt(i, instanceTone.copy(white).multiplyScalar(0.78 + random() * 0.22));
  }

  // --- Moving antenna head --------------------------------------------------

  const antennaHead = new Sculpt(random, worn);
  antennaHead.add(rod(0.014, 0, 0.58, 8, 0.009), radial(0), graphiteTone);
  for (let i = 0; i < 6; i += 1) {
    const half = 0.146 - i * 0.015 + random() * 0.004;
    antennaHead.add(block(half * 2, 0.015, 0.015), radial(0, 0, 0.2 + i * 0.07), brassTone);
  }
  antennaHead.add(block(0.2, 0.15, 0.018), radial(0, 0, 0.09, 0.026), ceramicTone);
  for (const x of [-0.06, 0, 0.06]) {
    for (const y of [0.06, 0.12]) {
      antennaHead.add(block(0.046, 0.046, 0.012), radial(0, x, y, 0.039), sootTone);
    }
  }
  const antenna = part('orbitalAntenna', rig, antennaHead.build(), graphite, true);
  antenna.position.set(
    Math.cos(ANTENNA_AZIMUTH) * MAST_RADIUS,
    ANTENNA_Y,
    Math.sin(ANTENNA_AZIMUTH) * MAST_RADIUS,
  );

  // --- Beam -----------------------------------------------------------------

  const beamTrace = part('orbitalBeamTrace', rig, beamGeometry(0.07, 0.35), traceMaterial, false);
  const beamCore = part('orbitalBeamCore', rig, beamGeometry(0.028, 0.8), coreMaterial, false);
  beamTrace.receiveShadow = false;
  beamCore.receiveShadow = false;

  // --- Animation ------------------------------------------------------------

  const leanPhase = random() * TAU;
  const scanPhase = random() * TAU;
  const antennaYaw = random() * TAU;

  // Reused by every tick, so that a frame allocates nothing.
  const muzzlePoint = new THREE.Vector3();
  const vaneTilt = new THREE.Quaternion();
  const vaneTurn = new THREE.Quaternion();
  const vaneMatrix = new THREE.Matrix4();
  const tangentAxis = new THREE.Vector3(0, 0, 1);
  const unitScale = new THREE.Vector3(1, 1, 1);

  let disposed = false;

  const poseVanes = (deploy: number, phase: number, heat: number, motion: number): void => {
    const rest = VANE_CLOSED + (VANE_OPEN - VANE_CLOSED) * deploy;
    for (let i = 0; i < VANE_COUNT; i += 1) {
      const position = hingePositions[i];
      const turn = hingeTurns[i];
      if (!position || !turn) continue;
      const ripple = 0.02 * deploy * Math.sin(phase * 24 + (i * TAU * 2) / VANE_COUNT);
      const angle = rest + motion * (ripple + 0.03 * heat);
      vaneTilt.setFromAxisAngle(tangentAxis, -angle);
      vaneTurn.copy(turn).multiply(vaneTilt);
      vaneMatrix.compose(position, vaneTurn, unitScale);
      vanes.setMatrixAt(i, vaneMatrix);
    }
    vanes.instanceMatrix.needsUpdate = true;
  };

  const poseBeam = (
    mesh: THREE.Mesh,
    material: THREE.MeshBasicMaterial,
    front: number,
    width: number,
    opacity: number,
  ): void => {
    const base = muzzlePoint.y - BEAM_INSET;
    mesh.position.set(muzzlePoint.x, base, muzzlePoint.z);
    mesh.scale.set(width, Math.max(1e-4, (ORBITAL_ARRAY.beamTop - base) * front), width);
    material.opacity = opacity;
    mesh.visible = front > 0 && opacity > 0.002;
  };

  const tick = (
    seconds: number,
    activation: number,
    shotAge: number,
    reduced: boolean,
  ): void => {
    if (disposed) return;

    const ready = Number.isFinite(activation) ? clamp01(activation) : 0;
    const phase = Number.isFinite(seconds) ? ((seconds % CLOCK_LOOP) / CLOCK_LOOP) * TAU : 0;
    const firing = shotAge >= 0 && shotAge < ORBITAL_ARRAY.shotDuration;
    const age = firing ? shotAge : -1;

    const motion = reduced ? 0 : 1;
    const calm = calmAt(age);
    // Reduced motion switches between two still poses instead of sweeping.
    const deploy = reduced ? (ready >= 0.5 ? 1 : 0) : smooth(ready);
    const heat = reduced ? 0.6 * calm : heatAt(age);

    // Dormant: the barrel slowly searches the sky. Ready: it locks upright.
    const lean = motion * DORMANT_LEAN * (1 - deploy);
    const search = phase * 7 + leanPhase;
    cradle.rotation.set(lean * Math.cos(search), 0, lean * Math.sin(search));
    barrel.position.y = -motion * ORBITAL_ARRAY.recoilTravel * recoilAt(age);
    poseVanes(deploy, phase, heat, motion);

    const scan = 0.5 * Math.sin(phase * 9 + scanPhase) * (1 - 0.75 * deploy);
    antenna.rotation.set(0, antennaYaw + motion * scan, motion * 0.05 * swayAt(age));

    // The gauges show the charge by their height as well as their brightness.
    const charge = ready * (1 - motion * drainAt(age));
    cellGauges.scale.y = Math.max(0.04, charge);
    cellGlow.emissiveIntensity = 0.15 + 1.5 * charge;

    const ember = reduced ? calm : smooth((age - 0.05) / 0.4) * Math.sqrt(heat);
    railGlow.emissive.lerpColors(chargeColor, emberColor, ember);
    railGlow.emissiveIntensity =
      0.12 + 1.2 * ready + 2.4 * heat + motion * 0.1 * ready * Math.sin(phase * 48);
    vaneMetal.emissiveIntensity = 0.35 * heat;

    muzzlePoint
      .set(0, MUZZLE_Y + barrel.position.y, 0)
      .applyQuaternion(cradle.quaternion);
    muzzlePoint.y += PIVOT_Y;

    if (reduced) {
      const front = firing ? 1 : 0;
      poseBeam(beamCore, coreMaterial, front, 1, 0.5 * calm);
      poseBeam(beamTrace, traceMaterial, front, 1, 0.16 * calm);
      return;
    }
    const front = beamFrontAt(age);
    const body = firing ? 1 - smooth((age - 0.36) / 0.46) : 0;
    const left = firing ? 1 - age / ORBITAL_ARRAY.shotDuration : 0;
    poseBeam(beamCore, coreMaterial, front, 0.3 + 0.7 * body, 0.96 * body);
    poseBeam(beamTrace, traceMaterial, front, 1 + 0.5 * smooth(1 - left), 0.36 * left * left);
  };

  // Bounds of the open pose, widened to cover the ripple and the heat flare.
  poseVanes(1, 0, 0, 0);
  vanes.computeBoundingSphere();
  if (vanes.boundingSphere) vanes.boundingSphere.radius += 0.1;
  tick(0, 0, -1, false);

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Detached first: a later render cannot upload the freed buffers again.
    group.remove(rig);
    vanes.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  return { group, tick, dispose };
}
