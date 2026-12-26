/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LINE_JAMMER_OPERATOR, lineJammer, type LineJammer } from './lineJammer';

const TAU = Math.PI * 2;
const FRAME = 1 / 60;
const BANKS = [0, 1, 2, 3] as const;

/** Mechanism lengths, restated here so the tests check them independently. */
const ROD = Math.sqrt(0.055 ** 2 + 0.2 ** 2 - 0.075 ** 2);
const HALF_SWEEP = Math.asin(0.055 / 0.075);
const DEPLOYED = -THREE.MathUtils.degToRad(12);
const STOWED = -THREE.MathUtils.degToRad(84);

const alive: LineJammer[] = [];

function create(seed = 7): LineJammer {
  const jammer = lineJammer(seed);
  alive.push(jammer);
  return jammer;
}

afterEach(() => {
  for (const jammer of alive.splice(0)) jammer.dispose();
});

function part(jammer: LineJammer, name: string): THREE.Object3D {
  const found = jammer.group.getObjectByName(`line-jammer:${name}`);
  if (!found) throw new Error(`missing part ${name}`);
  return found;
}

function meshesOf(jammer: LineJammer): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  jammer.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function surfaceOf(object: THREE.Object3D): THREE.MeshStandardMaterial {
  const surface = (object as THREE.Mesh).material;
  if (!(surface instanceof THREE.MeshStandardMaterial)) throw new Error('expected one PBR material');
  return surface;
}

function glow(jammer: LineJammer, bank: number): number {
  return surfaceOf(part(jammer, `hazard-${bank}`)).emissiveIntensity;
}

function traceMesh(jammer: LineJammer): THREE.InstancedMesh {
  return part(jammer, 'trace') as THREE.InstancedMesh;
}

function traceHeights(jammer: LineJammer): number[] {
  const trace = traceMesh(jammer);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const heights: number[] = [];
  for (let i = 0; i < trace.count; i += 1) {
    trace.getMatrixAt(i, matrix);
    heights.push(scale.setFromMatrixScale(matrix).y);
  }
  return heights;
}

function run(jammer: LineJammer, seconds: number, progress: number, hz = 60): void {
  const frames = Math.round(seconds * hz);
  for (let i = 0; i < frames; i += 1) jammer.tick(1 / hz, progress, false);
}

/** Every animated number of the station. */
function snapshot(jammer: LineJammer): number[] {
  const values: number[] = [];
  for (const name of ['array', 'crank', 'link', 'dish', 'actuator', 'ram', 'intake', 'lever']) {
    const { position, rotation } = part(jammer, name);
    values.push(position.x, position.y, position.z, rotation.x, rotation.y, rotation.z);
  }
  for (const bank of BANKS) values.push(glow(jammer, bank));
  values.push(surfaceOf(part(jammer, 'telemetry')).emissiveIntensity, ...traceHeights(jammer));
  return values;
}

function expectFinite(jammer: LineJammer): void {
  expect(snapshot(jammer).every(Number.isFinite)).toBe(true);
}

function forwardTurn(from: number, to: number): number {
  const turn = (((to - from) % TAU) + TAU) % TAU;
  // Rounding noise around zero must not read as a full revolution.
  return TAU - turn < 1e-9 ? 0 : turn;
}

function bounds(jammer: LineJammer): THREE.Box3 {
  jammer.group.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(jammer.group, true);
}

function checksum(jammer: LineJammer): number {
  let hash = 17;
  for (const mesh of meshesOf(jammer)) {
    for (const name of ['position', 'color']) {
      if (!mesh.geometry.hasAttribute(name)) continue;
      const attribute = mesh.geometry.getAttribute(name);
      for (let i = 0; i < attribute.count; i += 1) {
        const mixed = attribute.getX(i) * 7 + attribute.getY(i) * 31 + attribute.getZ(i) * 131;
        hash = (Math.imul(hash, 33) + Math.round(mixed * 1e4)) | 0;
      }
    }
  }
  return hash;
}

