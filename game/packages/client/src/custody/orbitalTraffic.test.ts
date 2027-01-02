/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import { orbitalTraffic } from './orbitalTraffic';

type TrafficMesh = THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>;

interface Pose {
  position: THREE.Vector3;
  port: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
  scale: number;
}

const SEEDS = [0, 1, 7, 42, 1234, -9, 0.25];
const FRAME = 1 / 60;

const meshNamed = (root: THREE.Group, name: string): TrafficMesh => {
  const mesh = root.getObjectByName(name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`Missing mesh ${name}`);
  return mesh as TrafficMesh;
};

const hullsOf = (root: THREE.Group): TrafficMesh => meshNamed(root, 'orbital-traffic-hulls');
const lampsOf = (root: THREE.Group): TrafficMesh => meshNamed(root, 'orbital-traffic-lamps');

const posesOf = (mesh: THREE.InstancedMesh): Pose[] =>
  Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(index, matrix);
    const port = new THREE.Vector3();
    const up = new THREE.Vector3();
    const forward = new THREE.Vector3();
    matrix.extractBasis(port, up, forward);
    const scale = forward.length();
    return {
      position: new THREE.Vector3().setFromMatrixPosition(matrix),
      port: port.normalize(),
      up: up.normalize(),
      forward: forward.normalize(),
      scale,
    };
  });

const poseAt = (poses: readonly Pose[], index: number): Pose => {
  const pose = poses[index];
  if (!pose) throw new Error(`Missing craft ${index}`);
  return pose;
};

const glowOf = (mesh: THREE.InstancedMesh, index: number): number => {
  if (!mesh.instanceColor) throw new Error('Lamps have no instance colours');
  return mesh.instanceColor.getX(index);
};

const matricesOf = (root: THREE.Group): number[] => {
  const hulls = hullsOf(root);
  return Array.from(hulls.instanceMatrix.array).slice(0, hulls.count * 16);
};

const largestGap = (left: readonly number[], right: readonly number[]): number => {
  expect(left).toHaveLength(right.length);
  return left.reduce(
    (worst, value, index) => Math.max(worst, Math.abs(value - (right[index] ?? Infinity))),
    0,
  );
};

/** Distance from the planet centre to the nearest and farthest drawn vertex. */
const radialBounds = (mesh: TrafficMesh): { min: number; max: number } => {
  const vertices = mesh.geometry.getAttribute('position');
  const matrix = new THREE.Matrix4();
  const point = new THREE.Vector3();
  let min = Infinity;
  let max = 0;
  for (let craft = 0; craft < mesh.count; craft += 1) {
    mesh.getMatrixAt(craft, matrix);
    for (let index = 0; index < vertices.count; index += 1) {
      point.set(vertices.getX(index), vertices.getY(index), vertices.getZ(index)).applyMatrix4(matrix);
      const distance = point.length();
      min = Math.min(min, distance);
      max = Math.max(max, distance);
    }
  }
  return { min, max };
};

describe('orbitalTraffic activity', () => {
  it('draws nothing before the first tick', () => {
    const { root, dispose } = orbitalTraffic(1, 1);
    expect(root.visible).toBe(false);
    expect(hullsOf(root).count).toBe(0);
    expect(lampsOf(root).count).toBe(0);
    dispose();
  });

  it('shuts off all traffic at once when activity is zero', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 1);
    tick(10, 1, false);
    expect(root.visible).toBe(true);
    expect(hullsOf(root).count).toBeGreaterThan(0);

    tick(10 + FRAME, 0, false);
    expect(root.visible).toBe(false);
    expect(hullsOf(root).count).toBe(0);
    expect(lampsOf(root).count).toBe(0);
    dispose();
  });

  it.each([-1, Number.NaN])('treats activity %s as dormant', (activity) => {
    const { root, tick, dispose } = orbitalTraffic(1, 1);
    tick(10, activity, false);
    expect(root.visible).toBe(false);
    dispose();
  });

  it('flies 6 to 16 craft and never fewer when busier', () => {
    for (const seed of SEEDS) {
      let previous = 0;
      for (const activity of [0.01, 0.25, 0.5, 0.75, 1]) {
        const { root, tick, dispose } = orbitalTraffic(1, seed);
        tick(10, activity, false);
        const { count } = hullsOf(root);
        expect(count).toBeGreaterThanOrEqual(6);
        expect(count).toBeLessThanOrEqual(16);
        expect(count).toBeGreaterThanOrEqual(previous);
        expect(lampsOf(root).count).toBe(count);
        previous = count;
        dispose();
      }
      expect(previous).toBeGreaterThanOrEqual(12);
    }
  });

  it('grows craft in gradually after dormancy', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 3);
    tick(0, 0, false);
    tick(0.1, 1, false);
    const early = poseAt(posesOf(hullsOf(root)), 0).scale;
    tick(3, 1, false);
    const settled = poseAt(posesOf(hullsOf(root)), 0).scale;
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(settled * 0.1);
    dispose();
  });
});

