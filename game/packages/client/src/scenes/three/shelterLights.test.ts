/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  SHELTER_LIGHTS_PARTS as PARTS,
  SHELTER_LIGHTS_SPEC as SPEC,
  shelterLights,
  type ShelterLights,
} from './shelterLights';

const FRAME = 1 / 60;
const LEFT = 0;
const RIGHT = 1;
const WORK = 2;
const BEACONS = [LEFT, RIGHT] as const;
/** Longest possible start: slowest mast, then a complete fade. */
const SETTLE_SECONDS = SPEC.maxUnfoldSeconds + SPEC.fullFadeSeconds + 0.1;

function run(
  rig: ShelterLights,
  duration: number,
  alert: number,
  reduced = false,
  step = FRAME,
): void {
  const ticks = Math.round(duration / step);
  for (let i = 0; i < ticks; i += 1) rig.tick(step, alert, reduced);
}

function meshesOf(rig: ShelterLights): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  rig.group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function meshOf(rig: ShelterLights, name: string): THREE.Mesh {
  const mesh = rig.group.getObjectByName(name);
  if (!(mesh instanceof THREE.Mesh)) throw new Error(`Missing mesh ${name}`);
  return mesh;
}

function poolOf(rig: ShelterLights, name: string): THREE.InstancedMesh {
  const mesh = rig.group.getObjectByName(name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`Missing pool ${name}`);
  return mesh;
}

function tintsOf(pool: THREE.InstancedMesh): THREE.InstancedBufferAttribute {
  if (!pool.instanceColor) throw new Error(`Pool ${pool.name} has no tints`);
  return pool.instanceColor;
}

function axisOf(rig: ShelterLights, name: string, slot: number, column: number): THREE.Vector3 {
  const matrix = new THREE.Matrix4();
  poolOf(rig, name).getMatrixAt(slot, matrix);
  return new THREE.Vector3().setFromMatrixColumn(matrix, column);
}

/** 0 when the mast lies flat, 1 when it is upright. */
function upright(rig: ShelterLights, slot: number): number {
  return axisOf(rig, PARTS.masts, slot, 1).y;
}

/** Red channel of a beam. Both beacon hues have full red, so it follows brightness alone. */
function brightness(rig: ShelterLights, slot: number): number {
  return tintsOf(poolOf(rig, PARTS.beams)).getX(slot);
}

function heading(rig: ShelterLights, slot: number): number {
  const forward = axisOf(rig, PARTS.beams, slot, 2);
  return Math.atan2(forward.x, forward.z);
}

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Everything the GPU would receive from the pools. */
function snapshot(rig: ShelterLights): number[] {
  const values: number[] = [];
  for (const mesh of meshesOf(rig)) {
    if (!(mesh instanceof THREE.InstancedMesh)) continue;
    values.push(...Array.from(mesh.instanceMatrix.array));
    if (mesh.instanceColor) values.push(...Array.from(mesh.instanceColor.array));
  }
  return values;
}

function uploads(rig: ShelterLights): number {
  let versions = 0;
  for (const mesh of meshesOf(rig)) {
    if (!(mesh instanceof THREE.InstancedMesh)) continue;
    versions += mesh.instanceMatrix.version + (mesh.instanceColor?.version ?? 0);
  }
  return versions;
}

function expectClose(actual: number[], expected: number[], digits: number): void {
  expect(actual).toHaveLength(expected.length);
  let worst = 0;
  actual.forEach((value, i) => {
    worst = Math.max(worst, Math.abs(value - (expected[i] ?? Number.NaN)));
  });
  expect(worst).toBeCloseTo(0, digits);
}

/** Exact bounds from the vertices: the pools publish a conservative box, which proves nothing. */
function measure(meshes: THREE.Mesh[]): THREE.Box3 {
  const box = new THREE.Box3();
  const place = new THREE.Matrix4();
  const point = new THREE.Vector3();
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position');
    const pool = mesh instanceof THREE.InstancedMesh ? mesh : null;
    for (let slot = 0; slot < (pool ? pool.count : 1); slot += 1) {
      if (pool) pool.getMatrixAt(slot, place);
      else place.identity();
      for (let i = 0; i < position.count; i += 1) {
        point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(place);
        box.expandByPoint(point);
      }
    }
  }
  return box;
}

