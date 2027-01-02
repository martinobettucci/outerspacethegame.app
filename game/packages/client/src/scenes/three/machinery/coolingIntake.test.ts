/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createCoolingIntake } from './coolingIntake';

const CYCLE = 7.2;
const MOVING = ['valves', 'louvers', 'bellows', 'bellows-caps'];

const meshes = (group: Group): Mesh[] =>
  group.children.filter((child): child is Mesh => child instanceof Mesh);

function named(group: Group, name: string): Mesh {
  const found = group.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`Missing mesh: ${name}`);
  return found;
}

function instances(group: Group, name: string): InstancedMesh {
  const found = named(group, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return found;
}

/** Exact bounds from every vertex of every instance, ignoring the cached culling volumes. */
function measure(group: Group): Box3 {
  const [bounds, point, matrix] = [new Box3(), new Vector3(), new Matrix4()];
  group.updateMatrixWorld(true);
  for (const mesh of meshes(group).filter(({ visible }) => visible)) {
    const position = mesh.geometry.getAttribute('position');
    for (let n = 0; n < (mesh instanceof InstancedMesh ? mesh.count : 1); n += 1) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(n, matrix);
      else matrix.identity();
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1) {
        bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
      }
    }
  }
  return bounds;
}

function element(group: Group, name: string, index: number, instance = 0): number {
  const matrix = new Matrix4();
  instances(group, name).getMatrixAt(instance, matrix);
  return matrix.elements[index] ?? Number.NaN;
}

const valveHeight = (group: Group, instance = 0): number => element(group, 'valves', 14, instance);
const louverPitch = (group: Group): number =>
  Math.abs(Math.atan2(element(group, 'louvers', 8), element(group, 'louvers', 10)));
const mistPoints = (group: Group): number[] => [
  ...named(group, 'mist').geometry.getAttribute('position').array,
];

/** Everything that can move, as plain numbers. */
function snapshot(group: Group): number[] {
  const angle = named(group, 'rotor').rotation.z;
  const matrices = MOVING.flatMap((name) => [...instances(group, name).instanceMatrix.array]);
  return [
    Math.sin(angle),
    Math.cos(angle),
    ...matrices,
    ...(named(group, 'mist').visible ? mistPoints(group) : []),
  ];
}

