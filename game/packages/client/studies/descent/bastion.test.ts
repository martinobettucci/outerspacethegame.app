/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bastion, type Bastion } from './bastion';

const SEED = 4207;
const EPSILON = 1e-5;

const live: Bastion[] = [];

function create(seed = SEED): Bastion {
  const rig = bastion(seed);
  live.push(rig);
  return rig;
}

function deployed(progress: number, seconds = 0, reduced = false): Bastion {
  const rig = create();
  rig.tick(seconds, progress, reduced);
  return rig;
}

afterEach(() => {
  for (const rig of live.splice(0)) rig.dispose();
  vi.restoreAllMocks();
});

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function part(rig: Bastion, name: string): THREE.Object3D {
  const found = rig.group.getObjectByName(name);
  if (found === undefined) throw new Error(`Missing part: ${name}`);
  return found;
}

function instances(rig: Bastion, name: string): THREE.InstancedMesh {
  const found = part(rig, name);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return found;
}

function materialOf(mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const material = mesh.material;
  if (!(material instanceof THREE.MeshStandardMaterial)) {
    throw new Error(`Expected one PBR material on ${mesh.name}`);
  }
  return material;
}

function glow(rig: Bastion, name: string): number {
  const found = part(rig, name);
  if (!(found instanceof THREE.Mesh)) throw new Error(`Not a mesh: ${name}`);
  return materialOf(found).emissiveIntensity;
}

function expandByVertices(box: THREE.Box3, geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): void {
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
    box.expandByPoint(point);
  }
}

function instanceMatrix(mesh: THREE.InstancedMesh, index: number): THREE.Matrix4 {
  mesh.updateWorldMatrix(true, false);
  const local = new THREE.Matrix4();
  mesh.getMatrixAt(index, local);
  return local.premultiply(mesh.matrixWorld);
}

function instanceBounds(mesh: THREE.InstancedMesh, index: number): THREE.Box3 {
  const box = new THREE.Box3();
  expandByVertices(box, mesh.geometry, instanceMatrix(mesh, index));
  return box;
}

/** Exact bounds from the real vertices, not from the conservative culling volumes. */
function boundsOf(root: THREE.Object3D): THREE.Box3 {
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  for (const mesh of meshesOf(root)) {
    if (mesh instanceof THREE.InstancedMesh) {
      for (let i = 0; i < mesh.count; i += 1) box.union(instanceBounds(mesh, i));
    } else {
      expandByVertices(box, mesh.geometry, mesh.matrixWorld);
    }
  }
  return box;
}

/** Everything that can differ on screen. Adding zero folds -0 into 0. */
function snapshot(rig: Bastion): number[] {
  rig.group.updateMatrixWorld(true);
  const values: number[] = [];
  for (const mesh of meshesOf(rig.group)) {
    for (const value of mesh.matrixWorld.elements) values.push(value + 0);
    if (mesh instanceof THREE.InstancedMesh) {
      for (const value of Array.from(mesh.instanceMatrix.array)) values.push(value + 0);
    }
    values.push(materialOf(mesh).emissiveIntensity + 0);
  }
  return values;
}

function paintOf(rig: Bastion): number[] {
  const values: number[] = [];
  for (const mesh of meshesOf(rig.group)) {
    values.push(...Array.from(mesh.geometry.getAttribute('color').array));
    if (mesh instanceof THREE.InstancedMesh && mesh.instanceColor !== null) {
      values.push(...Array.from(mesh.instanceColor.array));
    }
  }
  return values;
}

function steps(count: number): number[] {
  return Array.from({ length: count + 1 }, (_, i) => i / count);
}

