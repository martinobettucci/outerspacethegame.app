/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import * as THREE from 'three';

/**
 * Survey buoy marking a watch post on the chart.
 *
 * Frame: Y up, chart plane at y = 0, collar datum floating at y = 0.5, and
 * everything inside a 0.9 radius around the Y axis. The heading is local +Z,
 * so `root.rotation.y = Math.atan2(dx, dz)` aims the buoy at a chart offset.
 *
 * `tick` is a pure function of its arguments: nothing is integrated over time,
 * so seeking, pausing or skipping frames always yields the same picture. The
 * caches below only skip redundant writes.
 *
 * Each state has its own lamp pattern, readable without colour or motion:
 *
 *   state    chevrons  stop bar  aerial
 *   waiting  first     off       full turns
 *   clear    all       off       scans either side of the heading
 *   held     none      lit       hunts closely around the heading
 *   posted   all       lit       locked on the heading
 *
 * `progress` (0..1) unfolds the fins and fills the gauge in every state. With
 * `reduced`, the pose no longer depends on time, the fins stay spread and the
 * gauge alone reports progress.
 *
 * Call `disposeWatchMarker(root)` when the marker leaves the chart.
 */

export type WatchState = 'waiting' | 'clear' | 'held' | 'posted';

export interface WatchMarker {
  root: THREE.Group;
  tick: (seconds: number, state: WatchState, progress: number, reduced: boolean) => void;
}

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

const FOOTPRINT_RADIUS = 0.9;
const FLOAT_HEIGHT = 0.5;
const COLLAR_HEIGHT = 0.043;
const HINGE_RADIUS = 0.268;
const PIVOT_HEIGHT = 0.3;
const YOKE_HEIGHT = 0.195;
const DISH_OFFSET = 0.035;
const DISH_FOCUS = 0.1;
const REST_ELEVATION = 0.62;

const BEACON_COUNT = 3;
const CHEVRON_COUNT = 3;
const PIP_COUNT = 40;
const UNLIT = 0.07;

const STATE_COLOURS: Readonly<Record<WatchState, number>> = {
  waiting: 0xffb347,
  clear: 0x4fe0b0,
  held: 0xff5a3c,
  posted: 0x9fd0ff,
};

const SWEEP_LEVELS: Readonly<Record<WatchState, number>> = {
  waiting: 0.26,
  clear: 0.3,
  held: 0.14,
  posted: 0.24,
};

interface LeafSpec {
  readonly length: number;
  readonly rootHalf: number;
  readonly tipHalf: number;
  /** Elevation above the horizontal, in radians, stowed and spread. */
  readonly folded: number;
  readonly spread: number;
}

/** Hub to tip. Stowed leaves zigzag, so each one always runs outwards. */
const LEAVES: readonly LeafSpec[] = [
  { length: 0.23, rootHalf: 0.084, tipHalf: 0.072, folded: 1.361, spread: 0.157 },
  { length: 0.2, rootHalf: 0.072, tipHalf: 0.06, folded: -1.361, spread: 0.07 },
  { length: 0.165, rootHalf: 0.06, tipHalf: 0.048, folded: 1.361, spread: -0.052 },
];

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

