/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createDeuteriumLoop } from './deuteriumLoop';

function meshesOf(root: Object3D): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) found.push(node);
  });
  return found;
}
function meshNamed(root: Object3D, name: string): Mesh {
  const mesh = meshesOf(root).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`Missing mesh ${name}`);
  return mesh;
}
function instancesNamed(root: Object3D, name: string): InstancedMesh {
  const mesh = meshNamed(root, name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}
function materialOf(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial))
    throw new Error(`Unexpected material on ${mesh.name}`);
  return mesh.material;
}
function placements(mesh: Mesh): Matrix4[] {
  if (!(mesh instanceof InstancedMesh)) return [new Matrix4()];
  return Array.from({ length: mesh.count }, (_, i) =>
    new Matrix4().fromArray(mesh.instanceMatrix.array, i * 16),
  );
}
/** Hinge angle of every hatch, read back from the instance matrices. */
const hatchAngles = (root: Object3D): number[] =>
  placements(meshNamed(root, 'hatches')).map((m) => Math.acos(Math.min(1, m.elements[10] ?? Number.NaN)));
const openPorts = (root: Object3D): number[] =>
  hatchAngles(root).flatMap((angle, i) => (angle > 0.01 ? [i] : []));
const probeHeights = (root: Object3D): number[] =>
  placements(meshNamed(root, 'probes')).map((m) => m.elements[14] ?? Number.NaN);
const poseOf = (root: Object3D): number[] => [
  meshNamed(root, 'boom').rotation.z,
  meshNamed(root, 'filament').rotation.z,
  ...Array.from(instancesNamed(root, 'hatches').instanceMatrix.array),
  ...Array.from(instancesNamed(root, 'probes').instanceMatrix.array),
];
/** Exact bounds from every vertex, since cached instance bounds go stale. */
function boundsOf(root: Object3D): Box3 {
  root.updateMatrixWorld(true);
  const [box, point] = [new Box3(), new Vector3()];
  for (const mesh of meshesOf(root)) {
    const position = mesh.geometry.getAttribute('position');
    for (const placement of placements(mesh)) {
      placement.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1)
        box.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(placement));
    }
  }
  return box;
}
function expectClose(actual: readonly number[], expected: readonly number[], digits: number): void {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? Number.NaN, digits));
}

describe('deuterium loop: form and budget', () => {
  it('stays within the draw call and triangle budget', () => {
    const meshes = meshesOf(createDeuteriumLoop(7).group);
    const triangles = meshes.reduce(
      (sum, mesh) => sum + ((mesh.geometry.index?.count ?? 0) / 3) * placements(mesh).length,
      0,
    );
    expect(meshes).toHaveLength(10);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('fills its patch and never leaves it while every part moves', () => {
    const loop = createDeuteriumLoop(7);
    for (let seconds = 0; seconds <= 48; seconds += 3) {
      loop.tick(seconds, 1, false);
      const { min, max } = boundsOf(loop.group);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y, max.z)).toBeGreaterThan(0.9);
    }
  });

  it('bakes finite geometry with unit normals and matching winding', () => {
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
    for (const mesh of meshesOf(createDeuteriumLoop(3).group)) {
      const position = mesh.geometry.getAttribute('position');
      const normal = mesh.geometry.getAttribute('normal');
      const order = Array.from(mesh.geometry.index?.array ?? []);
      const at = (i: number): number => order[i] ?? Number.NaN;
      let flawed = 0;
      for (let i = 0; i < normal.count; i += 1) {
        const unit = Math.abs(n.fromBufferAttribute(normal, i).length() - 1) < 1e-4;
        if (!unit || !Number.isFinite(a.fromBufferAttribute(position, i).lengthSq())) flawed += 1;
      }
      for (let i = 0; i < order.length; i += 3) {
        a.fromBufferAttribute(position, at(i));
        b.fromBufferAttribute(position, at(i + 1)).sub(a);
        c.fromBufferAttribute(position, at(i + 2)).sub(a);
        n.fromBufferAttribute(normal, at(i));
        for (const k of [1, 2]) n.add(a.fromBufferAttribute(normal, at(i + k)));
        if (!(b.cross(c).dot(n) > 0)) flawed += 1;
      }
      expect(flawed, mesh.name).toBe(0);
    }
  });

  it('is reproducible per seed and varied between seeds', () => {
    const colors = (seed: number) =>
      Array.from(meshNamed(createDeuteriumLoop(seed).group, 'steel').geometry.getAttribute('color').array);
    expect(colors(11)).toEqual(colors(11));
    expect(colors(11)).not.toEqual(colors(12));
  });
});