describe('dimensions', () => {
  it('starts stowed as a 0.08 high line on the ground, before any tick', () => {
    const box = boundsOf(create().group);
    expect(box.max.y).toBeCloseTo(0.08, 4);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.z - box.min.z).toBeGreaterThan(2.09);
  });

  it('reaches the cover line, mast height and full stance when deployed', () => {
    const rig = deployed(1);
    const plates = instances(rig, 'armour-plates');
    for (let i = 0; i < plates.count; i += 1) {
      expect(instanceBounds(plates, i).max.y).toBeCloseTo(0.14, 4);
    }
    const box = boundsOf(rig.group);
    expect(box.max.y).toBeCloseTo(0.72, 4);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.x).toBeCloseTo(0.32, 4);
    expect(box.min.x).toBeCloseTo(-0.32, 4);
  });

  it('never leaves its footprint or sinks into the ground while moving', () => {
    const rig = create();
    for (const progress of steps(40)) {
      rig.tick(progress * 20, progress, false);
      const box = boundsOf(rig.group);
      expect(box.min.y).toBeGreaterThanOrEqual(-EPSILON);
      expect(box.max.y).toBeLessThanOrEqual(0.72 + EPSILON);
      expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(0.32 + EPSILON);
      expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(1.05 + EPSILON);
    }
  });

  it('works in the frame given by the caller without altering it', () => {
    const rig = create();
    rig.group.position.set(5, 2, -3);
    rig.group.rotation.y = 0.7;
    rig.group.scale.setScalar(2);
    rig.tick(3, 1, false);
    expect(rig.group.position.toArray()).toEqual([5, 2, -3]);
    expect(rig.group.rotation.y).toBeCloseTo(0.7, 10);
    expect(rig.group.scale.toArray()).toEqual([2, 2, 2]);
    expect(boundsOf(rig.group).max.y).toBeCloseTo(2 + 0.72 * 2, 4);
  });
});

