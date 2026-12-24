/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
import * as THREE from 'three';

/**
 * Exit trace: the signal carried by a one-way portal whose far end is gone.
 *
 * Local frame of the surviving ring: XY plane at z = 0, travel towards -Z.
 * One light runs through the whole signal every four seconds: it climbs both
 * arms of the ring, reaches the ochre witness, then recedes chevron by chevron.
 * Every pose is a pure function of (seconds, reducedMotion).
 */
export interface ExitTrace {
  group: THREE.Group;
  /** `seconds` is an absolute elapsed time, not a delta. */
  tick: (seconds: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

/** Seconds after which the whole effect repeats exactly. */
export const EXIT_TRACE_CYCLE = 12;

// Both periods divide EXIT_TRACE_CYCLE, so wrapping the clock leaves no seam.
const SWEEP_SECONDS = 4;
const DUST_SECONDS = 6;

// Beats of a sweep: eight lamps per arm, the witness, three chevrons.
const ARM_LAMPS = 8;
const BEATS = ARM_LAMPS + 4;
const FLASH_RISE = 0.06;
const FLASH_END = 0.42;

// Ring band: aperture .228, outer edge .325, metal assumed within |z| < .0485.
const FACE_Z = 0.056;
const WITNESS_RADIUS = 0.2765;
const WITNESS_SIZE = 0.026;
const LAMP_SIZE = 0.011;
const LAMP_OUTER_RADIUS = 0.296;
const LAMP_INNER_RADIUS = 0.262;
const LAMP_DEPTH = 0.01;
const LAMP_LEAN = 0.35;
const ARM_GAP = 0.36;
const ARM_STEP = 0.33;

// The first chevron stands proud of the screen, the other two lie beyond it:
// each side of the portal keeps at least one unobstructed mark.
const CHEVRONS = [
  { scale: 1, z: 0.055, peak: 0.72 },
  { scale: 0.68, z: -0.045, peak: 0.58 },
  { scale: 0.42, z: -0.13, peak: 0.46 },
] as const;
const CHEVRON_RAKE = 0.04;
const SEGMENTS = 3;

const GRAINS = 36;
const DUST_START_Z = 0.07;
const DUST_START_RADIUS = 0.12;
const DUST_TRAVEL = 0.3;
const DUST_SPREAD = 0.35;
const DUST_STRETCH = 4;
const DUST_ALPHA = 0.34;
const DUST_STILL_GAIN = 0.6;
const DUST_AXIS = new THREE.Vector3(0.38, -0.3, -0.87).normalize();

const CYAN = new THREE.Color(0xbfeaf0);
const OCHRE = new THREE.Color(0xc98a2b);
const DUST = new THREE.Color(0xb9b2a0);
const HOUSING = new THREE.Color(0x0b1216);
const HOUSING_ALPHA = 0.55;

/** Clock key of the reduced-motion pose, outside the [0, cycle) range. */
const STILL = -1;

interface Batch {
  mesh: THREE.InstancedMesh;
  /** Per-instance RGBA, read by three's stock vertex-colour path. */
  tint: THREE.InstancedBufferAttribute;
}

interface Pulse {
  beat: number;
  low: number;
  high: number;
  /** Level between low and high held by the reduced-motion pose. */
  rest: number;
}

interface Light extends Pulse {
  tint: THREE.InstancedBufferAttribute;
  index: number;
}

interface Grain {
  index: number;
  x: number;
  y: number;
  width: number;
  phase: number;
}

const { euclideanModulo, lerp, smoothstep } = THREE.MathUtils;

const frac = (value: number): number => value - Math.floor(value);

/** Soft attack, long decay, dark at both ends of the period. */
const flash = (age: number): number =>
  smoothstep(age, 0, FLASH_RISE) * (1 - smoothstep(age, FLASH_RISE, FLASH_END));

function createBatch(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
): Batch {
  const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  tint.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('color', tint);

  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  // Drawn after the plasma screen, which shares the same sorting origin.
  mesh.renderOrder = 2;
  // Instances move, so a cached bounding sphere would go stale.
  mesh.frustumCulled = false;
  // A signal must never steal a click from the portal behind it.
  mesh.raycast = () => undefined;
  return { mesh, tint };
}

export function createExitTrace(): ExitTrace {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  // Triangular prism in the XY plane, apex towards +Y.
  const lampGeometry = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2);
  const lampCount = 2 * (1 + 2 * ARM_LAMPS);
  const segmentCount = CHEVRONS.length * 2 * SEGMENTS;

  // Signal batches hold every dark housing first, then every lit lens.
  const lamps = createBatch('exit-trace-lamps', lampGeometry, material, lampCount * 2);
  const chevrons = createBatch(
    'exit-trace-chevrons',
    new THREE.BoxGeometry(1, 1, 1),
    material,
    segmentCount * 2,
  );
  const dust = createBatch(
    'exit-trace-dust',
    new THREE.OctahedronGeometry(1, 0),
    material,
    GRAINS,
  );
  const batches = [lamps, chevrons, dust];

  const group = new THREE.Group();
  group.name = 'exit-trace';
  group.add(...batches.map(({ mesh }) => mesh));

  const lights: Light[] = [];
  const position = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const rim = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  /** Places a housing and its lens at the current position, turn and size. */
  const addLight = (
    { mesh, tint }: Batch,
    slot: number,
    colour: THREE.Color,
    rimX: number,
    rimY: number,
    pulse: Pulse,
  ): void => {
    const index = mesh.count / 2 + slot;
    // Wider but thinner than the lens, so it outlines it from either side.
    rim.set(size.x * rimX, size.y * rimY, size.z / 2);
    mesh.setMatrixAt(slot, matrix.compose(position, turn, rim));
    tint.setXYZW(slot, HOUSING.r, HOUSING.g, HOUSING.b, HOUSING_ALPHA);
    mesh.setMatrixAt(index, matrix.compose(position, turn, size));
    tint.setXYZW(index, colour.r, colour.g, colour.b, 0);
    lights.push({ ...pulse, tint, index });
  };

  const zAxis = new THREE.Vector3(0, 0, 1);
  let slot = 0;
  for (const face of [1, -1]) {
    position.set(0, WITNESS_RADIUS, face * FACE_Z);
    turn.identity();
    size.set(WITNESS_SIZE, WITNESS_SIZE, LAMP_DEPTH);
    addLight(lamps, slot++, OCHRE, 1.35, 1.35, {
      beat: ARM_LAMPS,
      low: 0.6,
      high: 0.88,
      rest: 0.1,
    });

    size.set(LAMP_SIZE, LAMP_SIZE, LAMP_DEPTH);
    for (const side of [1, -1]) {
      for (let rank = 0; rank < ARM_LAMPS; rank++) {
        const nearness = rank / (ARM_LAMPS - 1);
        const angle = Math.PI / 2 + side * (ARM_GAP + (ARM_LAMPS - 1 - rank) * ARM_STEP);
        const radius = lerp(LAMP_OUTER_RADIUS, LAMP_INNER_RADIUS, nearness);
        position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, face * FACE_Z);
        // Points along the arc to the witness, leaning towards the aperture.
        turn.setFromAxisAngle(zAxis, angle - side * (Math.PI / 2 + LAMP_LEAN) - Math.PI / 2);
        addLight(lamps, slot++, CYAN, 1.35, 1.35, {
          beat: rank,
          low: 0.16,
          high: 0.78,
          rest: lerp(0.15, 0.5, nearness),
        });
      }
    }
  }