describe('orbitalTraffic geometry', () => {
  it.each([1, 37])('keeps every vertex between 1.015 and 1.07 radii (radius %s)', (radius) => {
    for (const seed of SEEDS) {
      const { root, tick, dispose } = orbitalTraffic(radius, seed);
      for (const seconds of [0, 13, 61]) {
        tick(seconds, 1, false);
        for (const mesh of [hullsOf(root), lampsOf(root)]) {
          const { min, max } = radialBounds(mesh);
          expect(min / radius).toBeGreaterThanOrEqual(1.015);
          expect(max / radius).toBeLessThanOrEqual(1.07);
        }
      }
      dispose();
    }
  });

  it('uses three separated altitudes even with the smallest crew', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 5);
    tick(20, 0.01, false);
    const altitudes = [
      ...new Set(posesOf(hullsOf(root)).map(({ position }) => position.length().toFixed(4))),
    ]
      .map(Number)
      .sort((a, b) => a - b);
    expect(altitudes).toHaveLength(3);
    const [low = 0, middle = 0, high = 0] = altitudes;
    expect(middle - low).toBeGreaterThan(0.015);
    expect(high - middle).toBeGreaterThan(0.015);
    dispose();
  });

  it('sizes craft between 2.5 and 6 pixels on a 200 px planet', () => {
    const radius = 12;
    for (const seed of SEEDS) {
      const { root, tick, dispose } = orbitalTraffic(radius, seed);
      tick(5, 1, false);
      const hulls = hullsOf(root);
      hulls.geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      hulls.geometry.boundingBox?.getSize(size);
      for (const { scale } of posesOf(hulls)) {
        const pixels = (size.z * scale * 100) / radius;
        expect(pixels).toBeGreaterThanOrEqual(2.5);
        expect(pixels).toBeLessThanOrEqual(6);
      }
      dispose();
    }
  });

  it('keeps craft in one lane from overlapping', () => {
    for (const seed of SEEDS) {
      const { root, tick, dispose } = orbitalTraffic(1, seed);
      tick(5, 1, false);
      const poses = posesOf(hullsOf(root));
      poses.forEach((a, index) => {
        for (const b of poses.slice(index + 1)) {
          if (Math.abs(a.position.length() - b.position.length()) > 0.001) continue;
          const clearance = (a.scale + b.scale) / 2;
          expect(a.position.distanceTo(b.position)).toBeGreaterThan(clearance);
        }
      });
      dispose();
    }
  });

  it('goes behind the planet and relies on depth to hide there', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 11);
    const hulls = hullsOf(root);
    const behind = new Set<number>();
    const inFront = new Set<number>();
    for (let seconds = 0; seconds <= 120; seconds += 1) {
      tick(seconds, 1, false);
      // The first three craft lead the three lanes.
      posesOf(hulls)
        .slice(0, 3)
        .forEach(({ position }, lane) => {
          if (Math.hypot(position.x, position.y) > 0.95) return;
          (position.z < 0 ? behind : inFront).add(lane);
        });
    }
    expect(behind.size).toBe(3);
    expect(inFront.size).toBe(3);
    expect(hulls.material.depthTest).toBe(true);
    expect(hulls.material.depthWrite).toBe(true);
    expect(hulls.material.transparent).toBe(false);
    expect(lampsOf(root).material.depthTest).toBe(true);
    dispose();
  });

  it('does not intercept pointer picking', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 2);
    tick(1, 1, false);
    const { position } = poseAt(posesOf(hullsOf(root)), 0);
    const origin = position.clone().multiplyScalar(3);
    const ray = new THREE.Raycaster(origin, position.clone().normalize().negate());
    expect(ray.intersectObject(root, true)).toHaveLength(0);
    dispose();
  });
});

