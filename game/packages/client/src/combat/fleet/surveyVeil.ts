/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Survey veil: instrument interference over a ground sector nobody has identified yet.
 *
 * The picture is that of a ground-scanning interferometer that cannot hold its lock. Two unequal
 * amber sectors slide against each other, diffraction fringes rise from the two splits between
 * them, three contour traces glow faintly on the ground and patches of raster noise come and go.
 * It says "the instrument is struggling here" and nothing about what may be standing there.
 *
 * AXES AND SCALE (units are local to the parent group)
 *   Y up, XZ horizontal, origin on the land. Everything stays inside a cylinder of radius 1.15
 *   and height 0.98, at every time and for every seed. Azimuth t maps to (cos t, y, sin t).
 *   The design size is 65 px across, so 1 px is about 0.035 unit seen from an oblique camera.
 *
 * PHYSICAL PARAMETERS
 *   Phosphor        amber, in the spirit of a P3 tube (dominant wavelength near 602 nm).
 *   Sector rim      0.064 wide, 0.048 tall (1.8 px); each sector climbs from 0.085 to 0.31, so a
 *                   high end always faces a low end across a split: the optical path difference.
 *   Fringes         bright orders of a straight-edge (Fresnel) diffraction pattern. Order n sits
 *                   at v = sqrt(4n + 3/2) and h = v * sqrt(L / 2), with L (wavelength times
 *                   distance) = 0.064 unit². Contrast falls as 1 / v.
 *   Contours        three traces, each at one constant elevation: 0.055, 0.10 and 0.145.
 *   Raster noise    132 slabs, 0.07 to 0.19 long, on scan rows 0.065 apart, in three patches.
 *   Loss of lock    one episode every 8 s lasting 1.5 to 2.3 s: noise rises, fringe visibility
 *                   drops by half, then the sectors relock with a damped 0.9 Hz oscillation.
 *   Repeat          120 s. Every oscillation completes whole cycles, so the wrap has no seam.
 *
 * STATUS INPUTS of tick(seconds, intensity, reduced)
 *   seconds    ABSOLUTE scene time, not a frame delta. The picture is a pure function of it, so
 *              slow, skipped or high-refresh frames all agree. A non-finite value holds the last
 *              valid time.
 *   intensity  0 is fully off (nothing is drawn), 1 is full strength. Clamped to 0..1; a
 *              non-finite value counts as 0. The caller owns any fade.
 *   reduced    true shows one fixed picture that ignores time: no drift, no episodes.
 *
 * INTEGRATION
 *   Add `group` to the sector's parent, call `tick` once per frame, call `dispose` on teardown.
 *   The veil starts hidden until the first tick. It costs five draw calls, writes no depth, casts
 *   no shadow and never answers raycasts, so the ground below stays clickable. It adds no light:
 *   emission carries most of the look and scene lights shade the slabs.
 *   It is a visual cue, not a confidentiality barrier: do not send the client hidden facts.
 *
 * OWNERSHIP
 *   The caller owns the group's transform and its place in the scene. The veil owns
 *   `group.visible` and the children it adds. `dispose` frees only those children's resources and
 *   leaves anything else found in the group alone.
 */
import * as THREE from 'three';

export interface SurveyVeil {
  readonly group: THREE.Group;
  readonly tick: (seconds: number, intensity: number, reduced: boolean) => void;
  readonly dispose: () => void;
}

const TAU = Math.PI * 2;
const DEGREE = Math.PI / 180;
const UINT32 = 0x1_0000_0000;

const VEIL_RADIUS = 1.15;
const VEIL_HEIGHT = 0.98;

/** Time after which the whole picture repeats. Oscillation rates are whole cycles per loop. */
const LOOP_SECONDS = 120;
const EPISODE_SECONDS = 8;
const EPISODE_COUNT = LOOP_SECONDS / EPISODE_SECONDS;
const ATTACK_END = 0.22;
const RELEASE_START = 0.4;
const RELOCK_HZ = 0.9;
const RELOCK_DAMPING = 2.6;
/** Interference level frozen into the reduced-motion picture. */
const STILL_BURST = 0.3;

const RIM_LOW = 0.085;
const RIM_HIGH = 0.31;
const RIM_HALF_WIDTH = 0.032;
const RIM_HALF_HEIGHT = 0.024;
const MAJOR_RADIUS = 1.1;
const MINOR_RADIUS = 1.045;
const ECHO_INSET = 0.085;