  const xAxis = new THREE.Vector3(1, 0, 0);
  const tip = new THREE.Vector3();
  const apex = new THREE.Vector3();
  const span = new THREE.Vector3();
  slot = 0;
  CHEVRONS.forEach(({ scale, z, peak }, rank) => {
    for (const side of [1, -1]) {
      tip.set(side * 0.15 * scale, -0.04 * scale, z);
      apex.set(0, 0.11 * scale, z - CHEVRON_RAKE);
      const length = tip.distanceTo(apex);
      // Always oriented towards +X, which keeps both arms mirror images.
      span.subVectors(tip, apex).multiplyScalar(side / length);
      turn.setFromUnitVectors(xAxis, span);
      size.set((length / SEGMENTS) * 0.74, 0.008 + 0.006 * scale, 0.006);
      for (let segment = 0; segment < SEGMENTS; segment++) {
        position.lerpVectors(tip, apex, (segment + 0.5) / SEGMENTS);
        addLight(chevrons, slot++, CYAN, 1.12, 1.6, {
          beat: ARM_LAMPS + 1 + rank,
          low: peak * 0.35,
          high: peak,
          rest: 0.5,
        });
      }
    }
  });

  // Irrational strides scatter the grains evenly without a random source.
  dust.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  turn.setFromUnitVectors(new THREE.Vector3(0, 1, 0), DUST_AXIS);
  const grains = Array.from({ length: GRAINS }, (_, index): Grain => {
    const radius = DUST_START_RADIUS * Math.sqrt((index + 0.5) / GRAINS);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const width = lerp(0.0014, 0.0028, frac(index * 0.569840291));
    dust.mesh.setMatrixAt(index, matrix.compose(position, turn, size.setScalar(width)));
    dust.tint.setXYZW(index, DUST.r, DUST.g, DUST.b, 0);
    return {
      index,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      width,
      phase: frac(index * 0.754877666),
    };
  });

