/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { disposeWatchMarker, watchMarker, type WatchMarker, type WatchState } from './watchMarker';

const STATES: readonly WatchState[] = ['waiting', 'clear', 'held', 'posted'];
const SEEDS: readonly number[] = [0, 1, 7, 42, 0.25, -13, 987654321];

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
}

function named(root: THREE.Object3D, name: string): THREE.Object3D {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`Missing object: ${name}`);
  return object;
}

function bank(root: THREE.Object3D, name: string): THREE.InstancedMesh {
  const object = named(root, name);
  if (!(object instanceof THREE.InstancedMesh)) throw new Error(`Not instanced: ${name}`);
  return object;
}

/** Visits every rendered vertex in world space, including each instance. */
function eachVertex(root: THREE.Object3D, visit: (point: THREE.Vector3) => void): void {
  root.updateWorldMatrix(true, true);
  const point = new THREE.Vector3();
  const placement = new THREE.Matrix4();
  for (const mesh of meshes(root)) {
    const position = mesh.geometry.getAttribute('position');
    const copies = mesh instanceof THREE.InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      placement.identity();
      if (mesh instanceof THREE.InstancedMesh) mesh.getMatrixAt(copy, placement);
      placement.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i++) {
        visit(point.fromBufferAttribute(position, i).applyMatrix4(placement));
      }
    }
  }
}

function extent(root: THREE.Object3D): { radius: number; low: number; high: number } {
  let radius = 0;
  let low = Infinity;
  let high = -Infinity;
  eachVertex(root, ({ x, y, z }) => {
    radius = Math.max(radius, Math.hypot(x, z));
    low = Math.min(low, y);
    high = Math.max(high, y);
  });
  return { radius, low, high };
}

/** Everything `tick` can change, flattened for exact comparison. */
function picture({ root }: WatchMarker): number[] {
  root.updateMatrixWorld(true);
  const values: number[] = [];
  root.traverse((object) => {
    values.push(...object.matrixWorld.elements);
    if (object instanceof THREE.InstancedMesh) {
      values.push(...Array.from(object.instanceMatrix.array));
      if (object.instanceColor) values.push(...Array.from(object.instanceColor.array));
    }
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial) {
      values.push(...object.material.color.toArray());
    }
  });
  // Adding zero turns -0 into 0: the pose is the same, but toEqual objects.
  return values.map((value) => value + 0);
}

/** Brightest channel of each lamp, which ignores hue. */
function levels(root: THREE.Object3D, name: string): number[] {
  const mesh = bank(root, name);
  const colours = mesh.instanceColor;
  if (!colours) throw new Error(`No lamp colours: ${name}`);
  return Array.from({ length: mesh.count }, (_, i) =>
    Math.max(colours.getX(i), colours.getY(i), colours.getZ(i)),
  );
}

function litPips(marker: WatchMarker): number {
  return levels(marker.root, 'progress-pips').filter((level) => level > 0.3).length;
}

function finReach(marker: WatchMarker): number {
  return Math.max(...[0, 1, 2].map((k) => extent(named(marker.root, `fin-leaf-${k}`)).radius));
}