describe('lineJammer: model', () => {
  it('stays within the draw budget, shadow casters included', () => {
    const meshes = meshesOf(create());
    const casters = meshes.filter((mesh) => mesh.castShadow);
    expect(meshes.length + casters.length).toBeLessThanOrEqual(23);
    expect(meshes.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
  });

  it('uses only solid PBR meshes, without lights, sprites, points, lines or textures', () => {
    const jammer = create();
    jammer.group.traverse((object) => {
      expect(object instanceof THREE.Mesh || object instanceof THREE.Group).toBe(true);
    });
    for (const mesh of meshesOf(jammer)) {
      const surface = surfaceOf(mesh);
      expect(surface.transparent).toBe(false);
      for (const map of [
        surface.map,
        surface.normalMap,
        surface.roughnessMap,
        surface.metalnessMap,
        surface.emissiveMap,
      ]) {
        expect(map).toBeNull();
      }
    }
  });

  it('has well-formed buffers and a moderate triangle count', () => {
    let triangles = 0;
    for (const mesh of meshesOf(create())) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error('expected indexed geometry');
      expect(normal.count).toBe(position.count);
      expect(index.count % 3).toBe(0);
      let sound = true;
      for (let i = 0; i < position.count; i += 1) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        sound &&= Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i));
        sound &&= Math.abs(length - 1) < 1e-3;
      }
      for (let i = 0; i < index.count; i += 1) sound &&= index.getX(i) < position.count;
      expect(sound, mesh.name).toBe(true);
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      triangles += (index.count / 3) * copies;
    }
    expect(triangles).toBeGreaterThan(1000);
    expect(triangles).toBeLessThan(25000);
  });

  it('is 1.27 high on a 0.82 square footprint', () => {
    const { min, max } = bounds(create());
    expect(min.y).toBeCloseTo(0, 4);
    expect(max.y).toBeCloseTo(1.27, 4);
    expect(min.x).toBeCloseTo(-0.41, 4);
    expect(max.x).toBeCloseTo(0.41, 4);
    expect(min.z).toBeCloseTo(-0.41, 4);
    expect(max.z).toBeCloseTo(0.41, 4);
  });

  it('never leaves its envelope while scanning, folding and coasting', () => {
    const jammer = create(21);
    const inside = () => {
      const { min, max } = bounds(jammer);
      const slack = 1e-4;
      return (
        min.y >= -slack &&
        max.y <= 1.27 + slack &&
        Math.min(min.x, min.z) >= -0.41 - slack &&
        Math.max(max.x, max.z) <= 0.41 + slack
      );
    };
    for (let i = 0; i <= 40; i += 1) {
      run(jammer, 0.4, i / 40);
      expect(inside(), `progress ${i / 40}`).toBe(true);
    }
  });

  it('puts the controls on the -X side at a height of 0.12', () => {
    const jammer = create();
    const lever = part(jammer, 'lever').position;
    expect(lever.x).toBeLessThan(-0.3);
    expect(Math.abs(lever.y - 0.12)).toBeLessThan(0.01);
    expect(LINE_JAMMER_OPERATOR.x).toBeLessThan(-0.41);
    // A +Z-facing figure turned by `heading` looks towards +X, at the panel.
    expect(Math.sin(LINE_JAMMER_OPERATOR.heading)).toBeCloseTo(1, 6);
  });
});

describe('lineJammer: seeding', () => {
  it('is reproducible for a seed and varies between seeds', () => {
    const [a, b, c] = [create(42), create(42), create(43)];
    run(a, 2, 0);
    run(b, 2, 0);
    expect(checksum(a)).toBe(checksum(b));
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(checksum(a)).not.toBe(checksum(c));
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5, 2 ** 40, 0])(
    'accepts seed %s',
    (seed) => {
      const jammer = create(seed);
      run(jammer, 0.5, 0.5);
      expectFinite(jammer);
    },
  );
});

