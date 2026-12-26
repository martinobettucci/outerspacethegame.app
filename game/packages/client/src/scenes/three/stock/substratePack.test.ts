/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { substratePack } from './substratePack';
import type { SubstratePack, SubstrateVariant } from './substratePack';

const VARIANTS = ['carbon', 'silicon', 'lithium'] as const;
const CAPACITY: Record<SubstrateVariant, number> = { carbon: 10, silicon: 14, lithium: 10 };
const MOVERS = [
  'level', 'needle', 'rotor', 'link-front', 'link-rear', 'carriage', 'spring', 'shoe', 'diaphragm',
] as const;

/** Mechanical dimensions, restated here so the module cannot drift unnoticed. */
const GAP = 0.045;
const SQUEEZE = 0.035;
const SHOE_DEPTH = 0.03;
const SPRING_FREE = 0.075;
const LINK = 0.36;
const PERIOD = 6;
const HOLD = 3.3;

const opened: SubstratePack[] = [];

function open(variant: SubstrateVariant = 'carbon', seed = 7): SubstratePack {
  const pack = substratePack(seed, variant);
  opened.push(pack);
  return pack;
}

afterEach(() => {
  for (const pack of opened.splice(0)) pack.dispose();
});

function find(pack: SubstratePack, name: string): Object3D {
  const found = pack.group.getObjectByName(name);
  if (!found) throw new Error(`missing part: ${name}`);
  return found;
}

function loadOf(pack: SubstratePack): InstancedMesh {
  const load = find(pack, 'load');
  if (!(load instanceof InstancedMesh)) throw new Error('the load must be instanced');
  return load;
}

function meshesOf(pack: SubstratePack): Mesh[] {
  const meshes: Mesh[] = [];
  pack.group.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function materialOf(mesh: Mesh): Material {
  if (Array.isArray(mesh.material)) throw new Error('one material per mesh expected');
  return mesh.material;
}

/** Every value a tick may change. */
function pose(pack: SubstratePack): number[] {
  const values = [loadOf(pack).count];
  for (const name of MOVERS) {
    const { position, rotation, scale } = find(pack, name);
    values.push(position.x, position.y, position.z, rotation.x, rotation.y, rotation.z, scale.x, scale.y, scale.z);
  }
  return values;
}

/** Exact bounds from every transformed vertex, visible instances only. */
function extentOf(root: Object3D): Box3 {
  const bounds = new Box3();
  const point = new Vector3();
  const matrix = new Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const mesh: Mesh = object;
    const positions = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) matrix.multiply(new Matrix4().fromArray(mesh.instanceMatrix.array, copy * 16));
      for (let i = 0; i < positions.count; i += 1) {
        bounds.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(matrix));
      }
    }
  });
  return bounds;
}

/** Quantities read back from the parts, not from the module's internals. */
function rigOf(pack: SubstratePack) {
  const shoe = find(pack, 'shoe');
  const wall = find(pack, 'diaphragm');
  return {
    clearance: shoe.position.x - wall.position.x,
    springLength: find(pack, 'spring').scale.x * SPRING_FREE,
    wallX: wall.position.x,
    needle: find(pack, 'needle').rotation.z,
    rotor: find(pack, 'rotor').rotation.z,
    carriageX: find(pack, 'carriage').position.x,
  };
}

