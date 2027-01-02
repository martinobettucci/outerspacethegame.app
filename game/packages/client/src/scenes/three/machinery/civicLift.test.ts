/** @verifies docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Texture,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CIVIC_LIFT_LANDINGS, createCivicLift, type CivicLift } from './civicLift';

const SEEDS = [0, 1, 7, 42, 2024, 0xffffffff];
const CLOSED_GAP = 0.038;
const OPEN_GAP = 0.114;

const meshesOf = (lift: CivicLift): Mesh[] => {
  const found: Mesh[] = [];
  lift.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
};
const named = (lift: CivicLift, name: string): Mesh => {
  const found = meshesOf(lift).find((mesh) => mesh.name === `civic-lift:${name}`);
  if (!found) throw new Error(`Missing mesh ${name}`);
  return found;
};
const pooled = (lift: CivicLift, name: string): InstancedMesh => {
  const found = named(lift, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
};
const materialOf = (mesh: Mesh): MeshStandardMaterial => {
  if (!(mesh.material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name} is not PBR`);
  return mesh.material;
};
const carHeight = (lift: CivicLift): number => named(lift, 'car').position.z;
/** Distance between the centres of a pair of leaves: pair 0 is the car, 1..4 the landings. */
const doorGap = (lift: CivicLift, pair: number): number => {
  const data = pooled(lift, 'glass').instanceMatrix.array;
  return (data[(pair * 2 + 1) * 16 + 13] ?? Number.NaN) - (data[pair * 2 * 16 + 13] ?? Number.NaN);
};
const landingAt = (height: number): number =>
  CIVIC_LIFT_LANDINGS.findIndex((z) => Math.abs(z - height) < 1e-9);
const snapshot = (lift: CivicLift): number[] => [
  carHeight(lift),
  named(lift, 'counterweight').position.z,
  ...['glass', 'mechanism', 'fans', 'sheaves'].flatMap((name) =>
    Array.from(pooled(lift, name).instanceMatrix.array),
  ),
];
const play = (
  lift: CivicLift,
  from: number,
  to: number,
  fps: number,
  activity: number,
  each?: () => void,
): void => {
  for (let frame = 0; frame <= Math.round((to - from) * fps); frame += 1) {
    lift.tick(from + frame / fps, activity, false);
    each?.();
  }
};
const triangles = (lift: CivicLift): number =>
  meshesOf(lift).reduce((sum, mesh) => {
    const count = (mesh.geometry.getIndex()?.count ?? Number.NaN) / 3;
    return sum + count * (mesh instanceof InstancedMesh ? mesh.count : 1);
  }, 0);
const extent = (lift: CivicLift): { min: Vector3; max: Vector3 } => {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const point = new Vector3();
  const instance = new Matrix4();
  lift.group.updateMatrixWorld(true);
  for (const mesh of meshesOf(lift)) {
    const position = mesh.geometry.getAttribute('position');
    for (let copy = 0; copy < (mesh instanceof InstancedMesh ? mesh.count : 1); copy += 1) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, instance);
      else instance.identity();
      for (let i = 0; i < position.count; i += 1) {
        point
          .set(position.getX(i), position.getY(i), position.getZ(i))
          .applyMatrix4(instance)
          .applyMatrix4(mesh.matrixWorld);
        min.min(point);
        max.max(point);
      }
    }
  }
  return { min, max };
};

