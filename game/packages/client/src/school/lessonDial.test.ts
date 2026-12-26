/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { lessonDial } from './lessonDial';

const CHANNELS = [0, 1, 2, 3, 4, 5, 6] as const;
const RADIUS = 0.9;
const DRAW_BUDGET = 22;

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object as THREE.Mesh);
  });
  return meshes;
}

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function instanced(root: THREE.Object3D, name: string): THREE.InstancedMesh {
  const mesh = root.getObjectByName(name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`missing instanced mesh ${name}`);
  return mesh as THREE.InstancedMesh;
}

/** Main-pass draw calls, following how WebGLRenderer splits a mesh. */
function drawCalls(root: THREE.Object3D): number {
  let calls = 0;
  for (const mesh of meshesOf(root)) {
    const groups = Array.isArray(mesh.material) ? mesh.geometry.groups.length : 1;
    const twice = materialsOf(mesh).some(
      (material) =>
        material.transparent && material.side === THREE.DoubleSide && !material.forceSinglePass,
    );
    calls += groups * (twice ? 2 : 1);
  }
  return calls;
}

/** Furthest vertex from the origin and from the Z axis, instances included. */
function extent(root: THREE.Object3D): { spherical: number; radial: number; finite: boolean } {
  root.updateMatrixWorld(true);
  const vertex = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  let spherical = 0;
  let radial = 0;
  let finite = true;
  for (const mesh of meshesOf(root)) {
    const position = mesh.geometry.getAttribute('position');
    const instances = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < instances; instance += 1) {
      matrix.identity();
      if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(instance, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1) {
        vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
        const length = vertex.length();
        if (!Number.isFinite(length)) finite = false;
        spherical = Math.max(spherical, length);
        radial = Math.max(radial, Math.hypot(vertex.x, vertex.y));
      }
    }
  }
  return { spherical, radial, finite };
}

/** Every value a frame can change, in a comparable form. */
function snapshot(root: THREE.Object3D): unknown[] {
  root.updateMatrixWorld(true);
  return meshesOf(root).map((mesh) => ({
    name: mesh.name,
    world: mesh.matrixWorld.toArray(),
    matrices: mesh instanceof THREE.InstancedMesh ? Array.from(mesh.instanceMatrix.array) : [],
    colors:
      mesh instanceof THREE.InstancedMesh && mesh.instanceColor !== null
        ? Array.from(mesh.instanceColor.array)
        : [],
  }));
}

function brightness(mesh: THREE.InstancedMesh, instance: number): number {
  const color = new THREE.Color();
  mesh.getColorAt(instance, color);
  return color.r + color.g + color.b;
}

function instanceScale(mesh: THREE.InstancedMesh, instance: number): number {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(instance, matrix);
  return new THREE.Vector3().setFromMatrixScale(matrix).x;
}

/** Unit direction of the blade in the face plane. */
function bladeDirection(root: THREE.Object3D): THREE.Vector2 {
  const knob = root.getObjectByName('knob');
  if (knob === undefined) throw new Error('missing knob');
  const direction = new THREE.Vector3(0, 1, 0).applyEuler(knob.rotation);
  return new THREE.Vector2(direction.x, direction.y);
}

function lampDirection(root: THREE.Object3D, channel: number): THREE.Vector2 {
  const matrix = new THREE.Matrix4();
  instanced(root, 'lamp-cores').getMatrixAt(channel, matrix);
  const position = new THREE.Vector3().setFromMatrixPosition(matrix);
  return new THREE.Vector2(position.x, position.y).normalize();
}

