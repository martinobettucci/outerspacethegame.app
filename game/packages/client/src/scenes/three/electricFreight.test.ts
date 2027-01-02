/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { electricFreight, type ElectricFreight } from './electricFreight';

/** Contract figures, restated here on purpose rather than imported. */
const ROAD_X = 1.85;
const ROAD_Z = 0.119;
const LANE = 0.052;
const HALF_LENGTH = 0.08;
const HALF_WIDTH = 0.0325;
const WHEEL_RADIUS = 0.0085;
const FRAME = 1 / 60;
const VEHICLES = [0, 1, 2] as const;
const SEEDS = [1, 7, 42] as const;

const MESH_NAMES = [
  'tram-paint',
  'rover-paint',
  'cargo',
  'tram-trim',
  'rover-trim',
  'bogies',
  'wheels',
  'glass',
  'lamps',
] as const;
type MeshName = (typeof MESH_NAMES)[number];

interface Pose {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

function item<T>(list: ArrayLike<T>, index: number): T {
  const value = list[index];
  if (value === undefined) throw new Error(`missing item ${index}`);
  return value;
}

function getMesh(freight: ElectricFreight, name: MeshName): THREE.InstancedMesh {
  const object = freight.group.getObjectByName(`electric-freight:${name}`);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`missing mesh ${name}`);
  return object;
}

function allMeshes(freight: ElectricFreight): THREE.InstancedMesh[] {
  return MESH_NAMES.map((name) => getMesh(freight, name));
}

function readPose(freight: ElectricFreight, vehicle: number): Pose {
  const rover = vehicle === 2;
  const matrix = new THREE.Matrix4();
  getMesh(freight, rover ? 'rover-paint' : 'tram-paint').getMatrixAt(rover ? 0 : vehicle, matrix);
  const position = new THREE.Vector3().setFromMatrixPosition(matrix);
  const euler = new THREE.Euler().setFromRotationMatrix(matrix, 'YZX');
  return { x: position.x, z: position.z, yaw: euler.y, pitch: euler.z, roll: euler.x };
}

function readPoses(freight: ElectricFreight): Pose[] {
  return VEHICLES.map((vehicle) => readPose(freight, vehicle));
}

function run(freight: ElectricFreight, seconds: number, demand: number, fps = 60): void {
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i += 1) freight.tick(1 / fps, demand, false);
}

function snapshot(freight: ElectricFreight): number[] {
  return allMeshes(freight).flatMap((mesh) => [
    ...mesh.instanceMatrix.array,
    ...(mesh.instanceColor?.array ?? []),
  ]);
}

function lampColor(freight: ElectricFreight, slot: number): [number, number, number] {
  const colors = getMesh(freight, 'lamps').instanceColor;
  if (!colors) throw new Error('lamps have no instance colour');
  return [colors.getX(slot), colors.getY(slot), colors.getZ(slot)];
}

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function distance(a: Pose, b: Pose): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Separating-axis distance between two footprints; positive means apart. */
function footprintGap(a: Pose, b: Pose): number {
  let best = -Infinity;
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const ax = Math.cos(yaw);
    const az = -Math.sin(yaw);
    const radius = (pose: Pose): number =>
      HALF_LENGTH * Math.abs(ax * Math.cos(pose.yaw) - az * Math.sin(pose.yaw)) +
      HALF_WIDTH * Math.abs(ax * Math.sin(pose.yaw) + az * Math.cos(pose.yaw));
    const centres = Math.abs((a.x - b.x) * ax + (a.z - b.z) * az);
    best = Math.max(best, centres - radius(a) - radius(b));
  }
  return best;
}

function ownerOf(name: MeshName, slot: number): number {
  switch (name) {
    case 'tram-paint':
    case 'tram-trim':
      return slot;
    case 'rover-paint':
    case 'rover-trim':
      return 2;
    case 'cargo':
    case 'glass':
      return Math.floor(slot / 3);
    case 'bogies':
      return Math.floor(slot / 2);
    case 'wheels':
      return Math.floor(slot / 4);
    case 'lamps':
      return Math.min(2, Math.floor(slot / 4));
  }
}