describe('deuterium loop: motion', () => {
  it('sweeps the boom, advances the filament and services one port at a time', () => {
    const { group, tick } = createDeuteriumLoop(7);
    const served: number[] = [];
    for (const [seconds, yaw] of [
      [0, 0],
      [10, Math.PI / 2],
      [20, 0],
      [30, -Math.PI / 2],
      [40, 0],
    ] as const) {
      tick(seconds, 1, false);
      expect(meshNamed(group, 'boom').rotation.z).toBeCloseTo(yaw, 5);
      expect(meshNamed(group, 'filament').rotation.z).toBeCloseTo((seconds / 48) * Math.PI * 2, 5);
    }
    for (const start of [48, 60, 72, 84]) {
      tick(start + 6, 1, false);
      expect(openPorts(group)).toHaveLength(1);
      expect(Math.max(...hatchAngles(group))).toBeCloseTo(1.25, 4);
      served.push(...openPorts(group));
      tick(start + 11.9, 1, false);
      expect(openPorts(group)).toEqual([]);
    }
    expect(served.sort()).toEqual([0, 1, 2, 3]);
  });

  it('raises only the two probes under the opposed scan heads', () => {
    const { group, tick } = createDeuteriumLoop(7);
    const rest = probeHeights(group);
    tick((40 / (Math.PI * 2)) * Math.asin(0.25), 1, false); // Boom at 22.5 degrees.
    expectClose(
      probeHeights(group),
      rest.map((height, i) => height + (i % 4 === 0 ? 0.018 : 0)),
      5,
    );
  });

  it('reaches the same pose at slow and high refresh rates', () => {
    const run = (steps: number): number[] => {
      const { group, tick } = createDeuteriumLoop(5);
      tick(0, 0, false);
      for (let i = 1; i <= steps; i += 1) tick((i / steps) * 25, 0.8, false);
      expect(openPorts(group)).toHaveLength(1);
      return poseOf(group);
    };
    expectClose(run(25 * 144), run(9), 3);
  });

  it('parks without a jump, then holds still and uploads nothing', () => {
    const { group, tick } = createDeuteriumLoop(7);
    tick(10, 1, false);
    tick(10 + 1 / 60, 0, false);
    expect(meshNamed(group, 'boom').rotation.z).toBeCloseTo(Math.PI / 2, 1);
    tick(60, 0, false);
    expect(meshNamed(group, 'boom').rotation.z).toBeCloseTo(0, 6);
    expect(openPorts(group)).toEqual([]);
    const [pose, version] = [poseOf(group), instancesNamed(group, 'hatches').instanceMatrix.version];
    for (let seconds = 61; seconds < 90; seconds += 1) tick(seconds, 0, false);
    expect(poseOf(group)).toEqual(pose);
    expect(instancesNamed(group, 'hatches').instanceMatrix.version).toBe(version);
  });

  it('holds one rest pose under reduced motion and resumes from it', () => {
    const { group, tick } = createDeuteriumLoop(7);
    const rest = poseOf(group);
    tick(17, 1, false);
    for (const [seconds, activity] of [
      [18, 1],
      [25.5, 0.4],
      [400, 1],
    ] as const) {
      tick(seconds, activity, true);
      expectClose(poseOf(group), rest, 6);
      expect(materialOf(meshNamed(group, 'filament')).emissiveIntensity).toBe(activity);
    }
    tick(400 + 1 / 60, 1, false);
    expectClose(poseOf(group), rest, 2);
  });
});

describe('deuterium loop: appearance and safety', () => {
  it('keeps lit surfaces when unpowered and stays dim at full power', () => {
    const { group, tick } = createDeuteriumLoop(7);
    const glowing = ['lens', 'filament', 'plasma'].map((name) => materialOf(meshNamed(group, name)));
    tick(0, 0, false);
    expect(glowing.map((material) => material.emissiveIntensity)).toEqual([0, 0, 0]);
    for (const mesh of meshesOf(group)) expect(mesh.visible && materialOf(mesh).opacity > 0).toBe(true);
    tick(60, 1, false);
    for (const material of glowing) expect(material.emissiveIntensity).toBeLessThanOrEqual(1);
    expect(materialOf(meshNamed(group, 'plasma')).opacity).toBeLessThan(0.2);
  });

  it('survives invalid input with finite poses', () => {
    const { group, tick } = createDeuteriumLoop(Number.NaN);
    const values = [Number.NaN, Infinity, -Infinity, -5, Number.MAX_VALUE, 0, Number.MAX_VALUE, 0.5];
    for (const seconds of values)
      for (const activity of values) {
        tick(seconds, activity, false);
        expect(poseOf(group).every((value) => Number.isFinite(value))).toBe(true);
        expect(materialOf(meshNamed(group, 'lens')).emissiveIntensity).toBeLessThanOrEqual(0.7);
      }
  });

  it('frees each owned resource once and spares the host', () => {
    const loop = createDeuteriumLoop(7);
    const owned = new Set<{ dispose(): void }>();
    for (const mesh of meshesOf(loop.group)) {
      const { roughnessMap, emissiveMap } = materialOf(mesh);
      for (const item of [mesh.geometry, materialOf(mesh), roughnessMap, emissiveMap])
        if (item) owned.add(item);
      if (mesh instanceof InstancedMesh) owned.add(mesh);
    }
    expect(owned.size).toBe(10 + 9 + 2 + 2); // Geometries, materials, textures, instanced meshes.
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    const [host, foreign] = [new Group(), new Mesh()];
    const foreignDispose = vi.spyOn(foreign.geometry, 'dispose');
    host.add(loop.group.add(foreign));
    loop.dispose();
    loop.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(foreignDispose).not.toHaveBeenCalled();
    expect(loop.group.children).toEqual([foreign]);
    expect(loop.group.parent).toBe(host);
    expect(() => loop.tick(5, 1, false)).not.toThrow();
  });
});
