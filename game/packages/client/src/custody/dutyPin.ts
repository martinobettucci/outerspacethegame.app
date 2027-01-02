/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeUtils,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Material,
} from 'three';

export type DutyRole = 'pilot' | 'soldier' | 'engineer' | 'scientist' | 'diplomat' | 'merchant';
export type DutyPeople = 'human' | 'forged' | 'vess';
export type DutyPhase = 'available' | 'packing' | 'sealed' | 'blocked';

export interface DutyPin {
  /** Placement, scale and orientation of `root` belong to the caller; only its children are animated. */
  readonly root: Group;
  /** Pure function of its arguments: no state accumulates between calls. */
  setPose(seconds: number, phase: DutyPhase, reduced: boolean): void;
  /** Idempotent. Frees every GPU resource and detaches `root` from its parent. */
  dispose(): void;
}

/** Number of sockets on the rank rail. Ranks are truncated, then clamped to 0..MAX_DUTY_RANK. */
export const MAX_DUTY_RANK = 6;

/** Every animation period divides this loop, so wrapping the clock is seamless and drift-free. */
export const DUTY_PIN_LOOP_SECONDS = 36;

// ---------------------------------------------------------------------------
// Dimensions. z = 0 is the front face of the card; `body` recentres the whole.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const CARD_HALF_WIDTH = 0.6;
const CARD_HALF_HEIGHT = 0.77;
const CARD_BACK = -0.06;
const PIN_Y = 0.06;
const BODY_Z = -0.015;

const BEZEL_RADIUS = 0.55;
const BEZEL_SEGMENTS = 96;
const BEZEL_TOP = 0.125;
/** Contours inside the bezel are uniform scalings of its silhouette. */
const BEZEL_INNER = 0.845;
const LIP_INNER = 0.8;

const FLOOR_Z = 0.036;
const GLASS_EDGE_Z = 0.07;
const GLASS_CROWN_Z = 0.104;
const ICON_FOOT = 0.03;
const ICON_TOP = 0.162;
const ACCENT_FOOT = 0.15;
const ACCENT_TOP = 0.18;

const RAIL_Y = -0.615;
const RAIL_TOP = 0.045;
const STUD_PITCH = 0.165;

const TAB_X = 0.48;
const TAB_Y = -0.4;
const TAB_PARKED = (75 * Math.PI) / 180;
const TAB_CLOSED = Math.atan2(PIN_Y - TAB_Y, -TAB_X);

const STATUS_X = 0.44;
const STATUS_Y = 0.6;

// ---------------------------------------------------------------------------
// Colours (sRGB hexadecimal, converted to the working space by three)
// ---------------------------------------------------------------------------

const PEOPLE_COLORS: Readonly<Record<DutyPeople, { readonly card: number; readonly floor: number }>> = {
  human: { card: 0x2b5f96, floor: 0x3f86c9 },
  forged: { card: 0x8e3a26, floor: 0xc65a38 },
  vess: { card: 0x1f7a68, floor: 0x35ad92 },
};

const PHASE_COLORS: Readonly<Record<DutyPhase, number>> = {
  available: 0x58c98a,
  packing: 0xf0b64a,
  sealed: 0x8fb7e8,
  blocked: 0xe8604c,
};

const PHASES: readonly DutyPhase[] = ['available', 'packing', 'sealed', 'blocked'];

function srgb(hex: number): Color {
  return new Color().setHex(hex, SRGBColorSpace);
}

// ---------------------------------------------------------------------------
// Contours
// ---------------------------------------------------------------------------

type Point = readonly [number, number];

function toLoop(points: readonly Point[]): Vector2[] {
  const loop = points.map(([x, y]) => new Vector2(x, y));
  return ShapeUtils.area(loop) < 0 ? loop.reverse() : loop;
}

function contour(points: readonly Point[], ...holes: (readonly Point[])[]): Shape {
  const shape = new Shape(toLoop(points));
  for (const hole of holes) shape.holes.push(new Path(toLoop(hole)));
  return shape;
}

function ellipse(cx: number, cy: number, rx: number, ry: number, segments: number, start = 0): Point[] {
  return Array.from({ length: segments }, (_, i): Point => {
    const angle = start + (i / segments) * TAU;
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry];
  });
}

function disc(cx: number, cy: number, radius: number, segments = 28): Point[] {
  return ellipse(cx, cy, radius, radius, segments);
}

