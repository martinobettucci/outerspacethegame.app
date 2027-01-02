/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import * as THREE from 'three';

/**
 * Dry-dock inspection pedestal: a static hex deck, a slewing instrument ring
 * carried by perimeter rollers, retractable supports and two low jib cranes.
 *
 * Conventions: y is up, azimuth 0 points to +z and grows towards +x, so a
 * rotation of `a` around y carries local +z onto azimuth `a`. Plan outlines are
 * listed by growing azimuth, which makes their upper face point to +y.
 */

export type PlinthMode = 'free' | 'packing' | 'sealed';

export interface InspectionPlinth {
  readonly group: THREE.Group;
  /**
   * Advances and poses the pedestal. `progress` (0..1) only matters while
   * packing. With `reduced`, no part rotates and no light varies with time.
   */
  tick(timeInSeconds: number, progress: number, mode: PlinthMode, reduced: boolean): void;
  /** Releases every GPU resource and detaches the group. Safe to call twice. */
  dispose(): void;
}

export interface PlanPoint {
  readonly x: number;
  readonly z: number;
}

export type DeckZone = 'core' | 'middle' | 'rim';

export interface DeckSegment {
  /** Axial coordinates of the lattice cell this plate is cut from. */
  readonly q: number;
  readonly r: number;
  readonly zone: DeckZone;
  /** Centre of the lattice cell, not of the trimmed plate. */
  readonly centre: PlanPoint;
  /** Convex plate outline, by growing azimuth. */
  readonly outline: readonly PlanPoint[];
}

/** Physical envelope guaranteed in every state. */
export const PLINTH_LIMITS = {
  radius: 1.48,
  bottom: -0.27,
  deckCeiling: 0,
  craneCeiling: 0.02,
  supportCeiling: 0.1,
  supportRadius: 0.75,
} as const;

/** Circumradius of a lattice cell; plates are cut slightly smaller. */
export const HEX_PITCH = 0.11;

/** Hex-plated areas. `inner` is a tangent cut, `outer` a circular one. */
export const DECK_ZONES: readonly {
  readonly zone: DeckZone;
  readonly inner: number;
  readonly outer: number;
}[] = [
  { zone: 'core', inner: 0, outer: 0.35 },
  { zone: 'middle', inner: 0.436, outer: 0.642 },
  { zone: 'rim', inner: 0.858, outer: 1.07 },
];

const TAU = Math.PI * 2;

/** The composition faces the inspection camera at (3.4, 3.8, 5.6). */
const CAMERA_AZIMUTH = Math.atan2(3.4, 5.6);

const HEX_JOINT = 0.005;
const MIN_PLATE_AREA = 0.0009;
const CIRCLE_CUTS = 96;

const APRON_Y = -0.206;
const PLATE_TOP = -0.045;
const RUBBER_TOP = -0.05;
const SUBSTRATE_TOP = -0.075;

const SUPPORT = { count: 12, retracted: -0.03, extended: 0.095, lag: 0.4 } as const;
const BRACKET_COUNT = 12;
const LAMP = { lanes: 12, perLane: 4, outerRadius: 1.025, spacing: 0.04 } as const;
const METER = { columns: 32, rows: 4, halfArc: (26 * Math.PI) / 180, radius: 1.345, pitch: 0.022 } as const;
const ROLLER = { count: 36, radius: 0.032, axisY: -0.165 } as const;
const RING_MEAN_RADIUS = 1.195;
/** Rolling without slip between the ring's mean radius and the rollers. */
const ROLLER_RATIO = RING_MEAN_RADIUS / ROLLER.radius;
/** Crane angles are measured from the tangent, turning towards the centre. */
const CRANE = { radius: 1.375, parked: 0.16, working: 1.3, sway: 0.03 } as const;
const TROLLEY = { home: 0.13, travel: 0.22 } as const;

const RING_SPEED = { free: 0.035, packing: 0.1, sealed: 0 } as const;
/** Longest step integrated at once, so a suspended tab never causes a jump. */
const MAX_STEP = 0.1;
const PULSES_PER_SECOND = 0.8;
const BREATHS_PER_SECOND = 0.12;

/* ------------------------------------------------------------------ */
/* Scalars and seeded finish                                           */
/* ------------------------------------------------------------------ */

/** Clamps to 0..1; NaN becomes 0. */
function clamp01(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0;
}

function smooth(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function damp(current: number, target: number, rate: number, step: number): number {
  return target + (current - target) * Math.exp(-rate * step);
}

/** Cranes work through the middle of the packing and are parked at both ends. */
function craneEngagement(progress: number): number {
  return smooth(progress / 0.2) * (1 - smooth((progress - 0.8) / 0.2));
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let h = Math.imul(state ^ (state >>> 15), state | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
}

type WearField = (x: number, z: number) => number;

/** Smooth seeded value noise turned into a brightness multiplier around 1. */
function createWear(seed: number, strength: number): WearField {
  const key = seed >>> 0;
  const lattice = (ix: number, iz: number): number => {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ key;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x: number, z: number): number => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const tx = smooth(x - ix);
    const tz = smooth(z - iz);
    const near = lattice(ix, iz) * (1 - tx) + lattice(ix + 1, iz) * tx;
    const far = lattice(ix, iz + 1) * (1 - tx) + lattice(ix + 1, iz + 1) * tx;
    return near * (1 - tz) + far * tz;
  };
  return (x, z) => 1 + strength * (noise(x * 5, z * 5) * 1.3 + noise(x * 21, z * 21) * 0.7 - 1);
}

/* ------------------------------------------------------------------ */
/* Plan outlines and deck tessellation                                 */
/* ------------------------------------------------------------------ */

function regularOutline(sides: number, radius: number, alternate = radius): PlanPoint[] {
  return Array.from({ length: sides }, (_, i) => {
    const azimuth = (i / sides) * TAU;
    const reach = i % 2 === 0 ? radius : alternate;
    return { x: Math.sin(azimuth) * reach, z: Math.cos(azimuth) * reach };
  });
}

function rectOutline(width: number, depth: number, x = 0, z = 0): PlanPoint[] {
  const w = width / 2;
  const d = depth / 2;
  return [
    { x: x - w, z: z + d },
    { x: x + w, z: z + d },
    { x: x + w, z: z - d },
    { x: x - w, z: z - d },
  ];
}

function forEachEdge(
  outline: readonly PlanPoint[],
  visit: (from: PlanPoint, to: PlanPoint) => void,
): void {
  outline.forEach((from, i) => {
    const to = outline[(i + 1) % outline.length];
    if (to) visit(from, to);
  });
}

/** Area (positive for the module's winding) and centroid of an outline. */
function measureOutline(outline: readonly PlanPoint[]): { area: number; centroid: PlanPoint } {
  let twice = 0;
  let x = 0;
  let z = 0;
  forEachEdge(outline, (from, to) => {
    const cross = from.z * to.x - from.x * to.z;
    twice += cross;
    x += (from.x + to.x) * cross;
    z += (from.z + to.z) * cross;
  });
  if (Math.abs(twice) < 1e-12) return { area: 0, centroid: { x: 0, z: 0 } };
  return { area: twice / 2, centroid: { x: x / (3 * twice), z: z / (3 * twice) } };
}

/** Keeps the part of a convex outline where `nx·x + nz·z <= distance`. */
function clipOutline(
  outline: readonly PlanPoint[],
  nx: number,
  nz: number,
  distance: number,
): PlanPoint[] {
  const kept: PlanPoint[] = [];
  forEachEdge(outline, (from, to) => {
    const a = nx * from.x + nz * from.z - distance;
    const b = nx * to.x + nz * to.z - distance;
    if (a <= 0) kept.push(from);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = a / (a - b);
      kept.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
    }
  });
  return kept;
}

