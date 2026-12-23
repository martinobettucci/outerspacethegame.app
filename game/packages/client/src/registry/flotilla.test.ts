/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import {
  LANDING_SETTLED_SECONDS,
  MAX_LIFEBOATS,
  MAX_SHIPS,
  SHIP_LENGTH,
  TOUCHDOWN_RADIUS,
  makeFlotilla,
  planConvoy,
  solveKepler,
  type CrewCohorts,
  type Flotilla,
} from './flotilla.js';

const NOBODY: CrewCohorts = { children: 0, actives: 0, seniors: 0 };
const FAMILY: CrewCohorts = { children: 1, actives: 2, seniors: 0 };
const COLONY: CrewCohorts = { children: 2400, actives: 6100, seniors: 1500 };
const SEEDS = [0, 1, 42, 987654321];

const live: Flotilla[] = [];

function create(seed = 42): Flotilla {
  const flotilla = makeFlotilla(seed);
  live.push(flotilla);
  return flotilla;
}

afterEach(() => {
  for (const flotilla of live.splice(0)) flotilla.dispose();
});

function batches(flotilla: Flotilla): THREE.InstancedMesh[] {
  return flotilla.root.children.map((child) => {
    if (!(child instanceof THREE.InstancedMesh)) throw new Error(`${child.name} is not instanced`);
    return child as THREE.InstancedMesh;
  });
}

function batch(flotilla: Flotilla, name: string): THREE.InstancedMesh {
  const found = batches(flotilla).find((mesh) => mesh.name === name);
  if (found === undefined) throw new Error(`missing batch ${name}`);
  return found;
}

function materialsOf(mesh: THREE.InstancedMesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function trianglesPerInstance(mesh: THREE.InstancedMesh): number {
  const index = mesh.geometry.getIndex();
  return (index === null ? mesh.geometry.getAttribute('position').count : index.count) / 3;
}

function positionOf(mesh: THREE.InstancedMesh, index: number): THREE.Vector3 {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix);
}

/** Smallest distance to the planet centre over every vertex being drawn. */
function lowestVertex(mesh: THREE.InstancedMesh): number {
  const position = mesh.geometry.getAttribute('position');
  const matrix = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  let lowest = Number.POSITIVE_INFINITY;
  for (let instance = 0; instance < mesh.count; instance += 1) {
    mesh.getMatrixAt(instance, matrix);
    for (let index = 0; index < position.count; index += 1) {
      vertex.fromBufferAttribute(position, index).applyMatrix4(matrix);
      lowest = Math.min(lowest, vertex.length());
    }
  }
  return lowest;
}

/** Everything that reaches the GPU for the current pose. */
function snapshot(flotilla: Flotilla) {
  return batches(flotilla).map((mesh) => {
    const perInstance = Object.entries(mesh.geometry.attributes).flatMap(([name, attribute]) =>
      attribute instanceof THREE.InstancedBufferAttribute
        ? [[name, Array.from(attribute.array).slice(0, mesh.count * attribute.itemSize)] as const]
        : [],
    );
    const uniforms = materialsOf(mesh).flatMap((material) =>
      material instanceof THREE.ShaderMaterial
        ? Object.entries(material.uniforms).map(([name, uniform]) => [name, uniform.value] as const)
        : [],
    );
    const colors = mesh.instanceColor;
    return {
      name: mesh.name,
      count: mesh.count,
      visible: mesh.visible,
      matrices: Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16),
      colors: colors === null ? [] : Array.from(colors.array).slice(0, mesh.count * 3),
      perInstance,
      uniforms,
    };
  });
}

function expectFinite(flotilla: Flotilla): void {
  for (const mesh of snapshot(flotilla)) {
    const numbers = [
      ...mesh.matrices,
      ...mesh.colors,
      ...mesh.perInstance.flatMap(([, values]) => values),
    ];
    expect(numbers.every(Number.isFinite), mesh.name).toBe(true);
  }
}

