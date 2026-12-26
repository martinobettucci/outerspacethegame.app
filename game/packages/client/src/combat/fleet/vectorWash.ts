/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Vector wash: what a hovering spacecraft does to the pavement beneath it.
 *
 * LOCAL AXES
 *   Origin on the pavement, directly under the keel. +Y is up, the pavement is
 *   the XZ plane. The two (never drawn) vectoring nacelles sit on the X axis,
 *   at -X and +X: yaw the parent group so that X runs across the craft's beam.
 *   Everything stays within 1.18 local units of the Y axis and below the keel.
 *
 * VISUAL GRAMMAR
 *   Shape tells altitude, strength tells throttle.
 *   - Low keel:  two small, crisp, warm cells far apart, under a wide dust lip.
 *   - High keel: two large, faint cells converging on the centre, narrow lip.
 *   Altitude therefore never depends on hue alone, nor on motion.
 *
 * STATUS INPUTS, tick(seconds, throttle, clearance, reduced)
 *   seconds    Absolute scene clock in seconds, NOT a frame delta. Any origin,
 *              including negative. A non-finite value holds the last valid one.
 *   throttle   0..1, clamped. A non-finite value means engines off.
 *   clearance  Height of the keel above the pavement, in local units. Values
 *              under 0.08 are read as 0.08; the wash fades out by 5 and is
 *              absent above it. A non-finite value means no wash.
 *   reduced    True for prefers-reduced-motion: a fixed composition that still
 *              follows throttle and clearance.
 *   The picture depends only on these inputs, never on the frame rate or on the
 *   path taken to reach them. Ease throttle and clearance on the caller's side.
 *
 * INTEGRATION
 *   const wash = vectorWash(colonySeed);
 *   padAnchor.add(wash.group);
 *   // each frame:
 *   wash.tick(clock.elapsedTime, ship.throttle, ship.clearance, reducedMotion);
 *   // on teardown:
 *   padAnchor.remove(wash.group);
 *   wash.dispose();
 *
 * OWNERSHIP
 *   This module owns four meshes, four geometries and three materials. The
 *   caller owns the group's transform, its `visible` flag, its parent link and
 *   anything else it attaches to the group. Lights, environment, tone mapping
 *   and the renderer are never touched.
 *
 * COST
 *   Four draw calls, about 2 500 vertices rewritten in preallocated buffers.
 *   Nothing is written or uploaded while the inputs are unchanged or the wash
 *   is absent. The heat shells only suggest refraction through sheen: true
 *   transmission would make the renderer draw the whole scene a second time.
 */
import * as THREE from 'three';

export interface VectorWash {
  /** Add to the scene; its transform belongs to the caller. */
  readonly group: THREE.Group;
  /** See "STATUS INPUTS" above. `seconds` is an absolute clock, not a delta. */
  tick(seconds: number, throttle: number, clearance: number, reduced: boolean): void;
  /** Idempotent. Releases only what this module created. */
  dispose(): void;
}

/** Contractual envelope, in local units. */
export const VECTOR_WASH_LIMITS = {
  radius: 1.18,
  minClearance: 0.08,
  maxClearance: 5,
} as const;

const TAU = Math.PI * 2;

/**
 * Every motion completes a whole number of cycles in this many seconds, so the
 * clock can be wrapped without a seam and without losing precision.
 * All cycle counts below stay under 1 Hz, far from the 3 Hz flash threshold.
 */
const LOOP_SECONDS = 96;
/** Instant shown in reduced motion: dust fronts evenly spread, none wrapping. */
const REST_SECONDS = 0.64;

const FADE_START = 3.4;
const INVISIBLE = 1e-4;

/** Lateral position of the unseen nacelles, at keel height. */
const NACELLE_X = 0.8;

// Lifts order the layers above the pavement without depth fighting.
const CAUSTIC_LIFT = 0.004;
const DUST_LIFT = 0.008;
const STREAK_LIFT = 0.01;

/** Points across a rib. */
const RIB = 4;

const RING_STATIONS = 64;
const FRONTS = 3;
/** Ring 0 is the standing lip, the others are travelling fronts. */
const RINGS = FRONTS + 1;
const FRONT_CYCLES = 30;
const LIP_CYCLES = 14;
const FRONT_ORIGIN = 0.3;