function withoutShortEdges(outline: readonly PlanPoint[]): PlanPoint[] {
  const kept: PlanPoint[] = [];
  forEachEdge(outline, (from, to) => {
    if (Math.hypot(to.x - from.x, to.z - from.z) > 1e-3) kept.push(from);
  });
  return kept;
}

/**
 * Cuts a camera-aligned hexagonal lattice into the three plated zones. Inner
 * borders are cut along the tangent facing each cell, which keeps every plate
 * convex; the retaining lips hide the small wedge left at the ends of the cut.
 */
export function createDeckTessellation(): DeckSegment[] {
  const segments: DeckSegment[] = [];
  const deckRadius = Math.max(...DECK_ZONES.map(({ outer }) => outer));
  const rows = Math.ceil(deckRadius / (HEX_PITCH * 1.5)) + 1;
  const columns = rows + Math.ceil(rows / 2);
  const sin = Math.sin(CAMERA_AZIMUTH);
  const cos = Math.cos(CAMERA_AZIMUTH);

  for (let r = -rows; r <= rows; r += 1) {
    for (let q = -columns; q <= columns; q += 1) {
      const latticeX = Math.sqrt(3) * HEX_PITCH * (q + r / 2);
      const latticeZ = 1.5 * HEX_PITCH * r;
      if (Math.hypot(latticeX, latticeZ) > deckRadius + HEX_PITCH) continue;

      const centre = {
        x: latticeX * cos + latticeZ * sin,
        z: latticeZ * cos - latticeX * sin,
      };
      const facing = Math.atan2(centre.x, centre.z);
      const cell = Array.from({ length: 6 }, (_, k) => {
        const azimuth = CAMERA_AZIMUTH + (k * TAU) / 6;
        return {
          x: centre.x + Math.sin(azimuth) * (HEX_PITCH - HEX_JOINT),
          z: centre.z + Math.cos(azimuth) * (HEX_PITCH - HEX_JOINT),
        };
      });

      for (const { zone, inner, outer } of DECK_ZONES) {
        let outline: PlanPoint[] = cell;
        if (inner > 0) {
          outline = clipOutline(outline, -Math.sin(facing), -Math.cos(facing), -inner);
        }
        for (let k = 0; k < CIRCLE_CUTS && outline.length > 2; k += 1) {
          const azimuth = (k / CIRCLE_CUTS) * TAU;
          outline = clipOutline(outline, Math.sin(azimuth), Math.cos(azimuth), outer);
        }
        outline = withoutShortEdges(outline);
        if (outline.length < 3 || measureOutline(outline).area < MIN_PLATE_AREA) continue;
        segments.push({ q, r, zone, centre, outline });
      }
    }
  }
  return segments;
}

/* ------------------------------------------------------------------ */
/* Geometry batching                                                   */
/* ------------------------------------------------------------------ */

interface Finish {
  readonly face: THREE.Color;
  /** Colour of chamfers, where paint wears off first. */
  readonly edge: THREE.Color;
}

const finish = (face: number, edge: number): Finish => ({
  face: new THREE.Color(face),
  edge: new THREE.Color(edge),
});

const BLUE_STEEL = finish(0x587895, 0xa3b4c1);
const HULL_STEEL = finish(0x354a60, 0x7d92a4);
const BARE_STEEL = finish(0xa9b2ba, 0xd8dee2);
const DARK_STEEL = finish(0x59636d, 0x99a4ad);
const RUBBER = finish(0x14171a, 0x23282d);
const ORANGE = finish(0xd9661a, 0xf0a566);
const ENAMEL = finish(0xd6dcdd, 0xd6dcdd);