describe('lessonDial construction', () => {
  it('stays centred within its radius at every channel', () => {
    const { root, tick } = lessonDial(7);
    for (const channel of [0, 3, 6]) {
      tick(0, channel, 0x7f, false);
      const { spherical, radial, finite } = extent(root);
      expect(finite).toBe(true);
      expect(spherical).toBeLessThanOrEqual(RADIUS);
      expect(radial).toBeGreaterThan(0.88);
    }
    expect(root.position.length()).toBe(0);
  });

  it('has finite, well-formed geometry', () => {
    for (const mesh of meshesOf(lessonDial(7).root)) {
      const { geometry } = mesh;
      const vertices = geometry.getAttribute('position').count;
      expect(vertices, mesh.name).toBeGreaterThan(0);
      for (const [name, attribute] of Object.entries(geometry.attributes)) {
        expect(attribute.count, `${mesh.name}.${name}`).toBe(vertices);
        expect(
          Array.from(attribute.array).every((value) => Number.isFinite(value)),
          `${mesh.name}.${name}`,
        ).toBe(true);
      }
      if (geometry.index !== null) {
        expect(
          Array.from(geometry.index.array).every((value) => value < vertices),
          `${mesh.name}.index`,
        ).toBe(true);
      }
    }
  });

  it('uses finite, physically plausible materials without textures', () => {
    for (const mesh of meshesOf(lessonDial(7).root)) {
      for (const material of materialsOf(mesh)) {
        for (const [key, value] of Object.entries(material) as [string, unknown][]) {
          const label = `${mesh.name}.${key}`;
          expect(value instanceof THREE.Texture, label).toBe(false);
          if (value instanceof THREE.Color) {
            for (const channel of value.toArray()) {
              expect(channel, label).toBeGreaterThanOrEqual(0);
              expect(channel, label).toBeLessThanOrEqual(1);
            }
          }
        }
        expect(material.opacity).toBeGreaterThan(0);
        expect(material.opacity).toBeLessThanOrEqual(1);
        if (material instanceof THREE.MeshStandardMaterial) {
          expect(material.roughness).toBeGreaterThan(0);
          expect(material.roughness).toBeLessThanOrEqual(1);
          expect(material.metalness).toBeGreaterThanOrEqual(0);
          expect(material.metalness).toBeLessThanOrEqual(1);
        }
        if (material instanceof THREE.MeshPhysicalMaterial) {
          // Transmission would add a full extra scene pass.
          expect(material.transmission).toBe(0);
        }
      }
    }
  });

  it('respects the draw budget', () => {
    const { root } = lessonDial(7);
    expect(drawCalls(root)).toBeGreaterThan(0);
    expect(drawCalls(root)).toBeLessThanOrEqual(DRAW_BUDGET);
  });

  it('is reproducible from its seed and never calls Math.random', () => {
    const random = vi.spyOn(Math, 'random');
    try {
      const first = snapshot(lessonDial(42).root);
      // Three.js draws on Math.random for object UUIDs, which are not visual.
      random.mockReturnValue(0.123);
      const second = snapshot(lessonDial(42).root);
      expect(second).toEqual(first);
    } finally {
      random.mockRestore();
    }
    expect(snapshot(lessonDial(43).root)).not.toEqual(snapshot(lessonDial(42).root));
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -5, 0.5, 2 ** 40])('accepts seed %s', (seed) => {
    expect(extent(lessonDial(seed).root).finite).toBe(true);
  });
});