const STREAKS = 18;
const STREAK_ORIGIN = 0.34;
const STREAK_ALONG = [0, 0.3, 0.62, 0.86, 1] as const;
const STREAK_TAPER = [0, 0.55, 1, 0.7, 0] as const;
const STREAK_STATIONS = STREAK_ALONG.length;

const FEET = 2;
const LOOP_STATIONS = 32;
/** Pool, rim and inner caustic curve. */
const CAUSTIC_CURVES = 3;
const SHIMMER_CYCLES = 58;

const SHELLS = FEET * 2;
const SHELL_ROWS = 8;
const SHELL_COLUMNS = 9;
const SHELL_HALF_ARC = (62 / 180) * Math.PI;
const SHELL_CYCLES = 72;
const SHELL_WAVES = 2;
const SHELL_SWELL = 0.08;
const SHELL_MAX_HEIGHT = 1.15;

/** Cross-section of a rib: offset, height, opacity and slope at each point. */
interface Profile {
  readonly u: readonly number[];
  readonly h: readonly number[];
  readonly a: readonly number[];
  readonly slope: readonly number[];
}

interface Layer {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.BufferGeometry;
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly color: Float32Array;
  readonly positionAttribute: THREE.BufferAttribute;
  readonly normalAttribute: THREE.BufferAttribute;
  readonly colorAttribute: THREE.BufferAttribute;
}