/** Accumulates rigidly placed, vertex-coloured surfaces into one geometry. */
class SurfaceBatch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly wear: WearField;
  private frame = new THREE.Matrix4();
  private readonly point = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();

  constructor(wear: WearField = () => 1) {
    this.wear = wear;
  }

  /** Draws in a local rigid frame, then restores the previous one. */
  within(frame: THREE.Matrix4, draw: () => void): void {
    const previous = this.frame;
    this.frame = previous.clone().multiply(frame);
    draw();
    this.frame = previous;
  }

  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    color: THREE.Color,
  ): number {
    const index = this.positions.length / 3;
    const point = this.point.set(x, y, z).applyMatrix4(this.frame);
    const normal = this.normal.set(nx, ny, nz).transformDirection(this.frame);
    const wear = this.wear(point.x, point.z);
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r * wear, color.g * wear, color.b * wear);
    return index;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** Vertical or sloped facet over a plan edge, facing out of the outline. */
  facet(
    lowFrom: PlanPoint,
    lowTo: PlanPoint,
    low: number,
    highFrom: PlanPoint,
    highTo: PlanPoint,
    high: number,
    color: THREE.Color,
  ): void {
    const edge = new THREE.Vector3(lowTo.x - lowFrom.x, 0, lowTo.z - lowFrom.z);
    const rise = new THREE.Vector3(highTo.x - lowFrom.x, high - low, highTo.z - lowFrom.z);
    const n = edge.cross(rise).normalize();
    const a = this.vertex(lowFrom.x, low, lowFrom.z, n.x, n.y, n.z, color);
    const b = this.vertex(lowTo.x, low, lowTo.z, n.x, n.y, n.z, color);
    const c = this.vertex(highTo.x, high, highTo.z, n.x, n.y, n.z, color);
    const d = this.vertex(highFrom.x, high, highFrom.z, n.x, n.y, n.z, color);
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** Paint-thin horizontal marking; the outline must be convex. */
  marking(outline: readonly PlanPoint[], y: number, color: THREE.Color): void {
    const rim = outline.map(({ x, z }) => this.vertex(x, y, z, 0, 1, 0, color));
    this.fan(rim, false);
  }

  fan(rim: readonly number[], reversed: boolean): void {
    const hub = rim[0];
    if (hub === undefined) return;
    for (let i = 1; i < rim.length - 1; i += 1) {
      const from = rim[i];
      const to = rim[i + 1];
      if (from === undefined || to === undefined) continue;
      if (reversed) this.triangle(hub, to, from);
      else this.triangle(hub, from, to);
    }
  }

  /** Copies a Three.js primitive; the source is never uploaded to the GPU. */
  solid(source: THREE.BufferGeometry, color: THREE.Color): void {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const base = this.positions.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      this.vertex(
        position.getX(i),
        position.getY(i),
        position.getZ(i),
        normal.getX(i),
        normal.getY(i),
        normal.getZ(i),
        color,
      );
    }
    const index = source.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) {
      this.indices.push(base + (index ? index.getX(i) : i));
    }
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

interface PlateShape {
  readonly bottom: number;
  readonly top: number;
  readonly chamfer: number;
  /** Concentric rows of the upper face; more rows carry finer wear. */
  readonly rows?: number;
  readonly maxEdge?: number;
}

/**
 * Chamfered prism. The chamfer pulls each corner towards the centroid, so any
 * outline that is star-shaped around it stays valid, slivers and flutes included.
 */
function addPlate(
  batch: SurfaceBatch,
  outline: readonly PlanPoint[],
  shape: PlateShape,
  { face, edge }: Finish,
): void {
  const { bottom, top, chamfer, rows = 1, maxEdge = Infinity } = shape;
  const { centroid } = measureOutline(outline);
  const rim: PlanPoint[] = [];
  forEachEdge(outline, (from, to) => {
    const parts = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / maxEdge));
    for (let i = 0; i < parts; i += 1) {
      const t = i / parts;
      rim.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
    }
  });
  const inset = (point: PlanPoint): PlanPoint => {
    const dx = centroid.x - point.x;
    const dz = centroid.z - point.z;
    const pull = Math.min((chamfer * 1.2) / Math.hypot(dx, dz), 0.45);
    return { x: point.x + dx * pull, z: point.z + dz * pull };
  };

  const crown = rim.map(inset);
  const rubbed = face.clone().lerp(edge, 0.22);
  const hub = batch.vertex(centroid.x, top, centroid.z, 0, 1, 0, face);
  let previous: number[] = [];
  for (let row = 1; row <= rows; row += 1) {
    const t = row / rows;
    const color = row === rows ? rubbed : face;
    const current = crown.map((point) =>
      batch.vertex(
        centroid.x + (point.x - centroid.x) * t,
        top,
        centroid.z + (point.z - centroid.z) * t,
        0,
        1,
        0,
        color,
      ),
    );
    current.forEach((from, i) => {
      const next = (i + 1) % current.length;
      const to = current[next];
      if (to === undefined) return;
      const innerFrom = previous[i];
      const innerTo = previous[next];
      if (innerFrom === undefined || innerTo === undefined) {
        batch.triangle(hub, from, to);
      } else {
        batch.triangle(innerFrom, from, to);
        batch.triangle(innerFrom, to, innerTo);
      }
    });
    previous = current;
  }

  forEachEdge(rim, (from, to) => {
    batch.facet(from, to, top - chamfer, inset(from), inset(to), top, edge);
    batch.facet(from, to, bottom, from, to, top - chamfer, face);
  });

  const under = batch.vertex(centroid.x, bottom, centroid.z, 0, -1, 0, face);
  const base = rim.map(({ x, z }) => batch.vertex(x, bottom, z, 0, -1, 0, face));
  base.forEach((from, i) => {
    const to = base[(i + 1) % base.length];
    if (to !== undefined) batch.triangle(under, to, from);
  });
}

type ProfilePoint = readonly [radius: number, y: number];

/**
 * Revolves a profile listed from the lower outer edge up and inwards. Profile
 * corners stay crisp and diagonal steps take the worn edge colour. Partial arcs
 * receive end caps and therefore need a convex profile.
 */
function addRevolution(
  batch: SurfaceBatch,
  profile: readonly ProfilePoint[],
  segments: number,
  { face, edge }: Finish,
  start = 0,
  sweep = TAU,
): void {
  for (let i = 0; i < profile.length - 1; i += 1) {
    const from = profile[i];
    const to = profile[i + 1];
    if (!from || !to) continue;
    const [r0, y0] = from;
    const [r1, y1] = to;
    const dr = r1 - r0;
    const dy = y1 - y0;
    const length = Math.hypot(dr, dy);
    const outward = dy / length;
    const upward = -dr / length;
    const color = dr !== 0 && dy !== 0 ? edge : face;
    let lastLow = -1;
    let lastHigh = -1;
    for (let s = 0; s <= segments; s += 1) {
      const azimuth = start + (s / segments) * sweep;
      const sin = Math.sin(azimuth);
      const cos = Math.cos(azimuth);
      const nx = sin * outward;
      const nz = cos * outward;
      const low = batch.vertex(sin * r0, y0, cos * r0, nx, upward, nz, color);
      const high = batch.vertex(sin * r1, y1, cos * r1, nx, upward, nz, color);
      if (s > 0) {
        batch.triangle(lastLow, low, high);
        batch.triangle(lastLow, high, lastHigh);
      }
      lastLow = low;
      lastHigh = high;
    }
  }

  if (sweep >= TAU) return;
  for (const [azimuth, side] of [
    [start, -1],
    [start + sweep, 1],
  ] as const) {
    const sin = Math.sin(azimuth);
    const cos = Math.cos(azimuth);
    const rim = profile.map(([r, y]) =>
      batch.vertex(sin * r, y, cos * r, cos * side, 0, -sin * side, face),
    );
    batch.fan(rim, side === 1);
  }
}

