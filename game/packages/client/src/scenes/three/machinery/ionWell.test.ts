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
import { describe, expect, it, vi } from 'vitest';
import { createIonWell, type IonWell } from './ionWell';

const TAU = Math.PI * 2;
const meshesOf = (well: IonWell): Mesh[] =>
  well.group.children.filter((child): child is Mesh => child instanceof Mesh);

function part(well: IonWell, name: string): Mesh {
  const found = meshesOf(well).find((mesh) => mesh.name === `ion-well-${name}`);
  if (!found) throw new Error(`Missing mesh ${name}`);
  return found;
}

function vaporOf(well: IonWell): InstancedMesh {
  const found = part(well, 'vapor');
  if (!(found instanceof InstancedMesh)) throw new Error('Vapor must be instanced');
  return found;
}

const lift = (well: IonWell): number => part(well, 'separator').position.z;
const spin = (well: IonWell): number => part(well, 'rotor').rotation.x;
const vaporMatrices = (well: IonWell): number[] => Array.from(vaporOf(well).instanceMatrix.array);

/** Exact bounds from every visible vertex and instance, independent of Three's cached boxes. */
function boundsOf(well: IonWell): Box3 {
  const [box, point, matrix] = [new Box3(), new Vector3(), new Matrix4()];
  for (const mesh of meshesOf(well).filter(({ visible }) => visible)) {
    mesh.updateMatrix();
    const position = mesh.geometry.getAttribute('position');
    for (let copy = 0; copy < (mesh instanceof InstancedMesh ? mesh.count : 1); copy += 1) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, matrix);
      else matrix.identity();
      matrix.premultiply(mesh.matrix);
      for (let i = 0; i < position.count; i += 1) {
        box.expandByPoint(
          point.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix),
        );
      }
    }
  }
  return box;
}

function expectInsidePatch({ min, max }: Box3): void {
  expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
  expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
  expect(min.z).toBeGreaterThanOrEqual(-1e-6);
  expect(max.z).toBeLessThanOrEqual(1.05);
}

