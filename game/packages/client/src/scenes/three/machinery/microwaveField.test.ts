/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMicrowaveField, type MicrowaveField } from './microwaveField';

const TAU = Math.PI * 2;
const FULL_SPEED = 0.06;
const live: MicrowaveField[] = [];
const make = (seed = 7): MicrowaveField => {
  const field = createMicrowaveField(seed);
  live.push(field);
  return field;
};
afterEach(() => live.splice(0).forEach((field) => field.dispose()));

const meshesOf = (field: MicrowaveField): Mesh[] =>
  field.group.children.filter((child): child is Mesh => child instanceof Mesh);
const poolsOf = (field: MicrowaveField): InstancedMesh[] =>
  meshesOf(field).filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh);
function named(field: MicrowaveField, name: string): Mesh {
  const mesh = meshesOf(field).find((candidate) => candidate.name === `microwave-${name}`);
  if (!mesh) throw new Error(`missing mesh ${name}`);
  return mesh;
}
function finishOf(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial))
    throw new Error(`unexpected material on ${mesh.name}`);
  return mesh.material;
}
const lampLevel = (field: MicrowaveField): number => finishOf(named(field, 'lamp')).emissiveIntensity;
const watchDispose = (item: { dispose(): unknown }) => vi.spyOn(item, 'dispose');

function placements(mesh: Mesh): Matrix4[] {
  if (!(mesh instanceof InstancedMesh)) return [new Matrix4()];
  return Array.from({ length: mesh.count }, (_, i) =>
    new Matrix4().fromArray(mesh.instanceMatrix.array, i * 16),
  );
}
/** Exact extent, vertex by vertex, including the current pose of every instance. */
function measure(field: MicrowaveField): Box3 {
  const box = new Box3(),
    p = new Vector3();
  for (const mesh of meshesOf(field)) {
    const position = mesh.geometry.getAttribute('position');
    for (const matrix of placements(mesh)) {
      for (let i = 0; i < position.count; i += 1) {
        box.expandByPoint(
          p.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix),
        );
      }
    }
  }
  return box;
}
/** Visits each triangle with its area, its agreement with the stored normal, and its first vertex. */
function eachTriangle(mesh: Mesh, visit: (area: number, agreement: number, vertex: number) => void): void {
  const position = mesh.geometry.getAttribute('position'),
    normal = mesh.geometry.getAttribute('normal');
  const index = mesh.geometry.getIndex();
  if (!index) throw new Error('expected indexed geometry');
  const corner = (i: number): Vector3 => new Vector3(position.getX(i), position.getY(i), position.getZ(i));
  for (let i = 0; i < index.count; i += 3) {
    const first = index.getX(i),
      a = corner(first);
    const cross = corner(index.getX(i + 1))
      .sub(a)
      .cross(corner(index.getX(i + 2)).sub(a));
    const stored = new Vector3(normal.getX(first), normal.getY(first), normal.getZ(first));
    const area = cross.length() / 2;
    visit(area, Math.abs(stored.length() - 1) < 1e-3 ? cross.normalize().dot(stored) : Number.NaN, first);
  }
}
function checksum(field: MicrowaveField): number {
  let sum = 0;
  for (const { geometry } of meshesOf(field)) {
    for (const name of ['position', 'color']) {
      for (const value of geometry.getAttribute(name).array)
        sum = (sum * 31 + Math.round(value * 1e6)) % 1000000007;
    }
  }
  return sum;
}
const pose = (field: MicrowaveField): number[] =>
  poolsOf(field).flatMap((mesh) => Array.from(mesh.instanceMatrix.array));
const drift = (a: number[], b: number[]): number =>
  Math.max(...a.map((value, i) => Math.abs(value - (b[i] ?? Number.NaN))));
const angles = (field: MicrowaveField): number[] =>
  placements(named(field, 'rotors-steel')).map(({ elements: e }) => Math.atan2(e[1] ?? 0, e[0] ?? 0));
const turned = (from: number[], to: number[]): number[] =>
  to.map((angle, i) => {
    const change = angle - (from[i] ?? Number.NaN);
    return Math.atan2(Math.sin(change), Math.cos(change));
  });
