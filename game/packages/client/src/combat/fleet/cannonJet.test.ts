/** @verifies docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
// @vitest-environment node
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CANNON_JET_SECONDS, cannonJet, type CannonJet } from './cannonJet';

type JetMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type JetPool = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const MAX_X = 0.94;
const MAX_RADIUS = 0.21;
const TOLERANCE = 1e-6;
/** Instances at or below this scale are unborn or spent. */
const SPENT = 1e-4;

const LAYERS = ['core', 'wave', 'diamonds', 'filaments-a', 'filaments-b', 'flecks', 'smoke'] as const;
type LayerName = (typeof LAYERS)[number];

function meshesOf(jet: CannonJet): JetMesh[] {
  const found: JetMesh[] = [];
  jet.group.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object as JetMesh);
  });
  return found;
}

function layer(jet: CannonJet, name: LayerName): JetMesh {
  const mesh = meshesOf(jet).find((candidate) => candidate.name === `cannon-jet:${name}`);
  if (mesh === undefined) throw new Error(`missing layer ${name}`);
  return mesh;
}

function pool(jet: CannonJet, name: LayerName): JetPool {
  const mesh = layer(jet, name);
  if (!(mesh instanceof THREE.InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh as JetPool;
}

function visibleLayers(jet: CannonJet): string[] {
  if (!jet.group.visible) return [];
  return meshesOf(jet)
    .filter((mesh) => mesh.visible)
    .map((mesh) => mesh.name.replace('cannon-jet:', ''))
    .sort();
}

function instances(mesh: JetPool): Array<{ position: THREE.Vector3; scale: THREE.Vector3 }> {
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  return Array.from({ length: mesh.count }, (_, i) => {
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    mesh.getMatrixAt(i, matrix);
    matrix.decompose(position, quaternion, scale);
    return { position, scale };
  });
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Everything the renderer would read from the visible layers. */
function snapshot(jet: CannonJet): unknown {
  jet.group.updateMatrixWorld(true);
  return meshesOf(jet)
    .filter((mesh) => mesh.visible)
    .map((mesh) => ({
      name: mesh.name,
      matrix: Array.from(mesh.matrixWorld.elements),
      instances: mesh instanceof THREE.InstancedMesh ? Array.from(mesh.instanceMatrix.array) : [],
      emissive: mesh.material.emissive.toArray(),
      intensity: mesh.material.emissiveIntensity,
      opacity: mesh.material.opacity,
    }));
}

/** Bounds of every transformed vertex, measured in the space of the group's parent. */
function extent(jet: CannonJet): { minX: number; maxX: number; radius: number } {
  const result = { minX: Infinity, maxX: -Infinity, radius: 0 };
  const vertex = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  jet.group.updateMatrixWorld(true);
  for (const mesh of meshesOf(jet)) {
    if (!mesh.visible) continue;
    const position = mesh.geometry.getAttribute('position');
    const pooled = mesh instanceof THREE.InstancedMesh ? (mesh as JetPool) : undefined;
    const copies = pooled?.count ?? 1;
    for (let copy = 0; copy < copies; copy += 1) {
      matrix.identity();
      pooled?.getMatrixAt(copy, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < position.count; i += 1) {
        vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
        result.minX = Math.min(result.minX, vertex.x);
        result.maxX = Math.max(result.maxX, vertex.x);
        result.radius = Math.max(result.radius, Math.hypot(vertex.y, vertex.z));
      }
    }
  }
  return result;
}

describe('cannonJet lifetime', () => {
  it('starts hidden', () => {
    expect(cannonJet(1).group.visible).toBe(false);
  });

  it.each([-1, -0.0001, CANNON_JET_SECONDS, 0.8401, 60, Number.NaN, Infinity, -Infinity])(
    'is hidden at age %s, in both motion modes',
    (age) => {
      const jet = cannonJet(1);
      for (const reduced of [false, true]) {
        jet.tick(0.1, 1, reduced);
        expect(jet.group.visible).toBe(true);
        jet.tick(age, 1, reduced);
        expect(jet.group.visible).toBe(false);
      }
    },
  );

  it('can be fired again after it ends', () => {
    const jet = cannonJet(1);
    jet.tick(0.05, 1, false);
    const first = snapshot(jet);
    jet.tick(2, 1, false);
    jet.tick(0.05, 1, false);
    expect(jet.group.visible).toBe(true);
    expect(snapshot(jet)).toEqual(first);
  });
});

describe('cannonJet physical sequence', () => {
  it.each<[number, LayerName[]]>([
    [0, ['core', 'diamonds', 'flecks', 'wave']],
    [0.1, ['core', 'diamonds', 'filaments-a', 'filaments-b', 'flecks', 'smoke', 'wave']],
    [0.24, ['diamonds', 'filaments-a', 'filaments-b', 'flecks', 'smoke']],
    [0.4, ['filaments-a', 'filaments-b', 'flecks', 'smoke']],
    [0.5, ['flecks', 'smoke']],
    [0.7, ['smoke']],
  ])('shows the expected layers at %s s', (age, expected) => {
    const jet = cannonJet(7);
    jet.tick(age, 1, false);
    expect(visibleLayers(jet)).toEqual(expected);
  });

  it('opens with a nearly white core that turns amber as it dies', () => {
    const jet = cannonJet(7);
    const core = layer(jet, 'core');
    jet.tick(0, 1, false);
    expect(core.scale.x).toBeGreaterThan(0.1);

    jet.tick(0.02, 1, false);
    const early = core.material.emissive.clone();
    const earlyRadius = core.scale.y;
    expect(Math.min(early.r, early.g, early.b) / Math.max(early.r, early.g, early.b)).toBeGreaterThan(0.75);
    expect(core.material.emissiveIntensity).toBeGreaterThan(1);

    jet.tick(0.13, 1, false);
    const late = core.material.emissive;
    expect(late.b / late.r).toBeLessThan(early.b / early.r);
    expect(core.scale.y).toBeLessThan(earlyRadius / 2);
  });

  it('swells once and never strobes', () => {
    const jet = cannonJet(7);
    const core = layer(jet, 'core');
    let previous = 0;
    let reversals = 0;
    let rising = true;
    for (let frame = 0; frame < 48; frame += 1) {
      jet.tick(frame / 240, 1, false);
      const light = core.visible ? core.scale.x * core.scale.y * core.material.emissiveIntensity : 0;
      if (rising ? light < previous - 1e-9 : light > previous + 1e-9) {
        rising = !rising;
        reversals += 1;
      }
      previous = light;
    }
    expect(reversals).toBe(1);
  });

  it('expands the pressure wave quickly, then slows and fades it', () => {
    const jet = cannonJet(7);
    const wave = layer(jet, 'wave');
    const samples = [0.02, 0.06, 0.1, 0.14, 0.18].map((age) => {
      jet.tick(age, 1, false);
      return { radius: wave.scale.y, x: wave.position.x, opacity: wave.material.opacity };
    });
    let lastGrowth = Infinity;
    for (let i = 1; i < samples.length; i += 1) {
      const now = samples[i];
      const before = samples[i - 1];
      if (now === undefined || before === undefined) throw new Error('missing sample');
      const growth = now.radius - before.radius;
      expect(growth).toBeGreaterThan(0);
      expect(growth).toBeLessThan(lastGrowth);
      expect(now.x).toBeGreaterThan(before.x);
      expect(now.opacity).toBeLessThan(before.opacity);
      lastGrowth = growth;
    }
  });

  it('lights the diamonds from the muzzle out and loses the farthest first', () => {
    const jet = cannonJet(7);
    const diamonds = pool(jet, 'diamonds');
    const alive = (age: number): boolean[] => {
      jet.tick(age, 1, false);
      return instances(diamonds).map(({ scale }) => scale.y > SPENT);
    };
    expect(alive(0.018)).toEqual([true, false, false, false, false]);
    expect(alive(0.1)).toEqual([true, true, true, true, true]);
    expect(alive(0.2)).toEqual([true, true, true, true, false]);
    expect(alive(0.28)).toEqual([true, false, false, false, false]);
  });

  it('keeps the diamonds on the axis, in order, closing up as pressure falls', () => {
    const jet = cannonJet(7);
    const diamonds = pool(jet, 'diamonds');
    const positions = (age: number): THREE.Vector3[] => {
      jet.tick(age, 1, false);
      return instances(diamonds).map(({ position }) => position);
    };
    const early = positions(0.06);
    const late = positions(0.22);
    for (const { y, z } of early) expect(Math.hypot(y, z)).toBeLessThan(TOLERANCE);
    for (let i = 1; i < early.length; i += 1) {
      expect(early[i]?.x).toBeGreaterThan(early[i - 1]?.x ?? Infinity);
      expect(late[i]?.x).toBeLessThan(early[i]?.x ?? -Infinity);
    }
  });

  it('gives the diamonds a six-sided section', () => {
    const position = layer(cannonJet(7), 'diamonds').geometry.getAttribute('position');
    const corners = new Set<number>();
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      const z = position.getZ(i);
      if (Math.hypot(y, z) < 0.99) continue;
      corners.add(Math.round(((Math.atan2(z, y) * 180) / Math.PI + 360) % 360) % 360);
    }
    expect(corners.size).toBe(6);
  });

  it('turns the two filament sheaves in opposite directions and keeps them faint', () => {
    const jet = cannonJet(7);
    const a = layer(jet, 'filaments-a');
    const b = layer(jet, 'filaments-b');
    jet.tick(0.08, 1, false);
    const [startA, startB] = [a.rotation.x, b.rotation.x];
    jet.tick(0.2, 1, false);
    expect(a.rotation.x).toBeGreaterThan(startA);
    expect(b.rotation.x).toBeLessThan(startB);
    for (let age = 0; age < 0.44; age += 0.02) {
      jet.tick(age, 1, false);
      if (a.visible) expect(a.material.opacity).toBeLessThanOrEqual(0.4);
      if (b.visible) expect(b.material.opacity).toBeLessThanOrEqual(0.4);
    }
  });

  it('throws the flecks on true parabolas under one constant gravity', () => {
    const jet = cannonJet(7);
    const flecks = pool(jet, 'flecks');
    const step = 0.06;
    const at = (age: number): THREE.Vector3[] => {
      jet.tick(age, 1, false);
      return instances(flecks).map(({ position }) => position);
    };
    const first = at(0.1);
    const second = at(0.1 + step);
    const third = at(0.1 + 2 * step);
    first.forEach((a, i) => {
      const b = second[i];
      const c = third[i];
      if (b === undefined || c === undefined) throw new Error('missing fleck');
      expect(b.x).toBeGreaterThan(a.x);
      expect(a.x - 2 * b.x + c.x).toBeCloseTo(0, 5);
      expect(a.z - 2 * b.z + c.z).toBeCloseTo(0, 5);
      expect((a.y - 2 * b.y + c.y) / step ** 2).toBeCloseTo(-1.5, 2);
    });
  });

  it('cools the flecks in flight', () => {
    const jet = cannonJet(7);
    const { material } = layer(jet, 'flecks');
    jet.tick(0.05, 1, false);
    const hot = material.emissiveIntensity * material.emissive.r;
    jet.tick(0.45, 1, false);
    expect(material.emissiveIntensity * material.emissive.r).toBeLessThan(hot / 4);
  });

  it('lets the smoke spread, rise, cool and thin out to nothing', () => {
    const jet = cannonJet(7);
    const smoke = pool(jet, 'smoke');
    const sample = (age: number) => {
      jet.tick(age, 1, false);
      const puffs = instances(smoke);
      return {
        height: mean(puffs.map(({ position }) => position.y)),
        radius: mean(puffs.map(({ scale }) => scale.x)),
        glow: smoke.material.emissiveIntensity,
        opacity: smoke.material.opacity,
      };
    };
    const young = sample(0.2);
    const grown = sample(0.4);
    const old = sample(0.7);
    const last = sample(0.839);
    expect(grown.radius).toBeGreaterThan(young.radius);
    expect(old.height).toBeGreaterThan(young.height);
    expect(grown.glow).toBeLessThan(young.glow);
    expect(old.glow).toBe(0);
    expect(old.opacity).toBeLessThan(grown.opacity);
    expect(last.opacity).toBeLessThan(0.01);
  });
});

describe('cannonJet envelope', () => {
  it.each([0, 1, 42, 9999, -3.5])('keeps every vertex inside the envelope for seed %s', (seed) => {
    const jet = cannonJet(seed);
    const total = { minX: Infinity, maxX: -Infinity, radius: 0 };
    const measure = (): void => {
      const { minX, maxX, radius } = extent(jet);
      total.minX = Math.min(total.minX, minX);
      total.maxX = Math.max(total.maxX, maxX);
      total.radius = Math.max(total.radius, radius);
    };
    for (const heat of [0, 1]) {
      for (let age = 0; age < CANNON_JET_SECONDS; age += 0.02) {
        jet.tick(age, heat, false);
        measure();
      }
      jet.tick(0.1, heat, true);
      measure();
    }
    expect(total.minX).toBeGreaterThanOrEqual(-TOLERANCE);
    expect(total.maxX).toBeLessThanOrEqual(MAX_X + TOLERANCE);
    expect(total.radius).toBeLessThanOrEqual(MAX_RADIUS + TOLERANCE);
  });

  it('fills enough of the envelope to read at small sizes', () => {
    const jet = cannonJet(7);
    jet.tick(0.1, 1, false);
    const { minX, maxX, radius } = extent(jet);
    expect(maxX - minX).toBeGreaterThan(0.6);
    expect(radius).toBeGreaterThan(0.12);
  });

  it('gives the pools a culling sphere that covers every pose', () => {
    const jet = cannonJet(7);
    for (const name of ['diamonds', 'flecks', 'smoke'] as const) {
      const sphere = pool(jet, name).boundingSphere;
      if (sphere === null) throw new Error('missing culling sphere');
      for (const x of [0, MAX_X]) {
        expect(sphere.containsPoint(new THREE.Vector3(x, MAX_RADIUS, 0))).toBe(true);
      }
    }
  });
});

describe('cannonJet resources', () => {
  it('uses only solid PBR meshes, with no lights, sprites, points or textures', () => {
    const jet = cannonJet(3);
    expect(meshesOf(jet).map((mesh) => mesh.name.replace('cannon-jet:', ''))).toEqual([...LAYERS]);
    jet.group.traverse((object) => {
      if (object !== jet.group) expect(object).toBeInstanceOf(THREE.Mesh);
    });
    for (const mesh of meshesOf(jet)) {
      expect(mesh.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(mesh.material.map).toBeNull();
      expect(mesh.material.emissiveMap).toBeNull();
      expect(mesh.castShadow).toBe(false);
      mesh.geometry.computeBoundingBox();
      const size = mesh.geometry.boundingBox?.getSize(new THREE.Vector3());
      expect(Math.min(size?.x ?? 0, size?.y ?? 0, size?.z ?? 0)).toBeGreaterThan(0.01);
    }
  });

  it('stays within eight draw calls and a small triangle budget', () => {
    const jet = cannonJet(3);
    let triangles = 0;
    for (const mesh of meshesOf(jet)) {
      // Three draws transparent double-sided materials twice.
      expect(mesh.material.side).toBe(THREE.FrontSide);
      const { geometry } = mesh;
      const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
      triangles += (corners / 3) * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
    }
    expect(triangles).toBeLessThan(6000);
    for (let age = 0; age < CANNON_JET_SECONDS; age += 0.01) {
      jet.tick(age, 1, false);
      expect(visibleLayers(jet).length).toBeLessThanOrEqual(8);
    }
  });

  it('keeps the same objects and static buffers across a whole shot', () => {
    const jet = cannonJet(3);
    const inventory = () =>
      meshesOf(jet).map((mesh) => ({
        mesh,
        geometry: mesh.geometry,
        material: mesh.material,
        position: mesh.geometry.getAttribute('position').array,
        matrices: mesh instanceof THREE.InstancedMesh ? mesh.instanceMatrix.array : null,
      }));
    const before = inventory();
    const materialVersions = before.map(({ material }) => material.version);
    const geometryVersions = before.map(
      ({ geometry }) => (geometry.getAttribute('position') as THREE.BufferAttribute).version,
    );
    for (let frame = 0; frame < 220; frame += 1) jet.tick(frame / 240, 1, false);

    const after = inventory();
    expect(after.length).toBe(before.length);
    after.forEach((entry, i) => {
      const original = before[i];
      expect(entry.mesh).toBe(original?.mesh);
      expect(entry.geometry).toBe(original?.geometry);
      expect(entry.material).toBe(original?.material);
      expect(entry.position).toBe(original?.position);
      expect(entry.matrices).toBe(original?.matrices);
      // No shader recompilation and no geometry upload.
      expect(entry.material.version).toBe(materialVersions[i]);
      expect((entry.geometry.getAttribute('position') as THREE.BufferAttribute).version).toBe(
        geometryVersions[i],
      );
    });
  });

  it('caps emission and keeps opacity valid', () => {
    const jet = cannonJet(3);
    for (let age = 0; age < CANNON_JET_SECONDS; age += 0.01) {
      jet.tick(age, 1, false);
      for (const { material } of meshesOf(jet)) {
        expect(material.emissiveIntensity).toBeGreaterThanOrEqual(0);
        expect(material.emissiveIntensity).toBeLessThanOrEqual(1.6);
        expect(material.opacity).toBeGreaterThanOrEqual(0);
        expect(material.opacity).toBeLessThanOrEqual(1);
      }
    }
  });

  it('never intercepts picking', () => {
    const jet = cannonJet(3);
    jet.tick(0.05, 1, false);
    jet.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.1, 1, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(jet.group, true)).toEqual([]);
  });
});

describe('cannonJet determinism and inputs', () => {
  it('reproduces a seed and varies between seeds, including fractional ones', () => {
    const pose = (seed: number): unknown => {
      const jet = cannonJet(seed);
      jet.tick(0.2, 0.8, false);
      return snapshot(jet);
    };
    expect(pose(12)).toEqual(pose(12));
    expect(pose(12)).not.toEqual(pose(13));
    expect(pose(0.1)).not.toEqual(pose(0.2));
  });

  it('gives the same image whatever the frame rate, even when rewound', () => {
    const direct = cannonJet(5);
    direct.tick(0.25, 0.7, false);
    const expected = snapshot(direct);
    for (const rate of [12, 60, 240]) {
      const jet = cannonJet(5);
      for (let frame = 0; frame / rate < 0.25; frame += 1) jet.tick(frame / rate, 0.7, false);
      jet.tick(0.25, 0.7, false);
      expect(snapshot(jet)).toEqual(expected);
    }
    direct.tick(0.6, 0.7, false);
    direct.tick(0.25, 0.7, false);
    expect(snapshot(direct)).toEqual(expected);
  });

  it('dims with low heat but stays visible', () => {
    const jet = cannonJet(5);
    const core = layer(jet, 'core');
    jet.tick(0.03, 1, false);
    const hot = { intensity: core.material.emissiveIntensity, length: core.scale.x };
    jet.tick(0.03, 0, false);
    expect(core.visible).toBe(true);
    expect(core.material.emissiveIntensity).toBeGreaterThan(0);
    expect(core.material.emissiveIntensity).toBeLessThan(hot.intensity);
    expect(core.scale.x).toBeLessThan(hot.length);
  });

  it.each([
    [Number.NaN, 0],
    [-Infinity, 0],
    [-4, 0],
    [Infinity, 1],
    [12, 1],
  ])('treats heat %s as %s', (heat, equivalent) => {
    const actual = cannonJet(5);
    const expected = cannonJet(5);
    actual.tick(0.15, heat, false);
    expected.tick(0.15, equivalent, false);
    expect(snapshot(actual)).toEqual(snapshot(expected));
  });

  it.each([Number.NaN, Infinity, -Infinity, Number.MAX_VALUE, -0])('stays finite with seed %s', (seed) => {
    const jet = cannonJet(seed);
    jet.tick(0.12, 1, false);
    const { minX, maxX, radius } = extent(jet);
    expect([minX, maxX, radius].every(Number.isFinite)).toBe(true);
  });
});

describe('cannonJet reduced motion', () => {
  it('holds one complete, motionless composition for the whole window', () => {
    const jet = cannonJet(9);
    jet.tick(0, 0.8, true);
    const still = snapshot(jet);
    expect(visibleLayers(jet)).toEqual([...LAYERS].sort());
    for (const age of [0.01, 0.1, 0.3, 0.6, 0.839]) {
      jet.tick(age, 0.8, true);
      expect(jet.group.visible).toBe(true);
      expect(snapshot(jet)).toEqual(still);
    }
  });

  it('uploads nothing after its first pose', () => {
    const jet = cannonJet(9);
    const { instanceMatrix } = pool(jet, 'smoke');
    jet.tick(0, 1, true);
    const { version } = instanceMatrix;
    for (let frame = 1; frame < 40; frame += 1) jet.tick(frame / 60, 1, true);
    expect(instanceMatrix.version).toBe(version);
  });

  it('is dimmer than full motion, and heat changes only its glow', () => {
    const jet = cannonJet(9);
    const core = layer(jet, 'core');
    jet.tick(0.04, 1, false);
    const full = core.material.emissiveIntensity;
    jet.tick(0.04, 1, true);
    const calm = core.material.emissiveIntensity;
    const hotExtent = extent(jet);
    expect(calm).toBeLessThan(full * 0.6);
    jet.tick(0.04, 0, true);
    expect(core.material.emissiveIntensity).toBeLessThan(calm);
    expect(extent(jet)).toEqual(hotExtent);
  });

  it('switches cleanly between modes in the middle of a shot', () => {
    const jet = cannonJet(9);
    jet.tick(0.2, 1, false);
    const moving = snapshot(jet);
    jet.tick(0.2, 1, true);
    expect(snapshot(jet)).not.toEqual(moving);
    jet.tick(0.2, 1, false);
    expect(snapshot(jet)).toEqual(moving);
  });
});

describe('cannonJet disposal', () => {
  it('releases each owned resource exactly once', () => {
    const jet = cannonJet(2);
    const spies = meshesOf(jet).flatMap((mesh) => [
      vi.spyOn(mesh.geometry, 'dispose'),
      vi.spyOn(mesh.material, 'dispose'),
    ]);
    const poolSpies = (['diamonds', 'flecks', 'smoke'] as const).map((name) =>
      vi.spyOn(pool(jet, name), 'dispose'),
    );
    jet.dispose();
    jet.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of poolSpies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('stays hidden and harmless when ticked afterwards', () => {
    const jet = cannonJet(2);
    jet.tick(0.1, 1, false);
    jet.dispose();
    expect(jet.group.visible).toBe(false);
    expect(() => jet.tick(0.1, 1, false)).not.toThrow();
    expect(jet.group.visible).toBe(false);
  });

  it('leaves the parent, foreign children and other jets alone', () => {
    const parent = new THREE.Group();
    const jet = cannonJet(2);
    const twin = cannonJet(2);
    const foreign = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    parent.add(jet.group, twin.group);
    jet.group.add(foreign);
    const spies = [
      vi.spyOn(foreign.geometry, 'dispose'),
      vi.spyOn(foreign.material, 'dispose'),
      ...meshesOf(twin).map((mesh) => vi.spyOn(mesh.geometry, 'dispose')),
    ];
    jet.dispose();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(foreign.parent).toBe(jet.group);
    expect(jet.group.parent).toBe(parent);
    twin.tick(0.1, 1, false);
    expect(twin.group.visible).toBe(true);
  });
});
