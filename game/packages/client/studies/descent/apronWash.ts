/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Apron wash: the dust, vapor and grit a heavy shuttle drives outwards while it
 * settles on a runway beside a dusty temperate beach.
 *
 * LOCAL AXES
 *   Y is up and y = 0 is the runway surface. The group origin is the ground
 *   point directly below the craft. The hull footprint is 2.35 along X by 1.57
 *   along Z. Every length here is expressed in the parent group's local units.
 *
 * INTEGRATION
 *   const wash = apronWash(seed);
 *   landingPad.add(wash.group);                             // the host positions it
 *   wash.tick(elapsedSeconds, altitude, power, prefersReducedMotion); // each frame
 *   wash.dispose();                                         // once, on teardown
 *
 * STATUS INPUTS
 *   seconds   Absolute clock in seconds, not a delta. The picture is a closed form
 *             of the arguments: frames may be skipped, repeated or scrubbed.
 *   altitude  Height of the hull feet above the runway; 0 is touchdown. Nothing is
 *             shown at 2.1 or above. Negative values count as touchdown.
 *   power     Thruster output, clamped to 0..1. Nothing is shown at 0.
 *   reduced   When true the shapes hold one fixed pose and only their opacity
 *             follows altitude and power.
 *   Non-finite altitude or power hides the effect; non-finite seconds reads as 0.
 *
 * OWNERSHIP
 *   The module owns its meshes, geometries, materials and `group.visible`. The host
 *   owns the group's transform and parent. To hide the effect for another reason,
 *   put the group inside a parent and hide that parent.
 *
 * COST
 *   Seven draws, about 9,500 vertices updated on the CPU per visible frame, and no
 *   allocation in `tick`. Hidden or unchanged frames write no buffers.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  OctahedronGeometry,
  Sphere,
  Vector3,
} from 'three';

export interface ApronWash {
  readonly group: Group;
  tick(seconds: number, altitude: number, power: number, reduced: boolean): void;
  dispose(): void;
}

/** Altitude, in local units, at and above which the wash is absent. */
export const APRON_WASH_CEILING = 2.1;

type Random = () => number;
type LinearRgb = readonly [number, number, number];

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const HULL_HALF_X = 2.35 / 2;
const HULL_HALF_Z = 1.57 / 2;
/** Below this altitude the ground effect is fully developed. */
const FULL_EFFECT_ALTITUDE = 0.7;
/** Keeps the veils off the runway plane so that they never z-fight with it. */
const GROUND_CLEARANCE = 0.006;

const RING_COUNT = 4;
const RING_ROWS = 11;
const RING_COLS = 96;
const RING_PERIOD = 2.4;
const RING_CYCLES = 64;
const RING_REACH = 2.1;
const RING_HEAD_SIZE = 0.16;
const RING_ALPHA = 0.34;
const RING_PHASES = 9;

const TENDRILS_PER_RING = 9;
const TENDRIL_ROWS = 12;
const TENDRIL_COLS = 7;
const TENDRIL_ALPHA = 0.3;

const VAPOR_COUNT = 22;
const VAPOR_ROWS = 11;
const VAPOR_COLS = 9;
const VAPOR_PERIOD = 3.2;
const VAPOR_CYCLES = 48;
const VAPOR_ALPHA = 0.2;

const GRIT_COUNT = 160;
const GRIT_PERIOD = 1.6;
const GRIT_CYCLES = 96;
/** Instance normals divide by squared scale, so a grain never reaches zero. */
const GRIT_MIN_SCALE = 1e-4;

/** Every period above divides this span exactly, so wrapping the clock is seamless. */
const LOOP_SECONDS = RING_PERIOD * RING_CYCLES;
/** Fixed pose for reduced motion: ring ages 0.2, 0.45, 0.7 and 0.95. */
const REDUCED_SECONDS = RING_PERIOD * 0.2;

/** Albedos in linear working space; deliberately well below white. */
const DUST_RGB: LinearRgb = [0.56, 0.46, 0.32];
const VAPOR_RGB: LinearRgb = [0.72, 0.76, 0.78];
const GRIT_DARK_RGB: LinearRgb = [0.42, 0.34, 0.24];
const GRIT_PALE_RGB: LinearRgb = [0.78, 0.74, 0.66];

/* ------------------------------------------------------------------ maths */

