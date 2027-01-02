/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  type BufferGeometry,
  Group,
  InstancedMesh,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Raycaster,
  Vector3,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WATER_DEWAR_STACK_PITCH, waterDewar, type WaterDewar } from './waterDewar';

const STATIC_PARTS = ['cage', 'insulation', 'steel', 'ceramic', 'seals'] as const;
const COLUMN_Z = 0.36;
const GLASS_RADIUS = 0.0815;
/** Rim of the meniscus above its origin, plus its largest bob. */
const SURFACE_TOLERANCE = 0.005;

interface BubblePose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

const created: WaterDewar[] = [];

function make(seed = 7): WaterDewar {
  const dewar = waterDewar(seed);
  created.push(dewar);
  return dewar;
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const dewar of created.splice(0)) dewar.dispose();
});

function part(dewar: WaterDewar, name: string): Mesh {
  const found = dewar.group.getObjectByName(`water-dewar:${name}`);
  if (!(found instanceof Mesh)) throw new Error(`Missing part: ${name}`);
  return found;
}

function bubbleMesh(dewar: WaterDewar): InstancedMesh {
  const found = part(dewar, 'bubbles');
  if (!(found instanceof InstancedMesh)) throw new Error('Bubbles are not instanced');
  return found;
}

function meshesOf(dewar: WaterDewar): Mesh[] {
  const meshes: Mesh[] = [];
  dewar.group.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function materialOf(mesh: Mesh): Material {
  const { material } = mesh;
  if (Array.isArray(material)) throw new Error(`${mesh.name} uses several materials`);
  return material;
}

function surfaceOf(dewar: WaterDewar): number {
  return part(dewar, 'meniscus').position.y;
}

function bubblesOf(dewar: WaterDewar): BubblePose[] {
  const mesh = bubbleMesh(dewar);
  if (!mesh.visible) return [];
  const matrices = mesh.instanceMatrix;
  return Array.from({ length: mesh.count }, (_, i) => ({
    radius: matrices.getX(i),
    x: matrices.array[i * 16 + 12] ?? Number.NaN,
    y: matrices.array[i * 16 + 13] ?? Number.NaN,
    z: matrices.array[i * 16 + 14] ?? Number.NaN,
  }));
}

function highest(bubbles: readonly BubblePose[]): number {
  return bubbles.reduce((top, bubble) => Math.max(top, bubble.y), Number.NEGATIVE_INFINITY);
}

/** Everything tick() is allowed to change, as plain numbers. */
function snapshot(dewar: WaterDewar): number[] {
  const water = part(dewar, 'water');
  const meniscus = part(dewar, 'meniscus');
  const bubbles = bubbleMesh(dewar);
  return [
    Number(water.visible),
    water.scale.y,
    Number(meniscus.visible),
    meniscus.position.y,
    meniscus.rotation.x,
    meniscus.rotation.z,
    Number(bubbles.visible),
    bubbles.count,
    ...Array.from(bubbles.instanceMatrix.array).slice(0, bubbles.count * 16),
  ];
}

function expectClose(actual: readonly number[], expected: readonly number[], tolerance: number): void {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => {
    expect(Math.abs(value - (expected[i] ?? Number.NaN))).toBeLessThanOrEqual(tolerance);
  });
}

/** Calls tick() at a fixed rate over ]from, to]. */
function run(
  dewar: WaterDewar,
  from: number,
  to: number,
  rate: number,
  fill: number,
  activity: number,
  each?: () => void,
): void {
  const frames = Math.round((to - from) * rate);
  for (let i = 1; i <= frames; i += 1) {
    dewar.tick(from + i / rate, fill, activity, false);
    each?.();
  }
}

function eachVertex(geometry: BufferGeometry, visit: (x: number, y: number, z: number) => void): void {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) visit(position.getX(i), position.getY(i), position.getZ(i));
}

