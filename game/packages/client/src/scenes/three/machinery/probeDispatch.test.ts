/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { Bone, Box3, Group, MeshStandardMaterial, Quaternion, SkinnedMesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createProbeDispatch } from './probeDispatch';
import type { ProbeDispatch } from './probeDispatch';

const CYCLE = 45.5;
interface JointPose {
  readonly position: Vector3;
  readonly turn: Quaternion;
}

const joint = (dispatch: ProbeDispatch, name: string): Object3D => {
  const found = dispatch.group.getObjectByName(`probe-dispatch:${name}`);
  if (!found) throw new Error(`Missing joint ${name}`);
  return found;
};
const meshesOf = (dispatch: ProbeDispatch): SkinnedMesh[] => {
  const meshes: SkinnedMesh[] = [];
  dispatch.group.traverse((object) => {
    if (object instanceof SkinnedMesh) meshes.push(object);
  });
  return meshes;
};
const materialOf = (mesh: SkinnedMesh): MeshStandardMaterial => {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error('Expected one standard material');
  return mesh.material;
};
/** Local pose of every joint except the free-running fan. */
const capture = (dispatch: ProbeDispatch): JointPose[] => {
  const poses: JointPose[] = [];
  dispatch.group.traverse((object) => {
    if (!(object instanceof Bone) || object.name === 'probe-dispatch:fan') return;
    poses.push({ position: object.position.clone(), turn: object.quaternion.clone() });
  });
  return poses;
};
/** Largest joint difference, in units or radians. Rounding in acos allows about 1e-7. */
const deviation = (a: readonly JointPose[], b: readonly JointPose[]): number =>
  a.reduce((worst, pose, i) => {
    const other = b[i];
    if (!other) return Infinity;
    return Math.max(worst, pose.position.distanceTo(other.position), pose.turn.angleTo(other.turn));
  }, 0);
const poseAt = (seconds: number, activity = 1): JointPose[] => {
  const dispatch = createProbeDispatch(7);
  dispatch.tick(seconds, activity, false);
  return capture(dispatch);
};

describe('createProbeDispatch: construction', () => {
  it('meets the draw call and triangle budgets with sound attributes', () => {
    const meshes = meshesOf(createProbeDispatch(7));
    let triangles = 0;
    for (const mesh of meshes) {
      const { position, normal, skinIndex } = mesh.geometry.attributes;
      if (!position || !normal || !skinIndex) throw new Error('Missing attribute');
      triangles += (mesh.geometry.index?.count ?? 0) / 3;
      let [normalError, lastJoint] = [0, 0];
      for (let i = 0; i < normal.count; i += 1) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        normalError = Math.max(normalError, Math.abs(length - 1));
        lastJoint = Math.max(lastJoint, skinIndex.getX(i));
      }
      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
      expect(normalError).toBeLessThan(1e-4);
      expect(lastJoint).toBeLessThan(mesh.skeleton.bones.length);
      expect(materialOf(mesh).transparent).toBe(false);
    }
    expect(meshes.length).toBeLessThan(11);
    expect(new Set(meshes.map((mesh) => mesh.skeleton)).size).toBe(1);
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const colours = (seed: number) =>
      meshesOf(createProbeDispatch(seed)).map((mesh) =>
        Array.from(mesh.geometry.attributes.color?.array ?? []),
      );
    expect(colours(11)).toEqual(colours(11));
    expect(colours(11)).not.toEqual(colours(12));
  });

  it('stays inside its patch in every pose and fills most of it', () => {
    const dispatch = createProbeDispatch(7);
    for (let time = 0; time <= CYCLE; time += 2) {
      dispatch.tick(time, 1, false);
      dispatch.group.updateMatrixWorld(true);
      const { min, max } = new Box3().setFromObject(dispatch.group, true);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(min.z)).toBeLessThan(1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y)).toBeGreaterThan(0.9);
    }
  }, 30_000);
});