/** Typed-array read for in-range indices under noUncheckedIndexedAccess. */
function at(values: Float32Array | Float64Array, index: number): number {
  return values[index] ?? 0;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(from: number, to: number, value: number): number {
  const x = clamp01((value - from) / (to - from));
  return x * x * (3 - 2 * x);
}

/** Expansion that leaves the hull fast and decelerates against ambient air. */
function decelerate(age: number): number {
  return 1 - (1 - age) * (1 - age);
}

/** mulberry32: small, seeded and identical on every platform. */
function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, low: number, high: number): number {
  return low + (high - low) * random();
}

function wrapSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
}

/** Distance from the centre to the rounded-rectangle hull edge in one direction. */
function hullRadius(cosine: number, sine: number): number {
  const x = cosine / HULL_HALF_X;
  const z = sine / HULL_HALF_Z;
  const x2 = x * x;
  const z2 = z * z;
  return 1 / Math.sqrt(Math.sqrt(x2 * x2 + z2 * z2));
}

/** Overall strength in 0..1; zero means that nothing may be visible. */
function washPresence(altitude: number, power: number): number {
  if (!Number.isFinite(altitude) || !Number.isFinite(power)) return 0;
  if (altitude >= APRON_WASH_CEILING || power <= 0) return 0;
  const proximity = 1 - smoothstep(FULL_EFFECT_ALTITUDE, APRON_WASH_CEILING, altitude);
  // Dust answers early to thrust, so it stays readable while the engines wind down.
  const idle = 1 - clamp01(power);
  const thrust = 1 - idle * idle * idle * idle;
  return proximity * thrust;
}

/* ------------------------------------------------------- pooled surfaces */

/** One or more patches of rows x cols vertices, closed around the cols axis. */
interface VeilGrid {
  readonly patches: number;
  readonly rows: number;
  readonly cols: number;
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly color: Float32Array;
  readonly positionAttribute: BufferAttribute;
  readonly normalAttribute: BufferAttribute;
  readonly colorAttribute: BufferAttribute;
  readonly geometry: BufferGeometry;
}

/** Fixed envelope of the whole effect, which spares per-frame bounds updates. */
function createBounds(): Sphere {
  return new Sphere(new Vector3(0, 0.6, 0), 5.5);
}

function dynamicAttribute(array: Float32Array, itemSize: number): BufferAttribute {
  const attribute = new BufferAttribute(array, itemSize);
  attribute.setUsage(DynamicDrawUsage);
  return attribute;
}

function createVeilGrid(
  patches: number,
  rows: number,
  cols: number,
  rgb: LinearRgb,
  mottling: number,
  random: Random,
): VeilGrid {
  const vertexCount = patches * rows * cols;
  const position = new Float32Array(vertexCount * 3);
  const normal = new Float32Array(vertexCount * 3);
  const color = new Float32Array(vertexCount * 4);
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const tint = 1 - mottling * random();
    normal[vertex * 3 + 1] = 1;
    color[vertex * 4] = rgb[0] * tint;
    color[vertex * 4 + 1] = rgb[1] * tint;
    color[vertex * 4 + 2] = rgb[2] * tint;
  }

  const indices = new Uint16Array(patches * (rows - 1) * cols * 6);
  let cursor = 0;
  for (let patch = 0; patch < patches; patch += 1) {
    const base = patch * rows * cols;
    for (let row = 0; row < rows - 1; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const next = (col + 1) % cols;
        const a = base + row * cols + col;
        const b = base + row * cols + next;
        const c = a + cols;
        const d = b + cols;
        indices[cursor] = a;
        indices[cursor + 1] = b;
        indices[cursor + 2] = c;
        indices[cursor + 3] = b;
        indices[cursor + 4] = d;
        indices[cursor + 5] = c;
        cursor += 6;
      }
    }
  }

  const positionAttribute = dynamicAttribute(position, 3);
  const normalAttribute = dynamicAttribute(normal, 3);
  // Four components: the standard material reads the last one as vertex opacity.
  const colorAttribute = dynamicAttribute(color, 4);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('normal', normalAttribute);
  geometry.setAttribute('color', colorAttribute);
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.boundingSphere = createBounds();

  return {
    patches,
    rows,
    cols,
    position,
    normal,
    color,
    positionAttribute,
    normalAttribute,
    colorAttribute,
    geometry,
  };
}

