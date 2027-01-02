/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { orbitCradle } from './orbitCradle';
import type { CradleState, OrbitCradle } from './orbitCradle';

const STATES: readonly CradleState[] = ['open', 'closing', 'held'];
const FRAME = 1 / 60;
const RAD = 180 / Math.PI;

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object);
  });
  return meshes;
}

function materialOf(mesh: THREE.Mesh): THREE.Material {
  if (Array.isArray(mesh.material)) throw new Error(`${mesh.name} has several materials`);
  return mesh.material;
}

function instancedNamed(cradle: OrbitCradle, name: string): THREE.InstancedMesh {
  const mesh = cradle.root.getObjectByName(name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function lensOf(cradle: OrbitCradle): THREE.MeshStandardMaterial {
  const mesh = meshesOf(cradle.root).find(({ name }) => name === 'warm-lens');
  const material = mesh && materialOf(mesh);
  if (!(material instanceof THREE.MeshStandardMaterial)) throw new Error('lens not found');
  return material;
}

function instanceMatrices(mesh: THREE.Mesh): THREE.Matrix4[] {
  if (!(mesh instanceof THREE.InstancedMesh)) return [new THREE.Matrix4()];
  return Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return matrix;
  });
}

function verticesOf(mesh: THREE.Mesh, transform: THREE.Matrix4): THREE.Vector3[] {
  const position = mesh.geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(transform),
  );
}

function forEachTriangle(
  mesh: THREE.Mesh,
  transform: THREE.Matrix4,
  visit: (triangle: THREE.Triangle) => void,
): void {
  const vertices = verticesOf(mesh, transform);
  const index = mesh.geometry.getIndex();
  const count = index ? index.count : vertices.length;
  const at = (corner: number): THREE.Vector3 => {
    const vertex = vertices[index ? index.getX(corner) : corner];
    if (!vertex) throw new Error(`${mesh.name} indexes a missing vertex`);
    return vertex;
  };
  for (let i = 0; i < count; i += 3) {
    visit(new THREE.Triangle(at(i), at(i + 1), at(i + 2)));
  }
}