type Hole = readonly [x: number, y: number, radius: number];

/** Bevelled plate in the xy plane (y from 0 to `length`) with real, countersunk holes. */
function perforatedPlate(
  width: number,
  length: number,
  thickness: number,
  corner: number,
  holes: readonly Hole[],
): THREE.BufferGeometry {
  const w = width / 2;
  const shape = new THREE.Shape([
    new THREE.Vector2(-w + corner, 0),
    new THREE.Vector2(w - corner, 0),
    new THREE.Vector2(w, corner),
    new THREE.Vector2(w, length - corner),
    new THREE.Vector2(w - corner, length),
    new THREE.Vector2(-w + corner, length),
    new THREE.Vector2(-w, length - corner),
    new THREE.Vector2(-w, corner),
  ]);
  for (const [x, y, radius] of holes) {
    const rim = Array.from({ length: 16 }, (_, i) => {
      const angle = -(i / 16) * TAU;
      return new THREE.Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    });
    shape.holes.push(new THREE.Path(rim));
  }
  const bevel = 0.0015;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    steps: 1,
  });
  geometry.translate(0, 0, bevel);
  return geometry;
}

const turned = (azimuth: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(azimuth);

const turnedAt = (azimuth: number, radius: number): THREE.Matrix4 =>
  turned(azimuth).setPosition(Math.sin(azimuth) * radius, 0, Math.cos(azimuth) * radius);

const supportAzimuth = (i: number): number => CAMERA_AZIMUTH + ((i + 0.5) / SUPPORT.count) * TAU;
const bracketAzimuth = (i: number): number => CAMERA_AZIMUTH + (i / BRACKET_COUNT) * TAU;
const rollerAzimuth = (i: number): number => CAMERA_AZIMUTH + ((i + 0.5) / ROLLER.count) * TAU;
/** Crane 0 stands to the right of the camera axis, crane 1 to its left. */
const craneSide = (i: number): number => (i === 0 ? 1 : -1);
const craneAzimuth = (i: number): number => CAMERA_AZIMUTH + (craneSide(i) * Math.PI) / 2;

/* ------------------------------------------------------------------ */
/* Static structure                                                    */
/* ------------------------------------------------------------------ */

function buildHull(seed: number): THREE.BufferGeometry {
  const batch = new SurfaceBatch(createWear(seed ^ 0x51ed, 0.16));
  addRevolution(
    batch,
    [
      [0, -0.27],
      [1.448, -0.27],
      [1.47, -0.252],
      [1.47, -0.226],
      [1.452, APRON_Y],
      [1.1, APRON_Y],
      [1.1, -0.056],
      [1.05, -0.056],
    ],
    144,
    HULL_STEEL,
  );
  return batch.build();
}

function buildDeck(seed: number): THREE.BufferGeometry {
  const random = createRandom(seed);
  const batch = new SurfaceBatch(createWear(seed, 0.22));
  for (const { outline } of createDeckTessellation()) {
    const tone = 0.93 + random() * 0.14;
    const rubbed = random();
    const face = BLUE_STEEL.face
      .clone()
      .lerp(BLUE_STEEL.edge, rubbed * rubbed * 0.24)
      .multiplyScalar(tone);
    addPlate(
      batch,
      outline,
      { bottom: -0.078, top: PLATE_TOP, chamfer: 0.004, rows: 3, maxEdge: 0.04 },
      { face, edge: BLUE_STEEL.edge },
    );
  }
  return batch.build();
}

function buildRubber(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addRevolution(batch, [[1.09, SUBSTRATE_TOP], [0, SUBSTRATE_TOP]], 96, RUBBER);
  for (const [inner, outer] of [
    [0.352, 0.436],
    [0.64, 0.862],
  ] as const) {
    addRevolution(
      batch,
      [
        [outer, SUBSTRATE_TOP],
        [outer, RUBBER_TOP],
        [inner, RUBBER_TOP],
        [inner, SUBSTRATE_TOP],
      ],
      128,
      RUBBER,
    );
  }
  for (let i = 0; i < LAMP.lanes; i += 1) {
    batch.within(turned(supportAzimuth(i)), () => {
      addPlate(
        batch,
        rectOutline(0.026, 0.16, 0, 0.965),
        { bottom: RUBBER_TOP, top: -0.0412, chamfer: 0.002 },
        RUBBER,
      );
    });
  }
  const halfArc = (27 * Math.PI) / 180;
  addRevolution(
    batch,
    [
      [1.424, -0.184],
      [1.424, -0.1808],
      [1.332, -0.1808],
      [1.332, -0.184],
    ],
    48,
    RUBBER,
    CAMERA_AZIMUTH - halfArc,
    halfArc * 2,
  );
  return batch.build();
}

function addBolt(batch: SurfaceBatch, x: number, z: number, radius: number, from: number, to: number): void {
  batch.within(new THREE.Matrix4().makeTranslation(x, 0, z), () => {
    addPlate(batch, regularOutline(6, radius), { bottom: from, top: to, chamfer: radius * 0.18 }, BARE_STEEL);
  });
}

const BRACKET_BOLTS: readonly Hole[] = [
  [-0.042, 0.03, 0.0095],
  [0.042, 0.03, 0.0095],
  [-0.042, 0.084, 0.0095],
  [0.042, 0.084, 0.0095],
];
const BRACKET_FACE = 1.1165;

function buildMachinedParts(seed: number): THREE.BufferGeometry {
  const batch = new SurfaceBatch(createWear(seed ^ 0x2c1b, 0.1));

  // Lips retaining the rubber insets; they also cover the trimmed plate edges.
  for (const [inner, outer] of [
    [0.342, 0.362],
    [0.424, 0.454],
    [0.632, 0.652],
    [0.85, 0.872],
    [1.06, 1.104],
  ] as const) {
    addRevolution(
      batch,
      [
        [outer, -0.066],
        [outer, -0.045],
        [outer - 0.004, -0.041],
        [inner + 0.004, -0.041],
        [inner, -0.045],
        [inner, -0.066],
      ],
      144,
      BARE_STEEL,
    );
  }

  // Centring datum.
  addRevolution(
    batch,
    [
      [0.06, -0.047],
      [0.06, -0.043],
      [0.057, -0.04],
      [0.024, -0.04],
      [0.02, -0.044],
      [0, -0.044],
    ],
    48,
    BARE_STEEL,
  );

  for (let i = 0; i < SUPPORT.count; i += 1) {
    batch.within(turnedAt(supportAzimuth(i), PLINTH_LIMITS.supportRadius), () => {
      addRevolution(
        batch,
        [
          [0.07, -0.052],
          [0.07, -0.04],
          [0.066, -0.036],
          [0.052, -0.036],
          [0.049, -0.039],
          [0.049, -0.052],
        ],
        40,
        DARK_STEEL,
      );
      for (const { x, z } of regularOutline(6, 0.059)) addBolt(batch, x, z, 0.0045, -0.037, -0.0335);
    });
  }

  for (let i = 0; i < BRACKET_COUNT; i += 1) {
    batch.within(turned(bracketAzimuth(i)), () => {
      for (const [x, y] of BRACKET_BOLTS) addBolt(batch, x, BRACKET_FACE - y, 0.007, -0.0415, -0.032);
    });
  }

  for (let i = 0; i < ROLLER.count; i += 1) {
    batch.within(turned(rollerAzimuth(i)), () => {
      addPlate(
        batch,
        rectOutline(0.05, 0.018, 0, 1.297),
        { bottom: APRON_Y, top: -0.152, chamfer: 0.003 },
        DARK_STEEL,
      );
      addBolt(batch, 0, 1.445, 0.006, APRON_Y, -0.2);
    });
  }

  for (let i = 0; i < 2; i += 1) {
    batch.within(turnedAt(craneAzimuth(i), CRANE.radius), () => {
      addRevolution(batch, [[0.05, -0.182], [0.05, -0.174], [0, -0.174]], 40, BARE_STEEL);
    });
  }

  const halfArc = (28.2 * Math.PI) / 180;
  addRevolution(
    batch,
    [
      [1.434, APRON_Y],
      [1.434, -0.186],
      [1.43, -0.182],
      [1.326, -0.182],
      [1.322, -0.186],
      [1.322, APRON_Y],
    ],
    48,
    DARK_STEEL,
    CAMERA_AZIMUTH - halfArc,
    halfArc * 2,
  );
  return batch.build();
}

function buildOrangeParts(seed: number): THREE.BufferGeometry {
  const batch = new SurfaceBatch(createWear(seed ^ 0x7a39, 0.12));
  const clamp = perforatedPlate(0.12, 0.112, 0.011, 0.014, [...BRACKET_BOLTS, [0, 0.057, 0.021]]);
  clamp.rotateX(-Math.PI / 2); // Shape y now runs inwards, thickness upwards.
  clamp.translate(0, -0.0405, BRACKET_FACE);
  const leg = perforatedPlate(0.12, 0.155, 0.012, 0.01, [
    [-0.034, 0.108, 0.013],
    [0.034, 0.108, 0.013],
    [0, 0.055, 0.024],
  ]);
  leg.translate(0, -0.1955, BRACKET_FACE - 0.012);

  for (let i = 0; i < BRACKET_COUNT; i += 1) {
    batch.within(turned(bracketAzimuth(i)), () => {
      batch.solid(clamp, ORANGE.face);
      batch.solid(leg, ORANGE.face);
    });
  }
  for (let i = 0; i < 2; i += 1) {
    batch.within(turnedAt(craneAzimuth(i), CRANE.radius), () => {
      addRevolution(
        batch,
        [
          [0.065, APRON_Y],
          [0.065, -0.186],
          [0.06, -0.181],
          [0, -0.181],
        ],
        40,
        ORANGE,
      );
    });
  }
  return batch.build();
}

/* ------------------------------------------------------------------ */
/* Moving and repeated parts                                           */
/* ------------------------------------------------------------------ */

function buildSlewingRing(seed: number): THREE.BufferGeometry {
  const batch = new SurfaceBatch(createWear(seed ^ 0x13f7, 0.1));
  addRevolution(
    batch,
    [
      [1.14, -0.1325],
      [1.25, -0.1325],
      [1.255, -0.1285],
      [1.255, -0.113],
      [1.25, -0.108],
      [1.14, -0.108],
      [1.135, -0.113],
      [1.135, -0.1285],
      [1.14, -0.1325],
    ],
    180,
    DARK_STEEL,
  );
  const ticks = 180;
  for (let i = 0; i < ticks; i += 1) {
    const major = i % 15 === 0;
    const length = major ? 0.05 : i % 5 === 0 ? 0.03 : 0.016;
    batch.within(turned((i / ticks) * TAU), () => {
      batch.marking(
        rectOutline(major ? 0.007 : 0.0035, length, 0, 1.243 - length / 2),
        -0.107,
        major ? ORANGE.face : ENAMEL.face,
      );
      if (i % 5 === 0) {
        const hole = regularOutline(12, 0.0065).map(({ x, z }) => ({ x, z: z + 1.16 }));
        batch.marking(hole, -0.107, RUBBER.face);
      }
    });
  }
  return batch.build();
}

/** Roller along local +z, already at its radial distance; it spins around z. */
function buildRoller(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  batch.within(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => {
    addPlate(
      batch,
      regularOutline(24, ROLLER.radius, ROLLER.radius - 0.0025),
      { bottom: 1.125, top: 1.264, chamfer: 0.002 },
      BARE_STEEL,
    );
    addPlate(batch, regularOutline(6, 0.022), { bottom: 1.263, top: 1.286, chamfer: 0.002 }, ORANGE);
    addPlate(batch, regularOutline(12, 0.01), { bottom: 1.285, top: 1.306, chamfer: 0.001 }, DARK_STEEL);
  });
  return batch.build();
}

/** Support parts share an origin at the contact face of the pad. */
function buildPiston(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addRevolution(
    batch,
    [
      [0.026, -0.16],
      [0.026, -0.03],
      [0.023, -0.027],
      [0.023, -0.024],
      [0.034, -0.02],
      [0.034, -0.013],
      [0, -0.013],
    ],
    32,
    BARE_STEEL,
  );
  return batch.build();
}

function buildPad(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addPlate(batch, regularOutline(32, 0.045), { bottom: -0.014, top: 0, chamfer: 0.003 }, RUBBER);
  return batch.build();
}

/** Crane parts share the slewing axis as origin, with the jib along +z. */
function buildCraneBoom(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addPlate(batch, rectOutline(0.058, 0.058), { bottom: -0.1735, top: -0.018, chamfer: 0.004 }, ORANGE);
  for (const x of [-0.019, 0.019]) {
    addPlate(batch, rectOutline(0.006, 0.4, x, 0.215), { bottom: -0.018, top: 0.008, chamfer: 0.001 }, ORANGE);
  }
  const holes = Array.from({ length: 8 }, (_, i): Hole => [0, 0.065 + i * 0.045, 0.011]);
  const flange = perforatedPlate(0.044, 0.43, 0.007, 0.008, holes);
  flange.rotateX(Math.PI / 2); // Shape y now runs along the jib, thickness downwards.
  flange.translate(0, 0.0145, 0);
  batch.solid(flange, ORANGE.face);
  return batch.build();
}

function buildCraneMachinery(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addPlate(
    batch,
    rectOutline(0.066, 0.058, 0, -0.056),
    { bottom: -0.078, top: 0.004, chamfer: 0.005 },
    DARK_STEEL,
  );
  addRevolution(batch, [[0.018, 0.014], [0.018, 0.016], [0.0165, 0.0175], [0, 0.0175]], 24, BARE_STEEL);
  const sheave = new THREE.CylinderGeometry(0.015, 0.015, 0.012, 24);
  sheave.rotateZ(Math.PI / 2);
  sheave.translate(0, -0.002, 0.43);
  batch.solid(sheave, BARE_STEEL.face);
  for (const x of [-0.0255, 0.0255]) {
    const rod = new THREE.CylinderGeometry(0.0025, 0.0025, 0.4, 8);
    rod.rotateX(Math.PI / 2);
    rod.translate(x, -0.004, 0.21);
    batch.solid(rod, BARE_STEEL.face);
  }
  return batch.build();
}

function buildTrolley(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  for (const x of [-0.0325, 0.0325]) {
    addPlate(batch, rectOutline(0.007, 0.045, x), { bottom: -0.019, top: 0.0155, chamfer: 0.0015 }, DARK_STEEL);
  }
  addPlate(batch, rectOutline(0.072, 0.03), { bottom: 0.0148, top: 0.0178, chamfer: 0.001 }, BARE_STEEL);
  return batch.build();
}

function buildLamp(): THREE.BufferGeometry {
  const batch = new SurfaceBatch();
  addPlate(batch, rectOutline(0.014, 0.024), { bottom: -0.042, top: -0.039, chamfer: 0.001 }, ENAMEL);
  return batch.build();
}

/* ------------------------------------------------------------------ */
/* Instance data                                                       */
/* ------------------------------------------------------------------ */

class InstanceBuffer {
  readonly values: Float32Array;
  readonly attribute: THREE.InstancedBufferAttribute;

  constructor(count: number, itemSize: number) {
    this.values = new Float32Array(count * itemSize);
    this.attribute = new THREE.InstancedBufferAttribute(this.values, itemSize);
    this.attribute.setUsage(THREE.DynamicDrawUsage);
  }
}

/** Writes a rotation around y followed by a translation. */
function writeTurned(
  target: Float32Array,
  index: number,
  azimuth: number,
  x: number,
  y: number,
  z: number,
): void {
  const o = index * 16;
  const sin = Math.sin(azimuth);
  const cos = Math.cos(azimuth);
  target[o] = cos;
  target[o + 2] = -sin;
  target[o + 5] = 1;
  target[o + 8] = sin;
  target[o + 10] = cos;
  target[o + 12] = x;
  target[o + 13] = y;
  target[o + 14] = z;
  target[o + 15] = 1;
}

/** Writes a spin around local z, then the turn towards the roller's azimuth. */
function writeRoller(target: Float32Array, index: number, azimuth: number, spin: number): void {
  const o = index * 16;
  const sin = Math.sin(azimuth);
  const cos = Math.cos(azimuth);
  const spinSin = Math.sin(spin);
  const spinCos = Math.cos(spin);
  target[o] = spinCos * cos;
  target[o + 1] = spinSin;
  target[o + 2] = -spinCos * sin;
  target[o + 4] = -spinSin * cos;
  target[o + 5] = spinCos;
  target[o + 6] = spinSin * sin;
  target[o + 8] = sin;
  target[o + 10] = cos;
  target[o + 13] = ROLLER.axisY;
  target[o + 15] = 1;
}

function createInstances(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  matrices: InstanceBuffer,
  colors?: InstanceBuffer,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.attribute.count);
  mesh.name = name;
  mesh.instanceMatrix = matrices.attribute;
  if (colors) mesh.instanceColor = colors.attribute;
  // Cached instance bounds would go stale; the pedestal is framed as a whole anyway.
  mesh.frustumCulled = false;
  return mesh;
}

