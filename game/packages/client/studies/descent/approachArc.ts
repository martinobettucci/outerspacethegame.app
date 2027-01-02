/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * approachArc: landing corridor guide for the 3D terrain display.
 *
 * LOCAL AXES
 *   Terrain lies in XZ, +Y is up, and the origin is the touchdown point. The
 *   corridor starts at (-3.9, 5.6, -1.7) and ends at (0, 0, 0). Every dimension
 *   is in units of the parent group: position, orient or uniformly scale
 *   `group` (or its parent) to fit a site.
 *
 * INTEGRATION
 *   const arc = approachArc(site.seed);
 *   terrainRoot.add(arc.group);
 *   // once per frame, before rendering:
 *   arc.tick(clockSeconds, progress, danger, prefersReducedMotion);
 *   arc.sample(progress, craft.position); // craft sharing the same parent space
 *   // teardown:
 *   terrainRoot.remove(arc.group);
 *   arc.dispose();
 *
 * STATUS INPUTS
 *   seconds   Absolute elapsed time in seconds, NOT a frame delta. The display is
 *             a pure function of its inputs, so slow, fast or skipped frames all
 *             land on the same picture.
 *   progress  0 at corridor entry, 1 at touchdown. Same parameter as `sample`.
 *   danger    0 (no threat shown) to 1 (threat cones at full strength).
 *   reduced   true removes everything driven by time. Progress and danger still
 *             show, because they are information rather than decoration.
 *   Out-of-range values are clamped. A non-finite value keeps the last valid one.
 *
 * OWNERSHIP
 *   This module owns the meshes, geometries, materials and instance buffer it
 *   creates, and nothing else. The caller attaches and detaches `group`. Objects
 *   the caller parents under `group` are never touched or disposed.
 *
 * RENDERING
 *   At most 10 draws, 7 when no threat is shown. Lit PBR solids with a restrained
 *   emissive term; no lights, shadows, textures, shader patches or renderer state.
 *   The meshes ignore raycasts, so terrain picking keeps working through them.
 */
import * as THREE from 'three';

export interface ApproachArc {
  /** Root of the guide. Attach it to the terrain's parent group. */
  readonly group: THREE.Group;
  /** Applies one display state. Allocation-free; does nothing after `dispose`. */
  tick(seconds: number, progress: number, danger: number, reduced: boolean): void;
  /**
   * Writes the corridor position at `t` into `out`, in the local space of `group`,
   * and returns `out`. `t` is clamped to 0..1; a non-finite `t` gives the corridor
   * entry, so that bad data never reads as a landing. Still valid after `dispose`.
   */
  sample(t: number, out: THREE.Vector3): THREE.Vector3;
  /** Releases the resources owned by the guide. Safe to call repeatedly. */
  dispose(): void;
}

/** Progress values at which the corridor crosses its docking gates. */
export const APPROACH_GATE_PROGRESS: readonly [number, number, number] = [0.24, 0.54, 0.8];

/** Radius kept clear by the touchdown crosshair, in local units. */
export const TOUCHDOWN_RADIUS = 1.15;

type Random = () => number;
type Range = readonly [number, number];
type Point = readonly [number, number, number];

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const AXIS_Z = new THREE.Vector3(0, 0, 1);

// --- Corridor -------------------------------------------------------------
// Quadratic Bezier from START to the origin. Its control point sits directly
// above the origin, which is what makes the arrival tangent exactly vertical.
// CONTROL_Y stays below START_Y so that the descent never climbs.
const START_X = -3.9;
const START_Y = 5.6;
const START_Z = -1.7;
const CONTROL_Y = 3.2;
const START_REACH = Math.hypot(START_X, START_Z);

/** Horizontal unit vector from touchdown towards the corridor entry. */
const HEADING = new THREE.Vector3(START_X / START_REACH, 0, START_Z / START_REACH);
/** The whole corridor lies in one vertical plane; this is its unit normal. */
const LATERAL = new THREE.Vector3(-START_Z / START_REACH, 0, START_X / START_REACH);