const beadHeights = (field: MicrowaveField): number[] =>
  placements(named(field, 'beads')).map((matrix) => new Vector3().setFromMatrixPosition(matrix).z);

describe('microwave field geometry', () => {
  it('fills the patch without leaving it, in every pose', () => {
    const field = make();
    for (const seconds of [0, 1.3, 4.7, 9.1, 13.9]) {
      field.tick(seconds, 1, false);
      const { min, max } = measure(field);
      expect(Math.max(-min.x, -min.y, max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(max.z).toBeGreaterThan(0.95);
      expect(Math.min(max.x - min.x, max.y - min.y)).toBeGreaterThan(0.75);
    }
  });

  it('meets the draw call and triangle budgets with sound, outward-facing triangles', () => {
    let triangles = 0,
      wrong = 0;
    const meshes = meshesOf(make());
    for (const mesh of meshes) {
      eachTriangle(mesh, (_, agreement) => {
        triangles += mesh instanceof InstancedMesh ? mesh.count : 1;
        if (!(agreement > 0)) wrong += 1;
      });
    }
    expect(meshes.length).toBeLessThan(11);
    expect(wrong).toBe(0);
    expect(triangles).toBeGreaterThan(6000);
    expect(triangles).toBeLessThanOrEqual(20000);
  });

  it('repeats a seed exactly and varies between seeds, including unusual ones', () => {
    expect(checksum(make(42))).toBe(checksum(make(42)));
    expect(checksum(make(42))).not.toBe(checksum(make(43)));
    expect(checksum(make(0.25))).not.toBe(checksum(make(0.75)));
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -9e15])
      expect(measure(make(seed)).max.z).toBeLessThan(1.05);
  });

  it('keeps an off-white exterior, sparse amber and untextured opaque metal', () => {
    const field = make();
    for (const mesh of meshesOf(field)) {
      const { map, transparent, vertexColors } = finishOf(mesh);
      expect({ map, transparent, vertexColors }).toEqual({
        map: null,
        transparent: false,
        vertexColors: true,
      });
      expect(mesh.geometry.getAttribute('color').count).toBe(mesh.geometry.getAttribute('position').count);
    }
    const shell = named(field, 'enamel'),
      color = shell.geometry.getAttribute('color');
    let amber = 0,
      white = 0;
    eachTriangle(shell, (area, _, vertex) => {
      if (color.getZ(vertex) < 0.2) amber += area;
      else if (color.getZ(vertex) > 0.5) white += area;
    });
    expect(amber).toBeGreaterThan(0);
    expect(amber / white).toBeLessThan(0.2);
  });
});