const FRINGE_ORDERS = 6;
const FRINGE_EDGE_Y = 0.12;
const FRESNEL_AREA = 0.064;
const FRINGE_HALF_SIZE = 0.012;

const CONTOUR_LEVELS = [0.055, 0.1, 0.145] as const;
const CONTOUR_SPACING = 0.38;

const PATCH_COUNT = 3;
const DASHES_PER_PATCH = 44;
const DASH_COUNT = PATCH_COUNT * DASHES_PER_PATCH;
const SCAN_ROWS = 8;
const SCAN_ROW_PITCH = 0.065;
const SCAN_ROW_BASE = 0.1;
const SCAN_DEPTH_PITCH = 0.07;
const RASTER_TEAR = 0.045;
const TEAR_CYCLES = 84;
const NOISE_REACH = 0.98;
const QUIET_NOISE = 0.22;
/** Keeps instance matrices invertible while a slab is, for all purposes, absent. */
const HIDDEN_SCALE = 1e-3;

/** Opacity ceilings at intensity 1, low enough for the terrain to read through. */
const RIM_OPACITY = 0.82;
const FRINGE_OPACITY = 0.5;
const CONTOUR_OPACITY = 0.46;
const NOISE_OPACITY = 0.4;

type Random = () => number;

/** One swept thread. `u` runs from 0 to 1 along it, and it must never point straight up. */
interface Strand {
  readonly rings: number;
  readonly point: (u: number, out: THREE.Vector3) => void;
  readonly halfWidth: (u: number) => number;
  readonly halfHeight: (u: number) => number;
  readonly alpha: (u: number) => number;
  readonly phase: (u: number) => number;
  /** Whole light cycles travelling along the strand per loop. */
  readonly cycles: number;
}