function expectInsideEnvelope(box: THREE.Box3): void {
  const slack = 1e-5;
  expect(box.min.x).toBeGreaterThanOrEqual(-SPEC.width / 2 - slack);
  expect(box.max.x).toBeLessThanOrEqual(SPEC.width / 2 + slack);
  expect(box.min.y).toBeGreaterThanOrEqual(-slack);
  expect(box.max.y).toBeLessThanOrEqual(SPEC.height + slack);
  expect(box.min.z).toBeGreaterThanOrEqual(-SPEC.depth / 2 - slack);
  expect(box.max.z).toBeLessThanOrEqual(SPEC.depth / 2 + slack);
}

describe('shelterLights: construction', () => {
  it('stays within ten draw calls and adds no light to the scene', () => {
    const rig = shelterLights(7);
    const meshes = meshesOf(rig);
    expect(meshes.map((mesh) => mesh.name).sort()).toEqual(Object.values(PARTS).sort());

    let draws = 0;
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      const material = mesh.material as THREE.Material;
      // A transparent double-sided material may be drawn twice.
      expect(material.transparent && material.side === THREE.DoubleSide).toBe(false);
      draws += mesh.castShadow ? 2 : 1;
    }
    expect(draws).toBeLessThanOrEqual(10);

    rig.group.traverse((object) => expect(object).not.toBeInstanceOf(THREE.Light));
    rig.dispose();
  });

  it('has a bounded triangle count and only finite, unit-length data', () => {
    const rig = shelterLights(7);
    let triangles = 0;
    for (const mesh of meshesOf(rig)) {
      const { geometry } = mesh;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      const instances = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      triangles += ((index ? index.count : position.count) / 3) * instances;

      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
      let worst = 0;
      for (let i = 0; i < normal.count; i += 1) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        worst = Math.max(worst, Math.abs(length - 1));
      }
      expect(worst, mesh.name).toBeLessThan(1e-3);
      if (index) {
        const highest = Array.from(index.array).reduce((max, value) => Math.max(max, value), 0);
        expect(highest).toBeLessThan(position.count);
      }
    }
    expect(triangles).toBeLessThan(16_000);
    rig.dispose();
  });

  it('rests on the roof and fills its footprint', () => {
    const rig = shelterLights(7);
    const chassis = measure([meshOf(rig, PARTS.chassis)]);
    expectInsideEnvelope(chassis);
    expect(chassis.min.y).toBeCloseTo(0, 5);
    expect(chassis.max.x - chassis.min.x).toBeGreaterThan(0.32);
    expect(chassis.max.z - chassis.min.z).toBeGreaterThan(0.16);

    run(rig, SETTLE_SECONDS, 1);
    expect(measure([poolOf(rig, PARTS.masts)]).max.y).toBeGreaterThan(0.13);
    rig.dispose();
  });

  it('starts folded and dark, before any tick', () => {
    const rig = shelterLights(7);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(0, 5);
      expect(brightness(rig, slot)).toBe(0);
    }
    expect(poolOf(rig, PARTS.beams).visible).toBe(false);
    rig.dispose();
  });

  it('is deterministic for a seed and varies between seeds', () => {
    const first = shelterLights(42);
    const twin = shelterLights(42);
    const other = shelterLights(43);
    const paint = (rig: ShelterLights) =>
      Array.from(meshOf(rig, PARTS.chassis).geometry.getAttribute('color').array);

    expect(paint(twin)).toEqual(paint(first));
    expect(paint(other)).not.toEqual(paint(first));

    for (const rig of [first, twin, other]) run(rig, 2.5, 0.7);
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(snapshot(other)).not.toEqual(snapshot(first));
    for (const rig of [first, twin, other]) rig.dispose();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0])(
    'treats the seed %s as 0',
    (seed) => {
      const rig = shelterLights(seed);
      const reference = shelterLights(0);
      expect(snapshot(rig)).toEqual(snapshot(reference));
      rig.dispose();
      reference.dispose();
    },
  );
});