describe('lineJammer: active', () => {
  it('sweeps the front sector evenly on both sides', () => {
    const jammer = create();
    const array = part(jammer, 'array');
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < 720; i += 1) {
      jammer.tick(FRAME, 0, false);
      low = Math.min(low, array.rotation.y);
      high = Math.max(high, array.rotation.y);
    }
    expect(low).toBeCloseTo(-HALF_SWEEP, 2);
    expect(high).toBeCloseTo(HALF_SWEEP, 2);
    expect(low).toBeGreaterThanOrEqual(-HALF_SWEEP - 1e-6);
    expect(high).toBeLessThanOrEqual(HALF_SWEEP + 1e-6);
  });

  it('keeps the connecting rod attached to the rocker arm at every angle', () => {
    const jammer = create();
    const array = part(jammer, 'array');
    const link = part(jammer, 'link');
    const tip = new THREE.Vector3();
    const reference = new THREE.Vector3();
    for (let i = 0; i < 60; i += 1) {
      run(jammer, 0.1, 0);
      jammer.group.updateMatrixWorld(true);
      array.worldToLocal(link.localToWorld(tip.set(0, 0, ROD)));
      if (i === 0) reference.copy(tip);
      expect(tip.distanceTo(reference)).toBeLessThan(1e-6);
    }
    expect(Math.hypot(reference.x, reference.z)).toBeCloseTo(0.075, 6);
  });

  it('runs the intake, lights every bank and shows a live trace', () => {
    const jammer = create();
    run(jammer, 1, 0);
    const intake = part(jammer, 'intake');
    const before = intake.rotation.x;
    const heights = traceHeights(jammer);
    jammer.tick(FRAME, 0, false);
    expect(forwardTurn(before, intake.rotation.x)).toBeCloseTo(9 * FRAME, 4);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBeGreaterThan(1.4);
    expect(Math.max(...heights)).toBeGreaterThan(0.01);
    run(jammer, 0.5, 0);
    expect(traceHeights(jammer)).not.toEqual(heights);
  });

  it('swells its lamps gently instead of flashing', () => {
    const jammer = create();
    jammer.tick(FRAME, 0, false);
    for (const bank of BANKS) {
      let previous = glow(jammer, bank);
      let direction = 0;
      let reversals = 0;
      let largestStep = 0;
      for (let i = 0; i < 600; i += 1) {
        jammer.tick(FRAME, 0, false);
        const current = glow(jammer, bank);
        const change = current - previous;
        largestStep = Math.max(largestStep, Math.abs(change));
        if (Math.sign(change) !== 0 && Math.sign(change) !== direction) {
          direction = Math.sign(change);
          reversals += 1;
        }
        previous = current;
      }
      expect(reversals).toBeLessThanOrEqual(10);
      expect(largestStep).toBeLessThan(0.02);
    }
  });
});