interface Filament {
  readonly geometry: THREE.BufferGeometry;
  readonly color: THREE.BufferAttribute;
  readonly colors: Float32Array;
  readonly ringOfVertex: Uint16Array;
  readonly ringAlpha: Float32Array;
  readonly ringPhase: Float32Array;
  readonly ringCycles: Float32Array;
  /** Scratch buffer for the current light level of each ring. */
  readonly ringLevel: Float32Array;
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function smoothstep(from: number, to: number, value: number): number {
  const x = clamp01((value - from) / (to - from));
  return x * x * (3 - 2 * x);
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** 1 in the body of a strand, narrowing to a small non-zero tip at both ends. */
function taper(u: number, run: number): number {
  return lerp(0.15, 1, smoothstep(0, run, Math.min(u, 1 - u)));
}

function mixBits(hash: number, value: number): number {
  let mixed = Math.imul(hash ^ value, 0x85ebca6b);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

/** Mulberry32 over a hash of the whole number, so large and fractional seeds stay distinct. */
function createRandom(seed: number): Random {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = mixBits(0x9e3779b9, whole >>> 0);
  state = mixBits(state, Math.floor(whole / UINT32) >>> 0);
  state = mixBits(state, Math.floor((safe - whole) * UINT32) >>> 0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  };
}

function between(random: Random, low: number, high: number): number {
  return low + (high - low) * random();
}

function wholeBetween(random: Random, low: number, high: number): number {
  return low + Math.floor(random() * (high - low + 1));
}

/**
 * Sweeps an elliptical section along each strand and closes both ends, in a single geometry.
 * Vertex alpha carries the light pattern: it scales emission, which vertex RGB would not.
 */
function buildFilament(strands: readonly Strand[], sides: number): Filament {
  let ringCount = 0;
  for (const strand of strands) ringCount += strand.rings;
  const vertexCount = ringCount * sides + strands.length * 2 * (sides + 1);

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 4).fill(1);
  const ringOfVertex = new Uint16Array(vertexCount);
  const ringAlpha = new Float32Array(ringCount);
  const ringPhase = new Float32Array(ringCount);
  const ringCycles = new Float32Array(ringCount);
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const centre = new THREE.Vector3();
  const behind = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const lift = new THREE.Vector3();
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let vertex = 0;
  let ring = 0;

  const orient = (strand: Strand, u: number): void => {
    strand.point(Math.max(0, u - 1e-3), behind);
    strand.point(Math.min(1, u + 1e-3), tangent);
    tangent.sub(behind).normalize();
    side.crossVectors(tangent, up).normalize();
    lift.crossVectors(side, tangent);
    strand.point(u, centre);
  };

  const emit = (ringIndex: number): void => {
    point.toArray(positions, vertex * 3);
    normal.toArray(normals, vertex * 3);
    colors[vertex * 4 + 3] = ringAlpha[ringIndex] ?? 0;
    ringOfVertex[vertex] = ringIndex;
    vertex += 1;
  };

  const placeOnSection = (strand: Strand, u: number, corner: number): void => {
    const angle = (TAU * corner) / sides;
    const across = Math.cos(angle);
    const above = Math.sin(angle);
    const halfWidth = strand.halfWidth(u);
    const halfHeight = strand.halfHeight(u);
    point
      .copy(centre)
      .addScaledVector(side, across * halfWidth)
      .addScaledVector(lift, above * halfHeight);
    normal
      .set(0, 0, 0)
      .addScaledVector(side, across * halfHeight)
      .addScaledVector(lift, above * halfWidth)
      .normalize();
  };

  for (const strand of strands) {
    const last = strand.rings - 1;
    const firstRing = ring;
    const firstVertex = vertex;

    for (let i = 0; i <= last; i += 1) {
      const u = i / last;
      ringAlpha[ring] = strand.alpha(u);
      ringPhase[ring] = strand.phase(u);
      ringCycles[ring] = strand.cycles;
      orient(strand, u);
      for (let j = 0; j < sides; j += 1) {
        placeOnSection(strand, u, j);
        emit(ring);
      }
      ring += 1;
    }

    for (let i = 0; i < last; i += 1) {
      const near = firstVertex + i * sides;
      const far = near + sides;
      for (let j = 0; j < sides; j += 1) {
        const next = (j + 1) % sides;
        indices.push(near + j, far + j, near + next, far + j, far + next, near + next);
      }
    }

    for (const atEnd of [false, true]) {
      const u = atEnd ? 1 : 0;
      const capRing = atEnd ? firstRing + last : firstRing;
      const hub = vertex;
      orient(strand, u);
      point.copy(centre);
      normal.copy(tangent).multiplyScalar(atEnd ? 1 : -1);
      emit(capRing);
      for (let j = 0; j < sides; j += 1) {
        placeOnSection(strand, u, j);
        normal.copy(tangent).multiplyScalar(atEnd ? 1 : -1);
        emit(capRing);
      }
      for (let j = 0; j < sides; j += 1) {
        const here = hub + 1 + j;
        const next = hub + 1 + ((j + 1) % sides);
        if (atEnd) indices.push(hub, next, here);
        else indices.push(hub, here, next);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  const color = new THREE.BufferAttribute(colors, 4);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', color);
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return {
    geometry,
    color,
    colors,
    ringOfVertex,
    ringAlpha,
    ringPhase,
    ringCycles,
    ringLevel: new Float32Array(ringCount),
  };
}

/** Moves the light pattern along the strands. `depth` is how dark the troughs get, 0 to 1. */
function illuminate(filament: Filament, turn: number, depth: number): void {
  const { colors, ringOfVertex, ringAlpha, ringPhase, ringCycles, ringLevel } = filament;
  for (let i = 0; i < ringLevel.length; i += 1) {
    const wave = 0.5 + 0.5 * Math.cos((ringPhase[i] ?? 0) - TAU * (ringCycles[i] ?? 0) * turn);
    ringLevel[i] = (ringAlpha[i] ?? 0) * (1 - depth + depth * wave);
  }
  for (let v = 0; v < ringOfVertex.length; v += 1) {
    colors[v * 4 + 3] = ringLevel[ringOfVertex[v] ?? 0] ?? 0;
  }
  filament.color.needsUpdate = true;
}

/** A sector rim and the fainter, shorter echo that a split-image instrument shows beside it. */
function sectorStrands(
  from: number,
  span: number,
  radius: number,
  rings: number,
  phase: number,
): Strand[] {
  const rimPoint = (along: number, distance: number, out: THREE.Vector3): void => {
    const azimuth = from + span * along;
    out.set(
      Math.cos(azimuth) * distance,
      lerp(RIM_LOW, RIM_HIGH, smoothstep(0, 1, along)),
      Math.sin(azimuth) * distance,
    );
  };
  const echoAlong = (u: number): number => 0.06 + 0.88 * u;
  return [
    {
      rings,
      point: (u, out) => rimPoint(u, radius, out),
      // The ends flare slightly so that the split stays legible at small sizes.
      halfWidth: (u) => RIM_HALF_WIDTH * (1.25 - 0.25 * smoothstep(0, 0.08, Math.min(u, 1 - u))),
      halfHeight: () => RIM_HALF_HEIGHT,
      alpha: () => 1,
      phase: (u) => phase + 5 * span * u,
      cycles: 5,
    },
    {
      rings: Math.ceil(rings * 0.7),
      point: (u, out) => rimPoint(echoAlong(u), radius - ECHO_INSET, out),
      halfWidth: (u) => 0.013 * taper(u, 0.12),
      halfHeight: (u) => 0.011 * taper(u, 0.12),
      alpha: (u) => 0.4 * smoothstep(0, 0.2, Math.min(u, 1 - u)),
      phase: (u) => phase + Math.PI + 5 * span * echoAlong(u),
      cycles: 5,
    },
  ];
}

/** Straight-edge diffraction orders, rising from each split and leaning inwards. */
function fringeStrands(random: Random, splits: readonly number[]): Strand[] {
  const strands: Strand[] = [];
  const firstOrder = Math.sqrt(1.5);
  for (const split of splits) {
    for (let order = 0; order < FRINGE_ORDERS; order += 1) {
      const v = Math.sqrt(4 * order + 1.5);
      const height = v * Math.sqrt(FRESNEL_AREA / 2);
      const rise = height / (VEIL_HEIGHT - FRINGE_EDGE_Y);
      const radius = 1.06 - 0.34 * rise * rise;
      const span = lerp(1.5, 0.7, rise) * between(random, 0.85, 1.1);
      const middle = split + between(random, -0.16, 0.16);
      const ripple = between(random, 0, TAU);
      const phase = between(random, 0, TAU);
      const contrast = firstOrder / v;
      strands.push({
        rings: 25,
        point: (u, out) => {
          const azimuth = middle + (u - 0.5) * span;
          out.set(
            Math.cos(azimuth) * radius,
            FRINGE_EDGE_Y + height + 0.008 * Math.sin(ripple + u * 7),
            Math.sin(azimuth) * radius,
          );
        },
        halfWidth: (u) => FRINGE_HALF_SIZE * taper(u, 0.35),
        halfHeight: (u) => FRINGE_HALF_SIZE * taper(u, 0.35),
        // The square root keeps the high orders visible on a display, in the right ranking.
        alpha: (u) => Math.sqrt(contrast) * smoothstep(0, 0.45, Math.min(u, 1 - u)),
        phase: (u) => phase + u * TAU * 1.5,
        cycles: wholeBetween(random, 10, 22),
      });
    }
  }
  return strands;
}

/** Open iso-elevation lines that share one meander, so that they never cross. */
function contourStrands(random: Random): Strand[] {
  const heading = between(random, 0, TAU);
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const slow = between(random, 0, TAU);
  const quick = between(random, 0, TAU);
  return CONTOUR_LEVELS.map((level, line) => {
    const offset = (line - 1) * CONTOUR_SPACING;
    const reach = (line === 1 ? 0.8 : 0.72) * between(random, 0.9, 1);
    const swing = between(random, 0.87, 1.13);
    const phase = between(random, 0, TAU);
    return {
      rings: 41,
      point: (u: number, out: THREE.Vector3): void => {
        const x = (u * 2 - 1) * reach;
        const z =
          offset + swing * (0.13 * Math.sin(2.3 * x + slow) + 0.06 * Math.sin(5.1 * x + quick));
        out.set(x * cos - z * sin, level, x * sin + z * cos);
      },
      halfWidth: (u: number) => 0.014 * taper(u, 0.2),
      halfHeight: (u: number) => 0.009 * taper(u, 0.2),
      alpha: (u: number) => smoothstep(0, 0.3, Math.min(u, 1 - u)),
      phase: (u: number) => phase + u * 4.2,
      cycles: wholeBetween(random, 9, 14),
    };
  });
}

/** A soft-ended slab, one unit long on X and one unit thick, scaled by each instance. */
function slabStrand(): Strand {
  return {
    rings: 4,
    point: (u, out) => {
      out.set(u - 0.5, 0, 0);
    },
    halfWidth: (u) => 0.5 * taper(u, 0.3),
    halfHeight: (u) => 0.5 * taper(u, 0.3),
    alpha: (u) => lerp(0.25, 1, smoothstep(0, 0.3, Math.min(u, 1 - u))),
    phase: () => 0,
    cycles: 0,
  };
}

function phosphor(
  name: string,
  color: number,
  emissive: number,
  emissiveIntensity: number,
  roughness: number,
  metalness: number,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness,
    metalness,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    vertexColors: true,
  });
  material.name = name;
  return material;
}

const ignorePicking = (): void => {};

export function surveyVeil(seed: number): SurveyVeil {
  const random = createRandom(seed);

  // Two unequal sectors and two unequal splits always add up to a full turn.
  const majorFrom = between(random, 0, TAU);
  const majorSpan = between(random, 178, 194) * DEGREE;
  const firstSplit = between(random, 22, 28) * DEGREE;
  const secondSplit = between(random, 30, 38) * DEGREE;
  const minorFrom = majorFrom + majorSpan + firstSplit;
  const minorSpan = TAU - majorSpan - firstSplit - secondSplit;
  const beat = between(random, 0, TAU);
  const splits = [majorFrom + majorSpan + firstSplit / 2, majorFrom - secondSplit / 2];

  const major = buildFilament(sectorStrands(majorFrom, majorSpan, MAJOR_RADIUS, 61, beat), 6);
  const minor = buildFilament(sectorStrands(minorFrom, minorSpan, MINOR_RADIUS, 41, beat + 2), 6);
  const fringes = buildFilament(fringeStrands(random, splits), 4);
  const contours = buildFilament(contourStrands(random), 4);
  const slab = buildFilament([slabStrand()], 4);

  const rimMaterial = phosphor('survey-veil:rim', 0x8a5316, 0xffa630, 0.85, 0.42, 0.35);
  const fringeMaterial = phosphor('survey-veil:fringes', 0x9a6424, 0xffb552, 0.7, 0.6, 0.05);
  const contourMaterial = phosphor('survey-veil:contours', 0x7a4a18, 0xe88a24, 0.5, 0.7, 0.05);
  const noiseMaterial = phosphor('survey-veil:noise', 0x6b3f12, 0xff9a2e, 0.3, 0.8, 0.1);

  const majorMesh = new THREE.Mesh(major.geometry, rimMaterial);
  const minorMesh = new THREE.Mesh(minor.geometry, rimMaterial);
  const fringeMesh = new THREE.Mesh(fringes.geometry, fringeMaterial);
  const contourMesh = new THREE.Mesh(contours.geometry, contourMaterial);
  const noiseMesh = new THREE.InstancedMesh(slab.geometry, noiseMaterial, DASH_COUNT);
  majorMesh.name = 'survey-veil:sector-major';
  minorMesh.name = 'survey-veil:sector-minor';
  fringeMesh.name = 'survey-veil:fringes';
  contourMesh.name = 'survey-veil:contours';
  noiseMesh.name = 'survey-veil:noise';
  noiseMesh.rotation.y = between(random, -0.2, 0.2);
  noiseMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Fixed bounds: three would otherwise keep those of whichever frame it first measured.
  noiseMesh.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, VEIL_HEIGHT / 2, 0),
    Math.hypot(VEIL_RADIUS, VEIL_HEIGHT / 2),
  );
  for (const filament of [major, minor, fringes, contours]) {
    filament.color.setUsage(THREE.DynamicDrawUsage);
  }

  const group = new THREE.Group();
  group.name = 'survey-veil';
  group.visible = false;
  const meshes: readonly THREE.Mesh[] = [
    contourMesh,
    majorMesh,
    minorMesh,
    noiseMesh,
    fringeMesh,
  ];
  for (const mesh of meshes) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.raycast = ignorePicking;
    group.add(mesh);
  }

