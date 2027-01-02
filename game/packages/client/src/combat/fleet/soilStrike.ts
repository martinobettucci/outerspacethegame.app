/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * soilStrike: a shot hitting bare ground, told in 1.9 seconds of stone and dust.
 *
 * LOCAL AXES
 *   Y is up, the XZ plane is the ground and the origin is the point of impact.
 *   Everything stays inside a cylinder of radius 1.12 and height 1.35; stones and
 *   dust may sit up to 0.05 below y = 0 so they look settled rather than placed.
 *   Units are those of the parent: position, orient and scale `group` freely.
 *   On a planet, align the group's +Y with the surface normal.
 *
 * INTEGRATION
 *   const strike = soilStrike(shot.id);
 *   parent.add(strike.group);
 *   strike.tick(now - shot.landedAt, shot.strength, prefersReducedMotion); // each frame
 *   parent.remove(strike.group);
 *   strike.dispose();
 *
 * INPUTS
 *   ageSeconds  time since contact. Below 0, from 1.9 on, or not finite: hidden.
 *   strength    0..1, clamped above 1. Zero, negative or not finite: hidden.
 *               It drives launch speed, stone size and the number of pieces.
 *   reduced     true shows one still, unlit pose for the same 1.9 seconds.
 *   The picture depends on these inputs and the seed only, never on the previous
 *   frame, so an effect can be paused, scrubbed, replayed or reused.
 *
 * OWNERSHIP
 *   The effect owns its meshes, geometries, materials and `group.visible`.
 *   The caller owns the group's transform, its place in the scene and anything
 *   else added to it. `dispose` never touches the parent.
 *
 * COST
 *   Six instanced draws at most, no light, texture, shadow or custom shader.
 *   `tick` writes into buffers created once and allocates no objects.
 */
import * as THREE from 'three';

export interface SoilStrike {
  readonly group: THREE.Group;
  tick(ageSeconds: number, strength: number, reduced: boolean): void;
  dispose(): void;
}

/** Published limits of the effect, in seconds and local units. */
export const SOIL_STRIKE_SPEC = Object.freeze({
  duration: 1.9,
  radius: 1.12,
  height: 1.35,
  /** Deepest point below the ground plane. */
  embed: 0.05,
  /** Downward acceleration of every thrown stone, in units per second squared. */
  gravity: 4.6,
  /** Dust never enters this radius around the vertical axis. */
  clearBore: 0.05,
  /** Age whose picture stands still when motion is reduced. */
  reducedPoseAge: 0.8,
});

const { duration: DURATION, radius: RADIUS, height: HEIGHT, embed: EMBED } = SOIL_STRIKE_SPEC;
const { gravity: GRAVITY, clearBore: CLEAR_BORE, reducedPoseAge: POSE_AGE } = SOIL_STRIKE_SPEC;

const CORE_COUNT = 8;
const CROWN_COUNT = 14;
const CHUNK_COUNT = 14;
const STALK_COUNT = 24;
const RING_COUNT = 44;

const CORE_LIFE = 0.6;
const CROWN_LIFE = 0.85;
const STREAK_LIFE = 1.6;

/** Fraction of vertical speed kept by the single hop after landing. */
const HOP = 0.24;
/** Fraction of horizontal speed kept during that hop. */
const SKID = 0.35;
/** Height of a resting piece's centre, as a fraction of its size. */
const SEAT = 0.6;
/** How far behind its stone a dust streak ends, in seconds of flight. */
const STREAK_LAG = 0.16;

/** Successive golden angles spread evenly for any count, so weak hits stay round. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const GOLDEN_RATIO = 0.6180339887498949;

const UP = new THREE.Vector3(0, 1, 0);
const WHITE_HEAT = new THREE.Color(0xfff4e0);
const AMBER_HEAT = new THREE.Color(0xff9328);
const DUST_WARM = new THREE.Color(0xd9a45f);
const DUST_COOL = new THREE.Color(0x8c8170);

const { lerp, smoothstep } = THREE.MathUtils;

type Random = () => number;
type Field = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

/** A stone on a ballistic path. */
interface Shard {
  readonly cos: number;
  readonly sin: number;
  readonly startRadius: number;
  readonly outward: number;
  readonly upward: number;
  readonly size: number;
  readonly axis: THREE.Vector3;
  readonly phase: number;
  readonly spin: number;
}