/** Clamps to 0..1; NaN becomes 0. */
function clamp01(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0;
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function smooth(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

/** Position within a cycle, 0..1, also valid for negative clocks. */
function phase(clock: number, period: number): number {
  const turns = clock / period;
  return turns - Math.floor(turns);
}

function wave(clock: number, period: number): number {
  return Math.sin(TAU * phase(clock, period));
}

/** Soft-edged flash occupying `width` of a cycle from `start`. */
function flash(cycle: number, start: number, width: number): number {
  const t = (cycle - start) / width;
  if (t <= 0 || t >= 1) return 0;
  const s = Math.sin(Math.PI * t);
  return s * s;
}

function scramble(value: number): number {
  let h = value;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Folds every bit of the seed, so fractional seeds stay distinct. */
function seedKey(seed: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  return scramble(scramble(view.getUint32(0) ^ 0x9e3779b9) ^ view.getUint32(4));
}

/** Repeatable value in 0..1 for one named trait of a seed. */
function trait(key: number, salt: number): number {
  return scramble(key ^ Math.imul(salt + 1, 0x9e3779b1)) / 0x100000000;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

type Point = readonly [x: number, y: number, z: number];
type Ring = readonly [radius: number, height: number];
type Span = readonly [from: number, to: number];

/** Collects rigid pieces sharing a material into one geometry. */
class Part {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];

  add(source: THREE.BufferGeometry, placement: THREE.Matrix4): this {
    const flat = source.index ? source.toNonIndexed() : source;
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const uv = flat.getAttribute('uv');
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(placement);
      n.fromBufferAttribute(normal, i).transformDirection(placement);
      this.push(p.x, p.y, p.z, n.x, n.y, n.z, uv.getX(i), uv.getY(i));
    }
    return this;
  }

  /**
   * Surface of revolution around Y with crisp edges between rings. Listing the
   * rings upwards faces the surface outwards; stepping inwards faces it up.
   */
  turned(profile: readonly Ring[], segments: number): this {
    for (let ring = 1; ring < profile.length; ring++) {
      const lower = profile[ring - 1];
      const upper = profile[ring];
      if (!lower || !upper) continue;
      const [r0, y0] = lower;
      const [r1, y1] = upper;
      const length = Math.hypot(r1 - r0, y1 - y0);
      if (length === 0) continue;
      const nr = (y1 - y0) / length;
      const ny = (r0 - r1) / length;

      const corner = (radius: number, y: number, step: number): void => {
        const angle = (step / segments) * TAU;
        const s = Math.sin(angle);
        const c = Math.cos(angle);
        this.push(radius * s, y, radius * c, nr * s, ny, nr * c, y * 9, step / segments);
      };

      for (let step = 0; step < segments; step++) {
        if (r0 > 0) {
          corner(r0, y0, step);
          corner(r0, y0, step + 1);
          corner(r1, y1, step + 1);
        }
        if (r1 > 0) {
          corner(r0, y0, step);
          corner(r1, y1, step + 1);
          corner(r1, y1, step);
        }
      }
    }
    return this;
  }

  /** Flat plate running along Z whose X span changes from `near` to `far`. */
  plate(z: Span, near: Span, far: Span, y: Span): this {
    const [z0, z1] = z;
    const [y0, y1] = y;
    const [n0, n1] = near;
    const [f0, f1] = far;
    this.quad([f0, y1, z1], [f1, y1, z1], [n1, y1, z0], [n0, y1, z0]);
    this.quad([n0, y0, z0], [n1, y0, z0], [f1, y0, z1], [f0, y0, z1]);
    this.quad([f0, y0, z1], [f1, y0, z1], [f1, y1, z1], [f0, y1, z1]);
    this.quad([n1, y0, z0], [n0, y0, z0], [n0, y1, z0], [n1, y1, z0]);
    this.quad([f1, y0, z1], [n1, y0, z0], [n1, y1, z0], [f1, y1, z1]);
    this.quad([n0, y0, z0], [f0, y0, z1], [f0, y1, z1], [n0, y1, z0]);
    return this;
  }

  rod(from: Point, to: Point, radius: number, segments = 6): this {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const axis = end.clone().sub(start);
    const length = axis.length();
    const placement = new THREE.Matrix4().compose(
      start.add(end).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(UP, axis.divideScalar(length)),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(new THREE.CylinderGeometry(radius, radius, length, segments), placement);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    return geometry;
  }

  /** Counter-clockwise planar quad; the brushed grain runs along Z. */
  private quad(a: Point, b: Point, c: Point, d: Point): void {
    const origin = new THREE.Vector3(...a);
    const n = new THREE.Vector3(...b)
      .sub(origin)
      .cross(new THREE.Vector3(...c).sub(origin))
      .normalize();
    for (const [x, y, z] of [a, b, c, a, c, d]) {
      this.push(x, y, z, n.x, n.y, n.z, x * 9, z * 1.2);
    }
  }

  private push(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
  ): void {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.uvs.push(u, v);
  }
}

/** Placement at a bearing around Y, with local +Z pointing outwards. */
function orbit(bearing: number, radius: number, height: number): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeRotationY(bearing)
    .multiply(new THREE.Matrix4().makeTranslation(0, height, radius));
}

function shift(x: number, y: number, z: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(x, y, z);
}

/** Upward-facing light patch fading through vertex colours, for additive use. */
function lightPatch(
  stops: readonly (readonly [radius: number, level: number])[],
  halfAngle: number,
  segments: number,
  lobe: (across: number) => number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const corner = (radius: number, level: number, step: number): void => {
    const across = (step / segments) * 2 - 1;
    const angle = across * halfAngle;
    const light = level * lobe(across);
    positions.push(radius * Math.sin(angle), 0, radius * Math.cos(angle));
    colours.push(light, light, light);
  };
  for (let ring = 1; ring < stops.length; ring++) {
    const inner = stops[ring - 1];
    const outer = stops[ring];
    if (!inner || !outer) continue;
    for (let step = 0; step < segments; step++) {
      corner(outer[0], outer[1], step);
      corner(outer[0], outer[1], step + 1);
      corner(inner[0], inner[1], step + 1);
      if (inner[0] > 0) {
        corner(outer[0], outer[1], step);
        corner(inner[0], inner[1], step + 1);
        corner(inner[0], inner[1], step);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

function hullGeometry(): THREE.BufferGeometry {
  return new Part()
    .turned(
      [
        [0, -0.34],
        [0.03, -0.34],
        [0.05, -0.3],
        [0.05, -0.24],
        [0.12, -0.2],
        [0.17, -0.15],
        [0.185, -0.13],
        [0.185, 0.085],
        [0.165, 0.1],
        [0.1, 0.115],
        [0.06, 0.115],
        [0.06, 0.13],
        [0, 0.13],
      ],
      36,
    )
    .build();
}

function collarGeometry(): THREE.BufferGeometry {
  return new Part()
    .turned(
      [
        [0.185, 0.015],
        [0.236, 0.015],
        [0.246, 0.025],
        [0.246, 0.037],
        [0.24, 0.04],
        [0.24, 0.046],
        [0.246, 0.049],
        [0.246, 0.06],
        [0.236, 0.07],
        [0.185, 0.07],
      ],
      48,
    )
    .build();
}

/** Fixed bright work: mast, collar bolts, hinge lugs, beacon posts, keel bands. */
function fittingsGeometry(finBearings: readonly number[], bands: number): THREE.BufferGeometry {
  const part = new Part().turned(
    [
      [0.035, 0.13],
      [0.03, 0.175],
      [0.045, 0.18],
      [0.045, YOKE_HEIGHT],
      [0, YOKE_HEIGHT],
    ],
    20,
  );
  const bolt = new THREE.CylinderGeometry(0.006, 0.006, 0.008, 6);
  for (let i = 0; i < 16; i++) part.add(bolt, orbit((i / 16) * TAU, 0.218, 0.073));

  const lug = new THREE.BoxGeometry(0.008, 0.03, 0.044);
  for (const bearing of finBearings) {
    for (const side of [-1, 1]) {
      part.add(lug, orbit(bearing, 0.256, COLLAR_HEIGHT).multiply(shift(side * 0.056, 0, 0)));
    }
  }

  const post = new THREE.CylinderGeometry(0.009, 0.012, 0.05, 8);
  for (let i = 0; i < BEACON_COUNT; i++) part.add(post, orbit(beaconBearing(i), 0.178, 0.1));

  // One to three bands around the keel serve as a serial marking.
  for (let i = 0; i < bands; i++) {
    const y = -0.292 + i * 0.018;
    part.turned(
      [
        [0.05, y],
        [0.054, y],
        [0.054, y + 0.009],
        [0.05, y + 0.009],
      ],
      20,
    );
  }
  return part.build();
}

function leafGeometry({ length, rootHalf, tipHalf }: LeafSpec): THREE.BufferGeometry {
  const z: Span = [0.012, length - 0.012];
  const half = (at: number): number => lerp(rootHalf, tipHalf, at / length);
  const near = half(z[0]);
  const far = half(z[1]);
  const part = new Part()
    .plate(z, [0.008, near], [0.008, far], [-0.004, 0.004])
    .plate(z, [-near, -0.008], [-far, -0.008], [-0.004, 0.004])
    .plate([0.004, length - 0.004], [-0.007, 0.007], [-0.007, 0.007], [-0.008, 0.008]);
  for (const share of [0.2, 0.5, 0.8]) {
    const at = share * length;
    const reach = half(at) - 0.005;
    part.plate([at - 0.004, at + 0.004], [-reach, reach], [-reach, reach], [0.004, 0.0075]);
  }
  return part.build();
}

function hingeGeometry(): THREE.BufferGeometry {
  const part = new Part();
  for (const x of [-0.036, 0, 0.036]) {
    part.rod([x - 0.014, 0, 0], [x + 0.014, 0, 0], 0.011, 8);
  }
  return part.rod([-0.05, 0, 0], [0.05, 0, 0], 0.005, 6).build();
}

/** Two slanted strokes meeting at a blunt tip towards +Z. */
function addChevron(part: Part, centre: number, margin: number, y: Span): void {
  const half = 0.062;
  const stroke = 0.03;
  const z: Span = [centre - 0.035 - margin, centre + 0.035 + margin];
  part.plate(z, [half - stroke - margin, half + margin], [0, stroke + margin], y);
  part.plate(z, [-half - margin, stroke - half + margin], [-stroke - margin, 0], y);
}

function chevronRadius(index: number): number {
  return 0.4 + index * 0.13;
}

function headingBoomGeometry(): THREE.BufferGeometry {
  const part = new Part()
    .plate([0.236, 0.83], [-0.022, 0.022], [-0.013, 0.013], [0.026, 0.037])
    .plate([0.782, 0.823], [-0.083, 0.083], [-0.083, 0.083], [0.036, 0.047]);
  for (let i = 0; i < CHEVRON_COUNT; i++) {
    addChevron(part, chevronRadius(i), 0.007, [0.036, 0.047]);
  }
  return part.build();
}

function yokeGeometry(): THREE.BufferGeometry {
  const part = new Part()
    .turned(
      [
        [0.045, 0],
        [0.045, 0.01],
        [0, 0.01],
      ],
      20,
    )
    .plate([-0.018, 0.018], [-0.068, 0.068], [-0.068, 0.068], [0.004, 0.014]);
  const pivot = PIVOT_HEIGHT - YOKE_HEIGHT;
  for (const side of [-1, 1]) {
    part.add(new THREE.BoxGeometry(0.01, pivot + 0.006, 0.028), shift(side * 0.063, pivot / 2 + 0.009, 0));
    part.rod([side * 0.046, pivot, 0], [side * 0.076, pivot, 0], 0.013, 10);
  }
  return part.build();
}

function dishDepth(radius: number): number {
  return (radius * radius) / (4 * DISH_FOCUS);
}

function dishGeometry(radius: number): THREE.BufferGeometry {
  const steps = 8;
  const profile: Ring[] = [];
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    profile.push([r, dishDepth(r)]);
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    profile.push([r, dishDepth(r) + 0.004]);
  }
  const alongZ = shift(0, 0, DISH_OFFSET).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  return new Part().add(new Part().turned(profile, 36).build(), alongZ).build();
}

/** Elevation hub, counterweight, feed horn and its tripod. */
function feedGeometry(radius: number): THREE.BufferGeometry {
  const focus = DISH_OFFSET + DISH_FOCUS;
  const part = new Part()
    .add(new THREE.BoxGeometry(0.084, 0.04, 0.06), shift(0, 0, 0.008))
    .add(new THREE.BoxGeometry(0.05, 0.046, 0.026), shift(0, 0, -0.036))
    .rod([0, 0, focus - 0.02], [0, 0, focus + 0.01], 0.011, 10);
  const foot = radius * 0.92;
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * TAU + Math.PI / 2;
    part.rod(
      [foot * Math.cos(angle), foot * Math.sin(angle), DISH_OFFSET + dishDepth(foot)],
      [0.008 * Math.cos(angle), 0.008 * Math.sin(angle), focus - 0.012],
      0.0028,
      5,
    );
  }
  return part.build();
}

/** Range ring, twelve bearing ticks and the plumb line up to the keel. */
function chartTrackGeometry(): THREE.BufferGeometry {
  const part = new Part().turned(
    [
      [FOOTPRINT_RADIUS, 0.003],
      [FOOTPRINT_RADIUS - 0.012, 0.003],
    ],
    96,
  );
  const tickMark = new THREE.BoxGeometry(0.005, 0.001, 0.03);
  for (let i = 0; i < 12; i++) part.add(tickMark, orbit((i / 12) * TAU, 0.83, 0.003));
  return part.rod([0, 0.003, 0], [0, 0.13, 0], 0.0025, 5).build();
}

/** Lens dome; `height` is the seat it stands on, `z` its offset along a leaf. */
function domeGeometry(radius: number, height: number, z: number): THREE.BufferGeometry {
  const dome = new Part()
    .turned(
      [
        [radius, 0],
        [radius, radius * 0.75],
        [radius * 0.7, radius * 1.3],
        [0, radius * 1.55],
      ],
      12,
    )
    .build();
  return dome.translate(0, height, z);
}

function beaconBearing(index: number): number {
  return ((index + 0.5) / BEACON_COUNT) * TAU;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/** Generated linear streaks, used as both albedo and roughness variation. */
function brushedGrain(key: number): THREE.DataTexture {
  const width = 64;
  const height = 16;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const streak = trait(key, 1000 + x);
      const fleck = trait(key, 2000 + y * width + x);
      const value = Math.round(196 + streak * 44 + fleck * 15);
      const at = (y * width + x) * 4;
      data[at] = value;
      data[at + 1] = value;
      data[at + 2] = value;
      data[at + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'watch-marker-grain';
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Additive light; black contributes nothing, so no opacity is involved. */
function lightMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------------------
// Lamps
// ---------------------------------------------------------------------------

interface LampBank {
  readonly mesh: THREE.InstancedMesh;
  readonly colours: THREE.InstancedBufferAttribute;
}

function lampBank(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
): LampBank {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  const colours = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  colours.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = colours;
  return { mesh, colours };
}

function light(bank: LampBank, index: number, tint: THREE.Color, level: number): void {
  bank.colours.setXYZ(index, tint.r * level, tint.g * level, tint.b * level);
}

/** Every rhythm stays at or below one flash per second on average. */
function beaconLevel(state: WatchState, index: number, clock: number, reduced: boolean): number {
  switch (state) {
    case 'waiting':
      if (reduced) return index === 0 ? 1 : 0.12;
      return 0.12 + 0.88 * flash(phase(clock - index * 0.9, 2.7), 0, 0.36);
    case 'clear':
      return reduced ? 0.8 : 0.65 + 0.35 * wave(clock, 3.2);
    case 'held': {
      if (reduced) return 1;
      const cycle = phase(clock, 2.4);
      return 0.12 + 0.88 * (flash(cycle, 0, 0.2) + flash(cycle, 0.26, 0.2));
    }
    case 'posted':
      return reduced ? 0.9 : 0.9 + 0.1 * wave(clock, 6);
  }
}

function chevronLevel(state: WatchState, index: number, clock: number, reduced: boolean): number {
  switch (state) {
    case 'waiting':
      return index === 0 ? 0.85 : UNLIT;
    case 'clear':
      return reduced ? 1 : 0.45 + 0.55 * flash(phase(clock - index * 0.32, 1.8), 0, 0.5);
    case 'held':
      return UNLIT;
    case 'posted':
      return 0.95;
  }
}

function stopBarLevel(state: WatchState): number {
  return state === 'held' || state === 'posted' ? 1 : UNLIT;
}

// ---------------------------------------------------------------------------
// Marker
// ---------------------------------------------------------------------------

interface Fin {
  readonly spin: THREE.Matrix4;
  /** Unfolding of this fin, 0..1, rewritten whenever the fins are laid out. */
  open: number;
}

/** Instances that move need fixed bounds covering every pose they can take. */
function coverAllPoses(mesh: THREE.InstancedMesh): void {
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  mesh.boundingBox = new THREE.Box3(
    new THREE.Vector3(-FOOTPRINT_RADIUS, -0.35, -FOOTPRINT_RADIUS),
    new THREE.Vector3(FOOTPRINT_RADIUS, 0.45, FOOTPRINT_RADIUS),
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
}

export function watchMarker(seed: number): WatchMarker {
  const key = seedKey(seed);

  // Seeded traits: enough to tell neighbours apart, never the state or heading.
  const finCount = 5 + Math.floor(trait(key, 0) * 3);
  const ribCount = 20 + 2 * Math.floor(trait(key, 1) * 5);
  const dishRadius = lerp(0.128, 0.148, trait(key, 2));
  const keelBands = 1 + Math.floor(trait(key, 3) * 3);
  const clockOffset = trait(key, 4) * 60;
  const aerialPeriod = lerp(11, 15, trait(key, 5));
  const restBearing = trait(key, 6) * TAU;

  const grain = brushedGrain(key);
  const steel = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb9c1c6).offsetHSL(lerp(-0.02, 0.02, trait(key, 7)), 0, 0),
    metalness: 0.66,
    roughness: 0.6,
    map: grain,
    roughnessMap: grain,
  });
  const copper = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb8683c).offsetHSL(
      lerp(-0.008, 0.012, trait(key, 8)),
      lerp(-0.1, 0.04, trait(key, 9)),
      lerp(-0.05, 0.02, trait(key, 10)),
    ),
    metalness: 0.7,
    roughness: 0.38,
  });
  const paint = new THREE.MeshStandardMaterial({ color: 0x3d464c, metalness: 0.35, roughness: 0.6 });
  const thermalBlack = new THREE.MeshStandardMaterial({
    color: 0x0c0e10,
    metalness: 0.2,
    roughness: 0.82,
  });
  const enamel = new THREE.MeshStandardMaterial({ color: 0xc8cbc2, metalness: 0.15, roughness: 0.55 });
  const lens = new THREE.MeshBasicMaterial({ toneMapped: false });
  const glow = lightMaterial();
  const sweepLight = lightMaterial();
  const chartInk = new THREE.MeshBasicMaterial({
    color: 0x5f7f8c,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const root = new THREE.Group();
  root.name = 'watch-marker';
  const body = new THREE.Group();
  body.name = 'watch-marker-body';
  body.position.y = FLOAT_HEIGHT;
  const azimuth = new THREE.Group();
  azimuth.name = 'aerial-azimuth';
  azimuth.position.y = YOKE_HEIGHT;
  const elevation = new THREE.Group();
  elevation.name = 'aerial-elevation';
  elevation.position.y = PIVOT_HEIGHT - YOKE_HEIGHT;
  root.add(body);
  body.add(azimuth);
  azimuth.add(elevation);

  const mount = (
    parent: THREE.Object3D,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };

  // Fins straddle the heading, leaving bearing 0 free for the boom.
  const bearings = Array.from({ length: finCount }, (_, i) => ((i + 0.5) / finCount) * TAU);
  const fins: readonly Fin[] = bearings.map((bearing) => ({
    spin: new THREE.Matrix4().makeRotationY(bearing),
    open: 0,
  }));

  mount(body, 'hull', hullGeometry(), paint);
  mount(body, 'copper-collar', collarGeometry(), copper);
  mount(body, 'fittings', fittingsGeometry(bearings, keelBands), steel);
  mount(body, 'heading-boom', headingBoomGeometry(), thermalBlack);
  mount(azimuth, 'aerial-yoke', yokeGeometry(), steel);
  mount(elevation, 'aerial-dish', dishGeometry(dishRadius), enamel);
  mount(elevation, 'aerial-feed', feedGeometry(dishRadius), thermalBlack);

  // Tall ribs around the hull, then a low crown on the shoulder.
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 1, 1), thermalBlack, ribCount * 2);
  ribs.name = 'thermal-ribs';
  for (let i = 0; i < ribCount; i++) {
    const bearing = ((i + 0.5) / ribCount) * TAU;
    ribs.setMatrixAt(i, orbit(bearing, 0.204, -0.06).scale(new THREE.Vector3(1, 0.13, 0.048)));
    ribs.setMatrixAt(ribCount + i, orbit(bearing, 0.13, 0.113).scale(new THREE.Vector3(1, 0.026, 0.05)));
  }
  body.add(ribs);

  const leaves = LEAVES.map((spec, index) => {
    const mesh = new THREE.InstancedMesh(leafGeometry(spec), steel, finCount);
    mesh.name = `fin-leaf-${index}`;
    coverAllPoses(mesh);
    body.add(mesh);
    return { spec, mesh };
  });
  const hinges = new THREE.InstancedMesh(hingeGeometry(), thermalBlack, finCount * LEAVES.length);
  hinges.name = 'fin-hinges';
  coverAllPoses(hinges);
  body.add(hinges);

  // Modelled in the outer leaf's frame, so both share the same matrices.
  const outerLength = LEAVES[LEAVES.length - 1]?.length ?? 0;
  const tips = lampBank('fin-tip-lamps', domeGeometry(0.01, 0.007, outerLength - 0.026), lens, finCount);
  coverAllPoses(tips.mesh);
  body.add(tips.mesh);

  const beacons = lampBank('beacons', domeGeometry(0.018, 0, 0), lens, BEACON_COUNT);
  const halos = lampBank(
    'beacon-halos',
    lightPatch(
      [
        [0, 1],
        [0.03, 0.42],
        [0.055, 0.12],
        [0.085, 0],
      ],
      Math.PI,
      24,
      () => 1,
    ),
    glow,
    BEACON_COUNT,
  );
  for (let i = 0; i < BEACON_COUNT; i++) {
    beacons.mesh.setMatrixAt(i, orbit(beaconBearing(i), 0.178, 0.125));
    halos.mesh.setMatrixAt(i, orbit(beaconBearing(i), 0.178, 0.142));
  }
  body.add(beacons.mesh, halos.mesh);

  const chevronPart = new Part();
  addChevron(chevronPart, 0, 0, [0.046, 0.053]);
  const chevrons = lampBank('heading-chevrons', chevronPart.build(), lens, CHEVRON_COUNT);
  for (let i = 0; i < CHEVRON_COUNT; i++) {
    chevrons.mesh.setMatrixAt(i, shift(0, 0, chevronRadius(i)));
  }
  const stopBar = lampBank(
    'heading-stop-bar',
    new Part().plate([0.79, 0.815], [-0.075, 0.075], [-0.075, 0.075], [0.046, 0.053]).build(),
    lens,
    1,
  );
  stopBar.mesh.setMatrixAt(0, new THREE.Matrix4());
  body.add(chevrons.mesh, stopBar.mesh);

  mount(root, 'chart-track', chartTrackGeometry(), chartInk);
  const sweep = mount(
    root,
    'aerial-sweep',
    lightPatch(
      [
        [0.1, 0],
        [0.26, 1],
        [0.6, 0.6],
        [0.84, 0],
      ],
      0.46,
      24,
      (across) => Math.cos((across * Math.PI) / 2) ** 2,
    ),
    sweepLight,
  );
  sweep.position.y = 0.009;

  // The gauge fills clockwise as seen from above, starting at the heading.
  const pips = lampBank('progress-pips', new THREE.BoxGeometry(0.07, 0.003, 0.014), lens, PIP_COUNT);
  for (let i = 0; i < PIP_COUNT; i++) {
    pips.mesh.setMatrixAt(i, orbit(-((i + 0.5) / PIP_COUNT) * TAU, 0.862, 0.005));
  }
  root.add(pips.mesh);

  const tints: Readonly<Record<WatchState, THREE.Color>> = {
    waiting: new THREE.Color(STATE_COLOURS.waiting),
    clear: new THREE.Color(STATE_COLOURS.clear),
    held: new THREE.Color(STATE_COLOURS.held),
    posted: new THREE.Color(STATE_COLOURS.posted),
  };
  const scratch = new THREE.Matrix4();

  const layFins = (deployed: number): void => {
    const stagger = 0.35;
    for (let i = 0; i < fins.length; i++) {
      const fin = fins[i];
      if (!fin) continue;
      fin.open = clamp01(deployed * (1 + stagger) - (stagger * i) / (fins.length - 1));
      let reach = HINGE_RADIUS;
      let height = COLLAR_HEIGHT;
      for (let k = 0; k < leaves.length; k++) {
        const leaf = leaves[k];
        if (!leaf) continue;
        const { spec, mesh } = leaf;
        // The root leaf leads; outer leaves follow it into line.
        const lift = lerp(spec.folded, spec.spread, smooth(fin.open * 1.4 - k * 0.2));
        scratch.makeRotationX(-lift).setPosition(0, height, reach).premultiply(fin.spin);
        mesh.setMatrixAt(i, scratch);
        if (k === leaves.length - 1) tips.mesh.setMatrixAt(i, scratch);
        scratch.makeTranslation(0, height, reach).premultiply(fin.spin);
        hinges.setMatrixAt(i * leaves.length + k, scratch);
        reach += Math.cos(lift) * spec.length;
        height += Math.sin(lift) * spec.length;
      }
    }
    for (let k = 0; k < leaves.length; k++) {
      const leaf = leaves[k];
      if (leaf) leaf.mesh.instanceMatrix.needsUpdate = true;
    }
    tips.mesh.instanceMatrix.needsUpdate = true;
    hinges.instanceMatrix.needsUpdate = true;
  };

  /** Lamps that depend on state and progress but not on the clock. */
  const paintGauges = (state: WatchState, done: number): void => {
    const tint = tints[state];
    for (let i = 0; i < PIP_COUNT; i++) {
      light(pips, i, tint, lerp(UNLIT, 0.9, clamp01(done * PIP_COUNT - i)));
    }
    for (let i = 0; i < fins.length; i++) {
      light(tips, i, tint, lerp(UNLIT, 0.8, fins[i]?.open ?? 0));
    }
    light(stopBar, 0, tint, stopBarLevel(state));
    pips.colours.needsUpdate = true;
    tips.colours.needsUpdate = true;
    stopBar.colours.needsUpdate = true;
  };

  let laidDeployment = -1;
  let paintedState: WatchState | null = null;
  let paintedProgress = -1;

  const tick: WatchMarker['tick'] = (seconds, state, progress, reduced) => {
    const clock = (Number.isFinite(seconds) ? seconds : 0) + clockOffset;
    const done = clamp01(progress);
    const deployment = reduced ? 1 : done;
    const tint = tints[state];

    const finsMoved = deployment !== laidDeployment;
    if (finsMoved) {
      layFins(deployment);
      laidDeployment = deployment;
    }
    if (finsMoved || state !== paintedState || done !== paintedProgress) {
      paintGauges(state, done);
      paintedState = state;
      paintedProgress = done;
    }

    for (let i = 0; i < BEACON_COUNT; i++) {
      const level = beaconLevel(state, i, clock, reduced);
      light(beacons, i, tint, level);
      light(halos, i, tint, level * 0.55);
    }
    for (let i = 0; i < CHEVRON_COUNT; i++) {
      light(chevrons, i, tint, chevronLevel(state, i, clock, reduced));
    }
    beacons.colours.needsUpdate = true;
    halos.colours.needsUpdate = true;
    chevrons.colours.needsUpdate = true;

    let bearing = 0;
    let lift = REST_ELEVATION;
    let beam = SWEEP_LEVELS[state];
    if (reduced) {
      if (state === 'waiting') bearing = restBearing;
    } else {
      switch (state) {
        case 'waiting':
          bearing = phase(clock, aerialPeriod) * TAU;
          lift += 0.1 * wave(clock, 7.7);
          break;
        case 'clear':
          bearing = 0.95 * wave(clock, 9);
          lift += 0.05 * wave(clock, 4.5);
          break;
        case 'held':
          bearing = 0.2 * wave(clock, 6);
          break;
        case 'posted':
          beam *= 1 + 0.15 * wave(clock, 6);
          break;
      }
    }
    azimuth.rotation.y = bearing;
    elevation.rotation.x = -lift;
    sweep.rotation.y = bearing;
    sweepLight.color.copy(tint).multiplyScalar(beam);

    // Station keeping: a slow heave with a barely perceptible lean.
    const sway = reduced ? 0 : 1;
    body.position.y = FLOAT_HEIGHT + sway * 0.008 * wave(clock, 7.3);
    body.rotation.x = sway * 0.01 * wave(clock, 9.1);
    body.rotation.z = sway * 0.01 * wave(clock, 11.3);
  };

  tick(0, 'waiting', 0, false);
  return { root, tick };
}

/**
 * Detaches a marker and releases its GPU resources. Each marker owns all of
 * its geometries, materials and textures, so siblings are unaffected. Drop the
 * marker afterwards and stop calling its `tick`.
 */
export function disposeWatchMarker(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.removeFromParent();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh) object.dispose();
    geometries.add(object.geometry as THREE.BufferGeometry);
    const used = object.material as THREE.Material | THREE.Material[];
    for (const material of Array.isArray(used) ? used : [used]) {
      materials.add(material);
      if (material instanceof THREE.MeshStandardMaterial) {
        if (material.map) textures.add(material.map);
        if (material.roughnessMap) textures.add(material.roughnessMap);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