describe('solveKepler', () => {
  it('satisfies the Kepler equation, including for large anomalies', () => {
    for (const eccentricity of [0, 0.02, 0.05, 0.3]) {
      for (const mean of [-3, -0.4, 0, 1.2, 3.1, 250]) {
        const anomaly = solveKepler(mean, eccentricity);
        const recovered = anomaly - eccentricity * Math.sin(anomaly);
        expect(Math.cos(recovered)).toBeCloseTo(Math.cos(mean), 9);
        expect(Math.sin(recovered)).toBeCloseTo(Math.sin(mean), 9);
      }
    }
  });
});

describe('planConvoy', () => {
  it('keeps one ship and no lifeboat for an empty or invalid crew', () => {
    expect(planConvoy(NOBODY)).toEqual({ ships: 1, boats: [] });
    expect(planConvoy({ children: Number.NaN, actives: -4, seniors: Infinity })).toEqual({
      ships: 1,
      boats: [],
    });
  });

  it('grows with the crew within its limits', () => {
    let previous = 0;
    for (const actives of [1, 10, 100, 1_000, 10_000, 1_000_000, Number.MAX_VALUE]) {
      const plan = planConvoy({ children: 0, actives, seniors: 0 });
      expect(plan.boats.length).toBeGreaterThanOrEqual(Math.max(1, previous));
      expect(plan.boats.length).toBeLessThanOrEqual(MAX_LIFEBOATS);
      expect(plan.ships).toBeGreaterThanOrEqual(1);
      expect(plan.ships).toBeLessThanOrEqual(MAX_SHIPS);
      previous = plan.boats.length;
    }
    expect(previous).toBe(MAX_LIFEBOATS);
  });

  it('gives every cohort aboard a lifeboat, however small', () => {
    const { boats } = planConvoy({ children: 1, actives: 50_000, seniors: 1 });
    expect(boats.filter((key) => key === 'children')).toHaveLength(1);
    expect(boats.filter((key) => key === 'seniors')).toHaveLength(1);
    expect(boats[0]).toBe('actives');
  });
});

describe('render budget and structure', () => {
  it('stays under 32 draw calls and 18k triangles even with every slot in use', () => {
    const flotilla = create();
    const meshes = batches(flotilla);
    expect(meshes.length).toBeLessThan(32);
    // instanceMatrix.count is the capacity, hence the worst possible case.
    const worst = meshes.reduce(
      (sum, mesh) => sum + trianglesPerInstance(mesh) * mesh.instanceMatrix.count,
      0,
    );
    expect(worst).toBeLessThanOrEqual(18_000);
  });

  it('builds valid geometry and never intercepts picking', () => {
    const flotilla = create();
    for (const mesh of batches(flotilla)) {
      const position = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      expect(Array.from(position.array).every(Number.isFinite), mesh.name).toBe(true);
      expect(index, mesh.name).not.toBeNull();
      if (index !== null) {
        const largest = Array.from(index.array).reduce((top, value) => Math.max(top, value), 0);
        expect(largest, mesh.name).toBeLessThan(position.count);
      }
    }
    const raycaster = new THREE.Raycaster(new THREE.Vector3(1.25, 0.6, 3), new THREE.Vector3());
    raycaster.ray.lookAt(positionOf(batch(flotilla, 'hulls'), 0));
    expect(raycaster.intersectObject(flotilla.root, true)).toEqual([]);
  });

  it('models ships about 0.16 long', () => {
    const { geometry } = batch(create(), 'hulls');
    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox?.getSize(size);
    expect(size.z * SHIP_LENGTH).toBeCloseTo(0.16, 4);
  });

  it('shows a ship before the first sample', () => {
    expect(batch(create(), 'hulls').count).toBe(1);
  });
});

