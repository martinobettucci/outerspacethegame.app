/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { makePassagePort, type PassagePort, type PassageState } from './passagePort.js';

const STATES: readonly PassageState[] = ['idle', 'approach', 'opening', 'transit', 'cooling', 'denied'];
const SAMPLES = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1] as const;
const IRIS = ['iris-stage-1', 'iris-stage-2', 'iris-stage-3'] as const;

const created: PassagePort[] = [];

function createPort(seed = 7): PassagePort {
  const port = makePassagePort(seed);
  created.push(port);
  return port;
}

afterEach(() => {
  for (const port of created.splice(0)) port.dispose();
});

function find(port: PassagePort, name: string): THREE.Object3D {
  const object = port.root.getObjectByName(name);
  if (!object) throw new Error(`Missing object: ${name}`);
  return object;
}

function findInstances(port: PassagePort, name: string): THREE.InstancedMesh {
  const object = find(port, name);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return object;
}

function visibleMeshes(object: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  object.traverseVisible((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child);
  });
  return meshes;
}

/** Visits every drawn vertex in world space, expanding instances. */
function forEachVertex(object: THREE.Object3D, visit: (vertex: THREE.Vector3) => void): void {
  object.updateWorldMatrix(true, true);
  const vertex = new THREE.Vector3();
  const instance = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  for (const mesh of visibleMeshes(object)) {
    const positions = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      world.copy(mesh.matrixWorld);
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.getMatrixAt(copy, instance);
        // Dead particles are collapsed to a point and draw nothing.
        if (instance.determinant() === 0) continue;
        world.multiply(instance);
      }
      for (let i = 0; i < positions.count; i += 1) {
        visit(vertex.fromBufferAttribute(positions, i).applyMatrix4(world));
      }
    }
  }
}

/** Every value the animation may change, in a stable order. */
function snapshot(port: PassagePort, includeLamps = true): number[] {
  port.root.updateMatrixWorld(true);
  const values: number[] = [];
  port.root.traverse((object) => {
    values.push(object.visible ? 1 : 0, ...object.matrix.elements);
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh) {
      values.push(...Array.from(object.instanceMatrix.array));
      if (object.instanceColor && (includeLamps || object.name !== 'status-lamps')) {
        values.push(...Array.from(object.instanceColor.array));
      }
    }
    const material: unknown = object.material;
    if (material instanceof THREE.ShaderMaterial) {
      for (const name of Object.keys(material.uniforms).sort()) {
        const value: unknown = material.uniforms[name]?.value;
        if (typeof value === 'number') values.push(value);
      }
    } else if (material instanceof THREE.MeshStandardMaterial) {
      values.push(material.emissiveIntensity);
    } else if (material instanceof THREE.MeshBasicMaterial) {
      values.push(material.opacity);
    }
  });
  return values;
}

function transforms(port: PassagePort): number[] {
  port.root.updateMatrixWorld(true);
  const values: number[] = [];
  port.root.traverse((object) => {
    values.push(...object.matrixWorld.elements);
    if (object instanceof THREE.InstancedMesh) values.push(...Array.from(object.instanceMatrix.array));
  });
  return values;
}

function strengths(port: PassagePort): number[] {
  return ['plasma', 'shock-sleeve', 'cooling-jet'].map((name) => {
    const object = find(port, name);
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.ShaderMaterial)) {
      throw new Error(`Not a shader mesh: ${name}`);
    }
    return Number(object.material.uniforms['uStrength']?.value);
  });
}

function largestDifference(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce(
    (largest, value, index) => Math.max(largest, Math.abs(value - (b[index] ?? Number.NaN))),
    0,
  );
}

/** Fraction of the throat blocked by blades, measured with rays along the axis. */
function irisCoverage(port: PassagePort): number {
  port.root.updateMatrixWorld(true);
  const blades = IRIS.map((name) => findInstances(port, name));
  const raycaster = new THREE.Raycaster();
  const rays = 500;
  let blocked = 0;
  for (let i = 0; i < rays; i += 1) {
    const radius = 0.48 * Math.sqrt((i + 0.5) / rays);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    raycaster.set(
      new THREE.Vector3(radius * Math.cos(angle), radius * Math.sin(angle), 1),
      new THREE.Vector3(0, 0, -1),
    );
    if (raycaster.intersectObjects(blades, false).length > 0) blocked += 1;
  }
  return blocked / rays;
}