describe('civic lift model', () => {
  it.each(SEEDS)('stays inside its patch and rendering budget for seed %i', (seed) => {
    const lift = createCivicLift(seed);
    expect(meshesOf(lift).length).toBeLessThan(11);
    expect(triangles(lift)).toBeGreaterThan(8_000);
    expect(triangles(lift)).toBeLessThanOrEqual(20_000);
    for (const seconds of [0, 3, 8]) {
      play(lift, Math.max(0, seconds - 5), seconds, 10, 1);
      const { min, max } = extent(lift);
      expect(Math.min(min.x, min.y)).toBeGreaterThanOrEqual(-0.5);
      expect(Math.max(max.x, max.y)).toBeLessThanOrEqual(0.5);
      expect(min.z).toBeGreaterThanOrEqual(-1e-6);
      expect(max.z).toBeLessThanOrEqual(1.05);
      expect(Math.min(max.x - min.x, max.y - min.y)).toBeGreaterThan(0.75);
      expect(max.z).toBeGreaterThan(0.95);
    }
    lift.dispose();
  });

  it('has finite attributes, unit normals and outward winding', () => {
    const lift = createCivicLift(7);
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (const { geometry } of meshesOf(lift)) {
      const position = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const index = geometry.getIndex();
      if (!index) throw new Error('Indexed geometry expected');
      let broken = 0;
      for (let i = 0; i < index.count; i += 3) {
        const at = index.getX(i);
        a.fromBufferAttribute(position, at);
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        normal.fromBufferAttribute(normals, at);
        const facing = b.cross(c).dot(normal);
        if (!(facing > 0) || Math.abs(normal.length() - 1) > 1e-4) broken += 1;
      }
      expect(broken).toBe(0);
    }
    lift.dispose();
  });

  it('is deterministic per seed and varies between seeds', () => {
    const colors = (seed: number): number[] => {
      const lift = createCivicLift(seed);
      const values = Array.from(named(lift, 'painted').geometry.getAttribute('color').array);
      lift.dispose();
      return values;
    };
    expect(colors(42)).toEqual(colors(42));
    expect(colors(42)).not.toEqual(colors(43));
    expect(colors(Number.NaN)).toEqual(colors(0));
  });

  it('uses opaque PBR surfaces, warm dim rooms and plain blended glass', () => {
    const lift = createCivicLift(1);
    const glass = pooled(lift, 'glass');
    for (const mesh of meshesOf(lift)) expect(materialOf(mesh).transparent).toBe(mesh === glass);
    expect(materialOf(glass).depthWrite).toBe(false);
    const image = materialOf(named(lift, 'windows')).emissiveMap?.image as unknown as { data: Uint8Array };
    const total = [0, 0, 0, 0];
    image.data.forEach((value, i) => {
      total[i % 4] = (total[i % 4] ?? 0) + value / (image.data.length / 4);
    });
    const [red = 0, green = 0, blue = 0] = total;
    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
    expect(red).toBeLessThan(150);
    lift.dispose();
  });
});