/** Recomputes smooth normals from grid neighbours, then flags the uploads. */
function commitVeilGrid(grid: VeilGrid): void {
  const { patches, rows, cols, position, normal } = grid;
  for (let patch = 0; patch < patches; patch += 1) {
    const base = patch * rows * cols;
    for (let row = 0; row < rows; row += 1) {
      const before = base + Math.max(row - 1, 0) * cols;
      const after = base + Math.min(row + 1, rows - 1) * cols;
      const current = base + row * cols;
      for (let col = 0; col < cols; col += 1) {
        const right = (current + ((col + 1) % cols)) * 3;
        const left = (current + ((col + cols - 1) % cols)) * 3;
        const ahead = (after + col) * 3;
        const behind = (before + col) * 3;
        const cx = at(position, right) - at(position, left);
        const cy = at(position, right + 1) - at(position, left + 1);
        const cz = at(position, right + 2) - at(position, left + 2);
        const rx = at(position, ahead) - at(position, behind);
        const ry = at(position, ahead + 1) - at(position, behind + 1);
        const rz = at(position, ahead + 2) - at(position, behind + 2);
        // Column x row matches the triangle winding, so both sides light properly.
        const nx = cy * rz - cz * ry;
        const ny = cz * rx - cx * rz;
        const nz = cx * ry - cy * rx;
        const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const target = (current + col) * 3;
        if (length > 1e-12) {
          normal[target] = nx / length;
          normal[target + 1] = ny / length;
          normal[target + 2] = nz / length;
        } else {
          normal[target] = 0;
          normal[target + 1] = 1;
          normal[target + 2] = 0;
        }
      }
    }
  }
  grid.positionAttribute.needsUpdate = true;
  grid.normalAttribute.needsUpdate = true;
  grid.colorAttribute.needsUpdate = true;
}

/* -------------------------------------------------------------- materials */

const SOFT_EDGE_ANCHOR = '#include <normal_fragment_maps>';
/** Thins a veil where it turns edge-on, which removes the hard plastic outline. */
const SOFT_EDGE_FRAGMENT = `${SOFT_EDGE_ANCHOR}
	{
		vec3 washView = isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition );
		diffuseColor.a *= smoothstep( 0.05, 0.75, abs( dot( normal, washView ) ) );
	}`;

/**
 * Inserts one constant snippet. If a future Three.js release renames the anchor the
 * shader is left untouched: edges get crisper, and nothing breaks.
 */
function softenEdges(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(SOFT_EDGE_ANCHOR, SOFT_EDGE_FRAGMENT);
}

function softEdgeCacheKey(): string {
  return 'apron-wash-soft-edge-1';
}

function createVeilMaterial(name: string, roughness: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness,
    metalness: 0,
    transparent: true,
    opacity: 0,
    blending: NormalBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  material.name = name;
  // Transparent double-sided materials otherwise cost two draws per mesh.
  material.forceSinglePass = true;
  material.onBeforeCompile = softenEdges;
  material.customProgramCacheKey = softEdgeCacheKey;
  return material;
}

function createGritMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.25,
    transparent: true,
    opacity: 0,
    blending: NormalBlending,
  });
  material.name = 'apron-wash-grit';
  return material;
}

function ignoreRaycast(): void {
  // Atmospheric decoration must never intercept picking.
}

function prepareMesh(mesh: Mesh, name: string): void {
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.raycast = ignoreRaycast;
}

/* ------------------------------------------------------------------ rings */

/** Per-ring state shared with the tendrils that grow from each front. */
interface RingState {
  readonly phases: Float32Array;
  readonly cycleYaw: Float32Array;
  readonly age: Float64Array;
  readonly spread: Float64Array;
  readonly yaw: Float64Array;
  readonly size: Float64Array;
}

function createRingState(random: Random): RingState {
  const phases = new Float32Array(RING_COUNT * RING_PHASES);
  for (let index = 0; index < phases.length; index += 1) phases[index] = random() * TAU;
  const cycleYaw = new Float32Array(RING_COUNT * RING_CYCLES);
  for (let index = 0; index < cycleYaw.length; index += 1) cycleYaw[index] = random() * TAU;
  return {
    phases,
    cycleYaw,
    age: new Float64Array(RING_COUNT),
    spread: new Float64Array(RING_COUNT),
    yaw: new Float64Array(RING_COUNT),
    size: new Float64Array(RING_COUNT),
  };
}