interface ShardRange {
  readonly count: number;
  readonly size: readonly [number, number];
  readonly flight: readonly [number, number];
  readonly landing: readonly [number, number];
}

/** A slab of the ejecta curtain, hinged on the ground. */
interface Slab {
  readonly azimuth: number;
  readonly outer: number;
  readonly half: number;
  readonly lean: number;
}

/** A clump of the rising dust stalk. */
interface Puff {
  readonly azimuth: number;
  readonly birth: number;
  readonly climb: number;
  readonly size: number;
  readonly spread: number;
  readonly drift: number;
  readonly axis: THREE.Vector3;
  readonly phase: number;
}

/** A clump rolling outward along the ground. */
interface Roller {
  readonly cos: number;
  readonly sin: number;
  readonly heading: number;
  readonly lag: number;
  readonly reach: number;
  readonly lift: number;
  readonly size: number;
}

/** Mulberry32. Fractional seeds count too; a non-finite seed behaves as 0. */
function createRandom(seed: number): Random {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = (whole ^ Math.floor((safe - whole) * 0x1_0000_0000)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

function randomAxis(random: Random): THREE.Vector3 {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const flat = Math.sqrt(1 - y * y);
  return new THREE.Vector3(flat * Math.cos(angle), y, flat * Math.sin(angle));
}

/**
 * Dents a unit solid and rescales it so its farthest vertex is exactly at 1.
 * An instance's scale is therefore also its reach. The dent depends on direction
 * alone, which keeps duplicated vertices together and the surface closed.
 */
function roughen(geometry: THREE.BufferGeometry, depth: number, random: Random): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  const phaseX = random() * Math.PI * 2;
  const phaseY = random() * Math.PI * 2;
  const phaseZ = random() * Math.PI * 2;
  let farthest = 0;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const wave =
      (Math.sin(x * 2.7 + phaseX) + Math.sin(y * 3.1 + phaseY) + Math.sin(z * 2.3 + phaseZ)) / 3;
    const radius = 1 - depth * (0.5 + 0.5 * wave);
    position.setXYZ(i, x * radius, y * radius, z * radius);
    farthest = Math.max(farthest, Math.hypot(x, y, z) * radius);
  }
  geometry.scale(1 / farthest, 1 / farthest, 1 / farthest);
  geometry.deleteAttribute('uv');
  return geometry;
}

/** Tapered streak: wide end at the origin, tip at +Y 1. */
function createStreakGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(1, 1, 6, 1, true);
  geometry.translate(0, 0.5, 0);
  geometry.deleteAttribute('uv');
  return geometry;
}

function createShards(range: ShardRange, random: Random): Shard[] {
  const turn = random() * Math.PI * 2;
  const shards: Shard[] = [];
  for (let i = 0; i < range.count; i += 1) {
    const azimuth = turn + i * GOLDEN_ANGLE + (random() - 0.5) * 0.35;
    const bulk = random();
    const size = lerp(range.size[0], range.size[1], bulk * bulk);
    const flight = lerp(range.flight[0], range.flight[1], random());
    const startRadius = lerp(0.03, 0.08, random());
    const farthest = Math.min(range.landing[1], RADIUS - size - 0.01);
    const landing = lerp(range.landing[0], farthest, random());
    shards.push({
      cos: Math.cos(azimuth),
      sin: Math.sin(azimuth),
      startRadius,
      // The final radius includes the hop, so the envelope holds at rest.
      outward: (landing - startRadius) / (flight * (1 + HOP * SKID)),
      upward: (GRAVITY * flight) / 2,
      size,
      axis: randomAxis(random),
      phase: random() * Math.PI * 2,
      spin: lerp(4, 11, random()) * (random() < 0.5 ? -1 : 1),
    });
  }
  return shards;
}