function triangleCount(mesh: THREE.Mesh): number {
  const { geometry } = mesh;
  const corners = geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
  return (corners / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
}

/** Nearest surface point (not merely vertex) and farthest vertex from the centre. */
function radialExtent(root: THREE.Object3D): { near: number; far: number } {
  root.updateMatrixWorld(true);
  const centre = new THREE.Vector3();
  const closest = new THREE.Vector3();
  let near = Infinity;
  let far = 0;
  for (const mesh of meshesOf(root)) {
    for (const instance of instanceMatrices(mesh)) {
      const transform = mesh.matrixWorld.clone().multiply(instance);
      forEachTriangle(mesh, transform, (triangle) => {
        far = Math.max(far, triangle.a.length(), triangle.b.length(), triangle.c.length());
        // Lathe poles collapse to a point; their neighbours cover the surface.
        if (triangle.getArea() < 1e-12) return;
        near = Math.min(near, triangle.closestPointToPoint(centre, closest).length());
      });
    }
  }
  return { near, far };
}

/** Orbital angles of the jaws within the carriage, in degrees. */
function jawAngles(cradle: OrbitCradle): number[] {
  return instanceMatrices(instancedNamed(cradle, 'jaw-claws')).map((matrix) => {
    const radial = new THREE.Vector3(1, 0, 0).applyMatrix4(matrix);
    return Math.atan2(-radial.z, radial.x) * RAD;
  });
}

function wrapDegrees(angle: number): number {
  return ((((angle + 180) % 360) + 360) % 360) - 180;
}

/** Separation between the two jaws of each gap, in degrees. */
function jawSeparations(cradle: OrbitCradle): number[] {
  const angles = jawAngles(cradle);
  return [0, 2, 4].map((i) => {
    const leading = angles[i];
    const facing = angles[i + 1];
    if (leading === undefined || facing === undefined) throw new Error('missing jaw');
    return wrapDegrees(facing - leading);
  });
}

function snapshot(cradle: OrbitCradle): number[] {
  cradle.root.updateMatrixWorld(true);
  const lens = lensOf(cradle);
  return [
    lens.emissiveIntensity,
    ...lens.emissive.toArray(),
    ...meshesOf(cradle.root).flatMap((mesh) => [
      ...mesh.matrixWorld.elements,
      ...instanceMatrices(mesh).flatMap((matrix) => [...matrix.elements]),
    ]),
  ];
}

const live: OrbitCradle[] = [];
function create(radius = 1, seed = 7): OrbitCradle {
  const cradle = orbitCradle(radius, seed);
  live.push(cradle);
  return cradle;
}

afterEach(() => {
  live.splice(0).forEach((cradle) => cradle.dispose());
  vi.restoreAllMocks();
});

describe('geometry', () => {
  it.each(STATES)('stays between 1.08r and 1.52r while %s', (state) => {
    for (const [radius, seed] of [
      [1, 7],
      [2.5, 91],
    ] as const) {
      const cradle = create(radius, seed);
      cradle.tick(10, state, false);
      for (const seconds of [10, 10.35, 12]) {
        cradle.tick(seconds, state, false);
        const { near, far } = radialExtent(cradle.root);
        expect(near / radius).toBeGreaterThanOrEqual(1.08);
        expect(far / radius).toBeLessThanOrEqual(1.52);
      }
    }
  });

  it('is within its bounds before the first tick', () => {
    const { near, far } = radialExtent(create().root);
    expect(near).toBeGreaterThanOrEqual(1.08);
    expect(far).toBeLessThanOrEqual(1.52);
  });

  it('fits the draw-call and triangle budgets', () => {
    const meshes = meshesOf(create().root);
    const triangles = meshes.reduce((total, mesh) => total + triangleCount(mesh), 0);
    expect(meshes.length).toBeLessThan(30);
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThanOrEqual(50_000);
  });

  it('winds every surface outward and keeps attributes finite', () => {
    for (const mesh of meshesOf(create().root)) {
      let volume = 0;
      forEachTriangle(mesh, new THREE.Matrix4(), ({ a, b, c }) => {
        volume += a.dot(b.clone().cross(c)) / 6;
      });
      expect(volume, mesh.name).toBeGreaterThan(0);
      for (const name of ['position', 'normal']) {
        const values = Array.from(mesh.geometry.getAttribute(name).array);
        expect(values.every(Number.isFinite), `${mesh.name} ${name}`).toBe(true);
      }
    }
  });

  it('really instances the spokes, each with its own placement', () => {
    const spokes = instancedNamed(create(), 'truss-spokes');
    const matrices = instanceMatrices(spokes);
    expect(spokes.count).toBeGreaterThan(200);
    expect(new Set(matrices.map(({ elements }) => elements.join())).size).toBe(spokes.count);
    for (const matrix of matrices) {
      expect(matrix.elements.every(Number.isFinite)).toBe(true);
      expect(matrix.determinant()).toBeGreaterThan(0);
    }
  });

  it('gives instanced meshes a culling bound that covers every pose', () => {
    const cradle = create();
    for (const state of ['open', 'held'] as const) {
      cradle.tick(0, state, true);
      for (const mesh of meshesOf(cradle.root)) {
        if (!(mesh instanceof THREE.InstancedMesh)) continue;
        const bound = mesh.boundingSphere;
        expect(bound, mesh.name).not.toBeNull();
        for (const matrix of instanceMatrices(mesh)) {
          const inside = verticesOf(mesh, matrix).every((point) => bound?.containsPoint(point));
          expect(inside, mesh.name).toBe(true);
        }
      }
    }
  });

  it('uses only untextured standard or basic materials', () => {
    for (const mesh of meshesOf(create().root)) {
      const material = materialOf(mesh);
      expect(['MeshStandardMaterial', 'MeshBasicMaterial']).toContain(material.type);
      const textured = Object.values(material).some((value) => value instanceof THREE.Texture);
      expect(textured, mesh.name).toBe(false);
    }
  });
});

describe('held jaws', () => {
  it('stay on their own side of the gap', () => {
    const cradle = create();
    cradle.tick(0, 'held', true);
    const angles = jawAngles(cradle);
    const separations = jawSeparations(cradle);
    for (const name of ['jaw-claws', 'jaw-pads', 'jaw-runners']) {
      const mesh = instancedNamed(cradle, name);
      instanceMatrices(mesh).forEach((matrix, i) => {
        const leading = i % 2 === 0;
        const separation = separations[Math.floor(i / 2)] ?? 0;
        const middle = (angles[i] ?? 0) + (leading ? separation / 2 : -separation / 2);
        for (const point of verticesOf(mesh, matrix)) {
          const offset = wrapDegrees(Math.atan2(-point.z, point.x) * RAD - middle);
          expect(leading ? offset < 0 : offset > 0).toBe(true);
        }
      });
    }
  });

  it('interleave their tongues at separate latitudes', () => {
    const cradle = create();
    cradle.tick(0, 'held', true);
    const mesh = instancedNamed(cradle, 'locking-tongues');
    const [leading, facing] = instanceMatrices(mesh).map((matrix) =>
      verticesOf(mesh, matrix).map((point) => Math.asin(point.y / point.length()) * RAD),
    );
    if (!leading || !facing) throw new Error('missing tongues');
    const closest = Math.min(...leading.map((a) => Math.min(...facing.map((b) => Math.abs(a - b)))));
    expect(closest).toBeGreaterThan(5);
  });
});

describe('transitions', () => {
  it('closes monotonically and settles in under two seconds', () => {
    const cradle = create();
    cradle.tick(100, 'open', false);
    const open = jawSeparations(cradle);
    let previous = open;
    for (let t = 0; t < 1.95; t += FRAME) {
      cradle.tick(100 + t, 'closing', false);
      const current = jawSeparations(cradle);
      current.forEach((value, i) => {
        // The slow open patrol may add a few thousandths of a degree at first.
        expect(value).toBeLessThanOrEqual((previous[i] ?? 0) + 0.02);
      });
      previous = current;
    }
    jawSeparations(cradle).forEach((value, i) => {
      expect(value).toBeCloseTo(10, 4);
      expect(value).toBeLessThan(open[i] ?? 0);
    });
    cradle.tick(500, 'closing', false);
    jawSeparations(cradle).forEach((value) => expect(value).toBeCloseTo(10, 4));
  });

  it('starts closing from the open pose on a first tick, but mounts held at rest', () => {
    const closing = create();
    closing.tick(40, 'closing', false);
    jawSeparations(closing).forEach((value) => expect(value).toBeGreaterThan(20));

    const held = create();
    held.tick(40, 'held', false);
    jawSeparations(held).forEach((value) => expect(value).toBeCloseTo(10, 4));
  });

  it('does not restart the jaws when closing becomes held', () => {
    const uninterrupted = create();
    const confirmed = create();
    for (const cradle of [uninterrupted, confirmed]) {
      cradle.tick(0, 'open', false);
      cradle.tick(1, 'closing', false);
      cradle.tick(1.4, 'closing', false);
    }
    for (const seconds of [1.5, 1.8, 2.9]) {
      uninterrupted.tick(seconds, 'closing', false);
      confirmed.tick(seconds, 'held', false);
      const expected = jawSeparations(uninterrupted);
      jawSeparations(confirmed).forEach((value, i) => {
        expect(value).toBeCloseTo(expected[i] ?? NaN, 6);
      });
    }
  });

  it('reverses in mid-travel without a jump and stays within its travel', () => {
    const cradle = create();
    cradle.tick(0, 'open', false);
    let previous = jawSeparations(cradle);
    for (let frame = 1; frame < 360; frame += 1) {
      const state = Math.floor(frame / 17) % 2 === 0 ? 'closing' : 'open';
      cradle.tick(frame * FRAME, state, false);
      const current = jawSeparations(cradle);
      current.forEach((value, i) => {
        expect(Math.abs(value - (previous[i] ?? NaN))).toBeLessThan(2);
        expect(value).toBeGreaterThanOrEqual(10 - 1e-4);
      });
      previous = current;
    }
  });

  it('samples absolute time, whatever the frame rate', () => {
    const smooth = create();
    const sparse = create();
    for (const cradle of [smooth, sparse]) {
      cradle.tick(0, 'open', false);
      cradle.tick(1, 'closing', false);
    }
    for (let frame = 1; frame < 40; frame += 1) smooth.tick(1 + frame * FRAME, 'closing', false);
    smooth.tick(1.7, 'closing', false);
    sparse.tick(1.7, 'closing', false);
    expect(snapshot(smooth)).toEqual(snapshot(sparse));
  });

  it('survives a clock that jumps backwards or is not finite', () => {
    const cradle = create();
    cradle.tick(900, 'open', false);
    cradle.tick(901, 'closing', false);
    cradle.tick(901.3, 'closing', false);
    cradle.tick(2, 'closing', false);
    cradle.tick(Number.NaN, 'closing', false);
    expect(snapshot(cradle).every(Number.isFinite)).toBe(true);
    cradle.tick(4, 'closing', false);
    jawSeparations(cradle).forEach((value) => expect(value).toBeCloseTo(10, 4));
  });

  it('turns slowly along the orbit', () => {
    const cradle = create();
    const carriage = cradle.root.getObjectByName('cradle-carriage');
    cradle.tick(0, 'held', false);
    const before = carriage?.quaternion.clone();
    cradle.tick(1, 'held', false);
    const turned = before ? carriage?.quaternion.angleTo(before) : undefined;
    expect(turned).toBeGreaterThan(0.01);
    expect(turned).toBeLessThan(0.1);
  });

  it('brightens the lens when held and pulses it only while closing', () => {
    const cradle = create();
    const lens = lensOf(cradle);
    const range = (state: CradleState, from: number): { min: number; max: number } => {
      cradle.tick(from, state, false);
      const samples = Array.from({ length: 60 }, (_, i) => {
        cradle.tick(from + 3 + i * 0.05, state, false);
        return lens.emissiveIntensity;
      });
      return { min: Math.min(...samples), max: Math.max(...samples) };
    };
    const open = range('open', 0);
    const closing = range('closing', 10);
    const held = range('held', 20);
    expect(open.max).toBeCloseTo(open.min, 6);
    expect(closing.max - closing.min).toBeGreaterThan(0.2);
    expect(held.max).toBeCloseTo(held.min, 6);
    expect(held.min).toBeGreaterThan(closing.max);
    expect(closing.min).toBeGreaterThan(open.max);
  });
});

describe('reduced motion', () => {
  it.each(STATES)('reaches a stable %s pose at once', (state) => {
    const cradle = create();
    cradle.tick(0, state === 'open' ? 'held' : 'open', false);
    cradle.tick(0.1, state, true);
    const first = snapshot(cradle);
    jawSeparations(cradle).forEach((value) => {
      if (state === 'open') expect(value).toBeGreaterThan(20);
      else expect(value).toBeCloseTo(10, 4);
    });
    for (const seconds of [0.2, 7, 1234.5]) {
      cradle.tick(seconds, state, true);
      expect(snapshot(cradle)).toEqual(first);
    }
  });
});

describe('determinism', () => {
  it('depends on the seed alone and never on Math.random', () => {
    const chance = vi.spyOn(Math, 'random');
    const first = snapshot(create(1, 12));
    const same = snapshot(create(1, 12));
    const other = snapshot(create(1, 12.5));
    // Three itself draws UUIDs from Math.random; no value may reach the design.
    chance.mockReturnValue(0.123);
    const pinned = snapshot(create(1, 12));
    expect(same).toEqual(first);
    expect(pinned).toEqual(first);
    expect(other).not.toEqual(first);
  });

  it('rejects unusable arguments', () => {
    for (const radius of [0, -1, Number.NaN, Infinity]) {
      expect(() => orbitCradle(radius, 1)).toThrow(RangeError);
    }
    expect(() => orbitCradle(1, Number.NaN)).toThrow(RangeError);
  });
});

describe('dispose', () => {
  it('releases each owned resource once and spares foreign children', () => {
    const cradle = create();
    const meshes = meshesOf(cradle.root);
    const releases = new Map<THREE.BufferGeometry | THREE.Material, number>();
    const count = (resource: THREE.BufferGeometry | THREE.Material): void => {
      releases.set(resource, (releases.get(resource) ?? 0) + 1);
    };
    const geometries = new Set(meshes.map(({ geometry }) => geometry));
    const materials = new Set(meshes.map(materialOf));
    geometries.forEach((geometry) => geometry.addEventListener('dispose', () => count(geometry)));
    materials.forEach((material) => material.addEventListener('dispose', () => count(material)));

    const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const guestReleased = vi.fn();
    guest.geometry.addEventListener('dispose', guestReleased);
    guest.material.addEventListener('dispose', guestReleased);
    cradle.root.add(guest);

    cradle.dispose();
    cradle.dispose();

    expect(releases.size).toBe(geometries.size + materials.size);
    expect([...releases.values()].every((times) => times === 1)).toBe(true);
    expect(guestReleased).not.toHaveBeenCalled();
    expect(guest.parent).toBe(cradle.root);

    const frozen = snapshot(cradle);
    cradle.tick(50, 'held', false);
    expect(snapshot(cradle)).toEqual(frozen);

    guest.geometry.dispose();
    guest.material.dispose();
  });
});
