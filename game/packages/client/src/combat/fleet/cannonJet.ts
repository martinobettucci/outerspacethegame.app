/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * cannonJet: the discharge at the muzzle of a railgun or turret.
 *
 * LOCAL AXES
 *   Origin at the centre of the muzzle, +X along the line of fire, +Y up.
 *   Flecks fall towards local -Y, so keep the parent's Y close to the ground normal.
 *   Everything stays inside 0 <= x <= 0.94 and hypot(y, z) <= 0.21, in units of the
 *   parent group. Scale the parent to resize the effect.
 *
 * SEQUENCE (seconds after the shot)
 *   0.00-0.15  near-white core, opaque, shrinking as it cools
 *   0.00-0.19  pressure wave, a thick bowl that expands fast and decelerates
 *   0.01-0.30  hexagonal shock diamonds, lit from the muzzle out, lost from the tip back
 *   0.01-0.44  two faint sheaves of plasma filaments turning in opposite directions
 *   0.00-0.56  metal flecks on exact ballistic parabolas
 *   0.05-0.84  smoke, glowing at first, then grey, rising and thinning out
 *
 * STATUS INPUTS: tick(ageSeconds, heat, reduced)
 *   ageSeconds  time since the shot. Negative, non-finite or >= 0.84 hides the group.
 *   heat        0..1, clamped; NaN counts as 0. Drives glow and, in full motion, size.
 *   reduced     true shows one dim, motionless composition for the same time window.
 *   The pose depends only on these arguments and the seed. Nothing is integrated, so
 *   dropped frames, high refresh rates and rewinding all give the same image.
 *
 * INTEGRATION
 *   const jet = cannonJet(turretId);
 *   muzzle.add(jet.group);
 *   jet.tick(now - firedAt, heat, prefersReducedMotion);   // once per frame
 *   jet.dispose();                                         // when the turret goes away
 *   Create one jet per barrel and reuse it for every shot; do not create one per shot.
 *   No light is added, because changing the light count recompiles scene materials.
 *
 * OWNERSHIP
 *   The jet owns its meshes, geometries, materials and `group.visible`. To hide it for
 *   another reason, hide a parent. The host owns the group's transform, its place in the
 *   scene and anything else it attaches to the group; dispose() touches none of those.
 */
import * as THREE from 'three';

/** Lifetime of one discharge. The group is hidden from this age onwards. */
export const CANNON_JET_SECONDS = 0.84;

export interface CannonJet {
  readonly group: THREE.Group;
  tick(ageSeconds: number, heat: number, reduced: boolean): void;
  dispose(): void;
}

type Random = () => number;
type JetMaterial = THREE.MeshStandardMaterial;

interface Layer {
  readonly mesh: THREE.Object3D;
  /** Age at which this layer is frozen in the reduced-motion composition. */
  readonly stillAge: number;
  /** `vigor` scales size, `glow` scales emission. Both are in 0..1. */
  pose(age: number, vigor: number, glow: number): void;
  release(): void;
}

const TAU = Math.PI * 2;
const FORWARD = new THREE.Vector3(1, 0, 0);

/** Unborn or spent instances. Not zero, which would make the normal transform singular. */
const HIDDEN_SCALE = 1e-5;

/** Emission multiplier of the reduced-motion composition. */
const STILL_GLOW = 0.55;

// Shared constants, never mutated.
const WHITE_HOT = new THREE.Color(0xfff7ec);
const AMBER = new THREE.Color(0xffa04a);
const EMBER = new THREE.Color(0xd9501c);
const DULL_RED = new THREE.Color(0x5c1a0c);