/** Fixed graduations inlaid in the rubber bands. */
function createDashes(material: THREE.Material): THREE.InstancedMesh {
  const rings = [
    { count: 72, radius: 0.393, length: 0.022, major: 6 },
    { count: 120, radius: 0.66, length: 0.009, major: 10 },
    { count: 180, radius: 0.838, length: 0.012, major: 15 },
  ];
  const total = rings.reduce((sum, { count }) => sum + count, 0);
  const matrices = new InstanceBuffer(total, 16);
  const colors = new InstanceBuffer(total, 3);
  const mesh = createInstances(
    'instrument-dashes',
    new THREE.BoxGeometry(1, 1, 1),
    material,
    matrices,
    colors,
  );
  const scale = new THREE.Vector3();
  let index = 0;
  for (const { count, radius, length, major } of rings) {
    for (let i = 0; i < count; i += 1) {
      const strong = i % major === 0;
      const placed = turnedAt(CAMERA_AZIMUTH + (i / count) * TAU, radius);
      placed.setPosition(placed.elements[12], RUBBER_TOP + 0.0002, placed.elements[14]);
      placed.scale(scale.set(strong ? 0.0065 : 0.003, 0.002, strong ? length * 1.4 : length));
      mesh.setMatrixAt(index, placed);
      mesh.setColorAt(index, strong ? ORANGE.face : ENAMEL.face);
      index += 1;
    }
  }
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Pedestal                                                            */
/* ------------------------------------------------------------------ */

function paintedMaterial(metalness: number, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness });
}

