/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import {
  Box3,
  DoubleSide,
  Group,
  InstancedMesh,
  Light,
  LineSegments,
  Matrix4,
  Mesh,
  Raycaster,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emergencyRig } from './emergencyRig';
import type { EmergencyRig, EmergencyStage } from './emergencyRig';

type Drawable = Mesh | LineSegments;

const ACTIVE_STAGES = ['fire', 'ruin', 'repair'] as const;
const SEEDS = [0, 1, 7, 42, 90210];
const TIMES = [0, 0.37, 1.9, 4.2, 11.3, 1_760_000_000.25];
const EPSILON = 1e-5;

const rigs: EmergencyRig[] = [];

function createRig(seed = 7): EmergencyRig {
  const rig = emergencyRig(seed);
  rigs.push(rig);
  return rig;
}

afterEach(() => {
  for (const rig of rigs.splice(0)) rig.dispose();
  vi.restoreAllMocks();
});

const isDrawable = (object: Object3D): object is Drawable =>
  object instanceof Mesh || object instanceof LineSegments;

function drawables(root: Object3D, visibleOnly: boolean): Drawable[] {
  const found: Drawable[] = [];
  const visit = (object: Object3D): void => {
    if (isDrawable(object)) found.push(object);
  };
  if (visibleOnly) root.traverseVisible(visit);
  else root.traverse(visit);
  return found;
}

const materialsOf = (object: Drawable): Material[] =>
  Array.isArray(object.material) ? object.material : [object.material];

function instancedNamed(root: Object3D, name: string): InstancedMesh {
  const object = root.getObjectByName(name);
  if (!(object instanceof InstancedMesh)) throw new Error(`Missing instanced mesh ${name}`);
  return object;
}

function instanceMatrix(mesh: InstancedMesh, index: number): Matrix4 {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
}

const instancePosition = (mesh: InstancedMesh, index: number): Vector3 =>
  new Vector3().setFromMatrixPosition(instanceMatrix(mesh, index));

const instanceAxis = (mesh: InstancedMesh, index: number, axis: number): Vector3 =>
  new Vector3().setFromMatrixColumn(instanceMatrix(mesh, index), axis);

/** Visits the true position of every visible vertex, instances included. */
function visitVertices(root: Object3D, visit: (vertex: Vector3, name: string) => void): void {
  root.updateMatrixWorld(true);
  const vertex = new Vector3();
  const transform = new Matrix4();
  for (const object of drawables(root, true)) {
    const position = object.geometry.getAttribute('position');
    const copies = object instanceof InstancedMesh ? object.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      transform.copy(object.matrixWorld);
      if (object instanceof InstancedMesh) transform.multiply(instanceMatrix(object, copy));
      for (let index = 0; index < position.count; index += 1) {
        visit(vertex.fromBufferAttribute(position, index).applyMatrix4(transform), object.name);
      }
    }
  }
}

function boundsOf(root: Object3D): Box3 {
  const box = new Box3();
  visitVertices(root, (vertex) => box.expandByPoint(vertex));
  return box;
}

function snapshot(root: Object3D): number[] {
  root.updateMatrixWorld(true);
  const values: number[] = [];
  for (const object of drawables(root, true)) {
    values.push(...object.matrixWorld.toArray());
    if (object instanceof InstancedMesh) {
      values.push(...Array.from(object.instanceMatrix.array).slice(0, object.count * 16));
    }
  }
  return values;
}

function triangles(root: Object3D): number {
  let total = 0;
  for (const object of drawables(root, true)) {
    if (!(object instanceof Mesh)) continue;
    const corners = object.geometry.index?.count ?? object.geometry.getAttribute('position').count;
    total += (corners / 3) * (object instanceof InstancedMesh ? object.count : 1);
  }
  return total;
}