describe('microwave field motion', () => {
  it('turns each fixture on its own seat at whole-number ratios', () => {
    const field = make();
    const seats = (): number[][] =>
      placements(named(field, 'rotors-steel')).map((m) => m.elements.slice(12, 15));
    const fixed = seats(),
      step = TAU * FULL_SPEED * 0.5;
    field.tick(12, 1, false);
    for (const seconds of [12.5, 13, 13.5, 14]) {
      const before = angles(field);
      field.tick(seconds, 1, false);
      expect(drift(turned(before, angles(field)), [step, -2 * step, 3 * step])).toBeLessThan(1e-3);
    }
    expect(seats()).toEqual(fixed);
  });

  it('sends beads down the waveguides, returning them only from the bottom to the top', () => {
    const field = make();
    let returns = 0,
      descents = 0,
      climbs = 0;
    for (let i = 1; i <= 120; i += 1) {
      const before = beadHeights(field);
      field.tick(i * 0.1, 1, false);
      beadHeights(field).forEach((z, bead) => {
        const change = z - (before[bead] ?? Number.NaN);
        if (change > 0.3) returns += 1;
        else if (change < -0.001) descents += 1;
        else if (!(change < 1e-5)) climbs += 1;
      });
    }
    expect(climbs).toBe(0);
    expect(returns).toBeGreaterThan(10);
    expect(descents).toBeGreaterThan(500);
  });

  it('reaches the same pose at any frame rate', () => {
    const smooth = make(),
      slow = make();
    for (let i = 1; i <= 144 * 8; i += 1) smooth.tick(i / 144, 0.6, false);
    for (const seconds of [0.7, 3.1, 8]) slow.tick(seconds, 0.6, false);
    expect(drift(pose(slow), pose(smooth))).toBeLessThan(1e-5);
  });

  it('runs down smoothly onto a detent at zero activity and stays there', () => {
    const field = make(),
      home = angles(field);
    field.tick(5, 1, false);
    for (let i = 1; i <= 140; i += 1) {
      const before = angles(field);
      field.tick(5 + i * 0.05, 0, false);
      const step = turned(before, angles(field))[0] ?? Number.NaN;
      expect(step).toBeGreaterThan(-1e-5);
      expect(step).toBeLessThan(TAU * FULL_SPEED * 0.05 * 1.5);
    }
    expect(Math.abs(Math.sin(2 * (turned(home, angles(field))[0] ?? Number.NaN)))).toBeLessThan(1e-4);
    const parked = pose(field);
    field.tick(500, 0, false);
    expect(pose(field)).toEqual(parked);
  });

  it('holds still under reduced motion while lamps report a steady level', () => {
    const field = make();
    field.tick(4, 1, false);
    const held = pose(field);
    field.tick(5, 1, true);
    const bright = lampLevel(field);
    field.tick(60, 1, true);
    expect(lampLevel(field)).toBe(bright);
    field.tick(61, 0.2, true);
    expect(lampLevel(field)).toBeLessThan(bright);
    expect(pose(field)).toEqual(held);
    field.tick(61.016, 1, false);
    expect(drift(pose(field), held)).toBeLessThan(1e-3);
  });

  it('survives invalid clocks and activity levels', () => {
    const field = make();
    field.tick(5, 1, false);
    const held = pose(field);
    for (const seconds of [Number.NaN, Number.POSITIVE_INFINITY, 2]) field.tick(seconds, 1, false);
    expect(pose(field)).toEqual(held);
    for (const activity of [Number.NaN, Number.NEGATIVE_INFINITY, -4, 90]) {
      for (const seconds of [3, 1e308, -1e308, 8]) field.tick(seconds, activity, false);
      expect(pose(field).every((value) => Number.isFinite(value))).toBe(true);
      expect(lampLevel(field)).toBeGreaterThan(0);
      expect(lampLevel(field)).toBeLessThanOrEqual(1);
    }
  });
});

describe('microwave field resources', () => {
  it('reuses every object and never touches the static structure', () => {
    const field = make();
    const inventory = (): unknown[] => [
      ...meshesOf(field).flatMap((mesh): unknown[] => [
        mesh,
        mesh.geometry,
        mesh.material,
        finishOf(mesh).version,
      ]),
      ...poolsOf(field).map((mesh) => mesh.instanceMatrix.array),
    ];
    const before = inventory(),
      structure = checksum(field);
    for (let i = 0; i < 600; i += 1) field.tick(i / 60, (i % 100) / 99, i % 7 === 0);
    expect(inventory().every((item, i) => item === before[i])).toBe(true);
    expect(checksum(field)).toBe(structure);
    field.group.updateMatrixWorld(true);
    for (const object of [field.group, ...meshesOf(field)])
      expect(object.matrixWorld.equals(new Matrix4())).toBe(true);
  });

  it('disposes what it owns exactly once and leaves the host alone', () => {
    const field = make(),
      meshes = meshesOf(field),
      host = new Group();
    const neighbour = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    host.add(neighbour, field.group);
    const foreign = [watchDispose(neighbour.geometry), watchDispose(neighbour.material)];
    const owned = [
      ...meshes.map((mesh) => watchDispose(mesh.geometry)),
      ...poolsOf(field).map((mesh) => watchDispose(mesh)),
      ...[...new Set(meshes.map(finishOf))].map((material) => watchDispose(material)),
    ];
    field.dispose();
    field.dispose();
    for (const spy of owned) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of foreign) expect(spy).not.toHaveBeenCalled();
    expect(host.children.includes(field.group) && host.children.includes(neighbour)).toBe(true);
    expect(field.group.children).toHaveLength(0);
    expect(() => field.tick(9, 1, false)).not.toThrow();
  });
});