function createSlabs(random: Random): Slab[] {
  const turn = random() * Math.PI * 2;
  const slabs: Slab[] = [];
  for (let i = 0; i < CROWN_COUNT; i += 1) {
    slabs.push({
      azimuth: turn + i * GOLDEN_ANGLE + (random() - 0.5) * 0.2,
      outer: lerp(0.3, 0.46, random()),
      half: lerp(0.1, 0.17, random()),
      lean: lerp(0.9, 1.1, random()),
    });
  }
  return slabs;
}

function createPuffs(random: Random): Puff[] {
  const turn = random() * Math.PI * 2;
  const offset = random();
  const puffs: Puff[] = [];
  for (let i = 0; i < STALK_COUNT; i += 1) {
    const level = (offset + i * GOLDEN_RATIO) % 1;
    puffs.push({
      azimuth: turn + i * GOLDEN_ANGLE + (random() - 0.5) * 0.5,
      birth: lerp(0.02, 0.35, random()),
      climb: lerp(0.14, 1.14, level),
      size: lerp(0.07, 0.12, random()),
      spread: 0.02 + 0.16 * level * random(),
      drift: (random() - 0.5) * 0.5,
      axis: randomAxis(random),
      phase: random() * Math.PI * 2,
    });
  }
  return puffs;
}

/** Even entries form the leading front, odd ones the dust it leaves behind. */
function createRollers(random: Random): Roller[] {
  const turn = random() * Math.PI * 2;
  const rollers: Roller[] = [];
  for (let i = 0; i < RING_COUNT; i += 1) {
    const leading = i % 2 === 0;
    const pair = Math.floor(i / 2);
    const azimuth = turn + pair * GOLDEN_ANGLE + (leading ? 0 : 0.14) + (random() - 0.5) * 0.12;
    const size = lerp(0.08, 0.13, random());
    const edge = RADIUS - size - 0.01 - random() * 0.07;
    rollers.push({
      cos: Math.cos(azimuth),
      sin: Math.sin(azimuth),
      // Half turns vary the outline while the long side stays tangential.
      heading: -azimuth + (random() < 0.5 ? Math.PI : 0),
      lag: leading ? 0 : lerp(0.1, 0.34, random()),
      reach: leading ? edge : edge * lerp(0.55, 0.85, random()),
      lift: leading ? 0 : lerp(0.02, 0.1, random()),
      size,
    });
  }
  return rollers;
}

/**
 * Exact position of a stone after `time` seconds: one parabola, one short hop,
 * then rest. `y` is measured above the resting height.
 */
function followFlight(shard: Shard, time: number, vigour: number, out: THREE.Vector3): void {
  const upward = shard.upward * vigour;
  const outward = shard.outward * vigour;
  const landing = (2 * upward) / GRAVITY;
  const flown = Math.min(Math.max(time, 0), landing);
  const hopped = Math.min(Math.max(time - landing, 0), landing * HOP);
  const radius = shard.startRadius + outward * (flown + SKID * hopped);
  const height =
    time < landing
      ? flown * (upward - 0.5 * GRAVITY * flown)
      : hopped * (upward * HOP - 0.5 * GRAVITY * hopped);
  out.set(shard.cos * radius, Math.max(0, height), shard.sin * radius);
}

/** Tumbling stops when the stone does. */
function tumble(shard: Shard, time: number, vigour: number): number {
  const rest = ((2 * shard.upward * vigour) / GRAVITY) * (1 + HOP);
  return shard.phase + shard.spin * Math.min(time, rest);
}

/** One rise and one decay: heat never comes back, so the hit cannot strobe. */
function heatPulse(time: number, peak: number, end: number): number {
  if (time <= 0 || time >= end) return 0;
  if (time < peak) return smoothstep(time, 0, peak);
  const left = 1 - (time - peak) / (end - peak);
  return left * left;
}

