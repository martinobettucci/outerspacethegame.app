/** @verifies docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
import {
  Box3,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFreightCell } from './freightCell';
import type { FreightCell, FreightPhase } from './freightCell';

const PHASES: readonly FreightPhase[] = ['available', 'reserved', 'loaded', 'delivered', 'lost'];
const LOOP_SECONDS = 12;
const EPSILON = 1e-4;

const cells: FreightCell[] = [];

function build(): FreightCell {
  const cell = createFreightCell();
  cells.push(cell);
  return cell;
}

afterEach(() => {
  for (const cell of cells.splice(0)) cell.dispose();
});

function find(cell: FreightCell, name: string): Object3D {
  const object = cell.root.getObjectByName(name);
  if (!object) throw new Error(`Nœud introuvable : ${name}`);
  return object;
}

function meshesOf(root: Object3D): InstancedMesh[] {
  const meshes: InstancedMesh[] = [];
  root.traverse((object) => {
    if (object instanceof InstancedMesh) meshes.push(object);
  });
  return meshes;
}

function visibleMeshesOf(root: Object3D): InstancedMesh[] {
  const meshes: InstancedMesh[] = [];
  root.traverseVisible((object) => {
    if (object instanceof InstancedMesh) meshes.push(object);
  });
  return meshes;
}

function materialsOf(root: Object3D): Set<MeshStandardMaterial> {
  const materials = new Set<MeshStandardMaterial>();
  for (const mesh of meshesOf(root)) {
    if (mesh.material instanceof MeshStandardMaterial) materials.add(mesh.material);
  }
  return materials;
}

/** Tout ce que `pose` peut changer : matrices monde, visibilités, émissions. */
function snapshot(cell: FreightCell): number[] {
  cell.root.updateMatrixWorld(true);
  const values: number[] = [];
  cell.root.traverse((object) => {
    values.push(object.visible ? 1 : 0, ...object.matrixWorld.elements);
  });
  for (const material of materialsOf(cell.root)) values.push(material.emissiveIntensity);
  return values;
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((gap, value, index) => Math.max(gap, Math.abs(value - (b[index] ?? NaN))), 0);
}

/** Étendue exacte, sommet par sommet et instance par instance. */
function measure(cell: FreightCell): Box3 {
  cell.root.updateMatrixWorld(true);
  const bounds = new Box3();
  const matrix = new Matrix4();
  const vertex = new Vector3();
  for (const mesh of visibleMeshesOf(cell.root)) {
    const position = mesh.geometry.getAttribute('position');
    for (let instance = 0; instance < mesh.count; instance += 1) {
      mesh.getMatrixAt(instance, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let index = 0; index < position.count; index += 1) {
        bounds.expandByPoint(vertex.fromBufferAttribute(position, index).applyMatrix4(matrix));
      }
    }
  }
  return bounds;
}

describe('createFreightCell : encombrement et coût', () => {
  it.each(PHASES)('reste dans le volume convenu pendant toute la boucle (%s)', (phase) => {
    const cell = build();
    for (let seconds = 0; seconds < LOOP_SECONDS; seconds += 0.75) {
      cell.pose(seconds, phase, false);
      const { min, max } = measure(cell);
      expect(min.x).toBeGreaterThanOrEqual(-1.62 - EPSILON);
      expect(max.x).toBeLessThanOrEqual(1.62 + EPSILON);
      expect(min.y).toBeGreaterThanOrEqual(-EPSILON);
      expect(max.y).toBeLessThanOrEqual(1.35 + EPSILON);
      expect(min.z).toBeGreaterThanOrEqual(-0.74 - EPSILON);
      expect(max.z).toBeLessThanOrEqual(0.74 + EPSILON);
    }
  });

  it('tient sous 45 appels de dessin, organes masqués compris', () => {
    const cell = build();
    expect(meshesOf(cell.root).length).toBeLessThan(45);
    for (const mesh of meshesOf(cell.root)) expect(Array.isArray(mesh.material)).toBe(false);
  });

  it('entre entièrement dans le cadrage 280x146 recommandé', () => {
    const camera = new PerspectiveCamera(21, 280 / 146, 0.1, 20);
    camera.position.set(3, 3, 6);
    camera.lookAt(0, 0.55, 0);
    camera.updateMatrixWorld(true);
    for (const x of [-1.62, 1.62]) {
      for (const y of [0, 1.35]) {
        for (const z of [-0.74, 0.74]) {
          const corner = new Vector3(x, y, z).project(camera);
          expect(Math.abs(corner.x)).toBeLessThan(1);
          expect(Math.abs(corner.y)).toBeLessThan(1);
        }
      }
    }
  });
});