describe('deployment sequence', () => {
  it('plants the feet before any armour moves', () => {
    const stowed = boundsOf(part(create(), 'armour-plates'));
    const midway = deployed(0.1);
    expect(boundsOf(part(midway, 'outrigger-feet')).min.y).toBeGreaterThan(0.007);

    const planted = deployed(0.2);
    const feet = boundsOf(part(planted, 'outrigger-feet'));
    expect(feet.min.y).toBeCloseTo(0, 5);
    expect(feet.max.x).toBeCloseTo(0.32, 4);
    expect(boundsOf(part(planted, 'armour-plates')).max.y).toBeCloseTo(stowed.max.y, 6);
  });

  it('lowers the toe clear of the hinge before the plates rise', () => {
    const rig = deployed(0.34);
    const toe = boundsOf(part(rig, 'toe-plates'));
    expect(toe.max.y).toBeLessThan(0.063);
    expect(toe.max.x).toBeGreaterThan(0.18);
    expect(boundsOf(part(rig, 'armour-plates')).max.y).toBeCloseTo(0.08, 4);
  });

  it('raises the plates steadily, from the middle outwards', () => {
    const rig = create();
    const plates = instances(rig, 'armour-plates');
    let previous = instanceBounds(plates, 3).max.y;
    for (const progress of steps(100)) {
      rig.tick(0, progress, false);
      const height = instanceBounds(plates, 3).max.y;
      expect(height).toBeGreaterThanOrEqual(previous - EPSILON);
      expect(height - previous).toBeLessThan(0.02);
      previous = height;
    }
    rig.tick(0, 0.42, false);
    expect(instanceBounds(plates, 3).max.y).toBeGreaterThan(instanceBounds(plates, 0).max.y);
    expect(instanceBounds(plates, 3).max.y).toBeGreaterThan(instanceBounds(plates, 6).max.y);
  });

  it('closes every seam only once the plates are up', () => {
    const raised = deployed(0.58);
    const raisedPlates = instances(raised, 'armour-plates');
    const openShutters = instances(raised, 'seam-shutters');
    expect(instanceBounds(raisedPlates, 0).max.y).toBeCloseTo(0.14, 4);
    expect(instanceBounds(openShutters, 0).max.z).toBeLessThan(instanceBounds(raisedPlates, 1).min.z);

    const locked = deployed(0.66);
    const spans = ['armour-plates', 'seam-shutters'].flatMap((name) => {
      const mesh = instances(locked, name);
      return Array.from({ length: mesh.count }, (_, i) => instanceBounds(mesh, i));
    });
    spans.sort((a, b) => a.min.z - b.min.z);
    let covered = -1.048;
    for (const span of spans) {
      expect(span.min.z).toBeLessThanOrEqual(covered + EPSILON);
      expect(span.max.y).toBeGreaterThan(0.125);
      covered = Math.max(covered, span.max.z);
    }
    expect(covered).toBeGreaterThan(1.048);
  });

  it('keeps every strut pinned at both ends and engaged throughout', () => {
    const rig = create();
    const barrels = instances(rig, 'strut-barrels');
    const rods = instances(rig, 'strut-rods');
    const lengthOf = (mesh: THREE.InstancedMesh): number => {
      const box = new THREE.Box3();
      expandByVertices(box, mesh.geometry, new THREE.Matrix4());
      return box.max.y;
    };
    const barrelLength = lengthOf(barrels);
    const rodLength = lengthOf(rods);
    const lug = new THREE.Vector3();

    for (const progress of steps(50)) {
      rig.tick(0, progress, false);
      for (let i = 0; i < barrels.count; i += 1) {
        const barrel = instanceMatrix(barrels, i);
        const rod = instanceMatrix(rods, i);
        const anchor = new THREE.Vector3().setFromMatrixPosition(barrel);
        const eye = new THREE.Vector3().setFromMatrixPosition(rod);
        const span = anchor.distanceTo(eye);
        expect(span).toBeGreaterThan(Math.max(barrelLength, rodLength));
        expect(span).toBeLessThan(barrelLength + rodLength);

        const axis = new THREE.Vector3().setFromMatrixColumn(barrel, 1);
        expect(axis.dot(eye.clone().sub(anchor).divideScalar(span))).toBeCloseTo(1, 5);
        expect(new THREE.Vector3().setFromMatrixColumn(rod, 1).dot(axis)).toBeCloseTo(-1, 5);

        // The eye must stay on the same spot of the plate that carries it.
        const plate = instanceMatrix(instances(rig, 'armour-plates'), Math.floor(i / 2));
        lug.copy(eye).applyMatrix4(plate.invert());
        expect(lug.x).toBeCloseTo(-0.007, 5);
        expect(lug.y).toBeCloseTo(0.055, 5);
      }
    }
  });

  it('erects the mast, then extends it, then opens the beacon', () => {
    const lying = boundsOf(part(deployed(0.66), 'mast'));
    expect(lying.max.y).toBeLessThan(0.08);
    expect(lying.max.z).toBeCloseTo(0.304, 4);

    const upright = boundsOf(part(deployed(0.78), 'mast'));
    expect(upright.max.y).toBeCloseTo(0.366, 4);
    expect(upright.max.z).toBeLessThan(0.02);

    const extended = deployed(0.92);
    expect(boundsOf(part(extended, 'mast')).max.y).toBeCloseTo(0.72, 4);
    const folded = boundsOf(part(extended, 'beacon-petals'));
    const open = boundsOf(part(deployed(0.98), 'beacon-petals'));
    expect(folded.max.x - folded.min.x).toBeLessThan(0.033);
    expect(open.max.x - open.min.x).toBeGreaterThan(0.07);
  });

  it('keeps consecutive mast stages overlapped when extended', () => {
    const rig = deployed(1);
    const ownBounds = (name: string): THREE.Box3 => {
      const mesh = part(rig, name);
      if (!(mesh instanceof THREE.Mesh)) throw new Error(`Not a mesh: ${name}`);
      mesh.updateWorldMatrix(true, false);
      const box = new THREE.Box3();
      expandByVertices(box, mesh.geometry, mesh.matrixWorld);
      return box;
    };
    expect(ownBounds('mast-middle').min.y).toBeLessThan(ownBounds('mast-base').max.y - 0.03);
    expect(ownBounds('mast-top').min.y).toBeLessThan(ownBounds('mast-middle').max.y - 0.03);
  });

  it('lights the confirmation last', () => {
    for (const progress of [0, 0.5, 0.66, 0.92, 0.98]) {
      const rig = deployed(progress, 1.2);
      expect(glow(rig, 'lock-lamps')).toBe(0);
      expect(glow(rig, 'beacon-core')).toBe(0);
    }
    const ready = deployed(1, 1.2);
    expect(glow(ready, 'lock-lamps')).toBeGreaterThan(0);
    expect(glow(ready, 'beacon-core')).toBeGreaterThan(0);
  });

  it('folds back to exactly the stowed pose', () => {
    const rig = create();
    const before = snapshot(rig);
    rig.tick(0, 1, false);
    expect(snapshot(rig)).not.toEqual(before);
    rig.tick(0, 0, false);
    expect(snapshot(rig)).toEqual(before);
  });
});

