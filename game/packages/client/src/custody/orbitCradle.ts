/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';

/**
 * Orbital custody cradle: three unequal trussed arcs around a sphere, with six
 * meridional jaws that ride the inside of the arcs and meet in the gaps.
 *
 * Every solid is lofted in spherical coordinates and every motion is a rotation
 * about the sphere's centre. A part therefore keeps its radial shell in every
 * pose, which is what guarantees clearance from the sphere and between layers:
 *
 *   1.092 – 1.245  jaws (pads, claws, runners, tongues)
 *   1.262 – 1.505  arcs (trusses, end blocks, radial accents, lens)
 *
 * Lengths are in sphere radii and angles in degrees unless a name says otherwise.
 * Orbital angle θ increases from +X towards -Z, i.e. it is a rotation about +Y.
 */

export type CradleState = 'open' | 'closing' | 'held';

export interface OrbitCradle {
  readonly root: THREE.Group;
  /** `seconds` is an absolute clock, not a delta. */
  readonly tick: (seconds: number, state: CradleState, reduced: boolean) => void;
  /** Idempotent. Leaves the scene graph and any foreign child untouched. */
  readonly dispose: () => void;
}

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const OUTER_LIMIT = 1.52;

/** Arc spans and the gap that follows each one; the six values total 360. */
const LAYOUT = [
  { span: 108, gap: 46 },
  { span: 80, gap: 34 },
  { span: 66, gap: 26 },
] as const;

const END_BLOCK = 2.2;
const CHORD_LATITUDE = 4;
const INNER_CHORD = 1.285;
const OUTER_CHORD = 1.445;
const LENS_ANGLE = LAYOUT[0].span / 2;
const LENS_KEEP_OUT = 3.2;

/** Open jaws park this far under the arc; closed jaws stop this far from mid-gap. */
const JAW_INSET = 4;
const JAW_CLOSED = 5;
const JAW_PATROL = 0.8;
const TONGUE_THROW = 3;
/** Disjoint from its own negation, so a jaw turned over interleaves with its twin. */
const TONGUE_LATITUDES = [-30, -6, 18] as const;

const DAMPING = 6.2;
const SETTLE_SECONDS = 1.8;

interface Aim {
  readonly closure: number;
  readonly glow: number;
  readonly pulse: number;
}

const AIMS: Readonly<Record<CradleState, Aim>> = {
  open: { closure: 0, glow: 0.5, pulse: 0 },
  closing: { closure: 1, glow: 1.4, pulse: 1 },
  held: { closure: 1, glow: 2.4, pulse: 0 },
};

// ---------------------------------------------------------------------------
// Deterministic variation
// ---------------------------------------------------------------------------