describe('lineJammer: shutdown', () => {
  it('coasts to a complete stop, slowing down all the way', () => {
    const jammer = create();
    run(jammer, 3, 0);
    for (const [name, axis] of [
      ['crank', 'y'],
      ['intake', 'x'],
    ] as const) {
      expect(part(jammer, name).rotation[axis]).toBeGreaterThanOrEqual(0);
    }
    const crank = part(jammer, 'crank');
    const intake = part(jammer, 'intake');
    let crankTurn = Infinity;
    let intakeTurn = Infinity;
    for (let i = 0; i < 240; i += 1) {
      const crankBefore = crank.rotation.y;
      const intakeBefore = intake.rotation.x;
      jammer.tick(FRAME, 1, false);
      const nextCrank = forwardTurn(crankBefore, crank.rotation.y);
      const nextIntake = forwardTurn(intakeBefore, intake.rotation.x);
      expect(nextCrank).toBeLessThanOrEqual(crankTurn + 1e-9);
      expect(nextIntake).toBeLessThanOrEqual(intakeTurn + 1e-9);
      crankTurn = nextCrank;
      intakeTurn = nextIntake;
      if (i === 30) {
        // Half a second after the cut, inertia still carries both rotors.
        expect(crankTurn).toBeGreaterThan(0.005);
        expect(intakeTurn).toBeGreaterThan(0.03);
      }
    }
    expect(crankTurn).toBe(0);
    expect(intakeTurn).toBe(0);
  });

  it('dims the banks from top to bottom as progress rises', () => {
    // Settled lit banks per progress value.
    const expected: ReadonlyArray<readonly [number, readonly boolean[]]> = [
      [0, [true, true, true, true]],
      [0.25, [true, true, true, true]],
      [0.45, [false, true, true, true]],
      [0.6, [false, false, true, true]],
      [0.75, [false, false, false, true]],
      [0.9, [false, false, false, false]],
      [1, [false, false, false, false]],
    ];
    const jammer = create();
    for (const [progress, lit] of expected) {
      run(jammer, 10, progress);
      expect(
        BANKS.map((bank) => glow(jammer, bank) > 0.5),
        `progress ${progress}`,
      ).toEqual(lit);
    }
  });

  it('keeps the stagger when progress jumps straight to 1', () => {
    const jammer = create();
    run(jammer, 1, 0);
    const darkAt = BANKS.map(() => Infinity);
    for (let i = 0; i < 300; i += 1) {
      jammer.tick(FRAME, 1, false);
      for (const bank of BANKS) {
        if (glow(jammer, bank) < 0.48) darkAt[bank] = Math.min(darkAt[bank] ?? Infinity, i);
      }
    }
    expect(darkAt.every(Number.isFinite)).toBe(true);
    expect(new Set(darkAt).size).toBe(BANKS.length);
    expect(darkAt).toEqual([...darkAt].sort((a, b) => a - b));
  });

  it('folds the dish back smoothly, without overshoot', () => {
    const jammer = create();
    const dish = part(jammer, 'dish');
    run(jammer, 1, 0);
    expect(dish.rotation.x).toBeCloseTo(DEPLOYED, 6);
    let previous = dish.rotation.x;
    for (let i = 0; i < 600; i += 1) {
      jammer.tick(FRAME, 1, false);
      expect(dish.rotation.x).toBeLessThanOrEqual(previous + 1e-9);
      expect(previous - dish.rotation.x).toBeLessThan(0.03);
      previous = dish.rotation.x;
    }
    expect(previous).toBeCloseTo(STOWED, 6);
  });

  it('keeps the telescopic actuator engaged and pinned to the dish', () => {
    const jammer = create();
    const dish = part(jammer, 'dish');
    const actuator = part(jammer, 'actuator');
    const ram = part(jammer, 'ram');
    const lug = new THREE.Vector3();
    for (let i = 0; i <= 20; i += 1) {
      run(jammer, 0.5, i / 20);
      jammer.group.updateMatrixWorld(true);
      dish.worldToLocal(ram.getWorldPosition(lug));
      expect(lug.distanceTo(new THREE.Vector3(0, -0.07, 0.02))).toBeLessThan(1e-6);
      const length = ram.position.distanceTo(actuator.position);
      expect(length).toBeGreaterThan(0.135);
      expect(length).toBeLessThan(2 * 0.135);
      // The barrel points at the lug, and the ram slides along the barrel.
      const axis = new THREE.Vector3(0, 1, 0).applyEuler(actuator.rotation);
      const aim = ram.position.clone().sub(actuator.position).normalize();
      expect(axis.dot(aim)).toBeCloseTo(1, 6);
      expect(ram.rotation.x).toBe(actuator.rotation.x);
    }
  });

  it('ends safe: dark hazards, flat trace, steady green, thrown lever', () => {
    const jammer = create();
    run(jammer, 2, 0);
    run(jammer, 12, 1);
    const settled = snapshot(jammer);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBe(0);
    for (const height of traceHeights(jammer)) expect(height).toBeCloseTo(0.003, 6);
    const green = surfaceOf(part(jammer, 'telemetry'));
    expect(green.emissiveIntensity).toBeCloseTo(0.6, 6);
    expect(green.emissive.g).toBeGreaterThan(green.emissive.r);
    expect(part(jammer, 'lever').rotation.x).toBeCloseTo(2.6, 6);
    run(jammer, 5, 1);
    expect(snapshot(jammer)).toEqual(settled);
  });

  it('never bursts: no brightening, scaling, hiding or added parts', () => {
    const jammer = create();
    run(jammer, 3, 0);
    const parts = meshesOf(jammer).length;
    for (let i = 0; i < 600; i += 1) {
      jammer.tick(FRAME, Math.min(1, i / 300), false);
      for (const bank of BANKS) expect(glow(jammer, bank)).toBeLessThanOrEqual(1.6);
      expect(surfaceOf(part(jammer, 'telemetry')).emissiveIntensity).toBeLessThanOrEqual(1);
    }
    expect(meshesOf(jammer)).toHaveLength(parts);
    jammer.group.traverse((object) => {
      expect(object.visible).toBe(true);
      expect(object.scale.toArray()).toEqual([1, 1, 1]);
    });
    expect(jammer.group.position.toArray()).toEqual([0, 0, 0]);
  });

  it('powers up again when the operator is interrupted', () => {
    const jammer = create();
    run(jammer, 1, 0);
    run(jammer, 6, 1);
    run(jammer, 12, 0);
    const crank = part(jammer, 'crank');
    const before = crank.rotation.y;
    jammer.tick(FRAME, 0, false);
    expect(forwardTurn(before, crank.rotation.y)).toBeCloseTo(1.2 * FRAME, 4);
    expect(part(jammer, 'dish').rotation.x).toBeCloseTo(DEPLOYED, 6);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBeGreaterThan(1.4);
  });

  it('does not replay the shutdown when first shown already on standby', () => {
    const jammer = create();
    jammer.tick(FRAME, 1, false);
    const first = snapshot(jammer);
    expect(part(jammer, 'dish').rotation.x).toBeCloseTo(STOWED, 6);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBe(0);
    run(jammer, 2, 1);
    expect(snapshot(jammer)).toEqual(first);
  });
});