describe('rangefinder', () => {
  it('stays level at every height and heading', () => {
    const rig = create();
    const head = part(rig, 'rangefinder');
    for (const progress of [0, 0.68, 0.71, 0.74, 0.78, 0.9, 1]) {
      for (const seconds of [0, 2.5, 6, 11]) {
        rig.tick(seconds, progress, false);
        head.updateWorldMatrix(true, false);
        const up = new THREE.Vector3().setFromMatrixColumn(head.matrixWorld, 1);
        expect(up.x).toBeCloseTo(0, 6);
        expect(up.y).toBeCloseTo(1, 6);
        expect(up.z).toBeCloseTo(0, 6);
      }
    }
  });

  it('looks over the cover and scans only once raised', () => {
    const rig = create();
    const head = part(rig, 'rangefinder');
    const headings = (progress: number): number[] =>
      Array.from({ length: 29 }, (_, i) => {
        rig.tick(i / 2, progress, false);
        return head.rotation.y;
      });
    expect(headings(0.7).every((heading) => Math.abs(heading) < 1e-9)).toBe(true);

    const scan = headings(1);
    expect(Math.max(...scan) - Math.min(...scan)).toBeGreaterThan(1.5);
    expect(Math.max(...scan.map(Math.abs))).toBeLessThanOrEqual(0.9 + EPSILON);
    expect(boundsOf(head).min.y).toBeGreaterThan(0.14);
  });
});

describe('confirmation pulse', () => {
  it('is slow, smooth and never goes dark', () => {
    const rig = create();
    const levels = Array.from({ length: 601 }, (_, i) => {
      rig.tick(i / 60, 1, false);
      return glow(rig, 'beacon-core');
    });
    expect(Math.min(...levels)).toBeGreaterThan(0.5);
    expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(1);

    let peaks = 0;
    for (let i = 1; i < levels.length - 1; i += 1) {
      const before = levels[i - 1] ?? 0;
      const here = levels[i] ?? 0;
      const after = levels[i + 1] ?? 0;
      expect(Math.abs(here - before)).toBeLessThan(0.1);
      if (here > before && here >= after) peaks += 1;
    }
    expect(peaks).toBeGreaterThanOrEqual(3);
    expect(peaks).toBeLessThanOrEqual(10);
  });
});

describe('reduced motion', () => {
  it('is identical at any time', () => {
    const rig = create();
    for (const progress of [0, 0.45, 0.8, 1]) {
      rig.tick(0, progress, true);
      const reference = snapshot(rig);
      for (const seconds of [0.4, 3.1, 97, 5000]) {
        rig.tick(seconds, progress, true);
        expect(snapshot(rig)).toEqual(reference);
      }
    }
  });

  it('holds the last completed stage instead of travelling', () => {
    const rig = create();
    rig.tick(0, 0.34, false);
    const toeDown = snapshot(rig);
    for (const progress of [0.34, 0.45, 0.579]) {
      rig.tick(8, progress, true);
      expect(snapshot(rig)).toEqual(toeDown);
    }
    rig.tick(8, 0.58, true);
    expect(boundsOf(part(rig, 'armour-plates')).max.y).toBeCloseTo(0.14, 4);
  });

  it('still conveys full deployment with a steady light, and can be toggled', () => {
    const rig = deployed(1, 5, true);
    expect(boundsOf(rig.group).max.y).toBeCloseTo(0.72, 4);
    expect(part(rig, 'rangefinder').rotation.y).toBeCloseTo(0, 10);
    expect(glow(rig, 'beacon-core')).toBeGreaterThan(1);

    const still = snapshot(rig);
    rig.tick(6, 1, false);
    expect(snapshot(rig)).not.toEqual(still);
    rig.tick(7, 1, true);
    expect(snapshot(rig)).toEqual(still);
  });
});