/** Mulberry32 over the seed's full bit pattern, so fractional seeds differ too. */
function createRandom(seed: number): () => number {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, seed + 0);
  let state = (bits.getUint32(0) ^ Math.imul(bits.getUint32(4), 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Damped motion
// ---------------------------------------------------------------------------

interface Channel {
  value: () => number;
  /** Heads for a target from the current value and velocity; no-op if unchanged. */
  aim: (target: number, time: number) => void;
  snap: (target: number) => void;
  /** Continues the current motion from a clock that has jumped backwards. */
  rebase: (time: number) => void;
  sample: (time: number) => void;
}

/**
 * Closed-form critically damped motion. Between targets in [0, 1] the value
 * cannot leave [0, 1], even when reversed repeatedly in mid-travel.
 */
function createChannel(initial: number): Channel {
  let target = initial;
  let value = initial;
  let velocity = 0;
  let start = 0;
  let offset = 0;
  let drift = 0;

  const restart = (time: number): void => {
    offset = value - target;
    drift = velocity + DAMPING * offset;
    start = time;
  };
  const snap = (next: number): void => {
    target = next;
    value = next;
    velocity = 0;
    offset = 0;
    drift = 0;
  };

  return {
    value: () => value,
    aim: (next, time) => {
      if (next === target) return;
      target = next;
      restart(time);
    },
    snap,
    rebase: restart,
    sample: (time) => {
      const elapsed = Math.max(0, time - start);
      if (elapsed >= SETTLE_SECONDS) {
        snap(target);
        return;
      }
      const decay = Math.exp(-DAMPING * elapsed);
      const remaining = offset + drift * elapsed;
      value = target + remaining * decay;
      velocity = (drift - DAMPING * remaining) * decay;
    },
  };
}

// ---------------------------------------------------------------------------
// Spherical lofting
// ---------------------------------------------------------------------------

type LoftAxis = 'orbit' | 'meridian';

/** One cross-section: `along` follows the loft axis, `mid`/`half` cross it. */
interface Slice {
  readonly along: number;
  readonly rhoIn: number;
  readonly rhoOut: number;
  readonly mid: number;
  readonly half: number;
}

interface SectionPoint {
  readonly u: number;
  readonly v: number;
}

function sphericalPoint(rho: number, latitude: number, orbit: number): THREE.Vector3 {
  const lat = latitude * DEG;
  const theta = orbit * DEG;
  return new THREE.Vector3(
    rho * Math.cos(lat) * Math.cos(theta),
    rho * Math.sin(lat),
    -rho * Math.cos(lat) * Math.sin(theta),
  );
}

/** Evenly spaced values including both ends, at most `maxStep` apart. */
function subdivide(from: number, to: number, maxStep: number): number[] {
  const steps = Math.max(1, Math.ceil((to - from) / maxStep));
  return Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
}

/** Bevelled rectangle, counter-clockwise in (u, v), with equal physical bevels. */
function bevelledSection(slice: Slice, bevel: number): SectionPoint[] {
  const halfDepth = (slice.rhoOut - slice.rhoIn) / 2;
  const halfWidth = slice.half * DEG * slice.rhoOut;
  const u = 1 - Math.min(0.45, bevel / halfDepth);
  const v = 1 - Math.min(0.45, bevel / halfWidth);
  return [
    { u: 1, v: -v },
    { u: 1, v },
    { u, v: 1 },
    { u: -u, v: 1 },
    { u: -1, v },
    { u: -1, v: -v },
    { u: -u, v: -1 },
    { u, v: -1 },
  ];
}

/**
 * Collects lofted solids into one geometry. Section facets do not share
 * vertices, so bevels stay crisp while shading is smooth along the loft.
 */
class LoftBuilder {
  private readonly positions: number[] = [];
  private readonly indices: number[] = [];

  /** `slices` must be ordered by increasing `along`. */
  add(axis: LoftAxis, slices: readonly Slice[], bevel: number): this {
    const first = slices[0];
    const middle = slices[Math.floor(slices.length / 2)];
    const last = slices[slices.length - 1];
    if (!first || !middle || !last || slices.length < 2) {
      throw new RangeError('A loft needs at least two slices');
    }

    const section = bevelledSection(middle, bevel);
    section.forEach((point, edge) => {
      const next = section[(edge + 1) % section.length] ?? point;
      const base = this.positions.length / 3;
      slices.forEach((slice, ring) => {
        this.vertex(axis, slice, point);
        this.vertex(axis, slice, next);
        if (ring === 0) return;
        const a = base + (ring - 1) * 2;
        this.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      });
    });
    this.cap(axis, first, section, true);
    this.cap(axis, last, section, false);
    return this;
  }

  /** A bar of constant section following the orbit. */
  orbitBar(
    orbit: readonly [number, number],
    rho: readonly [number, number],
    latitude: number,
    halfLatitude: number,
    bevel: number,
    maxStep = 1.5,
  ): this {
    const slices = subdivide(orbit[0], orbit[1], maxStep).map((along) => ({
      along,
      rhoIn: rho[0],
      rhoOut: rho[1],
      mid: latitude,
      half: halfLatitude,
    }));
    return this.add('orbit', slices, bevel);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private vertex(axis: LoftAxis, slice: Slice, point: SectionPoint): void {
    const rho = (slice.rhoIn + slice.rhoOut) / 2 + (point.u * (slice.rhoOut - slice.rhoIn)) / 2;
    const cross = point.v * slice.half;
    // The sign keeps (radial, cross, along) right-handed, hence faces outward.
    const position =
      axis === 'orbit'
        ? sphericalPoint(rho, slice.mid - cross, slice.along)
        : sphericalPoint(rho, slice.along, slice.mid + cross);
    this.positions.push(position.x, position.y, position.z);
  }

  private cap(axis: LoftAxis, slice: Slice, section: readonly SectionPoint[], reversed: boolean): void {
    const base = this.positions.length / 3;
    section.forEach((point) => this.vertex(axis, slice, point));
    for (let i = 1; i < section.length - 1; i += 1) {
      if (reversed) this.indices.push(base, base + i + 1, base + i);
      else this.indices.push(base, base + i, base + i + 1);
    }
  }
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

interface Arc {
  readonly start: number;
  readonly end: number;
}

interface Gap {
  readonly middle: number;
  readonly half: number;
}

function layoutRing(): { arcs: Arc[]; gaps: Gap[] } {
  const arcs: Arc[] = [];
  const gaps: Gap[] = [];
  let cursor = 0;
  for (const { span, gap } of LAYOUT) {
    arcs.push({ start: cursor, end: cursor + span });
    gaps.push({ middle: cursor + span + gap / 2, half: gap / 2 });
    cursor += span + gap;
  }
  return { arcs, gaps };
}

function buildRails(arcs: readonly Arc[]): THREE.BufferGeometry {
  const loft = new LoftBuilder();
  for (const { start, end } of arcs) {
    const orbit = [start + 0.6, end - 0.6] as const;
    for (const latitude of [-CHORD_LATITUDE, CHORD_LATITUDE]) {
      loft.orbitBar(orbit, [1.27, 1.3], latitude, 0.6, 0.004);
      loft.orbitBar(orbit, [1.43, 1.46], latitude, 0.6, 0.004);
    }
  }
  return loft.build();
}

function buildFrames(arcs: readonly Arc[]): THREE.BufferGeometry {
  const loft = new LoftBuilder();
  for (const { start, end } of arcs) {
    loft.orbitBar([start, start + END_BLOCK], [1.262, 1.47], 0, 5.4, 0.009);
    loft.orbitBar([end - END_BLOCK, end], [1.262, 1.47], 0, 5.4, 0.009);
    // Outer index strip carrying the accents, and an inner service conduit.
    loft.orbitBar([start + 1, end - 1], [1.438, 1.458], 0, 1.3, 0.003);
    loft.orbitBar([start + 1, end - 1], [1.28, 1.298], 0, 0.5, 0.004);
  }
  return loft.build();
}

function buildAccent(): THREE.BufferGeometry {
  return new LoftBuilder().orbitBar([-0.24, 0.24], [1.455, 1.502], 0, 4.3, 0.002).build();
}

function clawOuterRadius(latitude: number): number {
  return 1.205 - 0.06 * (latitude / 42) ** 2;
}

function buildClaw(): THREE.BufferGeometry {
  const slices = subdivide(-42, 42, 3).map((along) => ({
    along,
    rhoIn: 1.11,
    rhoOut: clawOuterRadius(along),
    mid: 0,
    half: 2.6 - 0.9 * (along / 42) ** 2,
  }));
  return new LoftBuilder().add('meridian', slices, 0.012).build();
}

function buildJawSilver(): THREE.BufferGeometry {
  const rib = subdivide(-37, 37, 3).map((along) => ({
    along,
    rhoIn: clawOuterRadius(along) - 0.006,
    rhoOut: clawOuterRadius(along) + 0.008,
    mid: 0,
    half: 0.55,
  }));
  return (
    new LoftBuilder()
      .add('meridian', rib, 0.003)
      // The runner trails under the arc and still overlaps it when closed.
      .orbitBar([-26, 1.2], [1.195, 1.245], 0, 2.2, 0.006)
      .build()
  );
}

function buildPads(): THREE.BufferGeometry {
  const loft = new LoftBuilder();
  for (const latitude of [-24, 0, 24]) {
    const slices = subdivide(latitude - 6, latitude + 6, 3).map((along) => ({
      along,
      rhoIn: 1.092,
      rhoOut: 1.114,
      mid: 0,
      half: 1.5,
    }));
    loft.add('meridian', slices, 0.004);
  }
  return loft.build();
}

function buildTongues(): THREE.BufferGeometry {
  const loft = new LoftBuilder();
  for (const mid of TONGUE_LATITUDES) {
    const body = [1.2, 2.6, 4, 5.2].map((along) => ({
      along,
      rhoIn: 1.135,
      rhoOut: 1.165,
      mid,
      half: 2.2,
    }));
    const tip = { along: 6.6, rhoIn: 1.142, rhoOut: 1.158, mid, half: 1.2 };
    loft.add('orbit', [...body, tip], 0.005);
  }
  return loft.build();
}

/** Turns a lathe built along +Y so that it points outward at the lens angle. */
function aimOutward(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.rotateZ(-Math.PI / 2);
  geometry.rotateY(LENS_ANGLE * DEG);
  return geometry;
}

function buildLensHousing(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.052, 1.452),
    new THREE.Vector2(0.056, 1.458),
    new THREE.Vector2(0.056, 1.482),
    new THREE.Vector2(0.051, 1.49),
    new THREE.Vector2(0.042, 1.49),
    new THREE.Vector2(0.04, 1.48),
  ];
  return aimOutward(new THREE.LatheGeometry(profile, 40));
}

function buildLens(): THREE.BufferGeometry {
  const steps = 10;
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (Math.PI / 2) * (i / steps);
    const across = i === steps ? 0 : 0.0405 * Math.cos(angle);
    return new THREE.Vector2(across, 1.482 + 0.023 * Math.sin(angle));
  });
  return aimOutward(new THREE.LatheGeometry(profile, 40));
}