describe('shelterLights: beam shape', () => {
  it('faces outwards along the cone and upwards on the roof', () => {
    const rig = shelterLights(7);
    const { geometry } = poolOf(rig, PARTS.beams);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const profile = geometry.getAttribute('aBeam');

    const rings = new Map<number, { centre: THREE.Vector3; members: number[] }>();
    for (let i = 0; i < position.count; i += 1) {
      if (profile.getY(i) === 1) {
        expect(normal.getY(i)).toBeGreaterThan(0.99);
        expect(position.getY(i)).toBeGreaterThan(0);
        expect(position.getY(i)).toBeLessThan(0.005);
        continue;
      }
      const key = profile.getX(i);
      const ring = rings.get(key) ?? { centre: new THREE.Vector3(), members: [] };
      ring.centre.add(new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)));
      ring.members.push(i);
      rings.set(key, ring);
    }

    expect(rings.size).toBeGreaterThan(2);
    for (const { centre, members } of rings.values()) {
      centre.divideScalar(members.length);
      for (const i of members) {
        const outwards =
          (position.getX(i) - centre.x) * normal.getX(i) +
          (position.getY(i) - centre.y) * normal.getY(i) +
          (position.getZ(i) - centre.z) * normal.getZ(i);
        expect(outwards).toBeGreaterThan(0);
      }
    }
    rig.dispose();
  });

  it('cannot be clicked', () => {
    const rig = shelterLights(7);
    run(rig, SETTLE_SECONDS, 1);
    rig.group.updateMatrixWorld(true);
    const down = new THREE.Raycaster(new THREE.Vector3(0, 1, 0.06), new THREE.Vector3(0, -1, 0));
    expect(down.intersectObject(poolOf(rig, PARTS.beams))).toHaveLength(0);
    rig.dispose();
  });
});