describe('resources', () => {
  it('fits the draw and triangle budgets with opaque, untextured PBR', () => {
    const meshes = meshesOf(create().group);
    expect(meshes.length).toBeLessThanOrEqual(19);
    let triangles = 0;
    for (const mesh of meshes) {
      const material = materialOf(mesh);
      expect(material.transparent).toBe(false);
      expect(material.map).toBeNull();
      expect(material.emissiveMap).toBeNull();
      expect(mesh.castShadow).toBe(false);
      const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
      triangles += (mesh.geometry.getAttribute('position').count / 3) * copies;
    }
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(30_000);
  });

  it('adds only meshes and groups: no light, sprite, line or points', () => {
    create().group.traverse((object) => {
      expect(object instanceof THREE.Mesh || object instanceof THREE.Group).toBe(true);
    });
  });

  it('has finite vertices, unit normals and outward winding', () => {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const normal = new THREE.Vector3();
    for (const mesh of meshesOf(create().group)) {
      const position = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      expect(normals.count).toBe(position.count);
      let faults = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.set(position.getX(i), position.getY(i), position.getZ(i));
        b.set(position.getX(i + 1), position.getY(i + 1), position.getZ(i + 1));
        c.set(position.getX(i + 2), position.getY(i + 2), position.getZ(i + 2));
        const face = b.sub(a).cross(c.sub(a));
        if (!Number.isFinite(face.lengthSq())) faults += 1;
        for (let corner = i; corner < i + 3; corner += 1) {
          normal.set(normals.getX(corner), normals.getY(corner), normals.getZ(corner));
          if (Math.abs(normal.length() - 1) > 1e-3 || face.dot(normal) < 0) faults += 1;
        }
      }
      expect(faults, mesh.name).toBe(0);
    }
  });

  it('keeps the same objects and buffers over a long run', () => {
    const rig = create();
    const inventory = (): unknown[] =>
      meshesOf(rig.group).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.getAttribute('position').array,
        ...(mesh instanceof THREE.InstancedMesh ? [mesh.instanceMatrix, mesh.instanceMatrix.array] : []),
      ]);
    const before = inventory();
    for (let i = 0; i < 400; i += 1) rig.tick(i / 30, (i % 100) / 99, i % 7 === 0);
    const after = inventory();
    expect(after.length).toBe(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
  });

  it('uploads instance data only when the deployment changes', () => {
    const rig = deployed(1);
    const versions = (): number[] =>
      meshesOf(rig.group).flatMap((mesh) =>
        mesh instanceof THREE.InstancedMesh ? [mesh.instanceMatrix.version] : [],
      );
    const settled = versions();
    for (let i = 0; i < 60; i += 1) rig.tick(i / 60, 1, false);
    expect(versions()).toEqual(settled);
    rig.tick(1, 0.5, false);
    expect(versions().every((version, i) => version > (settled[i] ?? Infinity))).toBe(true);
  });

  it('keeps moving instances inside their fixed culling volumes', () => {
    const rig = create();
    for (const progress of steps(20)) {
      rig.tick(0, progress, false);
      rig.group.updateMatrixWorld(true);
      for (const mesh of meshesOf(rig.group)) {
        if (!(mesh instanceof THREE.InstancedMesh)) continue;
        const sphere = mesh.boundingSphere;
        if (sphere === null) throw new Error(`No culling volume on ${mesh.name}`);
        const reach = sphere.clone().applyMatrix4(mesh.matrixWorld);
        const box = boundsOf(mesh);
        expect(reach.distanceToPoint(box.min), mesh.name).toBeLessThanOrEqual(EPSILON);
        expect(reach.distanceToPoint(box.max), mesh.name).toBeLessThanOrEqual(EPSILON);
      }
    }
  });
});