describe('createProbeDispatch: programme', () => {
  it('opens and closes each mechanism in an interlocked order', () => {
    const dispatch = createProbeDispatch(7);
    const track = (name: string, read: (object: Object3D) => number) => {
      const part = joint(dispatch, name);
      dispatch.tick(0, 1, true);
      const open = read(part);
      dispatch.tick(0, 0, true);
      const parked = read(part);
      const times = { starts: Infinity, opened: Infinity, closes: 0, closed: 0 };
      for (let time = 0; time <= CYCLE; time += 0.05) {
        dispatch.tick(time, 1, false);
        const amount = (read(part) - parked) / (open - parked);
        if (amount > 0.01) {
          times.starts = Math.min(times.starts, time);
          times.closed = time;
        }
        if (amount >= 0.99) {
          times.opened = Math.min(times.opened, time);
          times.closes = time;
        }
      }
      return times;
    };
    const lift = track('lift', (part) => part.position.z);
    const boom = track('antenna-boom', (part) => part.rotation.x);
    const petal = track('antenna-petal-0', (part) => part.rotation.y);
    const left = track('wing-left-tip', (part) => part.rotation.y);
    const right = track('wing-right-tip', (part) => part.rotation.y);
    const sensor = track('sensor-slide', (part) => part.position.z);
    expect(lift.opened).toBeLessThan(boom.starts);
    expect(boom.starts).toBeLessThan(petal.starts);
    expect(petal.opened).toBeLessThan(Math.min(left.starts, right.starts));
    expect(Math.max(left.opened, right.opened)).toBeLessThan(sensor.starts);
    expect(sensor.closed).toBeLessThan(Math.min(left.closes, right.closes));
    expect(Math.max(left.closed, right.closed)).toBeLessThan(petal.closes);
    expect(boom.closed).toBeLessThan(lift.closes);
  });

  it('scans both ways only when extended, with the probe always seated and visible', () => {
    const dispatch = createProbeDispatch(7);
    const [head, slide, cradle] = [
      joint(dispatch, 'sensor-head'),
      joint(dispatch, 'sensor-slide'),
      joint(dispatch, 'cradle'),
    ];
    const [stowed, seat] = [slide.position.z, cradle.position.clone()];
    let [least, most] = [0, 0];
    for (let time = 0; time <= CYCLE; time += 0.1) {
      dispatch.tick(time, 1, false);
      least = Math.min(least, head.rotation.z);
      most = Math.max(most, head.rotation.z);
      if (Math.abs(head.rotation.z) > 1e-4) expect(slide.position.z - stowed).toBeCloseTo(0.11, 6);
      expect(cradle.position.equals(seat)).toBe(true);
      expect(joint(dispatch, 'lift').position.z).toBeLessThanOrEqual(0.41 + 1e-9);
      let intact = true;
      dispatch.group.traverse(({ visible, scale }) => {
        intact &&= visible && scale.x * scale.y * scale.z === 1;
      });
      expect(intact).toBe(true);
    }
    expect(least).toBeLessThan(-1.3);
    expect(most).toBeGreaterThan(1.3);
  });

  it('gives the same pose for any frame partition, and when scrubbed backwards', () => {
    const [fine, coarse] = [createProbeDispatch(7), createProbeDispatch(7)];
    for (let frame = 1; frame <= 240 * 20; frame += 1) fine.tick(frame / 240, 1, false);
    for (const time of [0.4, 3.1, 9.9, 38, 20]) coarse.tick(time, 1, false);
    expect(deviation(capture(fine), poseAt(20))).toBeLessThan(1e-4);
    expect(deviation(capture(coarse), poseAt(20))).toBeLessThan(1e-4);
  });

  it.each([5, 9, 13, 20, 26, 33, 38])('returns to park without a jump when stopped at %d s', (stop) => {
    const dispatch = createProbeDispatch(7);
    dispatch.tick(stop, 1, false);
    let previous = capture(dispatch);
    let largestStep = 0;
    for (let frame = 1; frame <= 60 * 12; frame += 1) {
      dispatch.tick(stop + frame / 60, 0, false);
      const current = capture(dispatch);
      largestStep = Math.max(largestStep, deviation(previous, current));
      previous = current;
    }
    expect(largestStep).toBeLessThan(0.1);
    expect(deviation(previous, poseAt(0, 0))).toBeLessThan(1e-4);
    const angle = joint(dispatch, 'fan').rotation.z;
    dispatch.tick(stop + 60, 0, false);
    expect(joint(dispatch, 'fan').rotation.z).toBe(angle);
  });
});