function updateRingState(state: RingState, time: number, lift: number): void {
  for (let ring = 0; ring < RING_COUNT; ring += 1) {
    const clock = time / RING_PERIOD + ring / RING_COUNT;
    const cycle = Math.floor(clock);
    const age = clock - cycle;
    const swelling = 0.35 + 0.65 * smoothstep(0, 0.4, age);
    const collapse = 1 - 0.45 * smoothstep(0.45, 1, age);
    state.age[ring] = age;
    state.spread[ring] = decelerate(age);
    state.yaw[ring] = at(state.cycleYaw, (cycle % RING_CYCLES) * RING_COUNT + ring);
    state.size[ring] = RING_HEAD_SIZE * lift * swelling * collapse;
  }
}

/** Front radius: hull-shaped at release, rounder and more ragged with distance. */
function ringFront(state: RingState, ring: number, theta: number): number {
  const base = ring * RING_PHASES;
  const yaw = at(state.yaw, ring);
  const spread = at(state.spread, ring);
  const wobble =
    0.07 * Math.sin(3 * theta + at(state.phases, base) + yaw) +
    0.05 * Math.sin(5 * theta + at(state.phases, base + 1) - yaw) +
    0.03 * Math.sin(11 * theta + at(state.phases, base + 2) + yaw);
  const hull = hullRadius(Math.cos(theta), Math.sin(theta));
  const rounding = 0.6 * spread;
  return hull * (1 - rounding) + rounding + RING_REACH * spread * (1 + wobble);
}

/** Relative crest height around the ring, between 0.32 and 1. */
function ringCrest(state: RingState, ring: number, theta: number): number {
  const base = ring * RING_PHASES + 3;
  const yaw = at(state.yaw, ring);
  const shape =
    0.5 * Math.sin(3 * theta + at(state.phases, base) + yaw) +
    0.3 * Math.sin(5 * theta + at(state.phases, base + 1) - 2 * yaw) +
    0.2 * Math.sin(8 * theta + at(state.phases, base + 2) + yaw);
  return 0.66 + 0.34 * shape;
}

const PROFILE_START = Math.PI + 0.45;
const PROFILE_SWEEP = PROFILE_START + Math.PI * 0.75;

interface WashLayer {
  readonly meshes: readonly Mesh[];
  write(time: number, lift: number): void;
}

/**
 * Each ring is a rolled shell. In cross-section a thin tail rises from the ground,
 * passes over the vortex head, drops down its front and curls back underneath.
 */