describe('waterDewar geometry', () => {
  it('fills the specified envelope, standing on the ground', () => {
    const dewar = make();
    dewar.tick(0, 1, 1, false);
    const box = new Box3().setFromObject(dewar.group);
    expect(box.min.x).toBeCloseTo(-0.45, 5);
    expect(box.max.x).toBeCloseTo(0.45, 5);
    expect(box.min.z).toBeCloseTo(-0.45, 5);
    expect(box.max.z).toBeCloseTo(0.45, 5);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeCloseTo(1.07, 5);
  });

  it('stays within sixteen draws and a modest triangle count', () => {
    const dewar = make();
    run(dewar, 0, 5, 60, 1, 1);
    const meshes = meshesOf(dewar);
    expect(meshes.filter((mesh) => mesh.visible)).toHaveLength(9);
    expect(meshes.length).toBeLessThanOrEqual(16);

    let objects = 0;
    dewar.group.traverse(() => {
      objects += 1;
    });
    expect(objects).toBe(meshes.length + 1); // no sprite, light, line or helper

    let triangles = 0;
    for (const mesh of meshes) {
      const perInstance = (mesh.geometry.getIndex()?.count ?? 0) / 3;
      triangles += perInstance * (mesh instanceof InstancedMesh ? mesh.instanceMatrix.count : 1);
    }
    expect(triangles).toBeGreaterThan(1000);
    expect(triangles).toBeLessThan(20000);
  });

  it('is made of sound faces: finite, unit normals, outward winding', () => {
    const dewar = make();
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const normal = new Vector3();
    for (const { geometry, name } of meshesOf(dewar)) {
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (index === null) throw new Error(`${name} is not indexed`);

      let badVertices = 0;
      for (let i = 0; i < position.count; i += 1) {
        a.fromBufferAttribute(position, i);
        normal.fromBufferAttribute(normals, i);
        const finite = Number.isFinite(a.x + a.y + a.z);
        if (!finite || !(Math.abs(normal.length() - 1) < 1e-4)) badVertices += 1;
      }
      expect(badVertices, `${name}: vertices`).toBe(0);

      let badFaces = 0;
      for (let i = 0; i < index.count; i += 3) {
        const first = index.getX(i);
        a.fromBufferAttribute(position, first);
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        const face = b.cross(c);
        if (face.length() < 1e-9) continue;
        normal.fromBufferAttribute(normals, first);
        if (face.dot(normal) <= 0) badFaces += 1;
      }
      expect(badFaces, `${name}: winding`).toBe(0);
    }
  });

  it('uses PBR materials with a single, non depth-writing transparent layer', () => {
    const dewar = make();
    const materials = meshesOf(dewar).map(materialOf);
    for (const material of materials) {
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      if (material instanceof MeshStandardMaterial) expect(material.map).toBeNull();
    }
    expect(materials.filter((material) => material.transparent)).toEqual([
      materialOf(part(dewar, 'glass')),
    ]);
    expect(materialOf(part(dewar, 'glass')).depthWrite).toBe(false);
  });

  it('shows water below the level and the dark liner above it, seen from +Z', () => {
    const dewar = make();
    dewar.tick(0, 0.5, 0, true);
    dewar.group.updateMatrixWorld(true);
    const opaque = meshesOf(dewar).filter((mesh) => mesh.visible && !materialOf(mesh).transparent);
    const seenAt = (y: number): string | undefined =>
      new Raycaster(new Vector3(0.011, y, 2), new Vector3(0, 0, -1)).intersectObjects(opaque, false)[0]
        ?.object.name;
    expect(seenAt(0.25)).toBe('water-dewar:water');
    expect(seenAt(0.4)).toBe('water-dewar:water');
    expect(seenAt(0.55)).toBe('water-dewar:seals');
    expect(seenAt(0.7)).toBe('water-dewar:seals');
  });

  it('stacks: hooks fit the hollow feet and the bodies do not collide', () => {
    const dewar = make();
    const offAxis = (value: number): number => Math.abs(Math.abs(value) - 0.38);

    let hookReach = 0;
    let hookTop = 0;
    eachVertex(part(dewar, 'steel').geometry, (x, y, z) => {
      if (y < WATER_DEWAR_STACK_PITCH + 0.001 || Math.min(Math.abs(x), Math.abs(z)) < 0.3) return;
      hookReach = Math.max(hookReach, offAxis(x), offAxis(z));
      hookTop = Math.max(hookTop, y);
    });
    let pocket = Number.POSITIVE_INFINITY;
    eachVertex(part(dewar, 'cage').geometry, (x, y, z) => {
      if (y > 0.11 || Math.min(Math.abs(x), Math.abs(z)) < 0.3) return;
      pocket = Math.min(pocket, Math.max(offAxis(x), offAxis(z)));
    });
    expect(hookTop).toBeCloseTo(1.07, 5);
    expect(hookReach).toBeGreaterThan(0);
    expect(hookReach).toBeLessThan(pocket);

    let top = 0;
    let bottom = Number.POSITIVE_INFINITY;
    for (const name of STATIC_PARTS) {
      eachVertex(part(dewar, name).geometry, (x, y, z) => {
        const near = Math.min(Math.abs(x), Math.abs(z));
        const far = Math.max(Math.abs(x), Math.abs(z));
        if (near >= 0.3 || far >= 0.355) return;
        top = Math.max(top, y);
        bottom = Math.min(bottom, y);
      });
    }
    expect(top - bottom).toBeLessThan(WATER_DEWAR_STACK_PITCH);
  });
});