  // Raster noise: fixed places on scan rows, with a length that follows the interference.
  const matrices = noiseMesh.instanceMatrix.array as Float32Array;
  const dashPatch = new Uint8Array(DASH_COUNT);
  const dashRow = new Uint8Array(DASH_COUNT);
  const dashX = new Float32Array(DASH_COUNT);
  const dashLength = new Float32Array(DASH_COUNT);
  const dashThickness = new Float32Array(DASH_COUNT);
  const dashThreshold = new Float32Array(DASH_COUNT);
  const dashPhase = new Float32Array(DASH_COUNT);
  const dashCycles = new Float32Array(DASH_COUNT);
  const rowPhase = new Float32Array(SCAN_ROWS);
  for (let row = 0; row < SCAN_ROWS; row += 1) rowPhase[row] = between(random, 0, TAU);

  const patchHeading = between(random, 0, TAU);
  for (let patch = 0; patch < PATCH_COUNT; patch += 1) {
    const azimuth = patchHeading + (patch * TAU) / PATCH_COUNT + between(random, -0.35, 0.35);
    const distance = between(random, 0.3, 0.52);
    for (let i = 0; i < DASHES_PER_PATCH; i += 1) {
      const dash = patch * DASHES_PER_PATCH + i;
      const row = Math.min(SCAN_ROWS - 1, Math.floor(Math.pow(random(), 1.4) * SCAN_ROWS));
      const length = between(random, 0.07, 0.19);
      let x = Math.cos(azimuth) * distance + (random() + random() - 1) * 0.34;
      let z = Math.sin(azimuth) * distance + (random() + random() - 1) * 0.34;
      z = Math.round(z / SCAN_DEPTH_PITCH) * SCAN_DEPTH_PITCH;
      const reach = Math.hypot(Math.abs(x) + length / 2 + RASTER_TEAR, Math.abs(z) + 0.02);
      if (reach > NOISE_REACH) {
        x *= NOISE_REACH / reach;
        z *= NOISE_REACH / reach;
      }
      dashPatch[dash] = patch;
      dashRow[dash] = row;
      dashX[dash] = x;
      dashLength[dash] = length;
      dashThickness[dash] = between(random, 0.02, 0.03);
      dashThreshold[dash] = between(random, 0.05, 0.8);
      dashPhase[dash] = between(random, 0, TAU);
      dashCycles[dash] = wholeBetween(random, 48, 168);

      const at = dash * 16;
      matrices[at] = HIDDEN_SCALE;
      matrices[at + 5] = HIDDEN_SCALE;
      matrices[at + 10] = HIDDEN_SCALE;
      matrices[at + 12] = x;
      matrices[at + 13] = SCAN_ROW_BASE + row * SCAN_ROW_PITCH;
      matrices[at + 14] = z;
      matrices[at + 15] = 1;
    }
  }