/** Checked read; indices are in range by construction. */
function at(values: ArrayLike<number>, index: number): number {
  return values[index] ?? 0;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(from: number, to: number, value: number): number {
  const x = clamp01((value - from) / (to - from));
  return x * x * (3 - 2 * x);
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function createProfile(
  u: readonly number[],
  h: readonly number[],
  a: readonly number[],
): Profile {
  const last = u.length - 1;
  const slope = u.map((_, k) => {
    const before = Math.max(0, k - 1);
    const after = Math.min(last, k + 1);
    return (at(h, after) - at(h, before)) / (at(u, after) - at(u, before));
  });
  return { u, h, a, slope };
}

/** Rolled dust: soft tail towards the jets, steep crisp face outwards. */
const DUST_PROFILE = createProfile([-1, -0.25, 0.35, 1], [0, 0.55, 1, 0], [0, 0.55, 1, 0.5]);
const STREAK_PROFILE = createProfile([-1, -0.3, 0.3, 1], [0, 1, 1, 0], [0.15, 1, 1, 0.15]);
const LINE_PROFILE = createProfile([-1, -0.3, 0.3, 1], [0, 1, 1, 0], [0, 1, 1, 0]);
/** Spans centre to edge, which turns a closed strip into a soft disc. */
const POOL_PROFILE = createProfile([-1, -0.4, 0.3, 1], [1, 0.8, 0.3, 0], [1, 0.8, 0.4, 0]);

/** Integer and fractional seeds stay distinct; non-finite seeds become 0. */
function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const whole = Math.trunc(seed);
  const fraction = ((seed - whole) * 4294967296) >>> 0;
  return ((whole >>> 0) ^ Math.imul(fraction, 0x9e3779b1)) >>> 0;
}

/** Mulberry32, used at construction only. */
function createRandom(seed: number): () => number {
  let state = normalizeSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Indexes strips of `stations` ribs of `across` points. Faces look up when
 * cross(along, across) points to +Y.
 */
function stitchStrips(
  strips: number,
  stations: number,
  across: number,
  closed: boolean,
): Uint16Array {
  const spans = closed ? stations : stations - 1;
  const indices = new Uint16Array(strips * spans * (across - 1) * 6);
  let cursor = 0;
  for (let strip = 0; strip < strips; strip += 1) {
    const base = strip * stations * across;
    for (let span = 0; span < spans; span += 1) {
      const here = base + span * across;
      const next = base + ((span + 1) % stations) * across;
      for (let k = 0; k < across - 1; k += 1) {
        indices[cursor] = here + k;
        indices[cursor + 1] = next + k;
        indices[cursor + 2] = here + k + 1;
        indices[cursor + 3] = here + k + 1;
        indices[cursor + 4] = next + k;
        indices[cursor + 5] = next + k + 1;
        cursor += 6;
      }
    }
  }
  return indices;
}

/** The wash is scenery: it must never intercept a click meant for the colony. */
function ignoreRay(): void {}

function createLayer(
  name: string,
  vertices: number,
  indices: Uint16Array,
  material: THREE.Material,
  tint: THREE.Color,
  grain: number,
  random: () => number,
): Layer {
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const color = new Float32Array(vertices * 4);

  let shade = 1;
  for (let vertex = 0; vertex < vertices; vertex += 1) {
    if (vertex % RIB === 0) shade = 1 - grain * random();
    normal[vertex * 3 + 1] = 1;
    color[vertex * 4] = tint.r * shade;
    color[vertex * 4 + 1] = tint.g * shade;
    color[vertex * 4 + 2] = tint.b * shade;
  }

  const positionAttribute = new THREE.BufferAttribute(position, 3);
  const normalAttribute = new THREE.BufferAttribute(normal, 3);
  const colorAttribute = new THREE.BufferAttribute(color, 4);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  normalAttribute.setUsage(THREE.DynamicDrawUsage);
  colorAttribute.setUsage(THREE.DynamicDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.name = name;
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('normal', normalAttribute);
  geometry.setAttribute('color', colorAttribute);
  // Fixed envelope of every possible state: culling never needs a recompute.
  const middle = 0.6;
  geometry.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, middle, 0),
    Math.hypot(VECTOR_WASH_LIMITS.radius, middle),
  );

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.visible = false;
  mesh.matrixAutoUpdate = false;
  mesh.raycast = ignoreRay;

  return {
    mesh,
    geometry,
    position,
    normal,
    color,
    positionAttribute,
    normalAttribute,
    colorAttribute,
  };
}

function commit(layer: Layer): void {
  layer.positionAttribute.needsUpdate = true;
  layer.normalAttribute.needsUpdate = true;
  layer.colorAttribute.needsUpdate = true;
}

/** Writes one rib centred on (x, z), spread along the unit vector (ax, az). */
function writeRib(
  layer: Layer,
  firstVertex: number,
  profile: Profile,
  x: number,
  z: number,
  ax: number,
  az: number,
  halfWidth: number,
  height: number,
  lift: number,
  alpha: number,
): void {
  const { position, normal, color } = layer;
  const steepness = height / Math.max(halfWidth, 1e-4);
  for (let k = 0; k < RIB; k += 1) {
    const vertex = firstVertex + k;
    const offset = at(profile.u, k) * halfWidth;
    const tilt = -at(profile.slope, k) * steepness;
    const scale = 1 / Math.sqrt(1 + tilt * tilt);
    const p = vertex * 3;
    position[p] = x + ax * offset;
    position[p + 1] = lift + at(profile.h, k) * height;
    position[p + 2] = z + az * offset;
    normal[p] = ax * tilt * scale;
    normal[p + 1] = scale;
    normal[p + 2] = az * tilt * scale;
    color[vertex * 4 + 3] = alpha * at(profile.a, k);
  }
}

/** Standing lip plus fronts rolling outwards, broken by seeded vents. */
function createDust(
  material: THREE.Material,
  random: () => number,
): { layer: Layer; write(turn: number, reach: number, rise: number, opacity: number): void } {
  const layer = createLayer(
    'vector-wash:dust',
    RINGS * RING_STATIONS * RIB,
    stitchStrips(RINGS, RING_STATIONS, RIB, true),
    material,
    new THREE.Color(0xc8b8a0),
    0.16,
    random,
  );
  const cosine = new Float64Array(RING_STATIONS);
  const sine = new Float64Array(RING_STATIONS);
  for (let s = 0; s < RING_STATIONS; s += 1) {
    cosine[s] = Math.cos((s / RING_STATIONS) * TAU);
    sine[s] = Math.sin((s / RING_STATIONS) * TAU);
  }
  const contour = new Float64Array(RINGS * RING_STATIONS);
  const density = new Float64Array(RINGS * RING_STATIONS);
  const ripplePhase = new Float64Array(RINGS);
  for (let ring = 0; ring < RINGS; ring += 1) {
    const lobe = random() * TAU;
    const wideVent = random() * TAU;
    const fineVent = random() * TAU;
    ripplePhase[ring] = random() * TAU;
    for (let s = 0; s < RING_STATIONS; s += 1) {
      const angle = (s / RING_STATIONS) * TAU;
      const index = ring * RING_STATIONS + s;
      // Longer towards the jets. With the live 0.03 ripple it never exceeds 1.
      contour[index] = 0.88 + 0.06 * Math.cos(2 * angle) + 0.03 * Math.sin(3 * angle + lobe);
      const wide = Math.sin(3 * angle + wideVent);
      const fine = Math.sin(7 * angle + fineVent);
      const cover =
        ring === 0
          ? Math.max(0.4, 0.74 + 0.2 * wide + 0.06 * fine)
          : clamp01(0.5 + 0.5 * wide + 0.25 * fine);
      // The two wall jets collide on the x = 0 plane and heap dust there.
      density[index] = cover * (0.8 + 0.2 * Math.pow(Math.sin(angle), 8));
    }
  }

  return {
    layer,
    write(turn, reach, rise, opacity) {
      for (let ring = 0; ring < RINGS; ring += 1) {
        let radius = reach;
        let halfWidth = 0.07;
        let strength = 1;
        if (ring > 0) {
          const progress = fract(turn * FRONT_CYCLES + (ring - 1) / FRONTS);
          // A wall jet slows as it spreads.
          const travelled = 1 - Math.pow(1 - progress, 1.6);
          radius = FRONT_ORIGIN + (reach - FRONT_ORIGIN) * travelled;
          halfWidth = 0.042 + 0.028 * progress;
          // Zero at both ends: a front never pops when it is recycled.
          strength =
            0.8 * smoothstep(0, 0.18, progress) * (1 - smoothstep(0.55, 1, progress));
        }
        const phase = at(ripplePhase, ring) - TAU * LIP_CYCLES * turn;
        for (let s = 0; s < RING_STATIONS; s += 1) {
          const index = ring * RING_STATIONS + s;
          const ripple = 0.03 * Math.sin((5 * s * TAU) / RING_STATIONS + phase);
          const r = radius * (at(contour, index) + ripple);
          const amount = strength * at(density, index);
          const c = at(cosine, s);
          const n = at(sine, s);
          writeRib(
            layer,
            index * RIB,
            DUST_PROFILE,
            r * c,
            r * n,
            c,
            n,
            halfWidth,
            rise * amount,
            DUST_LIFT,
            opacity * amount,
          );
        }
      }
      commit(layer);
    },
  };
}

/** Sparse tapered slivers of dust dragged outwards by the wall jet. */
function createStreaks(
  material: THREE.Material,
  random: () => number,
): {
  layer: Layer;
  write(turn: number, throttle: number, reach: number, rise: number, opacity: number): void;
} {
  const layer = createLayer(
    'vector-wash:streaks',
    STREAKS * STREAK_STATIONS * RIB,
    stitchStrips(STREAKS, STREAK_STATIONS, RIB, false),
    material,
    new THREE.Color(0xe0d4c0),
    0.1,
    random,
  );
  const cosine = new Float64Array(STREAKS);
  const sine = new Float64Array(STREAKS);
  const offset = new Float64Array(STREAKS);
  const cycles = new Float64Array(STREAKS);
  const length = new Float64Array(STREAKS);
  const halfWidth = new Float64Array(STREAKS);
  const threshold = new Float64Array(STREAKS);
  for (let i = 0; i < STREAKS; i += 1) {
    const angle = ((i + 0.15 + 0.7 * random()) / STREAKS) * TAU;
    cosine[i] = Math.cos(angle);
    sine[i] = Math.sin(angle);
    offset[i] = random();
    cycles[i] = 38 + Math.floor(random() * 21);
    length[i] = 0.18 + 0.16 * random();
    halfWidth[i] = 0.018 + 0.012 * random();
    threshold[i] = 0.6 * random();
  }

  return {
    layer,
    write(turn, throttle, reach, rise, opacity) {
      for (let i = 0; i < STREAKS; i += 1) {
        const progress = fract(turn * at(cycles, i) + at(offset, i));
        const envelope = 4 * progress * (1 - progress);
        const travelled = progress * (2 - progress);
        const head = STREAK_ORIGIN + (reach * 1.03 - STREAK_ORIGIN) * travelled;
        const extent = at(length, i) * envelope;
        const start = at(threshold, i);
        // More throttle wakes more streaks rather than brightening a few.
        const alpha = opacity * envelope * smoothstep(start, start + 0.3, throttle);
        const c = at(cosine, i);
        const n = at(sine, i);
        for (let s = 0; s < STREAK_STATIONS; s += 1) {
          const r = head - extent * (1 - at(STREAK_ALONG, s));
          const taper = at(STREAK_TAPER, s);
          writeRib(
            layer,
            (i * STREAK_STATIONS + s) * RIB,
            STREAK_PROFILE,
            r * c,
            r * n,
            n,
            -c,
            at(halfWidth, i) * taper,
            rise * 0.45 * taper,
            STREAK_LIFT,
            alpha,
          );
        }
      }
      commit(layer);
    },
  };
}

/**
 * Reflection of each thruster on the pavement: a dim pool, its rim, and a
 * nephroid, the curve light really draws when reflected inside a round nozzle.
 */
function createCaustic(
  material: THREE.Material,
  random: () => number,
): {
  layer: Layer;
  write(turn: number, foot: number, radius: number, line: number, opacity: number): void;
} {
  const layer = createLayer(
    'vector-wash:caustic',
    CAUSTIC_CURVES * FEET * LOOP_STATIONS * RIB,
    stitchStrips(CAUSTIC_CURVES * FEET, LOOP_STATIONS, RIB, true),
    material,
    new THREE.Color(0xc9743a),
    0,
    random,
  );
  const cosine = new Float64Array(LOOP_STATIONS);
  const sine = new Float64Array(LOOP_STATIONS);
  for (let s = 0; s < LOOP_STATIONS; s += 1) {
    cosine[s] = Math.cos((s / LOOP_STATIONS) * TAU);
    sine[s] = Math.sin((s / LOOP_STATIONS) * TAU);
  }
  const slowPhase = new Float64Array(FEET);
  const fastPhase = new Float64Array(FEET);
  const heading = new Float64Array(FEET);
  for (let f = 0; f < FEET; f += 1) {
    slowPhase[f] = random() * TAU;
    fastPhase[f] = random() * TAU;
    heading[f] = random() * TAU;
  }

  return {
    layer,
    write(turn, foot, radius, line, opacity) {
      for (let f = 0; f < FEET; f += 1) {
        const x = f === 0 ? -foot : foot;
        const slow = at(slowPhase, f);
        const fast = at(fastPhase, f);
        const glow = opacity * (0.88 + 0.12 * Math.sin(TAU * SHIMMER_CYCLES * turn + slow));
        const turned = at(heading, f) + 0.18 * Math.sin(TAU * 17 * turn + fast);
        const turnedCos = Math.cos(turned);
        const turnedSin = Math.sin(turned);
        // Curves are grouped by kind so that both pools draw under all lines.
        const pool = f * LOOP_STATIONS;
        const rim = (FEET + f) * LOOP_STATIONS;
        const inner = (2 * FEET + f) * LOOP_STATIONS;

        for (let s = 0; s < LOOP_STATIONS; s += 1) {
          const angle = (s / LOOP_STATIONS) * TAU;
          const c = at(cosine, s);
          const n = at(sine, s);
          const edge =
            radius *
            (1 +
              0.07 * Math.sin(3 * angle + slow + TAU * 23 * turn) +
              0.05 * Math.sin(5 * angle + fast - TAU * 31 * turn));

          const half = edge * 0.48;
          writeRib(
            layer,
            (pool + s) * RIB,
            POOL_PROFILE,
            x + c * half,
            n * half,
            c,
            n,
            half,
            0.002,
            CAUSTIC_LIFT,
            glow * 0.5,
          );
          writeRib(
            layer,
            (rim + s) * RIB,
            LINE_PROFILE,
            x + c * edge,
            n * edge,
            c,
            n,
            line,
            0.003,
            CAUSTIC_LIFT,
            glow * (0.72 + 0.28 * Math.sin(2 * angle + fast)),
          );

          const third = (s * 3) % LOOP_STATIONS;
          const size = (0.62 * radius) / 4;
          const u = size * (3 * c - at(cosine, third));
          const v = size * (3 * n - at(sine, third));
          const dx = u * turnedCos - v * turnedSin;
          const dz = u * turnedSin + v * turnedCos;
          const distance = Math.sqrt(dx * dx + dz * dz);
          writeRib(
            layer,
            (inner + s) * RIB,
            LINE_PROFILE,
            x + dx,
            dz,
            dx / distance,
            dz / distance,
            line * 0.8,
            0.003,
            CAUSTIC_LIFT,
            glow * 0.9,
          );
        }
      }
      commit(layer);
    },
  };
}

/** Split shells of hot air, narrowing and leaning towards each nacelle. */
function createHeat(
  material: THREE.Material,
  random: () => number,
): {
  layer: Layer;
  write(turn: number, foot: number, radius: number, clearance: number, opacity: number): void;
} {
  const layer = createLayer(
    'vector-wash:heat',
    SHELLS * SHELL_ROWS * SHELL_COLUMNS,
    stitchStrips(SHELLS, SHELL_ROWS, SHELL_COLUMNS, false),
    material,
    new THREE.Color(0xe6e4df),
    0,
    random,
  );
  const cosine = new Float64Array(SHELLS * SHELL_COLUMNS);
  const sine = new Float64Array(SHELLS * SHELL_COLUMNS);
  const columnAlpha = new Float64Array(SHELL_COLUMNS);
  const phase = new Float64Array(SHELLS);
  for (let column = 0; column < SHELL_COLUMNS; column += 1) {
    columnAlpha[column] = 0.35 + 0.65 * Math.sin((column / (SHELL_COLUMNS - 1)) * Math.PI);
  }
  for (let f = 0; f < FEET; f += 1) {
    const twist = 0.4 * (random() - 0.5);
    for (let half = 0; half < 2; half += 1) {
      const shell = f * 2 + half;
      phase[shell] = random();
      const centre = (half === 0 ? 0.5 : -0.5) * Math.PI + twist;
      for (let column = 0; column < SHELL_COLUMNS; column += 1) {
        const angle = centre + ((2 * column) / (SHELL_COLUMNS - 1) - 1) * SHELL_HALF_ARC;
        cosine[shell * SHELL_COLUMNS + column] = Math.cos(angle);
        sine[shell * SHELL_COLUMNS + column] = Math.sin(angle);
      }
    }
  }

  return {
    layer,
    write(turn, foot, radius, clearance, opacity) {
      const { position, normal, color } = layer;
      const height = Math.min(0.88 * clearance, SHELL_MAX_HEIGHT);
      const base = 0.8 * radius;
      const narrowing = -0.45 * radius;
      const lean = (NACELLE_X - foot) / clearance;
      for (let shell = 0; shell < SHELLS; shell += 1) {
        const side = shell < 2 ? -1 : 1;
        const axisSlope = side * lean;
        for (let row = 0; row < SHELL_ROWS; row += 1) {
          const v = row / (SHELL_ROWS - 1);
          // Phase grows with time and height, so the swell runs down the jet.
          const angle = TAU * (SHELL_WAVES * v + SHELL_CYCLES * turn + at(phase, shell));
          const wave = Math.sin(angle);
          const swell = 1 + SHELL_SWELL * wave;
          const taper = base + narrowing * v;
          const r = taper * swell;
          const radiusSlope =
            (narrowing * swell + taper * SHELL_SWELL * TAU * SHELL_WAVES * Math.cos(angle)) /
            height;
          const axis = side * foot + axisSlope * v * height;
          const rowAlpha = opacity * Math.sin(Math.PI * v) * (0.65 + 0.35 * wave);
          for (let column = 0; column < SHELL_COLUMNS; column += 1) {
            const c = at(cosine, shell * SHELL_COLUMNS + column);
            const n = at(sine, shell * SHELL_COLUMNS + column);
            const vertex = (shell * SHELL_ROWS + row) * SHELL_COLUMNS + column;
            const p = vertex * 3;
            position[p] = axis + r * c;
            position[p + 1] = CAUSTIC_LIFT + v * height;
            position[p + 2] = r * n;
            const ny = -(radiusSlope + axisSlope * c);
            const scale = 1 / Math.sqrt(1 + ny * ny);
            normal[p] = c * scale;
            normal[p + 1] = ny * scale;
            normal[p + 2] = n * scale;
            color[vertex * 4 + 3] = rowAlpha * at(columnAlpha, column);
          }
        }
      }
      commit(layer);
    },
  };
}

/** Builds a wash. The same seed always yields the same dust, vents and phases. */
export function vectorWash(seed: number): VectorWash {
  const random = createRandom(seed);

  // Normal rather than additive blending: the amber still reads on pale,
  // sunlit pavement, where added light would simply saturate.
  const causticMaterial = new THREE.MeshStandardMaterial({
    name: 'vector-wash:caustic',
    vertexColors: true,
    emissive: 0xff8a3c,
    emissiveIntensity: 0.42,
    roughness: 0.55,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dustMaterial = new THREE.MeshStandardMaterial({
    name: 'vector-wash:dust',
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const heatMaterial = new THREE.MeshStandardMaterial({
    name: 'vector-wash:heat',
    vertexColors: true,
    roughness: 0.22,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Otherwise three draws transparent double-sided meshes twice.
    forceSinglePass: true,
  });

  // The meshes share one origin, so three sorts them by creation order:
  // light on the ground, then dust, then streaks, then hot air.
  const caustic = createCaustic(causticMaterial, random);
  const dust = createDust(dustMaterial, random);
  const streaks = createStreaks(dustMaterial, random);
  const heat = createHeat(heatMaterial, random);
  dust.layer.mesh.receiveShadow = true;
  streaks.layer.mesh.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'vector-wash';
  group.add(caustic.layer.mesh, dust.layer.mesh, streaks.layer.mesh, heat.layer.mesh);

  let disposed = false;
  let clock = REST_SECONDS;
  let shownTurn = Number.NaN;
  let shownThrottle = Number.NaN;
  let shownClearance = Number.NaN;

  const show = (visible: boolean): void => {
    caustic.layer.mesh.visible = visible;
    dust.layer.mesh.visible = visible;
    streaks.layer.mesh.visible = visible;
    heat.layer.mesh.visible = visible;
  };

  return {
    group,

    tick(seconds, throttle, clearance, reduced) {
      if (disposed) return;
      if (Number.isFinite(seconds)) clock = seconds;

      const power = Number.isFinite(throttle) ? clamp01(throttle) : 0;
      const valid = Number.isFinite(clearance) && clearance <= VECTOR_WASH_LIMITS.maxClearance;
      const height = valid
        ? Math.max(clearance, VECTOR_WASH_LIMITS.minClearance)
        : VECTOR_WASH_LIMITS.maxClearance;
      const presence = 1 - smoothstep(FADE_START, VECTOR_WASH_LIMITS.maxClearance, height);

      // Light carries further than the air that lifts the dust.
      const glow = (power * presence) / (1 + (height / 2.2) ** 2);
      if (glow < INVISIBLE) {
        show(false);
        return;
      }
      show(true);

      const time = reduced ? REST_SECONDS : clock;
      const turn = (((time % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS) / LOOP_SECONDS;
      if (turn === shownTurn && power === shownThrottle && height === shownClearance) return;
      shownTurn = turn;
      shownThrottle = power;
      shownClearance = height;

      const push = (power * Math.sqrt(power) * presence) / (1 + (height / 1.1) ** 2);
      const lifted = Math.sqrt(push);

      // Geometry depends on altitude alone, most sensitively near the ground.
      const climb = 1 - Math.exp(-height / 1.2);
      const foot = 0.72 - 0.42 * climb;
      const cell = 0.2 + 0.22 * climb;
      const line = 0.022 + 0.03 * climb;
      const reach = 1.08 - 0.46 * climb;
      const rise = Math.min(0.07 * lifted, 0.5 * height);

      caustic.write(turn, foot, cell, line, 0.62 * glow);
      dust.write(turn, reach, rise, 0.66 * lifted);
      streaks.write(turn, power, reach, rise, 0.55 * lifted);
      heat.write(turn, foot, cell, height, 0.13 * glow);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      show(false);
      group.remove(caustic.layer.mesh, dust.layer.mesh, streaks.layer.mesh, heat.layer.mesh);
      caustic.layer.geometry.dispose();
      dust.layer.geometry.dispose();
      streaks.layer.geometry.dispose();
      heat.layer.geometry.dispose();
      causticMaterial.dispose();
      dustMaterial.dispose();
      heatMaterial.dispose();
    },
  };
}
