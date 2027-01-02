/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Fuel cell trolley: a service dolly carrying eight replaceable hexagonal fuel cartridges.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +X right, +Y up, +Z front (the side cartridges are loaded from).
 *   Ground is Y = 0. The envelope is X ±0.49, Y 0..0.89, Z ±0.43, and every moving part stays
 *   inside it, including a cartridge at full extraction.
 *
 * INTEGRATION
 *   const trolley = cellTrolley(seed);
 *   parent.add(trolley.group);                                   // place, turn or scale `group`
 *   trolley.tick(clockSeconds, fill, activity, reducedMotion);   // once per frame
 *   trolley.dispose();                                           // once the prop is retired
 *
 * STATUS INPUTS OF tick
 *   seconds   Scene clock in seconds, ABSOLUTE and increasing. It is not a frame delta.
 *             A clock that stops, goes backwards or is not finite simply lets no time pass.
 *   fill      Normalised stock, clamped to 0..1. Zero is the only value showing an empty bay and
 *             one the only value showing a full bay; anything between shows one to seven cells.
 *   activity  Normalised service activity, clamped to 0..1. Any positive value sends a soft
 *             charge light around the busbars; the value sets its strength, never its speed.
 *   reduced   Reduced motion. Stock settles at once and the busbars hold a steady, even glow, so
 *             the picture depends on fill and activity only, never on time.
 *   A fill or activity that is not finite is ignored and the last valid value is kept.
 *   The first tick settles directly on the requested state instead of replaying the loading.
 *
 * OWNERSHIP
 *   The prop owns its sixteen meshes with their geometries, materials and instance buffers; none
 *   are shared between trolleys. The caller owns `group` placement, lights, shadow flags and
 *   anything it adds to `group`. dispose() removes and releases the owned meshes only.
 */
import {
  Box3,
  BufferGeometry,
  CatmullRomCurve3,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Sphere,
  Vector3,
  type Material,
} from 'three';