// --- Layout ---------------------------------------------------------------
/** Dots per stage. Stages are delimited by the gates and tighten near the ground. */
const STAGE_DOTS: readonly number[] = [7, 9, 8, 7];
const GATE_SCALES: readonly number[] = [1.15, 1, 0.85];
const DOT_RADIUS = 0.026;
const DOT_BODY = 0.048;
const FERRULE_HALF_LENGTH = 0.068;
const FERRULE_HALF_WIDTH = 0.0095;
const CONE_SLOPE = 0.28;

interface ThreatSite {
  /** Azimuth from the corridor heading, in radians. */
  readonly azimuth: number;
  /** Corridor parameter the cone faces. */
  readonly aim: number;
}

const THREAT_SITES: readonly ThreatSite[] = [
  { azimuth: 0.91, aim: 0.35 },
  { azimuth: -1.12, aim: 0.55 },
  { azimuth: 2.06, aim: 0.75 },
];

// --- Motion ---------------------------------------------------------------
const RIPPLE_PERIOD = 4.2;
const RIPPLE_WIDTH = 0.09;
const RIPPLE_GAIN = 0.24;
const DOT_PASSED_SCALE = 0.58;
const DOT_PASS_HALF_WINDOW = 0.012;
const DOT_MAX_SCALE = 1 + RIPPLE_GAIN;
const MARKER_TURN_PERIOD = 18;
const LATCH_TRAVEL = Math.PI / 4;
const LATCH_WINDOW = 0.05;

const BLIP_FLOOR = 0.22;
const BLIP_STEADY = 0.6;
const BLIP_RISE = 0.16;
const BLIP_FALL = 0.7;
/** Uneven onsets, as fractions of a cycle. Jitter is too small to even them out. */
const BLIP_ONSETS: readonly number[] = [0.05, 0.31, 0.7];
const BLIP_JITTER = 0.025;
const THREAT_HIDDEN_BELOW = 0.004;

// --- Palette --------------------------------------------------------------
// Emissive colours times their peak intensity stay well under 1 in linear space,
// so the guide does not feed a bloom pass by itself.
const CYAN_BASE = 0x143742;
const CYAN_EMISSIVE = 0x63bcc8;
const OCHRE_BASE = 0x3d2a10;
const OCHRE_EMISSIVE = 0xc98a35;
const HOUSING_BASE = 0x1b3049;
const HOUSING_EMISSIVE = 0x0b1c2e;

/** Reads a number under noUncheckedIndexedAccess; indices are bounded by callers. */
function at(values: ArrayLike<number>, index: number): number {
  return values[index] ?? 0;
}

/** Modulo that never returns a negative value. */
function wrap(value: number, period: number): number {
  const rest = value % period;
  return rest < 0 ? rest + period : rest;
}

/** mulberry32: small deterministic generator returning values in [0, 1). */
function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Folds any number into 32 bits. Fractions count; non-finite seeds become 0. */
function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const whole = Math.floor(seed);
  const fraction = Math.floor((seed - whole) * 4294967296);
  return (Math.imul(whole | 0, 0x9e3779b1) ^ fraction) >>> 0;
}

function sampleCorridor(t: number, out: THREE.Vector3): THREE.Vector3 {
  const s = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
  const u = 1 - s;
  // Adding 0 turns the -0 produced at touchdown into a plain 0.
  return out.set(
    START_X * u * u + 0,
    START_Y * u * u + 2 * u * s * CONTROL_Y,
    START_Z * u * u + 0,
  );
}

// Scratch objects for corridorFrame. Calls are synchronous and never nested, so
// sharing them between guides is safe.
const frameTangent = new THREE.Vector3();
const frameUp = new THREE.Vector3();
const frameOrigin = new THREE.Vector3();