describe('lineJammer: timing', () => {
  it.each([2, 10, 30, 144, 240])('reaches the same state at %i fps as at 60 fps', (hz) => {
    const reference = create(5);
    const other = create(5);
    for (const [jammer, rate] of [
      [reference, 60],
      [other, hz],
    ] as const) {
      jammer.tick(0, 0, false);
      run(jammer, 2, 0, rate);
      run(jammer, 1.5, 1, rate);
    }
    const expected = snapshot(reference);
    snapshot(other).forEach((value, i) => {
      const target = expected[i] ?? Number.NaN;
      // Compared on the circle, so a wrap at 2 pi is not a difference.
      expect(Math.cos(value)).toBeCloseTo(Math.cos(target), 3);
      expect(Math.sin(value)).toBeCloseTo(Math.sin(target), 3);
    });
  });

  it('caps a long stall', () => {
    const stalled = create(5);
    const capped = create(5);
    stalled.tick(3600, 0, false);
    capped.tick(0.5, 0, false);
    expect(snapshot(stalled)).toEqual(snapshot(capped));
  });

  it('ignores invalid times', () => {
    const jammer = create();
    run(jammer, 1, 0);
    const before = snapshot(jammer);
    for (const seconds of [Number.NaN, Infinity, -Infinity, -5, 0]) jammer.tick(seconds, 0, false);
    expect(snapshot(jammer)).toEqual(before);
  });

  it('clamps progress and holds the last valid value', () => {
    const wild = create(9);
    const tame = create(9);
    for (const [given, meant] of [
      [-3, 0],
      [Number.NaN, 0],
      [0.5, 0.5],
      [Number.NaN, 0.5],
      [Infinity, 0.5],
      [12, 1],
    ] as const) {
      run(wild, 0.5, given);
      run(tame, 0.5, meant);
      expect(snapshot(wild)).toEqual(snapshot(tame));
      expectFinite(wild);
    }
  });
});

describe('lineJammer: reduced motion', () => {
  it('holds a still pose that depends on progress alone', () => {
    const fresh = create(3);
    const worn = create(3);
    run(worn, 4.3, 0.4);
    for (const progress of [0, 0.3, 0.5, 0.7, 1]) {
      fresh.tick(FRAME, progress, true);
      const still = snapshot(fresh);
      for (let i = 0; i < 100; i += 1) fresh.tick(0.1, progress, true);
      expect(snapshot(fresh)).toEqual(still);
      worn.tick(5, progress, true);
      expect(snapshot(worn)).toEqual(still);
    }
  });

  it('faces the front and switches between two clear states', () => {
    const jammer = create();
    jammer.tick(FRAME, 0, true);
    expect(part(jammer, 'array').rotation.y).toBeCloseTo(0, 6);
    expect(part(jammer, 'dish').rotation.x).toBeCloseTo(DEPLOYED, 6);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBeGreaterThan(1.4);

    jammer.tick(FRAME, 1, true);
    expect(part(jammer, 'array').rotation.y).toBeCloseTo(0, 6);
    expect(part(jammer, 'dish').rotation.x).toBeCloseTo(STOWED, 6);
    for (const bank of BANKS) expect(glow(jammer, bank)).toBe(0);
    for (const height of traceHeights(jammer)) expect(height).toBeCloseTo(0.003, 6);
  });

  it('switches the dish once instead of animating it', () => {
    const jammer = create();
    const angles = new Set<number>();
    for (let i = 0; i <= 100; i += 1) {
      jammer.tick(FRAME, i / 100, true);
      angles.add(part(jammer, 'dish').rotation.x);
    }
    expect(angles.size).toBe(2);
  });

  it('resumes from the still pose without a jump', () => {
    const jammer = create();
    run(jammer, 2, 0);
    jammer.tick(FRAME, 0, true);
    const array = part(jammer, 'array');
    const parked = array.rotation.y;
    jammer.tick(FRAME, 0, false);
    expect(Math.abs(array.rotation.y - parked)).toBeLessThan(0.005);
    run(jammer, 2, 0);
    expect(Math.abs(array.rotation.y - parked)).toBeGreaterThan(0.05);
  });
});