/** A strut is a unit cylinder stretched between two chord nodes. */
function strutMatrix(from: THREE.Vector3, to: THREE.Vector3, thickness: number): THREE.Matrix4 {
  const axis = to.clone().sub(from);
  const length = axis.length();
  return new THREE.Matrix4().compose(
    from.clone().add(to).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.divideScalar(length)),
    new THREE.Vector3(thickness, length, thickness),
  );
}

function trussMatrices(arcs: readonly Arc[]): THREE.Matrix4[] {
  const struts: THREE.Matrix4[] = [];
  for (const { start, end } of arcs) {
    const from = start + END_BLOCK;
    const usable = end - start - END_BLOCK * 2;
    const bays = Math.round(usable / 4.2);
    for (let bay = 0; bay < bays; bay += 1) {
      const a = from + (usable * bay) / bays;
      const b = from + (usable * (bay + 1)) / bays;
      const even = bay % 2 === 0;
      const flip = even ? 1 : -1;
      const nearChord = even ? INNER_CHORD : OUTER_CHORD;
      const farChord = even ? OUTER_CHORD : INNER_CHORD;
      for (const latitude of [-CHORD_LATITUDE, CHORD_LATITUDE]) {
        struts.push(
          strutMatrix(
            sphericalPoint(nearChord, latitude, a),
            sphericalPoint(farChord, latitude, b),
            0.0075,
          ),
          strutMatrix(
            sphericalPoint(INNER_CHORD, latitude, b),
            sphericalPoint(OUTER_CHORD, latitude, b),
            0.006,
          ),
        );
      }
      for (const [rho, side] of [
        [OUTER_CHORD, flip],
        [INNER_CHORD, -flip],
      ] as const) {
        struts.push(
          strutMatrix(
            sphericalPoint(rho, CHORD_LATITUDE * side, a),
            sphericalPoint(rho, -CHORD_LATITUDE * side, b),
            0.006,
          ),
        );
      }
    }
  }
  return struts;
}