describe('determinism and robustness', () => {
  it('repeats for a seed and varies between seeds, fractions included', () => {
    const first = create(12);
    const twin = create(12);
    first.tick(4, 0.45, false);
    twin.tick(4, 0.45, false);
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(paintOf(twin)).toEqual(paintOf(first));
    expect(paintOf(create(13))).not.toEqual(paintOf(first));
    expect(paintOf(create(0.25))).not.toEqual(paintOf(create(0.75)));
  });

  it('does not depend on frame rate or on earlier frames', () => {
    const direct = deployed(0.87, 10);
    const smooth = create();
    for (let i = 0; i <= 1440; i += 1) smooth.tick(i / 144, (i / 1440) * 0.87, false);
    const jerky = create();
    for (const seconds of [0, 7.3, 2, 40]) jerky.tick(seconds, 1 - seconds / 40, seconds > 5);
    smooth.tick(10, 0.87, false);
    jerky.tick(10, 0.87, false);
    expect(snapshot(smooth)).toEqual(snapshot(direct));
    expect(snapshot(jerky)).toEqual(snapshot(direct));
  });

  it('clamps progress and ignores non-finite inputs', () => {
    const rig = deployed(1, 2);
    const full = snapshot(rig);
    rig.tick(2, 9, false);
    expect(snapshot(rig)).toEqual(full);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      rig.tick(bad, bad, false);
      expect(snapshot(rig)).toEqual(full);
    }
    rig.tick(2, -4, false);
    expect(boundsOf(rig.group).max.y).toBeCloseTo(0.08, 4);
  });

  it.each([Number.NaN, Infinity, -Infinity, -1, 0, 1.5, 2 ** 40, Number.MAX_VALUE])(
    'accepts seed %s',
    (seed) => {
      const rig = create(seed);
      for (const seconds of [-12.5, 0, 1e9]) {
        rig.tick(seconds, 1, false);
        expect(snapshot(rig).every(Number.isFinite)).toBe(true);
      }
      expect(boundsOf(rig.group).max.y).toBeCloseTo(0.72, 4);
    },
  );
});

describe('disposal', () => {
  it('releases each owned resource once, however often it is called', () => {
    const rig = create();
    const resources = new Set<{ dispose(): void }>();
    for (const mesh of meshesOf(rig.group)) {
      resources.add(mesh.geometry);
      resources.add(materialOf(mesh));
      if (mesh instanceof THREE.InstancedMesh) resources.add(mesh);
    }
    const spies = Array.from(resources, (resource) => vi.spyOn(resource, 'dispose'));
    rig.dispose();
    rig.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('leaves the scene and the caller’s own children alone', () => {
    const scene = new THREE.Scene();
    const rig = create();
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    const marker = new THREE.Mesh(geometry, material);
    const geometryDispose = vi.spyOn(geometry, 'dispose');
    const materialDispose = vi.spyOn(material, 'dispose');
    rig.group.add(marker);
    scene.add(rig.group);

    rig.dispose();
    expect(rig.group.parent).toBe(scene);
    expect(rig.group.children).toEqual([marker]);
    expect(geometryDispose).not.toHaveBeenCalled();
    expect(materialDispose).not.toHaveBeenCalled();
  });

  it('does not affect another barricade', () => {
    const kept = create();
    const spies = meshesOf(kept.group).flatMap((mesh) => [
      vi.spyOn(mesh.geometry, 'dispose'),
      vi.spyOn(materialOf(mesh), 'dispose'),
    ]);
    create().dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    kept.tick(1, 1, false);
    expect(boundsOf(kept.group).max.y).toBeCloseTo(0.72, 4);
  });

  it('ignores ticks received afterwards', () => {
    const rig = create();
    const plates = instances(rig, 'armour-plates');
    rig.dispose();
    const version = plates.instanceMatrix.version;
    expect(() => rig.tick(1, 1, false)).not.toThrow();
    expect(plates.instanceMatrix.version).toBe(version);
    expect(rig.group.children).toHaveLength(0);
  });
});