describe('orbit', () => {
  it.each(SEEDS)('keeps every ship part outside radius 1.10 (seed %i)', (seed) => {
    const flotilla = create(seed);
    for (let seconds = 0; seconds < 60; seconds += 5) {
      flotilla.sample(seconds, COLONY, false, false);
      for (const name of ['hulls', 'rings', 'solar-panels', 'lifeboats']) {
        expect(lowestVertex(batch(flotilla, name)), `${name} at ${seconds}s`).toBeGreaterThan(1.1);
      }
    }
  });

  it('moves in a tilted plane, with every lifeboat still docked', () => {
    const flotilla = create();
    const hulls = batch(flotilla, 'hulls');
    const points = [0, 8, 16].map((seconds) => {
      flotilla.sample(seconds, COLONY, false, false);
      return positionOf(hulls, 0);
    });
    const [first, second, third] = points;
    if (first === undefined || second === undefined || third === undefined) throw new Error('points');
    const normal = first.clone().cross(second).normalize();
    expect(Math.abs(normal.dot(third))).toBeLessThan(1e-5);
    expect(Math.abs(normal.y)).toBeLessThan(0.95);
    expect(first.distanceTo(second)).toBeGreaterThan(0.2);

    expect(batch(flotilla, 'lifeboats').count).toBe(MAX_LIFEBOATS);
    expect(batch(flotilla, 'sheaths').count).toBe(0);
    for (let index = 0; index < MAX_LIFEBOATS; index += 1) {
      const gap = positionOf(batch(flotilla, 'lifeboats'), index).distanceTo(
        positionOf(hulls, index % MAX_SHIPS),
      );
      expect(gap).toBeLessThan(SHIP_LENGTH * 0.2);
    }
  });

  it('swells the beacons gently and never blacks them out', () => {
    const flotilla = create();
    const glow = batch(flotilla, 'beacons').geometry.getAttribute('aGlow');
    let previous: number | null = null;
    for (let frame = 0; frame < 300; frame += 1) {
      flotilla.sample(frame / 60, COLONY, false, false);
      const value = glow.getX(0);
      expect(value).toBeGreaterThan(0.3);
      if (previous !== null) expect(Math.abs(value - previous)).toBeLessThan(0.05);
      previous = value;
    }
  });
});

describe('landing', () => {
  it.each(SEEDS)('descends smoothly, with plasma, onto the surface (seed %i)', (seed) => {
    const flotilla = create(seed);
    const start = 7;
    const boats = batch(flotilla, 'lifeboats');
    const sheaths = batch(flotilla, 'sheaths');
    const previous: THREE.Vector3[] = [];
    let plasma = 0;
    flotilla.sample(start, COLONY, false, false);
    const frames = Math.ceil(LANDING_SETTLED_SECONDS * 60);
    for (let frame = 0; frame <= frames; frame += 1) {
      flotilla.sample(start + frame / 60, COLONY, true, false);
      plasma = Math.max(plasma, sheaths.count);
      for (let index = 0; index < boats.count; index += 1) {
        const position = positionOf(boats, index);
        const last = previous[index];
        if (last !== undefined && position.distanceTo(last) > 0.02) {
          throw new Error(`lifeboat ${index} jumped at frame ${frame}`);
        }
        previous[index] = position;
      }
      if (frame % 30 === 0) expect(lowestVertex(boats)).toBeGreaterThanOrEqual(1);
    }
    expect(plasma).toBeGreaterThan(0);

    expect(sheaths.count).toBe(0);
    expect(boats.count).toBe(MAX_LIFEBOATS);
    const camera = new THREE.Vector3(1.25, 0.6, 3);
    for (let index = 0; index < boats.count; index += 1) {
      const site = positionOf(boats, index);
      expect(site.length()).toBeCloseTo(TOUCHDOWN_RADIUS, 4);
      // Above the horizon as seen from the camera.
      expect(site.dot(camera)).toBeGreaterThan(1);
    }
  });

  it('does not depend on the frame rate', () => {
    const smooth = create();
    const choppy = create();
    for (const flotilla of [smooth, choppy]) {
      flotilla.sample(3, COLONY, false, false);
      flotilla.sample(4, COLONY, true, false);
    }
    for (let frame = 1; frame < 720; frame += 1) smooth.sample(4 + frame / 60, COLONY, true, false);
    smooth.sample(19, COLONY, true, false);
    choppy.sample(19, COLONY, true, false);
    expect(snapshot(smooth)).toEqual(snapshot(choppy));
  });

  it('keeps the crew it started with, then docks again if readiness is withdrawn', () => {
    const flotilla = create();
    const boats = batch(flotilla, 'lifeboats');
    flotilla.sample(0, FAMILY, true, false);
    const count = boats.count;
    expect(count).toBeGreaterThan(0);
    flotilla.sample(LANDING_SETTLED_SECONDS, NOBODY, true, false);
    expect(boats.count).toBe(count);
    expect(positionOf(boats, 0).length()).toBeCloseTo(TOUCHDOWN_RADIUS, 4);
    flotilla.sample(LANDING_SETTLED_SECONDS + 1, FAMILY, false, false);
    expect(positionOf(boats, 0).length()).toBeGreaterThan(1.1);
  });

  it('launches nothing while nobody is aboard', () => {
    const flotilla = create();
    flotilla.sample(0, NOBODY, true, false);
    flotilla.sample(20, NOBODY, true, false);
    expect(batch(flotilla, 'lifeboats').count).toBe(0);
    expect(batch(flotilla, 'sheaths').visible).toBe(false);
  });
});