describe('movement', () => {
  it('seals the throat when closed and clears it completely when open', () => {
    const port = createPort();
    port.step(0, 0, 'idle', false);
    expect(irisCoverage(port)).toBeGreaterThan(0.95);

    port.step(0, 0.5, 'opening', false);
    const halfway = irisCoverage(port);
    expect(halfway).toBeGreaterThan(0.05);
    expect(halfway).toBeLessThan(0.95);

    port.step(0, 1, 'opening', false);
    expect(irisCoverage(port)).toBe(0);
    let innermost = Infinity;
    for (const name of IRIS) {
      forEachVertex(find(port, name), (v) => {
        innermost = Math.min(innermost, Math.hypot(v.x, v.y));
      });
    }
    expect(innermost).toBeGreaterThan(0.5);
  });

  it('retracts the three stages in sequence, inner stage first', () => {
    const port = createPort();
    const travel = (name: string): number => {
      const matrix = new THREE.Matrix4();
      findInstances(port, name).getMatrixAt(0, matrix);
      const offset = new THREE.Vector3().setFromMatrixPosition(matrix);
      return Math.hypot(offset.x, offset.y);
    };
    port.step(0, 0.25, 'opening', false);
    expect(travel('iris-stage-1')).toBeGreaterThan(0.01);
    expect(travel('iris-stage-3')).toBe(0);
    port.step(0, 1, 'opening', false);
    expect(travel('iris-stage-1')).toBeGreaterThan(travel('iris-stage-2'));
    expect(travel('iris-stage-2')).toBeGreaterThan(travel('iris-stage-3'));
    expect(travel('iris-stage-3')).toBeGreaterThan(0.1);
  });

  it('carries the hauler through the gate, then sideways to its berth', () => {
    const port = createPort();
    const hauler = find(port, 'hauler');
    let previous = -Infinity;
    for (let i = 0; i <= 20; i += 1) {
      port.step(0, i / 20, 'transit', false);
      expect(hauler.position.z).toBeGreaterThanOrEqual(previous);
      previous = hauler.position.z;
    }
    port.step(0, 0, 'transit', false);
    expect(hauler.position.z).toBeLessThan(-0.5);
    port.step(0, 1, 'transit', false);
    expect(hauler.position.z).toBeGreaterThan(0.5);
    const exit = hauler.position.clone();
    port.step(0, 1, 'cooling', false);
    expect(Math.abs(hauler.position.x - exit.x)).toBeGreaterThan(0.5);
  });

  it('sheds frost only while the arrival cools', () => {
    const port = createPort();
    const frost = find(port, 'frost');
    port.step(0, 0.4, 'cooling', false);
    expect(frost.visible).toBe(true);
    for (const [progress, state] of [
      [0, 'cooling'],
      [1, 'cooling'],
      [0.5, 'transit'],
      [0.5, 'idle'],
    ] as const) {
      port.step(0, progress, state, false);
      expect(frost.visible).toBe(false);
    }
  });

  it('keeps the iris sealed behind the pawls when access is denied', () => {
    const port = createPort();
    const tipReach = (): number => {
      let innermost = Infinity;
      forEachVertex(find(port, 'lock-pawls'), (v) => {
        innermost = Math.min(innermost, Math.hypot(v.x, v.y));
      });
      return innermost;
    };
    port.step(0, 0, 'idle', false);
    expect(tipReach()).toBeGreaterThan(0.5);
    port.step(0, 0.5, 'denied', false);
    expect(tipReach()).toBeLessThan(0.36);
    expect(irisCoverage(port)).toBeGreaterThan(0.95);
  });
});