/** Bounds of real vertices, optionally for one vehicle's instances only. */
function vertexBounds(freight: ElectricFreight, vehicle?: number): THREE.Box3 {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  for (const name of MESH_NAMES) {
    const mesh = getMesh(freight, name);
    const positions = mesh.geometry.getAttribute('position');
    for (let slot = 0; slot < mesh.count; slot += 1) {
      if (vehicle !== undefined && ownerOf(name, slot) !== vehicle) continue;
      mesh.getMatrixAt(slot, matrix);
      for (let i = 0; i < positions.count; i += 1) {
        point.set(positions.getX(i), positions.getY(i), positions.getZ(i)).applyMatrix4(matrix);
        box.expandByPoint(point);
      }
    }
  }
  return box;
}

describe('resources', () => {
  it('stays within the draw call budget with instanced, texture-free meshes', () => {
    const freight = electricFreight(1);
    expect(freight.group).toBeInstanceOf(THREE.Group);
    expect(freight.group.children).toHaveLength(MESH_NAMES.length);
    expect(freight.group.children.length).toBeGreaterThanOrEqual(6);
    expect(freight.group.children.length).toBeLessThanOrEqual(10);
    let triangles = 0;
    for (const mesh of allMeshes(freight)) {
      expect(Array.isArray(mesh.material)).toBe(false);
      for (const value of Object.values(mesh.material)) {
        expect(value instanceof THREE.Texture).toBe(false);
      }
      triangles += (mesh.geometry.getAttribute('position').count / 3) * mesh.count;
    }
    expect(triangles).toBeLessThan(12_000);
    expect(getMesh(freight, 'tram-paint').material).toBeInstanceOf(THREE.MeshStandardMaterial);
    freight.dispose();
  });

  it('models closed solids that face outwards', () => {
    const freight = electricFreight(1);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (const mesh of allMeshes(freight)) {
      const positions = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const openness = new THREE.Vector3();
      let volume = 0;
      let worstNormal = 0;
      for (let i = 0; i < positions.count; i += 3) {
        a.fromBufferAttribute(positions, i);
        b.fromBufferAttribute(positions, i + 1);
        c.fromBufferAttribute(positions, i + 2);
        volume += a.dot(new THREE.Vector3().crossVectors(b, c)) / 6;
        openness.add(b.sub(a).cross(c.sub(a)));
        const normal = new THREE.Vector3().fromBufferAttribute(normals, i);
        worstNormal = Math.max(worstNormal, Math.abs(normal.length() - 1));
      }
      expect(volume, mesh.name).toBeGreaterThan(0);
      expect(openness.length(), mesh.name).toBeLessThan(1e-5);
      expect(worstNormal, mesh.name).toBeLessThan(1e-5);
    }
    freight.dispose();
  });

  it('gives every vehicle the requested size and stands it on the ground', () => {
    const freight = electricFreight(3);
    for (const vehicle of VEHICLES) {
      const box = vertexBounds(freight, vehicle);
      const size = box.getSize(new THREE.Vector3());
      expect(size.x).toBeGreaterThan(0.155);
      expect(size.x).toBeLessThanOrEqual(0.16 + 1e-6);
      expect(size.y).toBeGreaterThan(0.062);
      expect(size.y).toBeLessThanOrEqual(0.07 + 1e-6);
      expect(size.z).toBeGreaterThan(0.06);
      expect(size.z).toBeLessThanOrEqual(0.065 + 1e-6);
      // Tyres are faceted: at worst a flat sits this far above the ground.
      expect(Math.abs(box.min.y)).toBeLessThan(3e-4);
    }
    freight.dispose();
  });

  it('reuses its objects and buffers from frame to frame', () => {
    const freight = electricFreight(5);
    const meshes = allMeshes(freight);
    const identify = () =>
      meshes.map((mesh) => [
        mesh.geometry,
        mesh.material,
        mesh.instanceMatrix,
        mesh.instanceMatrix.array,
        mesh.instanceColor,
      ]);
    const before = identify();
    run(freight, 5, 1);
    freight.tick(FRAME, 1, true);
    run(freight, 1, 0.5);
    identify().forEach((parts, i) => {
      parts.forEach((part, j) => expect(part === item(item(before, i), j)).toBe(true));
    });
    expect(freight.group.children).toHaveLength(meshes.length);
    freight.dispose();
  });

  it('bounds the whole causeway for culling', () => {
    const freight = electricFreight(5);
    for (const mesh of allMeshes(freight)) {
      const sphere = mesh.boundingSphere;
      expect(sphere).not.toBeNull();
      for (const x of [-ROAD_X, ROAD_X]) {
        for (const z of [-ROAD_Z, ROAD_Z]) {
          expect(sphere?.containsPoint(new THREE.Vector3(x, 0.07, z))).toBe(true);
        }
      }
    }
    freight.dispose();
  });
});

