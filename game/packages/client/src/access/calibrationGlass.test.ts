/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { Box3, BufferAttribute, DoubleSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { Material, Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calibrationGlass } from './calibrationGlass';
import type { CalibrationGlass } from './calibrationGlass';

const LIMIT = new Box3(new Vector3(-1.65, -1.08, -0.28), new Vector3(1.65, 1.08, 0.28));

const live: CalibrationGlass[] = [];

function create(seed = 7): CalibrationGlass {
  const glass = calibrationGlass(seed);
  live.push(glass);
  return glass;
}

afterEach(() => {
  for (const glass of live.splice(0)) glass.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function meshNamed(root: Object3D, name: string): Mesh {
  const mesh = meshesOf(root).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`Missing mesh: ${name}`);
  return mesh;
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function attributeOf(mesh: Mesh, name: string): BufferAttribute {
  const attribute = mesh.geometry.getAttribute(name);
  if (!(attribute instanceof BufferAttribute)) throw new Error(`Unexpected attribute: ${name}`);
  return attribute;
}

/** Everything that can change the picture, copied. */
function picture(root: Object3D): number[][] {
  root.updateMatrixWorld(true);
  return meshesOf(root).map((mesh) => [
    ...mesh.matrixWorld.elements,
    ...Array.from(attributeOf(mesh, 'position').array),
    ...Array.from(attributeOf(mesh, 'color').array),
  ]);
}

function uploads(root: Object3D): number[] {
  return meshesOf(root).flatMap((mesh) => [
    attributeOf(mesh, 'position').version,
    attributeOf(mesh, 'color').version,
  ]);
}

function spotOf(root: Object3D): Vector3 {
  const spot = root.getObjectByName('spot');
  if (!spot) throw new Error('Missing spot');
  return spot.position.clone();
}

describe('calibrationGlass bounds', () => {
  it.each([0, 1, 42, 0xffffffff])('stays inside its envelope with seed %i', (seed) => {
    const { root, step } = create(seed);
    const check = () => {
      const bounds = new Box3().setFromObject(root, true);
      expect(bounds.isEmpty()).toBe(false);
      expect(LIMIT.containsBox(bounds)).toBe(true);
    };
    check();
    for (const seconds of [0, 1.7, 13.37, 47.9, 95.99, 1e6]) {
      step(seconds, false);
      check();
    }
  });

  it('fills most of the front face and follows its parent', () => {
    const { root } = create();
    const size = new Box3().setFromObject(root, true).getSize(new Vector3());
    expect(size.x).toBeGreaterThan(3);
    expect(size.y).toBeGreaterThan(1.9);

    const parent = new Group();
    parent.position.set(10, -4, 2);
    parent.add(root);
    parent.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(root, true);
    expect(LIMIT.clone().translate(parent.position).containsBox(bounds)).toBe(true);
  });

  it('keeps the trail inside the fixed box used for culling', () => {
    const { root, step } = create();
    const trail = meshNamed(root, 'trail');
    const envelope = trail.geometry.boundingBox;
    if (!envelope) throw new Error('Missing trail envelope');
    for (let seconds = 0; seconds < 96; seconds += 3.1) {
      step(seconds, false);
      const actual = new Box3().setFromBufferAttribute(attributeOf(trail, 'position'));
      expect(envelope.containsBox(actual)).toBe(true);
    }
  });

  it('contains only finite vertices, valid colours and valid indices', () => {
    const { root, step } = create();
    step(12.5, false);
    for (const mesh of meshesOf(root)) {
      const position = attributeOf(mesh, 'position');
      const color = attributeOf(mesh, 'color');
      const index = mesh.geometry.getIndex();
      expect(position.count).toBeGreaterThan(0);
      expect(color.count).toBe(position.count);
      expect(Array.from(position.array).every((value) => Number.isFinite(value))).toBe(true);
      expect(Array.from(color.array).every((value) => value >= 0 && value <= 1)).toBe(true);
      if (!index) throw new Error(`Mesh without index: ${mesh.name}`);
      expect(Array.from(index.array).every((value) => value < position.count)).toBe(true);
    }
  });
});

describe('calibrationGlass cost', () => {
  it('uses eight draw calls, far below the limit of 35', () => {
    const { root } = create();
    let calls = 0;
    for (const mesh of meshesOf(root)) {
      for (const material of materialsOf(mesh)) {
        // three.js draws transparent double-sided meshes twice by default.
        const twice = material.transparent && material.side === DoubleSide && !material.forceSinglePass;
        calls += twice ? 2 : 1;
      }
    }
    expect(calls).toBe(8);
    expect(calls).toBeLessThanOrEqual(35);
  });

  it('needs no light and no texture', () => {
    const { root } = create();
    for (const mesh of meshesOf(root)) {
      for (const material of materialsOf(mesh)) {
        if (!(material instanceof MeshBasicMaterial)) throw new Error('Expected an unlit material');
        expect(material.vertexColors).toBe(true);
        expect(material.map).toBeNull();
      }
    }
  });

  it('runs without network, DOM, animation frames or Math.random', () => {
    const forbidden = (name: string) => () => {
      throw new Error(`${name} must not be used`);
    };
    // three.js itself draws random UUIDs, so record values instead of throwing.
    const first = create(11);
    vi.spyOn(Math, 'random').mockReturnValue(0.123);
    vi.stubGlobal('fetch', forbidden('fetch'));
    vi.stubGlobal('document', new Proxy({}, { get: forbidden('document') }));
    vi.stubGlobal('requestAnimationFrame', forbidden('requestAnimationFrame'));

    const second = create(11);
    first.step(3, false);
    second.step(3, false);
    expect(picture(second.root)).toEqual(picture(first.root));
    second.step(3, true);
    second.dispose();
  });

  it('reuses its buffers and materials while stepping', () => {
    const { root, step } = create();
    const identities = () =>
      meshesOf(root).flatMap((mesh) => [
        mesh.geometry,
        attributeOf(mesh, 'position').array,
        attributeOf(mesh, 'color').array,
        ...materialsOf(mesh),
      ]);
    const before = identities();
    for (let frame = 0; frame < 30; frame += 1) step(frame / 30, frame % 7 === 0);
    const after = identities();
    expect(after).toHaveLength(before.length);
    expect(after.every((object, index) => object === before[index])).toBe(true);
  });
});

describe('calibrationGlass time', () => {
  it('depends on seed and absolute time, not on earlier steps', () => {
    const direct = create(5);
    const wandering = create(5);
    direct.step(33.3, false);
    for (const seconds of [80, 2, 900.25, -14]) wandering.step(seconds, false);
    wandering.step(1, true);
    wandering.step(33.3, false);
    expect(picture(wandering.root)).toEqual(picture(direct.root));
  });

  it('gives different figures for different seeds', () => {
    expect(spotOf(create(1).root).distanceTo(spotOf(create(2).root))).toBeGreaterThan(1e-4);
  });

  it('moves smoothly, including where the clock wraps', () => {
    const { root, step } = create();
    for (const start of [0, 5.5, 95.5]) {
      step(start, false);
      let previous = spotOf(root);
      let travelled = 0;
      for (let frame = 1; frame <= 60; frame += 1) {
        step(start + frame / 60, false);
        const current = spotOf(root);
        const distance = current.distanceTo(previous);
        expect(distance).toBeLessThan(0.03);
        travelled += distance;
        previous = current;
      }
      expect(travelled).toBeGreaterThan(0.1);
    }
  });

  it('never changes source brightness while moving', () => {
    const { root, step } = create();
    step(0, false);
    const colors = () => meshesOf(root).map((mesh) => attributeOf(mesh, 'color').version);
    const before = colors();
    for (let seconds = 0.1; seconds < 20; seconds += 0.37) step(seconds, false);
    expect(colors()).toEqual(before);
    for (const mesh of meshesOf(root)) {
      expect(mesh.visible).toBe(true);
      for (const material of materialsOf(mesh)) expect(material.opacity).toBe(1);
    }
  });

  it('fades the trail steadily from the spot to nothing', () => {
    const { root, step } = create();
    step(8, false);
    const color = attributeOf(meshNamed(root, 'trail'), 'color');
    const lanes = 5;
    const middle = 2;
    let previous = Number.POSITIVE_INFINITY;
    for (let vertex = middle; vertex < color.count; vertex += lanes) {
      expect(color.getY(vertex)).toBeLessThan(previous);
      previous = color.getY(vertex);
    }
    expect(previous).toBe(0);
  });

  it('ignores a time that is not finite', () => {
    const { root, step } = create();
    step(4, false);
    const before = picture(root);
    step(Number.NaN, false);
    step(Number.POSITIVE_INFINITY, false);
    expect(picture(root)).toEqual(before);
  });
});

describe('calibrationGlass reduced motion', () => {
  it('stops exactly, whatever the time and history', () => {
    const { root, step } = create(9);
    const untouched = picture(create(9).root);
    step(123.456, false);
    step(123.456, true);
    const still = picture(root);
    const sent = uploads(root);
    expect(still).toEqual(untouched);
    for (const seconds of [123.5, 124, 0, -8, 1e9, Number.NaN]) {
      step(seconds, true);
      expect(picture(root)).toEqual(still);
    }
    // Nothing was redrawn either.
    expect(uploads(root)).toEqual(sent);
  });

  it('shows the whole figure, closed and evenly lit', () => {
    const { root, step } = create();
    step(50, true);
    const trail = meshNamed(root, 'trail');
    const position = attributeOf(trail, 'position');
    const color = attributeOf(trail, 'color');
    const first = new Vector3().fromBufferAttribute(position, 2);
    const last = new Vector3().fromBufferAttribute(position, position.count - 3);
    expect(first.distanceTo(last)).toBeLessThan(1e-5);
    expect(color.getY(2)).toBeGreaterThan(0);
    expect(color.getY(color.count - 3)).toBe(color.getY(2));
  });

  it('resumes at the requested time', () => {
    const paused = create(3);
    const reference = create(3);
    paused.step(10, false);
    paused.step(11, true);
    paused.step(20, false);
    reference.step(20, false);
    expect(picture(paused.root)).toEqual(picture(reference.root));
  });
});

describe('calibrationGlass lifetime', () => {
  it('frees each resource once, detaches, and tolerates later calls', () => {
    const { root, step, dispose } = create();
    const parent = new Group();
    parent.add(root);
    const meshes = meshesOf(root);
    const freed = new Map<object, number>();
    const track = (resource: object) => () => {
      freed.set(resource, (freed.get(resource) ?? 0) + 1);
    };
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.flatMap((mesh) => materialsOf(mesh)));
    for (const geometry of geometries) geometry.addEventListener('dispose', track(geometry));
    for (const material of materials) material.addEventListener('dispose', track(material));

    dispose();
    dispose();

    expect(freed.size).toBe(geometries.size + materials.size);
    expect([...freed.values()].every((count) => count === 1)).toBe(true);
    expect(root.parent).toBeNull();
    expect(parent.children).toHaveLength(0);
    expect(root.children).toHaveLength(0);

    const versions = meshes.map((mesh) => attributeOf(mesh, 'position').version);
    expect(() => step(5, false)).not.toThrow();
    expect(() => step(5, true)).not.toThrow();
    expect(meshes.map((mesh) => attributeOf(mesh, 'position').version)).toEqual(versions);
  });

  it('shares no resource between instances', () => {
    const first = meshesOf(create(1).root);
    const second = meshesOf(create(1).root);
    const owned = new Set<object>(first.flatMap((mesh) => [mesh.geometry, ...materialsOf(mesh)]));
    for (const mesh of second) {
      expect(owned.has(mesh.geometry)).toBe(false);
      for (const material of materialsOf(mesh)) expect(owned.has(material)).toBe(false);
    }
  });
});
