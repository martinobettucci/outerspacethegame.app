/** @verifies docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import {
  BufferGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  Object3D,
  OrthographicCamera,
  Texture,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { makeMeridian, type MeridianMode } from './meridian';

const ACTIVE = ['colony', 'awaiting', 'orbit'] as const;
const MODES: readonly MeridianMode[] = [...ACTIVE, 'none'];
const PIXELS = 145;

function find(root: Object3D, name: string): Object3D {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing object: ${name}`);
  return object;
}

function drawn(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverseVisible((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function triangles(mesh: Mesh): number {
  const geometry: BufferGeometry = mesh.geometry;
  const corners = geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
  return (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
}

/** Visits every world-space vertex, instances included. */
function eachVertex(mesh: Mesh, visit: (vertex: Vector3) => void): void {
  const geometry: BufferGeometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  const world = new Matrix4();
  const vertex = new Vector3();
  const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
  for (let copy = 0; copy < copies; copy += 1) {
    world.identity();
    if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, world);
    world.premultiply(mesh.matrixWorld);
    for (let i = 0; i < position.count; i += 1) {
      visit(vertex.fromBufferAttribute(position, i).applyMatrix4(world));
    }
  }
}

function farthest(root: Object3D): number {
  root.updateMatrixWorld(true);
  let distance = 0;
  for (const mesh of drawn(root)) {
    eachVertex(mesh, (vertex) => {
      distance = Math.max(distance, vertex.length());
    });
  }
  return distance;
}

function pose(root: Object3D): unknown[] {
  root.updateMatrixWorld(true);
  const state: unknown[] = [];
  root.traverse((object) => {
    state.push([object.name, object.visible, ...object.matrixWorld.elements]);
  });
  return state;
}

function worldPosition(object: Object3D): Vector3 {
  object.updateWorldMatrix(true, false);
  return new Vector3().setFromMatrixPosition(object.matrixWorld);
}

describe('makeMeridian', () => {
  it('stays inside its bounds and drawing budget, even with re-inclined orbits', () => {
    const meridian = makeMeridian(17);
    for (const mode of MODES) {
      for (let slot = 0; slot < 12; slot += 1) {
        for (let i = 0; i < 3; i += 1) {
          find(meridian.root, `meridian-orbit-${i}`).rotation.set(slot * 0.7 + i, slot * 1.3, i);
        }
        meridian.sample(slot * 137, mode, slot, false);
        expect(farthest(meridian.root)).toBeLessThanOrEqual(1);
      }
      const meshes = drawn(meridian.root);
      expect(meshes.length).toBeLessThan(28);
      expect(meshes.reduce((sum, mesh) => sum + triangles(mesh), 0)).toBeLessThan(10_000);
      for (const material of meshes.flatMap(materialsOf)) {
        expect(Object.values(material).some((value) => value instanceof Texture)).toBe(false);
      }
    }
    meridian.dispose();
  });

  it('moves slowly and deterministically, with the marker on the selected planet', () => {
    const first = makeMeridian(42);
    const second = makeMeridian(42);
    const marker = find(first.root, 'meridian-marker');
    second.sample(9_000, 'awaiting', 3, false);
    second.sample(1, 'none', 0, true);

    const places = new Set<string>();
    for (let slot = 0; slot < 12; slot += 1) {
      first.sample(321.5, 'orbit', slot, false);
      second.sample(321.5, 'orbit', slot, false);
      expect(pose(first.root)).toEqual(pose(second.root));

      const planets = find(first.root, `meridian-planets-${slot % 3}`);
      if (!(planets instanceof InstancedMesh)) throw new Error('Planets must be instanced');
      const planet = new Matrix4();
      planets.getMatrixAt(Math.floor(slot / 3), planet);
      const expected = new Vector3().setFromMatrixPosition(planet.premultiply(planets.matrixWorld));
      const before = worldPosition(marker);
      expect(before.distanceTo(expected)).toBeLessThan(1e-5);
      places.add(
        before
          .toArray()
          .map((value) => value.toFixed(3))
          .join(),
      );

      first.sample(322.5, 'orbit', slot, false);
      const perSecond = worldPosition(marker).distanceTo(before);
      expect(perSecond).toBeGreaterThan(0);
      expect(perSecond).toBeLessThan(0.03);
    }
    expect(places.size).toBe(12);
    first.dispose();
    second.dispose();
  });

  it('shows a legible status shape, honours reduced and none, and disposes once', () => {
    const meridian = makeMeridian(5);
    const { root } = meridian;
    const camera = new OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 10);
    camera.position.set(2, 1.4, 3.8);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const towardsCamera = camera.position.clone().normalize();
    const shapes = new Set<BufferGeometry>();

    for (const mode of ACTIVE) {
      meridian.sample(60, mode, 4, false);
      root.updateMatrixWorld(true);
      const marker = find(root, 'meridian-marker');
      expect(new Vector3(0, 0, 1).applyQuaternion(marker.quaternion).dot(towardsCamera)).toBeCloseTo(1, 5);

      const visible = drawn(marker).filter((mesh) => mesh.name !== 'status-backing');
      expect(visible.map((mesh) => mesh.name)).toEqual([`status-${mode}`]);
      for (const mesh of visible) {
        shapes.add(mesh.geometry);
        expect(materialsOf(mesh).every((material) => !material.depthTest)).toBe(true);
        let low = Infinity;
        let high = -Infinity;
        eachVertex(mesh, (vertex) => {
          const y = vertex.project(camera).y;
          low = Math.min(low, y);
          high = Math.max(high, y);
        });
        expect(((high - low) / 2) * PIXELS).toBeGreaterThanOrEqual(17);
      }
    }
    expect(shapes.size).toBe(3);

    for (const mode of MODES) {
      meridian.sample(0, mode, 4, true);
      const still = pose(root);
      meridian.sample(9_999, mode, 4, true);
      expect(pose(root)).toEqual(still);
    }

    meridian.sample(0, 'none', 0, false);
    const quiet = pose(root);
    meridian.sample(500, 'none', 7, false);
    expect(pose(root)).toEqual(quiet);
    expect(drawn(root).some((mesh) => /status|planets/.test(mesh.name))).toBe(false);

    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      geometries.add(object.geometry);
      for (const material of materialsOf(object)) materials.add(material);
    });
    let released = 0;
    for (const geometry of geometries) geometry.addEventListener('dispose', () => (released += 1));
    for (const material of materials) material.addEventListener('dispose', () => (released += 1));
    meridian.dispose();
    meridian.dispose();
    expect(released).toBe(geometries.size + materials.size);
  });
});