describe('waterDewar seed', () => {
  it('reproduces the same wear and the same motion for the same seed', () => {
    const first = make(42);
    const second = make(42);
    for (const name of STATIC_PARTS) {
      expect(part(first, name).geometry.getAttribute('color').array).toEqual(
        part(second, name).geometry.getAttribute('color').array,
      );
    }
    for (const dewar of [first, second]) {
      dewar.tick(0, 0.8, 1, false);
      run(dewar, 0, 3, 30, 0.8, 1);
    }
    expect(bubblesOf(first).length).toBeGreaterThan(0);
    expect(snapshot(first)).toEqual(snapshot(second));
  });

  it.each([
    [1, 2],
    [0.25, 0.75],
  ])('varies the wear, not the shape, between seeds %d and %d', (left, right) => {
    const a = part(make(left), 'ceramic').geometry;
    const b = part(make(right), 'ceramic').geometry;
    expect(a.getAttribute('position').array).toEqual(b.getAttribute('position').array);
    expect(a.getAttribute('color').array).not.toEqual(b.getAttribute('color').array);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -3, 1e300])(
    'accepts seed %d',
    (seed) => {
      const dewar = make(seed);
      dewar.tick(0, 0.5, 1, false);
      run(dewar, 0, 2, 30, 0.5, 1);
      expect(snapshot(dewar).every(Number.isFinite)).toBe(true);
    },
  );
});

describe('waterDewar level', () => {
  it('starts empty and still before any tick', () => {
    const dewar = make();
    expect(part(dewar, 'water').visible).toBe(false);
    expect(part(dewar, 'meniscus').visible).toBe(false);
    expect(bubblesOf(dewar)).toEqual([]);
  });

  it('shows the first known level at once, in proportion to the stock', () => {
    const heights = [0.25, 0.5, 0.75, 1].map((fill) => {
      const dewar = make();
      dewar.tick(100, fill, 0, false);
      expect(part(dewar, 'water').visible).toBe(true);
      return surfaceOf(dewar);
    });
    const [quarter = 0, half = 0, threeQuarters = 0, full = 0] = heights;
    expect(half - quarter).toBeCloseTo(0.15, 6);
    expect(threeQuarters - half).toBeCloseTo(0.15, 6);
    expect(full - threeQuarters).toBeCloseTo(0.15, 6);
  });

  it('eases to a new stock without overshoot, then settles exactly', () => {
    const dewar = make();
    dewar.tick(0, 0.2, 0, false);
    const start = surfaceOf(dewar);
    const heights = [0.25, 0.5, 1, 2, 4].map((time) => {
      dewar.tick(time, 0.8, 0, false);
      return surfaceOf(dewar);
    });
    let previous = start;
    for (const height of heights) {
      expect(height).toBeGreaterThan(previous);
      previous = height;
    }
    dewar.tick(30, 0.8, 0, false);
    expect(surfaceOf(dewar)).toBeCloseTo(start + 0.6 * 0.6, 9);
    expect(previous).toBeLessThanOrEqual(surfaceOf(dewar));
  });

  it('drains until nothing is drawn, without bubbles in an empty column', () => {
    const dewar = make();
    dewar.tick(0, 0.6, 1, false);
    run(dewar, 0, 3, 60, 0.6, 1);
    expect(bubblesOf(dewar).length).toBeGreaterThan(0);
    run(dewar, 3, 20, 60, 0, 1);
    expect(part(dewar, 'water').visible).toBe(false);
    expect(part(dewar, 'meniscus').visible).toBe(false);
    expect(bubblesOf(dewar)).toEqual([]);
  });
});