describe('lineJammer: resources', () => {
  it('creates everything once and never re-uploads fixed buffers', () => {
    const jammer = create();
    const describeResources = () =>
      meshesOf(jammer).map((mesh) => ({
        mesh: mesh.uuid,
        geometry: mesh.geometry.uuid,
        material: surfaceOf(mesh).uuid,
        materialVersion: surfaceOf(mesh).version,
        versions: Object.values(mesh.geometry.attributes).map((attribute) =>
          attribute instanceof THREE.BufferAttribute ? attribute.version : -1,
        ),
      }));
    const before = describeResources();
    const pooled = traceMesh(jammer).instanceMatrix.array;
    for (let i = 0; i < 600; i += 1) jammer.tick(FRAME, i / 600, i % 50 === 0);
    expect(describeResources()).toEqual(before);
    expect(traceMesh(jammer).instanceMatrix.array).toBe(pooled);
  });

  it('stops uploading the trace once on standby', () => {
    const jammer = create();
    const { instanceMatrix } = traceMesh(jammer);
    run(jammer, 1, 0);
    const active = instanceMatrix.version;
    run(jammer, 10, 1);
    const standby = instanceMatrix.version;
    expect(standby).toBeGreaterThan(active);
    run(jammer, 5, 1);
    expect(instanceMatrix.version).toBe(standby);
  });

  it('shares no disposable resource between instances', () => {
    const [a, b] = [create(1), create(1)];
    const owned = new Set(meshesOf(a).flatMap((mesh) => [mesh.geometry.uuid, surfaceOf(mesh).uuid]));
    for (const mesh of meshesOf(b)) {
      expect(owned.has(mesh.geometry.uuid)).toBe(false);
      expect(owned.has(surfaceOf(mesh).uuid)).toBe(false);
    }
  });

  it('disposes each owned resource exactly once', () => {
    const jammer = create();
    const geometries = new Set(meshesOf(jammer).map((mesh) => mesh.geometry));
    const materials = new Set(meshesOf(jammer).map((mesh) => surfaceOf(mesh)));
    const released: string[] = [];
    for (const geometry of geometries) {
      geometry.addEventListener('dispose', () => released.push(geometry.uuid));
    }
    for (const surface of materials) {
      surface.addEventListener('dispose', () => released.push(surface.uuid));
    }
    const instances = vi.spyOn(traceMesh(jammer), 'dispose');

    jammer.dispose();
    jammer.dispose();

    expect(released).toHaveLength(geometries.size + materials.size);
    expect(new Set(released).size).toBe(released.length);
    expect(instances).toHaveBeenCalledTimes(1);
  });

  it('leaves host objects and host materials alone', () => {
    const jammer = create();
    const scene = new THREE.Scene();
    const sibling = new THREE.Group();
    scene.add(sibling, jammer.group);

    const hostGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const hostMaterial = new THREE.MeshStandardMaterial();
    const marker = new THREE.Mesh(hostGeometry, hostMaterial);
    jammer.group.add(marker);
    // A host may swap a material, for a highlight for instance.
    const dish = part(jammer, 'dish') as THREE.Mesh;
    const original = surfaceOf(dish);
    dish.material = hostMaterial;

    const hostReleased = vi.fn();
    const originalReleased = vi.fn();
    hostGeometry.addEventListener('dispose', hostReleased);
    hostMaterial.addEventListener('dispose', hostReleased);
    original.addEventListener('dispose', originalReleased);

    jammer.dispose();

    expect(hostReleased).not.toHaveBeenCalled();
    expect(originalReleased).toHaveBeenCalledTimes(1);
    expect(marker.parent).toBe(jammer.group);
    expect(jammer.group.parent).toBeNull();
    expect(scene.children).toEqual([sibling]);

    hostGeometry.dispose();
    hostMaterial.dispose();
  });

  it('ignores ticks after disposal', () => {
    const jammer = create();
    run(jammer, 1, 0);
    const last = snapshot(jammer);
    jammer.dispose();
    expect(() => jammer.tick(FRAME, 1, false)).not.toThrow();
    jammer.tick(FRAME, 1, true);
    expect(snapshot(jammer)).toEqual(last);
  });
});