function accentMatrices(arcs: readonly Arc[], majorOffset: number): THREE.Matrix4[] {
  const accents: THREE.Matrix4[] = [];
  const margin = 5;
  for (const { start, end } of arcs) {
    const usable = end - start - margin * 2;
    const count = Math.round(usable / 4);
    for (let i = 0; i <= count; i += 1) {
      const angle = start + margin + (usable * i) / count;
      if (Math.abs(angle - LENS_ANGLE) < LENS_KEEP_OUT) continue;
      const height = (i + majorOffset) % 3 === 0 ? 1 : 0.4;
      accents.push(
        new THREE.Matrix4()
          .makeRotationY(angle * DEG)
          .multiply(new THREE.Matrix4().makeScale(1, height, 1)),
      );
    }
  }
  return accents;
}

interface Glint {
  readonly position: THREE.Vector3;
  readonly rate: number;
  readonly phase: number;
}

function placeGlints(arcs: readonly Arc[], random: () => number): Glint[] {
  return arcs.flatMap(({ start, end }) =>
    Array.from({ length: 6 }, (_, i) => {
      const slot = (end - start - 8) / 6;
      const angle = start + 4 + slot * (i + 0.15 + random() * 0.7);
      const latitude = random() < 0.5 ? -CHORD_LATITUDE : CHORD_LATITUDE;
      return {
        position: sphericalPoint(1.461, latitude, angle),
        rate: TAU / (5 + random() * 4),
        phase: random() * TAU,
      };
    }),
  );
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export function orbitCradle(radius: number, seed: number): OrbitCradle {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('orbitCradle: radius must be a positive finite number');
  }
  if (!Number.isFinite(seed)) {
    throw new RangeError('orbitCradle: seed must be a finite number');
  }

  const random = createRandom(seed);
  const { arcs, gaps } = layoutRing();
  const basePhase = random() * TAU;
  const spinRate = 0.045 * (0.85 + random() * 0.3);
  const patrolPhase = random() * TAU;

  const root = new THREE.Group();
  root.name = 'orbit-cradle';
  const rig = new THREE.Group();
  rig.name = 'cradle-rig';
  rig.scale.setScalar(radius);
  rig.rotation.set((random() - 0.5) * 0.36, 0, (random() - 0.5) * 0.36);
  const carriage = new THREE.Group();
  carriage.name = 'cradle-carriage';
  rig.add(carriage);
  root.add(rig);

  const silver = new THREE.MeshStandardMaterial({
    color: 0xc4cad0,
    metalness: 1,
    roughness: 0.28,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x23272c,
    metalness: 0.75,
    roughness: 0.52,
  });
  // White base: the graphite tone comes from each strut's instance colour.
  const strut = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.75,
    roughness: 0.46,
  });
  const ceramic = new THREE.MeshStandardMaterial({
    color: 0xe9e6dc,
    metalness: 0.05,
    roughness: 0.38,
  });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xc07045,
    metalness: 1,
    roughness: 0.3,
  });
  const lensGlass = new THREE.MeshStandardMaterial({
    color: 0x3a1d0c,
    metalness: 0,
    roughness: 0.12,
  });
  const glintLight = new THREE.MeshBasicMaterial({ color: 0xf4f1e6 });

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>([
    silver,
    graphite,
    strut,
    ceramic,
    copper,
    lensGlass,
    glintLight,
  ]);
  const instancedMeshes: THREE.InstancedMesh[] = [];

  const adopt = (mesh: THREE.Mesh, name: string, shadows: boolean): void => {
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    geometries.add(mesh.geometry);
    carriage.add(mesh);
  };
  const addSolid = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material): void => {
    adopt(new THREE.Mesh(geometry, material), name, true);
  };
  const addInstances = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
    shadows = true,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    // Motion only rotates about the centre, so this bound never goes stale.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), OUTER_LIMIT);
    adopt(mesh, name, shadows);
    instancedMeshes.push(mesh);
    return mesh;
  };

  addSolid('silver-rails', buildRails(arcs), silver);
  addSolid('graphite-frames', buildFrames(arcs), graphite);
  addSolid('lens-housing', buildLensHousing(), graphite);
  addSolid('warm-lens', buildLens(), lensGlass);

  const struts = trussMatrices(arcs);
  const strutMesh = addInstances(
    'truss-spokes',
    new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
    strut,
    struts.length,
  );
  const tint = new THREE.Color();
  struts.forEach((matrix, i) => {
    strutMesh.setMatrixAt(i, matrix);
    strutMesh.setColorAt(i, tint.setHex(0x2b3036).multiplyScalar(0.8 + random() * 0.45));
  });

  const accents = accentMatrices(arcs, Math.floor(random() * 3));
  const accentMesh = addInstances('radial-accents', buildAccent(), ceramic, accents.length);
  accents.forEach((matrix, i) => accentMesh.setMatrixAt(i, matrix));

  const jawCount = gaps.length * 2;
  const jawMeshes = [
    addInstances('jaw-claws', buildClaw(), graphite, jawCount),
    addInstances('jaw-runners', buildJawSilver(), silver, jawCount),
    addInstances('jaw-pads', buildPads(), ceramic, jawCount),
  ];
  const tongueMesh = addInstances('locking-tongues', buildTongues(), copper, jawCount);

  const glints = placeGlints(arcs, random);
  const glintMesh = addInstances(
    'glints',
    new THREE.OctahedronGeometry(0.0065, 0),
    glintLight,
    glints.length,
    false,
  );
  for (const mesh of [...jawMeshes, tongueMesh, glintMesh]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  const closure = createChannel(AIMS.open.closure);
  const glow = createChannel(AIMS.open.glow);
  const pulse = createChannel(AIMS.open.pulse);
  const channels = [closure, glow, pulse];

  const restAmber = new THREE.Color(0xffb566);
  const heldEmber = new THREE.Color(0xff7a2a);
  const halfTurn = new THREE.Matrix4().makeRotationX(Math.PI);
  const jawMatrix = new THREE.Matrix4();
  const tongueMatrix = new THREE.Matrix4();
  const throwMatrix = new THREE.Matrix4();
  const glintMatrix = new THREE.Matrix4();

  const placeJaw = (index: number, angle: number, turned: boolean): void => {
    jawMatrix.makeRotationY(angle * DEG);
    // A half turn about the radial axis faces the twin without a mirror, which
    // would invert the winding of that instance.
    if (turned) jawMatrix.multiply(halfTurn);
    for (const mesh of jawMeshes) mesh.setMatrixAt(index, jawMatrix);
    tongueMesh.setMatrixAt(index, tongueMatrix.multiplyMatrices(jawMatrix, throwMatrix));
  };

  const pose = (time: number, still: boolean): void => {
    const closed = closure.value();
    carriage.rotation.y = still ? basePhase : (basePhase + time * spinRate) % TAU;

    const patrol = still ? 0 : JAW_PATROL * Math.sin(time * 0.21 + patrolPhase) * (1 - closed);
    const thrown = THREE.MathUtils.smoothstep(closed, 0.7, 0.985);
    throwMatrix.makeRotationY(-(1 - thrown) * TONGUE_THROW * DEG);
    gaps.forEach(({ middle, half }, i) => {
      const reach = THREE.MathUtils.lerp(half + JAW_INSET, JAW_CLOSED, closed) + patrol;
      placeJaw(i * 2, middle - reach, false);
      placeJaw(i * 2 + 1, middle + reach, true);
    });

    glints.forEach(({ position, rate, phase }, i) => {
      const flare = still ? 0.5 : Math.max(0, Math.sin(time * rate + phase)) ** 6;
      const scale = 0.4 + 0.6 * flare;
      glintMatrix.makeScale(scale, scale, scale).setPosition(position);
      glintMesh.setMatrixAt(i, glintMatrix);
    });
    for (const mesh of jawMeshes) mesh.instanceMatrix.needsUpdate = true;
    tongueMesh.instanceMatrix.needsUpdate = true;
    glintMesh.instanceMatrix.needsUpdate = true;

    // 0.9 Hz, well below the three-flashes-per-second safety threshold.
    const beat = still ? 0 : 0.22 * pulse.value() * Math.sin(time * TAU * 0.9);
    lensGlass.emissive.lerpColors(restAmber, heldEmber, closed);
    lensGlass.emissiveIntensity = glow.value() * (1 + beat);
  };

  let clock: number | null = null;
  let disposed = false;

  const tick: OrbitCradle['tick'] = (seconds, state, reduced) => {
    if (disposed) return;
    const time = Number.isFinite(seconds) ? seconds : (clock ?? 0);
    const aim = AIMS[state];
    // A cradle first seen open or held is already there; only closing is a move.
    const immediate = reduced || (clock === null && state !== 'closing');

    if (clock !== null && time < clock) {
      for (const channel of channels) channel.rebase(time);
    }
    clock = time;

    if (immediate) {
      closure.snap(aim.closure);
      glow.snap(aim.glow);
      pulse.snap(aim.pulse);
    } else {
      closure.aim(aim.closure, time);
      glow.aim(aim.glow, time);
      pulse.aim(aim.pulse, time);
      for (const channel of channels) channel.sample(time);
    }
    pose(time, reduced);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const mesh of instancedMeshes) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  pose(0, true);
  return { root, tick, dispose };
}