/**
 * Twist-free frame at `t` (already in 0..1): X is lateral, Y is up across the
 * corridor and Z points along the direction of travel. The tangent never
 * vanishes, so the frame is always defined.
 */
function corridorFrame(t: number, out: THREE.Matrix4): THREE.Matrix4 {
  const u = 1 - t;
  frameTangent
    .set(-START_X * u, (CONTROL_Y - START_Y) * u - CONTROL_Y * t, -START_Z * u)
    .normalize();
  frameUp.crossVectors(frameTangent, LATERAL);
  return out
    .makeBasis(LATERAL, frameUp, frameTangent)
    .setPosition(sampleCorridor(t, frameOrigin));
}

/** Frame of one gate, including its scale. */
function gateFrame(gate: number): THREE.Matrix4 {
  const scale = at(GATE_SCALES, gate);
  return corridorFrame(at(APPROACH_GATE_PROGRESS, gate), new THREE.Matrix4()).scale(
    new THREE.Vector3(scale, scale, scale),
  );
}

/** Frame lying on the ground: X faces the corridor entry and Z points up. */
function touchdownFrame(): THREE.Matrix4 {
  const up = new THREE.Vector3(0, 1, 0);
  return new THREE.Matrix4().makeBasis(HEADING, new THREE.Vector3().crossVectors(up, HEADING), up);
}

/** Parameters of the dots, evenly spaced by arc length inside each stage. */
function layoutDots(): Float32Array {
  const steps = 512;
  const lengths = new Float64Array(steps + 1);
  const previous = sampleCorridor(0, new THREE.Vector3());
  const current = new THREE.Vector3();
  for (let i = 1; i <= steps; i += 1) {
    sampleCorridor(i / steps, current);
    lengths[i] = at(lengths, i - 1) + current.distanceTo(previous);
    previous.copy(current);
  }

  const lengthAt = (t: number): number => {
    const scaled = t * steps;
    const index = Math.min(steps - 1, Math.floor(scaled));
    return lerp(at(lengths, index), at(lengths, index + 1), scaled - index);
  };
  const parameterAt = (length: number): number => {
    let index = 1;
    while (index < steps && at(lengths, index) < length) index += 1;
    const low = at(lengths, index - 1);
    const span = at(lengths, index) - low;
    return (index - 1 + (span > 0 ? (length - low) / span : 0)) / steps;
  };

  const parameters: number[] = [];
  const bounds = [0, ...APPROACH_GATE_PROGRESS, 1];
  STAGE_DOTS.forEach((count, stage) => {
    const from = lengthAt(at(bounds, stage));
    const to = lengthAt(at(bounds, stage + 1));
    for (let i = 0; i < count; i += 1) {
      parameters.push(parameterAt(lerp(from, to, (i + 0.5) / count)));
    }
  });
  return Float32Array.from(parameters);
}

// --- Solid modelling (construction time only) -------------------------------

interface Solid {
  /** Box aligned with `frame`; each range may be given in any order. */
  box(frame: THREE.Matrix4, x: Range, y: Range, z: Range): void;
  /** Bar of rectangular section following an arc around the Z axis of `frame`. */
  arc(
    frame: THREE.Matrix4,
    radii: Range,
    z: Range,
    centre: number,
    halfAngle: number,
    segments: number,
  ): void;
  build(): THREE.BufferGeometry;
}

/**
 * Collects closed, flat-shaded solids into one geometry. Frames must be
 * right-handed. When `wear` is given, each face receives a slightly different
 * vertex colour so that large runs of housing do not look freshly painted.
 */
