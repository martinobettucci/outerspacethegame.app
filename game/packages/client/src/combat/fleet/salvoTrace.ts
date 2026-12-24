/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
/**
 * Salvo trace: one three-bolt weapon salvo between two ships on the tactical diorama.
 *
 * AXES. Y is up and the battle plane is XZ. `from` and `to` are the CENTRES of the two ships,
 * expressed in the local frame of `group`. The group keeps an identity transform, so this is
 * also the frame of whatever parent the host attaches it to. Bolt, glint and spark geometry
 * points along its local +Z, which is then turned towards the direction of travel.
 *
 * INTEGRATION. Add `group` to the scene once, then call `tick` every frame with the seconds
 * elapsed since the shot was fired. Every pose is a closed-form function of `elapsed`: there is
 * no accumulated state, so slow frames, high refresh rates, scrubbing and replays all agree.
 *
 * OWNERSHIP. The effect owns `group`, its children, and `group.visible`. To hide the effect for
 * another reason, hide a parent. It adds no light, since changing the light count would make the
 * renderer recompile host materials. `from` and `to` are only read.
 */
import * as THREE from 'three';

/** Seconds from the shot until nothing remains visible. */
export const SALVO_DURATION = 1.04;
/** Seconds from the shot until all three bolts strike the hull together. */
export const SALVO_IMPACT = 0.42;
/** Distance from the firing ship's centre to its muzzle, for hulls about 2 units long. */
export const SALVO_MUZZLE_OFFSET = 0.95;
/** Distance from the target's centre to the struck hull surface. */
export const SALVO_HULL_OFFSET = 0.8;

/** -1 is the blue-white team, 1 is the copper-orange team. */
export type SalvoSide = -1 | 1;

export interface SalvoTrace {
  readonly group: THREE.Group;
  /**
   * @param elapsed absolute seconds since the shot; outside [0, SALVO_DURATION) nothing shows
   * @param from centre of the firing ship
   * @param to centre of the target ship
   * @param side team colour; any unexpected value falls back to blue-white
   * @param lethal adds the second flash and shock ring
   * @param reduced reduced motion: nothing shows, the host supplies a static annotation
   */
  tick(
    elapsed: number,
    from: THREE.Vector3,
    to: THREE.Vector3,
    side: SalvoSide,
    lethal: boolean,
    reduced: boolean,
    muzzleKnown?: boolean,
    impactKnown?: boolean,
  ): void;
  /** Frees owned GPU resources and detaches the group. Safe to call more than once. */
  dispose(): void;
}

/** Shortest separation at which the full muzzle and hull offsets apply. */
const NOMINAL_MIN_SEPARATION = 3;
const MIN_SEPARATION = 0.05;
const GLINT_END = 0.3;
const CONTACT_SPAN = 0.2;
const PULSE_SPAN = 0.38;
const LETHAL_START = 0.47;
const LETHAL_SPAN = SALVO_DURATION - LETHAL_START;
const SPARKS_LETHAL = 24;
const SPARKS_STANDARD = 14;
const SPARK_DRAG = 5;
const BOLT_SPIN = 14;

/**
 * The earliest bolt flies the widest arc and the last one flies almost straight. That is why
 * bolts launched at different times can strike at the same instant at similar speeds.
 */
const LANE_PLAN = [
  { launch: 0.05, lateral: -1, lift: 0.35 },
  { launch: 0.1, lateral: 0.8, lift: 0.25 },
  { launch: 0.15, lateral: 0.12, lift: 0.1 },
] as const;

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const BLUE = { core: new THREE.Color(0xbfe0ff), mantle: new THREE.Color(0x4f9dff) };
const COPPER = { core: new THREE.Color(0xffcf9c), mantle: new THREE.Color(0xe8782f) };

const ignoreRaycast = (): void => {};

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

const smooth = (start: number, end: number, value: number): number => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};

const easeOut = (value: number): number => 1 - (1 - clamp(value, 0, 1)) ** 3;

/** Mulberry32. The unsigned shift also maps NaN and infinities to seed 0. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Solid of revolution around +Z from [radius, z] pairs listed by increasing z. */
function turn(profile: ReadonlyArray<readonly [number, number]>, segments: number) {
  const points = profile.map(([radius, z]) => new THREE.Vector2(radius, z));
  return new THREE.LatheGeometry(points, segments).rotateX(Math.PI / 2);
}