describe('emergencyRig footprint', () => {
  it.each(ACTIVE_STAGES)('keeps %s on the tile and out of the building', (stage) => {
    for (const seed of SEEDS) {
      const rig = createRig(seed);
      for (const time of TIMES) {
        rig.tick(time, 1, stage, false);
        const box = new Box3();
        const intruders = new Set<string>();
        visitVertices(rig.root, (vertex, name) => {
          box.expandByPoint(vertex);
          const inside =
            Math.abs(vertex.x) < 0.33 - EPSILON &&
            Math.abs(vertex.z) < 0.33 - EPSILON &&
            vertex.y < 0.55;
          if (inside) intruders.add(name);
        });
        expect([...intruders]).toEqual([]);
        expect(box.min.x).toBeGreaterThanOrEqual(-0.47 - EPSILON);
        expect(box.min.z).toBeGreaterThanOrEqual(-0.47 - EPSILON);
        expect(box.max.x).toBeLessThanOrEqual(0.47 + EPSILON);
        expect(box.max.z).toBeLessThanOrEqual(0.47 + EPSILON);
        expect(box.min.y).toBeGreaterThanOrEqual(-EPSILON);
        expect(box.max.y).toBeLessThanOrEqual(0.55);
      }
    }
  });

  it('raises the hoist for repairs and stows it for ruins', () => {
    const rig = createRig();
    rig.tick(3, 1, 'repair', false);
    expect(boundsOf(rig.root).max.y).toBeGreaterThan(0.3);
    rig.tick(3, 1, 'ruin', false);
    expect(boundsOf(rig.root).max.y).toBeLessThan(0.2);
  });

  it('deploys a crew at two opposite corners', () => {
    const rig = createRig();
    rig.tick(0, 1, 'fire', false);
    const crew = instancedNamed(rig.root, 'emergency-crew');
    expect(crew.count).toBe(4);
    for (const index of [0, 1]) {
      expect(instancePosition(crew, index).z).toBeGreaterThan(0.33);
    }
    for (const index of [2, 3]) {
      expect(instancePosition(crew, index).x).toBeGreaterThan(0.33);
    }
  });
});

describe('emergencyRig stages', () => {
  it('is hidden before the first tick and at idle', () => {
    const rig = createRig();
    expect(rig.root).toBeInstanceOf(Group);
    expect(drawables(rig.root, true)).toHaveLength(0);
    rig.tick(1, 1, 'repair', false);
    expect(drawables(rig.root, true).length).toBeGreaterThan(0);
    rig.tick(2, 1, 'idle', false);
    expect(rig.root.visible).toBe(false);
    expect(drawables(rig.root, true)).toHaveLength(0);
    rig.tick(1, 1, 'repair', false);
    expect(rig.root.visible).toBe(true);
  });

  it('shows only the equipment of the current stage', () => {
    const shared = [
      'emergency-arms', 'emergency-boom', 'emergency-crew',
      'emergency-lamps', 'emergency-outline', 'emergency-trucks',
    ];
    const specific: Record<(typeof ACTIVE_STAGES)[number], string[]> = {
      fire: ['emergency-foam', 'emergency-robot', 'emergency-turret'],
      ruin: ['emergency-hazard'],
      repair: ['emergency-hook', 'emergency-weld'],
    };
    const rig = createRig();
    for (const stage of [...ACTIVE_STAGES, ...ACTIVE_STAGES]) {
      rig.tick(5, 1, stage, false);
      const names = drawables(rig.root, true).map((object) => object.name).sort();
      const base = stage==='ruin' ? ['emergency-outline'] : shared;
      expect(names).toEqual([...base, ...specific[stage]].sort());
    }
  });

  it('scales sprays with intensity and tolerates invalid numbers', () => {
    const rig = createRig();
    const weld = instancedNamed(rig.root, 'emergency-weld');
    const foam = instancedNamed(rig.root, 'emergency-foam');

    rig.tick(1, 0, 'repair', false);
    expect(weld.visible).toBe(false);
    rig.tick(1, 0, 'fire', false);
    expect(foam.visible).toBe(false);

    rig.tick(1, 0.3, 'repair', false);
    const low = weld.count;
    rig.tick(1, 1, 'repair', false);
    const full = weld.count;
    expect(low).toBeGreaterThan(0);
    expect(full).toBeGreaterThan(low);
    rig.tick(1, 25, 'repair', false);
    expect(weld.count).toBe(full);

    for (const intensity of [Number.NaN, Number.POSITIVE_INFINITY, -3]) {
      for (const seconds of [Number.NaN, Number.NEGATIVE_INFINITY, -12.5]) {
        for (const stage of ACTIVE_STAGES) {
          rig.tick(seconds, intensity, stage, false);
          expect(snapshot(rig.root).every(Number.isFinite)).toBe(true);
        }
      }
    }
  });
});