describe('shelterLights: physical sequence', () => {
  it('raises the masts, locks them, then lights the beacons', () => {
    const rig = shelterLights(11);

    run(rig, 0.7, 1);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeGreaterThan(0.1);
      expect(upright(rig, slot)).toBeLessThan(0.95);
      expect(brightness(rig, slot)).toBe(0);
    }
    // The work-light covers the wait.
    expect(brightness(rig, WORK)).toBeGreaterThan(0);
    expect(poolOf(rig, PARTS.beams).visible).toBe(true);

    run(rig, 0.6, 1); // 1.3 s: no mast can be up yet
    for (const slot of BEACONS) expect(brightness(rig, slot)).toBe(0);

    run(rig, 0.7, 1); // 2.0 s: both are up and warming
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(1, 5);
      expect(brightness(rig, slot)).toBeGreaterThan(0);
      expect(brightness(rig, slot)).toBeLessThan(1);
    }

    run(rig, 1.5, 1); // 3.5 s: full light, held
    for (const slot of BEACONS) expect(brightness(rig, slot)).toBeCloseTo(1, 5);
    run(rig, 2, 1);
    for (const slot of BEACONS) expect(brightness(rig, slot)).toBeCloseTo(1, 5);
    rig.dispose();
  });

  it('darkens before folding, and ends folded', () => {
    const rig = shelterLights(11);
    run(rig, SETTLE_SECONDS, 1);

    run(rig, 0.6, 0);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(1, 5);
      expect(brightness(rig, slot)).toBeGreaterThan(0);
      expect(brightness(rig, slot)).toBeLessThan(0.95);
    }

    run(rig, 1.2, 0); // 1.8 s: dark, on the way down
    for (const slot of BEACONS) {
      expect(brightness(rig, slot)).toBe(0);
      expect(upright(rig, slot)).toBeLessThan(0.9999);
      expect(upright(rig, slot)).toBeGreaterThan(0.01);
    }

    run(rig, 1.4, 0); // 3.2 s: at rest
    for (const slot of BEACONS) expect(upright(rig, slot)).toBeCloseTo(0, 5);
    expect(poolOf(rig, PARTS.beams).visible).toBe(false);
    rig.dispose();
  });

  it('never moves a mast that is lit, even when the alert is interrupted', () => {
    const rig = shelterLights(3);
    const script = [
      [1.0, 1],
      [0.8, 0],
      [2.6, 0.6],
      [0.7, 0],
      [1.5, 1],
      [4.0, 0],
    ] as const;
    for (const [duration, alert] of script) {
      for (let i = 0; i < Math.round(duration / FRAME); i += 1) {
        rig.tick(FRAME, alert, false);
        for (const slot of BEACONS) {
          if (brightness(rig, slot) > 0 && upright(rig, slot) < 0.99999) {
            throw new Error(`Beacon ${slot} is lit while folding`);
          }
        }
      }
    }
    for (const slot of BEACONS) expect(upright(rig, slot)).toBeCloseTo(0, 5);
    rig.dispose();
  });

  it('turns the beacons in opposite directions, with the reflector behind the beam', () => {
    const rig = shelterLights(11);
    run(rig, SETTLE_SECONDS, 1);
    const before = BEACONS.map((slot) => heading(rig, slot));
    run(rig, 0.5, 1);
    const travelled = BEACONS.map((slot) => angleBetween(before[slot] ?? 0, heading(rig, slot)));
    const expected = 0.5 * SPEC.maxTurnsPerSecond * Math.PI * 2;
    expect(travelled[LEFT]).toBeCloseTo(-expected, 3);
    expect(travelled[RIGHT]).toBeCloseTo(expected, 3);

    for (const slot of BEACONS) {
      const rotor = axisOf(rig, PARTS.rotors, slot, 2);
      const beam = axisOf(rig, PARTS.beams, slot, 2);
      expect(rotor.distanceTo(beam)).toBeLessThan(1e-5);
    }
    rig.dispose();
  });

  it('shines brighter and turns redder as the alert rises', () => {
    const readings = [0.1, 0.5, 1].map((alert) => {
      const rig = shelterLights(11);
      run(rig, SETTLE_SECONDS, alert);
      const tints = tintsOf(poolOf(rig, PARTS.beams));
      const reading = {
        red: tints.getX(LEFT),
        greenShare: tints.getY(LEFT) / tints.getX(LEFT),
        work: tints.getX(WORK),
      };
      rig.dispose();
      return reading;
    });
    for (let i = 1; i < readings.length; i += 1) {
      const lower = readings[i - 1];
      const higher = readings[i];
      if (!lower || !higher) throw new Error('Missing reading');
      expect(higher.red).toBeGreaterThan(lower.red);
      expect(higher.work).toBeGreaterThan(lower.work);
      expect(higher.greenShare).toBeLessThan(lower.greenShare);
    }
  });

  it('keeps hardware and light inside the envelope at every moment', () => {
    const rig = shelterLights(5);
    const moving = meshesOf(rig).filter((mesh) => mesh instanceof THREE.InstancedMesh);
    // Unfolding and folding in small steps, with more than a full revolution in between
    for (let i = 0; i < 18; i += 1) {
      rig.tick(0.1, 1, false);
      expectInsideEnvelope(measure(moving));
    }
    for (let i = 0; i < 30; i += 1) {
      rig.tick(0.2, 1, false);
      expectInsideEnvelope(measure(moving));
    }
    for (let i = 0; i < 30; i += 1) {
      rig.tick(0.1, 0, false);
      expectInsideEnvelope(measure(moving));
    }
    expectInsideEnvelope(measure([meshOf(rig, PARTS.workLens)]));
    rig.dispose();
  });
});

describe('shelterLights: timing and inputs', () => {
  it.each([1 / 240, 1 / 144, 1 / 30, 0.25, 0.5])(
    'reaches the same state with frames of %f s',
    (step) => {
      const reference = shelterLights(21);
      const rig = shelterLights(21);
      run(reference, 6, 0.8);
      run(rig, 6, 0.8, false, step);
      expectClose(snapshot(rig), snapshot(reference), 4);
      run(reference, 2, 0);
      run(rig, 2, 0, false, step);
      expectClose(snapshot(rig), snapshot(reference), 4);
      reference.dispose();
      rig.dispose();
    },
  );

  it('shortens a very long frame instead of jumping ahead', () => {
    const stalled = shelterLights(21);
    const reference = shelterLights(21);
    stalled.tick(3600, 1, false);
    reference.tick(SPEC.maxStepSeconds, 1, false);
    expect(snapshot(stalled)).toEqual(snapshot(reference));
    stalled.dispose();
    reference.dispose();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1, 0])(
    'does not advance when the frame lasts %s',
    (seconds) => {
      const rig = shelterLights(21);
      run(rig, 4, 1);
      const before = snapshot(rig);
      rig.tick(seconds, 1, false);
      expect(snapshot(rig)).toEqual(before);
      rig.dispose();
    },
  );

  it.each([Number.NaN, Number.NEGATIVE_INFINITY, -3, 0.001])('reads the alert %s as off', (alert) => {
    const rig = shelterLights(21);
    const before = snapshot(rig);
    run(rig, 2, alert);
    expect(snapshot(rig)).toEqual(before);
    expect(poolOf(rig, PARTS.beams).visible).toBe(false);
    rig.dispose();
  });

  it.each([4, Number.POSITIVE_INFINITY])('reads the alert %s as full', (alert) => {
    const rig = shelterLights(21);
    const reference = shelterLights(21);
    run(rig, 4, alert);
    run(reference, 4, 1);
    expect(snapshot(rig)).toEqual(snapshot(reference));
    rig.dispose();
    reference.dispose();
  });
});