/** Moves every vertex once, at creation time, then rebuilds the normals. */
function reshape(geometry: THREE.BufferGeometry, move: (vertex: THREE.Vector3) => void) {
  const position = geometry.getAttribute('position');
  if (!(position instanceof THREE.BufferAttribute)) return geometry;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    move(vertex.fromBufferAttribute(position, i));
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Jagged closed solid. Coincident vertices share one radius so the surface never cracks. */
function createBurstGeometry(random: () => number): THREE.BufferGeometry {
  const radii = new Map<string, number>();
  return reshape(new THREE.IcosahedronGeometry(1, 1), (vertex) => {
    const key = vertex
      .toArray()
      .map((n) => Math.round(n * 1000))
      .join(',');
    const radius = radii.get(key) ?? 0.6 + 0.4 * random();
    radii.set(key, radius);
    vertex.multiplyScalar(radius);
  });
}

function glow(emissiveIntensity: number, transparent: boolean, flatShading: boolean) {
  return new THREE.MeshStandardMaterial({
    color: 0x141a24,
    metalness: 0.2,
    roughness: 0.35,
    emissive: 0xffd9a0,
    emissiveIntensity,
    flatShading,
    transparent,
    depthWrite: !transparent,
  });
}

/** Sparks fly back towards the shooter, in directions relative to the line of fire. */
function createSpark(random: () => number) {
  const z = -(0.2 + 0.8 * random());
  const angle = random() * Math.PI * 2;
  const radial = Math.sqrt(Math.max(0, 1 - z * z));
  return {
    x: Math.cos(angle) * radial,
    y: Math.sin(angle) * radial,
    z,
    speed: 2.2 + 3.3 * random(),
    size: 0.018 + 0.018 * random(),
    life: 0.2 + 0.4 * random(),
  };
}

export function createSalvoTrace(seed: number): SalvoTrace {
  const random = createRandom(seed);
  const lanes = LANE_PLAN.map((lane) => ({
    launch: lane.launch,
    lateral: lane.lateral * (0.88 + 0.24 * random()),
    lift: lane.lift * (0.88 + 0.24 * random()),
    phase: random() * Math.PI * 2,
  }));
  const sparkPlan = Array.from({ length: SPARKS_LETHAL }, () => createSpark(random));

  const glintGeometry = turn(
    [
      [0, -0.3],
      [0.28, -0.12],
      [0.55, 0],
      [0.3, 0.06],
      [0.16, 0.3],
      [0, 1],
    ],
    8,
  );
  const coreGeometry = turn(
    [
      [0, -0.5],
      [0.035, -0.36],
      [0.06, -0.1],
      [0.085, 0.18],
      [0.07, 0.34],
      [0, 0.5],
    ],
    10,
  );
  // Twisting the six-sided mantle makes its facets read as rifling while it spins.
  const mantleGeometry = reshape(
    turn(
      [
        [0.012, -0.5],
        [0.08, -0.3],
        [0.13, -0.08],
        [0.155, 0.12],
        [0.11, 0.28],
        [0.03, 0.38],
      ],
      6,
    ),
    (vertex) => vertex.applyAxisAngle(AXIS_Z, vertex.z * 2.4),
  );
  const burstGeometry = createBurstGeometry(random);
  const ringGeometry = new THREE.TorusGeometry(1, 0.05, 8, 40);

  // The warm default emissive stays on the glint; `tint` recolours all the others.
  const coreMaterial = glow(1.8, false, false);
  const mantleMaterial = glow(1.1, true, true);
  const contactMaterial = glow(1.8, true, true);
  const pulseMaterial = glow(1.4, true, false);
  const burstMaterial = glow(1.9, true, true);
  const shockMaterial = glow(1.4, true, false);
  mantleMaterial.opacity = 0.42;

  const group = new THREE.Group();
  group.name = 'salvo-trace';
  const meshes: THREE.Mesh[] = [];
  const owned = new Set<{ dispose(): void }>();

  function add<T extends THREE.Mesh>(name: string, mesh: T): T {
    mesh.name = `salvo-${name}`;
    // Instance bounds would go stale as bolts move, and a handful of draws is not worth culling.
    mesh.frustumCulled = false;
    // The effect must never intercept picking meant for the ships.
    mesh.raycast = ignoreRaycast;
    owned.add(mesh.geometry);
    for (const material of [mesh.material].flat()) owned.add(material);
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  }

  function addPool(
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
  ): THREE.InstancedMesh {
    const pool = add(name, new THREE.InstancedMesh(geometry, material, capacity));
    pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    owned.add(pool);
    return pool;
  }

  const glint = add('glint', new THREE.Mesh(glintGeometry, glow(1.7, false, true)));
  const cores = addPool('cores', coreGeometry, coreMaterial, lanes.length);
  const mantles = addPool('mantles', mantleGeometry, mantleMaterial, lanes.length);
  const contact = add('contact', new THREE.Mesh(burstGeometry, contactMaterial));
  const pulse = add('pulse', new THREE.Mesh(ringGeometry, pulseMaterial));
  const sparks = addPool('sparks', new THREE.OctahedronGeometry(1, 0), coreMaterial, SPARKS_LETHAL);
  const burst = add('burst', new THREE.Mesh(burstGeometry, burstMaterial));
  const shock = add('shock', new THREE.Mesh(ringGeometry, shockMaterial));
  // The torus axis is +Z; this lays the lethal shock ring flat on the battle plane.
  shock.quaternion.setFromAxisAngle(AXIS_X, -Math.PI / 2);

  // Firing frame and scratch values, reused by every tick so that a frame allocates nothing.
  const forward = new THREE.Vector3();
  const lateral = new THREE.Vector3();
  const lift = new THREE.Vector3();
  const muzzle = new THREE.Vector3();
  const impact = new THREE.Vector3();
  const position = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const facing = new THREE.Quaternion();
  const orientation = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  let travel = 0;
  let tintedSide: SalvoSide | 0 = 0;
  let disposed = false;

  function showPool(pool: THREE.InstancedMesh, live: number): void {
    pool.count = live;
    pool.visible = live > 0;
    if (live > 0) pool.instanceMatrix.needsUpdate = true;
  }

  function hide(): void {
    group.visible = false;
    for (let i = 0; i < meshes.length; i += 1) {
      const mesh = meshes[i];
      if (mesh) mesh.visible = false;
    }
    showPool(cores, 0);
    showPool(mantles, 0);
    showPool(sparks, 0);
  }

  /** Adds an offset given along the lateral, lift and forward axes of the firing frame. */
  function shift(target: THREE.Vector3, x: number, y: number, z: number): THREE.Vector3 {
    return target.addScaledVector(lateral, x).addScaledVector(lift, y).addScaledVector(forward, z);
  }

  /** Builds the firing frame. Returns false when the two positions define no usable direction. */
  function aim(from: THREE.Vector3, to: THREE.Vector3, muzzleKnown = false, impactKnown = false): boolean {
    forward.subVectors(to, from);
    const separation = forward.length();
    if (!Number.isFinite(separation) || separation < MIN_SEPARATION) return false;
    forward.divideScalar(separation);
    lateral.crossVectors(AXIS_Y, forward);
    if (lateral.lengthSq() < 1e-6) lateral.copy(AXIS_X);
    lateral.normalize();
    lift.crossVectors(forward, lateral).normalize();
    facing.setFromRotationMatrix(matrix.makeBasis(lateral, lift, forward));
    // Ships closer than the nominal range shrink both offsets, so the bolts always fly forward.
    const fit = Math.min(1, separation / NOMINAL_MIN_SEPARATION);
    const lead = muzzleKnown ? 0 : SALVO_MUZZLE_OFFSET * fit;
    const inset = impactKnown ? 0 : SALVO_HULL_OFFSET * fit;
    muzzle.copy(from).addScaledVector(forward, lead);
    impact.copy(to).addScaledVector(forward, -inset);
    travel = separation - lead - inset;
    return true;
  }

  function tint(side: SalvoSide): void {
    if (side === tintedSide) return;
    tintedSide = side;
    const palette = side === 1 ? COPPER : BLUE;
    coreMaterial.emissive.copy(palette.core);
    contactMaterial.emissive.copy(palette.core);
    burstMaterial.emissive.copy(palette.core);
    mantleMaterial.emissive.copy(palette.mantle);
    pulseMaterial.emissive.copy(palette.mantle);
    shockMaterial.emissive.copy(palette.mantle);
  }

  function poseGlint(elapsed: number): void {
    glint.visible = elapsed < GLINT_END;
    // Launches only nudge the size: brightness stays steady to avoid a strobing muzzle.
    let kick = 0;
    for (let i = 0; i < lanes.length; i += 1) {
      const launch = lanes[i]?.launch ?? Infinity;
      if (elapsed >= launch) kick = Math.max(kick, Math.exp((launch - elapsed) * 24));
    }
    const swell = 0.7 + 0.3 * smooth(0, 0.05, elapsed);
    const fade = 1 - smooth(0.16, GLINT_END, elapsed);
    glint.position.copy(muzzle);
    glint.quaternion.copy(facing);
    glint.scale.setScalar(0.34 * swell * fade * (1 + 0.12 * kick));
  }

  function poseBolts(elapsed: number, side: SalvoSide): void {
    const fullLength = clamp(travel * 0.11, 0.42, 1.25);
    const bow = clamp(travel * 0.06, 0.12, 0.6);
    let live = 0;
    for (let i = 0; i < lanes.length && elapsed < SALVO_IMPACT; i += 1) {
      const lane = lanes[i];
      if (!lane || elapsed <= lane.launch) continue;
      const flight = (elapsed - lane.launch) / (SALVO_IMPACT - lane.launch);
      const progress = flight * (0.82 + 0.18 * flight);
      const arch = 4 * progress * (1 - progress) * bow;
      const slope = 4 * (1 - 2 * progress) * bow;
      shift(direction.set(0, 0, 0), lane.lateral * slope, lane.lift * slope, travel).normalize();
      // The nose follows the arc. The body grows out of the muzzle and never trails behind it.
      const length = Math.min(fullLength, travel * progress);
      const girth = Math.min(1, 0.35 + length / fullLength);
      shift(position.copy(muzzle), lane.lateral * arch, lane.lift * arch, travel * progress);
      position.addScaledVector(direction, -length / 2);
      roll.setFromAxisAngle(AXIS_Z, side * (lane.phase + elapsed * BOLT_SPIN));
      orientation.setFromUnitVectors(AXIS_Z, direction).multiply(roll);
      matrix.compose(position, orientation, scale.set(girth, girth, length));
      cores.setMatrixAt(live, matrix);
      mantles.setMatrixAt(live, matrix);
      live += 1;
    }
    showPool(cores, live);
    showPool(mantles, live);
  }

  function poseImpact(age: number): void {
    contact.visible = age >= 0 && age < CONTACT_SPAN;
    contact.position.copy(impact);
    contact.quaternion.copy(facing);
    contact.scale.setScalar(0.18 + 0.24 * easeOut(age / 0.1));
    contactMaterial.opacity = 1 - smooth(0.05, CONTACT_SPAN, age);

    const phase = clamp(age / PULSE_SPAN, 0, 1);
    const radius = 0.16 + 0.84 * easeOut(phase);
    pulse.visible = age >= 0 && age < PULSE_SPAN;
    pulse.position.copy(impact);
    pulse.quaternion.copy(facing);
    pulse.scale.set(radius, radius, radius * (1 - 0.5 * phase));
    pulseMaterial.opacity = 0.85 * (1 - phase) ** 2;
  }

  function poseSparks(age: number, lethal: boolean): void {
    const available = age < 0 ? 0 : lethal ? SPARKS_LETHAL : SPARKS_STANDARD;
    let live = 0;
    for (let i = 0; i < available; i += 1) {
      const spark = sparkPlan[i];
      if (!spark || age >= spark.life) continue;
      const fade = 1 - age / spark.life;
      const width = spark.size * fade;
      const reach = (spark.speed * (1 - Math.exp(-SPARK_DRAG * age))) / SPARK_DRAG;
      shift(direction.set(0, 0, 0), spark.x, spark.y, spark.z).normalize();
      position.copy(impact).addScaledVector(direction, reach);
      orientation.setFromUnitVectors(AXIS_Z, direction);
      scale.set(width, width, spark.size * (1.5 + 3 * fade));
      sparks.setMatrixAt(live, matrix.compose(position, orientation, scale));
      live += 1;
    }
    showPool(sparks, live);
  }

  function poseLethal(age: number, lethal: boolean, target: THREE.Vector3): void {
    const phase = clamp(age / LETHAL_SPAN, 0, 1);
    burst.visible = lethal && age >= 0;
    burst.position.copy(target);
    burst.quaternion.copy(facing).multiply(roll.setFromAxisAngle(AXIS_Z, phase * 0.6));
    burst.scale.setScalar(0.35 + 0.75 * easeOut(phase));
    burstMaterial.opacity = 0.9 * (1 - smooth(0.15, 1, phase));
    burstMaterial.emissiveIntensity = 0.3 + 1.6 * (1 - phase);

    const radius = 0.4 + 1.5 * easeOut(phase);
    shock.visible = burst.visible;
    shock.position.copy(target);
    shock.scale.set(radius, radius, radius * (1 - 0.5 * phase));
    shockMaterial.opacity = 0.7 * (1 - phase) ** 2;
  }

  hide();

  return {
    group,
    tick(elapsed, from, to, side, lethal, reduced, muzzleKnown, impactKnown) {
      if (disposed) return;
      // Written as a positive range test so that NaN is rejected as well.
      const inRange = elapsed >= 0 && elapsed < SALVO_DURATION;
      if (reduced || !inRange || !aim(from, to, muzzleKnown, impactKnown)) return hide();
      const team: SalvoSide = side === 1 ? 1 : -1;
      group.visible = true;
      tint(team);
      poseGlint(elapsed);
      poseBolts(elapsed, team);
      poseImpact(elapsed - SALVO_IMPACT);
      poseSparks(elapsed - SALVO_IMPACT, lethal);
      poseLethal(elapsed - LETHAL_START, lethal, to);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      hide();
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
  };
}