function createField(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  capacity: number,
): Field {
  const field: Field = new THREE.InstancedMesh(geometry, material, capacity);
  field.name = `soil-strike:${name}`;
  field.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  field.matrixAutoUpdate = false;
  // Three would otherwise cache a sphere around the first pose and cull later ones.
  const middle = (HEIGHT - EMBED) / 2;
  field.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, middle, 0),
    Math.hypot(RADIUS, (HEIGHT + EMBED) / 2),
  );
  // Decoration must never take a click meant for the ground or a unit.
  field.raycast = () => undefined;
  return field;
}

/** Fixed per-instance shade, multiplied by the material colour. */
function shadeField(field: Field, darkest: number, random: Random): void {
  const shade = new THREE.Color();
  for (let i = 0; i < field.count; i += 1) {
    field.setColorAt(i, shade.setScalar(lerp(darkest, 1, random())));
  }
}

function createStone(color: number, emissive: THREE.Color | null): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
    emissiveIntensity: 0,
  });
  if (emissive) material.emissive.copy(emissive);
  return material;
}

function createDust(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: DUST_WARM,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    emissiveIntensity: 0,
  });
}

export function soilStrike(seed: number): SoilStrike {
  const random = createRandom(seed);

  const shards = createShards(
    { count: CORE_COUNT, size: [0.08, 0.12], flight: [0.36, 0.6], landing: [0.1, 0.3] },
    random,
  );
  const chunks = createShards(
    { count: CHUNK_COUNT, size: [0.045, 0.095], flight: [0.66, 1.36], landing: [0.45, RADIUS] },
    random,
  );
  const slabs = createSlabs(random);
  const puffs = createPuffs(random);
  const rollers = createRollers(random);

  const stoneGeometry = roughen(new THREE.IcosahedronGeometry(1, 0), 0.5, random);
  const clumpGeometry = roughen(new THREE.IcosahedronGeometry(1, 1), 0.32, random);
  const streakGeometry = createStreakGeometry();
  const geometries = [stoneGeometry, clumpGeometry, streakGeometry] as const;

  const coreMaterial = createStone(0x5a4030, WHITE_HEAT);
  const crownMaterial = createStone(0x7a5230, AMBER_HEAT);
  const chunkMaterial = createStone(0x2b2420, null);
  const streakMaterial = createDust();
  const stalkMaterial = createDust();
  const ringMaterial = createDust();
  stalkMaterial.emissive.copy(AMBER_HEAT);
  const materials = [
    coreMaterial,
    crownMaterial,
    chunkMaterial,
    streakMaterial,
    stalkMaterial,
    ringMaterial,
  ] as const;

  const core = createField('core', stoneGeometry, coreMaterial, CORE_COUNT);
  const crown = createField('crown', stoneGeometry, crownMaterial, CROWN_COUNT);
  const debris = createField('debris', stoneGeometry, chunkMaterial, CHUNK_COUNT);
  const streaks = createField('streaks', streakGeometry, streakMaterial, CHUNK_COUNT);
  const stalk = createField('stalk', clumpGeometry, stalkMaterial, STALK_COUNT);
  const ring = createField('ring', clumpGeometry, ringMaterial, RING_COUNT);
  const fields = [core, crown, debris, streaks, stalk, ring] as const;

  shadeField(crown, 0.7, random);
  shadeField(debris, 0.6, random);
  shadeField(stalk, 0.78, random);
  shadeField(ring, 0.78, random);

  const group = new THREE.Group();
  group.name = 'soil-strike';
  group.visible = false;
  for (const field of fields) group.add(field);

  // Scratch values reused by every tick.
  const position = new THREE.Vector3();
  const tail = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const hinge = new THREE.Euler(0, 0, 0, 'YXZ');
  const matrix = new THREE.Matrix4();

  let disposed = false;
  let drawnTime = Number.NaN;
  let drawnForce = Number.NaN;

  function commit(field: Field, index: number): void {
    field.setMatrixAt(index, matrix.compose(position, rotation, scale));
  }

  function poseCore(time: number, vigour: number, mass: number): void {
    core.visible = time < CORE_LIFE;
    if (!core.visible) return;
    const presence = smoothstep(time, 0, 0.05) * (1 - smoothstep(time, 0.3, CORE_LIFE));
    for (let i = 0; i < core.count; i += 1) {
      const shard = shards[i];
      if (!shard) continue;
      const size = shard.size * mass * presence;
      followFlight(shard, time, vigour, position);
      position.y += SEAT * size;
      rotation.setFromAxisAngle(shard.axis, tumble(shard, time, vigour));
      scale.set(size * 0.42, size, size * 0.42);
      commit(core, i);
    }
    core.instanceMatrix.needsUpdate = true;
  }

  function poseCrown(time: number, vigour: number, mass: number): void {
    crown.visible = time < CROWN_LIFE;
    if (!crown.visible) return;
    const stand = smoothstep(time, 0, 0.1) * (1 - smoothstep(time, 0.35, CROWN_LIFE));
    const spread = (1 - Math.exp(-5 * time)) * vigour * vigour;
    const fall = smoothstep(time, 0.08, 0.8);
    for (let i = 0; i < crown.count; i += 1) {
      const slab = slabs[i];
      if (!slab) continue;
      const half = slab.half * mass * stand;
      const lean = lerp(0.25, slab.lean, fall);
      const radius = lerp(0.14, slab.outer, spread) + half * Math.sin(lean);
      position.set(
        Math.cos(slab.azimuth) * radius,
        half * Math.cos(lean),
        Math.sin(slab.azimuth) * radius,
      );
      // Local X points outward, so a negative Z turn tips the slab away.
      hinge.set(0, -slab.azimuth, -lean);
      rotation.setFromEuler(hinge);
      scale.set(half * 0.25, half, half * 0.42);
      commit(crown, i);
    }
    crown.instanceMatrix.needsUpdate = true;
  }

  function poseDebris(time: number, vigour: number, mass: number): void {
    const presence = smoothstep(time, 0, 0.06) * (1 - smoothstep(time, 1.5, DURATION));
    streaks.visible = time < STREAK_LIFE;
    for (let i = 0; i < debris.count; i += 1) {
      const chunk = chunks[i];
      if (!chunk) continue;
      const size = chunk.size * mass * presence;
      const seat = SEAT * size;
      followFlight(chunk, time, vigour, position);
      position.y += seat;
      rotation.setFromAxisAngle(chunk.axis, tumble(chunk, time, vigour));
      scale.set(size, size * 0.82, size * 0.9);
      commit(debris, i);

      if (!streaks.visible) continue;
      // Both ends lie on the real path, so the streak shortens as the stone lands.
      followFlight(chunk, time - STREAK_LAG, vigour, tail);
      tail.y += seat;
      tail.sub(position);
      const length = tail.length();
      if (length > 1e-4) {
        rotation.setFromUnitVectors(UP, tail.divideScalar(length));
        scale.set(size * 0.5, length, size * 0.5);
      } else {
        rotation.identity();
        scale.setScalar(0);
      }
      commit(streaks, i);
    }
    debris.instanceMatrix.needsUpdate = true;
    if (streaks.visible) streaks.instanceMatrix.needsUpdate = true;
  }

  function poseStalk(time: number, vigour: number, mass: number): void {
    const settle = 1 - 0.22 * smoothstep(time, 1, DURATION);
    for (let i = 0; i < stalk.count; i += 1) {
      const puff = puffs[i];
      if (!puff) continue;
      const lived = Math.max(0, time - puff.birth);
      const rise = 1 - Math.exp(-2.6 * lived);
      const size = puff.size * mass * lerp(0.35, 1, rise) * smoothstep(lived, 0, 0.1);
      // Offsetting by the clump's own size keeps the middle of the stalk open.
      const orbit = CLEAR_BORE + size + puff.spread * rise;
      const azimuth = puff.azimuth + puff.drift * rise;
      position.set(
        Math.cos(azimuth) * orbit,
        SEAT * size + puff.climb * vigour * vigour * rise * settle,
        Math.sin(azimuth) * orbit,
      );
      rotation.setFromAxisAngle(puff.axis, puff.phase + puff.drift * lived);
      scale.set(size, size * 0.85, size);
      commit(stalk, i);
    }
    stalk.instanceMatrix.needsUpdate = true;
  }

  function poseRing(time: number, vigour: number, mass: number): void {
    for (let i = 0; i < ring.count; i += 1) {
      const roller = rollers[i];
      if (!roller) continue;
      const lived = Math.max(0, time - roller.lag);
      const run = 1 - Math.exp(-3.2 * lived);
      const size = roller.size * mass * lerp(0.4, 1, run) * smoothstep(lived, 0, 0.08);
      const radius = lerp(0.16, roller.reach, run * vigour * vigour);
      const thickness = size * 0.62;
      position.set(
        roller.cos * radius,
        SEAT * thickness + roller.lift * run,
        roller.sin * radius,
      );
      rotation.setFromAxisAngle(UP, roller.heading);
      scale.set(size * 0.8, thickness, size);
      commit(ring, i);
    }
    ring.instanceMatrix.needsUpdate = true;
  }

  function lightAndFade(time: number, force: number): void {
    const glow = lerp(0.6, 1, force);
    const coreHeat = heatPulse(time, 0.05, 0.5);
    const edgeHeat = heatPulse(time, 0.08, 0.7);
    coreMaterial.emissive.lerpColors(AMBER_HEAT, WHITE_HEAT, coreHeat);
    coreMaterial.emissiveIntensity = 1.4 * glow * coreHeat;
    crownMaterial.emissiveIntensity = 1.1 * glow * edgeHeat;
    stalkMaterial.emissiveIntensity = 0.25 * glow * edgeHeat;

    const cooling = smoothstep(time, 0.2, 1.6);
    streakMaterial.color.lerpColors(DUST_WARM, DUST_COOL, cooling);
    stalkMaterial.color.copy(streakMaterial.color);
    ringMaterial.color.copy(streakMaterial.color);

    const haze = smoothstep(time, 0, 0.08) * (1 - smoothstep(time, 0.9, DURATION));
    stalkMaterial.opacity = 0.55 * haze;
    ringMaterial.opacity = 0.6 * haze;
    streakMaterial.opacity =
      0.5 * smoothstep(time, 0.02, 0.1) * (1 - smoothstep(time, 1, STREAK_LIFE));
  }

  function tick(ageSeconds: number, strength: number, reduced: boolean): void {
    if (disposed) return;
    const shown =
      ageSeconds >= 0 && ageSeconds < DURATION && Number.isFinite(strength) && strength > 0;
    group.visible = shown;
    if (!shown) return;

    const time = reduced ? POSE_AGE : ageSeconds;
    const force = Math.min(1, strength);
    // A paused or reduced effect costs neither work nor a buffer upload.
    if (time === drawnTime && force === drawnForce) return;
    drawnTime = time;
    drawnForce = force;

    // Launch speed scales while gravity does not: weak hits fly lower and land sooner.
    const vigour = lerp(0.62, 1, force);
    const mass = lerp(0.7, 1, force);
    const share = lerp(0.5, 1, force);
    core.count = Math.ceil(CORE_COUNT * share);
    crown.count = Math.ceil(CROWN_COUNT * share);
    debris.count = Math.ceil(CHUNK_COUNT * share);
    streaks.count = debris.count;
    stalk.count = Math.ceil(STALK_COUNT * share);
    ring.count = Math.ceil(RING_COUNT * share);

    poseCore(time, vigour, mass);
    poseCrown(time, vigour, mass);
    poseDebris(time, vigour, mass);
    poseStalk(time, vigour, mass);
    poseRing(time, vigour, mass);
    lightAndFade(time, force);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    for (const field of fields) {
      group.remove(field);
      // Releases the instance buffers; geometry and material are separate.
      field.dispose();
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  return { group, tick, dispose };
}