describe('createFreightCell : déterminisme', () => {
  it('donne les mêmes transformations à deux figurines, quel que soit leur passé', () => {
    const fresh = build();
    const used = build();
    for (const phase of PHASES) used.pose(7.3, phase, false);
    for (const phase of PHASES) {
      fresh.pose(4.2, phase, false);
      used.pose(4.2, phase, false);
      expect(snapshot(used)).toEqual(snapshot(fresh));
    }
  });

  it('revient exactement à la phase de départ après n’importe quel détour', () => {
    const cell = build();
    for (const from of PHASES) {
      cell.pose(2.6, from, false);
      const before = snapshot(cell);
      for (const to of PHASES) {
        cell.pose(9.1, to, false);
        cell.pose(2.6, from, false);
        expect(snapshot(cell)).toEqual(before);
      }
    }
  });

  it('distingue les cinq phases dans leur pose fixe', () => {
    const cell = build();
    const stills = PHASES.map((phase) => {
      cell.pose(0, phase, true);
      return JSON.stringify(snapshot(cell));
    });
    expect(new Set(stills).size).toBe(PHASES.length);
  });

  it.each(PHASES)('boucle sans saut ni saccade à 60 images par seconde (%s)', (phase) => {
    const cell = build();
    cell.pose(0, phase, false);
    const start = snapshot(cell);
    let previous = start;
    let worst = 0;
    for (let frame = 1; frame <= LOOP_SECONDS * 60; frame += 1) {
      cell.pose(frame / 60, phase, false);
      const current = snapshot(cell);
      worst = Math.max(worst, largestGap(previous, current));
      previous = current;
    }
    expect(worst).toBeLessThan(0.05);
    expect(largestGap(previous, start)).toBeLessThan(1e-9);
  });

  it.each(PHASES)('anime bien la phase hors mouvement réduit (%s)', (phase) => {
    const cell = build();
    cell.pose(0, phase, false);
    const start = snapshot(cell);
    cell.pose(1, phase, false);
    expect(largestGap(snapshot(cell), start)).toBeGreaterThan(0);
  });

  it.each(PHASES)('fige la pose en mouvement réduit (%s)', (phase) => {
    const cell = build();
    cell.pose(0, phase, true);
    const still = snapshot(cell);
    for (const seconds of [0.4, 5.5, 1234.5, -3]) {
      cell.pose(seconds, phase, true);
      expect(snapshot(cell)).toEqual(still);
    }
  });

  it('ramène une horloge non finie à la pose de référence', () => {
    const cell = build();
    cell.pose(0, 'reserved', false);
    const still = snapshot(cell);
    for (const seconds of [NaN, Infinity, -Infinity]) {
      cell.pose(seconds, 'reserved', false);
      expect(snapshot(cell)).toEqual(still);
    }
  });
});