describe.each(VARIANTS)('substratePack: %s', (variant) => {
  it('stays inside its envelope and on the ground in every phase', () => {
    const pack = open(variant);
    for (const activity of [0, 0.1, 1]) {
      for (const seconds of [0, 1.6, HOLD, 5.1]) {
        pack.tick(seconds, 1, activity, false);
        const { min, max } = extentOf(pack.group);
        expect(min.y).toBeCloseTo(0, 5);
        expect(max.y).toBeLessThanOrEqual(1.29);
        expect(min.x).toBeGreaterThanOrEqual(-0.58);
        expect(max.x).toBeLessThanOrEqual(0.58);
        expect(min.z).toBeGreaterThanOrEqual(-0.47);
        expect(max.z).toBeLessThanOrEqual(0.47);
      }
    }
  });

  it('keeps the full load inside the cassette, above its floor', () => {
    for (const seed of [0, 1, 99]) {
      const pack = open(variant, seed);
      pack.tick(0, 1, 0, false);
      const { min, max } = extentOf(loadOf(pack));
      expect(min.x).toBeGreaterThan(-0.46);
      expect(max.x).toBeLessThan(0.22);
      expect(min.y).toBeGreaterThanOrEqual(0.226 - 1e-6);
      expect(max.y).toBeLessThan(1.06);
      expect(min.z).toBeGreaterThan(-0.285);
      expect(max.z).toBeLessThan(0.28);
    }
  });

  it('respects the draw budget with opaque, unlit-free PBR materials', () => {
    const pack = open(variant);
    pack.tick(HOLD, 1, 1, false);
    const meshes = meshesOf(pack);
    expect(meshes.length).toBeLessThanOrEqual(18);
    for (const mesh of meshes) {
      const material = materialOf(mesh);
      if (!(material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not PBR`);
      expect(material.transparent).toBe(false);
      expect(material.emissive.getHex()).toBe(0);
      expect(material.map).toBeNull();
      expect(material.roughness).toBeGreaterThan(0.1);
      expect(material.roughness).toBeLessThan(1);
      if (material instanceof MeshPhysicalMaterial) expect(material.transmission).toBe(0);
    }
  });

  it('builds finite, complete vertex data', () => {
    let vertices = 0;
    for (const mesh of meshesOf(open(variant))) {
      const count = mesh.geometry.getAttribute('position').count;
      vertices += count;
      for (const name of ['position', 'normal', 'color']) {
        const attribute = mesh.geometry.getAttribute(name);
        expect(attribute.count).toBe(count);
        expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true);
      }
    }
    expect(vertices).toBeLessThan(120_000);
  });

  it('never shows partial stock as empty or full', () => {
    const pack = open(variant);
    const capacity = CAPACITY[variant];
    const shown = (fill: number): number => {
      pack.tick(0, fill, 0, false);
      return loadOf(pack).count;
    };
    expect(shown(0)).toBe(0);
    expect(shown(0.001)).toBe(1);
    expect(shown(0.5)).toBe(capacity / 2);
    expect(shown(0.999)).toBe(capacity - 1);
    expect(shown(1)).toBe(capacity);
    let previous = 0;
    for (let k = 0; k <= 200; k += 1) {
      const count = shown(k / 200);
      expect(count).toBeGreaterThanOrEqual(previous);
      previous = count;
    }
  });

  it('is deterministic per seed and varies between seeds', () => {
    const snapshot = (seed: number): number[] => {
      const load = loadOf(open(variant, seed));
      return [...Array.from(load.instanceMatrix.array), ...Array.from(load.instanceColor?.array ?? [])];
    };
    const reference = snapshot(42);
    expect(snapshot(42)).toEqual(reference);
    expect(snapshot(43)).not.toEqual(reference);
    expect(snapshot(42.5)).not.toEqual(reference);
  });
});

describe('load silhouettes', () => {
  it('gives each variant its own proportions', () => {
    const sizeOf = (variant: SubstrateVariant): Vector3 => {
      const { geometry } = loadOf(open(variant));
      return new Box3().setFromBufferAttribute(geometry.getAttribute('position') as never).getSize(new Vector3());
    };
    const carbon = sizeOf('carbon');
    const silicon = sizeOf('silicon');
    const lithium = sizeOf('lithium');
    // Hexagon on a vertex: taller than wide by 2 / sqrt(3), extruded in depth.
    expect(carbon.y / carbon.x).toBeCloseTo(2 / Math.sqrt(3), 3);
    expect(carbon.z).toBeGreaterThan(carbon.y * 1.5);
    // Thin disc, slightly shortened in depth by its orientation flat.
    expect(silicon.y).toBeLessThan(silicon.x * 0.04);
    expect(silicon.z).toBeLessThan(silicon.x);
    expect(silicon.z).toBeGreaterThan(silicon.x * 0.95);
    // Squat box.
    expect(lithium.x / lithium.y).toBeGreaterThan(1.8);
    expect(lithium.z).toBeGreaterThan(lithium.x * 1.5);
  });
});

describe('pressure test sequence', () => {
  it('approaches, touches, compresses, holds, releases and retracts', () => {
    const pack = open();
    const at = (seconds: number) => {
      pack.tick(seconds, 0.5, 1, false);
      return rigOf(pack);
    };

    const parked = at(0);
    expect(parked.clearance).toBeCloseTo(GAP, 9);
    expect(parked.springLength).toBeCloseTo(SPRING_FREE, 9);
    expect(parked.rotor).toBeCloseTo(0, 9);

    const approaching = at(1);
    expect(approaching.clearance).toBeGreaterThan(0.005);
    expect(approaching.clearance).toBeLessThan(GAP - 0.005);
    expect(approaching.springLength).toBeCloseTo(SPRING_FREE, 9);
    expect(approaching.needle).toBeCloseTo(parked.needle, 9);
    expect(approaching.rotor).toBeGreaterThan(1);

    const touching = at(1.6);
    expect(touching.clearance).toBeCloseTo(0, 9);
    expect(touching.springLength).toBeCloseTo(SPRING_FREE, 9);
    expect(touching.wallX).toBeCloseTo(parked.wallX, 9);

    const pressing = at(2.1);
    const held = at(HOLD);
    expect(pressing.clearance).toBeCloseTo(0, 9);
    expect(pressing.springLength).toBeLessThan(SPRING_FREE - 0.005);
    expect(held.springLength).toBeLessThan(pressing.springLength - 0.005);
    expect(held.clearance).toBeCloseTo(0, 9);
    expect(held.wallX).toBeLessThan(parked.wallX - 0.004);
    expect(held.needle).toBeLessThan(pressing.needle);
    expect(pressing.needle).toBeLessThan(parked.needle);
    // A sealed cassette does not leak: the reading is flat during the hold.
    expect(at(2.7)).toEqual(held);
    expect(at(3.9)).toEqual(held);

    const released = at(4.6);
    expect(released.clearance).toBeCloseTo(0, 9);
    expect(released.springLength).toBeCloseTo(SPRING_FREE, 9);
    expect(at(5.1).clearance).toBeGreaterThan(0.005);
    const parkedAgain = at(5.8);
    expect(parkedAgain.clearance).toBeCloseTo(GAP, 9);
    expect(parkedAgain.rotor).toBeCloseTo(0, 9);
  });

  it('keeps the mechanism assembled at every instant and drive level', () => {
    const pack = open();
    const shoe = find(pack, 'shoe').position;
    const carriage = find(pack, 'carriage').position;
    const spring = find(pack, 'spring').position;
    for (const activity of [0, 0.08, 0.15, 0.5, 1]) {
      for (let seconds = 0; seconds < PERIOD; seconds += 0.1) {
        pack.tick(seconds, 1, activity, false);
        const rig = rigOf(pack);
        // The shoe never enters the wall, and the coil fills shoe to carriage.
        expect(rig.clearance).toBeGreaterThanOrEqual(-1e-12);
        expect(carriage.x - shoe.x - SHOE_DEPTH).toBeCloseTo(rig.springLength, 9);
        expect(spring.x).toBeCloseTo(shoe.x + SHOE_DEPTH, 9);
        expect(spring.y).toBe(carriage.y);
        expect(shoe.y).toBe(carriage.y);
        // The upper pin of each link stays in its bore in the carriage.
        for (const [name, bore] of [['link-front', 0.02], ['link-rear', 0.08]] as const) {
          const link = find(pack, name);
          expect(link.position.x - LINK * Math.sin(link.rotation.z)).toBeCloseTo(carriage.x + bore, 9);
          expect(link.position.y + LINK * Math.cos(link.rotation.z)).toBeCloseTo(carriage.y, 9);
        }
      }
    }
  });

  it('scales the stroke with activity, from parked to full load', () => {
    const pack = open();
    const at = (activity: number) => {
      pack.tick(HOLD, 0, activity, false);
      return rigOf(pack);
    };
    const idle = at(0);
    expect(idle.clearance).toBeCloseTo(GAP, 9);
    expect(at(0.05).clearance).toBeGreaterThan(0);
    expect(at(0.15).clearance).toBeCloseTo(0, 9);
    const half = at(0.5);
    const full = at(1);
    expect(idle.carriageX - full.carriageX).toBeCloseTo(GAP + SQUEEZE, 9);
    expect((idle.needle - half.needle) / (idle.needle - full.needle)).toBeCloseTo(0.5, 9);
    let previous = idle.carriageX;
    for (let k = 1; k <= 100; k += 1) {
      const { carriageX } = at(k / 100);
      expect(carriageX).toBeLessThan(previous);
      expect(previous - carriageX).toBeLessThan(0.01);
      previous = carriageX;
    }
  });

  it('stands still at any time when idle', () => {
    const pack = open();
    pack.tick(0, 0.4, 0, false);
    const idle = pose(pack);
    for (const seconds of [1, 2.2, HOLD, 5]) {
      pack.tick(seconds, 0.4, 0, false);
      expect(pose(pack)).toEqual(idle);
    }
  });
});

describe('time and level', () => {
  it('depends on absolute time only, whatever the order of seeks', () => {
    const times = [0, 0.9, 1.6, 2.3, HOLD, 4.3, 5.2];
    const forward = open();
    const reference = times.map((seconds) => {
      forward.tick(seconds, 0.7, 0.8, false);
      return pose(forward);
    });
    const shuffled = open();
    for (const index of [4, 1, 6, 0, 4, 3, 5, 2, 1]) {
      shuffled.tick(times[index] ?? 0, 0.7, 0.8, false);
      shuffled.tick(times[index] ?? 0, 0.7, 0.8, false);
      expect(pose(shuffled)).toEqual(reference[index]);
    }
  });

  it('repeats every period, including before zero', () => {
    const pack = open();
    const at = (seconds: number): number[] => {
      pack.tick(seconds, 1, 1, false);
      return pose(pack);
    };
    const reference = at(2.25);
    expect(at(2.25 + PERIOD)).toEqual(reference);
    expect(at(2.25 + PERIOD * 1000)).toEqual(reference);
    expect(at(2.25 - PERIOD * 3)).toEqual(reference);
  });

  it('moves without jumps at 240 Hz, across the loop point too', () => {
    const pack = open();
    const shoe = find(pack, 'shoe').position;
    const carriage = find(pack, 'carriage').position;
    pack.tick(0, 1, 1, false);
    let [shoeX, carriageX] = [shoe.x, carriage.x];
    for (let frame = 1; frame <= PERIOD * 240 + 240; frame += 1) {
      pack.tick(frame / 240, 1, 1, false);
      expect(Math.abs(shoe.x - shoeX)).toBeLessThan(0.001);
      expect(Math.abs(carriage.x - carriageX)).toBeLessThan(0.001);
      [shoeX, carriageX] = [shoe.x, carriage.x];
    }
  });

  it('carries the exact fill on the level slider', () => {
    const pack = open();
    const heightAt = (fill: number): number => {
      pack.tick(0, fill, 0, false);
      return find(pack, 'level').position.y;
    };
    const low = heightAt(0);
    const high = heightAt(1);
    expect(high - low).toBeGreaterThan(0.6);
    expect((heightAt(0.37) - low) / (high - low)).toBeCloseTo(0.37, 9);
  });
});

describe('reduced motion', () => {
  it('holds one pose whatever the time, and it is the pressed pose', () => {
    const pack = open('silicon');
    pack.tick(HOLD, 0.6, 0.8, false);
    const pressed = pose(pack);
    for (const seconds of [0, 1, 2.1, 5, 1e6, Number.NaN]) {
      pack.tick(seconds, 0.6, 0.8, true);
      expect(pose(pack)).toEqual(pressed);
    }
  });

  it('still reports fill and activity', () => {
    const pack = open('lithium');
    pack.tick(0, 0.2, 0, true);
    const idle = rigOf(pack);
    expect(idle.clearance).toBeCloseTo(GAP, 9);
    expect(loadOf(pack).count).toBe(2);
    pack.tick(0, 0.9, 1, true);
    expect(rigOf(pack).needle).toBeLessThan(idle.needle - 4);
    expect(loadOf(pack).count).toBe(9);
  });
});

describe('invalid input', () => {
  it('clamps levels and ignores a broken clock', () => {
    const pack = open();
    const at = (seconds: number, fill: number, activity: number): number[] => {
      pack.tick(seconds, fill, activity, false);
      const values = pose(pack);
      expect(values.every(Number.isFinite)).toBe(true);
      return values;
    };
    expect(at(HOLD, 9, Number.POSITIVE_INFINITY)).toEqual(at(HOLD, 1, 1));
    expect(at(HOLD, -4, Number.NEGATIVE_INFINITY)).toEqual(at(HOLD, 0, 0));
    expect(at(HOLD, Number.NaN, Number.NaN)).toEqual(at(HOLD, 0, 0));
    for (const broken of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(at(broken, 0.5, 1)).toEqual(at(0, 0.5, 1));
    }
    at(Number.MAX_VALUE, 0.5, 1);
    at(-Number.MAX_VALUE, 0.5, 1);
  });

  it('accepts any seed', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -12.75, 0, 1e300]) {
      const { instanceMatrix } = loadOf(open('lithium', seed));
      expect(Array.from(instanceMatrix.array).every(Number.isFinite)).toBe(true);
    }
  });

  it('refuses an unknown variant instead of drawing the wrong stock', () => {
    expect(() => substratePack(1, 'helium' as SubstrateVariant)).toThrow(RangeError);
  });
});

describe('resources', () => {
  /** Counts dispose events per owned resource. */
  function watch(pack: SubstratePack): Map<BufferGeometry | Material | InstancedMesh, number> {
    const calls = new Map<BufferGeometry | Material | InstancedMesh, number>();
    const load = loadOf(pack);
    calls.set(load, 0);
    load.addEventListener('dispose', () => calls.set(load, (calls.get(load) ?? 0) + 1));
    for (const mesh of meshesOf(pack)) {
      const { geometry } = mesh;
      if (!calls.has(geometry)) {
        calls.set(geometry, 0);
        geometry.addEventListener('dispose', () => calls.set(geometry, (calls.get(geometry) ?? 0) + 1));
      }
      const material = materialOf(mesh);
      if (!calls.has(material)) {
        calls.set(material, 0);
        material.addEventListener('dispose', () => calls.set(material, (calls.get(material) ?? 0) + 1));
      }
    }
    return calls;
  }

  it('is posed before the first tick', () => {
    const pack = open();
    expect(loadOf(pack).count).toBe(0);
    expect(rigOf(pack).clearance).toBeCloseTo(GAP, 9);
  });

  it('keeps the same objects and buffers, with no upload, while ticking', () => {
    const pack = open('silicon');
    const inventory = (): unknown[] => {
      const load = loadOf(pack);
      const items: unknown[] = [load.instanceMatrix.array, load.instanceMatrix.version, load.instanceColor?.version];
      for (const mesh of meshesOf(pack)) {
        items.push(mesh, mesh.geometry, mesh.material, materialOf(mesh).version);
        for (const name of ['position', 'normal', 'color']) {
          const attribute = mesh.geometry.getAttribute(name);
          if ('version' in attribute) items.push(attribute.array, attribute.version);
        }
      }
      return items;
    };
    const before = inventory();
    for (let frame = 0; frame < 2000; frame += 1) {
      pack.tick(frame / 60, (frame % 101) / 100, (frame % 53) / 52, frame % 7 === 0);
    }
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, index) => Object.is(item, before[index]))).toBe(true);
  });

  it('releases each owned resource exactly once', () => {
    const pack = open();
    const calls = watch(pack);
    expect(calls.size).toBeGreaterThan(10);
    pack.dispose();
    pack.dispose();
    expect([...calls.values()].every((count) => count === 1)).toBe(true);
  });

  it('leaves the host scene, foreign children and other packs alone', () => {
    const scene = new Group();
    const pack = open();
    const neighbour = open();
    scene.add(pack.group, neighbour.group);
    const foreign = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    let foreignDisposals = 0;
    foreign.geometry.addEventListener('dispose', () => { foreignDisposals += 1; });
    foreign.material.addEventListener('dispose', () => { foreignDisposals += 1; });
    pack.group.add(foreign);
    const neighbourCalls = watch(neighbour);

    pack.dispose();

    expect(pack.group.parent).toBe(scene);
    expect(pack.group.visible).toBe(false);
    expect(foreign.parent).toBe(pack.group);
    expect(foreignDisposals).toBe(0);
    expect([...neighbourCalls.values()].every((count) => count === 0)).toBe(true);
    expect(neighbour.group.visible).toBe(true);
    foreign.geometry.dispose();
    foreign.material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const pack = open();
    pack.tick(HOLD, 0.5, 1, false);
    const last = pose(pack);
    pack.dispose();
    pack.tick(0, 1, 0, false);
    expect(pose(pack)).toEqual(last);
  });
});