  let shown = Number.NaN;
  let disposed = false;

  const show = (key: number): void => {
    // A paused clock or a held still pose costs no buffer upload.
    if (key === shown) return;
    shown = key;
    const still = key === STILL;
    const time = still ? 0 : key;

    for (const { tint, index, beat, low, high, rest } of lights) {
      const level = still ? rest : flash(frac(time / SWEEP_SECONDS - beat / BEATS));
      tint.setW(index, lerp(low, high, level));
    }

    const gain = DUST_ALPHA * (still ? DUST_STILL_GAIN : 1);
    const matrices = dust.mesh.instanceMatrix.array;
    for (const { index, x, y, width, phase } of grains) {
      const age = frac(time / DUST_SECONDS + phase);
      // Speed falls linearly to zero: streaks shorten into specks and vanish.
      const momentum = 1 - age;
      const travelled = 1 - momentum * momentum;
      const spread = 1 + DUST_SPREAD * travelled;
      const distance = DUST_TRAVEL * travelled;
      const length = width * (1 + DUST_STRETCH * momentum);
      // Only the long axis and the translation change; the rest stays cached.
      const offset = index * 16;
      matrices[offset + 4] = DUST_AXIS.x * length;
      matrices[offset + 5] = DUST_AXIS.y * length;
      matrices[offset + 6] = DUST_AXIS.z * length;
      matrices[offset + 12] = x * spread + DUST_AXIS.x * distance;
      matrices[offset + 13] = y * spread + DUST_AXIS.y * distance;
      matrices[offset + 14] = DUST_START_Z + DUST_AXIS.z * distance;
      dust.tint.setW(index, gain * smoothstep(age, 0, 0.14) * momentum);
    }

    dust.mesh.instanceMatrix.needsUpdate = true;
    for (const { tint } of batches) tint.needsUpdate = true;
  };

  // Until the first tick, show the pose that is safe for everyone.
  show(STILL);

  return {
    group,
    tick: (seconds, reducedMotion) => {
      if (disposed) return;
      if (reducedMotion) show(STILL);
      else show(Number.isFinite(seconds) ? euclideanModulo(seconds, EXIT_TRACE_CYCLE) : 0);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      // Emptied so that a late frame cannot upload the freed buffers again.
      group.clear();
      for (const { mesh } of batches) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}