describe('waterDewar trapped air', () => {
  it('leaves from the bottom, climbs, and clears once activity stops', () => {
    const dewar = make();
    dewar.tick(0, 1, 1, false);
    expect(bubblesOf(dewar)).toEqual([]);

    const tops: number[] = [];
    run(dewar, 0, 0.5, 60, 1, 1);
    tops.push(highest(bubblesOf(dewar)));
    expect(tops[0]).toBeLessThan(0.35);
    for (const from of [0.5, 1, 1.5]) {
      run(dewar, from, from + 0.5, 60, 1, 1);
      tops.push(highest(bubblesOf(dewar)));
    }
    for (let i = 1; i < tops.length; i += 1) {
      expect(tops[i]).toBeGreaterThan(tops[i - 1] ?? Number.POSITIVE_INFINITY);
    }

    run(dewar, 2, 10, 60, 1, 1);
    let remaining = bubblesOf(dewar).length;
    expect(remaining).toBeGreaterThan(3);
    dewar.tick(10.3, 1, 0, false); // lets bubbles just released finish swelling
    remaining = bubblesOf(dewar).length;
    run(dewar, 10.3, 16.3, 60, 1, 0, () => {
      const count = bubblesOf(dewar).length;
      expect(count).toBeLessThanOrEqual(remaining);
      remaining = count;
    });
    expect(remaining).toBe(0);
  });

  it('stays between the water and the tube, below the surface, even while draining', () => {
    for (const seed of [1, 2, 3]) {
      const dewar = make(seed);
      const check = (): void => {
        for (const { x, y, z, radius } of bubblesOf(dewar)) {
          expect(radius).toBeGreaterThan(0);
          expect(Math.hypot(x, z - COLUMN_Z) + radius).toBeLessThan(GLASS_RADIUS);
          expect(z).toBeGreaterThan(COLUMN_Z);
          expect(y).toBeGreaterThan(0.18);
          expect(y).toBeLessThan(surfaceOf(dewar) + SURFACE_TOLERANCE);
        }
      };
      dewar.tick(0, 0.9, 1, false);
      run(dewar, 0, 6, 30, 0.9, 1, check);
      run(dewar, 6, 10, 30, 0.2, 1, check);
    }
  });

  it('releases more air as activity grows', () => {
    const [idle = -1, low = -1, high = -1] = [0, 0.3, 1].map((activity) => {
      const dewar = make();
      let total = 0;
      dewar.tick(0, 1, activity, false);
      run(dewar, 0, 12, 30, 1, activity, () => {
        total += bubblesOf(dewar).length;
      });
      return total;
    });
    expect(idle).toBe(0);
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low);
  });

  it('ripples the surface only while water is moving', () => {
    const dewar = make();
    const tilt = (): number => {
      const { rotation } = part(dewar, 'meniscus');
      return Math.hypot(rotation.x, rotation.z);
    };
    let largest = 0;
    dewar.tick(0, 0.5, 1, false);
    run(dewar, 0, 4, 60, 0.5, 1, () => {
      largest = Math.max(largest, tilt());
    });
    expect(largest).toBeGreaterThan(0.01);
    expect(largest).toBeLessThan(0.07);
    run(dewar, 4, 12, 60, 0.5, 0);
    expect(tilt()).toBe(0);
  });
});