describe('createIonWell', () => {
  it('fills its patch without ever leaving it', () => {
    const well = createIonWell(7);
    for (const seconds of [0, 1.3, 3.5, 5.2, 9, 47]) {
      well.tick(seconds, 1, false);
      const bounds = boundsOf(well);
      const size = bounds.getSize(new Vector3());
      expectInsidePatch(bounds);
      expect(Math.min(size.x, size.y)).toBeGreaterThan(0.9);
      expect(size.z).toBeGreaterThan(0.95);
    }
  });

  it('respects the draw-call, shadow-pass and triangle budgets', () => {
    const meshes = meshesOf(createIonWell(7));
    expect(meshes.length).toBeLessThan(11);
    expect(meshes.length + meshes.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(14);
    const triangles = meshes.reduce((sum, mesh) => {
      const corners = mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute('position').count;
      return sum + (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }, 0);
    expect(triangles).toBeGreaterThan(8_000);
    expect(triangles).toBeLessThanOrEqual(20_000);
  });

  it('uses untextured, non-emissive PBR surfaces and discreet vapor', () => {
    const well = createIonWell(7);
    for (const { name, material } of meshesOf(well)) {
      if (!(material instanceof MeshStandardMaterial))
        throw new Error(`${name} is not a single PBR surface`);
      expect(material.map).toBeNull();
      expect(material.emissive.getHex()).toBe(0);
    }
    expect(vaporOf(well).material).toMatchObject({ transparent: true, depthWrite: false, opacity: 0.2 });
    well.tick(0, 1, false);
    const scales = vaporMatrices(well).filter((_, i) => i % 16 === 0);
    expect(Math.min(...scales)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...scales)).toBeGreaterThan(0);
    expect(Math.max(...scales)).toBeLessThan(0.015);
  });

  it('builds finite geometry with unit normals and outward winding', () => {
    for (const { name, geometry } of meshesOf(createIonWell(7))) {
      const [position, normals, index] = [
        geometry.getAttribute('position'),
        geometry.getAttribute('normal'),
        geometry.getIndex(),
      ];
      let faults = 0;
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        const average = new Vector3();
        const corner = (k: number): Vector3 => {
          const v = index ? index.getX(i + k) : i + k;
          const normal = new Vector3(normals.getX(v), normals.getY(v), normals.getZ(v));
          if (!(Math.abs(normal.length() - 1) < 1e-3)) faults += 1;
          average.add(normal);
          return new Vector3(position.getX(v), position.getY(v), position.getZ(v));
        };
        const [a, b, c] = [corner(0), corner(1), corner(2)];
        const face = b.sub(a).cross(c.sub(a));
        if (!(face.length() > 1e-10 && face.dot(average) > 0)) faults += 1;
      }
      expect(faults, name).toBe(0);
    }
  });

  it('runs a smooth separator stroke while the rotor turns about X', () => {
    const well = createIonWell(3);
    const heightAt = (seconds: number): number => {
      well.tick(seconds, 1, false);
      return lift(well);
    };
    const park = heightAt(100);
    expect(heightAt(100.5)).toBeGreaterThan(park);
    expect(spin(well)).toBeCloseTo(2.6, 6);
    expect(part(well, 'rotor').rotation.y).toBe(0);
    const [one, two, three, five] = [heightAt(101), heightAt(102), heightAt(103), heightAt(105)];
    expect(one).toBeGreaterThan(park + 0.05);
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
    expect(five).toBeLessThan(three);
    expect(heightAt(100 + TAU / 0.9)).toBeCloseTo(park, 6);
  });

  it('gives the same state at any frame rate', () => {
    const [slow, fast] = [createIonWell(5), createIonWell(5)];
    slow.tick(0, 0.8, false);
    slow.tick(3, 0.8, false);
    slow.tick(5, 0.3, false);
    for (let i = 0; i <= 1200; i += 1) fast.tick(i / 240, i <= 720 ? 0.8 : 0.3, false);
    expect(lift(fast)).toBeCloseTo(lift(slow), 6);
    expect(Math.cos(spin(fast) - spin(slow))).toBeCloseTo(1, 6);
    const expected = vaporMatrices(slow);
    const errors = vaporMatrices(fast).map((value, i) => Math.abs(value - (expected[i] ?? Number.NaN)));
    expect(Math.max(...errors)).toBeLessThan(1e-5);
  });

  it('never jumps when activity changes abruptly', () => {
    const well = createIonWell(5);
    well.tick(0, 1, false);
    let [previous, worst] = [lift(well), 0];
    for (let i = 1; i <= 1200; i += 1) {
      well.tick(i / 60, i > 240 && i < 420 ? 0 : 1, false);
      worst = Math.max(worst, Math.abs(lift(well) - previous));
      previous = lift(well);
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThan(0.012);
  });

  it('parks completely at zero activity and stops uploading', () => {
    const well = createIonWell(9);
    const state = () => [
      lift(well),
      spin(well),
      vaporOf(well).instanceMatrix.version,
      vaporOf(well).visible,
    ];
    well.tick(0, 0, false);
    const park = lift(well);
    expect(vaporOf(well).visible).toBe(false);
    well.tick(1, 1, false);
    well.tick(4, 1, false);
    expect(lift(well)).toBeGreaterThan(park);
    expect(vaporOf(well).visible).toBe(true);
    well.tick(44, 0, false);
    const settled = state();
    expect(settled).toEqual([park, spin(well), settled[2], false]);
    well.tick(60, 0, false);
    expect(state()).toEqual(settled);
  });

  it('holds a still, history-free pose under reduced motion and resumes from it', () => {
    const [veteran, newcomer] = [createIonWell(2), createIonWell(2)];
    const pose = (well: IonWell) => [lift(well), spin(well), vaporOf(well).visible];
    veteran.tick(0, 1, false);
    veteran.tick(12.7, 1, false);
    newcomer.tick(900, 0.7, true);
    const still = pose(newcomer);
    expect(still[2]).toBe(false);
    for (const seconds of [13, 13.1, 20, 500]) {
      veteran.tick(seconds, 0.7, true);
      expect(pose(veteran)).toEqual(still);
    }
    veteran.tick(500 + 1 / 60, 0.7, false);
    expect(Math.abs(lift(veteran) - lift(newcomer))).toBeLessThan(0.01);
    expect(vaporOf(veteran).visible).toBe(true);
    const working = lift(newcomer);
    newcomer.tick(901, 0, true);
    expect(lift(newcomer)).toBeLessThan(working);
  });

  it('survives invalid inputs and clocks that run backwards', () => {
    const well = createIonWell(1);
    const inputs = [Number.NaN, Infinity, -Infinity, Number.MAX_VALUE, -Number.MAX_VALUE, -3, 0, 2];
    for (const seconds of inputs) {
      for (const activity of inputs) well.tick(seconds, activity, false);
      well.tick(seconds, 2, false);
      expectInsidePatch(boundsOf(well));
      expect(Number.isFinite(spin(well))).toBe(true);
    }
    const height = lift(well);
    well.tick(-50, 1, false);
    well.tick(Number.NaN, 1, false);
    expect(lift(well)).toBeCloseTo(height, 9);
  });

  it('is deterministic per seed and reuses every resource across frames', () => {
    const colors = (seed: number) =>
      Array.from(part(createIonWell(seed), 'frost').geometry.getAttribute('color').array);
    expect(colors(42)).toEqual(colors(42));
    expect(colors(42)).not.toEqual(colors(43));
    expect(colors(Number.NaN)).toEqual(colors(0));

    const well = createIonWell(4);
    const resources = (): unknown[] => [
      vaporOf(well).instanceMatrix.array,
      ...meshesOf(well).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.getAttribute('position'),
      ]),
    ];
    const before = resources();
    for (let i = 0; i < 300; i += 1) well.tick(i / 60, (i % 100) / 100, i % 50 === 0);
    expect(resources()).toHaveLength(before.length);
    expect(resources().every((resource, i) => resource === before[i])).toBe(true);
  });

  it('disposes its own resources exactly once and nothing else', () => {
    const [scene, well] = [new Group(), createIonWell(6)];
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    const owned = meshesOf(well);
    const watch = (resource: unknown) => vi.spyOn(resource as { dispose(): void }, 'dispose');
    const unique = new Set<unknown>(owned.flatMap((mesh) => [mesh.geometry, mesh.material]));
    const spies = [...unique, ...owned.filter((mesh) => mesh instanceof InstancedMesh)].map(watch);
    const foreign = [guest.geometry, guest.material].map(watch);
    scene.add(well.group);
    well.group.add(guest);
    const rotor = part(well, 'rotor');
    well.dispose();
    well.dispose();
    well.tick(5, 1, false);
    well.tick(6, 1, false);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of foreign) expect(spy).not.toHaveBeenCalled();
    expect(well.group.children).toEqual([guest]);
    expect(well.group.parent).toBe(scene);
    expect(rotor.rotation.x).toBe(0);
  });
});