describe('determinism and robustness', () => {
  it('repeats exactly for one seed and differs between seeds', () => {
    const [first, second, other] = [create(5), create(5), create(6)];
    for (const flotilla of [first, second, other]) {
      flotilla.sample(2, COLONY, true, false);
      flotilla.sample(14, COLONY, true, false);
    }
    expect(snapshot(first)).toEqual(snapshot(second));
    expect(snapshot(first)).not.toEqual(snapshot(other));
  });

  it('stays finite for extreme clocks and head counts', () => {
    const flotilla = create();
    const odd: CrewCohorts = { children: Number.NaN, actives: Number.MAX_VALUE, seniors: -1 };
    for (const seconds of [0, -500, 1e9, Number.NaN, Infinity, 12]) {
      for (const crew of [NOBODY, FAMILY, COLONY, odd]) {
        for (const ready of [false, true]) {
          for (const reduced of [false, true]) {
            flotilla.sample(seconds, crew, ready, reduced);
            expectFinite(flotilla);
          }
        }
      }
    }
  });
});

describe('reduced motion', () => {
  it.each([false, true])('is a still independent of clock and history (ready: %s)', (ready) => {
    const flotilla = create();
    flotilla.sample(0, COLONY, ready, true);
    const reference = snapshot(flotilla);
    for (const seconds of [0.016, 1, 37.5, 9_999]) {
      flotilla.sample(seconds, COLONY, ready, true);
      expect(snapshot(flotilla)).toEqual(reference);
    }
    flotilla.sample(10_005, FAMILY, !ready, false);
    flotilla.sample(10_010, COLONY, ready, true);
    expect(snapshot(flotilla)).toEqual(reference);
  });

  it('still shows the descent when ready', () => {
    const flotilla = create();
    for (const crew of [FAMILY, COLONY, { children: 0, actives: 1, seniors: 0 }]) {
      flotilla.sample(0, crew, true, true);
      expect(batch(flotilla, 'sheaths').count).toBeGreaterThan(0);
      expect(lowestVertex(batch(flotilla, 'lifeboats'))).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('dispose', () => {
  it('releases every resource once, detaches the root and tolerates late calls', () => {
    const scene = new THREE.Scene();
    const flotilla = create();
    scene.add(flotilla.root);
    const meshes = batches(flotilla);
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.flatMap(materialsOf));
    let released = 0;
    const count = (): void => {
      released += 1;
    };
    for (const geometry of geometries) geometry.addEventListener('dispose', count);
    for (const material of materials) material.addEventListener('dispose', count);

    flotilla.dispose();
    expect(released).toBe(geometries.size + materials.size);
    expect(flotilla.root.parent).toBeNull();
    expect(flotilla.root.children).toHaveLength(0);

    flotilla.dispose();
    expect(released).toBe(geometries.size + materials.size);
    expect(() => flotilla.sample(1, COLONY, true, false)).not.toThrow();
  });
});