function createRings(state: RingState, material: MeshStandardMaterial, random: Random): WashLayer {
  const grids: VeilGrid[] = [];
  const meshes: Mesh[] = [];
  for (let ring = 0; ring < RING_COUNT; ring += 1) {
    const grid = createVeilGrid(1, RING_ROWS, RING_COLS, DUST_RGB, 0.12, random);
    const mesh = new Mesh(grid.geometry, material);
    prepareMesh(mesh, `apron-wash-ring-${ring}`);
    grids.push(grid);
    meshes.push(mesh);
  }

  const profileRadial = new Float64Array(RING_ROWS);
  const profileHeight = new Float64Array(RING_ROWS);
  const profileAlpha = new Float64Array(RING_ROWS);
  for (let row = 0; row < RING_ROWS; row += 1) {
    const v = row / (RING_ROWS - 1);
    profileAlpha[row] = smoothstep(0, 0.28, v) * (1 - smoothstep(0.72, 1, v));
  }

  return {
    meshes,
    write() {
      for (let ring = 0; ring < RING_COUNT; ring += 1) {
        const grid = grids[ring];
        if (grid === undefined) continue;
        const age = at(state.age, ring);
        const yaw = at(state.yaw, ring);
        const size = at(state.size, ring);
        const phaseBase = ring * RING_PHASES + 6;
        const life = smoothstep(0, 0.12, age) * (1 - smoothstep(0.5, 1, age));
        const breakup = smoothstep(0.15, 0.8, age);

        // The shell keeps rolling up as the front ages.
        const sweep = PROFILE_SWEEP * (0.7 + 0.3 * smoothstep(0, 0.6, age));
        for (let row = 0; row < RING_ROWS; row += 1) {
          const v = row / (RING_ROWS - 1);
          const rest = 1 - v;
          const angle = PROFILE_START - sweep * v;
          const reach = 0.5 + 1.7 * rest * rest;
          profileRadial[row] = reach * Math.cos(angle) - 1.5 * rest * rest * rest;
          profileHeight[row] = 1 + reach * Math.sin(angle);
        }

        for (let col = 0; col < RING_COLS; col += 1) {
          const theta = (col / RING_COLS) * TAU;
          const cosine = Math.cos(theta);
          const sine = Math.sin(theta);
          const front = ringFront(state, ring, theta);
          const crest = ringCrest(state, ring, theta);
          const tear =
            0.6 * Math.sin(4 * theta + at(state.phases, phaseBase) + yaw) +
            0.4 * Math.sin(9 * theta + at(state.phases, phaseBase + 1) - yaw);
          const cover = 1 + (smoothstep(-0.5, 0.5, tear) - 1) * breakup;
          const alpha = RING_ALPHA * life * cover * (0.7 + 0.3 * crest);
          const ripple = 7 * theta + at(state.phases, phaseBase + 2) - 4 * age;

          for (let row = 0; row < RING_ROWS; row += 1) {
            const v = row / (RING_ROWS - 1);
            const scale = size * crest * (1 + 0.12 * Math.sin(ripple + 5.5 * v));
            const radius = front + scale * at(profileRadial, row);
            const vertex = row * RING_COLS + col;
            grid.position[vertex * 3] = radius * cosine;
            grid.position[vertex * 3 + 1] = Math.max(
              GROUND_CLEARANCE,
              scale * at(profileHeight, row),
            );
            grid.position[vertex * 3 + 2] = radius * sine;
            grid.color[vertex * 4 + 3] = alpha * at(profileAlpha, row);
          }
        }
        commitVeilGrid(grid);
      }
    },
  };
}

/* --------------------------------------------------------------- tendrils */

/** Tapered tubes that leave each front, then hook upwards and back on themselves. */
function createTendrils(
  state: RingState,
  material: MeshStandardMaterial,
  random: Random,
): WashLayer {
  const count = RING_COUNT * TENDRILS_PER_RING;
  const grid = createVeilGrid(count, TENDRIL_ROWS, TENDRIL_COLS, DUST_RGB, 0.08, random);
  const mesh = new Mesh(grid.geometry, material);
  prepareMesh(mesh, 'apron-wash-tendrils');

  const bearing = new Float32Array(count);
  const length = new Float32Array(count);
  const curl = new Float32Array(count);
  const girth = new Float32Array(count);
  const swerve = new Float32Array(count);
  const phase = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const slot = index % TENDRILS_PER_RING;
    bearing[index] = ((slot + 0.8 * random()) / TENDRILS_PER_RING) * TAU;
    length[index] = between(random, 0.45, 0.8);
    curl[index] = between(random, 1.1, 2.5);
    girth[index] = between(random, 0.028, 0.055);
    swerve[index] = between(random, 0.05, 0.15);
    phase[index] = random() * TAU;
  }

  const aroundCos = new Float64Array(TENDRIL_COLS);
  const aroundSin = new Float64Array(TENDRIL_COLS);
  for (let col = 0; col < TENDRIL_COLS; col += 1) {
    aroundCos[col] = Math.cos((col / TENDRIL_COLS) * TAU);
    aroundSin[col] = Math.sin((col / TENDRIL_COLS) * TAU);
  }

  return {
    meshes: [mesh],
    write() {
      for (let index = 0; index < count; index += 1) {
        const ring = Math.floor(index / TENDRILS_PER_RING);
        const age = at(state.age, ring);
        const theta = at(bearing, index) + at(state.yaw, ring);
        const cosine = Math.cos(theta);
        const sine = Math.sin(theta);
        const head = at(state.size, ring) * ringCrest(state, ring, theta);
        const growth = smoothstep(0.12, 0.7, age);
        const life = smoothstep(0.1, 0.35, age) * (1 - smoothstep(0.55, 1, age));
        const step = (at(length, index) * growth) / (TENDRIL_ROWS - 1);
        const bend = at(curl, index) * (0.4 + 0.6 * age);
        const thickness = at(girth, index) * (0.35 + 0.65 * growth);

        let radial = ringFront(state, ring, theta) + head * 0.35;
        let height = head * 1.1;
        for (let row = 0; row < TENDRIL_ROWS; row += 1) {
          const s = row / (TENDRIL_ROWS - 1);
          // Stays below pi, so the centreline never dives back into the runway.
          const pitch = 0.05 + bend * s * s;
          const pitchCos = Math.cos(pitch);
          const pitchSin = Math.sin(pitch);
          const radius = 0.002 + thickness * Math.max(0, Math.sin(Math.PI * (0.15 + 0.85 * s)));
          const drift =
            at(swerve, index) * growth * s * Math.sin(4.5 * s + at(phase, index) - 3 * age);
          const alpha =
            TENDRIL_ALPHA * life * smoothstep(0, 0.2, s) * (1 - smoothstep(0.35, 1, s));

          for (let col = 0; col < TENDRIL_COLS; col += 1) {
            const lifted = radius * at(aroundCos, col);
            const outward = radial - pitchSin * lifted;
            const sideways = drift + radius * at(aroundSin, col);
            const vertex = (index * TENDRIL_ROWS + row) * TENDRIL_COLS + col;
            grid.position[vertex * 3] = outward * cosine - sideways * sine;
            grid.position[vertex * 3 + 1] = Math.max(
              GROUND_CLEARANCE,
              height + pitchCos * lifted,
            );
            grid.position[vertex * 3 + 2] = outward * sine + sideways * cosine;
            grid.color[vertex * 4 + 3] = alpha;
          }
          radial += pitchCos * step;
          height += pitchSin * step;
        }
      }
      commitVeilGrid(grid);
    },
  };
}