describe('civic lift motion', () => {
  it('opens, closes and only then departs', () => {
    const lift = createCivicLift(42);
    play(lift, 0, 0, 30, 1);
    expect([carHeight(lift), doorGap(lift, 0)]).toEqual([0.05, expect.closeTo(CLOSED_GAP, 6)]);
    play(lift, 0, 3, 30, 1);
    expect([carHeight(lift), doorGap(lift, 0), doorGap(lift, 1)]).toEqual([
      0.05,
      expect.closeTo(OPEN_GAP, 6),
      expect.closeTo(OPEN_GAP, 6),
    ]);
    play(lift, 3, 6, 30, 1);
    expect([carHeight(lift), doorGap(lift, 0)]).toEqual([0.05, expect.closeTo(CLOSED_GAP, 6)]);
    play(lift, 6, 8, 30, 1);
    expect(carHeight(lift)).toBeGreaterThan(0.05);
    expect(landingAt(carHeight(lift))).toBe(-1);
    lift.dispose();
  });

  it.each(SEEDS)('keeps every interlock over a full round for seed %i', (seed) => {
    const lift = createCivicLift(seed);
    const visited = new Set<number>();
    let previous = carHeight(lift);
    let faults = 0;
    play(lift, 0, 70, 30, 1, () => {
      const height = carHeight(lift);
      const docked = landingAt(height);
      const opened = doorGap(lift, 0) > CLOSED_GAP + 1e-6;
      if (opened && docked < 0) faults += 1;
      if (opened) visited.add(docked);
      for (let landing = 0; landing < 4; landing += 1) {
        const expected = landing === docked ? doorGap(lift, 0) : CLOSED_GAP;
        if (Math.abs(doorGap(lift, landing + 1) - expected) > 1e-6) faults += 1;
      }
      if (Math.abs(height + named(lift, 'counterweight').position.z - 0.865) > 1e-9) faults += 1;
      if (Math.abs(height - previous) * 30 > 0.17) faults += 1;
      previous = height;
    });
    expect(faults).toBe(0);
    expect([...visited].sort()).toEqual([0, 1, 2, 3]);
    lift.dispose();
  });

  it('is independent of frame rate and absorbs long stalls', () => {
    const [slow, fast] = [createCivicLift(7), createCivicLift(7)];
    play(slow, 100, 137, 2, 0.8);
    play(fast, 100, 137, 240, 0.8);
    const reference = snapshot(fast);
    const drift = Math.max(
      ...snapshot(slow).map((value, i) => Math.abs(value - (reference[i] ?? Number.NaN))),
    );
    expect(drift).toBeLessThan(1e-4);
    const before = carHeight(slow);
    slow.tick(9_999, 1, false);
    expect(Math.abs(carHeight(slow) - before)).toBeLessThan(0.1);
    slow.dispose();
    fast.dispose();
  });

  it('parks at a landing with closed doors when activity is zero', () => {
    const idle = createCivicLift(3);
    const start = snapshot(idle);
    play(idle, 0, 30, 10, 0);
    expect(snapshot(idle)).toEqual(start);
    for (const interruption of [1.2, 3, 8]) {
      const lift = createCivicLift(3);
      play(lift, 0, interruption, 30, 1);
      play(lift, interruption, interruption + 30, 30, 0);
      expect(landingAt(carHeight(lift))).toBeGreaterThanOrEqual(0);
      expect(doorGap(lift, 0)).toBeCloseTo(CLOSED_GAP, 6);
      const parked = snapshot(lift);
      play(lift, interruption + 30, interruption + 40, 30, 0);
      expect(snapshot(lift)).toEqual(parked);
      lift.dispose();
    }
    idle.dispose();
  });

  it('holds one docked still image under reduced motion, then resumes smoothly', () => {
    const lift = createCivicLift(42);
    play(lift, 0, 8, 30, 1);
    lift.tick(8.1, 1, true);
    const still = snapshot(lift);
    const versions = ['glass', 'mechanism', 'fans', 'sheaves'].map(
      (name) => pooled(lift, name).instanceMatrix.version,
    );
    expect(landingAt(carHeight(lift))).toBeGreaterThanOrEqual(0);
    expect(doorGap(lift, 0)).toBeCloseTo(CLOSED_GAP, 6);
    for (let frame = 0; frame < 200; frame += 1) lift.tick(8.1 + frame / 5, 1, true);
    expect(snapshot(lift)).toEqual(still);
    expect(
      ['glass', 'mechanism', 'fans', 'sheaves'].map((name) => pooled(lift, name).instanceMatrix.version),
    ).toEqual(versions);
    lift.tick(48, 1, false);
    expect(carHeight(lift)).toBe(still[0]);
    lift.dispose();
  });

  it('survives invalid input and keeps its buffers', () => {
    const lift = createCivicLift(Number.POSITIVE_INFINITY);
    const buffers = meshesOf(lift).map((mesh) =>
      mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : mesh.geometry,
    );
    const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -5, 1e12];
    for (const seconds of bad) for (const activity of bad) lift.tick(seconds, activity, false);
    play(lift, 0, 20, 30, 5);
    expect(snapshot(lift).every(Number.isFinite)).toBe(true);
    expect(carHeight(lift)).toBeGreaterThanOrEqual(0.05);
    expect(carHeight(lift)).toBeLessThanOrEqual(0.815);
    meshesOf(lift).forEach((mesh, i) => {
      expect(mesh instanceof InstancedMesh ? mesh.instanceMatrix.array : mesh.geometry).toBe(buffers[i]);
    });
    lift.dispose();
  });
});

describe('civic lift ownership', () => {
  it('releases each owned resource once and leaves host objects alone', () => {
    const lift = createCivicLift(1);
    const parent = new Group();
    parent.add(lift.group);
    const meshes = meshesOf(lift);
    const released = vi.fn();
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set(meshes.map(materialOf));
    const textures = new Set<Texture>();
    for (const { emissiveMap, roughnessMap, metalnessMap } of materials) {
      for (const map of [emissiveMap, roughnessMap, metalnessMap]) if (map) textures.add(map);
    }
    geometries.forEach((geometry) => geometry.addEventListener('dispose', released));
    materials.forEach((material) => material.addEventListener('dispose', released));
    textures.forEach((texture) => texture.addEventListener('dispose', released));
    const hostDisposed = vi.fn();
    const guest = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    guest.geometry.addEventListener('dispose', hostDisposed);
    guest.material.addEventListener('dispose', hostDisposed);
    lift.group.add(guest);

    lift.dispose();
    lift.dispose();
    expect(textures.size).toBe(2);
    expect(released).toHaveBeenCalledTimes(geometries.size + materials.size + textures.size);
    expect(hostDisposed).not.toHaveBeenCalled();
    expect(guest.parent).toBe(lift.group);
    expect(parent.children).toHaveLength(0);

    const last = snapshot(lift);
    play(lift, 0, 12, 10, 1);
    expect(snapshot(lift)).toEqual(last);
  });
});