describe('emergencyRig motion', () => {
  it.each(ACTIVE_STAGES)('derives %s from seed and absolute time only', (stage) => {
    const direct = createRig(42);
    const wandering = createRig(42);
    const other = createRig(43);
    direct.tick(123.4, 0.8, stage, false);
    for (const time of [900, 2, 50]) wandering.tick(time, 0.4, 'repair', false);
    wandering.tick(8, 1, 'fire', true);
    wandering.tick(9, 1, 'idle', false);
    wandering.tick(123.4, 0.8, stage, false);
    other.tick(123.4, 0.8, stage, false);
    expect(snapshot(wandering.root)).toEqual(snapshot(direct.root));
    // The permanent cordon has no staff, phase or site-dependent uniforms.
    if(stage==='ruin')expect(snapshot(other.root)).toEqual(snapshot(direct.root));
    else expect(snapshot(other.root)).not.toEqual(snapshot(direct.root));
  });

  it.each(ACTIVE_STAGES)('only moves during a live %s response with motion enabled', (stage) => {
    const rig = createRig();
    rig.tick(1, 1, stage, false);
    const moving = snapshot(rig.root);
    rig.tick(2, 1, stage, false);
    if(stage==='ruin')expect(snapshot(rig.root)).toEqual(moving);
    else expect(snapshot(rig.root)).not.toEqual(moving);

    rig.tick(3, 1, stage, true);
    const still = snapshot(rig.root);
    const crew = instancedNamed(rig.root, 'emergency-crew');
    const uploads = crew.instanceMatrix.version;
    rig.tick(300, 1, stage, true);
    expect(snapshot(rig.root)).toEqual(still);
    expect(crew.instanceMatrix.version).toBe(uploads);
  });

  it('tilts the boom while the hook hangs close to plumb', () => {
    const rig = createRig();
    const boom = instancedNamed(rig.root, 'emergency-boom');
    const hook = instancedNamed(rig.root, 'emergency-hook');
    const slopes: number[] = [];
    for (let time = 0; time < 16; time += 0.5) {
      rig.tick(time, 1, 'repair', false);
      slopes.push(instanceAxis(boom, 0, 0).y);
      for (const index of [0, 1]) {
        expect(instanceAxis(hook, index, 1).y).toBeGreaterThan(0.995);
      }
    }
    expect(Math.max(...slopes) - Math.min(...slopes)).toBeGreaterThan(0.05);
  });

  it('throws weld sparks one way along each wall', () => {
    const rig = createRig();
    const weld = instancedNamed(rig.root, 'emergency-weld');
    for (const time of TIMES) {
      rig.tick(time, 1, 'repair', false);
      const first = instancePosition(weld, 0);
      const second = instancePosition(weld, 1);
      for (let index = 2; index < weld.count; index += 1) {
        const spark = instancePosition(weld, index);
        if (index % 2 === 0) expect(spark.x).toBeGreaterThanOrEqual(first.x - EPSILON);
        else expect(spark.z).toBeGreaterThanOrEqual(second.z - EPSILON);
      }
    }
  });

  it('keeps the ruin perimeter static', () => {
    const rig = createRig();
    rig.tick(1, 1, 'ruin', false);
    rig.root.updateMatrixWorld(true);
    const hazard = rig.root.getObjectByName('emergency-hazard');
    const before = hazard?.matrixWorld.toArray();
    expect(before).toBeDefined();
    rig.tick(77, 0.5, 'ruin', false);
    rig.root.updateMatrixWorld(true);
    expect(hazard?.matrixWorld.toArray()).toEqual(before);
  });

  it('never flashes', () => {
    const rig = createRig();
    const weld = instancedNamed(rig.root, 'emergency-weld');
    const looks = new Set<string>();
    const coreSizes: number[] = [];
    const sprayTotals: number[] = [];
    for (let frame = 0; frame < 240; frame += 1) {
      rig.tick(frame / 60, 1, 'repair', false);
      looks.add(JSON.stringify(
        drawables(rig.root, true).flatMap(materialsOf).map((material) => [
          material.opacity,
          material.visible,
          'color' in material ? material.color : null,
          'emissiveIntensity' in material ? material.emissiveIntensity : null,
        ]),
      ));
      coreSizes.push(instanceAxis(weld, 0, 0).length());
      let spray = 0;
      for (let index = 2; index < weld.count; index += 1) {
        spray += instanceAxis(weld, index, 0).length();
      }
      sprayTotals.push(spray);
    }
    expect(looks.size).toBe(1);
    expect(Math.max(...coreSizes) - Math.min(...coreSizes)).toBeLessThan(1e-6);
    expect(Math.min(...sprayTotals)).toBeGreaterThan(Math.max(...sprayTotals) * 0.5);
  });
});