describe('determinism', () => {
  it('replays the same scene for the same seed and varies it otherwise', () => {
    const first = electricFreight(11);
    const second = electricFreight(11);
    const other = electricFreight(12);
    expect(snapshot(first)).toEqual(snapshot(second));
    expect(snapshot(first)).not.toEqual(snapshot(other));
    run(first, 9, 0.8);
    run(second, 9, 0.8);
    expect(snapshot(first)).toEqual(snapshot(second));
    for (const freight of [first, second, other]) freight.dispose();
  });

  it.each([30, 144, 240])('reaches the same place at %i fps as at 60 fps', (fps) => {
    const reference = electricFreight(8);
    const candidate = electricFreight(8);
    run(reference, 12, 0.9);
    run(candidate, 12, 0.9, fps);
    for (const vehicle of VEHICLES) {
      const gap = distance(readPose(reference, vehicle), readPose(candidate, vehicle));
      expect(gap).toBeLessThan(1e-3);
    }
    reference.dispose();
    candidate.dispose();
  });
});

describe('physical sequence', () => {
  it('stays parked without demand', () => {
    const freight = electricFreight(2);
    const before = readPoses(freight);
    run(freight, 20, 0);
    readPoses(freight).forEach((pose, i) => {
      expect(distance(pose, item(before, i))).toBeLessThan(1e-6);
      expect(Math.abs(pose.pitch)).toBeLessThan(1e-6);
    });
    freight.dispose();
  });

  it.each(SEEDS)('pulls away with inertia, nose rising (seed %i)', (seed) => {
    const freight = electricFreight(seed);
    const origin = readPoses(freight);
    const covered = () => readPoses(freight).map((pose, i) => distance(pose, item(origin, i)));

    freight.tick(FRAME, 1, false);
    for (const length of covered()) expect(length).toBeLessThan(1e-4);

    run(freight, 0.4 - FRAME, 1);
    for (const pose of readPoses(freight)) expect(pose.pitch).toBeGreaterThan(0.003);

    run(freight, 0.1, 1);
    const atHalf = covered();
    run(freight, 0.5, 1);
    const atOne = covered();
    atHalf.forEach((length, i) => {
      expect(length).toBeGreaterThan(0.002);
      expect(length).toBeLessThan(0.0065);
      expect(item(atOne, i)).toBeGreaterThan(length * 2.5);
      expect(item(atOne, i)).toBeLessThan(0.025);
    });
    freight.dispose();
  });

  it('serves both lanes and turns round at both ends', () => {
    const freight = electricFreight(4);
    const west = [0, 0, 0];
    const east = [0, 0, 0];
    let worstSlip = 0;
    let worstReverse = 0;
    let worstLane = 0;
    let worstLaneHeading = 0;
    let topSpeed = 0;
    let previous = readPoses(freight);
    for (let frame = 0; frame < 130 * 60; frame += 1) {
      freight.tick(FRAME, 1, false);
      const current = readPoses(freight);
      current.forEach((pose, i) => {
        const last = item(previous, i);
        west[i] = Math.min(item(west, i), pose.x);
        east[i] = Math.max(item(east, i), pose.x);
        const moved = distance(pose, last);
        const turned = angleBetween(last.yaw, pose.yaw);
        topSpeed = Math.max(topSpeed, moved / FRAME);
        // U-turns are to the left only: yaw never goes backwards.
        worstReverse = Math.min(worstReverse, turned);
        if (moved > 0.01 * FRAME) {
          const course = Math.atan2(-(pose.z - last.z), pose.x - last.x);
          const slip = angleBetween(course, last.yaw + turned / 2);
          worstSlip = Math.max(worstSlip, Math.abs(slip));
        }
        if (Math.abs(pose.x) < 1.6) {
          const outbound = pose.z > 0;
          worstLane = Math.max(worstLane, Math.abs(Math.abs(pose.z) - LANE));
          const heading = Math.abs(angleBetween(outbound ? 0 : Math.PI, pose.yaw));
          worstLaneHeading = Math.max(worstLaneHeading, heading);
        }
      });
      previous = current;
    }
    for (const x of west) expect(x).toBeLessThan(-1.7);
    for (const x of east) expect(x).toBeGreaterThan(1.7);
    expect(worstReverse).toBeGreaterThan(-1e-4);
    expect(worstSlip).toBeLessThan(0.05);
    expect(worstLane).toBeLessThan(1e-6);
    expect(worstLaneHeading).toBeLessThan(1e-5);
    expect(topSpeed).toBeGreaterThan(0.12);
    expect(topSpeed).toBeLessThan(0.2);
    freight.dispose();
  }, 20_000);

  it('dives under braking, squats under power and leans out of turns', () => {
    const braking: number[] = [];
    const pulling: number[] = [];
    const cornering: number[] = [];
    // Several seeds, so that road texture averages out of the pitch.
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const freight = electricFreight(seed);
      const speeds = [0, 0, 0];
      let previous = readPoses(freight);
      for (let frame = 0; frame < 60 * 60; frame += 1) {
        freight.tick(FRAME, 1, false);
        const current = readPoses(freight);
        current.forEach((pose, i) => {
          const last = item(previous, i);
          const speed = distance(pose, last) / FRAME;
          const acceleration = (speed - item(speeds, i)) / FRAME;
          speeds[i] = speed;
          if (acceleration < -0.02) braking.push(pose.pitch);
          if (acceleration > 0.03) pulling.push(pose.pitch);
          if (angleBetween(last.yaw, pose.yaw) / FRAME > 0.8) cornering.push(pose.roll);
        });
        previous = current;
      }
      freight.dispose();
    }
    for (const values of [braking, pulling, cornering]) expect(values.length).toBeGreaterThan(100);
    expect(mean(braking)).toBeLessThan(-0.001);
    expect(mean(pulling)).toBeGreaterThan(0.002);
    expect(mean(cornering)).toBeGreaterThan(0.004);
  }, 30_000);

  it('rolls its wheels without slipping on the straights', () => {
    const freight = electricFreight(9);
    const wheels = getMesh(freight, 'wheels');
    const matrix = new THREE.Matrix4();
    const spin = (pose: Pose): number => {
      wheels.getMatrixAt(0, matrix);
      const facing = Math.cos(pose.yaw) > 0 ? 1 : -1;
      return Math.atan2(-item(matrix.elements, 1), item(matrix.elements, 0) * facing);
    };
    const onLane = (pose: Pose) => Math.abs(Math.abs(pose.z) - LANE) < 1e-7;
    let checked = 0;
    let worst = 0;
    let last = readPose(freight, 0);
    let lastSpin = spin(last);
    for (let frame = 0; frame < 20 * 60; frame += 1) {
      freight.tick(FRAME, 1, false);
      const pose = readPose(freight, 0);
      const nowSpin = spin(pose);
      if (onLane(pose) && onLane(last)) {
        const expected = distance(pose, last) / WHEEL_RADIUS;
        worst = Math.max(worst, Math.abs(angleBetween(lastSpin + expected, nowSpin)));
        checked += 1;
      }
      last = pose;
      lastSpin = nowSpin;
    }
    expect(checked).toBeGreaterThan(200);
    // Leaves room for the first millimetres of a turn, where steering begins.
    expect(worst).toBeLessThan(0.01);
    freight.dispose();
  });

  it('gets busier as demand rises', () => {
    const totals = [0.1, 0.5, 1].map((demand) => {
      const freight = electricFreight(10);
      let total = 0;
      let previous = readPoses(freight);
      for (let frame = 0; frame < 25 * 60; frame += 1) {
        freight.tick(FRAME, demand, false);
        const current = readPoses(freight);
        current.forEach((pose, i) => {
          total += distance(pose, item(previous, i));
        });
        previous = current;
      }
      freight.dispose();
      return total;
    });
    expect(item(totals, 0)).toBeGreaterThan(0.5);
    expect(item(totals, 1)).toBeGreaterThan(item(totals, 0) * 1.1);
    expect(item(totals, 2)).toBeGreaterThan(item(totals, 1) * 1.1);
  });

  it.each([6, 19, 31, 44, 58])('parks square on a straight after %i s of traffic', (busy) => {
    for (const seed of SEEDS) {
      const freight = electricFreight(seed);
      run(freight, busy, 1);
      run(freight, 90, 0);
      const parked = readPoses(freight);
      run(freight, 1, 0);
      readPoses(freight).forEach((pose, i) => {
        expect(distance(pose, item(parked, i))).toBeLessThan(1e-6);
        expect(Math.abs(Math.sin(pose.yaw))).toBeLessThan(1e-5);
        expect(Math.abs(Math.abs(pose.z) - LANE)).toBeLessThan(1e-6);
        expect(Math.abs(pose.x)).toBeLessThan(1.6);
      });
      freight.dispose();
    }
  }, 30_000);
});