describe('watchMarker geometry', () => {
  it('stays within the draw call budget', () => {
    for (const seed of SEEDS) {
      const { root } = watchMarker(seed);
      const drawn = meshes(root);
      expect(drawn.length).toBeGreaterThan(0);
      expect(drawn.length).toBeLessThan(42);
      expect(drawn.every((mesh) => !Array.isArray(mesh.material))).toBe(true);
    }
  });

  it('fills a 1.8 footprint without leaving it or crossing the chart plane', () => {
    for (const seed of SEEDS) {
      const marker = watchMarker(seed);
      STATES.forEach((state, index) => {
        for (const progress of [0, 0.3, 0.6, 1]) {
          marker.tick(index * 3.7 + progress * 11, state, progress, false);
          const { radius, low, high } = extent(marker.root);
          expect(radius).toBeLessThanOrEqual(0.9 + 1e-5);
          expect(radius).toBeGreaterThan(0.899);
          expect(low).toBeGreaterThanOrEqual(0);
          expect(high).toBeLessThan(1.05);
        }
      });
    }
  });

  it('floats its datum 0.5 above the chart with the keel clear of it', () => {
    const marker = watchMarker(3);
    marker.tick(12, 'posted', 1, true);
    const body = named(marker.root, 'watch-marker-body');
    expect(body.position.y).toBe(0.5);
    for (let seconds = 0; seconds < 40; seconds += 2.3) {
      marker.tick(seconds, 'waiting', 0.5, false);
      expect(Math.abs(body.position.y - 0.5)).toBeLessThan(0.02);
      expect(extent(body).low).toBeGreaterThan(0.1);
    }
  });

  it('has finite unit normals that agree with the triangle winding', () => {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const n = new THREE.Vector3();
    let checked = 0;
    for (const mesh of meshes(watchMarker(5).root)) {
      const { geometry } = mesh;
      if (!geometry.hasAttribute('normal')) continue;
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const position = flat.getAttribute('position');
      const normal = flat.getAttribute('normal');
      let worstAgreement = 1;
      let worstLength = 0;
      for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1).sub(a);
        c.fromBufferAttribute(position, i + 2).sub(a);
        b.cross(c);
        n.fromBufferAttribute(normal, i);
        worstLength = Math.max(worstLength, Math.abs(n.length() - 1));
        if (b.length() < 1e-12) continue;
        worstAgreement = Math.min(worstAgreement, b.normalize().dot(n));
        checked++;
      }
      expect(worstLength, mesh.name).toBeLessThan(1e-4);
      expect(worstAgreement, mesh.name).toBeGreaterThan(0.5);
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('points its heading along +Z', () => {
    const chevrons = bank(watchMarker(9).root, 'heading-chevrons');
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    let previous = 0;
    for (let i = 0; i < chevrons.count; i++) {
      chevrons.getMatrixAt(i, matrix);
      at.setFromMatrixPosition(matrix);
      expect(at.x).toBeCloseTo(0);
      expect(at.z).toBeGreaterThan(previous);
      previous = at.z;
    }
  });

  it('unfolds its fins from a compact stow, and keeps them spread when reduced', () => {
    for (const seed of SEEDS) {
      const marker = watchMarker(seed);
      marker.tick(0, 'waiting', 0, false);
      expect(finReach(marker)).toBeLessThan(0.46);
      marker.tick(0, 'waiting', 1, false);
      expect(finReach(marker)).toBeGreaterThan(0.84);
      marker.tick(0, 'waiting', 0, true);
      expect(finReach(marker)).toBeGreaterThan(0.84);
    }
  });
});

describe('watchMarker seeds', () => {
  it('rebuilds the same marker from the same seed', () => {
    for (const seed of SEEDS) {
      expect(picture(watchMarker(seed))).toEqual(picture(watchMarker(seed)));
    }
  });

  it('varies between seeds, fractional ones included', () => {
    const pictures = SEEDS.map((seed) => JSON.stringify(picture(watchMarker(seed))));
    expect(new Set(pictures).size).toBe(SEEDS.length);
  });

  it('accepts a non-finite seed', () => {
    expect(picture(watchMarker(Number.NaN)).every(Number.isFinite)).toBe(true);
  });
});

describe('watchMarker time', () => {
  it('gives the same picture whatever came before', () => {
    const travelled = watchMarker(11);
    travelled.tick(500, 'held', 1, false);
    travelled.tick(-40, 'posted', 0.2, true);
    travelled.tick(3.1, 'clear', 0.9, false);
    for (const state of STATES) {
      for (const reduced of [false, true]) {
        const fresh = watchMarker(11);
        fresh.tick(73.25, state, 0.4, reduced);
        travelled.tick(73.25, state, 0.4, reduced);
        expect(picture(travelled)).toEqual(picture(fresh));
      }
    }
  });

  it('holds still when time is frozen and skips redundant fin uploads', () => {
    const marker = watchMarker(2);
    marker.tick(8, 'clear', 0.7, false);
    const before = picture(marker);
    const uploads = bank(marker.root, 'fin-leaf-0').instanceMatrix.version;
    for (let i = 0; i < 5; i++) marker.tick(8, 'clear', 0.7, false);
    expect(picture(marker)).toEqual(before);
    expect(bank(marker.root, 'fin-leaf-0').instanceMatrix.version).toBe(uploads);
  });

  it('moves with time in every state', () => {
    const marker = watchMarker(2);
    for (const state of STATES) {
      marker.tick(8, state, 1, false);
      const before = picture(marker);
      marker.tick(8.6, state, 1, false);
      expect(picture(marker)).not.toEqual(before);
    }
  });

  it('stays finite for extreme or invalid input', () => {
    const marker = watchMarker(4);
    for (const seconds of [-1e6, 1e12, Number.NaN, Infinity]) {
      for (const progress of [-3, 9, Number.NaN, Infinity]) {
        marker.tick(seconds, 'waiting', progress, false);
        expect(picture(marker).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('keeps its buffers from one frame to the next', () => {
    const marker = watchMarker(6);
    const buffers = (): unknown[] =>
      meshes(marker.root).flatMap((mesh) =>
        mesh instanceof THREE.InstancedMesh
          ? [mesh.instanceMatrix.array, mesh.instanceColor?.array ?? null]
          : [],
      );
    const before = buffers();
    for (let i = 0; i < 20; i++) marker.tick(i / 3, 'waiting', i / 20, false);
    const after = buffers();
    expect(after).toHaveLength(before.length);
    expect(after.every((buffer, i) => buffer === before[i])).toBe(true);
  });
});

describe('watchMarker legibility', () => {
  it('ignores time under reduced motion', () => {
    const marker = watchMarker(8);
    for (const state of STATES) {
      marker.tick(0, state, 0.5, true);
      const before = picture(marker);
      marker.tick(1234.5, state, 0.5, true);
      expect(picture(marker)).toEqual(before);
    }
  });

  it('gives each state its own lamp pattern, without relying on hue', () => {
    const expected: Record<WatchState, string> = {
      waiting: '100|0',
      clear: '111|0',
      held: '000|1',
      posted: '111|1',
    };
    const marker = watchMarker(8);
    const lit = (name: string): string =>
      levels(marker.root, name)
        .map((level) => (level > 0.25 ? '1' : '0'))
        .join('');
    for (const state of STATES) {
      for (const reduced of [false, true]) {
        for (const seconds of [0, 0.7, 1.9]) {
          marker.tick(seconds, state, 1, reduced);
          expect(`${lit('heading-chevrons')}|${lit('heading-stop-bar')}`).toBe(expected[state]);
        }
      }
    }
  });

  it('fills the gauge in proportion to progress', () => {
    const marker = watchMarker(8);
    for (const reduced of [false, true]) {
      const counts = [-1, 0, 0.25, 0.5, 1, 4].map((progress) => {
        marker.tick(5, 'waiting', progress, reduced);
        return litPips(marker);
      });
      expect(counts).toEqual([0, 0, 10, 20, 40, 40]);
    }
  });

  it('never flashes more than three times in any second', () => {
    const marker = watchMarker(8);
    const rate = 60;
    for (const state of STATES) {
      for (const name of ['beacons', 'heading-chevrons']) {
        const rises: number[] = [];
        let wasLit = true;
        for (let frame = 0; frame < rate * 20; frame++) {
          marker.tick(frame / rate, state, 1, false);
          const isLit = (levels(marker.root, name)[0] ?? 0) > 0.5;
          if (isLit && !wasLit) rises.push(frame);
          wasLit = isLit;
        }
        for (const start of rises) {
          const within = rises.filter((frame) => frame >= start && frame < start + rate);
          expect(within.length).toBeLessThanOrEqual(3);
        }
      }
    }
  });
});

describe('disposeWatchMarker', () => {
  it('releases every resource, detaches the root and spares siblings', () => {
    type Disposable = THREE.EventDispatcher<{ dispose: object }>;
    const scene = new THREE.Scene();
    const marker = watchMarker(1);
    const sibling = watchMarker(1);
    scene.add(marker.root, sibling.root);

    const collect = (root: THREE.Object3D): Set<Disposable> => {
      const resources = new Set<Disposable>();
      const keep = (resource: unknown): void => {
        resources.add(resource as Disposable);
      };
      for (const mesh of meshes(root)) {
        keep(mesh.geometry);
        keep(mesh.material);
        if (mesh instanceof THREE.InstancedMesh) keep(mesh);
        if (mesh.material instanceof THREE.MeshStandardMaterial && mesh.material.map) {
          keep(mesh.material.map);
        }
      }
      return resources;
    };

    const released = new Set<unknown>();
    const mine = collect(marker.root);
    const others = collect(sibling.root);
    for (const resource of [...mine, ...others]) {
      resource.addEventListener('dispose', () => {
        released.add(resource);
      });
    }

    disposeWatchMarker(marker.root);

    expect([...mine].every((resource) => released.has(resource))).toBe(true);
    expect([...others].some((resource) => released.has(resource))).toBe(false);
    expect(marker.root.parent).toBeNull();
    expect(sibling.root.parent).toBe(scene);
  });
});