function difference(a: number[], b: number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  return a.reduce((worst, value, i) => Math.max(worst, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

describe('createCoolingIntake', () => {
  it('fills its patch and never leaves it, in any pose', () => {
    for (const seed of [1, 77]) {
      const { group, tick } = createCoolingIntake(seed);
      for (const [seconds, activity] of [
        [0, 0],
        [1.1, 1],
        [3.7, 1],
        [6, 1],
        [9, 0.6],
      ] as const) {
        tick(seconds, activity, seconds === 9);
        const { min, max } = measure(group);
        expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
        expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
        expect(min.z).toBeGreaterThanOrEqual(-1e-6);
        expect(max.z).toBeLessThanOrEqual(1.05);
        expect(Math.min(max.x - min.x, max.y - min.y, max.z)).toBeGreaterThan(0.9);
      }
    }
  });

  it('respects the rendering budget with untextured PBR surfaces only', () => {
    const { group, tick } = createCoolingIntake(4);
    tick(2, 1, false);
    const all = meshes(group);
    expect(group.children).toHaveLength(all.length);
    expect(all.length).toBeLessThanOrEqual(11);
    let triangles = 0;
    for (const mesh of all) {
      const { geometry, material } = mesh;
      triangles +=
        ((geometry.getIndex()?.count ?? 0) / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
      if (!(material instanceof MeshStandardMaterial))
        throw new Error(`Unexpected material: ${mesh.name}`);
      expect([material.map, material.normalMap, material.emissiveMap]).toEqual([null, null, null]);
      const [normal, v] = [geometry.getAttribute('normal'), new Vector3()];
      let worst = 0;
      for (let i = 0; i < normal.count; i += 1) {
        worst = Math.max(worst, Math.abs(v.fromBufferAttribute(normal, i).length() - 1));
      }
      expect(worst, mesh.name).toBeLessThan(1e-3);
    }
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('runs the process in order: open, fill, shut, compress, shed heat', () => {
    const { group, tick } = createCoolingIntake(12);
    const shut = valveHeight(group);
    // Find the instant at which the valves leave their seats.
    let start = Number.NaN;
    let wasShut = false;
    for (let i = 0; i <= 900 && Number.isNaN(start); i += 1) {
      tick(i * 0.02, 1, false);
      const lifted = valveHeight(group) - shut > 1e-4;
      if (lifted && wasShut) start = i * 0.02;
      wasShut = !lifted;
    }
    expect(start).not.toBeNaN();
    const probe = (fraction: number) => {
      tick(start + fraction * CYCLE, 1, false);
      expect(new Set([0, 1, 2].map((i) => valveHeight(group, i))).size).toBe(1);
      return {
        lift: valveHeight(group) - shut,
        length: element(group, 'bellows', 10),
        pitch: louverPitch(group),
      };
    };
    const [filling, charged, compressing, venting] = [probe(0.25), probe(0.565), probe(0.7), probe(0.83)];
    expect(filling.lift).toBeGreaterThan(0.04);
    expect(charged.lift).toBeCloseTo(0, 5);
    expect(charged.length).toBeGreaterThan(filling.length + 0.05);
    expect(compressing.lift).toBeCloseTo(0, 5);
    expect(compressing.length).toBeLessThan(charged.length);
    expect(venting.length).toBeLessThan(compressing.length);
    expect(venting.pitch).toBeGreaterThan(charged.pitch + 0.3);
  });

  it('turns the rotor forwards and draws a faint moving mist into the throat', () => {
    const { group, tick } = createCoolingIntake(8);
    tick(1, 1, false);
    const { geometry } = named(group, 'mist');
    const [position, color] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
    const [before, angle, last] = [
      mistPoints(group),
      named(group, 'rotor').rotation.z,
      position.count - 1,
    ];
    const densest = Array.from({ length: color.count }, (_, i) => color.getW(i)).reduce(
      (a, b) => Math.max(a, b),
      0,
    );
    expect(densest).toBeGreaterThan(0.1);
    expect(densest).toBeLessThanOrEqual(0.4);
    expect(Math.hypot(position.getX(last) + 0.1, position.getY(last) - 0.1)).toBeLessThan(0.15);
    expect(position.getZ(last)).toBeLessThan(0.86);
    tick(1.1, 1, false);
    expect(difference(before, mistPoints(group))).toBeGreaterThan(1e-4);
    const turned = named(group, 'rotor').rotation.z - angle;
    const step = Math.atan2(Math.sin(turned), Math.cos(turned));
    expect(step).toBeGreaterThan(0.05);
    // Eleven blades, sampled over a tenth of a second: under three passes per second.
    expect((step * 10 * 11) / (Math.PI * 2)).toBeLessThan(3);
  });

  it('gives the same pose whatever the frame rate, and when seeking', () => {
    const run = (rate: number): number[] => {
      const { group, tick } = createCoolingIntake(5);
      for (let i = 0; i <= 6 * rate; i += 1) tick(i / rate, i / rate <= 3 ? 1 : 0.4, false);
      return snapshot(group);
    };
    expect(difference(run(144), run(4))).toBeLessThan(1e-5);
    const [seeker, direct] = [createCoolingIntake(5), createCoolingIntake(5)];
    for (const seconds of [9, 4]) seeker.tick(seconds, 1, false);
    direct.tick(4, 1, false);
    expect(difference(snapshot(seeker.group), snapshot(direct.group))).toBeLessThan(1e-5);
  });

  it('winds down smoothly, parks without further uploads, and holds still under reduced motion', () => {
    const { group, tick } = createCoolingIntake(6);
    const { instanceMatrix } = instances(group, 'valves');
    const expectStill = (from: number, activity: number, reduced: boolean): void => {
      tick(from, activity, reduced);
      const [still, version] = [snapshot(group), instanceMatrix.version];
      tick(from + 41.3, activity, reduced);
      expect(snapshot(group)).toEqual(still);
      expect(instanceMatrix.version).toBe(version);
    };
    tick(5, 1, false);
    const running = louverPitch(group);
    tick(5 + 1 / 60, 0, false);
    expect(Math.abs(louverPitch(group) - running)).toBeLessThan(0.05);
    expectStill(20, 0, false);
    expect(named(group, 'mist').visible).toBe(false);
    expect(louverPitch(group)).toBeCloseTo(0, 6);
    expectStill(100, 0.7, true);
    const loaded = louverPitch(group);
    expectStill(200, 0.2, true);
    expect(louverPitch(group)).toBeGreaterThan(0.1);
    expect(louverPitch(group)).toBeLessThan(loaded);
  });

  it('survives invalid input and allocates no scene resources while running', () => {
    const { group, tick } = createCoolingIntake(Number.NaN);
    const resources = () =>
      meshes(group).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...Object.values(mesh.geometry.attributes),
      ]);
    const before = resources();
    for (const seconds of [Number.NaN, 2, Number.POSITIVE_INFINITY, -50, 1e300, 0]) {
      for (const activity of [Number.NaN, -4, 99, Number.NEGATIVE_INFINITY, 0.5]) {
        tick(seconds, activity, false);
        expect(snapshot(group).every((value) => Number.isFinite(value))).toBe(true);
      }
    }
    expect(resources().every((resource, i) => resource === before[i])).toBe(true);
  });

  it('is deterministic for a seed and varies between seeds', () => {
    const tones = (seed: number): number[] => [
      ...named(createCoolingIntake(seed).group, 'housing').geometry.getAttribute('color').array,
    ];
    expect(tones(21)).toEqual(tones(21));
    expect(difference(tones(21), tones(22))).toBeGreaterThan(0);
    expect(difference(tones(0.2), tones(0.7))).toBeGreaterThan(0);
  });

  it('releases each owned resource once and leaves host objects alone', () => {
    const { group, tick, dispose } = createCoolingIntake(2);
    const [host, guest] = [new Group(), new Object3D()];
    host.add(group);
    group.add(guest);
    const owned = new Set<{ dispose(): unknown }>(MOVING.map((name) => instances(group, name)));
    for (const mesh of meshes(group))
      for (const item of [mesh.geometry, mesh.material].flat()) owned.add(item);
    const spies = [...owned].map((resource) => vi.spyOn(resource, 'dispose'));
    dispose();
    dispose();
    expect(spies).toHaveLength(4 + 10 + 5);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(group.children).toEqual([guest]);
    expect(group.parent).toBe(host);
    expect(() => tick(5, 1, false)).not.toThrow();
  });
});