describe('lessonDial tick', () => {
  it('depends only on its arguments, not on earlier frames', () => {
    const travelled = lessonDial(5);
    for (let frame = 0; frame < 50; frame += 1) {
      travelled.tick(frame * 0.37, frame % 7, frame * 3, frame % 2 === 0);
    }
    travelled.tick(12.34, 4, 0b0010110, false);

    const fresh = lessonDial(5);
    fresh.tick(12.34, 4, 0b0010110, false);
    expect(snapshot(travelled.root)).toEqual(snapshot(fresh.root));
  });

  it('points the blade at the lamp of each channel, clockwise', () => {
    const { root, tick } = lessonDial(5);
    for (const channel of CHANNELS) {
      tick(0, channel, 0, false);
      const blade = bladeDirection(root);
      const lamp = lampDirection(root, channel);
      expect(blade.x).toBeCloseTo(lamp.x, 5);
      expect(blade.y).toBeCloseTo(lamp.y, 5);
    }
    expect(lampDirection(root, 0).x).toBeLessThan(0);
    expect(lampDirection(root, 3).y).toBeCloseTo(1, 5);
    expect(lampDirection(root, 6).x).toBeGreaterThan(0);
  });

  it.each([
    [-4, 0],
    [Number.NEGATIVE_INFINITY, 0],
    [Number.NaN, 0],
    [6.4, 6],
    [99, 6],
    [Number.POSITIVE_INFINITY, 6],
  ])('clamps index %s to channel %s', (index, channel) => {
    const { root, tick } = lessonDial(5);
    tick(1, index, 0, false);
    const actual = snapshot(root);
    tick(1, channel, 0, false);
    expect(actual).toEqual(snapshot(root));
  });

  it('eases between detents, but snaps to the nearest one when still', () => {
    const { root, tick } = lessonDial(5);
    const angleTo = (channel: number): number =>
      Math.acos(Math.min(1, bladeDirection(root).dot(lampDirection(root, channel))));
    tick(0, 2.5, 0, false);
    expect(angleTo(2)).toBeCloseTo(angleTo(3), 5);
    expect(angleTo(2)).toBeGreaterThan(0.1);
    tick(0, 2.4, 0, true);
    expect(bladeDirection(root).distanceTo(lampDirection(root, 2))).toBeLessThan(1e-5);
  });

  it('lights exactly the lamps of the progress mask, by brightness and size', () => {
    const { root, tick } = lessonDial(5);
    const cores = instanced(root, 'lamp-cores');
    for (let mask = 0; mask < 128; mask += 1) {
      tick(0.6, mask % 7, mask, false);
      const byBrightness = CHANNELS.filter((channel) => brightness(cores, channel) > 1);
      const bySize = CHANNELS.filter((channel) => instanceScale(cores, channel) > 0.99);
      const expected = CHANNELS.filter((channel) => (mask & (1 << channel)) !== 0);
      expect(byBrightness).toEqual(expected);
      expect(bySize).toEqual(expected);
    }
  });

  it('ignores progress bits beyond the seven channels', () => {
    const { root, tick } = lessonDial(5);
    tick(0, 1, 0b0000101, false);
    const expected = snapshot(root);
    tick(0, 1, 0b0000101 | (1 << 7) | (1 << 20), false);
    expect(snapshot(root)).toEqual(expected);
  });

  it('pulses quietly and only on the selected channel', () => {
    const { root, tick } = lessonDial(5);
    const halos = instanced(root, 'lamp-halos');
    const cores = instanced(root, 'lamp-cores');
    for (const active of CHANNELS) {
      const seen = CHANNELS.map((): number[] => []);
      const seenCores = CHANNELS.map((): number[] => []);
      for (let step = 0; step < 48; step += 1) {
        tick(step * 0.1, active, 0b0101010, false);
        for (const channel of CHANNELS) {
          seen[channel]?.push(brightness(halos, channel));
          seenCores[channel]?.push(brightness(cores, channel));
        }
      }
      const swing = (values: readonly number[] = []): number => Math.max(...values) - Math.min(...values);
      for (const channel of CHANNELS) {
        expect(swing(seenCores[channel])).toBe(0);
        if (channel !== active) expect(swing(seen[channel])).toBe(0);
      }
      expect(swing(seen[active])).toBeGreaterThan(0.1);
      // Never fades out, so the selection stays readable at every instant.
      expect(Math.min(...(seen[active] ?? [0]))).toBeGreaterThan(0.3);
    }
  });

  it('holds a steady, visible selection when still', () => {
    const { root, tick } = lessonDial(5);
    tick(0, 4, 0b0000011, true);
    const reference = snapshot(root);
    for (const t of [0.3, 0.6, 1.7, 100.25]) {
      tick(t, 4, 0b0000011, true);
      expect(snapshot(root)).toEqual(reference);
    }
    const halos = instanced(root, 'lamp-halos');
    expect(brightness(halos, 4)).toBeGreaterThan(0.5);
    expect(brightness(halos, 5)).toBe(0);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -3.7, 1e12])('stays finite at time %s', (t) => {
    const { root, tick } = lessonDial(5);
    tick(t, 3, Number.NaN, false);
    expect(extent(root).finite).toBe(true);
    const level = brightness(instanced(root, 'lamp-halos'), 3);
    expect(Number.isFinite(level)).toBe(true);
    expect(level).toBeGreaterThan(0);
  });

  it('reuses every object, geometry, material and buffer across frames', () => {
    const { root, tick } = lessonDial(5);
    const resources = (): unknown[] =>
      meshesOf(root).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...(mesh instanceof THREE.InstancedMesh
          ? [mesh.instanceMatrix, mesh.instanceMatrix.array, mesh.instanceColor]
          : []),
      ]);
    const before = resources();
    for (let frame = 0; frame < 300; frame += 1) {
      tick(frame / 60, frame % 7, frame % 128, false);
    }
    const after = resources();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, i) => resource === before[i])).toBe(true);
  });
});