describe('orbitalTraffic motion', () => {
  it('points each nose along its velocity with the dorsal side outwards', () => {
    for (const seed of SEEDS) {
      const { root, tick, dispose } = orbitalTraffic(1, seed);
      tick(30, 1, false);
      const before = posesOf(hullsOf(root));
      tick(30.05, 1, false);
      const after = posesOf(hullsOf(root));
      before.forEach((pose, index) => {
        const velocity = poseAt(after, index).position.clone().sub(pose.position).normalize();
        expect(velocity.dot(pose.forward)).toBeGreaterThan(0.999);
        expect(pose.up.dot(pose.position.clone().normalize())).toBeCloseTo(1, 5);
        expect(pose.forward.dot(pose.position)).toBeCloseTo(0, 5);
        const cross = new THREE.Vector3().crossVectors(pose.up, pose.forward);
        expect(cross.dot(pose.port)).toBeCloseTo(1, 5);
      });
      dispose();
    }
  });

  it('eases orbit speed after an abrupt activity change', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 8);
    const hulls = hullsOf(root);
    const speeds: number[] = [];
    tick(0, 0.1, false);
    let previous = poseAt(posesOf(hulls), 0).position;
    for (let frame = 1; frame <= 900; frame += 1) {
      tick(frame * FRAME, frame <= 120 ? 0.1 : 1, false);
      const { position } = poseAt(posesOf(hulls), 0);
      speeds.push(position.distanceTo(previous) / FRAME);
      previous = position;
    }
    for (let index = 1; index < speeds.length; index += 1) {
      const ratio = (speeds[index] ?? 0) / (speeds[index - 1] ?? 1);
      expect(ratio).toBeGreaterThan(0.96);
      expect(ratio).toBeLessThan(1.04);
    }
    expect((speeds.at(-1) ?? 0) / (speeds[0] ?? 1)).toBeGreaterThan(2);
    dispose();
  });

  it('follows the same path at any frame rate', () => {
    const fly = (frames: number): number[] => {
      const { root, tick, dispose } = orbitalTraffic(1, 21);
      tick(0, 0.2, false);
      for (let frame = 1; frame <= frames; frame += 1) tick((frame / frames) * 4, 1, false);
      const result = matricesOf(root);
      dispose();
      return result;
    };
    expect(largestGap(fly(240), fly(9))).toBeLessThan(1e-5);
  });

  it('repeats exactly for a seed and differs between seeds', () => {
    const fly = (seed: number): number[] => {
      const { root, tick, dispose } = orbitalTraffic(1, seed);
      tick(17, 0.01, false);
      const result = matricesOf(root);
      dispose();
      return result;
    };
    expect(fly(4)).toEqual(fly(4));
    expect(largestGap(fly(4), fly(5))).toBeGreaterThan(0.001);
    expect(largestGap(fly(0.1), fly(0.2))).toBeGreaterThan(0.001);
  });

  it('re-seeks when time goes backwards', () => {
    const scrubbed = orbitalTraffic(1, 6);
    scrubbed.tick(50, 0.3, false);
    scrubbed.tick(51, 1, false);
    scrubbed.tick(12, 0.7, false);
    const fresh = orbitalTraffic(1, 6);
    fresh.tick(12, 0.7, false);
    expect(matricesOf(scrubbed.root)).toEqual(matricesOf(fresh.root));
    scrubbed.dispose();
    fresh.dispose();
  });

  it('ignores a non-finite time', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 6);
    tick(12, 1, false);
    const before = matricesOf(root);
    tick(Number.NaN, 1, false);
    expect(matricesOf(root)).toEqual(before);
    dispose();
  });

  it('ticks without random numbers and reuses its buffers', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 6);
    const hulls = hullsOf(root);
    const lamps = lampsOf(root);
    const matrices = hulls.instanceMatrix.array;
    const glow = lamps.instanceColor?.array;
    const random = vi.spyOn(Math, 'random');
    try {
      for (let frame = 0; frame < 120; frame += 1) tick(frame * FRAME, 1, false);
      expect(random).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
    }
    expect(hulls.instanceMatrix.array).toBe(matrices);
    expect(lamps.instanceMatrix).toBe(hulls.instanceMatrix);
    expect(lamps.instanceColor?.array).toBe(glow);
    dispose();
  });
});