describe('waterDewar timing', () => {
  it('reaches the same state at 3, 60 and 240 frames per second', () => {
    const [slow, usual, fast] = [3, 60, 240].map((rate) => {
      const dewar = make(11);
      dewar.tick(0, 0.7, 0.8, false);
      run(dewar, 0, 6, rate, 0.7, 0.8);
      return snapshot(dewar);
    });
    if (slow === undefined || usual === undefined || fast === undefined) throw new Error('No snapshot');
    expect(usual[7]).toBeGreaterThan(0);
    expectClose(slow, usual, 1e-5);
    expectClose(fast, usual, 1e-5);
  });

  it('eases the level identically whatever the frame rate', () => {
    const [slow = 0, fast = 1] = [2, 240].map((rate) => {
      const dewar = make();
      dewar.tick(0, 0.1, 0, false);
      run(dewar, 0, 2, rate, 0.9, 0);
      return surfaceOf(dewar);
    });
    expect(slow).toBeCloseTo(fast, 9);
  });

  it('survives a long stall and a clock that restarts', () => {
    const dewar = make();
    dewar.tick(0, 0.5, 1, false);
    dewar.tick(1e9, 0.5, 1, false);
    expect(snapshot(dewar).every(Number.isFinite)).toBe(true);
    expect(bubblesOf(dewar).length).toBeLessThanOrEqual(18);

    const before = snapshot(dewar);
    dewar.tick(5, 0.5, 1, false); // backwards: re-based, nothing moves
    expect(snapshot(dewar)).toEqual(before);
    dewar.tick(5.1, 0.5, 1, false);
    expect(snapshot(dewar)).not.toEqual(before);
  });
});

describe('waterDewar invalid inputs', () => {
  const invalid = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

  it.each(invalid)('keeps the last valid level when fill is %d', (fill) => {
    const dewar = make();
    dewar.tick(0, 0.6, 0, false);
    const surface = surfaceOf(dewar);
    dewar.tick(5, fill, 0, false);
    expect(surfaceOf(dewar)).toBeCloseTo(surface, 9);
  });

  it.each(invalid)('treats activity %d as rest', (activity) => {
    const dewar = make();
    dewar.tick(0, 0.6, activity, false);
    run(dewar, 0, 6, 30, 0.6, activity);
    expect(bubblesOf(dewar)).toEqual([]);
  });

  it.each(invalid)('ignores a clock reading of %d and carries on afterwards', (seconds) => {
    const dewar = make();
    dewar.tick(0, 0.6, 1, false);
    run(dewar, 0, 3, 30, 0.6, 1);
    const before = snapshot(dewar);
    dewar.tick(seconds, 0.6, 1, false);
    expect(snapshot(dewar)).toEqual(before);
    dewar.tick(3.1, 0.6, 1, false);
    expect(snapshot(dewar)).not.toEqual(before);
    expect(snapshot(dewar).every(Number.isFinite)).toBe(true);
  });

  it('clamps values outside 0..1', () => {
    const over = make();
    const full = make();
    over.tick(0, 9, 7, true);
    full.tick(0, 1, 1, true);
    expect(snapshot(over)).toEqual(snapshot(full));
    over.tick(1, -4, -2, true);
    expect(part(over, 'water').visible).toBe(false);
    expect(bubblesOf(over)).toEqual([]);
  });
});