describe('safety', () => {
  it.each(SEEDS)('keeps clear of the road edges and of other vehicles (seed %i)', (seed) => {
    const freight = electricFreight(seed);
    const demands = [1, 0.3, 0, 0.8, 0.05, 1, 0, 1];
    let closest = Infinity;
    let widest = 0;
    let farthest = 0;
    const box = new THREE.Box3();
    for (let frame = 0; frame < 150 * 60; frame += 1) {
      const demand = item(demands, Math.floor(frame / (17 * 60)) % demands.length);
      freight.tick(FRAME, demand, false);
      const poses = readPoses(freight);
      poses.forEach((pose, i) => {
        const cos = Math.abs(Math.cos(pose.yaw));
        const sin = Math.abs(Math.sin(pose.yaw));
        farthest = Math.max(farthest, Math.abs(pose.x) + HALF_LENGTH * cos + HALF_WIDTH * sin);
        widest = Math.max(widest, Math.abs(pose.z) + HALF_LENGTH * sin + HALF_WIDTH * cos);
        for (let j = i + 1; j < poses.length; j += 1) {
          closest = Math.min(closest, footprintGap(pose, item(poses, j)));
        }
      });
      if (frame % 60 === 0) box.union(vertexBounds(freight));
    }
    expect(closest).toBeGreaterThan(0.02);
    expect(farthest).toBeLessThanOrEqual(ROAD_X);
    expect(widest).toBeLessThanOrEqual(ROAD_Z);
    expect(box.max.x).toBeLessThanOrEqual(ROAD_X);
    expect(box.min.x).toBeGreaterThanOrEqual(-ROAD_X);
    expect(box.max.z).toBeLessThanOrEqual(ROAD_Z);
    expect(box.min.z).toBeGreaterThanOrEqual(-ROAD_Z);
    expect(box.min.y).toBeGreaterThan(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(0.07);
    freight.dispose();
  }, 60_000);

  it('truncates a long stall instead of leaping ahead', () => {
    const freight = electricFreight(13);
    run(freight, 5, 1);
    const before = readPoses(freight);
    freight.tick(3600, 1, false);
    readPoses(freight).forEach((pose, i) => {
      expect(distance(pose, item(before, i))).toBeLessThan(0.05);
    });
    freight.dispose();
  });

  it('treats invalid time as no time and invalid demand as none', () => {
    const freight = electricFreight(14);
    run(freight, 3, 1);
    const before = snapshot(freight);
    for (const seconds of [Number.NaN, -1, Infinity, -Infinity, 0]) {
      freight.tick(seconds, 1, false);
    }
    expect(snapshot(freight)).toEqual(before);

    const parked = electricFreight(14);
    const origin = readPoses(parked);
    for (const demand of [Number.NaN, -5, Infinity]) run(parked, 1, demand);
    readPoses(parked).forEach((pose, i) => {
      expect(distance(pose, item(origin, i))).toBeLessThan(1e-6);
    });

    const capped = electricFreight(14);
    const full = electricFreight(14);
    run(capped, 3, 50);
    run(full, 3, 1);
    expect(snapshot(capped)).toEqual(snapshot(full));
    for (const each of [freight, parked, capped, full]) each.dispose();
  });

  it.each([Number.NaN, Infinity, -3, 0.25, 1e18])('accepts %d as a seed', (seed) => {
    const freight = electricFreight(seed);
    run(freight, 2, 1);
    expect(snapshot(freight).every((value) => Number.isFinite(value))).toBe(true);
    freight.dispose();
  });
});

describe('lamps', () => {
  it('shows bright white headlights and warm tail lamps in service', () => {
    const freight = electricFreight(15);
    const [parkedRed] = lampColor(freight, 0);
    run(freight, 2, 1);
    for (const vehicle of VEHICLES) {
      for (const channel of lampColor(freight, vehicle * 4)) expect(channel).toBeGreaterThan(0.9);
      const [r, g, b] = lampColor(freight, vehicle * 4 + 2);
      expect(r).toBeGreaterThan(g * 3);
      expect(g).toBeGreaterThan(b);
    }
    expect(parkedRed).toBeLessThan(0.5);
    freight.dispose();
  });

  it('swells the beacon slowly and never exceeds display white', () => {
    const freight = electricFreight(16);
    const levels: number[] = [];
    let brightest = 0;
    for (let frame = 0; frame < 20 * 60; frame += 1) {
      freight.tick(FRAME, 1, false);
      levels.push(item(lampColor(freight, 12), 0));
      brightest = Math.max(brightest, ...(getMesh(freight, 'lamps').instanceColor?.array ?? []));
    }
    let peaks = 0;
    for (let i = 1; i < levels.length - 1; i += 1) {
      const level = item(levels, i);
      if (level > item(levels, i - 1) && level >= item(levels, i + 1)) peaks += 1;
    }
    expect(peaks / 20).toBeGreaterThan(0.5);
    expect(peaks / 20).toBeLessThan(1.5);
    expect(brightest).toBeLessThanOrEqual(1);
    freight.dispose();
  });
});

describe('reduced motion', () => {
  it('shows one seeded composition whatever happened before', () => {
    const fresh = electricFreight(17);
    const travelled = electricFreight(17);
    run(travelled, 23, 1);
    fresh.tick(FRAME, 0.6, true);
    travelled.tick(FRAME, 0.6, true);
    expect(snapshot(travelled)).toEqual(snapshot(fresh));
    for (const pose of readPoses(fresh)) {
      expect(Math.abs(Math.sin(pose.yaw))).toBeLessThan(1e-6);
      expect(pose.pitch).toBeCloseTo(0, 9);
      expect(pose.roll).toBeCloseTo(0, 9);
    }
    fresh.dispose();
    travelled.dispose();
  });

  it('neither moves, blinks nor uploads while it lasts', () => {
    const freight = electricFreight(18);
    freight.tick(FRAME, 1, true);
    const before = snapshot(freight);
    const versions = allMeshes(freight).map((mesh) => mesh.instanceMatrix.version);
    for (let i = 0; i < 300; i += 1) freight.tick(FRAME, 0.4 + (i % 7) * 0.1, true);
    expect(snapshot(freight)).toEqual(before);
    expect(allMeshes(freight).map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
    freight.dispose();
  });

  it('still tells parked from in service, through the lamps alone', () => {
    const freight = electricFreight(19);
    freight.tick(FRAME, 1, true);
    const inService = readPoses(freight);
    const [bright] = lampColor(freight, 0);
    freight.tick(FRAME, 0, true);
    const [dim] = lampColor(freight, 0);
    expect(dim).toBeLessThan(bright * 0.6);
    expect(readPoses(freight)).toEqual(inService);
    freight.dispose();
  });

  it('sets off again from rest', () => {
    const freight = electricFreight(20);
    run(freight, 12, 1);
    freight.tick(FRAME, 1, true);
    const still = readPoses(freight);
    freight.tick(FRAME, 1, false);
    readPoses(freight).forEach((pose, i) => {
      expect(distance(pose, item(still, i))).toBeLessThan(1e-4);
    });
    run(freight, 1, 1);
    readPoses(freight).forEach((pose, i) => {
      expect(distance(pose, item(still, i))).toBeGreaterThan(0.01);
    });
    freight.dispose();
  });
});

describe('disposal', () => {
  it('frees each owned resource once and leaves the rest alone', () => {
    const freight = electricFreight(21);
    const parent = new THREE.Group();
    const foreignGeometry = new THREE.BufferGeometry();
    const foreignMaterial = new THREE.MeshBasicMaterial();
    const foreign = new THREE.Mesh(foreignGeometry, foreignMaterial);
    parent.add(freight.group);
    freight.group.add(foreign);

    const owned = new Set<{ dispose(): unknown }>();
    for (const mesh of allMeshes(freight)) {
      owned.add(mesh);
      owned.add(mesh.geometry);
      for (const material of [mesh.material].flat()) owned.add(material);
    }
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    const foreignGeometrySpy = vi.spyOn(foreignGeometry, 'dispose');
    const foreignMaterialSpy = vi.spyOn(foreignMaterial, 'dispose');

    freight.dispose();
    freight.dispose();

    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(foreignGeometrySpy).not.toHaveBeenCalled();
    expect(foreignMaterialSpy).not.toHaveBeenCalled();
    expect(freight.group.children).toHaveLength(1);
    expect(freight.group.children[0] === foreign).toBe(true);
    expect(freight.group.parent === parent).toBe(true);
    foreignGeometry.dispose();
    foreignMaterial.dispose();
  });

  it('ignores ticks once disposed', () => {
    const freight = electricFreight(22);
    const meshes = allMeshes(freight);
    freight.dispose();
    const versions = meshes.map((mesh) => mesh.instanceMatrix.version);
    expect(() => {
      freight.tick(FRAME, 1, false);
      freight.tick(FRAME, 1, true);
    }).not.toThrow();
    expect(meshes.map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
  });

  it('keeps instances independent of one another', () => {
    const first = electricFreight(23);
    const second = electricFreight(23);
    const spies = allMeshes(second).map((mesh) => vi.spyOn(mesh.geometry, 'dispose'));
    first.dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    run(second, 1, 1);
    expect(snapshot(second).every((value) => Number.isFinite(value))).toBe(true);
    second.dispose();
  });
});