describe('createProbeDispatch: safety and ownership', () => {
  it('holds a still pose under reduced motion and resumes from it', () => {
    const dispatch = createProbeDispatch(7);
    dispatch.tick(8, 1, true);
    const still = capture(dispatch);
    const angle = joint(dispatch, 'fan').rotation.z;
    dispatch.tick(31, 0.3, true);
    expect(deviation(still, capture(dispatch))).toBeLessThan(1e-6);
    expect(joint(dispatch, 'fan').rotation.z).toBe(angle);
    expect(deviation(still, poseAt(0, 0))).toBeGreaterThan(1);
    dispatch.tick(31 + 1 / 60, 1, false);
    expect(deviation(still, capture(dispatch))).toBeLessThan(0.01);
    dispatch.tick(32, 0, true);
    expect(deviation(capture(dispatch), poseAt(0, 0))).toBeLessThan(1e-6);
  });

  it.each([NaN, Infinity, -Infinity, -5, 1e300])('keeps a finite pose with the input %d', (value) => {
    const dispatch = createProbeDispatch(value);
    for (const [seconds, activity, reduced] of [
      [value, 1, false],
      [4, value, false],
      [value, value, true],
    ] as const) {
      dispatch.tick(seconds, activity, reduced);
      const numbers = capture(dispatch).flatMap(({ position, turn }) => [
        ...position.toArray(),
        ...turn.toArray(),
      ]);
      expect(numbers.every(Number.isFinite)).toBe(true);
    }
  });

  it('creates and re-uploads nothing while ticking', () => {
    const dispatch = createProbeDispatch(7);
    const state = () =>
      meshesOf(dispatch).flatMap((mesh) => [
        mesh.uuid,
        mesh.geometry.uuid,
        materialOf(mesh).uuid,
        materialOf(mesh).version,
        ...Object.values(mesh.geometry.attributes).map((item) => ('version' in item ? item.version : -1)),
      ]);
    const before = state();
    for (let frame = 0; frame < 300; frame += 1) dispatch.tick(frame / 10, 0.8, false);
    expect(state()).toEqual(before);
  });

  it('disposes its own resources once and leaves host objects alone', () => {
    const dispatch = createProbeDispatch(7);
    const [host, guest] = [new Group(), new Group()];
    host.add(dispatch.group);
    dispatch.group.add(guest);
    const meshes = meshesOf(dispatch);
    const lift = joint(dispatch, 'lift');
    const released = vi.fn();
    for (const mesh of meshes) {
      mesh.geometry.addEventListener('dispose', released);
      materialOf(mesh).addEventListener('dispose', released);
    }
    const skeleton = meshes[0]?.skeleton;
    if (!skeleton) throw new Error('Missing skeleton');
    const freed = vi.spyOn(skeleton, 'dispose');
    dispatch.dispose();
    dispatch.dispose();
    expect(released).toHaveBeenCalledTimes(meshes.length * 2);
    expect(freed).toHaveBeenCalledTimes(1);
    expect(dispatch.group.parent).toBe(host);
    expect(dispatch.group.children).toEqual([guest]);
    const height = lift.position.z;
    dispatch.tick(20, 1, false);
    expect(lift.position.z).toBe(height);
  });
});