  // Loss-of-lock episodes: each one has its own onset, length and dominant patch.
  const episodeOnset = new Float32Array(EPISODE_COUNT);
  const episodeLength = new Float32Array(EPISODE_COUNT);
  const episodeWeight = new Float32Array(EPISODE_COUNT * PATCH_COUNT);
  for (let episode = 0; episode < EPISODE_COUNT; episode += 1) {
    episodeOnset[episode] = between(random, 1.2, 3);
    episodeLength[episode] = between(random, 1.5, 2.3);
    const dominant = wholeBetween(random, 0, PATCH_COUNT - 1);
    for (let patch = 0; patch < PATCH_COUNT; patch += 1) {
      const minorWeight = between(random, 0.2, 0.45);
      episodeWeight[episode * PATCH_COUNT + patch] = patch === dominant ? 1 : minorWeight;
    }
  }
  const slowPhase = between(random, 0, TAU);
  const quickPhase = between(random, 0, TAU);
  const patchLevel = new Float32Array(PATCH_COUNT);

  const updateNoise = (turn: number, burst: number, still: boolean): void => {
    for (let dash = 0; dash < DASH_COUNT; dash += 1) {
      const wobble = Math.sin((dashPhase[dash] ?? 0) + TAU * (dashCycles[dash] ?? 0) * turn);
      const drive = (patchLevel[dashPatch[dash] ?? 0] ?? 0) * (0.7 + 0.3 * wobble);
      const threshold = dashThreshold[dash] ?? 1;
      const presence = smoothstep(threshold, threshold + 0.2, drive);
      const thickness = (dashThickness[dash] ?? 0) * (0.35 + 0.65 * presence);
      const tear = still
        ? 0
        : RASTER_TEAR *
          burst *
          Math.sin((rowPhase[dashRow[dash] ?? 0] ?? 0) + TAU * TEAR_CYCLES * turn);
      const at = dash * 16;
      matrices[at] = (dashLength[dash] ?? 0) * Math.max(HIDDEN_SCALE, presence);
      matrices[at + 5] = thickness;
      matrices[at + 10] = thickness;
      matrices[at + 12] = (dashX[dash] ?? 0) + tear;
    }
    noiseMesh.instanceMatrix.needsUpdate = true;
  };