describe('seekability', () => {
  it('returns to identical poses in any order, including backwards', () => {
    const port = createPort();
    const moments = STATES.flatMap((state, s) =>
      SAMPLES.map((progress, i) => ({ state, progress, time: s * 11.3 + i * 1.7 })),
    );
    const forward = moments.map(({ time, progress, state }) => {
      port.step(time, progress, state, false);
      return snapshot(port);
    });
    for (let i = moments.length - 1; i >= 0; i -= 1) {
      const moment = moments[i];
      if (!moment) throw new Error('Missing moment');
      port.step(moment.time, moment.progress, moment.state, false);
      expect(snapshot(port)).toEqual(forward[i]);
    }
    const fresh = createPort();
    fresh.step(moments[17]?.time ?? 0, moments[17]?.progress ?? 0, moments[17]?.state ?? 'idle', false);
    expect(snapshot(fresh)).toEqual(forward[17]);
  });

  it.each([
    ['idle', 'approach'],
    ['approach', 'opening'],
    ['opening', 'transit'],
    ['transit', 'cooling'],
    ['cooling', 'idle'],
    ['approach', 'denied'],
    ['denied', 'idle'],
  ] as const)('joins %s to %s without a jump', (from, to) => {
    const port = createPort();
    port.step(5.2, 1, from, false);
    const before = transforms(port);
    const mediaBefore = strengths(port);
    port.step(5.2, 0, to, false);
    expect(largestDifference(before, transforms(port))).toBeLessThan(1e-5);
    expect(largestDifference(mediaBefore, strengths(port))).toBeLessThan(1e-9);
  });

  it('clamps out-of-range input and never emits non-finite values', () => {
    const port = createPort();
    port.step(1, 1, 'opening', false);
    const end = snapshot(port);
    port.step(1, 4, 'opening', false);
    expect(snapshot(port)).toEqual(end);
    port.step(Number.NaN, Number.NaN, 'transit', false);
    expect(snapshot(port).every(Number.isFinite)).toBe(true);
    port.step(-1e9, 0.5, 'transit', false);
    expect(snapshot(port).every(Number.isFinite)).toBe(true);
  });

  it('is deterministic per seed and varies between seeds', () => {
    const snap = (seed: number) => {
      const port = createPort(seed);
      port.step(3, 0.5, 'cooling', false);
      return snapshot(port);
    };
    const reference = snap(12);
    expect(snap(12)).toEqual(reference);
    expect(snap(13)).not.toEqual(reference);
  });
});