describe('emergencyRig budget', () => {
  it('owns at most twelve single-pass drawables', () => {
    const rig = createRig();
    const all = drawables(rig.root, false);
    expect(all.length).toBeLessThanOrEqual(12);
    for (const object of all) {
      expect(object.castShadow).toBe(false);
      expect(Array.isArray(object.material)).toBe(false);
      for (const material of materialsOf(object)) {
        expect(material).not.toBeInstanceOf(ShaderMaterial);
        // Transparent double-sided materials are drawn twice by the renderer.
        expect(material.transparent && material.side === DoubleSide).toBe(false);
        expect('map' in material ? material.map : null).toBeNull();
      }
    }
    rig.root.traverse((object) => expect(object).not.toBeInstanceOf(Light));
  });

  it.each(ACTIVE_STAGES)('draws %s within nine calls and 4000 triangles', (stage) => {
    const rig = createRig();
    rig.tick(2, 1, stage, false);
    expect(drawables(rig.root, true).length).toBeLessThanOrEqual(9);
    expect(triangles(rig.root)).toBeGreaterThan(1000);
    expect(triangles(rig.root)).toBeLessThanOrEqual(4000);
  });

  it('builds finite geometry with unit normals', () => {
    const rig = createRig();
    const normal = new Vector3();
    for (const object of drawables(rig.root, false)) {
      const position = object.geometry.getAttribute('position');
      expect(position.count).toBeGreaterThan(0);
      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
      if (!(object instanceof Mesh)) continue;
      const normals = object.geometry.getAttribute('normal');
      expect(normals.count).toBe(position.count);
      let worst = 0;
      for (let index = 0; index < normals.count; index += 1) {
        const length = normal.fromBufferAttribute(normals, index).length();
        worst = Math.max(worst, Math.abs(length - 1));
      }
      expect(worst).toBeLessThan(1e-3);
    }
  });

  it('does not intercept picking', () => {
    const rig = createRig();
    rig.tick(0, 1, 'repair', false);
    rig.root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(-0.34, 2, 0.415), new Vector3(0, -1, 0));
    expect(ray.intersectObject(rig.root, true)).toHaveLength(0);
  });
});

describe('emergencyRig disposal', () => {
  it('releases every resource once, detaches, and ignores later ticks', () => {
    const rig = createRig();
    const parent = new Group();
    parent.add(rig.root);
    const stages: EmergencyStage[] = [...ACTIVE_STAGES, 'idle'];
    for (const stage of stages) rig.tick(1, 1, stage, false);

    const all = drawables(rig.root, false);
    const geometries = new Set(all.map((object) => object.geometry));
    const materials = new Set(all.flatMap(materialsOf));
    const instanced = all.filter((object) => object instanceof InstancedMesh);
    const spies = [
      ...[...geometries].map((geometry) => vi.spyOn(geometry, 'dispose')),
      ...[...materials].map((material) => vi.spyOn(material, 'dispose')),
      ...instanced.map((mesh) => vi.spyOn(mesh as InstancedMesh, 'dispose')),
    ];

    rig.dispose();
    rig.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    expect(parent.children).toHaveLength(0);
    expect(rig.root.children).toHaveLength(0);

    expect(() => rig.tick(5, 1, 'repair', false)).not.toThrow();
    expect(rig.root.visible).toBe(false);
  });

  it('leaves other rigs untouched', () => {
    const first = createRig(1);
    const second = createRig(1);
    const shared = new Set(drawables(first.root, false).map((object) => object.geometry));
    for (const object of drawables(second.root, false)) {
      expect(shared.has(object.geometry)).toBe(false);
    }
    first.dispose();
    second.tick(1, 1, 'fire', false);
    expect(drawables(second.root, true).length).toBeGreaterThan(0);
  });
});