export function createInspectionPlinth(seed: number): InspectionPlinth {
  const group = new THREE.Group();
  group.name = 'inspection-plinth';

  const hullPaint = paintedMaterial(0.5, 0.6);
  const deckPaint = paintedMaterial(0.62, 0.46);
  const bareMetal = paintedMaterial(0.8, 0.31);
  const rubber = paintedMaterial(0, 0.92);
  const orangePaint = paintedMaterial(0.18, 0.42);
  const enamel = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.5 });
  // Light sources: unlit radiance, driven per instance and still tone mapped.
  const emitter = new THREE.MeshBasicMaterial();
  const materials: readonly THREE.Material[] = [
    hullPaint,
    deckPaint,
    bareMetal,
    rubber,
    orangePaint,
    enamel,
    emitter,
  ];

  const supportPoses = new InstanceBuffer(SUPPORT.count, 16);
  const rollerPoses = new InstanceBuffer(ROLLER.count, 16);
  const cranePoses = new InstanceBuffer(2, 16);
  const trolleyPoses = new InstanceBuffer(2, 16);
  const lampPoses = new InstanceBuffer(LAMP.lanes * LAMP.perLane, 16);
  const lampColors = new InstanceBuffer(LAMP.lanes * LAMP.perLane, 3);
  const cellPoses = new InstanceBuffer(METER.columns * METER.rows, 16);
  const cellColors = new InstanceBuffer(METER.columns * METER.rows, 3);

  const fixed = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    return mesh;
  };

  const ring = fixed('slewing-ring', buildSlewingRing(seed), bareMetal);
  /** Shadow casters are drawn a second time per shadow-casting light. */
  const casters: readonly THREE.Mesh[] = [
    fixed('machined-parts', buildMachinedParts(seed), bareMetal),
    fixed('orange-parts', buildOrangeParts(seed), orangePaint),
    ring,
    createInstances('rollers', buildRoller(), bareMetal, rollerPoses),
    createInstances('support-pistons', buildPiston(), bareMetal, supportPoses),
    createInstances('support-pads', buildPad(), rubber, supportPoses),
    createInstances('crane-booms', buildCraneBoom(), orangePaint, cranePoses),
    createInstances('crane-machinery', buildCraneMachinery(), bareMetal, cranePoses),
    createInstances('crane-trolleys', buildTrolley(), bareMetal, trolleyPoses),
  ];
  const receivers: readonly THREE.Mesh[] = [
    fixed('hull', buildHull(seed), hullPaint),
    fixed('hex-deck', buildDeck(seed), deckPaint),
    fixed('rubber-parts', buildRubber(), rubber),
    createDashes(enamel),
  ];
  const emitters: readonly THREE.Mesh[] = [
    createInstances('guidance-lights', buildLamp(), emitter, lampPoses, lampColors),
    createInstances(
      'raster-meter',
      new THREE.BoxGeometry(0.031, 0.0025, 0.016),
      emitter,
      cellPoses,
      cellColors,
    ),
  ];
  for (const mesh of casters) mesh.castShadow = true;
  for (const mesh of [...casters, ...receivers]) mesh.receiveShadow = true;
  const meshes: readonly THREE.Mesh[] = [...receivers, ...casters, ...emitters];
  group.add(...meshes);

  for (let i = 0; i < SUPPORT.count; i += 1) {
    const azimuth = supportAzimuth(i);
    const radius = PLINTH_LIMITS.supportRadius;
    writeTurned(supportPoses.values, i, azimuth, Math.sin(azimuth) * radius, SUPPORT.retracted, Math.cos(azimuth) * radius);
  }
  for (let lane = 0; lane < LAMP.lanes; lane += 1) {
    const azimuth = supportAzimuth(lane);
    for (let k = 0; k < LAMP.perLane; k += 1) {
      const radius = LAMP.outerRadius - k * LAMP.spacing;
      writeTurned(lampPoses.values, lane * LAMP.perLane + k, azimuth, Math.sin(azimuth) * radius, 0, Math.cos(azimuth) * radius);
    }
  }
  for (let column = 0; column < METER.columns; column += 1) {
    // Growing azimuth reads left to right from the inspection camera.
    const azimuth = CAMERA_AZIMUTH + ((column + 0.5) / METER.columns - 0.5) * 2 * METER.halfArc;
    for (let row = 0; row < METER.rows; row += 1) {
      const radius = METER.radius + row * METER.pitch;
      writeTurned(cellPoses.values, column * METER.rows + row, azimuth, Math.sin(azimuth) * radius, -0.1798, Math.cos(azimuth) * radius);
    }
  }

  // A stable object keeps these doubles in place: closure `let`s may be boxed on
  // every write, which would allocate during the frame.
  const motion = {
    started: false,
    disposed: false,
    time: Number.NaN,
    lift: 0,
    level: 0,
    packing: 0,
    sealed: 0,
    ringSpeed: 0,
    ringAngle: 0,
    rollerAngle: 0,
    craneAngle: CRANE.parked as number,
    trolley: TROLLEY.home as number,
    pulse: 0,
    breath: 0,
  };

  function poseSupports(): void {
    for (let i = 0; i < SUPPORT.count; i += 1) {
      // Supports rise as three interleaved squares, so the load stays centred.
      const delay = (i % 3) * 0.5 * SUPPORT.lag;
      const lift = smooth(motion.lift * (1 + SUPPORT.lag) - delay);
      supportPoses.values[i * 16 + 13] =
        SUPPORT.retracted + (SUPPORT.extended - SUPPORT.retracted) * lift;
    }
    supportPoses.attribute.needsUpdate = true;
  }

  function poseMachinery(): void {
    ring.rotation.y = motion.ringAngle;
    for (let i = 0; i < ROLLER.count; i += 1) {
      writeRoller(rollerPoses.values, i, rollerAzimuth(i), motion.rollerAngle);
    }
    rollerPoses.attribute.needsUpdate = true;

    for (let i = 0; i < 2; i += 1) {
      const azimuth = craneAzimuth(i);
      const heading = CAMERA_AZIMUTH - craneSide(i) * motion.craneAngle;
      const x = Math.sin(azimuth) * CRANE.radius;
      const z = Math.cos(azimuth) * CRANE.radius;
      writeTurned(cranePoses.values, i, heading, x, 0, z);
      writeTurned(
        trolleyPoses.values,
        i,
        heading,
        x + Math.sin(heading) * motion.trolley,
        0,
        z + Math.cos(heading) * motion.trolley,
      );
    }
    cranePoses.attribute.needsUpdate = true;
    trolleyPoses.attribute.needsUpdate = true;
  }

  function lightLamps(reduced: boolean): void {
    const idle = Math.max(0, 1 - motion.packing - motion.sealed);
    const breath = reduced ? 0 : 0.06 * Math.sin(motion.breath * TAU);
    const red = 0.62 + 0.38 * motion.sealed;
    const green = 0.84 - 0.28 * motion.sealed;
    const blue = 1 - 0.8 * motion.sealed;
    for (let k = 0; k < LAMP.perLane; k += 1) {
      // Lamp 0 is outermost: the crest travels inwards. Reduced motion replaces
      // it with a fixed gradient that brightens inwards.
      const crest = 0.5 + 0.5 * Math.cos((motion.pulse - k / LAMP.perLane) * TAU);
      const guide = reduced ? 0.4 + 0.2 * k : crest * crest;
      const radiance =
        idle * (0.28 + breath) + motion.packing * (0.2 + 1.3 * guide) + motion.sealed * 0.85;
      for (let lane = 0; lane < LAMP.lanes; lane += 1) {
        const o = (lane * LAMP.perLane + k) * 3;
        lampColors.values[o] = red * radiance;
        lampColors.values[o + 1] = green * radiance;
        lampColors.values[o + 2] = blue * radiance;
      }
    }
    lampColors.attribute.needsUpdate = true;
  }

  function lightMeter(reduced: boolean): void {
    const front = motion.level * METER.columns;
    const swell = reduced ? 0 : 0.12 * motion.packing;
    for (let column = 0; column < METER.columns; column += 1) {
      const lit = clamp01(front - column);
      const scan = swell * Math.cos((motion.pulse - column / METER.columns) * TAU);
      const radiance = 0.045 + lit * (1.15 + scan);
      for (let row = 0; row < METER.rows; row += 1) {
        const value = row === 0 || row === METER.rows - 1 ? radiance * 0.72 : radiance;
        const o = (column * METER.rows + row) * 3;
        cellColors.values[o] = value;
        cellColors.values[o + 1] = value * 0.53;
        cellColors.values[o + 2] = value * 0.15;
      }
    }
    cellColors.attribute.needsUpdate = true;
  }

  function pose(reduced: boolean): void {
    poseSupports();
    poseMachinery();
    lightLamps(reduced);
    lightMeter(reduced);
  }

  function tick(timeInSeconds: number, progress: number, mode: PlinthMode, reduced: boolean): void {
    if (motion.disposed) return;
    const elapsed = timeInSeconds - motion.time;
    // A first, repeated, rewound or invalid time only re-anchors the clock.
    const step = elapsed > 0 && Number.isFinite(elapsed) ? Math.min(elapsed, MAX_STEP) : 0;
    if (Number.isFinite(timeInSeconds)) motion.time = timeInSeconds;

    const packing = mode === 'packing';
    const sealed = mode === 'sealed';
    const amount = clamp01(progress);
    const filled = sealed ? 1 : packing ? amount : 0;
    const engaged = packing ? craneEngagement(amount) : 0;

    // Sliding parts and light levels start on target, and go straight to it when
    // motion is reduced. Angles never jump: they turn at a finite rate or hold.
    const direct = reduced || !motion.started;
    motion.started = true;

    if (reduced) {
      motion.ringSpeed = 0;
    } else {
      const speed = sealed ? RING_SPEED.sealed : packing ? RING_SPEED.packing : RING_SPEED.free;
      motion.ringSpeed = damp(motion.ringSpeed, speed, 1.8, step);
      const turn = motion.ringSpeed * step;
      motion.ringAngle = (motion.ringAngle + turn) % TAU;
      motion.rollerAngle = (motion.rollerAngle - turn * ROLLER_RATIO) % TAU;
      motion.pulse = (motion.pulse + step * PULSES_PER_SECOND) % 1;
      motion.breath = (motion.breath + step * BREATHS_PER_SECOND) % 1;
      const reach =
        CRANE.parked +
        engaged * (CRANE.working - CRANE.parked + CRANE.sway * Math.sin(motion.breath * TAU));
      motion.craneAngle = damp(motion.craneAngle, reach, 1.6, step);
    }

    const shuttle = reduced ? 0.5 : 0.5 - 0.5 * Math.cos(motion.breath * TAU);
    const trolley = TROLLEY.home + TROLLEY.travel * engaged * shuttle;
    const packingWeight = packing ? 1 : 0;
    const sealedWeight = sealed ? 1 : 0;
    motion.lift = direct ? filled : damp(motion.lift, filled, 3, step);
    motion.level = direct ? filled : damp(motion.level, filled, 6, step);
    motion.packing = direct ? packingWeight : damp(motion.packing, packingWeight, 4, step);
    motion.sealed = direct ? sealedWeight : damp(motion.sealed, sealedWeight, 4, step);
    motion.trolley = direct ? trolley : damp(motion.trolley, trolley, 2.5, step);

    pose(reduced);
  }

  function dispose(): void {
    if (motion.disposed) return;
    motion.disposed = true;
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    for (const material of materials) material.dispose();
    group.removeFromParent();
    group.clear();
  }

  pose(true);
  return { group, tick, dispose };
}