describe('visual bounds', () => {
  it('keeps every drawn vertex, hull included, inside the specified view', () => {
    const port = createPort();
    const camera = new THREE.OrthographicCamera(-1.6, 1.6, 1.2, -1.2, 0.1, 12);
    camera.position.set(2.1, 1.3, 4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    const projected = new THREE.Vector3();
    for (const state of STATES) {
      for (const progress of SAMPLES) {
        port.step(2, progress, state, false);
        let widest = 0;
        let deepest = 0;
        forEachVertex(port.root, (vertex) => {
          projected.copy(vertex).project(camera);
          widest = Math.max(widest, Math.abs(projected.x), Math.abs(projected.y));
          deepest = Math.max(deepest, Math.abs(projected.z));
        });
        expect(widest, `${state} ${progress}`).toBeLessThan(1);
        expect(deepest, `${state} ${progress}`).toBeLessThan(1);
      }
    }
  });

  it('keeps the gate body within its 0.89 radius', () => {
    const port = createPort();
    port.step(0, 1, 'opening', false);
    let widest = 0;
    for (const name of [
      ...IRIS,
      'crawler-cages',
      'pinions',
      'bearings',
      'magnet-coils',
      'lock-pawls',
      'brasswork',
    ]) {
      forEachVertex(find(port, name), (v) => {
        widest = Math.max(widest, Math.hypot(v.x, v.y));
      });
    }
    expect(widest).toBeGreaterThan(0.8);
    expect(widest).toBeLessThanOrEqual(0.89);
  });

  it('never drives the hull through the gate structure', () => {
    const port = createPort();
    const hull = [find(port, 'hull'), find(port, 'cargo')];
    for (const state of ['approach', 'transit', 'cooling', 'denied'] as const) {
      for (let i = 0; i <= 40; i += 1) {
        port.step(0, i / 40, state, false);
        for (const part of hull) {
          let collisions = 0;
          forEachVertex(part, (v) => {
            const radius = Math.hypot(v.x, v.y);
            if (v.z > -0.29 && v.z < 0.22 && radius > 0.5 && radius < 0.89) collisions += 1;
          });
          expect(collisions, `${part.name} ${state} ${i / 40}`).toBe(0);
        }
      }
    }
  });
});

describe('reduced motion', () => {
  it.each(STATES)('holds %s still as seconds pass', (state) => {
    const port = createPort();
    port.step(0, 0.4, state, true);
    const reference = snapshot(port);
    for (const time of [0.016, 1, 59.7, 86_400]) {
      port.step(time, 0.4, state, true);
      expect(snapshot(port)).toEqual(reference);
    }
  });

  it('keeps geometry still while the lamps still report progress', () => {
    const port = createPort();
    port.step(0, 0.1, 'opening', true);
    const still = snapshot(port, false);
    const lit = snapshot(port);
    port.step(9, 0.9, 'opening', true);
    expect(snapshot(port, false)).toEqual(still);
    expect(snapshot(port)).not.toEqual(lit);
  });

  it('does animate over time when motion is allowed', () => {
    const port = createPort();
    port.step(1, 0.5, 'transit', false);
    const early = snapshot(port);
    port.step(2, 0.5, 'transit', false);
    expect(snapshot(port)).not.toEqual(early);
  });
});

describe('render budget and shaders', () => {
  it('stays within 55 draw calls and 70k triangles in every state', () => {
    const port = createPort();
    for (const state of STATES) {
      for (const progress of SAMPLES) {
        port.step(0, progress, state, false);
        const meshes = visibleMeshes(port.root);
        const triangles = meshes.reduce((sum, mesh) => {
          const elements = mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
          return sum + (elements / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
        }, 0);
        expect(meshes.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
        expect(meshes.length).toBeLessThanOrEqual(55);
        expect(triangles).toBeLessThanOrEqual(70_000);
      }
    }
  });

  it('finds every injection point in the installed three.js standard shader', () => {
    const port = createPort();
    const structure = find(port, 'structure');
    if (!(structure instanceof THREE.Mesh)) throw new Error('Structure is not a mesh');
    const material: unknown = structure.material;
    if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error('Unexpected material');
    const source = THREE.ShaderLib.physical;
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: source.vertexShader,
      fragmentShader: source.fragmentShader,
    };
    material.onBeforeCompile(shader as never, undefined as never);
    expect(shader.vertexShader).toContain('attribute float aWear;');
    expect(shader.vertexShader).toContain('vPortPos = position;');
    expect(shader.fragmentShader).toContain('float portHash(vec3 cell)');
    expect(shader.fragmentShader).toContain('float portWear = smoothstep');
    expect(shader.fragmentShader).toContain('roughnessFactor = clamp(roughnessFactor + portOxide');
    expect(shader.fragmentShader).toContain('metalnessFactor *= (1.0 - portWear');
    expect(Object.keys(shader.uniforms).sort()).toEqual([
      'uPortIvory',
      'uPortOffset',
      'uPortOxide',
      'uPortOxideColor',
    ]);
  });
});

describe('disposal', () => {
  it('releases each geometry and material exactly once and detaches the root', () => {
    const port = createPort();
    const scene = new THREE.Scene();
    scene.add(port.root);
    const released = new Map<object, number>();
    port.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const geometry: THREE.BufferGeometry = object.geometry;
      const material: THREE.Material = object.material;
      for (const resource of [geometry, material]) {
        if (released.has(resource)) continue;
        released.set(resource, 0);
        const count = () => {
          released.set(resource, (released.get(resource) ?? 0) + 1);
        };
        if (resource instanceof THREE.BufferGeometry) resource.addEventListener('dispose', count);
        else resource.addEventListener('dispose', count);
      }
    });
    expect(released.size).toBeGreaterThan(20);

    port.dispose();
    port.dispose();
    expect([...released.values()].every((count) => count === 1)).toBe(true);
    expect(port.root.parent).toBeNull();
    expect(port.root.children).toHaveLength(0);
    expect(() => port.step(1, 0.5, 'transit', false)).not.toThrow();
  });
});