describe('shelterLights: photosensitive safety', () => {
  it('never turns faster than its published limit', () => {
    const rig = shelterLights(9);
    const limit = SPEC.maxTurnsPerSecond * Math.PI * 2 * FRAME;
    let previous = BEACONS.map((slot) => heading(rig, slot));
    let fastest = 0;
    for (let i = 0; i < 900; i += 1) {
      rig.tick(FRAME, 1, false);
      const current = BEACONS.map((slot) => heading(rig, slot));
      for (const slot of BEACONS) {
        const moved = Math.abs(angleBetween(previous[slot] ?? 0, current[slot] ?? 0));
        fastest = Math.max(fastest, moved);
      }
      previous = current;
    }
    expect(fastest).toBeGreaterThan(limit * 0.9);
    expect(fastest).toBeLessThanOrEqual(limit + 1e-5);
    expect(SPEC.maxTurnsPerSecond * 2).toBeLessThan(3);
    rig.dispose();
  });

  it('filters an alert that flickers', () => {
    const rig = shelterLights(9);
    run(rig, 4, 1);
    const slots = [LEFT, RIGHT, WORK];
    const previous = slots.map((slot) => brightness(rig, slot));
    const direction = slots.map(() => 0);
    const reversedAt = slots.map(() => Number.NEGATIVE_INFINITY);
    let largestStep = 0;
    let shortestInterval = Number.POSITIVE_INFINITY;
    let reversals = 0;

    for (let i = 0; i < 720; i += 1) {
      const time = i * FRAME;
      rig.tick(FRAME, Math.floor(i / 9) % 2, false);
      for (const slot of slots) {
        const value = brightness(rig, slot);
        const change = value - (previous[slot] ?? 0);
        largestStep = Math.max(largestStep, Math.abs(change));
        const sign = Math.sign(change);
        if (sign !== 0 && sign !== direction[slot]) {
          shortestInterval = Math.min(shortestInterval, time - (reversedAt[slot] ?? 0));
          reversedAt[slot] = time;
          direction[slot] = sign;
          reversals += 1;
        }
        previous[slot] = value;
      }
    }

    expect(reversals).toBeGreaterThan(slots.length);
    expect(largestStep).toBeLessThan(0.04);
    // Two reversals make a flash: at 0.45 s apart there is hardly more than one per second.
    expect(shortestInterval).toBeGreaterThan(0.45);
    rig.dispose();
  });
});

