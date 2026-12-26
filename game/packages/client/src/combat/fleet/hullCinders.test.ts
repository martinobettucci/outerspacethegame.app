/** @verifies docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import {
  BoxGeometry,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Points,
  Quaternion,
  Raycaster,
  Sprite,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Texture } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHullCinders, HULL_CINDER_TIMING } from './hullCinders';
import type { HullCinders } from './hullCinders';

const MESH_NAMES = [
  'cinder-panels',
  'cinder-girders',
  'cinder-fracture',
  'cinder-bits',
  'cinder-molten',
] as const;
type MeshName = (typeof MESH_NAMES)[number];

/** Panels are laid out chain by chain: index + CHAINS is the next link forward in the same chain. */
const CHAINS = 5;
/** Below this scale, in hull radii, an instance is far smaller than a pixel. */
const INVISIBLE = 1e-3;
const SEEDS = [0, 1, 7, 42, 123456789];

const live: HullCinders[] = [];
function create(seed = 42): HullCinders {
  const effect = createHullCinders(seed);
  live.push(effect);
  return effect;
}
afterEach(() => {
  for (const effect of live.splice(0)) effect.dispose();
});

function meshOf(effect: HullCinders, name: MeshName): InstancedMesh {
  const found = effect.group.getObjectByName(name);
  if (!(found instanceof InstancedMesh)) throw new Error(`Missing instanced mesh ${name}`);
  return found;
}

function meshesOf(effect: HullCinders): InstancedMesh[] {
  return MESH_NAMES.map((name) => meshOf(effect, name));
}

function bodyOf(effect: HullCinders): Object3D {
  const body = effect.group.children[0];
  if (!body) throw new Error('Missing effect body');
  return body;
}