/* ------------------------------------------------------------------ vapor */

/** Pale, lumpy banks lying along the arc of the wash, drifting out and lifting. */
function createVapor(material: MeshStandardMaterial, random: Random): WashLayer {
  const grid = createVeilGrid(VAPOR_COUNT, VAPOR_ROWS, VAPOR_COLS, VAPOR_RGB, 0.06, random);
  const mesh = new Mesh(grid.geometry, material);
  prepareMesh(mesh, 'apron-wash-vapor');

  const bearing = new Float32Array(VAPOR_COUNT);
  const offset = new Float32Array(VAPOR_COUNT);
  const span = new Float32Array(VAPOR_COUNT);
  const girth = new Float32Array(VAPOR_COUNT);
  const rise = new Float32Array(VAPOR_COUNT);
  const skew = new Float32Array(VAPOR_COUNT);
  const phase = new Float32Array(VAPOR_COUNT);
  for (let index = 0; index < VAPOR_COUNT; index += 1) {
    bearing[index] = ((index + random()) / VAPOR_COUNT) * TAU;
    offset[index] = random();
    span[index] = between(random, 0.35, 0.8);
    girth[index] = between(random, 0.09, 0.17);
    rise[index] = between(random, 0.12, 0.35);
    skew[index] = between(random, -0.15, 0.15);
    phase[index] = random() * TAU;
  }

  return {
    meshes: [mesh],
    write(time, lift) {
      for (let index = 0; index < VAPOR_COUNT; index += 1) {
        const clock = time / VAPOR_PERIOD + at(offset, index);
        const cycle = Math.floor(clock);
        const age = clock - cycle;
        const spread = decelerate(age);
        const life = smoothstep(0, 0.2, age) * (1 - smoothstep(0.45, 1, age));
        const centre = at(bearing, index) + (cycle % VAPOR_CYCLES) * GOLDEN_ANGLE;
        const bulk = at(girth, index) * lift * (0.4 + 0.6 * smoothstep(0, 0.6, age));
        const seedPhase = at(phase, index);

        for (let row = 0; row < VAPOR_ROWS; row += 1) {
          const s = row / (VAPOR_ROWS - 1);
          const theta = centre + (s - 0.5) * at(span, index);
          const cosine = Math.cos(theta);
          const sine = Math.sin(theta);
          const radial =
            hullRadius(cosine, sine) +
            0.1 +
            1.9 * spread +
            2 * (s - 0.5) * at(skew, index) * spread;
          const height =
            bulk * 0.6 +
            at(rise, index) * lift * age +
            0.04 * lift * Math.sin(5 * s + seedPhase + 2 * age);
          const radius = 0.003 + bulk * Math.sqrt(Math.max(0, Math.sin(Math.PI * s)));
          const alpha = VAPOR_ALPHA * life * smoothstep(0, 0.3, s) * (1 - smoothstep(0.7, 1, s));

          for (let col = 0; col < VAPOR_COLS; col += 1) {
            const around = (col / VAPOR_COLS) * TAU;
            const lump =
              1 +
              0.22 * Math.sin(3 * around + 6 * s + seedPhase + 2 * age) +
              0.12 * Math.sin(2 * around - 9 * s + seedPhase);
            const outward = radial - radius * lump * Math.sin(around);
            const vertex = (index * VAPOR_ROWS + row) * VAPOR_COLS + col;
            grid.position[vertex * 3] = outward * cosine;
            grid.position[vertex * 3 + 1] = Math.max(
              GROUND_CLEARANCE,
              height + 0.62 * radius * lump * Math.cos(around),
            );
            grid.position[vertex * 3 + 2] = outward * sine;
            grid.color[vertex * 4 + 3] = alpha;
          }
        }
      }
      commitVeilGrid(grid);
    },
  };
}