describe('waterDewar reduced motion', () => {
  it('holds one pose whatever the time, without uploading anything again', () => {
    const dewar = make();
    dewar.tick(0, 0.7, 1, true);
    const still = snapshot(dewar);
    const { version } = bubbleMesh(dewar).instanceMatrix;
    expect(bubblesOf(dewar).length).toBeGreaterThan(0); // activity still reads, motionless
    expect(part(dewar, 'meniscus').rotation.x).toBe(0);
    expect(part(dewar, 'meniscus').rotation.z).toBe(0);
    for (const time of [0.016, 1, 7.3, 600]) {
      dewar.tick(time, 0.7, 1, true);
      expect(snapshot(dewar)).toEqual(still);
    }
    expect(bubbleMesh(dewar).instanceMatrix.version).toBe(version);
  });

  it('depends on the inputs only, not on the motion that came before', () => {
    const moved = make(5);
    moved.tick(0, 0.2, 1, false);
    run(moved, 0, 4, 60, 0.9, 1);
    moved.tick(4.1, 0.4, 0.6, true);
    const direct = make(5);
    direct.tick(0, 0.4, 0.6, true);
    expect(snapshot(moved)).toEqual(snapshot(direct));
  });

  it('follows stock and activity at once', () => {
    const dewar = make();
    dewar.tick(0, 0.2, 0, true);
    const low = surfaceOf(dewar);
    expect(bubblesOf(dewar)).toEqual([]);
    dewar.tick(0, 0.7, 1, true);
    expect(surfaceOf(dewar) - low).toBeCloseTo(0.3, 6);
    expect(bubblesOf(dewar).length).toBeGreaterThan(0);
  });

  it('restarts cleanly from the inlet when motion is allowed again', () => {
    const dewar = make();
    dewar.tick(0, 1, 1, false);
    run(dewar, 0, 5, 60, 1, 1);
    dewar.tick(5.1, 1, 1, true);
    dewar.tick(5.1, 1, 1, false);
    expect(bubblesOf(dewar)).toEqual([]);
    run(dewar, 5.1, 5.6, 60, 1, 1);
    expect(bubblesOf(dewar).length).toBeGreaterThan(0);
    expect(highest(bubblesOf(dewar))).toBeLessThan(0.35);
  });
});

describe('waterDewar resources', () => {
  it('reuses every object and buffer while ticking', () => {
    const dewar = make();
    const inventory = (): unknown[] =>
      meshesOf(dewar).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.geometry.getIndex()?.array,
        ...Object.values(mesh.geometry.attributes).map((attribute) => attribute.array),
        mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : undefined,
      ]);
    const before = inventory();
    dewar.group.position.set(3, 2, 1);
    dewar.group.scale.setScalar(2);
    for (let i = 0; i < 600; i += 1) {
      dewar.tick(i / 60, (i % 100) / 100, (i % 7) / 6, i % 90 > 70);
    }
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, i) => item === before[i])).toBe(true);
    expect(dewar.group.position.toArray()).toEqual([3, 2, 1]);
    expect(dewar.group.scale.toArray()).toEqual([2, 2, 2]);
  });

  it('needs no browser global', () => {
    for (const name of ['window', 'document', 'navigator', 'requestAnimationFrame']) {
      vi.stubGlobal(name, undefined);
    }
    const dewar = waterDewar(3);
    dewar.tick(0, 0.5, 1, false);
    dewar.tick(1, 0.5, 1, false);
    dewar.dispose();
    expect(dewar.group.children).toHaveLength(0);
  });

  it('frees each owned resource once, and nothing else', () => {
    const dewar = waterDewar(1);
    const other = make(1);
    const spy = (target: WaterDewar) => [
      ...meshesOf(target).flatMap((mesh) => [
        vi.spyOn(mesh.geometry, 'dispose'),
        vi.spyOn(materialOf(mesh), 'dispose'),
      ]),
      vi.spyOn(bubbleMesh(target), 'dispose'),
    ];
    const owned = spy(dewar);
    const foreign = spy(other);

    const host = new Group();
    const sibling = new Object3D();
    const guest = new Object3D();
    host.add(dewar.group, sibling);
    dewar.group.add(guest);

    dewar.dispose();
    dewar.dispose();
    for (const dispose of owned) expect(dispose).toHaveBeenCalledTimes(1);
    for (const dispose of foreign) expect(dispose).not.toHaveBeenCalled();
    expect(host.children).toEqual([dewar.group, sibling]);
    expect(dewar.group.children).toEqual([guest]);
  });

  it('ignores ticks after disposal', () => {
    const dewar = waterDewar(1);
    dewar.tick(0, 0.5, 0, false);
    const water = part(dewar, 'water');
    const height = water.scale.y;
    dewar.dispose();
    expect(() => dewar.tick(1, 1, 1, true)).not.toThrow();
    expect(water.scale.y).toBe(height);
  });
});