function createSolid(wear: Random | null): Solid {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  const edgeA = new THREE.Vector3();
  const edgeB = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const triangles = [a, b, c, a, c, d];

  /** Corners are counter-clockwise when seen from outside the solid. */
  const quad = (frame: THREE.Matrix4, p0: Point, p1: Point, p2: Point, p3: Point): void => {
    a.set(p0[0], p0[1], p0[2]).applyMatrix4(frame);
    b.set(p1[0], p1[1], p1[2]).applyMatrix4(frame);
    c.set(p2[0], p2[1], p2[2]).applyMatrix4(frame);
    d.set(p3[0], p3[1], p3[2]).applyMatrix4(frame);
    normal.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(d, a)).normalize();

    let red = 1;
    let green = 1;
    let blue = 1;
    if (wear) {
      // Mostly mild fading, with an occasional rubbed and slightly greener face.
      const fade = 0.72 + wear() * 0.38;
      const rubbed = wear() > 0.86 ? 0.35 : 0;
      red = fade + rubbed;
      green = fade + rubbed * 1.1;
      blue = fade + rubbed * 0.8;
    }
    for (const corner of triangles) {
      positions.push(corner.x, corner.y, corner.z);
      normals.push(normal.x, normal.y, normal.z);
      if (wear) colors.push(red, green, blue);
    }
  };

  return {
    box(frame, x, y, z) {
      const x0 = Math.min(x[0], x[1]);
      const x1 = Math.max(x[0], x[1]);
      const y0 = Math.min(y[0], y[1]);
      const y1 = Math.max(y[0], y[1]);
      const z0 = Math.min(z[0], z[1]);
      const z1 = Math.max(z[0], z[1]);
      quad(frame, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      quad(frame, [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
      quad(frame, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
      quad(frame, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
      quad(frame, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]);
      quad(frame, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]);
    },

    arc(frame, radii, z, centre, halfAngle, segments) {
      const [inner, outer] = radii;
      const [z0, z1] = z;
      const start = centre - halfAngle;
      const step = (halfAngle * 2) / segments;
      const point = (radius: number, angle: number, height: number): Point => [
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        height,
      ];
      for (let i = 0; i < segments; i += 1) {
        const from = start + step * i;
        const to = start + step * (i + 1);
        quad(frame, point(inner, from, z1), point(outer, from, z1), point(outer, to, z1), point(inner, to, z1));
        quad(frame, point(inner, to, z0), point(outer, to, z0), point(outer, from, z0), point(inner, from, z0));
        quad(frame, point(outer, from, z0), point(outer, to, z0), point(outer, to, z1), point(outer, from, z1));
        quad(frame, point(inner, to, z0), point(inner, from, z0), point(inner, from, z1), point(inner, to, z1));
      }
      const end = start + step * segments;
      quad(frame, point(inner, start, z0), point(outer, start, z0), point(outer, start, z1), point(inner, start, z1));
      quad(frame, point(outer, end, z0), point(inner, end, z0), point(inner, end, z1), point(outer, end, z1));
    },

    build() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
      if (wear) {
        geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
      }
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

/**
 * Every fixed dark-blue part, merged into one draw: dot ferrules, gate brackets
 * and the crosshair bed. It gives the cyan parts a dark edge over pale terrain.
 */
function buildHousing(dots: Float32Array, wear: Random): THREE.BufferGeometry {
  const solid = createSolid(wear);

  const ferrule = new THREE.Matrix4();
  const section: Range = [-FERRULE_HALF_WIDTH, FERRULE_HALF_WIDTH];
  for (const t of dots) {
    solid.box(corridorFrame(t, ferrule), section, section, [-FERRULE_HALF_LENGTH, FERRULE_HALF_LENGTH]);
  }

  const half = 0.44;
  const reach = 0.17;
  const width = 0.045;
  const depth: Range = [-0.03, 0.03];
  const lug: Range = [-0.03, 0.03];
  for (let gate = 0; gate < APPROACH_GATE_PROGRESS.length; gate += 1) {
    const frame = gateFrame(gate);
    for (const sx of [-1, 1]) {
      // Corner brackets: a broken square, clearly distinct from the round latch.
      for (const sy of [-1, 1]) {
        solid.box(frame, [sx * (half - reach), sx * half], [sy * (half - width), sy * half], depth);
        solid.box(frame, [sx * (half - width), sx * half], [sy * (half - reach), sy * (half - width)], depth);
      }
      // Lugs on the gate axes: a cleared latch comes to rest facing them.
      const lugReach: Range = [sx * 0.385, sx * 0.47];
      solid.box(frame, lugReach, lug, depth);
      solid.box(frame, lug, lugReach, depth);
    }
  }

  const ground = touchdownFrame();
  const spoke = new THREE.Matrix4();
  const inner = TOUCHDOWN_RADIUS + 0.002;
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const angle = (quarter * TAU) / 4;
    solid.arc(ground, [inner, 1.23], [0, 0.02], angle + TAU / 8, 0.576, 14);
    spoke.makeRotationZ(angle).premultiply(ground);
    solid.box(spoke, [inner, quarter === 0 ? 1.585 : 1.445], [-0.03, 0.03], [0, 0.02]);
  }
  return solid.build();
}

/** Open crosshair: four arcs and four outward ticks, the longest facing the entry. */
function buildCrosshair(): THREE.BufferGeometry {
  const solid = createSolid(null);
  const ground = touchdownFrame();
  const spoke = new THREE.Matrix4();
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const angle = (quarter * TAU) / 4;
    solid.arc(ground, [1.172, 1.206], [0.014, 0.042], angle + TAU / 8, 0.541, 14);
    spoke.makeRotationZ(angle).premultiply(ground);
    solid.box(spoke, [1.172, quarter === 0 ? 1.56 : 1.42], [-0.0125, 0.0125], [0.014, 0.042]);
  }
  return solid.build();
}

/** Four arcs that sit on the gate diagonals and turn onto its axes once cleared. */
function buildLatch(): THREE.BufferGeometry {
  const solid = createSolid(null);
  const frame = new THREE.Matrix4();
  for (let quarter = 0; quarter < 4; quarter += 1) {
    solid.arc(frame, [0.332, 0.366], [-0.02, 0.02], (quarter * TAU) / 4 + TAU / 8, 0.384, 8);
  }
  return solid.build();
}

/**
 * Open collar around the sampled position, leaving the centre free for a craft.
 * It trails behind the position, which also keeps it above ground at touchdown.
 */
function buildMarker(): THREE.BufferGeometry {
  const solid = createSolid(null);
  const frame = new THREE.Matrix4();
  const spoke = new THREE.Matrix4();
  for (let third = 0; third < 3; third += 1) {
    const angle = (third * TAU) / 3;
    solid.arc(frame, [0.165, 0.19], [-0.055, -0.03], angle, 0.72, 10);
    spoke.makeRotationZ(angle);
    solid.box(spoke, [0.17, 0.186], [-0.008, 0.008], [-0.13, -0.055]);
  }
  return solid.build();
}

/** Open cone cage of unit length, apex at the origin and mouth along +Z. */
function buildCone(): THREE.BufferGeometry {
  const solid = createSolid(null);
  const flat = new THREE.Matrix4();
  const rib = new THREE.Matrix4();
  const ribs = 5;
  const slant = Math.hypot(1, CONE_SLOPE);
  for (let i = 0; i < ribs; i += 1) {
    const angle = (i * TAU) / ribs;
    const across = new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0);
    const along = new THREE.Vector3(
      Math.cos(angle) * CONE_SLOPE,
      Math.sin(angle) * CONE_SLOPE,
      1,
    ).normalize();
    rib.makeBasis(across, new THREE.Vector3().crossVectors(along, across), along);
    solid.box(rib, [-0.008, 0.008], [-0.008, 0.008], [slant * 0.1, slant]);
    for (const level of [0.38, 0.66, 1]) {
      const radius = CONE_SLOPE * level;
      solid.arc(flat, [radius - 0.009, radius + 0.009], [level - 0.009, level + 0.009], angle, 0.42, 5);
    }
  }
  return solid.build();
}

// --- Threats ----------------------------------------------------------------

interface ThreatTrack {
  readonly period: number;
  readonly phase: number;
  readonly times: Float32Array;
  readonly levels: Float32Array;
}

/**
 * Keyframes for one cone: three blips of unequal height and spacing per cycle.
 * Onsets of a cone are always more than a second apart, far slower than the
 * three flashes per second usually taken as the photosensitivity limit.
 */
function createThreatTrack(random: Random): ThreatTrack {
  const period = 6 + random() * 2.5;
  const times: number[] = [0];
  const levels: number[] = [BLIP_FLOOR];
  for (const onset of BLIP_ONSETS) {
    const start = (onset + (random() * 2 - 1) * BLIP_JITTER) * period;
    times.push(start, start + BLIP_RISE, start + BLIP_RISE + BLIP_FALL);
    levels.push(BLIP_FLOOR, 0.62 + random() * 0.38, BLIP_FLOOR);
  }
  times.push(period);
  levels.push(BLIP_FLOOR);
  return {
    period,
    phase: random() * period,
    times: Float32Array.from(times),
    levels: Float32Array.from(levels),
  };
}

function sampleThreatTrack(track: ThreatTrack, seconds: number): number {
  const local = wrap(seconds + track.phase, track.period);
  for (let i = 1; i < track.times.length; i += 1) {
    const end = at(track.times, i);
    if (local <= end) {
      const mix = smoothstep(local, at(track.times, i - 1), end);
      return lerp(at(track.levels, i - 1), at(track.levels, i), mix);
    }
  }
  return BLIP_FLOOR;
}

/** Stands a cone on the ground beside the corridor, facing its share of the path. */
function placeCone(cone: THREE.Object3D, site: ThreatSite, random: Random): void {
  const azimuth = site.azimuth + (random() * 2 - 1) * 0.13;
  const distance = 2.7 + random() * 0.35;
  const length = 1.25 + random() * 0.2;
  cone.position
    .set(0, 0.05, 0)
    .addScaledVector(HEADING, Math.cos(azimuth) * distance)
    .addScaledVector(LATERAL, Math.sin(azimuth) * distance);
  const axis = sampleCorridor(site.aim, new THREE.Vector3()).sub(cone.position).normalize();
  // The axis always leans, so its cross product with the vertical is never null.
  const side = new THREE.Vector3(0, 1, 0).cross(axis).normalize();
  const lift = new THREE.Vector3().crossVectors(axis, side);
  cone.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, lift, axis));
  cone.scale.setScalar(length);
}