function arc(cx: number, cy: number, radius: number, from: number, to: number, steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const angle = from + ((to - from) * i) / steps;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

/** Straight bar between two points. */
function bar(x0: number, y0: number, x1: number, y1: number, halfWidth: number): Point[] {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const nx = (-(y1 - y0) / length) * halfWidth;
  const ny = ((x1 - x0) / length) * halfWidth;
  return [
    [x0 - nx, y0 - ny],
    [x1 - nx, y1 - ny],
    [x1 + nx, y1 + ny],
    [x0 + nx, y0 + ny],
  ];
}

/** Completes the right half of a contour, listed top to bottom with x > 0, by symmetry. */
function mirrored(right: readonly Point[]): Point[] {
  return [...right, ...[...right].reverse().map(([x, y]): Point => [-x, y])];
}

function shifted(points: readonly Point[], dx: number, dy: number): Point[] {
  return points.map(([x, y]): Point => [x + dx, y + dy]);
}

interface Corners {
  readonly topRight: number;
  readonly topLeft: number;
  readonly bottomLeft: number;
  readonly bottomRight: number;
  /** One step yields a straight chamfer; more steps yield a rounded corner. */
  readonly steps: number;
}

function cornered(halfWidth: number, halfHeight: number, corners: Corners): Point[] {
  const { topRight, topLeft, bottomLeft, bottomRight, steps } = corners;
  const quarter = Math.PI / 2;
  return [
    ...arc(halfWidth - topRight, halfHeight - topRight, topRight, 0, quarter, steps),
    ...arc(topLeft - halfWidth, halfHeight - topLeft, topLeft, quarter, quarter * 2, steps),
    ...arc(bottomLeft - halfWidth, bottomLeft - halfHeight, bottomLeft, quarter * 2, quarter * 3, steps),
    ...arc(halfWidth - bottomRight, bottomRight - halfHeight, bottomRight, quarter * 3, TAU, steps),
  ];
}

function rounded(halfWidth: number, halfHeight: number, radius: number, steps = 6): Point[] {
  return cornered(halfWidth, halfHeight, {
    topRight: radius,
    topLeft: radius,
    bottomLeft: radius,
    bottomRight: radius,
    steps,
  });
}

/** The cut of the corners repeats the information carried by the hue of the people. */
const CARD_CORNERS: Readonly<Record<DutyPeople, Corners>> = {
  human: { topRight: 0.13, topLeft: 0.13, bottomLeft: 0.13, bottomRight: 0.13, steps: 8 },
  forged: { topRight: 0.14, topLeft: 0.14, bottomLeft: 0.14, bottomRight: 0.14, steps: 1 },
  vess: { topRight: 0.1, topLeft: 0.24, bottomLeft: 0.1, bottomRight: 0.24, steps: 10 },
};

// ---------------------------------------------------------------------------
// Bezel silhouettes, as star-shaped polar functions
// ---------------------------------------------------------------------------

type PolarRadius = (angle: number) => number;

/**
 * Convex polygon given by [normal in degrees, distance to centre] facets. The p-norm of the
 * facet constraints rounds the vertices: the higher the sharpness, the tighter the corners.
 */
function faceted(sharpness: number, facets: readonly Point[]): PolarRadius {
  return (angle) => {
    let sum = 0;
    for (const [degrees, distance] of facets) {
      const reach = Math.cos(angle - (degrees * Math.PI) / 180) / distance;
      if (reach > 0) sum += reach ** sharpness;
    }
    return sum ** (-1 / sharpness);
  };
}

const BEZELS: Readonly<Record<DutyRole, PolarRadius>> = {
  // Blunt arrowhead, pointing up.
  pilot: faceted(12, [[90, 0.56], [35, 0.43], [145, 0.43], [-10, 0.5], [190, 0.5], [-90, 0.44]]),
  // Shield, pointing down.
  soldier: faceted(12, [[90, 0.44], [5, 0.47], [175, 0.47], [-38, 0.43], [-142, 0.43], [-90, 0.58]]),
  // Hexagonal nut.
  engineer: faceted(40, [[30, 0.47], [90, 0.47], [150, 0.47], [210, 0.47], [270, 0.47], [330, 0.47]]),
  scientist: () => 1,
  // Wide conference-table oval.
  diplomat: (angle) => 1 / Math.hypot(Math.cos(angle) / 0.55, Math.sin(angle) / 0.42),
  // Soft square, like a cargo crate.
  merchant: faceted(8, [[0, 0.42], [90, 0.42], [180, 0.42], [270, 0.42]]),
};

/** Scales a silhouette so that its farthest sampled point lies exactly on BEZEL_RADIUS. */
function normalizedBezel(role: DutyRole): PolarRadius {
  const raw = BEZELS[role];
  let peak = 0;
  for (let i = 0; i < BEZEL_SEGMENTS; i += 1) peak = Math.max(peak, raw((i / BEZEL_SEGMENTS) * TAU));
  return (angle) => (raw(angle) / peak) * BEZEL_RADIUS;
}

function silhouette(radius: PolarRadius, scale: number): Point[] {
  return Array.from({ length: BEZEL_SEGMENTS }, (_, i): Point => {
    const angle = (i / BEZEL_SEGMENTS) * TAU;
    const r = radius(angle) * scale;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
}

// ---------------------------------------------------------------------------
// Bevelled solids
// ---------------------------------------------------------------------------

interface Face {
  readonly corners: readonly [Vector3, Vector3, Vector3];
  readonly unit: Vector3;
  /** Normal scaled by the area, for weighted averages. */
  readonly weighted: Vector3;
  /** Front and back caps. */
  readonly flat: boolean;
}

const CREASE_COSINE = Math.cos(0.62);

function positionKey(point: Vector3): number {
  const quantize = (value: number): number => Math.round(value * 1e4) + 32768;
  return (quantize(point.x) * 65536 + quantize(point.y)) * 65536 + quantize(point.z);
}

function cornerNormal(face: Face, around: readonly Face[], target: Vector3): Vector3 {
  if (face.flat) return target.copy(face.unit);
  target.set(0, 0, 0);
  for (const other of around) {
    if (other.unit.dot(face.unit) < CREASE_COSINE) continue;
    // Meeting the cap normal exactly keeps caps free of the gradients that long triangles would show.
    if (other.flat) return target.copy(other.unit);
    target.add(other.weighted);
  }
  return target.normalize();
}

/** Extrusions come out faceted: smooth the rounded bevels while keeping caps flat and edges crisp. */
function withSoftBevels(source: BufferGeometry): BufferGeometry {
  const position = source.getAttribute('position');
  const faces: Face[] = [];
  const facesAt = new Map<number, Face[]>();
  const edge = new Vector3();

  for (let i = 0; i + 2 < position.count; i += 3) {
    const a = new Vector3().fromBufferAttribute(position, i);
    const b = new Vector3().fromBufferAttribute(position, i + 1);
    const c = new Vector3().fromBufferAttribute(position, i + 2);
    const weighted = new Vector3().subVectors(b, a).cross(edge.subVectors(c, a));
    if (weighted.lengthSq() < 1e-18) continue;
    const unit = weighted.clone().normalize();
    const face: Face = { corners: [a, b, c], unit, weighted, flat: Math.abs(unit.z) > 0.9999 };
    faces.push(face);
    for (const corner of face.corners) {
      const key = positionKey(corner);
      const known = facesAt.get(key);
      if (known) known.push(face);
      else facesAt.set(key, [face]);
    }
  }

  const positions = new BufferAttribute(new Float32Array(faces.length * 9), 3);
  const normals = new BufferAttribute(new Float32Array(faces.length * 9), 3);
  const normal = new Vector3();
  let vertex = 0;
  for (const face of faces) {
    for (const corner of face.corners) {
      cornerNormal(face, facesAt.get(positionKey(corner)) ?? [face], normal);
      positions.setXYZ(vertex, corner.x, corner.y, corner.z);
      normals.setXYZ(vertex, normal.x, normal.y, normal.z);
      vertex += 1;
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', positions);
  result.setAttribute('normal', normals);
  return result;
}

/** Solid between z0 and z1 whose bevels are cut into the contour, never added around it. */
function solid(shape: Shape, z0: number, z1: number, bevel: number, bevelSegments = 3): BufferGeometry {
  const extruded = new ExtrudeGeometry(shape, {
    depth: z1 - z0 - bevel * 2,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments,
  });
  extruded.translate(0, 0, z0 + bevel);
  const result = withSoftBevels(extruded);
  extruded.dispose();
  return result;
}

/** Merges solids sharing one material into a single draw call, and releases the parts. */
function fuse(parts: readonly BufferGeometry[]): BufferGeometry {
  let total = 0;
  for (const part of parts) total += part.getAttribute('position').count;
  const positions = new BufferAttribute(new Float32Array(total * 3), 3);
  const normals = new BufferAttribute(new Float32Array(total * 3), 3);
  let vertex = 0;
  for (const part of parts) {
    const position = part.getAttribute('position');
    const normal = part.getAttribute('normal');
    for (let i = 0; i < position.count; i += 1) {
      positions.setXYZ(vertex, position.getX(i), position.getY(i), position.getZ(i));
      normals.setXYZ(vertex, normal.getX(i), normal.getY(i), normal.getZ(i));
      vertex += 1;
    }
    part.dispose();
  }
  const result = new BufferGeometry();
  result.setAttribute('position', positions);
  result.setAttribute('normal', normals);
  return result;
}

/**
 * Brushing without textures: anisotropic materials read this tangent as the rough axis, which
 * runs across the scratches. `turned` gives concentric scratches, `horizontal` straight ones.
 */
function brushed(geometry: BufferGeometry, finish: 'turned' | 'horizontal'): BufferGeometry {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const tangents = new BufferAttribute(new Float32Array(position.count * 4), 4);
  const n = new Vector3();
  const tangent = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    n.fromBufferAttribute(normal, i);
    if (finish === 'turned') tangent.set(position.getX(i), position.getY(i), 0).normalize();
    else tangent.set(0, 1, 0);
    tangent.addScaledVector(n, -tangent.dot(n));
    // On walls facing the brushing axis, the depth axis is the remaining valid direction.
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, 1).addScaledVector(n, -n.z);
    if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);
    tangent.normalize();
    tangents.setXYZW(i, tangent.x, tangent.y, tangent.z, 1);
  }
  geometry.setAttribute('tangent', tangents);
  return geometry;
}

// ---------------------------------------------------------------------------
// Polar surfaces: floor, glass and reflections follow the bezel silhouette
// ---------------------------------------------------------------------------

function polarSurface(
  radius: PolarRadius,
  scale: number,
  rings: number,
  height: (t: number) => number,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const t = ring / rings;
    for (let sector = 0; sector < BEZEL_SEGMENTS; sector += 1) {
      const angle = (sector / BEZEL_SEGMENTS) * TAU;
      const r = radius(angle) * scale * t;
      positions.push(Math.cos(angle) * r, Math.sin(angle) * r, height(t));
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let sector = 0; sector < BEZEL_SEGMENTS; sector += 1) {
      const next = (sector + 1) % BEZEL_SEGMENTS;
      const a = ring * BEZEL_SEGMENTS + sector;
      const b = (ring + 1) * BEZEL_SEGMENTS + sector;
      const c = (ring + 1) * BEZEL_SEGMENTS + next;
      const d = ring * BEZEL_SEGMENTS + next;
      indices.push(a, b, c);
      if (ring > 0) indices.push(a, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function glassHeight(t: number): number {
  return GLASS_EDGE_Z + (GLASS_CROWN_Z - GLASS_EDGE_Z) * (1 - t * t);
}

/** Sliver of light, tapered at both ends, centred on a scaled copy of the silhouette. */
function sliver(
  radius: PolarRadius,
  scale: number,
  halfWidth: number,
  fromDegrees: number,
  toDegrees: number,
  height: (scale: number) => number,
): BufferGeometry {
  const steps = 24;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const angle = ((fromDegrees + (toDegrees - fromDegrees) * u) * Math.PI) / 180;
    const spread = halfWidth * Math.sin(Math.PI * u);
    for (const s of [scale - spread, scale + spread]) {
      const r = radius(angle) * s;
      positions.push(Math.cos(angle) * r, Math.sin(angle) * r, height(s));
    }
    if (i < steps) {
      const k = i * 2;
      indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------
// Role icons, in pin coordinates
// ---------------------------------------------------------------------------

interface Icon {
  /** Light brass, standing on the floor and rising through the glass. */
  readonly relief: readonly BufferGeometry[];
  /** Darker bronze details. */
  readonly accent: readonly BufferGeometry[];
}

function relief(shape: Shape, top = ICON_TOP): BufferGeometry {
  return solid(shape, ICON_FOOT, top, 0.012);
}

function accent(shape: Shape): BufferGeometry {
  return solid(shape, ACCENT_FOOT, ACCENT_TOP, 0.007, 2);
}

function pilotIcon(): Icon {
  const ship = mirrored([
    [0.02, 0.35], [0.055, 0.22], [0.07, 0.05], [0.32, -0.13], [0.32, -0.2],
    [0.09, -0.135], [0.08, -0.2], [0.15, -0.265], [0.15, -0.305], [0.02, -0.265],
  ]);
  return {
    relief: [relief(contour(ship))],
    accent: [
      accent(contour(ellipse(0, 0.12, 0.03, 0.08, 24))),
      accent(contour(bar(0, -0.2, 0, -0.06, 0.018))),
    ],
  };
}

function soldierIcon(): Icon {
  const ticks = [0, 1, 2, 3].map((quarter) => {
    const x = Math.round(Math.cos((quarter * Math.PI) / 2));
    const y = Math.round(Math.sin((quarter * Math.PI) / 2));
    return relief(contour(bar(x * 0.13, y * 0.13, x * 0.31, y * 0.31, 0.026)), 0.168);
  });
  return {
    relief: [
      relief(contour(disc(0, 0, 0.25, 48), disc(0, 0, 0.193, 48)), 0.156),
      ...ticks,
      relief(contour(disc(0, 0, 0.042)), 0.168),
    ],
    accent: [solid(contour(disc(0, 0, 0.088), disc(0, 0, 0.058)), ICON_FOOT, 0.145, 0.007, 2)],
  };
}

function engineerIcon(): Icon {
  const teeth = 8;
  const gear: Point[] = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const profile: readonly Point[] = [[-15, 0.245], [-9, 0.31], [0, 0.31], [9, 0.31], [15, 0.245], [22.5, 0.245]];
    for (const [degrees, r] of profile) {
      const angle = (tooth / teeth) * TAU + (degrees * Math.PI) / 180;
      gear.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
  }
  return {
    relief: [relief(contour(gear, disc(0, 0, 0.138, 36)))],
    accent: [solid(contour(ellipse(0, 0, 0.108, 0.108, 6), disc(0, 0, 0.05, 24)), ICON_FOOT, 0.172, 0.01)],
  };
}

function scientistIcon(): Icon {
  const flask = mirrored([
    [0.1, 0.34], [0.1, 0.288], [0.065, 0.288], [0.065, 0.09],
    [0.268, -0.22], [0.274, -0.255], [0.262, -0.285], [0.23, -0.3],
  ]);
  // The opening leaves the lower third solid: that is the liquid.
  const opening = mirrored([[0.025, 0.24], [0.025, 0.077], [0.13, -0.08]]);
  return {
    relief: [
      relief(contour(flask, opening)),
      relief(contour(disc(0.02, -0.03, 0.028, 20)), 0.14),
      relief(contour(disc(-0.008, 0.045, 0.019, 16)), 0.14),
    ],
    accent: [
      accent(contour(bar(-0.13, -0.155, 0.13, -0.155, 0.014))),
      accent(contour(bar(-0.17, -0.225, 0.17, -0.225, 0.014))),
    ],
  };
}

function diplomatIcon(): Icon {
  const leftFlag: readonly Point[] = [[-0.12, 0.255], [-0.34, 0.17], [-0.27, -0.03], [-0.038, 0.06]];
  const rightFlag = leftFlag.map(([x, y]): Point => [-x, y]);
  // Distinct heights prevent coplanar surfaces where the two poles cross.
  return {
    relief: [
      relief(contour(bar(0.1, -0.27, -0.13, 0.28, 0.018)), 0.15),
      relief(contour(bar(-0.1, -0.27, 0.13, 0.28, 0.018)), 0.156),
      relief(contour(leftFlag)),
      relief(contour(rightFlag)),
      relief(contour(shifted(rounded(0.15, 0.026, 0.014, 3), 0, -0.273)), 0.168),
    ],
    // Two different flags: two parties around one table.
    accent: [
      accent(contour([[-0.108, 0.178], [-0.297, 0.105], [-0.277, 0.049], [-0.0855, 0.123]])),
      accent(contour(disc(0.192, 0.114, 0.046))),
    ],
  };
}

function merchantIcon(): Icon {
  const outbound: readonly Point[] = [
    [-0.29, 0.155], [0.1, 0.155], [0.1, 0.095], [0.3, 0.19], [0.1, 0.285], [0.1, 0.225], [-0.29, 0.225],
  ];
  const inbound = outbound.map(([x, y]): Point => [-x, -y]);
  return {
    relief: [relief(contour(outbound)), relief(contour(inbound)), relief(contour(disc(0, 0, 0.085)))],
    accent: [accent(contour(disc(0, 0, 0.045, 20)))],
  };
}

const ICONS: Readonly<Record<DutyRole, () => Icon>> = {
  pilot: pilotIcon,
  soldier: soldierIcon,
  engineer: engineerIcon,
  scientist: scientistIcon,
  diplomat: diplomatIcon,
  merchant: merchantIcon,
};

// ---------------------------------------------------------------------------
// Badge parts
// ---------------------------------------------------------------------------

function cardGeometry(people: DutyPeople): BufferGeometry {
  const outline = cornered(CARD_HALF_WIDTH, CARD_HALF_HEIGHT, CARD_CORNERS[people]);
  const lanyardSlot = shifted(rounded(0.13, 0.026, 0.024, 5), 0, 0.69);
  return brushed(solid(contour(outline, lanyardSlot), CARD_BACK, 0, 0.016), 'horizontal');
}

function studX(index: number): number {
  return (index - (MAX_DUTY_RANK - 1) / 2) * STUD_PITCH;
}

/** Rail pierced by one socket per possible rank, its dark backing, and the status dial. */
function railGeometry(): BufferGeometry {
  const outline = shifted(rounded(0.52, 0.082, 0.05), 0, RAIL_Y);
  const sockets = Array.from({ length: MAX_DUTY_RANK }, (_, i) => disc(studX(i), RAIL_Y, 0.066, 24));
  return fuse([
    solid(contour(outline, ...sockets), 0, RAIL_TOP, 0.01, 2),
    solid(contour(shifted(rounded(0.5, 0.07, 0.04), 0, RAIL_Y)), -0.004, 0.006, 0.002, 1),
    solid(contour(disc(STATUS_X, STATUS_Y, 0.088, 32)), -0.002, 0.02, 0.006, 2),
  ]);
}

/** Short studs; two raised halves leave a genuine engraved groove between them. */
function studGeometry(rank: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const opening = Math.acos(0.009 / 0.052);
  const rightHalf = arc(0, 0, 0.052, -opening, opening, 12);
  const leftHalf = arc(0, 0, 0.052, Math.PI - opening, Math.PI + opening, 12);
  for (let i = 0; i < rank; i += 1) {
    const x = studX(i);
    parts.push(
      solid(contour(disc(x, RAIL_Y, 0.06, 24)), 0.002, 0.054, 0.008, 2),
      solid(contour(shifted(rightHalf, x, RAIL_Y)), 0.046, 0.076, 0.007, 2),
      solid(contour(shifted(leftHalf, x, RAIL_Y)), 0.046, 0.076, 0.007, 2),
    );
  }
  return fuse(parts);
}

/** Clutches gripping the posts behind the card, and pivots of the retaining tabs. */
function cardHardwareGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    parts.push(
      solid(contour(disc(side * 0.2, PIN_Y, 0.085)), -0.105, CARD_BACK + 0.002, 0.01, 2),
      solid(contour(disc(side * 0.2, PIN_Y, 0.052)), -0.135, -0.1, 0.01, 2),
      solid(contour(disc(side * TAB_X, TAB_Y, 0.028, 20)), -0.004, 0.137, 0.004, 1),
    );
  }
  return fuse(parts);
}

/** Back plate of the pin and the two posts that cross the card. */
function pinHardwareGeometry(radius: PolarRadius): BufferGeometry {
  return fuse([
    solid(contour(silhouette(radius, 0.9)), 0.001, 0.028, 0.006, 1),
    ...[-0.2, 0.2].map((x) => solid(contour(disc(x, 0, 0.022, 16)), -0.15, 0.01, 0.008, 2)),
  ]);
}

/** Turn button long enough to overlap the bezel, whatever its silhouette. */
function tabGeometry(radius: PolarRadius): BufferGeometry {
  const distance = Math.hypot(TAB_X, PIN_Y - TAB_Y);
  const rim = radius(Math.atan2(TAB_Y - PIN_Y, TAB_X)) * 0.87;
  const half = 0.034;
  const reach = distance - rim - half;
  const capsule = [
    ...arc(reach, 0, half, -Math.PI / 2, Math.PI / 2, 8),
    ...arc(0, 0, half, Math.PI / 2, Math.PI * 1.5, 8),
  ];
  return fuse([
    solid(contour(capsule), 0.133, 0.158, 0.007, 2),
    solid(contour(disc(0, 0, 0.019, 16)), 0.15, 0.17, 0.005, 2),
  ]);
}

/** One distinct silhouette per phase, so that the state never relies on colour alone. */
function statusContour(phase: DutyPhase): Point[] {
  switch (phase) {
    case 'available':
      return disc(0, 0, 0.052, 24);
    case 'packing':
      return [[-0.058, 0.042], [0.058, 0.042], [0, -0.062]];
    case 'sealed':
      return rounded(0.045, 0.045, 0.01, 3);
    case 'blocked': {
      const h = 0.018;
      const a = 0.066;
      const plus: readonly Point[] = [
        [h, h], [h, a], [-h, a], [-h, h], [-a, h], [-a, -h],
        [-h, -h], [-h, -a], [h, -a], [h, -h], [a, -h], [a, h],
      ];
      return plus.map(([x, y]): Point => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2]);
    }
  }
}

function statusGeometry(phase: DutyPhase): BufferGeometry {
  return solid(contour(shifted(statusContour(phase), STATUS_X, STATUS_Y)), 0.016, 0.042, 0.006, 2);
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

interface PhasePose {
  readonly pitch: number;
  readonly yaw: number;
  readonly roll: number;
  readonly pitchSway: number;
  readonly yawSway: number;
  /** Periods in seconds; each one must divide DUTY_PIN_LOOP_SECONDS. */
  readonly pitchPeriod: number;
  readonly yawPeriod: number;
  /** Distance between pin and card: fixed under reduced motion, otherwise peak of the travel. */
  readonly restLift: number;
  readonly liftTravel: number;
  /** 0 = tabs parked, 1 = tabs closed over the bezel. */
  readonly tabs: number;
  readonly glassOpacity: number;
  readonly wink: number;
}

const LIFT_PERIOD = 4;
const WINK_PERIOD = 6;
const WINK_SHARE = 0.18;

const POSES: Readonly<Record<DutyPhase, PhasePose>> = {
  available: {
    pitch: -0.05, yaw: -0.08, roll: 0, pitchSway: 0.05, yawSway: 0.14, pitchPeriod: 12, yawPeriod: 9,
    restLift: 0, liftTravel: 0, tabs: 0, glassOpacity: 0.55, wink: 0.75,
  },
  packing: {
    pitch: -0.13, yaw: -0.08, roll: 0, pitchSway: 0.02, yawSway: 0.07, pitchPeriod: 12, yawPeriod: 6,
    restLift: 0.03, liftTravel: 0.05, tabs: 0, glassOpacity: 0.55, wink: 0.45,
  },
  sealed: {
    pitch: -0.05, yaw: -0.08, roll: 0, pitchSway: 0.015, yawSway: 0.04, pitchPeriod: 18, yawPeriod: 12,
    restLift: 0, liftTravel: 0, tabs: 1, glassOpacity: 0.68, wink: 0.35,
  },
  blocked: {
    pitch: -0.05, yaw: -0.08, roll: -0.07, pitchSway: 0, yawSway: 0, pitchPeriod: 12, yawPeriod: 12,
    restLift: 0, liftTravel: 0, tabs: 0.5, glassOpacity: 0.78, wink: 0,
  },
};

function loopTime(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const wrapped = seconds % DUTY_PIN_LOOP_SECONDS;
  return wrapped < 0 ? wrapped + DUTY_PIN_LOOP_SECONDS : wrapped;
}

function winkAt(time: number): number {
  const progress = (time % WINK_PERIOD) / WINK_PERIOD;
  return progress < WINK_SHARE ? Math.sin((progress / WINK_SHARE) * Math.PI) ** 2 : 0;
}

function normalizedRank(rank: number): number {
  return Number.isNaN(rank) ? 0 : Math.min(MAX_DUTY_RANK, Math.max(0, Math.trunc(rank)));
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

function makeMaterials(people: DutyPeople) {
  const hue = PEOPLE_COLORS[people];
  return {
    card: new MeshPhysicalMaterial({
      color: srgb(hue.card), metalness: 0.55, roughness: 0.42, anisotropy: 0.55,
    }),
    floor: new MeshStandardMaterial({ color: srgb(hue.floor), metalness: 0.5, roughness: 0.38 }),
    brass: new MeshPhysicalMaterial({
      color: srgb(0xc99a45), metalness: 0.82, roughness: 0.32, anisotropy: 0.6,
    }),
    icon: new MeshStandardMaterial({ color: srgb(0xf3d48e), metalness: 0.55, roughness: 0.27 }),
    bronze: new MeshStandardMaterial({ color: srgb(0xb0713c), metalness: 0.7, roughness: 0.4 }),
    gunmetal: new MeshStandardMaterial({ color: srgb(0x1d2228), metalness: 0.45, roughness: 0.55 }),
    // Plain blending: `transmission` would make the renderer draw the scene a second time.
    glass: new MeshPhysicalMaterial({
      color: srgb(0x0b1016), metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04,
      transparent: true, opacity: 0.55, depthWrite: false,
    }),
    glint: new MeshBasicMaterial({ color: srgb(0xf4f8ff), transparent: true, opacity: 0.4, depthWrite: false }),
    wink: new MeshBasicMaterial({ color: srgb(0xfff1d0), transparent: true, opacity: 0, depthWrite: false }),
    status: new MeshStandardMaterial({ metalness: 0, roughness: 0.5, emissiveIntensity: 0.45 }),
  };
}

export function makeDutyPin(role: DutyRole, rank: number, people: DutyPeople): DutyPin {
  const shownRank = normalizedRank(rank);
  const radius = normalizedBezel(role);
  const materials = makeMaterials(people);
  const geometries: BufferGeometry[] = [];

  const add = (
    parent: Group,
    name: string,
    geometry: BufferGeometry,
    material: Material,
    renderOrder = 0,
  ): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.renderOrder = renderOrder;
    if (!geometries.includes(geometry)) geometries.push(geometry);
    parent.add(mesh);
    return mesh;
  };

  const root = new Group();
  root.name = 'duty-pin';
  Object.assign(root.userData, { role, rank: shownRank, people });

  const rig = new Group();
  rig.name = 'inspection-rig';
  root.add(rig);

  const body = new Group();
  body.name = 'badge';
  body.position.z = BODY_Z;
  rig.add(body);

  const pin = new Group();
  pin.name = 'pin';
  pin.position.y = PIN_Y;
  body.add(pin);

  add(body, 'badge-card', cardGeometry(people), materials.card);
  add(body, 'badge-hardware', cardHardwareGeometry(), materials.bronze);
  add(body, 'rank-rail', railGeometry(), materials.gunmetal);
  if (shownRank > 0) add(body, 'rank-studs', studGeometry(shownRank), materials.bronze);

  const statusMarks = PHASES.map((phase) => ({
    phase,
    color: srgb(PHASE_COLORS[phase]),
    mesh: add(body, `status-${phase}`, statusGeometry(phase), materials.status),
  }));

  const tab = tabGeometry(radius);
  const leftTab = add(body, 'retaining-tab-left', tab, materials.bronze);
  const rightTab = add(body, 'retaining-tab-right', tab, materials.bronze);
  leftTab.position.set(-TAB_X, TAB_Y, 0);
  rightTab.position.set(TAB_X, TAB_Y, 0);

  const outer = silhouette(radius, 1);
  const inner = silhouette(radius, BEZEL_INNER);
  add(pin, 'bezel', brushed(solid(contour(outer, inner), 0, BEZEL_TOP, 0.024), 'turned'), materials.brass);
  add(
    pin,
    'retaining-lip',
    // Slightly wider than the opening, so that no gap can show against the bezel.
    solid(contour(silhouette(radius, BEZEL_INNER + 0.012), silhouette(radius, LIP_INNER)), 0.03, 0.092, 0.009, 2),
    materials.bronze,
  );
  add(pin, 'pin-hardware', pinHardwareGeometry(radius), materials.bronze);
  add(
    pin,
    'anodized-floor',
    polarSurface(radius, BEZEL_INNER, 20, (t) => FLOOR_Z + 0.003 * Math.cos(t * TAU * 5)),
    materials.floor,
  );

  const icon = ICONS[role]();
  add(pin, 'icon-relief', fuse(icon.relief), materials.icon);
  add(pin, 'icon-accent', fuse(icon.accent), materials.bronze);

  add(pin, 'smoked-glass', polarSurface(radius, BEZEL_INNER, 10, glassHeight), materials.glass, 1);
  add(
    pin,
    'glass-glint',
    sliver(radius, 0.7, 0.03, 112, 158, (scale) => glassHeight(scale / BEZEL_INNER) + 0.002),
    materials.glint,
    2,
  );
  add(pin, 'edge-wink', sliver(radius, 0.9225, 0.03, 28, 72, () => BEZEL_TOP + 0.0015), materials.wink, 3);

  let disposed = false;

  const setPose = (seconds: number, phase: DutyPhase, reduced: boolean): void => {
    if (disposed) return;
    const pose = POSES[phase];
    const time = loopTime(seconds);
    const sway = (period: number): number => (reduced ? 0 : Math.sin((time / period) * TAU));

    const yawOffset = pose.yawSway * sway(pose.yawPeriod);
    rig.rotation.set(pose.pitch + pose.pitchSway * sway(pose.pitchPeriod), pose.yaw + yawOffset, pose.roll);
    pin.position.z = reduced
      ? pose.restLift
      : pose.liftTravel * (0.5 - 0.5 * Math.cos((time / LIFT_PERIOD) * TAU));

    const tabAngle = TAB_PARKED + (TAB_CLOSED - TAB_PARKED) * pose.tabs;
    rightTab.rotation.z = tabAngle;
    leftTab.rotation.z = Math.PI - tabAngle;

    materials.glass.opacity = pose.glassOpacity;
    materials.glint.opacity = (phase === 'blocked' ? 0.22 : 0.42) + yawOffset * 0.8;
    materials.wink.opacity = pose.wink * (reduced ? 0.25 : winkAt(time));

    for (const mark of statusMarks) {
      const shown = mark.phase === phase;
      mark.mesh.visible = shown;
      if (shown) {
        materials.status.color.copy(mark.color);
        materials.status.emissive.copy(mark.color);
      }
    }
    root.userData['phase'] = phase;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    for (const geometry of geometries) geometry.dispose();
    for (const material of Object.values(materials)) material.dispose();
  };

  setPose(0, 'available', true);
  return { root, setPose, dispose };
}