/* ------------------------------------------------------------------- grit */

interface GritLayer extends WashLayer {
  readonly instances: InstancedMesh;
}

/** Mineral flakes that skip outwards; the glint is specular, never emissive. */
function createGrit(material: MeshStandardMaterial, random: Random): GritLayer {
  const geometry = new OctahedronGeometry(1, 0);
  geometry.scale(1, 0.55, 0.8);
  const mesh = new InstancedMesh(geometry, material, GRIT_COUNT);
  prepareMesh(mesh, 'apron-wash-grit');
  mesh.boundingSphere = createBounds();

  const matrices = new Float32Array(GRIT_COUNT * 16);
  const colors = new Float32Array(GRIT_COUNT * 3);
  const bearing = new Float32Array(GRIT_COUNT);
  const offset = new Float32Array(GRIT_COUNT);
  const reach = new Float32Array(GRIT_COUNT);
  const hop = new Float32Array(GRIT_COUNT);
  const roll = new Float32Array(GRIT_COUNT);
  const turns = new Float32Array(GRIT_COUNT);
  const swirl = new Float32Array(GRIT_COUNT);
  const size = new Float32Array(GRIT_COUNT);
  const spin = new Float32Array(GRIT_COUNT);
  const axis = new Float32Array(GRIT_COUNT * 3);
  for (let index = 0; index < GRIT_COUNT; index += 1) {
    bearing[index] = random() * TAU;
    offset[index] = random();
    reach[index] = between(random, 0.9, 2.6);
    // Squaring keeps most grains skimming the runway and lets only a few fly high.
    const energy = random();
    hop[index] = 0.04 + 0.24 * energy * energy;
    roll[index] = between(random, 0.015, 0.05);
    turns[index] = between(random, 1.2, 2.5) * TAU;
    swirl[index] = between(random, -0.22, 0.22);
    size[index] = between(random, 0.009, 0.022);
    spin[index] = between(random, 6, 16) * (random() < 0.5 ? -1 : 1);

    const axisY = between(random, -1, 1);
    const axisAngle = random() * TAU;
    const axisRadius = Math.sqrt(1 - axisY * axisY);
    axis[index * 3] = axisRadius * Math.cos(axisAngle);
    axis[index * 3 + 1] = axisY;
    axis[index * 3 + 2] = axisRadius * Math.sin(axisAngle);

    const pale = random();
    colors[index * 3] = GRIT_DARK_RGB[0] + (GRIT_PALE_RGB[0] - GRIT_DARK_RGB[0]) * pale;
    colors[index * 3 + 1] = GRIT_DARK_RGB[1] + (GRIT_PALE_RGB[1] - GRIT_DARK_RGB[1]) * pale;
    colors[index * 3 + 2] = GRIT_DARK_RGB[2] + (GRIT_PALE_RGB[2] - GRIT_DARK_RGB[2]) * pale;
    matrices[index * 16 + 15] = 1;
  }

  const matrixAttribute = new InstancedBufferAttribute(matrices, 16);
  matrixAttribute.setUsage(DynamicDrawUsage);
  mesh.instanceMatrix = matrixAttribute;
  mesh.instanceColor = new InstancedBufferAttribute(colors, 3);

  return {
    meshes: [mesh],
    instances: mesh,
    write(time, lift) {
      for (let index = 0; index < GRIT_COUNT; index += 1) {
        const clock = time / GRIT_PERIOD + at(offset, index);
        const cycle = Math.floor(clock);
        const age = clock - cycle;
        const life = smoothstep(0, 0.1, age) * (1 - smoothstep(0.7, 1, age));
        const scale = Math.max(GRIT_MIN_SCALE, at(size, index) * life);

        const launch = at(bearing, index) + (cycle % GRIT_CYCLES) * GOLDEN_ANGLE;
        const theta = launch + at(swirl, index) * age;
        const tumble = at(turns, index) * age;
        const radial =
          hullRadius(Math.cos(launch), Math.sin(launch)) +
          at(reach, index) * decelerate(age) +
          at(roll, index) * Math.sin(tumble);
        const height =
          at(size, index) +
          at(hop, index) * lift * 4 * age * (1 - age) +
          at(roll, index) * lift * (1 - Math.cos(tumble));

        // Axis-angle rotation written straight into the column-major matrix.
        const angle = at(spin, index) * age;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const k = 1 - c;
        const x = at(axis, index * 3);
        const y = at(axis, index * 3 + 1);
        const z = at(axis, index * 3 + 2);
        const base = index * 16;
        matrices[base] = (k * x * x + c) * scale;
        matrices[base + 1] = (k * x * y + s * z) * scale;
        matrices[base + 2] = (k * x * z - s * y) * scale;
        matrices[base + 4] = (k * x * y - s * z) * scale;
        matrices[base + 5] = (k * y * y + c) * scale;
        matrices[base + 6] = (k * y * z + s * x) * scale;
        matrices[base + 8] = (k * x * z + s * y) * scale;
        matrices[base + 9] = (k * y * z - s * x) * scale;
        matrices[base + 10] = (k * z * z + c) * scale;
        matrices[base + 12] = radial * Math.cos(theta);
        matrices[base + 13] = height;
        matrices[base + 14] = radial * Math.sin(theta);
      }
      matrixAttribute.needsUpdate = true;
    },
  };
}