  /** Writes the whole picture for one wrapped time. Allocates nothing. */
  const render = (time: number, gain: number, still: boolean): void => {
    const turn = still ? 0 : time / LOOP_SECONDS;
    let burst = STILL_BURST;
    let relock = 0;
    let drift = 0;
    let episode = -1;

    if (!still) {
      episode = Math.min(EPISODE_COUNT - 1, Math.floor(time / EPISODE_SECONDS));
      const length = episodeLength[episode] ?? 1;
      const elapsed = time - episode * EPISODE_SECONDS - (episodeOnset[episode] ?? 0);
      const progress = elapsed / length;
      burst =
        smoothstep(0, ATTACK_END, progress) * (1 - smoothstep(RELEASE_START, 1, progress));
      const sinceRelease = elapsed - RELEASE_START * length;
      if (sinceRelease > 0) {
        relock =
          Math.exp(-RELOCK_DAMPING * sinceRelease) * Math.sin(TAU * RELOCK_HZ * sinceRelease);
      }
      drift =
        0.72 * Math.sin(slowPhase + TAU * 7 * turn) + 0.28 * Math.sin(quickPhase + TAU * 19 * turn);
    }

    for (let patch = 0; patch < PATCH_COUNT; patch += 1) {
      const weight = still ? 1 : (episodeWeight[episode * PATCH_COUNT + patch] ?? 0);
      patchLevel[patch] = QUIET_NOISE + (1 - QUIET_NOISE) * burst * weight;
    }

    // The two arms of the instrument always move in opposition.
    const shear = 0.02 * drift + 0.028 * relock;
    const yaw = 0.028 * drift + 0.02 * relock;
    majorMesh.position.y = shear;
    minorMesh.position.y = -shear;
    majorMesh.rotation.y = yaw;
    minorMesh.rotation.y = -yaw;
    fringeMesh.position.y = 0.006 * drift;
    fringeMesh.rotation.y = -0.05 * drift;

    // Noise costs coherence: fringes and contours fade exactly while the raster breaks up.
    const visibility = 1 - 0.5 * burst;
    rimMaterial.opacity = RIM_OPACITY * gain * (1 - 0.18 * burst);
    fringeMaterial.opacity = FRINGE_OPACITY * gain * visibility;
    contourMaterial.opacity = CONTOUR_OPACITY * gain * visibility;
    noiseMaterial.opacity = NOISE_OPACITY * gain * (0.55 + 0.45 * burst);

    illuminate(major, turn, 0.3);
    illuminate(minor, turn, 0.3);
    illuminate(fringes, turn, 0.75);
    illuminate(contours, turn, 0.5);
    updateNoise(turn, burst, still);
  };

  let disposed = false;
  let heldTime = 0;
  let drawnTime = Number.NaN;
  let drawnGain = Number.NaN;
  let drawnStill = false;

  const tick = (seconds: number, intensity: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) {
      heldTime = ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
    }
    const gain = Number.isFinite(intensity) ? clamp01(intensity) : 0;
    group.visible = gain > 0;
    if (gain === 0) return;

    // An unchanged picture, such as reduced motion at rest, triggers no buffer upload.
    const still = reduced === true;
    const time = still ? 0 : heldTime;
    if (time === drawnTime && gain === drawnGain && still === drawnStill) return;
    drawnTime = time;
    drawnGain = gain;
    drawnStill = still;
    render(time, gain, still);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    for (const mesh of meshes) group.remove(mesh);
    noiseMesh.dispose();
    for (const filament of [major, minor, fringes, contours, slab]) filament.geometry.dispose();
    rimMaterial.dispose();
    fringeMaterial.dispose();
    contourMaterial.dispose();
    noiseMaterial.dispose();
  };

  return { group, tick, dispose };
}