function standardMaterial(mesh: InstancedMesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not PBR`);
  return mesh.material;
}

interface Pose {
  readonly position: Vector3;
  readonly rotation: Quaternion;
  readonly size: number;
}

function posesOf(mesh: InstancedMesh, count = mesh.count): Pose[] {
  const matrix = new Matrix4();
  return Array.from({ length: count }, (_, index) => {
    mesh.getMatrixAt(index, matrix);
    const position = new Vector3();
    const rotation = new Quaternion();
    matrix.decompose(position, rotation, new Vector3());
    return { position, rotation, size: matrix.getMaxScaleOnAxis() };
  });
}

function visiblePoses(mesh: InstancedMesh): Pose[] {
  return mesh.visible ? posesOf(mesh).filter((pose) => pose.size > INVISIBLE) : [];
}

function snapshot(effect: HullCinders): number[][] {
  return meshesOf(effect)
    .filter((mesh) => mesh.visible)
    .map((mesh) => Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16));
}

function trianglesOf(geometry: BufferGeometry): number {
  return (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const horizontal = (pose: Pose): number => Math.hypot(pose.position.x, pose.position.z);

describe('visibility and inputs', () => {
  it('is hidden until the ship has vanished', () => {
    const effect = create();
    expect(effect.group.visible).toBe(false);
    for (const elapsed of [-0.001, -5, Number.NEGATIVE_INFINITY, Number.NaN]) {
      effect.tick(0.5, 1, false);
      expect(effect.group.visible).toBe(true);
      effect.tick(elapsed, 1, false);
      expect(effect.group.visible).toBe(false);
      effect.tick(elapsed, 1, true);
      expect(effect.group.visible).toBe(false);
    }
  });

  it('scales by a clamped radius and survives nonsense', () => {
    const effect = create();
    const cases: readonly (readonly [number, number])[] = [
      [0.5, 0.5],
      [1.2, 1.2],
      [1.6, 1.6],
      [0, 0.5],
      [-3, 0.5],
      [99, 1.6],
      [Number.NaN, 1],
      [Number.POSITIVE_INFINITY, 1],
    ];
    for (const [radius, expected] of cases) {
      effect.tick(0.4, radius, false);
      expect(bodyOf(effect).scale.toArray()).toEqual([expected, expected, expected]);
    }
  });

  it('applies a radius change even when the clock has not moved', () => {
    const effect = create();
    effect.tick(0.4, 0.6, false);
    effect.tick(0.4, 1.4, false);
    expect(bodyOf(effect).scale.x).toBe(1.4);
  });

  it('leaves the transform of the group to the host', () => {
    const effect = create();
    effect.group.position.set(3, 1, -2);
    effect.group.rotation.set(0, 0.7, 0);
    effect.group.scale.setScalar(2);
    effect.tick(0.8, 1.1, false);
    expect(effect.group.position.toArray()).toEqual([3, 1, -2]);
    expect(effect.group.rotation.y).toBeCloseTo(0.7);
    expect(effect.group.scale.toArray()).toEqual([2, 2, 2]);
  });

  it('accepts any seed and gives different wrecks to different seeds', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -1, 2 ** 40, 0.5]) {
      const effect = create(seed);
      effect.tick(0.6, 1, false);
      expect(snapshot(effect).flat().every(Number.isFinite)).toBe(true);
    }
    const first = create(1);
    const twin = create(1);
    const other = create(2);
    for (const effect of [first, twin, other]) effect.tick(0.6, 1, false);
    expect(snapshot(twin)).toEqual(snapshot(first));
    expect(snapshot(other)).not.toEqual(snapshot(first));
  });
});

describe('physical sequence', () => {
  it('opens on a white-hot fracture with the hull still in place', () => {
    const effect = create();
    effect.tick(0, 1, false);
    const seam = standardMaterial(meshOf(effect, 'cinder-fracture')).emissive;
    expect(Math.min(seam.r, seam.g, seam.b)).toBeGreaterThan(1);
    for (const pose of visiblePoses(meshOf(effect, 'cinder-panels')))
      expect(pose.position.length()).toBeLessThan(1);
    expect(visiblePoses(meshOf(effect, 'cinder-molten')).length).toBeGreaterThan(0);
  });

  it('spreads the molten alloy as a flat, complete ring at constant speed', () => {
    for (const seed of SEEDS) {
      const effect = create(seed);
      const molten = meshOf(effect, 'cinder-molten');
      const radii = [0.2, 0.5, 0.9].map((elapsed) => {
        effect.tick(elapsed, 1, false);
        return mean(visiblePoses(molten).map(horizontal));
      });
      // The needles of the detonation are alive at 0.5 s only in part, so measure speed after them.
      effect.tick(1.2, 1, false);
      const last = visiblePoses(molten);
      const [early = 0, middle = 0, late = 0] = radii;
      expect(middle).toBeGreaterThan(early);
      expect(late).toBeGreaterThan(middle);
      expect((mean(last.map(horizontal)) - late) / 0.3).toBeCloseTo((late - early) / 0.7, 3);

      for (const pose of last) expect(Math.abs(pose.position.y)).toBeLessThan(0.15 * horizontal(pose));
      const sectors = new Set(
        last.map(
          ({ position }) =>
            Math.floor(((Math.atan2(position.z, position.x) + Math.PI) / (Math.PI * 2)) * 8) % 8,
        ),
      );
      expect(sectors.size).toBe(8);
    }
  });

  it('cools the alloy from white to dull red', () => {
    const effect = create();
    const molten = meshOf(effect, 'cinder-molten');
    const brightness = [0, 0.4, 0.8, 1.2].map((elapsed) => {
      effect.tick(elapsed, 1, false);
      return Array.from(molten.instanceColor?.array ?? []).slice(0, 3);
    });
    const [white = []] = brightness;
    expect(Math.min(...white)).toBeGreaterThan(1.5);
    const greens = brightness.map(([, green = 0]) => green);
    expect(greens).toEqual([...greens].sort((a, b) => b - a));
    const [red = 0, green = 0] = brightness[3] ?? [];
    expect(red).toBeGreaterThan(green);
  });

  it('fires one short detonation at 0.24 s, inside the debris', () => {
    const effect = create();
    const molten = meshOf(effect, 'cinder-molten');
    const seam = standardMaterial(meshOf(effect, 'cinder-fracture')).emissive;
    const { detonation } = HULL_CINDER_TIMING;
    expect(detonation).toBe(0.24);

    effect.tick(detonation - 0.01, 1, false);
    const beadsBefore = visiblePoses(molten).length;
    const glowBefore = seam.g;
    effect.tick(detonation + 0.05, 1, false);
    expect(visiblePoses(molten).length).toBeGreaterThan(beadsBefore);
    expect(seam.g).toBeGreaterThan(glowBefore);
    effect.tick(detonation + 0.4, 1, false);
    expect(visiblePoses(molten).length).toBe(beadsBefore);
    expect(seam.g).toBeLessThan(glowBefore);
  });

  it('never strobes: brightness rises again at most once', () => {
    const effect = create();
    for (const name of ['cinder-panels', 'cinder-fracture', 'cinder-bits'] as const) {
      const { emissive } = standardMaterial(meshOf(effect, name));
      let previous = Number.POSITIVE_INFINITY;
      let rising = false;
      let flashes = 0;
      for (let frame = 0; frame <= 720; frame += 1) {
        effect.tick(frame / 240, 1, false);
        if (emissive.r > previous && !rising) flashes += 1;
        if (emissive.r !== previous) rising = emissive.r > previous;
        previous = emissive.r;
      }
      expect(flashes).toBeLessThanOrEqual(1);
    }
  });

  it('strings plates out in chains, the lead links travelling furthest', () => {
    for (const seed of SEEDS) {
      const effect = create(seed);
      const panels = meshOf(effect, 'cinder-panels');
      effect.tick(HULL_CINDER_TIMING.detonation, 1, false);
      const start = posesOf(panels);
      effect.tick(1.1, 1, false);
      const travelled = posesOf(panels).map((pose, index) => {
        const from = start[index];
        return from ? pose.position.distanceTo(from.position) : 0;
      });
      for (let index = 0; index + CHAINS < travelled.length; index += 1) {
        expect(travelled[index + CHAINS] ?? 0).toBeGreaterThan(travelled[index] ?? 0);
      }
    }
  });

  it('spins every plate and girder', () => {
    const effect = create();
    for (const name of ['cinder-panels', 'cinder-girders'] as const) {
      const mesh = meshOf(effect, name);
      effect.tick(0.7, 1, false);
      const before = posesOf(mesh);
      effect.tick(0.9, 1, false);
      posesOf(mesh).forEach((pose, index) => {
        expect(pose.rotation.angleTo(before[index]?.rotation ?? pose.rotation)).toBeGreaterThan(0.03);
      });
    }
  });

  it('moves without jumps, including through the release of the chains', () => {
    const effect = create();
    const panels = meshOf(effect, 'cinder-panels');
    effect.tick(0, 1, false);
    let previous = posesOf(panels);
    for (let frame = 1; frame < 120; frame += 1) {
      effect.tick(frame / 60, 1, false);
      const current = posesOf(panels);
      current.forEach((pose, index) => {
        expect(pose.position.distanceTo(previous[index]?.position ?? pose.position)).toBeLessThan(0.03);
      });
      previous = current;
    }
  });
});

describe('persistent marker', () => {
  it('has already dwindled every transient when it stops drawing them', () => {
    for (const seed of SEEDS) {
      const effect = create(seed);
      effect.tick(HULL_CINDER_TIMING.settled - 1e-4, 1, false);
      const counts = meshesOf(effect).map((mesh) => visiblePoses(mesh).length);
      effect.tick(HULL_CINDER_TIMING.settled, 1, false);
      expect(meshesOf(effect).map((mesh) => visiblePoses(mesh).length)).toEqual(counts);
    }
  });

  it('keeps a few dim fragments tumbling near the wreck site', () => {
    const effect = create();
    const drawn = meshesOf(effect);
    effect.tick(HULL_CINDER_TIMING.settled, 1, false);
    const { emissive } = standardMaterial(meshOf(effect, 'cinder-panels'));
    const glowAtSettle = emissive.r;
    expect(glowAtSettle).toBeLessThan(0.25);

    for (const elapsed of [3, 60, 3600]) {
      effect.tick(elapsed, 1, false);
      const visible = drawn.filter((mesh) => mesh.visible);
      expect(visible.map((mesh) => mesh.name)).toEqual(['cinder-panels', 'cinder-girders']);
      const poses = visible.flatMap(visiblePoses);
      expect(poses.length).toBeGreaterThanOrEqual(3);
      expect(poses.length).toBeLessThanOrEqual(8);
      for (const pose of poses) expect(pose.position.length()).toBeLessThan(2.2);
      expect(emissive.r).toBeLessThan(glowAtSettle);
      expect(emissive.r).toBeGreaterThan(0);

      effect.tick(elapsed + 0.5, 1, false);
      visible.flatMap(visiblePoses).forEach((pose, index) => {
        expect(pose.rotation.angleTo(poses[index]?.rotation ?? pose.rotation)).toBeGreaterThan(0.05);
      });
    }
  });

  it('stays finite with an unbounded clock', () => {
    const effect = create();
    for (const elapsed of [1e12, Number.MAX_VALUE, Number.POSITIVE_INFINITY]) {
      effect.tick(elapsed, 1, false);
      expect(effect.group.visible).toBe(true);
      expect(snapshot(effect).flat().every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(bodyOf(effect).rotation.y)).toBe(true);
    }
  });
});

describe('frame independence', () => {
  it('reaches the same pose at 240 Hz, in one leap, or after a rewind', () => {
    const smooth = create(9);
    const leap = create(9);
    const rewound = create(9);
    for (let frame = 0; frame < 240; frame += 1) smooth.tick(frame / 240, 1, false);
    for (const elapsed of [30, 0.1]) rewound.tick(elapsed, 1, false);
    for (const effect of [smooth, leap, rewound]) effect.tick(1.05, 1, false);
    expect(snapshot(leap)).toEqual(snapshot(smooth));
    expect(snapshot(rewound)).toEqual(snapshot(smooth));
  });
});

describe('reduced motion', () => {
  it('shows one still, cold wreck at any time', () => {
    const effect = create();
    effect.tick(0, 1, true);
    const still = snapshot(effect);
    const yaw = bodyOf(effect).rotation.y;
    const versions = meshesOf(effect).map((mesh) => mesh.instanceMatrix.version);
    const glow = standardMaterial(meshOf(effect, 'cinder-panels')).emissive.clone();
    expect(glow.r).toBeLessThan(0.3);
    expect(meshOf(effect, 'cinder-molten').visible).toBe(false);
    expect(meshOf(effect, 'cinder-bits').visible).toBe(false);
    expect(visiblePoses(meshOf(effect, 'cinder-panels')).length).toBeGreaterThan(8);

    for (const elapsed of [0.24, 0.26, 1, 2, 500, Number.POSITIVE_INFINITY]) {
      effect.tick(elapsed, 1, true);
      expect(snapshot(effect)).toEqual(still);
      expect(bodyOf(effect).rotation.y).toBe(yaw);
      expect(standardMaterial(meshOf(effect, 'cinder-panels')).emissive.equals(glow)).toBe(true);
    }
    // Nothing is uploaded again while the wreck is still.
    expect(meshesOf(effect).map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
  });

  it('can be switched during the effect, even at the instant of the still pose', () => {
    const effect = create();
    const reference = create();
    for (const elapsed of [0.9, 0.3, 5]) {
      effect.tick(elapsed, 1, true);
      expect(meshOf(effect, 'cinder-molten').visible).toBe(false);
      effect.tick(elapsed, 1, false);
      reference.tick(elapsed, 1, false);
      expect(snapshot(effect)).toEqual(snapshot(reference));
    }
  });
});

describe('resources', () => {
  it('stays within the draw call and triangle budgets with real geometry only', () => {
    const effect = create();
    const drawables: Object3D[] = [];
    effect.group.traverse((object) => {
      expect(object).not.toBeInstanceOf(Light);
      expect(object).not.toBeInstanceOf(Sprite);
      expect(object).not.toBeInstanceOf(Points);
      if (object instanceof Mesh) drawables.push(object);
    });
    const meshes = meshesOf(effect);
    expect(drawables).toHaveLength(meshes.length);
    expect(meshes.length).toBeLessThanOrEqual(8);
    for (const mesh of meshes) {
      // Several materials or a shadow pass would multiply the draw calls.
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.castShadow).toBe(false);
    }
    const triangles = meshes.reduce(
      (sum, mesh) => sum + trianglesOf(mesh.geometry) * mesh.instanceMatrix.count,
      0,
    );
    expect(triangles).toBeLessThanOrEqual(10_000);
  });

  it('builds closed solids that face outwards', () => {
    for (const mesh of meshesOf(create())) {
      const position = mesh.geometry.getAttribute('position');
      const normals = Array.from(mesh.geometry.getAttribute('normal').array);
      expect(normals.every(Number.isFinite)).toBe(true);
      const at = (corner: number): Vector3 =>
        new Vector3().fromBufferAttribute(position, mesh.geometry.index?.getX(corner) ?? corner);
      const area = new Vector3();
      let volume = 0;
      for (let corner = 0; corner < trianglesOf(mesh.geometry) * 3; corner += 3) {
        const [a, b, c] = [at(corner), at(corner + 1), at(corner + 2)] as const;
        volume += a.dot(b.clone().cross(c)) / 6;
        area.add(b.clone().sub(a).cross(c.clone().sub(a)));
      }
      expect(volume).toBeGreaterThan(0);
      expect(area.length()).toBeLessThan(1e-4);
    }
  });

  it('keeps every fragment within the culling volume', () => {
    for (const seed of SEEDS) {
      const effect = create(seed);
      for (const mesh of meshesOf(effect)) mesh.geometry.computeBoundingSphere();
      for (let elapsed = 0; elapsed <= 6; elapsed += 0.05) {
        effect.tick(elapsed, 1, false);
        for (const mesh of meshesOf(effect)) {
          const extent = mesh.geometry.boundingSphere?.radius ?? Number.POSITIVE_INFINITY;
          const reach = mesh.boundingSphere?.radius ?? 0;
          for (const pose of visiblePoses(mesh)) {
            expect(pose.position.length() + pose.size * extent).toBeLessThan(reach);
          }
        }
      }
    }
  });

  it('reuses its objects and buffers and never recompiles a material', () => {
    const effect = create();
    const resources = (): unknown[] =>
      meshesOf(effect).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        mesh.instanceMatrix,
        mesh.instanceMatrix.array,
        mesh.instanceColor,
        mesh.instanceColor?.array,
      ]);
    const materialVersions = (): number[] =>
      meshesOf(effect).map((mesh) => (mesh.material as Material).version);
    effect.tick(0, 1, false);
    const before = resources();
    const versions = materialVersions();
    for (let frame = 0; frame < 400; frame += 1)
      effect.tick(frame / 120, 0.5 + (frame % 10) / 10, frame % 50 === 0);
    const after = resources();
    expect(after).toHaveLength(before.length);
    after.forEach((resource, index) => expect(Object.is(resource, before[index])).toBe(true));
    expect(materialVersions()).toEqual(versions);
  });

  it('never intercepts picking', () => {
    const effect = create();
    effect.tick(0.3, 1.6, false);
    effect.group.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(0, 10, 0.17), new Vector3(0, -1, 0));
    expect(ray.intersectObject(effect.group, true)).toEqual([]);
  });
});

describe('disposal', () => {
  it('releases each owned resource exactly once', () => {
    const effect = create();
    effect.tick(0.5, 1, false);
    const meshes = meshesOf(effect);
    const geometries = new Set<BufferGeometry>(meshes.map((mesh) => mesh.geometry));
    const materials = new Set<Material>(meshes.map((mesh) => mesh.material as Material));
    const textures = new Set<Texture>();
    for (const material of materials) {
      if (material instanceof MeshStandardMaterial && material.emissiveMap)
        textures.add(material.emissiveMap);
    }
    expect(textures.size).toBe(1);
    const spies = [...geometries, ...materials, ...textures, ...meshes].map((resource) =>
      vi.spyOn(resource, 'dispose'),
    );

    effect.dispose();
    effect.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('leaves the host scene and its objects alone', () => {
    const effect = create();
    const parent = new Object3D();
    const geometry = new BoxGeometry();
    const material = new MeshBasicMaterial();
    const hostGeometry = vi.spyOn(geometry, 'dispose');
    const hostMaterial = vi.spyOn(material, 'dispose');
    const label = new Mesh(geometry, material);
    parent.add(effect.group);
    effect.group.add(label);

    effect.dispose();
    expect(effect.group.parent).toBe(parent);
    expect(effect.group.children).toEqual([label]);
    expect(hostGeometry).not.toHaveBeenCalled();
    expect(hostMaterial).not.toHaveBeenCalled();
    geometry.dispose();
    material.dispose();
  });

  it('ignores ticks after disposal', () => {
    const effect = create();
    effect.dispose();
    expect(() => effect.tick(0.5, 1, false)).not.toThrow();
    expect(effect.group.visible).toBe(false);
  });
});