export interface CellTrolley {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Number of cartridges in a full bay. */
export const CELL_TROLLEY_SLOTS = 8;

// ---------------------------------------------------------------------------------------------
// Dimensions and timing
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SIDES = [-1, 1] as const;

const COLUMNS = 4;
const COLUMN_PITCH = 0.17;
const ROW_OFFSET = 0.09;
/** The bay leans back so that gravity keeps the cartridges seated. */
const BAY_RAKE = (10 * Math.PI) / 180;
const BAY_HEIGHT = 0.385;
const BAY_DEPTH = -0.15;

/** Distance from the socket plate to the back of a seated cartridge. */
const SEAT_DEPTH = 0.03;
/** Travel between a seated cartridge and one just clear of its socket. */
const EXTRACTION = 0.145;
const CARTRIDGE_MIDDLE = 0.18;
/** Keeps instance matrices invertible while a cartridge is being presented. */
const SMALLEST_SCALE = 0.02;

const SECONDS_PER_CARTRIDGE = 0.7;
const VALVE_TURN = Math.PI / 2;

const WHEEL_RADIUS = 0.095;
const WHEEL_X = 0.435;
const WHEEL_Z = 0.28;

const BUSBAR_HEIGHTS = [0.66, 0.745] as const;
const LAMPS_PER_BAR = 12;
const LAMP_COUNT = LAMPS_PER_BAR * 2;
const LAMP_SPAN = 0.6;
/** Two soft pulses share one loop, so a given lamp swells once every 3.6 seconds. */
const LOOP_SECONDS = 7.2;
const PULSES = 2;
const PULSE_HALF_WIDTH = 0.3;
const CHARGE_TIME_CONSTANT = 0.8;
const LAMP_REST = 0.1;
const LAMP_SWELL = 0.7;
const LAMP_STEADY = 0.45;

/** Longer than a complete loading, so a suspended tab always resumes on a settled bay. */
const LONGEST_STEP = 10;

// Linear light values of a lamp, dark then fully lit.
const LAMP_OFF_R = 0.016;
const LAMP_OFF_G = 0.028;
const LAMP_OFF_B = 0.024;
const LAMP_ON_R = 0.5;
const LAMP_ON_G = 0.94;
const LAMP_ON_B = 0.74;

const YAW_FRONT = 0;
const YAW_REAR = Math.PI;
const yawOutward = (side: number): number => (side * Math.PI) / 2;

// ---------------------------------------------------------------------------------------------
// Scalars
// ---------------------------------------------------------------------------------------------

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function smooth(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function cartridgesForFill(fill: number): number {
  if (fill <= 1e-6) return 0;
  if (fill >= 1 - 1e-6) return CELL_TROLLEY_SLOTS;
  return Math.min(CELL_TROLLEY_SLOTS - 1, Math.max(1, Math.round(fill * CELL_TROLLEY_SLOTS)));
}

/** Mulberry32. Any number is accepted as a seed, including fractions and non-finite values. */
function seededRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  let state = (Math.trunc(safe) ^ Math.trunc((safe % 1) * 0x7fffffff)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// Geometry construction (runs once, while the prop is created)
// ---------------------------------------------------------------------------------------------

/** Indexed triangles with normals and a grey shade that multiplies the material colour. */
class Surface {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly shades: number[] = [];
  readonly indices: number[] = [];

  vertex(
    x: number,
    y: number,
    z: number,
    normalX: number,
    normalY: number,
    normalZ: number,
    shade: number,
  ): number {
    const index = this.shades.length;
    this.positions.push(x, y, z);
    this.normals.push(normalX, normalY, normalZ);
    this.shades.push(shade);
    return index;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** Appends a part. `place` must be rigid: rotation and translation only. */
  add(part: Surface, place: Matrix4, shade = 1): this {
    const offset = this.shades.length;
    const point = new Vector3();
    const normal = new Vector3();
    part.shades.forEach((partShade, i) => {
      point.fromArray(part.positions, i * 3).applyMatrix4(place);
      normal.fromArray(part.normals, i * 3).transformDirection(place);
      this.vertex(point.x, point.y, point.z, normal.x, normal.y, normal.z, partShade * shade);
    });
    for (const index of part.indices) this.indices.push(index + offset);
    return this;
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute(
      'color',
      new Float32BufferAttribute(
        this.shades.flatMap((shade) => [shade, shade, shade]),
        3,
      ),
    );
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

interface Facet {
  readonly ring: readonly Vector3[];
  readonly shade: number;
}

/** Flat-shaded convex solid. Winding is derived from the solid's centre, not from ring order. */
function convex(facets: readonly Facet[]): Surface {
  const surface = new Surface();
  const centre = new Vector3();
  let points = 0;
  for (const facet of facets) {
    for (const point of facet.ring) {
      centre.add(point);
      points += 1;
    }
  }
  centre.divideScalar(Math.max(1, points));

  const along = new Vector3();
  const across = new Vector3();
  const normal = new Vector3();
  const outward = new Vector3();
  for (const { ring, shade } of facets) {
    const [first, second, third] = ring;
    if (!first || !second || !third) continue;
    along.subVectors(second, first);
    across.subVectors(third, first);
    normal.crossVectors(along, across).normalize();
    const reversed = normal.dot(outward.subVectors(first, centre)) < 0;
    if (reversed) normal.negate();
    const base = surface.shades.length;
    for (const point of ring) {
      surface.vertex(point.x, point.y, point.z, normal.x, normal.y, normal.z, shade);
    }
    for (let i = 1; i < ring.length - 1; i += 1) {
      if (reversed) surface.triangle(base, base + i + 1, base + i);
      else surface.triangle(base, base + i, base + i + 1);
    }
  }
  return surface;
}

type Axis = 0 | 1 | 2;
type Signs = readonly [number, number, number];
const AXES = [0, 1, 2] as const;
const NEXT_AXIS = [1, 2, 0] as const;
const LAST_AXIS = [2, 0, 1] as const;
const FACE_RING = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/** Box with real chamfers. Chamfers are lightened by `wear`, as handled metal edges are. */
function box(width: number, height: number, depth: number, chamfer = 0.004, wear = 0.3): Surface {
  const halfX = width / 2;
  const halfY = height / 2;
  const halfZ = depth / 2;
  const cut = Math.min(chamfer, Math.min(halfX, halfY, halfZ) * 0.8);
  const edge = 1 + wear;
  const corner = (face: Axis, signs: Signs): Vector3 =>
    new Vector3(
      signs[0] * (halfX - (face === 0 ? 0 : cut)),
      signs[1] * (halfY - (face === 1 ? 0 : cut)),
      signs[2] * (halfZ - (face === 2 ? 0 : cut)),
    );

  const facets: Facet[] = [];
  for (const axis of AXES) {
    const signs = (along: number, next: number, last: number): Signs =>
      axis === 0 ? [along, next, last] : axis === 1 ? [last, along, next] : [next, last, along];
    const nextAxis = NEXT_AXIS[axis];
    const lastAxis = LAST_AXIS[axis];
    for (const along of SIDES) {
      facets.push({
        ring: FACE_RING.map(([next, last]) => corner(axis, signs(along, next, last))),
        shade: 1,
      });
    }
    for (const next of SIDES) {
      for (const last of SIDES) {
        facets.push({
          ring: [
            corner(nextAxis, signs(-1, next, last)),
            corner(nextAxis, signs(1, next, last)),
            corner(lastAxis, signs(1, next, last)),
            corner(lastAxis, signs(-1, next, last)),
          ],
          shade: edge,
        });
      }
    }
  }
  for (const x of SIDES) {
    for (const y of SIDES) {
      for (const z of SIDES) {
        facets.push({ ring: AXES.map((axis) => corner(axis, [x, y, z])), shade: edge });
      }
    }
  }
  return convex(facets);
}

/** Convex [z, y] outline extruded along X, with both faces bevelled. */
function plate(
  outline: readonly (readonly [number, number])[],
  fromX: number,
  toX: number,
  bevel: number,
  wear: number,
): Surface {
  let centreZ = 0;
  let centreY = 0;
  for (const [z, y] of outline) {
    centreZ += z / outline.length;
    centreY += y / outline.length;
  }
  let reach = 0;
  for (const [z, y] of outline) reach += Math.hypot(z - centreZ, y - centreY) / outline.length;
  const inset = 1 - bevel / reach;
  const ring = (x: number, scale: number): Vector3[] =>
    outline.map(
      ([z, y]) => new Vector3(x, centreY + (y - centreY) * scale, centreZ + (z - centreZ) * scale),
    );
  const rings = [
    ring(fromX, inset),
    ring(fromX + bevel, 1),
    ring(toX - bevel, 1),
    ring(toX, inset),
  ];

  const facets: Facet[] = [];
  rings.forEach((current, layer) => {
    if (layer === 0 || layer === rings.length - 1) facets.push({ ring: current, shade: 1 });
    const following = rings[layer + 1];
    if (!following) return;
    current.forEach((a, i) => {
      const next = (i + 1) % current.length;
      const b = current[next];
      const c = following[next];
      const d = following[i];
      if (b && c && d) facets.push({ ring: [a, b, c, d], shade: layer === 1 ? 1 : 1 + wear });
    });
  });
  return convex(facets);
}

type Profile = readonly (readonly [radius: number, z: number])[];

interface RevolveStyle {
  /** Flat facets, for hexagonal parts, instead of smooth shading around the axis. */
  readonly flat?: boolean;
  /** Lightening applied to sloped sections of the profile. */
  readonly wear?: number;
  /** Angle of the first vertex, measured from +X towards +Y. */
  readonly start?: number;
}

/**
 * Turns a [radius, z] profile around +Z. The surface faces outwards where the profile rises
 * along +Z, so solids are listed from their back centre to their front centre.
 */
function revolve(profile: Profile, segments: number, style: RevolveStyle = {}): Surface {
  const { flat = false, wear = 0, start = 0 } = style;
  const surface = new Surface();
  const step = TAU / segments;
  const apothem = flat ? Math.cos(step / 2) : 1;
  for (let k = 1; k < profile.length; k += 1) {
    const from = profile[k - 1];
    const to = profile[k];
    if (!from || !to) continue;
    const [fromRadius, fromZ] = from;
    const [toRadius, toZ] = to;
    const rise = toZ - fromZ;
    const spread = (toRadius - fromRadius) * apothem;
    const length = Math.hypot(rise, spread);
    if (length < 1e-9) continue;
    const radial = rise / length;
    const axial = -spread / length;
    const shade = Math.abs(rise) > 1e-6 && Math.abs(spread) > 1e-6 ? 1 + wear : 1;
    const point = (radius: number, z: number, angle: number, facing: number): number =>
      surface.vertex(
        radius * Math.cos(angle),
        radius * Math.sin(angle),
        z,
        radial * Math.cos(facing),
        radial * Math.sin(facing),
        axial,
        shade,
      );
    for (let i = 0; i < segments; i += 1) {
      const angleA = start + i * step;
      const angleB = start + (i + 1) * step;
      const facingA = flat ? angleA + step / 2 : angleA;
      const facingB = flat ? facingA : angleB;
      const a = point(fromRadius, fromZ, angleA, facingA);
      const b = point(fromRadius, fromZ, angleB, facingB);
      const c = point(toRadius, toZ, angleB, facingB);
      const d = point(toRadius, toZ, angleA, facingA);
      if (fromRadius > 0) surface.triangle(a, b, c);
      if (toRadius > 0) surface.triangle(a, c, d);
    }
  }
  return surface;
}

/** Hexagonal revolve with a vertex at the top. */
function hexagon(profile: Profile, wear = 0.3): Surface {
  return revolve(profile, 6, { flat: true, wear, start: Math.PI / 2 });
}

/** Ribbed thermal sleeve following a smooth path. Its open ends are meant to sit in ferrules. */
function sleevedHose(path: readonly Vector3[], radius: number, rings: number): Surface {
  const sides = 10;
  const surface = new Surface();
  const curve = new CatmullRomCurve3([...path]);
  const frames = curve.computeFrenetFrames(rings, false);
  const centre = new Vector3();
  const direction = new Vector3();
  for (let i = 0; i <= rings; i += 1) {
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    if (!normal || !binormal) throw new Error('cellTrolley: incomplete hose frame');
    curve.getPointAt(i / rings, centre);
    const groove = i % 4 > 1;
    const ringRadius = groove ? radius * 0.86 : radius;
    for (let j = 0; j <= sides; j += 1) {
      const angle = (j / sides) * TAU;
      direction
        .copy(normal)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(binormal, Math.sin(angle));
      surface.vertex(
        centre.x + direction.x * ringRadius,
        centre.y + direction.y * ringRadius,
        centre.z + direction.z * ringRadius,
        direction.x,
        direction.y,
        direction.z,
        groove ? 0.68 : 1,
      );
    }
  }
  const stride = sides + 1;
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * stride + j;
      const d = a + stride;
      surface.triangle(a, a + 1, d + 1);
      surface.triangle(a, d + 1, d);
    }
  }
  return surface;
}

function at(x: number, y: number, z: number, yaw = YAW_FRONT): Matrix4 {
  return new Matrix4().makeRotationY(yaw).setPosition(x, y, z);
}

/** Position in the raked bay: origin at the centre of the socket plate, +Z out of the sockets. */
function inBay(x: number, y: number, z: number): Matrix4 {
  return new Matrix4()
    .makeRotationX(-BAY_RAKE)
    .setPosition(0, BAY_HEIGHT, BAY_DEPTH)
    .multiply(new Matrix4().makeTranslation(x, y, z));
}

function addRod(target: Surface, from: Vector3, to: Vector3, radius: number, segments = 12): void {
  const direction = new Vector3().subVectors(to, from);
  const length = direction.length();
  const turn = new Quaternion().setFromUnitVectors(
    new Vector3(0, 0, 1),
    direction.divideScalar(length),
  );
  const rod = revolve(
    [
      [0, 0],
      [radius, 0],
      [radius, length],
      [0, length],
    ],
    segments,
  );
  target.add(rod, new Matrix4().compose(from, turn, new Vector3(1, 1, 1)));
}

function slotPosition(slot: number): { readonly x: number; readonly y: number } {
  const upper = slot >= COLUMNS;
  const column = slot % COLUMNS;
  const stagger = (upper ? 1 : -1) * (COLUMN_PITCH / 4);
  return {
    x: (column - (COLUMNS - 1) / 2) * COLUMN_PITCH + stagger,
    y: upper ? ROW_OFFSET : -ROW_OFFSET,
  };
}

// ---------------------------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------------------------

/** Dolly, fenders, bay walls, plinth: everything in charcoal paint. */
function buildFrame(random: () => number): Surface {
  const frame = new Surface();
  const wear = 0.5;
  const tone = (): number => 0.92 + random() * 0.16;
  frame.add(box(0.76, 0.05, 0.8, 0.008, wear), at(0, 0.165, 0), tone());
  frame.add(box(0.7, 0.05, 0.036, 0.008, wear), at(0, 0.165, 0.407), tone());
  for (const x of SIDES) {
    for (const z of SIDES) {
      frame.add(box(0.04, 0.07, 0.06, 0.006, wear), at(x * 0.34, 0.12, z * WHEEL_Z), tone());
      frame.add(box(0.11, 0.022, 0.26, 0.007, wear), at(x * WHEEL_X, 0.211, z * WHEEL_Z), tone());
      frame.add(box(0.1, 0.05, 0.012, 0.004, wear), at(x * WHEEL_X, 0.185, z * 0.404), tone());
    }
    frame.add(box(0.03, 0.08, 0.03, 0.006, wear), at(x * 0.34, 0.22, -0.385), tone());
    frame.add(
      plate(
        [
          [-0.22, 0.185],
          [-0.22, 0.64],
          [-0.06, 0.64],
          [0.08, 0.56],
          [0.16, 0.3],
          [0.16, 0.185],
        ],
        x < 0 ? -0.405 : 0.38,
        x < 0 ? -0.38 : 0.405,
        0.006,
        wear,
      ),
      at(0, 0, 0),
      tone(),
    );
  }
  frame.add(box(0.74, 0.37, 0.15, 0.01, wear), at(0, 0.375, -0.275), tone());
  frame.add(box(0.765, 0.018, 0.17, 0.005, wear), inBay(0, 0.195, 0.085), tone());
  for (const z of [0.345, 0.365, 0.385]) {
    frame.add(box(0.36, 0.008, 0.01, 0.003, wear), at(-0.12, 0.192, z), tone());
  }
  return frame;
}

/** Tyres, grips, bumper strip and the dark recesses behind sockets and louvers. */
function buildRubber(): Surface {
  const rubber = new Surface();
  const tyre = revolve(
    [
      [0.06, -0.035],
      [0.087, -0.035],
      [WHEEL_RADIUS, -0.027],
      [WHEEL_RADIUS, -0.006],
      [0.089, -0.003],
      [0.089, 0.003],
      [WHEEL_RADIUS, 0.006],
      [WHEEL_RADIUS, 0.027],
      [0.087, 0.035],
      [0.06, 0.035],
    ],
    32,
    { wear: 0.35 },
  );
  const gripProfile: (readonly [number, number])[] = [
    [0.014, -0.11],
    [0.0175, -0.108],
  ];
  for (let rib = 0; rib < 8; rib += 1) {
    const z = -0.104 + rib * 0.026;
    gripProfile.push([0.0175, z], [0.02, z + 0.003], [0.02, z + 0.015], [0.0175, z + 0.018]);
  }
  gripProfile.push([0.0175, 0.108], [0.014, 0.11]);
  const grip = revolve(gripProfile, 16, { wear: 0.25 });

  for (const x of SIDES) {
    for (const z of SIDES) {
      rubber.add(tyre, at(x * WHEEL_X, WHEEL_RADIUS, z * WHEEL_Z, yawOutward(x)));
    }
    rubber.add(grip, at(x * 0.17, 0.87, -0.41, yawOutward(x)));
    rubber.add(box(0.006, 0.32, 0.235, 0.002), at(x * 0.405, 0.425, -0.085));
  }
  rubber.add(box(0.5, 0.022, 0.01, 0.003), at(0, 0.165, 0.425));
  rubber.add(box(0.52, 0.27, 0.006, 0.002), at(0, 0.37, -0.35));
  rubber.add(box(0.77, 0.38, 0.03, 0.004), inBay(0, 0, -0.015));
  return rubber;
}

/** Hubs, axles, cradle rails and the push handle. */
function buildSteel(): Surface {
  const steel = new Surface();
  const hub = revolve(
    [
      [0, -0.032],
      [0.05, -0.032],
      [0.062, -0.026],
      [0.062, 0.026],
      [0.05, 0.032],
      [0.018, 0.032],
      [0.018, 0.044],
      [0.012, 0.049],
      [0, 0.049],
    ],
    24,
    { wear: 0.15 },
  );
  for (const z of SIDES) {
    for (const x of SIDES) {
      steel.add(hub, at(x * WHEEL_X, WHEEL_RADIUS, z * WHEEL_Z, yawOutward(x)));
    }
    addRod(
      steel,
      new Vector3(-0.42, WHEEL_RADIUS, z * WHEEL_Z),
      new Vector3(0.42, WHEEL_RADIUS, z * WHEEL_Z),
      0.014,
    );
  }
  for (const y of [0, -0.178]) steel.add(box(0.78, 0.016, 0.014, 0.003, 0.2), inBay(0, y, 0.2));
  for (const x of SIDES) {
    addRod(steel, new Vector3(x * 0.34, 0.17, -0.385), new Vector3(x * 0.34, 0.87, -0.41), 0.014);
  }
  addRod(steel, new Vector3(-0.36, 0.87, -0.41), new Vector3(0.36, 0.87, -0.41), 0.014);
  addRod(steel, new Vector3(-0.34, 0.45, -0.395), new Vector3(0.34, 0.45, -0.395), 0.01);
  return steel;
}

/** Busbar clamps, equalisation manifold, valve body, regulator stems and hose ferrules. */
function buildBrass(): Surface {
  const brass = new Surface();
  for (const x of SIDES) {
    for (const y of BUSBAR_HEIGHTS) {
      brass.add(box(0.026, 0.048, 0.038, 0.004, 0.2), at(x * 0.345, y, -0.165));
    }
    brass.add(box(0.014, 0.085, 0.012, 0.003, 0.2), at(x * 0.345, 0.7025, -0.145));
  }

  addRod(brass, new Vector3(-0.3, 0.24, 0.3), new Vector3(0.3, 0.24, 0.3), 0.014, 16);
  for (const x of [-0.26, 0.1]) {
    brass.add(box(0.022, 0.05, 0.024, 0.004, 0.2), at(x, 0.21, 0.3));
  }
  brass.add(
    revolve(
      [
        [0, -0.02],
        [0.018, -0.02],
        [0.024, -0.014],
        [0.024, 0.014],
        [0.018, 0.02],
        [0.012, 0.022],
        [0.012, 0.04],
        [0.007, 0.042],
        [0.007, 0.058],
        [0, 0.058],
      ],
      20,
      { wear: 0.15 },
    ),
    at(0.2, 0.24, 0.3),
  );
  const reliefCap = hexagon(
    [
      [0.017, 0],
      [0.017, 0.03],
      [0.012, 0.036],
      [0, 0.036],
    ],
    0.2,
  );
  for (const x of [-0.2, -0.1]) brass.add(reliefCap, at(x, 0.24, 0.3));

  const stem = hexagon(
    [
      [0.01, 0],
      [0.01, 0.018],
      [0.018, 0.022],
      [0.018, 0.044],
      [0.014, 0.05],
      [0, 0.05],
    ],
    0.2,
  );
  const upright = new Matrix4().makeRotationX(-Math.PI / 2);
  for (const x of [-0.25, 0, 0.25]) brass.add(stem, at(x, 0.768, -0.29).multiply(upright));

  const wideFerrule = revolve(
    [
      [0.024, 0],
      [0.024, 0.02],
      [0.02, 0.024],
      [0.016, 0.024],
    ],
    16,
    { wear: 0.15 },
  );
  const narrowFerrule = revolve(
    [
      [0.017, -0.01],
      [0.017, 0.012],
      [0.014, 0.015],
      [0.01, 0.015],
    ],
    16,
    { wear: 0.15 },
  );
  for (const x of SIDES) {
    brass.add(wideFerrule, at(x * 0.345, 0.7, -0.285, yawOutward(x)));
    brass.add(wideFerrule, at(x * 0.365, 0.36, -0.285, yawOutward(x)));
    brass.add(narrowFerrule, at(x * 0.3, 0.24, 0.3, yawOutward(x)));
    brass.add(narrowFerrule, at(x * 0.392, 0.25, 0.16));
  }
  return brass;
}

/** Two busbars and the shed insulators holding them off the regulators. */
function buildCeramic(): Surface {
  const ceramic = new Surface();
  const insulator = revolve(
    [
      [0.012, 0],
      [0.012, 0.006],
      [0.022, 0.01],
      [0.022, 0.016],
      [0.013, 0.02],
      [0.013, 0.028],
      [0.022, 0.032],
      [0.022, 0.038],
      [0.012, 0.042],
      [0.012, 0.058],
    ],
    16,
  );
  for (const y of BUSBAR_HEIGHTS) {
    ceramic.add(box(0.72, 0.04, 0.03, 0.006, 0.06), at(0, y, -0.165));
    for (const x of [-0.25, 0, 0.25]) ceramic.add(insulator, at(x, y, -0.235));
  }
  return ceramic;
}

/** Three finned power regulators standing on the plinth. */
function buildMint(random: () => number): Surface {
  const mint = new Surface();
  for (const x of [-0.25, 0, 0.25]) {
    const tone = 0.96 + random() * 0.08;
    mint.add(box(0.2, 0.21, 0.12, 0.012, 0.1), at(x, 0.665, -0.29), tone);
    for (const offset of [-0.082, -0.058, -0.034, 0.034, 0.058, 0.082]) {
      mint.add(box(0.012, 0.04, 0.11, 0.003, 0.1), at(x + offset, 0.78, -0.29), tone);
    }
  }
  return mint;
}

/** Amber thermal sleeving: regulator loops at the sides, manifold leads at the front. */
function buildHoses(): Surface {
  const hoses = new Surface();
  const here = at(0, 0, 0);
  for (const x of SIDES) {
    hoses.add(
      sleevedHose(
        [
          new Vector3(x * 0.345, 0.7, -0.285),
          new Vector3(x * 0.395, 0.695, -0.285),
          new Vector3(x * 0.435, 0.63, -0.295),
          new Vector3(x * 0.44, 0.5, -0.3),
          new Vector3(x * 0.415, 0.39, -0.295),
          new Vector3(x * 0.36, 0.36, -0.285),
        ],
        0.018,
        60,
      ),
      here,
    );
    hoses.add(
      sleevedHose(
        [
          new Vector3(x * 0.3, 0.24, 0.3),
          new Vector3(x * 0.36, 0.243, 0.285),
          new Vector3(x * 0.39, 0.248, 0.22),
          new Vector3(x * 0.392, 0.25, 0.155),
        ],
        0.012,
        28,
      ),
      here,
    );
  }
  return hoses;
}

/** Handwheel turning around its own +Z. The single knob makes the rotation readable. */
function buildValveWheel(): Surface {
  const wheel = new Surface();
  const rim: (readonly [number, number])[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const angle = (i / 8) * TAU;
    rim.push([0.038 + 0.006 * Math.cos(angle), 0.006 * Math.sin(angle)]);
  }
  wheel.add(revolve(rim, 32), at(0, 0, 0));
  wheel.add(
    revolve(
      [
        [0, -0.006],
        [0.011, -0.006],
        [0.011, 0.007],
        [0.008, 0.01],
        [0, 0.01],
      ],
      16,
    ),
    at(0, 0, 0),
  );
  for (let spoke = 0; spoke < 3; spoke += 1) {
    const place = new Matrix4()
      .makeRotationZ((spoke / 3) * TAU + Math.PI / 2)
      .multiply(at(0.02, 0, 0));
    wheel.add(box(0.034, 0.008, 0.006, 0.002, 0.05), place, 0.94);
  }
  wheel.add(
    revolve(
      [
        [0.005, 0.002],
        [0.005, 0.008],
        [0.008, 0.011],
        [0.008, 0.017],
        [0.006, 0.02],
        [0, 0.02],
      ],
      12,
    ),
    at(0, 0.038, 0),
  );
  return wheel;
}

function buildSocketCollar(): Surface {
  return hexagon(
    [
      [0.086, 0],
      [0.086, 0.045],
      [0.08, 0.055],
      [0.072, 0.055],
      [0.066, 0.047],
      [0.066, 0],
    ],
    0.25,
  );
}

function buildSocketContact(): Surface {
  const contact = new Surface();
  const here = at(0, 0, 0);
  contact.add(
    revolve(
      [
        [0.036, 0],
        [0.036, 0.01],
        [0.032, 0.014],
        [0.024, 0.014],
        [0.024, 0],
      ],
      16,
      { wear: 0.15 },
    ),
    here,
  );
  contact.add(
    revolve(
      [
        [0.012, 0],
        [0.012, 0.02],
        [0.008, 0.026],
        [0, 0.026],
      ],
      16,
      { wear: 0.15 },
    ),
    here,
  );
  return contact;
}

// Cartridge parts share one frame: Z = 0 is the rear face, +Z points out of the bay.

function buildCartridgeShell(): Surface {
  const shell = new Surface();
  const here = at(0, 0, 0);
  shell.add(
    hexagon([
      [0, 0],
      [0.052, 0],
      [0.062, 0.01],
      [0.062, 0.052],
    ]),
    here,
  );
  shell.add(
    hexagon([
      [0.056, 0.322],
      [0.056, 0.338],
      [0.048, 0.346],
      [0, 0.346],
    ]),
    here,
  );
  return shell;
}

function buildCartridgeSleeve(): Surface {
  const profile: (readonly [number, number])[] = [[0.055, 0.05]];
  for (let rib = 0; rib < 7; rib += 1) {
    const z = 0.06 + rib * 0.035;
    profile.push([0.072, z], [0.078, z + 0.005], [0.078, z + 0.025], [0.072, z + 0.03]);
  }
  profile.push([0.072, 0.304], [0.078, 0.309], [0.078, 0.318], [0.066, 0.33], [0.054, 0.33]);
  return hexagon(profile, 0.12);
}

/** Rear contact and front pull handle. The contact is round, so the handle can turn to latch. */
function buildCartridgeHandle(): Surface {
  const handle = new Surface();
  const here = at(0, 0, 0);
  handle.add(
    revolve(
      [
        [0, -0.004],
        [0.03, -0.004],
        [0.034, 0],
        [0.034, 0.004],
      ],
      16,
      { wear: 0.15 },
    ),
    here,
  );
  handle.add(
    revolve(
      [
        [0.018, 0.344],
        [0.018, 0.354],
        [0.014, 0.358],
        [0, 0.358],
      ],
      16,
      { wear: 0.15 },
    ),
    here,
  );
  handle.add(box(0.084, 0.017, 0.014, 0.004, 0.2), at(0, 0, 0.363));
  return handle;
}

function louverPlaces(random: () => number): Matrix4[] {
  const places: Matrix4[] = [];
  const add = (x: number, y: number, z: number, yaw: number): void => {
    const tilt = -0.6 + (random() - 0.5) * 0.08;
    places.push(at(x, y, z, yaw).multiply(new Matrix4().makeRotationX(tilt)));
  };
  for (const x of SIDES) {
    for (let i = 0; i < 7; i += 1) add(x * 0.413, 0.29 + i * 0.045, -0.085, yawOutward(x));
    for (let i = 0; i < 5; i += 1) add(x * 0.15, 0.27 + i * 0.05, -0.358, YAW_REAR);
  }
  return places;
}

function boltPlaces(random: () => number): Matrix4[] {
  const places: Matrix4[] = [];
  const add = (x: number, y: number, z: number, yaw: number): void => {
    places.push(at(x, y, z, yaw).multiply(new Matrix4().makeRotationZ(random() * TAU)));
  };
  for (const x of SIDES) {
    for (const z of SIDES) {
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * TAU + 0.3;
        add(
          x * (WHEEL_X + 0.031),
          WHEEL_RADIUS + Math.sin(angle) * 0.036,
          z * WHEEL_Z + Math.cos(angle) * 0.036,
          yawOutward(x),
        );
      }
    }
    add(x * 0.405, 0.24, -0.2, yawOutward(x));
    add(x * 0.405, 0.62, -0.2, yawOutward(x));
    add(x * 0.405, 0.612, -0.07, yawOutward(x));
    add(x * 0.405, 0.25, 0.13, yawOutward(x));
    add(x * 0.3, 0.165, 0.42, YAW_FRONT);
    for (const regulator of [-0.25, 0, 0.25]) add(regulator + x * 0.07, 0.6, -0.23, YAW_FRONT);
  }
  return places;
}

/** Lamps in loop order: along the lower bar to the right, then back along the upper bar. */
function lampPlaces(): Matrix4[] {
  const places: Matrix4[] = [];
  const spacing = LAMP_SPAN / (LAMPS_PER_BAR - 1);
  const [lower, upper] = BUSBAR_HEIGHTS;
  for (let i = 0; i < LAMPS_PER_BAR; i += 1) {
    places.push(at(-LAMP_SPAN / 2 + i * spacing, lower, -0.15));
  }
  for (let i = 0; i < LAMPS_PER_BAR; i += 1) {
    places.push(at(LAMP_SPAN / 2 - i * spacing, upper, -0.15));
  }
  return places;
}

// ---------------------------------------------------------------------------------------------
// Prop
// ---------------------------------------------------------------------------------------------

/**
 * Creates one independent trolley. The seed varies paint tone, louver tilt, bolt orientation and
 * sleeve tint; it never changes dimensions, capacity or timing.
 */
export function cellTrolley(seed: number): CellTrolley {
  const random = seededRandom(seed);
  const group = new Group();
  group.name = 'cellTrolley';

  const materials: Material[] = [];
  const meshes: Mesh[] = [];
  const instancedMeshes: InstancedMesh[] = [];

  const pbr = (color: number, roughness: number, metalness: number): MeshStandardMaterial => {
    const material = new MeshStandardMaterial({
      color,
      roughness,
      metalness,
      vertexColors: true,
    });
    materials.push(material);
    return material;
  };
  const charcoal = pbr(0x3a4046, 0.6, 0.4);
  const rubber = pbr(0x17191b, 0.93, 0);
  const steel = pbr(0x8c969c, 0.38, 0.6);
  const brass = pbr(0xc49a4a, 0.32, 0.68);
  const ceramic = pbr(0xe2ded2, 0.3, 0);
  const mint = pbr(0xa9cdbb, 0.48, 0.1);
  const amber = pbr(0xc8832c, 0.74, 0.03);
  // Unlit on purpose: a lamp gives light rather than receiving it. Its colours never exceed one.
  const lampGlass = new MeshBasicMaterial({ color: 0xffffff });
  materials.push(lampGlass);

  const own = <T extends Mesh>(mesh: T, name: string): T => {
    mesh.name = `cellTrolley.${name}`;
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const single = (name: string, surface: Surface, material: Material): Mesh =>
    own(new Mesh(surface.geometry(), material), name);
  const repeated = (
    name: string,
    surface: Surface,
    material: Material,
    places: readonly Matrix4[],
  ): InstancedMesh => {
    const mesh = own(new InstancedMesh(surface.geometry(), material, places.length), name);
    places.forEach((place, i) => {
      mesh.setMatrixAt(i, place);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    instancedMeshes.push(mesh);
    return mesh;
  };

  const socketPlaces: Matrix4[] = [];
  const seats: Matrix4[] = [];
  for (let slot = 0; slot < CELL_TROLLEY_SLOTS; slot += 1) {
    const { x, y } = slotPosition(slot);
    socketPlaces.push(inBay(x, y, 0));
    seats.push(inBay(x, y, SEAT_DEPTH));
  }

  single('frame', buildFrame(random), charcoal);
  single('rubber', buildRubber(), rubber);
  single('steel', buildSteel(), steel);
  single('brass', buildBrass(), brass);
  single('ceramic', buildCeramic(), ceramic);
  single('regulators', buildMint(random), mint);
  single('hoses', buildHoses(), amber);
  const valveWheel = single('valveWheel', buildValveWheel(), ceramic);
  valveWheel.matrixAutoUpdate = true;
  valveWheel.position.set(0.2, 0.24, 0.358);

  repeated('louvers', box(0.22, 0.026, 0.008, 0.002, 0.4), charcoal, louverPlaces(random));
  repeated(
    'bolts',
    hexagon(
      [
        [0.008, 0],
        [0.008, 0.005],
        [0.006, 0.007],
        [0, 0.007],
      ],
      0.15,
    ),
    steel,
    boltPlaces(random),
  );
  repeated('socketCollars', buildSocketCollar(), steel, socketPlaces);
  repeated('socketContacts', buildSocketContact(), brass, socketPlaces);

  const shells = repeated('cartridgeShells', buildCartridgeShell(), charcoal, seats);
  const sleeves = repeated('cartridgeSleeves', buildCartridgeSleeve(), amber, seats);
  const handles = repeated('cartridgeHandles', buildCartridgeHandle(), brass, seats);
  const cartridgeMeshes = [shells, sleeves, handles] as const;
  const envelope = new Box3(new Vector3(-0.49, 0, -0.43), new Vector3(0.49, 0.89, 0.43));
  for (const mesh of cartridgeMeshes) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Fixed bounds: cartridges move, so bounds taken from one pose would cull them wrongly.
    mesh.boundingBox = envelope.clone();
    mesh.boundingSphere = envelope.getBoundingSphere(new Sphere());
  }

  const sleeveTints = new Float32Array(CELL_TROLLEY_SLOTS * 3);
  for (let slot = 0; slot < CELL_TROLLEY_SLOTS; slot += 1) {
    sleeveTints.fill(0.92 + random() * 0.13, slot * 3, slot * 3 + 3);
  }
  sleeves.instanceColor = new InstancedBufferAttribute(sleeveTints, 3);

  const lamps = repeated('chargeLamps', box(0.04, 0.014, 0.008, 0.002, 0), lampGlass, lampPlaces());
  const lampColors = new Float32Array(LAMP_COUNT * 3);
  const lampAttribute = new InstancedBufferAttribute(lampColors, 3);
  lampAttribute.setUsage(DynamicDrawUsage);
  lamps.instanceColor = lampAttribute;

  // State. `level` counts loaded cartridges; its fraction is the progress of the moving one.
  let disposed = false;
  let started = false;
  let lastSeconds = Number.NaN;
  let stockTarget = 0;
  let level = 0;
  let chargeTarget = 0;
  let charge = 0;
  let phase = 0;
  let shownCharge = 0;
  let shownPhase = 0;
  let shownSteady = false;

  // Scratch matrices, reused by every tick.
  const local = new Matrix4();
  const turn = new Matrix4();
  const pose = new Matrix4();

  /** Presents each loading cartridge at full extraction, slides it home, then turns its handle. */
  function poseCartridges(): void {
    const installed = Math.min(CELL_TROLLEY_SLOTS, Math.ceil(level));
    for (let slot = 0; slot < installed; slot += 1) {
      const seat = seats[slot];
      if (!seat) break;
      const progress = clamp01(level - slot);
      const scale = Math.max(SMALLEST_SCALE, smooth(0, 0.22, progress));
      const travel = EXTRACTION * (1 - smooth(0.22, 0.82, progress));
      const latch = smooth(0.8, 1, progress) * (Math.PI / 2);
      local.makeScale(scale, scale, scale);
      local.setPosition(0, 0, travel + CARTRIDGE_MIDDLE * (1 - scale));
      pose.multiplyMatrices(seat, local);
      shells.setMatrixAt(slot, pose);
      sleeves.setMatrixAt(slot, pose);
      pose.multiply(turn.makeRotationZ(latch));
      handles.setMatrixAt(slot, pose);
    }
    for (const mesh of cartridgeMeshes) {
      mesh.count = installed;
      mesh.visible = installed > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    const whole = Math.floor(level);
    valveWheel.rotation.z = -(whole + smooth(0.22, 0.82, level - whole)) * VALVE_TURN;
  }

  function lightLamps(steady: boolean): void {
    for (let i = 0; i < LAMP_COUNT; i += 1) {
      let strength = LAMP_STEADY;
      if (!steady) {
        const turns = PULSES * ((i + 0.5) / LAMP_COUNT - phase);
        const wrapped = turns - Math.floor(turns);
        const distance = Math.min(wrapped, 1 - wrapped);
        const pulse =
          distance < PULSE_HALF_WIDTH
            ? 0.5 + 0.5 * Math.cos((Math.PI * distance) / PULSE_HALF_WIDTH)
            : 0;
        strength = LAMP_REST + LAMP_SWELL * pulse;
      }
      strength *= charge;
      lampColors[i * 3] = LAMP_OFF_R + (LAMP_ON_R - LAMP_OFF_R) * strength;
      lampColors[i * 3 + 1] = LAMP_OFF_G + (LAMP_ON_G - LAMP_OFF_G) * strength;
      lampColors[i * 3 + 2] = LAMP_OFF_B + (LAMP_ON_B - LAMP_OFF_B) * strength;
    }
    lampAttribute.needsUpdate = true;
    shownCharge = charge;
    shownPhase = phase;
    shownSteady = steady;
  }

  function elapsedSince(seconds: number): number {
    if (!Number.isFinite(seconds)) return 0;
    const elapsed = Number.isFinite(lastSeconds) ? seconds - lastSeconds : 0;
    lastSeconds = seconds;
    return elapsed > 0 ? Math.min(elapsed, LONGEST_STEP) : 0;
  }

  poseCartridges();
  lightLamps(false);

  return {
    group,

    tick(seconds, fill, activity, reduced) {
      if (disposed) return;
      const elapsed = elapsedSince(seconds);
      if (Number.isFinite(fill)) stockTarget = cartridgesForFill(fill);
      if (Number.isFinite(activity)) chargeTarget = clamp01(activity);
      const settle = reduced || !started;
      started = true;

      const previousLevel = level;
      const travel = elapsed / SECONDS_PER_CARTRIDGE;
      const missing = stockTarget - level;
      if (settle || Math.abs(missing) <= travel) level = stockTarget;
      else level += missing > 0 ? travel : -travel;
      if (level !== previousLevel) poseCartridges();

      if (settle) charge = chargeTarget;
      else {
        charge += (chargeTarget - charge) * (1 - Math.exp(-elapsed / CHARGE_TIME_CONSTANT));
        if (Math.abs(chargeTarget - charge) < 1e-4) charge = chargeTarget;
      }
      if (!reduced && charge > 0) phase = (phase + elapsed / LOOP_SECONDS) % 1;
      if (charge !== shownCharge || phase !== shownPhase || reduced !== shownSteady) {
        lightLamps(reduced);
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
      for (const mesh of instancedMeshes) mesh.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