describe('shelterLights: reduced motion', () => {
  it('shows the final state on the first tick, then holds perfectly still', () => {
    const rig = shelterLights(13);
    rig.tick(0, 1, true);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(1, 5);
      expect(brightness(rig, slot)).toBeCloseTo(1, 5);
    }
    const still = snapshot(rig);
    const sent = uploads(rig);
    run(rig, 10, 1, true);
    expect(snapshot(rig)).toEqual(still);
    expect(uploads(rig)).toBe(sent);
    rig.dispose();
  });

  it('parks both beams forwards and away from the centre, whatever the seed', () => {
    for (const seed of [1, 2, 3]) {
      const rig = shelterLights(seed);
      rig.tick(FRAME, 0.5, true);
      const left = axisOf(rig, PARTS.beams, LEFT, 2);
      const right = axisOf(rig, PARTS.beams, RIGHT, 2);
      expect(left.x).toBeLessThan(0);
      expect(right.x).toBeGreaterThan(0);
      expect(left.x).toBeCloseTo(-right.x, 5);
      expect(left.z).toBeGreaterThan(0.5);
      expect(right.z).toBeGreaterThan(0.5);
      rig.dispose();
    }
  });

  it('stops a turning rig and still fades without a jump', () => {
    const rig = shelterLights(13);
    run(rig, 5, 1);
    rig.tick(FRAME, 1, true);
    const parked = BEACONS.map((slot) => heading(rig, slot));
    run(rig, 1, 1, true);
    for (const slot of BEACONS) expect(heading(rig, slot)).toBe(parked[slot]);

    rig.tick(0.5, 0, true);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(1, 5);
      expect(brightness(rig, slot)).toBeGreaterThan(0.5);
      expect(brightness(rig, slot)).toBeLessThan(1);
    }
    run(rig, 1, 0, true);
    for (const slot of BEACONS) {
      expect(upright(rig, slot)).toBeCloseTo(0, 5);
      expect(brightness(rig, slot)).toBe(0);
    }
    expect(poolOf(rig, PARTS.beams).visible).toBe(false);
    rig.dispose();
  });

  it('resumes turning gently when motion is allowed again', () => {
    const rig = shelterLights(13);
    rig.tick(0, 1, true);
    const parked = heading(rig, RIGHT);
    rig.tick(FRAME, 1, false);
    const firstMove = Math.abs(angleBetween(parked, heading(rig, RIGHT)));
    expect(firstMove).toBeLessThan(0.002);
    run(rig, 2, 1);
    expect(Math.abs(angleBetween(parked, heading(rig, RIGHT)))).toBeGreaterThan(0.5);
    rig.dispose();
  });
});

describe('shelterLights: resources', () => {
  it('reuses the same objects and buffers for its whole life', () => {
    const rig = shelterLights(17);
    const inventory = () =>
      meshesOf(rig).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...(mesh instanceof THREE.InstancedMesh
          ? [mesh.instanceMatrix.array, mesh.instanceColor?.array]
          : []),
      ]);
    const before = inventory();
    run(rig, 5, 1);
    run(rig, 4, 0);
    run(rig, 1, 0.5, true);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    after.forEach((item, i) => expect(item === before[i]).toBe(true));
    rig.dispose();
  });

  it('uploads nothing while it rests', () => {
    const rig = shelterLights(17);
    run(rig, 1, 0);
    const sent = uploads(rig);
    run(rig, 5, 0);
    expect(uploads(rig)).toBe(sent);
    rig.dispose();
  });

  it('shares nothing between two rigs', () => {
    const first = shelterLights(17);
    const second = shelterLights(17);
    const owned = new Set<unknown>(
      meshesOf(first).flatMap((mesh) => [mesh.geometry, mesh.material]),
    );
    for (const mesh of meshesOf(second)) {
      expect(owned.has(mesh.geometry)).toBe(false);
      expect(owned.has(mesh.material)).toBe(false);
    }
    first.dispose();
    second.dispose();
  });

  it('disposes each of its resources exactly once, and nothing else', () => {
    const rig = shelterLights(17);
    const parent = new THREE.Group();
    parent.add(rig.group);
    const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const guestDisposed = vi.fn();
    guest.geometry.addEventListener('dispose', guestDisposed);
    guest.material.addEventListener('dispose', guestDisposed);

    const counters = meshesOf(rig).flatMap((mesh) => {
      const geometry = vi.fn();
      const material = vi.fn();
      mesh.geometry.addEventListener('dispose', geometry);
      (mesh.material as THREE.Material).addEventListener('dispose', material);
      return [geometry, material];
    });
    rig.group.add(guest);

    rig.dispose();
    rig.dispose();

    expect(counters).toHaveLength(Object.keys(PARTS).length * 2);
    for (const counter of counters) expect(counter).toHaveBeenCalledTimes(1);
    expect(guestDisposed).not.toHaveBeenCalled();
    expect(rig.group.children).toEqual([guest]);
    expect(rig.group.parent).toBe(parent);

    guest.geometry.dispose();
    guest.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const rig = shelterLights(17);
    const masts = poolOf(rig, PARTS.masts);
    rig.dispose();
    const version = masts.instanceMatrix.version;
    expect(() => run(rig, 3, 1)).not.toThrow();
    expect(masts.instanceMatrix.version).toBe(version);
    expect(rig.group.children).toHaveLength(0);
  });
});