// --- Assembly ---------------------------------------------------------------

function indicatorMaterial(intensity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: CYAN_BASE,
    emissive: CYAN_EMISSIVE,
    emissiveIntensity: intensity,
    roughness: 0.48,
    metalness: 0.12,
    fog: false,
  });
}

function ignoreRaycast(): void {
  // The guide is an overlay: picking must reach the terrain behind it.
}

/** Creates the corridor guide. `seed` only varies wear and threat placement. */
export function approachArc(seed: number): ApproachArc {
  const baseSeed = normalizeSeed(seed);
  // Separate streams: remodelling the housing must not reshuffle the threats.
  const wearRandom = createRandom(baseSeed ^ 0x51ed270b);
  const threatRandom = createRandom(baseSeed ^ 0x2f6e2b1d);

  const group = new THREE.Group();
  group.name = 'approach-arc';
  const meshes: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const ownGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };
  const ownMaterial = (material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    materials.push(material);
    return material;
  };
  /** Adds an owned mesh. A fixed one keeps the matrix it has at this point. */
  const install = (mesh: THREE.Object3D, name: string, fixed: boolean): void => {
    mesh.name = name;
    mesh.raycast = ignoreRaycast;
    if (fixed) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
    }
    meshes.push(mesh);
    group.add(mesh);
  };

  const dots = layoutDots();

  const housingMaterial = ownMaterial(
    new THREE.MeshStandardMaterial({
      color: HOUSING_BASE,
      emissive: HOUSING_EMISSIVE,
      emissiveIntensity: 0.4,
      roughness: 0.68,
      metalness: 0.35,
      vertexColors: true,
      fog: false,
    }),
  );
  install(
    new THREE.Mesh(ownGeometry(buildHousing(dots, wearRandom)), housingMaterial),
    'approach-housing',
    true,
  );

  // Dots: one instanced draw. `dotBasis` keeps the unscaled matrices, so scaling
  // always starts from the original and never accumulates rounding errors.
  const dotGeometry = ownGeometry(new THREE.CapsuleGeometry(DOT_RADIUS, DOT_BODY, 4, 10));
  dotGeometry.rotateX(Math.PI / 2);
  const dotMesh = new THREE.InstancedMesh(dotGeometry, ownMaterial(indicatorMaterial(0.66)), dots.length);
  dotMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dotMatrices = dotMesh.instanceMatrix.array as Float32Array;
  const dotBasis = new Float32Array(dots.length * 16);
  const dotScales = new Float32Array(dots.length);

  const writeDotScale = (index: number, scale: number): void => {
    const offset = index * 16;
    for (let column = 0; column < 12; column += 4) {
      for (let row = 0; row < 3; row += 1) {
        const cell = offset + column + row;
        dotMatrices[cell] = at(dotBasis, cell) * scale;
      }
    }
  };

  const setupFrame = new THREE.Matrix4();
  dots.forEach((t, index) => {
    corridorFrame(t, setupFrame).toArray(dotBasis, index * 16);
    setupFrame.toArray(dotMatrices, index * 16);
    writeDotScale(index, DOT_MAX_SCALE);
  });
  // Bounds are cached at the largest scale, so culling stays right in every state.
  dotMesh.computeBoundingSphere();
  install(dotMesh, 'approach-dots', true);

  const latchGeometry = ownGeometry(buildLatch());
  const gates = APPROACH_GATE_PROGRESS.map((threshold, index) => {
    const material = ownMaterial(indicatorMaterial(0.34));
    const mesh = new THREE.Mesh(latchGeometry, material);
    gateFrame(index).decompose(mesh.position, mesh.quaternion, mesh.scale);
    install(mesh, `approach-gate-${index + 1}`, false);
    return {
      mesh,
      material,
      threshold,
      previous: index === 0 ? 0 : at(APPROACH_GATE_PROGRESS, index - 1),
      rest: mesh.quaternion.clone(),
    };
  });

  const crosshairMaterial = ownMaterial(indicatorMaterial(0.36));
  install(
    new THREE.Mesh(ownGeometry(buildCrosshair()), crosshairMaterial),
    'approach-crosshair',
    true,
  );

  const marker = new THREE.Mesh(ownGeometry(buildMarker()), ownMaterial(indicatorMaterial(0.74)));
  install(marker, 'approach-marker', false);

  const coneGeometry = ownGeometry(buildCone());
  const threats = THREAT_SITES.map((site, index) => {
    const material = ownMaterial(
      new THREE.MeshStandardMaterial({
        color: OCHRE_BASE,
        emissive: OCHRE_EMISSIVE,
        emissiveIntensity: 0.4,
        roughness: 0.6,
        metalness: 0.1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    );
    const mesh = new THREE.Mesh(coneGeometry, material);
    placeCone(mesh, site, threatRandom);
    install(mesh, `approach-threat-${index + 1}`, true);
    return { mesh, material, track: createThreatTrack(threatRandom) };
  });

  // Per-frame scratch and the last valid inputs.
  const markerFrame = new THREE.Matrix4();
  const roll = new THREE.Quaternion();
  let lastSeconds = 0;
  let lastProgress = 0;
  let lastDanger = 0;
  let disposed = false;

  const updateDots = (seconds: number, progress: number, reduced: boolean): void => {
    // The ripple starts and ends outside the corridor, so its loop has no seam.
    const crest = lerp(-0.1, 1.1, wrap(seconds, RIPPLE_PERIOD) / RIPPLE_PERIOD);
    let changed = false;
    for (let i = 0; i < dots.length; i += 1) {
      const t = at(dots, i);
      const passed = smoothstep(progress, t - DOT_PASS_HALF_WINDOW, t + DOT_PASS_HALF_WINDOW);
      const swell = reduced ? 0 : Math.max(0, 1 - Math.abs(t - crest) / RIPPLE_WIDTH);
      const scale = Math.fround(lerp(1 + RIPPLE_GAIN * swell * swell, DOT_PASSED_SCALE, passed));
      if (scale !== at(dotScales, i)) {
        dotScales[i] = scale;
        writeDotScale(i, scale);
        changed = true;
      }
    }
    if (changed) dotMesh.instanceMatrix.needsUpdate = true;
  };

  const updateGates = (progress: number, reduced: boolean): void => {
    for (let i = 0; i < gates.length; i += 1) {
      const gate = gates[i];
      if (!gate) continue;
      const { threshold } = gate;
      // The latch finishes turning exactly as the marker reaches the gate.
      const open = reduced
        ? Number(progress >= threshold)
        : smoothstep(progress, threshold - LATCH_WINDOW, threshold);
      gate.mesh.quaternion
        .copy(gate.rest)
        .multiply(roll.setFromAxisAngle(AXIS_Z, open * LATCH_TRAVEL));
      const expected = lerp(0.34, 0.8, smoothstep(progress, gate.previous, threshold));
      const cleared = smoothstep(progress, threshold + 0.02, threshold + 0.1);
      gate.material.emissiveIntensity = lerp(expected, 0.26, cleared);
    }
  };

  const updateMarker = (seconds: number, progress: number, reduced: boolean): void => {
    const turn = reduced ? 0 : wrap(seconds, MARKER_TURN_PERIOD) / MARKER_TURN_PERIOD;
    corridorFrame(progress, markerFrame);
    marker.position.setFromMatrixPosition(markerFrame);
    marker.quaternion
      .setFromRotationMatrix(markerFrame)
      .multiply(roll.setFromAxisAngle(AXIS_Z, turn * TAU));
  };

  const updateThreats = (
    seconds: number,
    progress: number,
    danger: number,
    reduced: boolean,
  ): void => {
    // Threats belong to the approach itself: they fade out at both resting ends.
    const underway = smoothstep(progress, 0, 0.08) * (1 - smoothstep(progress, 0.9, 1));
    const strength = danger * underway;
    for (let i = 0; i < threats.length; i += 1) {
      const threat = threats[i];
      if (!threat) continue;
      const blip = reduced ? BLIP_STEADY : sampleThreatTrack(threat.track, seconds);
      const opacity = strength * (0.22 + 0.6 * blip);
      threat.material.opacity = opacity;
      threat.material.emissiveIntensity = 0.4 + 0.42 * blip;
      threat.mesh.visible = opacity >= THREAT_HIDDEN_BELOW;
    }
  };

  const tick = (seconds: number, progress: number, danger: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) lastSeconds = seconds;
    if (Number.isFinite(progress)) lastProgress = clamp(progress, 0, 1);
    if (Number.isFinite(danger)) lastDanger = clamp(danger, 0, 1);

    updateDots(lastSeconds, lastProgress, reduced);
    updateGates(lastProgress, reduced);
    updateMarker(lastSeconds, lastProgress, reduced);
    crosshairMaterial.emissiveIntensity = lerp(0.36, 0.78, smoothstep(lastProgress, 0.8, 1));
    updateThreats(lastSeconds, lastProgress, lastDanger, reduced);
  };

  // Start from a complete resting state, so the group can be shown before a tick.
  tick(0, 0, 0, true);

  return {
    group,
    tick,
    sample: sampleCorridor,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of meshes) group.remove(mesh);
      dotMesh.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