describe('createFreightCell : sens des phases', () => {
  it('ne montre le coffre et les barres que dans les phases voulues', () => {
    const cell = build();
    for (const phase of PHASES) {
      cell.pose(1.5, phase, false);
      const held = phase === 'reserved' || phase === 'loaded' || phase === 'delivered';
      expect(find(cell, 'cargo').visible).toBe(held);
      expect(find(cell, 'amber-bars').visible).toBe(phase === 'lost');
    }
  });

  it('ne simule jamais un transport : aucun coffre ne change de poste', () => {
    const cell = build();
    const cargo = find(cell, 'cargo');
    for (const phase of PHASES) {
      cell.pose(0, phase, false);
      const home = cargo.position.clone();
      const slack = phase === 'reserved' ? 0.02 : 0;
      for (let seconds = 0; seconds <= LOOP_SECONDS; seconds += 0.25) {
        cell.pose(seconds, phase, false);
        expect(cargo.position.x).toBe(home.x);
        expect(cargo.position.z).toBe(home.z);
        expect(Math.abs(cargo.position.y - home.y)).toBeLessThanOrEqual(slack);
      }
    }
  });

  it('garde le coffre réservé solidaire des mâchoires fermées', () => {
    const cell = build();
    const cargo = find(cell, 'cargo');
    const lift = find(cell, 'lift');
    for (let seconds = 0; seconds < LOOP_SECONDS; seconds += 0.5) {
      cell.pose(seconds, 'reserved', false);
      expect(lift.position.y - cargo.position.y).toBeCloseTo(0.45, 9);
      expect(find(cell, 'trolley').position.x).toBe(cargo.position.x);
      expect(find(cell, 'jaw-front').rotation.x).toBeCloseTo(0, 9);
    }
  });

  it('serre le coffre chargé avec les butées et griffes blanches', () => {
    const cell = build();
    cell.pose(0, 'loaded', true);
    expect(find(cell, 'locators').position.y).toBeCloseTo(0, 9);
    expect(find(cell, 'grip-front').rotation.x).toBeCloseTo(0, 9);
    expect(find(cell, 'grip-rear').rotation.x).toBeCloseTo(0, 9);
    cell.pose(1, 'loaded', false);
    expect(find(cell, 'ratchet-front-left').rotation.z).toBeGreaterThan(0);
  });

  it('livre sur la plateforme, mâchoires ouvertes et wagon vide', () => {
    const cell = build();
    cell.pose(0, 'loaded', true);
    const bay = find(cell, 'cargo').position.clone();
    for (let seconds = 0; seconds < LOOP_SECONDS; seconds += 0.5) {
      cell.pose(seconds, 'delivered', false);
      expect(find(cell, 'jaw-front').rotation.x).toBeLessThan(-0.5);
      expect(find(cell, 'jaw-rear').rotation.x).toBeGreaterThan(0.5);
    }
    const dock = find(cell, 'cargo').position;
    expect(dock.x).toBeGreaterThan(bay.x + 1);
    expect(dock.y).toBeGreaterThan(bay.y);
    expect(find(cell, 'locators').position.y).toBeLessThan(0);
  });
});

describe('createFreightCell : ressources', () => {
  it('ne crée ni nœud ni ressource pendant la pose', () => {
    const cell = build();
    const inventory = (): string[] => {
      const ids: string[] = [];
      cell.root.traverse((object) => ids.push(object.uuid));
      for (const mesh of meshesOf(cell.root)) ids.push(mesh.geometry.uuid);
      for (const material of materialsOf(cell.root)) ids.push(material.uuid);
      return ids;
    };
    const versions = (): number[] =>
      meshesOf(cell.root).map((mesh) => mesh.instanceMatrix.version);
    const before = inventory();
    const uploads = versions();
    for (let frame = 0; frame < 200; frame += 1) {
      for (const phase of PHASES) cell.pose(frame / 30, phase, false);
    }
    expect(inventory()).toEqual(before);
    expect(versions()).toEqual(uploads);
  });

  it('libère une seule fois chaque géométrie, matériau et lot d’instances', () => {
    const cell = createFreightCell();
    const resources = new Set<{ dispose(): void }>(materialsOf(cell.root));
    for (const mesh of meshesOf(cell.root)) {
      resources.add(mesh);
      resources.add(mesh.geometry);
    }
    const spies = [...resources].map((resource) => vi.spyOn(resource, 'dispose'));
    const parent = new Group();
    parent.add(cell.root);

    cell.dispose();
    cell.dispose();

    expect(spies.length).toBeGreaterThan(0);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(cell.root.parent).toBeNull();
    expect(parent.children).toHaveLength(0);
    expect(cell.root.children).toHaveLength(0);
    expect(() => cell.pose(3, 'loaded', false)).not.toThrow();
  });

  it('n’affecte pas une autre figurine lors de la libération', () => {
    const kept = build();
    const dropped = createFreightCell();
    const keptGeometries = new Set(meshesOf(kept.root).map((mesh) => mesh.geometry));
    for (const mesh of meshesOf(dropped.root)) expect(keptGeometries.has(mesh.geometry)).toBe(false);
    dropped.dispose();
    kept.pose(1, 'loaded', false);
    expect(find(kept, 'cargo').visible).toBe(true);
  });
});