// ---------------------------------------------------------------------------
// Scalars and seeded randomness
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0; // NaN fails the comparison and gives 0
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function smoothstep(start: number, end: number, value: number): number {
  const t = clamp01((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

/** Folds every bit of the seed, so fractional and very large seeds stay distinct. */
function hashSeed(seed: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  let hash = Math.imul(view.getUint32(0) ^ 0x9e3779b9, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash ^ view.getUint32(4), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** mulberry32. Each layer has its own stream, so tuning one leaves the others alone. */
function randomStream(hash: number, layer: number): Random {
  let state = (hash ^ Math.imul(layer, 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, low: number, high: number): number {
  return lerp(low, high, random());
}

// ---------------------------------------------------------------------------
// Mesh helpers
// ---------------------------------------------------------------------------

/** The effect is decorative and must never intercept picking. */
function ignoreRaycast(): void {}

/**
 * Solid of revolution around +X from [radius, x] pairs. Profiles run towards +X on
 * outer faces and back on inner faces, which keeps every normal pointing outwards.
 */
function revolve(profile: ReadonlyArray<readonly [number, number]>, segments: number): THREE.BufferGeometry {
  const points = profile.map(([radius, x]) => new THREE.Vector2(radius, x));
  return new THREE.LatheGeometry(points, segments).rotateZ(-Math.PI / 2);
}

function singleMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: JetMaterial,
): THREE.Mesh<THREE.BufferGeometry, JetMaterial> {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.visible = false;
  mesh.raycast = ignoreRaycast;
  return mesh;
}

function pooledMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: JetMaterial,
  count: number,
): THREE.InstancedMesh<THREE.BufferGeometry, JetMaterial> {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.visible = false;
  mesh.raycast = ignoreRaycast;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Three computes this sphere once and would then cull against a stale pose. A fixed
  // sphere around the whole envelope is always valid.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.47, 0, 0), 0.515);
  return mesh;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

const CORE_END = 0.15;

function createCore(): Layer {
  const geometry = revolve(
    [
      [0, 0],
      [0.62, 0.03],
      [0.94, 0.14],
      [1, 0.26],
      [0.86, 0.46],
      [0.52, 0.72],
      [0.2, 0.9],
      [0, 1],
    ],
    20,
  );
  const material = new THREE.MeshStandardMaterial({
    color: 0xfff4e6,
    emissive: WHITE_HOT,
    roughness: 0.6,
    metalness: 0,
  });
  const mesh = singleMesh('cannon-jet:core', geometry, material);

  return {
    mesh,
    stillAge: 0.04,
    pose(age, vigor, glow) {
      const remaining = 1 - smoothstep(0.05, CORE_END, age);
      mesh.visible = remaining > 0;
      if (!mesh.visible) return;
      // Already more than half size at age 0, so the shot reads on its first frame.
      const swell = lerp(0.55, 1, smoothstep(0, 0.016, age)) * vigor;
      const radius = Math.max(0.062 * swell * remaining, HIDDEN_SCALE);
      mesh.scale.set(0.3 * swell * lerp(0.5, 1, remaining), radius, radius);
      material.emissive.lerpColors(AMBER, WHITE_HOT, remaining);
      material.emissiveIntensity = 1.6 * glow * lerp(0.5, 1, remaining);
    },
    release() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Pressure wave
// ---------------------------------------------------------------------------

const WAVE_END = 0.19;

function createWave(random: Random): Layer {
  // Closed section: out along the back of the bowl, then back along its inner face.
  const geometry = revolve(
    [
      [0.5, 0],
      [0.74, 0.22],
      [0.92, 0.58],
      [1, 1],
      [0.9, 0.86],
      [0.76, 0.52],
      [0.56, 0.2],
      [0.5, 0],
    ],
    24,
  );
  // Slightly uneven rim. The factor never exceeds 1, so the unit radius stays a bound.
  const phaseA = random() * TAU;
  const phaseB = random() * TAU;
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(z, y);
    const dip = 0.035 * (1 + Math.cos(3 * angle + phaseA)) + 0.02 * (1 + Math.cos(5 * angle + phaseB));
    position.setXYZ(i, position.getX(i), y * (1 - dip), z * (1 - dip));
  }

  const material = new THREE.MeshStandardMaterial({
    color: 0xdfeaf5,
    emissive: 0xbfd6ee,
    roughness: 0.35,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  const mesh = singleMesh('cannon-jet:wave', geometry, material);

  return {
    mesh,
    stillAge: 0.08,
    pose(age, vigor, glow) {
      const strength = 1 - smoothstep(0.05, WAVE_END, age);
      mesh.visible = strength > 0;
      if (!mesh.visible) return;
      const travel = 1 - Math.exp(-16 * age);
      const radius = lerp(0.035, 0.2, travel) * vigor;
      mesh.position.x = 0.24 * travel * vigor;
      mesh.scale.set(lerp(0.03, 0.09, travel) * vigor, radius, radius);
      material.opacity = 0.55 * strength;
      material.emissiveIntensity = 0.7 * glow * strength;
    },
    release() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Shock diamonds
// ---------------------------------------------------------------------------

const DIAMOND_COUNT = 5;
const DIAMOND_END = 0.3;

function createDiamonds(random: Random): Layer {
  const geometry = revolve(
    [
      [0, -1],
      [1, -0.08],
      [1, 0.08],
      [0, 1],
    ],
    6,
  );
  const material = new THREE.MeshStandardMaterial({
    color: 0xffe2c0,
    emissive: AMBER,
    roughness: 0.3,
    metalness: 0,
    flatShading: true,
  });
  const mesh = pooledMesh('cannon-jet:diamonds', geometry, material, DIAMOND_COUNT);
  const sizes = Float32Array.from({ length: DIAMOND_COUNT }, () => between(random, 0.94, 1.06));

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  return {
    mesh,
    stillAge: 0.1,
    pose(age, vigor, glow) {
      mesh.visible = age < DIAMOND_END;
      if (!mesh.visible) return;
      // Falling pressure brings the shock cells closer together.
      const pressure = 1 - smoothstep(0.04, DIAMOND_END, age);
      const spacing = lerp(0.115, 0.15, pressure) * vigor;
      for (let i = 0; i < DIAMOND_COUNT; i += 1) {
        const start = 0.01 + 0.011 * i;
        const end = DIAMOND_END - 0.028 * i;
        const presence =
          smoothstep(start, start + 0.02, age) * (1 - smoothstep(lerp(start, end, 0.45), end, age));
        const size = presence * vigor * (sizes[i] ?? 1);
        const radius = Math.max(0.052 * 0.86 ** i * size, HIDDEN_SCALE);
        position.set(0.12 + spacing * i, 0, 0);
        quaternion.setFromAxisAngle(FORWARD, (i * Math.PI) / 6);
        scale.set(Math.max(0.066 * 0.9 ** i * size, HIDDEN_SCALE), radius, radius);
        mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      }
      mesh.instanceMatrix.needsUpdate = true;
      material.emissive.lerpColors(EMBER, AMBER, pressure);
      material.emissiveIntensity = 1.1 * glow * lerp(0.35, 1, pressure);
    },
    release() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Plasma filaments
// ---------------------------------------------------------------------------

const FILAMENT_START = 0.012;
const FILAMENT_END = 0.44;
const FILAMENT_STRANDS = 3;
const FILAMENT_STEPS = 32;
const FILAMENT_SIDES = 5;
const FILAMENT_THICKNESS = 0.0085;

/** Three tapered helical tubes merged into one geometry, hence one draw call. */
function filamentGeometry(random: Random, turn: 1 | -1, reach: number): THREE.BufferGeometry {
  const rings = FILAMENT_STEPS + 1;
  const vertexCount = FILAMENT_STRANDS * rings * FILAMENT_SIDES;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint16Array(FILAMENT_STRANDS * FILAMENT_STEPS * FILAMENT_SIDES * 6);

  const centre = new THREE.Vector3();
  const before = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const sideways = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const sheafPhase = random() * TAU;
  let vertex = 0;
  let index = 0;

  for (let strand = 0; strand < FILAMENT_STRANDS; strand += 1) {
    const phase = sheafPhase + (strand / FILAMENT_STRANDS) * TAU + between(random, -0.25, 0.25);
    const turns = between(random, 0.85, 1.25) * turn;
    const angleAt = (t: number): number => phase + turns * TAU * t;
    const pointAt = (t: number, target: THREE.Vector3): THREE.Vector3 => {
      const radius = reach * (0.28 + 0.72 * Math.sin(Math.PI * t ** 0.8));
      return target.set(0.03 + 0.76 * t, radius * Math.cos(angleAt(t)), radius * Math.sin(angleAt(t)));
    };

    for (let step = 0; step < rings; step += 1) {
      const t = step / FILAMENT_STEPS;
      pointAt(Math.max(0, t - 0.005), before);
      pointAt(Math.min(1, t + 0.005), tangent).sub(before).normalize();
      pointAt(t, centre);
      outward.set(0, Math.cos(angleAt(t)), Math.sin(angleAt(t)));
      outward.addScaledVector(tangent, -outward.dot(tangent)).normalize();
      sideways.crossVectors(tangent, outward);
      const thickness = FILAMENT_THICKNESS * Math.sqrt(4 * t * (1 - t)); // pointed ends

      for (let side = 0; side < FILAMENT_SIDES; side += 1) {
        const angle = (side / FILAMENT_SIDES) * TAU;
        normal
          .set(0, 0, 0)
          .addScaledVector(outward, Math.cos(angle))
          .addScaledVector(sideways, Math.sin(angle));
        normal.toArray(normals, vertex * 3);
        normal.multiplyScalar(thickness).add(centre).toArray(positions, vertex * 3);

        if (step < FILAMENT_STEPS) {
          const nextSide = vertex - side + ((side + 1) % FILAMENT_SIDES);
          indices[index] = vertex;
          indices[index + 1] = nextSide;
          indices[index + 2] = vertex + FILAMENT_SIDES;
          indices[index + 3] = nextSide;
          indices[index + 4] = nextSide + FILAMENT_SIDES;
          indices[index + 5] = vertex + FILAMENT_SIDES;
          index += 6;
        }
        vertex += 1;
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

function createFilaments(name: string, random: Random, turn: 1 | -1, reach: number, tint: number): Layer {
  const geometry = filamentGeometry(random, turn, reach);
  const material = new THREE.MeshStandardMaterial({
    color: tint,
    emissive: tint,
    roughness: 0.5,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  const mesh = singleMesh(name, geometry, material);

  return {
    mesh,
    stillAge: 0.13,
    pose(age, vigor, glow) {
      const presence =
        smoothstep(FILAMENT_START, 0.06, age) * (1 - smoothstep(0.16, FILAMENT_END, age));
      mesh.visible = presence > 0;
      if (!mesh.visible) return;
      const radial = lerp(0.7, 1, smoothstep(0, 0.3, age)) * vigor;
      mesh.scale.set(lerp(0.35, 1, 1 - Math.exp(-22 * age)) * vigor, radial, radial);
      // Closed form of a spin that starts at 11 rad/s and decays.
      mesh.rotation.x = turn * (11 / 3) * (1 - Math.exp(-3 * age));
      material.opacity = 0.36 * presence * lerp(0.4, 1, glow);
      material.emissiveIntensity = 0.8 * glow;
    },
    release() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Flecks
// ---------------------------------------------------------------------------

const FLECK_COUNT = 18;
const FLECK_END = 0.56;
const FLECK_GRAVITY = 1.5;

interface Fleck {
  readonly delay: number;
  readonly life: number;
  readonly y: number;
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly length: number;
  readonly width: number;
  readonly roll: number;
}

/**
 * These ranges keep each whole parabola inside the envelope: the apex is below 0.13,
 * the lowest point above -0.14 and |z| below 0.11. No clamp ever bends a trajectory.
 */
function createFleck(random: Random): Fleck {
  const life = between(random, 0.34, 0.52);
  const rim = random() * TAU;
  const z = 0.012 * Math.cos(rim);
  return {
    delay: between(random, 0, 0.035),
    life,
    y: 0.012 * Math.sin(rim),
    z,
    vx: (between(random, 0.35, 0.86) - FLECK_START_X) / life,
    vy: between(random, 0.16, 0.58),
    vz: (between(random, -0.1, 0.1) - z) / life,
    length: between(random, 0.019, 0.027),
    width: between(random, 0.0065, 0.0095),
    roll: random() * TAU,
  };
}

const FLECK_START_X = 0.035;

function createFlecks(random: Random): Layer {
  const geometry = new THREE.OctahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({
    color: 0x5a4c42,
    emissive: AMBER,
    roughness: 0.35,
    metalness: 0.85,
    flatShading: true,
  });
  const mesh = pooledMesh('cannon-jet:flecks', geometry, material, FLECK_COUNT);
  const flecks = Array.from({ length: FLECK_COUNT }, () => createFleck(random));

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  return {
    mesh,
    stillAge: 0.18,
    pose(age, vigor, glow) {
      mesh.visible = age < FLECK_END;
      if (!mesh.visible) return;
      for (let i = 0; i < FLECK_COUNT; i += 1) {
        const fleck = flecks[i];
        if (fleck === undefined) continue;
        const flight = Math.min(Math.max(age - fleck.delay, 0), fleck.life);
        const fall = FLECK_GRAVITY * flight;
        position.set(
          FLECK_START_X + fleck.vx * flight,
          fleck.y + (fleck.vy - fall / 2) * flight,
          fleck.z + fleck.vz * flight,
        );
        direction.set(fleck.vx, fleck.vy - fall, fleck.vz).normalize();
        quaternion.setFromUnitVectors(FORWARD, direction);
        quaternion.multiply(roll.setFromAxisAngle(FORWARD, fleck.roll + 8 * flight));
        const size =
          smoothstep(0, 0.02, flight) * (1 - smoothstep(0.55, 1, flight / fleck.life)) * vigor;
        const width = Math.max(fleck.width * size, HIDDEN_SCALE);
        scale.set(Math.max(fleck.length * size, HIDDEN_SCALE), width, width);
        mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      }
      mesh.instanceMatrix.needsUpdate = true;
      // All flecks leave within 35 ms, so a single cooling curve suits the whole pool.
      const warmth = 1 - smoothstep(0.06, 0.48, age);
      material.emissive.lerpColors(DULL_RED, AMBER, warmth);
      material.emissiveIntensity = glow * lerp(0.12, 1, warmth);
    },
    release() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Smoke
// ---------------------------------------------------------------------------

const SMOKE_COUNT = 12;
const SMOKE_START = 0.05;

interface Puff {
  readonly birth: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly curl: number;
  readonly axis: THREE.Vector3;
  readonly spin: number;
}

/** Lumpy sphere of radius <= 1, with analytic normals so the facets do not show. */
function smokeGeometry(random: Random): THREE.BufferGeometry {
  const lumps = Array.from({ length: 5 }, () => ({
    wave: randomDirection(random).multiplyScalar(between(random, 2, 4.5)),
    phase: random() * TAU,
    height: between(random, 0.05, 0.09),
  }));
  const bound = lumps.reduce((sum, lump) => sum + lump.height, 1);

  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const direction = new THREE.Vector3();
  const gradient = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    direction.set(position.getX(i), position.getY(i), position.getZ(i)).normalize();
    gradient.set(0, 0, 0);
    let radius = 1;
    for (const lump of lumps) {
      const angle = direction.dot(lump.wave) + lump.phase;
      radius += lump.height * Math.cos(angle);
      gradient.addScaledVector(lump.wave, -lump.height * Math.sin(angle));
    }
    position.setXYZ(
      i,
      (direction.x * radius) / bound,
      (direction.y * radius) / bound,
      (direction.z * radius) / bound,
    );
    // Normal of r = f(d): d minus the tangential part of grad f, divided by f.
    gradient.addScaledVector(direction, -gradient.dot(direction));
    direction.addScaledVector(gradient, -1 / radius).normalize();
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  }
  return geometry;
}

function randomDirection(random: Random): THREE.Vector3 {
  const x = between(random, -1, 1);
  const angle = random() * TAU;
  const radius = Math.sqrt(1 - x * x);
  return new THREE.Vector3(x, radius * Math.cos(angle), radius * Math.sin(angle));
}

/** With 0.1 of drift, 0.075 of rise and 0.012 of curl, no puff can leave the envelope. */
function createPuff(random: Random, along: number): Puff {
  return {
    birth: SMOKE_START + 0.14 * along + between(random, 0, 0.02),
    x: 0.07 + 0.6 * along + between(random, 0, 0.03),
    y: between(random, -0.035, 0.035),
    z: between(random, -0.045, 0.045),
    radius: lerp(0.06, 0.04, along) * between(random, 0.9, 1),
    curl: random() * TAU,
    axis: randomDirection(random),
    spin: between(random, -0.9, 0.9),
  };
}

function createSmoke(random: Random): Layer {
  const geometry = smokeGeometry(random);
  const material = new THREE.MeshStandardMaterial({
    color: 0x8b9097,
    emissive: EMBER,
    roughness: 1,
    metalness: 0,
    transparent: true,
    depthWrite: false,
  });
  const mesh = pooledMesh('cannon-jet:smoke', geometry, material, SMOKE_COUNT);
  const puffs = Array.from({ length: SMOKE_COUNT }, (_, i) => createPuff(random, i / (SMOKE_COUNT - 1)));
  const shade = new THREE.Color();
  for (let i = 0; i < SMOKE_COUNT; i += 1) {
    mesh.setColorAt(i, shade.setScalar(between(random, 0.78, 1)));
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  return {
    mesh,
    stillAge: 0.24,
    pose(age, vigor, glow) {
      const density =
        smoothstep(SMOKE_START, 0.14, age) * (1 - smoothstep(0.42, CANNON_JET_SECONDS, age));
      mesh.visible = density > 0;
      if (!mesh.visible) return;
      const thinning = 1 - 0.45 * smoothstep(0.5, CANNON_JET_SECONDS, age);
      for (let i = 0; i < SMOKE_COUNT; i += 1) {
        const puff = puffs[i];
        if (puff === undefined) continue;
        const time = Math.max(age - puff.birth, 0);
        const curl = puff.curl + 5 * time;
        position.set(
          puff.x + 0.1 * (1 - Math.exp(-3 * time)),
          puff.y + 0.075 * Math.min(time / 0.78, 1) + 0.012 * Math.sin(curl),
          puff.z + 0.012 * Math.cos(curl),
        );
        quaternion.setFromAxisAngle(puff.axis, puff.curl + puff.spin * time);
        const radius = puff.radius * (1 - Math.exp(-7 * time)) * thinning * vigor;
        scale.setScalar(Math.max(radius, HIDDEN_SCALE));
        mesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      }
      mesh.instanceMatrix.needsUpdate = true;
      material.opacity = 0.6 * density;
      material.emissiveIntensity = 0.5 * glow * (1 - smoothstep(0.06, 0.42, age));
    },
    release() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/** Builds one reusable muzzle discharge. See the file header for the full contract. */
export function cannonJet(seed: number): CannonJet {
  const hash = hashSeed(seed);
  const layers: readonly Layer[] = [
    createCore(),
    createWave(randomStream(hash, 1)),
    createDiamonds(randomStream(hash, 2)),
    createFilaments('cannon-jet:filaments-a', randomStream(hash, 3), 1, 0.095, 0x86d8d2),
    createFilaments('cannon-jet:filaments-b', randomStream(hash, 4), -1, 0.07, 0xf0b48c),
    createFlecks(randomStream(hash, 5)),
    createSmoke(randomStream(hash, 6)),
  ];

  const group = new THREE.Group();
  group.name = 'cannon-jet';
  group.visible = false;
  for (const layer of layers) group.add(layer.mesh);

  let disposed = false;
  // Inputs of the pose currently held by the meshes. NaN never matches, forcing the first.
  let posedAge = Number.NaN;
  let posedHeat = Number.NaN;
  let posedStill = false;

  return {
    group,

    tick(ageSeconds, heat, reduced) {
      if (disposed) return;
      group.visible = ageSeconds >= 0 && ageSeconds < CANNON_JET_SECONDS;
      if (!group.visible) return;

      const level = clamp01(heat);
      // The still composition ignores age, so later reduced ticks upload nothing.
      const age = reduced ? 0 : ageSeconds;
      if (age === posedAge && level === posedHeat && reduced === posedStill) return;
      posedAge = age;
      posedHeat = level;
      posedStill = reduced;

      // In the still composition heat changes the glow only: nothing moves or resizes.
      const vigor = reduced ? 1 : lerp(0.72, 1, level);
      const glow = lerp(0.35, 1, level) * (reduced ? STILL_GLOW : 1);
      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        if (layer !== undefined) layer.pose(reduced ? layer.stillAge : age, vigor, glow);
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      group.visible = false;
      for (const layer of layers) layer.release();
    },
  };
}
