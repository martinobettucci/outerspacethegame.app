/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { createDefenseTrack, DEFENSE_TRACK_LIMITS as LIMITS } from './defenseTrack';
import type { DefenseTrack } from './defenseTrack';

const FRAME = 1 / 60;

function part(track: DefenseTrack, name: string): Mesh {
  const found = track.group.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`missing part: ${name}`);
  return found;
}

function barrelOf(track: DefenseTrack): InstancedMesh {
  const found = track.group.getObjectByName('split-barrel');
  if (!(found instanceof InstancedMesh)) throw new Error('missing split barrel');
  return found;
}

function meshes(track: DefenseTrack): Mesh[] {
  const found: Mesh[] = [];
  track.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

const materialOf = (mesh: Mesh): MeshStandardMaterial => mesh.material as MeshStandardMaterial;
const yawOf = (track: DefenseTrack): number => part(track, 'turret').rotation.z;
const elevationOf = (track: DefenseTrack): number => -part(track, 'gun').rotation.y;
const glowOf = (track: DefenseTrack): number => materialOf(part(track, 'optic')).emissiveIntensity;
const isLocked = (track: DefenseTrack): boolean => glowOf(track) > 1.39;

/** Everything visible that can change: world matrices, barrel shells and optic glow. */
function snapshot(track: DefenseTrack): number[] {
  track.group.updateMatrixWorld(true);
  return [
    ...meshes(track).flatMap((mesh) => [...mesh.matrixWorld.elements]),
    ...Array.from(barrelOf(track).instanceMatrix.array),
    glowOf(track),
  ];
}

function gunPose(track: DefenseTrack): number[] {
  track.group.updateMatrixWorld(true);
  return [...part(track, 'gun').matrixWorld.elements];
}

function difference(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

describe('defense track construction', () => {
  it('stays within the draw-call, triangle and material budgets', () => {
    const track = createDefenseTrack(7);
    const parts = meshes(track);
    const triangles = parts.reduce(
      (sum, mesh) =>
        sum +
        ((mesh.geometry.getIndex()?.count ?? 0) / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1),
      0,
    );
    expect(parts.length).toBeLessThanOrEqual(10);
    expect(parts.length + parts.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
    expect(new Set(parts.map((mesh) => mesh.material)).size).toBe(2);
    track.dispose();
  });

  it('builds finite geometry whose faces and unit normals point the same way', () => {
    const track = createDefenseTrack(7);
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    let invalid = 0;
    for (const mesh of meshes(track)) {
      const position = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error('expected indexed geometry');
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i));
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        normal.fromBufferAttribute(normals, index.getX(i));
        const facing = b.cross(c).dot(normal);
        if (!Number.isFinite(facing) || facing < -1e-12 || Math.abs(normal.length() - 1) > 1e-3) invalid++;
      }
    }
    expect(invalid).toBe(0);
    track.dispose();
  });

  it('is deterministic per seed and varies between seeds', () => {
    const [a, b, c] = [createDefenseTrack(42), createDefenseTrack(42), createDefenseTrack(43)];
    for (const track of [a, b, c]) track.tick(23, 1, false);
    expect(difference(snapshot(a), snapshot(b))).toBe(0);
    expect(difference(snapshot(a), snapshot(c))).toBeGreaterThan(1e-3);
    expect(part(a, 'base').geometry.getAttribute('color').array).toEqual(
      part(b, 'base').geometry.getAttribute('color').array,
    );
    for (const track of [a, b, c]) track.dispose();
  });

  it('fills the patch without leaving it in any patrol pose', () => {
    const track = createDefenseTrack(11);
    const bounds = new Box3();
    for (let i = 0; i <= 40; i++) {
      track.tick(i * 3.1, i === 0 ? 0 : 1, false);
      track.group.updateMatrixWorld(true);
      bounds.setFromObject(track.group, true);
      expect(Math.min(bounds.min.x, bounds.min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(bounds.max.x, bounds.max.y)).toBeLessThanOrEqual(0.5);
      expect(bounds.min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(bounds.max.z).toBeLessThanOrEqual(1.05);
    }
    const size = bounds.getSize(new Vector3());
    expect(Math.min(size.x, size.y, size.z)).toBeGreaterThan(0.9);
    track.dispose();
  });
});

describe('defense track motion', () => {
  it('parks depressed over the travel lock and then stays still', () => {
    const track = createDefenseTrack(3);
    track.tick(0, 0, false);
    const parked = snapshot(track);
    expect(yawOf(track)).toBeCloseTo(0, 10);
    expect(elevationOf(track)).toBeCloseTo(LIMITS.parkElevation, 10);
    const rest = part(track, 'gun').localToWorld(new Vector3(0.395, 0, 0));
    expect(rest.x).toBeCloseTo(0.371, 2);
    expect(rest.z).toBeCloseTo(0.415, 2);
    for (const seconds of [0.5, 7, 60, 10_000]) {
      track.tick(seconds, 0, false);
      expect(difference(snapshot(track), parked)).toBe(0);
    }
    track.dispose();
  });

  it('raises before slewing, and centres before lowering', () => {
    const track = createDefenseTrack(3);
    track.tick(30, 0, false);
    const parked = gunPose(track);
    let slewed = 0;
    let lowest = Infinity;
    for (let i = 1; i <= 720; i++) {
      track.tick(30 + i * FRAME, i <= 420 ? 1 : 0, false);
      if (Math.abs(yawOf(track)) > 1e-9) {
        slewed++;
        lowest = Math.min(lowest, elevationOf(track));
      }
      if (i === 30) expect(elevationOf(track)).toBeGreaterThan(LIMITS.parkElevation);
      if (i <= 55) expect(yawOf(track)).toBeCloseTo(0, 10);
    }
    expect(slewed).toBeGreaterThan(200);
    expect(lowest).toBeGreaterThanOrEqual(LIMITS.readyElevation - 1e-9);
    expect(difference(gunPose(track), parked)).toBeLessThan(1e-9);
    // The flywheel keeps the angle at which it coasted to rest, and nothing moves afterwards.
    const still = snapshot(track);
    track.tick(50, 0, false);
    expect(difference(snapshot(track), still)).toBeLessThan(1e-9);
    track.dispose();
  });

  it('sweeps both sides and locks intermittently within its mechanical limits', () => {
    const track = createDefenseTrack(19);
    const step = 0.05;
    let [previous, wasLocked, lockedFrames, episodes, left, right] = [0, false, 0, 0, 0, 0];
    let [fastest, highest, misaligned] = [0, 0, 0];
    for (let i = 0; i <= 2400; i++) {
      track.tick(i * step, 1, false);
      const yaw = yawOf(track);
      if (i > 0) fastest = Math.max(fastest, Math.abs(yaw - previous) / step);
      previous = yaw;
      left = Math.max(left, yaw);
      right = Math.min(right, yaw);
      highest = Math.max(highest, elevationOf(track));
      const locked = isLocked(track);
      if (locked) {
        lockedFrames++;
        misaligned = Math.max(misaligned, Math.abs(part(track, 'sensor').rotation.z));
      }
      if (locked && !wasLocked) episodes++;
      wasLocked = locked;
    }
    expect(left).toBeGreaterThan(0.5);
    expect(right).toBeLessThan(-0.5);
    expect(Math.max(left, -right)).toBeLessThanOrEqual(LIMITS.maxYaw);
    expect(highest).toBeLessThanOrEqual(LIMITS.maxElevation + 1e-9);
    expect(fastest).toBeLessThanOrEqual(LIMITS.maxPatrolRate + 1e-6);
    expect(episodes).toBeGreaterThanOrEqual(3);
    expect(lockedFrames / 2401).toBeGreaterThan(0.05);
    expect(lockedFrames / 2401).toBeLessThan(0.5);
    expect(misaligned).toBeLessThan(0.02);
    track.dispose();
  });

  it('keeps the bearing cage and the elevation actuator mechanically coupled', () => {
    const track = createDefenseTrack(5);
    const cylinder = part(track, 'actuator-cylinder');
    const piston = part(track, 'actuator-piston');
    for (let i = 0; i <= 60; i++) {
      track.tick(i * 1.7, i === 0 ? 0 : 1, false);
      track.group.updateMatrixWorld(true);
      expect(part(track, 'bearing-cage').rotation.z).toBeCloseTo(yawOf(track) / 2, 10);
      const lug = part(track, 'gun').localToWorld(new Vector3(0.085, 0, -0.075));
      expect(piston.getWorldPosition(new Vector3()).distanceTo(lug)).toBeLessThan(1e-9);
      const stroke = piston.position.clone().sub(cylinder.position);
      const axis = new Vector3(1, 0, 0).applyEuler(cylinder.rotation);
      expect(axis.dot(stroke) / stroke.length()).toBeCloseTo(1, 9);
      // The .19 piston neither strikes the cylinder floor (.012) nor leaves its mouth (.17).
      expect(stroke.length()).toBeGreaterThan(0.19 + 0.012);
      expect(stroke.length()).toBeLessThan(0.19 + 0.17 - 0.02);
    }
    track.dispose();
  });

  it('reaches the same pose at any frame rate', () => {
    const [slow, fast] = [createDefenseTrack(8), createDefenseTrack(8)];
    slow.tick(0, 0, false);
    fast.tick(0, 0, false);
    slow.tick(9, 1, false);
    for (let i = 1; i <= 9 * 240; i++) fast.tick(i / 240, 1, false);
    expect(difference(snapshot(slow), snapshot(fast))).toBeLessThan(1e-6);
    slow.dispose();
    fast.dispose();
  });

  it('never fires: no recoil, no effects and no change to the scene graph', () => {
    const track = createDefenseTrack(13);
    const barrel = barrelOf(track);
    const types = (): string[] => {
      const found: string[] = [];
      track.group.traverse((object) => {
        found.push(object.type);
      });
      return found;
    };
    const before = types();
    let travel = 0;
    for (let i = 0; i <= 480; i++) {
      track.tick(i * 0.25, 1, false);
      const matrices = barrel.instanceMatrix.array;
      travel = Math.max(
        travel,
        Math.abs(matrices[12] ?? 1),
        Math.abs(matrices[28] ?? 1),
        barrel.position.length(),
      );
    }
    expect(travel).toBe(0);
    expect(types()).toEqual(before);
    expect(before.some((type) => /Light|Points|Sprite|Line/.test(type))).toBe(false);
    track.dispose();
  });
});

describe('defense track accessibility and safety', () => {
  it('holds one still pose under reduced motion and resumes without a jump', () => {
    const track = createDefenseTrack(21);
    track.tick(40, 1, false);
    track.tick(41, 1, false);
    track.tick(42, 1, true);
    const still = snapshot(track);
    expect(yawOf(track)).toBeCloseTo(0, 10);
    expect(elevationOf(track)).toBeCloseTo(LIMITS.readyElevation, 10);
    for (const [seconds, activity] of [
      [43, 1],
      [57.3, 0.4],
      [900, 0.8],
    ] as const) {
      track.tick(seconds, activity, true);
      expect(difference(snapshot(track), still)).toBe(0);
    }
    track.tick(900 + FRAME, 1, false);
    expect(difference(snapshot(track), still)).toBeLessThan(0.05);
    track.tick(901, 0, true);
    expect(elevationOf(track)).toBeCloseTo(LIMITS.parkElevation, 10);
    track.dispose();
  });

  it('contains invalid seeds, times and activities', () => {
    for (const seed of [Number.NaN, Infinity, -5.5, 1e20]) {
      const track = createDefenseTrack(seed);
      for (const seconds of [
        Number.NaN,
        4,
        -Infinity,
        -80,
        1e9,
        -Number.MAX_VALUE,
        Number.MAX_VALUE,
        12,
      ]) {
        for (const activity of [Number.NaN, -3, 0.5, 9, Infinity]) {
          track.tick(seconds, activity, false);
          expect(snapshot(track).every(Number.isFinite)).toBe(true);
        }
      }
      track.dispose();
    }
    const track = createDefenseTrack(1);
    track.tick(20, 1, false);
    const held = snapshot(track);
    track.tick(Number.NaN, 1, false);
    expect(difference(snapshot(track), held)).toBe(0);
    track.tick(5, Number.NaN, false);
    expect(elevationOf(track)).toBeCloseTo(LIMITS.parkElevation, 10);
    track.dispose();
  });

  it('creates and uploads nothing per frame beyond the two barrel matrices', () => {
    const track = createDefenseTrack(2);
    const resources = (): unknown[] =>
      meshes(track).flatMap((mesh) => [
        mesh.geometry,
        mesh.material,
        mesh.geometry.getAttribute('position'),
        mesh.geometry.getIndex(),
      ]);
    const versions = (): number[] =>
      meshes(track).flatMap((mesh) => [
        materialOf(mesh).version,
        materialOf(mesh).roughnessMap?.version ?? 0,
        ...Object.values(mesh.geometry.attributes).map(
          (attribute) => (attribute as { version: number }).version,
        ),
      ]);
    const [before, beforeVersions, matrices] = [
      resources(),
      versions(),
      barrelOf(track).instanceMatrix.array,
    ];
    for (let i = 0; i < 600; i++) track.tick(i * 0.1, 1, false);
    expect(resources().every((resource, i) => resource === before[i])).toBe(true);
    expect(versions()).toEqual(beforeVersions);
    expect(barrelOf(track).instanceMatrix.array).toBe(matrices);
    track.dispose();
  });

  it('disposes each owned resource once, spares foreign ones and ignores later ticks', () => {
    const track = createDefenseTrack(4);
    const scene = new Scene();
    const sibling = new Group();
    scene.add(sibling, track.group);
    const counts = new Map<string, number>();
    const count = (key: string) => (): void => {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    };
    const parts = meshes(track);
    parts.forEach((mesh) => mesh.geometry.addEventListener('dispose', count(`geometry:${mesh.name}`)));
    const materials = new Set(parts.map(materialOf));
    [...materials].forEach((material, i) => material.addEventListener('dispose', count(`material:${i}`)));
    const strips = new Set(
      [...materials].flatMap((material) => [material.roughnessMap, material.metalnessMap]),
    );
    strips.delete(null);
    strips.forEach((strip) => strip?.addEventListener('dispose', count('texture')));
    barrelOf(track).addEventListener('dispose', count('instances'));
    const foreign = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    foreign.geometry.addEventListener('dispose', count('foreign'));
    foreign.material.addEventListener('dispose', count('foreign'));
    track.group.add(foreign);

    track.tick(12, 1, false);
    const yaw = yawOf(track);
    track.dispose();
    track.dispose();
    expect(strips.size).toBe(1);
    expect(counts.has('foreign')).toBe(false);
    expect(counts.size).toBe(parts.length + materials.size + 2);
    expect([...counts.values()].every((times) => times === 1)).toBe(true);
    expect(scene.children.length === 1 && scene.children[0] === sibling).toBe(true);
    track.tick(40, 0, false);
    expect(yawOf(track)).toBe(yaw);
    foreign.geometry.dispose();
    foreign.material.dispose();
  });
});