describe('orbitalTraffic running lights', () => {
  it('models a mirrored port and starboard pair', () => {
    const { root, dispose } = orbitalTraffic(1, 1);
    const { geometry } = lampsOf(root);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box?.min.x).toBeCloseTo(-(box?.max.x ?? 0), 6);
    const vertices = geometry.getAttribute('position');
    const sides = Array.from({ length: vertices.count }, (_, index) => Math.sign(vertices.getX(index)));
    expect(sides.filter((side) => side > 0)).toHaveLength(vertices.count / 2);
    expect(sides.filter((side) => side < 0)).toHaveLength(vertices.count / 2);
    dispose();
  });

  it('swells and rests slowly without flashing', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 9);
    const lamps = lampsOf(root);
    tick(0, 1, false);
    const crew = lamps.count;
    const previous = Array.from({ length: crew }, (_, index) => glowOf(lamps, index));
    const lowest = [...previous];
    const highest = [...previous];
    let steepest = 0;
    for (let frame = 1; frame <= 1200; frame += 1) {
      tick(frame * FRAME, 1, false);
      for (let index = 0; index < crew; index += 1) {
        const glow = glowOf(lamps, index);
        steepest = Math.max(steepest, Math.abs(glow - (previous[index] ?? glow)));
        lowest[index] = Math.min(lowest[index] ?? glow, glow);
        highest[index] = Math.max(highest[index] ?? glow, glow);
        previous[index] = glow;
      }
    }
    expect(steepest).toBeLessThan(0.03);
    expect(Math.max(...lowest)).toBe(0);
    expect(Math.min(...highest)).toBeGreaterThan(0.95);
    dispose();
  });
});

describe('orbitalTraffic reduced motion', () => {
  it('holds craft and lamps still with a fleet in view', () => {
    for (const seed of SEEDS) {
      const { root, tick, dispose } = orbitalTraffic(1, seed);
      const lamps = lampsOf(root);
      tick(1000, 1, true);
      const before = matricesOf(root);
      const glow = glowOf(lamps, 0);
      const facing = posesOf(hullsOf(root)).filter(({ position }) => position.z > 0);
      expect(facing.length).toBeGreaterThanOrEqual(6);

      tick(1007.3, 1, true);
      expect(matricesOf(root)).toEqual(before);
      expect(glowOf(lamps, 0)).toBe(glow);
      expect(glow).toBeGreaterThan(0);
      dispose();
    }
  });

  it('freezes in place and resumes without a jump', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 14);
    tick(20, 1, false);
    const flying = matricesOf(root);
    tick(25, 1, true);
    expect(matricesOf(root)).toEqual(flying);
    tick(60, 1, true);
    tick(60 + FRAME, 1, false);
    expect(largestGap(matricesOf(root), flying)).toBeLessThan(0.005);
    dispose();
  });

  it('still honours dormancy', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 14);
    tick(20, 1, true);
    tick(21, 0, true);
    expect(root.visible).toBe(false);
    dispose();
  });
});

describe('orbitalTraffic lifecycle', () => {
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects radius %s', (radius) => {
    expect(() => orbitalTraffic(radius, 1)).toThrow(RangeError);
  });

  it('releases every resource once and leaves its parent', () => {
    const { root, tick, dispose } = orbitalTraffic(1, 1);
    const scene = new THREE.Scene();
    scene.add(root);
    tick(1, 1, false);

    const meshes = [hullsOf(root), lampsOf(root)];
    const released = vi.fn();
    const meshDisposals = meshes.map((mesh) => {
      mesh.geometry.addEventListener('dispose', released);
      mesh.material.addEventListener('dispose', released);
      return vi.spyOn(mesh, 'dispose');
    });

    dispose();
    dispose();

    expect(released).toHaveBeenCalledTimes(4);
    for (const disposal of meshDisposals) expect(disposal).toHaveBeenCalledTimes(1);
    expect(scene.children).toHaveLength(0);
    expect(root.children).toHaveLength(0);

    tick(2, 1, false);
    expect(root.visible).toBe(false);
    for (const mesh of meshes) expect(mesh.count).toBe(0);
  });
});