/* ---------------------------------------------------------------- factory */

/**
 * Builds the complete effect. The same seed always yields the same landing; the seed
 * is reduced to an unsigned 32-bit integer and non-finite seeds behave as 0.
 */
export function apronWash(seed: number): ApronWash {
  const random = createRandom(seed);
  const dustMaterial = createVeilMaterial('apron-wash-dust', 1);
  const vaporMaterial = createVeilMaterial('apron-wash-vapor', 0.85);
  const gritMaterial = createGritMaterial();

  const ringState = createRingState(random);
  const grit = createGrit(gritMaterial, random);
  const rings = createRings(ringState, dustMaterial, random);
  const tendrils = createTendrils(ringState, dustMaterial, random);
  const vapor = createVapor(vaporMaterial, random);

  // Equal-depth transparent objects draw in creation order: grit, dust, then vapor.
  const meshes: readonly Mesh[] = [
    ...grit.meshes,
    ...rings.meshes,
    ...tendrils.meshes,
    ...vapor.meshes,
  ];
  const group = new Group();
  group.name = 'apron-wash';
  group.visible = false;
  for (const mesh of meshes) group.add(mesh);

  let disposed = false;
  let writtenTime = Number.NaN;
  let writtenLift = Number.NaN;

  return {
    group,

    tick(seconds, altitude, power, reduced) {
      if (disposed) return;
      const presence = washPresence(altitude, power);
      group.visible = presence > 0;
      if (presence <= 0) return;

      dustMaterial.opacity = presence;
      vaporMaterial.opacity = presence;
      gritMaterial.opacity = presence;

      const time = reduced ? REDUCED_SECONDS : wrapSeconds(seconds);
      const lift = reduced ? 1 : 0.6 + 0.4 * presence;
      if (time === writtenTime && lift === writtenLift) return;
      writtenTime = time;
      writtenLift = lift;

      updateRingState(ringState, time, lift);
      rings.write(time, lift);
      tendrils.write(time, lift);
      vapor.write(time, lift);
      grit.write(time, lift);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      group.visible = false;
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
      // Releases the per-instance buffers, which the geometry does not own.
      grit.instances.dispose();
      dustMaterial.dispose();
      vaporMaterial.dispose();
      gritMaterial.dispose();
    },
  };
}
