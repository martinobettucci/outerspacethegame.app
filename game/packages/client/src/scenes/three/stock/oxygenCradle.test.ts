/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  Box3,
  BufferGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Points,
  Sprite,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { oxygenCradle, type OxygenCradle } from './oxygenCradle';

interface Disposable {
  dispose(): void;
}

const BOTTLE_X = [-0.275, 0, 0.275] as const;
const PUFFS_PER_VALVE = 6;
const LIMIT = 0.46 + 1e-4;

function drawables(prop: OxygenCradle): Mesh[] {
  const found: Mesh[] = [];
  prop.group.traverse((object) => {
    if (object instanceof Mesh) found.push(object);
  });
  return found;
}

function meshNamed(prop: OxygenCradle, name: string): Mesh {
  const found = prop.group.getObjectByName(`oxygen-cradle:${name}`);
  if (!(found instanceof Mesh)) throw new Error(`mesh ${name} not found`);
  return found;
}

function instancesNamed(prop: OxygenCradle, name: string): InstancedMesh {
  const found = meshNamed(prop, name);
  if (!(found instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return found;
}

function materialOf(mesh: Mesh): MeshStandardMaterial {
  if (!(mesh.material instanceof MeshStandardMaterial)) {
    throw new Error(`${mesh.name} must use one standard material`);
  }
  return mesh.material;
}

function instanceMatrix(mesh: InstancedMesh, index: number): Matrix4 {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
}

function instancePosition(mesh: InstancedMesh, index: number): Vector3 {
  return new Vector3().setFromMatrixPosition(instanceMatrix(mesh, index));
}

/** Visits every vertex in group space, expanding instances. */
function eachVertex(mesh: Mesh, visit: (point: Vector3) => void): void {
  const position = mesh.geometry.getAttribute('position');
  const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
  const point = new Vector3();
  for (let copy = 0; copy < copies; copy += 1) {
    const matrix = mesh instanceof InstancedMesh ? instanceMatrix(mesh, copy) : new Matrix4();
    for (let i = 0; i < position.count; i += 1) {
      visit(point.fromBufferAttribute(position, i).applyMatrix4(matrix));
    }
  }
}

function boundsOf(meshes: readonly Mesh[]): Box3 {
  const box = new Box3();
  for (const mesh of meshes) eachVertex(mesh, (point) => box.expandByPoint(point));
  return box;
}

function solids(prop: OxygenCradle): Mesh[] {
  return drawables(prop).filter((mesh) => mesh.name !== 'oxygen-cradle:vapour');
}

/** Decodes the value a needle points at, from its rotation about +Z. */
function needleReading(prop: OxygenCradle, bottle: number): number {
  const direction = new Vector3(0, 1, 0).transformDirection(
    instanceMatrix(instancesNamed(prop, 'needles'), bottle),
  );
  const angle = Math.atan2(-direction.x, direction.y);
  return (0.75 * Math.PI - angle) / (1.5 * Math.PI);
}

function capLift(prop: OxygenCradle, valve: number): number {
  return instancePosition(instancesNamed(prop, 'relief-caps'), valve).y - 1.1;
}

function puffColors(prop: OxygenCradle): InstancedBufferAttribute {
  const color = instancesNamed(prop, 'vapour').geometry.getAttribute('color');
  if (!(color instanceof InstancedBufferAttribute)) throw new Error('puff colour not instanced');
  return color;
}

function valveAlpha(prop: OxygenCradle, valve: number): number {
  const colors = puffColors(prop);
  let sum = 0;
  for (let k = 0; k < PUFFS_PER_VALVE; k += 1) sum += colors.getW(valve * PUFFS_PER_VALVE + k);
  return sum;
}

function puffRadius(prop: OxygenCradle, puff: number): number {
  return new Vector3().setFromMatrixScale(
    instanceMatrix(instancesNamed(prop, 'vapour'), puff),
  ).x;
}

/** Everything `tick` may change, as plain numbers. */
function pose(prop: OxygenCradle): number[] {
  return [
    ...Array.from(instancesNamed(prop, 'needles').instanceMatrix.array),
    ...Array.from(instancesNamed(prop, 'relief-caps').instanceMatrix.array),
    ...Array.from(instancesNamed(prop, 'vapour').instanceMatrix.array),
    ...Array.from(puffColors(prop).array),
    instancesNamed(prop, 'vapour').visible ? 1 : 0,
  ];
}

function allFinite(values: readonly number[]): boolean {
  return values.every((value) => Number.isFinite(value));
}

function versions(prop: OxygenCradle): number[] {
  return [
    instancesNamed(prop, 'needles').instanceMatrix.version,
    instancesNamed(prop, 'relief-caps').instanceMatrix.version,
    instancesNamed(prop, 'vapour').instanceMatrix.version,
    puffColors(prop).version,
  ];
}

function largestGap(a: readonly number[], b: readonly number[]): number {
  expect(a.length).toBe(b.length);
  return a.reduce((gap, value, i) => Math.max(gap, Math.abs(value - (b[i] ?? Number.NaN))), 0);
}

/** Runs a working store until valve 0 has just begun to lift; returns that time. */
function runToOpening(prop: OxygenCradle): number {
  const step = 1 / 120;
  let rested = false;
  for (let frame = 0; frame < 120 * 15; frame += 1) {
    const time = frame * step;
    prop.tick(time, 0.8, 1, false);
    const lifted = capLift(prop, 0) > 1e-6;
    if (!lifted && valveAlpha(prop, 0) === 0) rested = true;
    if (rested && lifted) return time;
  }
  throw new Error('valve 0 never opened');
}

describe('oxygenCradle structure', () => {
  it('stays within the draw budget with one material per mesh', () => {
    const prop = oxygenCradle(7);
    const meshes = drawables(prop);
    expect(meshes.length).toBe(11);
    // One shadow-casting light adds one draw per caster.
    expect(meshes.length + meshes.filter((mesh) => mesh.castShadow).length).toBeLessThanOrEqual(17);
    for (const mesh of meshes) expect(Array.isArray(mesh.material)).toBe(false);
    prop.dispose();
  });

  it('uses untextured PBR surfaces and no sprites, points or lights', () => {
    const prop = oxygenCradle(7);
    prop.group.traverse((object) => {
      expect(object instanceof Sprite).toBe(false);
      expect(object instanceof Points).toBe(false);
      expect(object instanceof Light).toBe(false);
    });
    for (const mesh of drawables(prop)) {
      const material = materialOf(mesh);
      expect(material.map).toBeNull();
      expect(material.normalMap).toBeNull();
      expect(material.emissive.getHex()).toBe(0);
      expect(material.vertexColors).toBe(true);
      expect(material.transparent).toBe(mesh.name === 'oxygen-cradle:vapour');
    }
    expect(materialOf(meshNamed(prop, 'vapour')).depthWrite).toBe(false);
    prop.dispose();
  });

  it('keeps the triangle count bounded', () => {
    const prop = oxygenCradle(7);
    let triangles = 0;
    for (const mesh of drawables(prop)) {
      const count = mesh.geometry.getIndex()?.count ?? 0;
      expect(count).toBeGreaterThan(0);
      triangles += (count / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
    }
    expect(triangles).toBeLessThan(60_000);
    prop.dispose();
  });

  it('stands on Y 0, tops out at 1.32 and fits the footprint', () => {
    const prop = oxygenCradle(7);
    const box = boundsOf(solids(prop));
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(box.max.y).toBeCloseTo(1.32, 4);
    expect(box.min.x).toBeGreaterThanOrEqual(-LIMIT);
    expect(box.max.x).toBeLessThanOrEqual(LIMIT);
    expect(box.min.z).toBeGreaterThanOrEqual(-LIMIT);
    expect(box.max.z).toBeLessThanOrEqual(LIMIT);
    prop.dispose();
  });

  it('has valid attributes, unit normals, legal colours and outward faces', () => {
    const prop = oxygenCradle(19);
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    const normal = new Vector3();
    const face = new Vector3();
    for (const mesh of solids(prop)) {
      const position = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const colors = mesh.geometry.getAttribute('color');
      const index = mesh.geometry.getIndex();
      if (!index) throw new Error(`${mesh.name} must be indexed`);
      let invalid = 0;
      for (let i = 0; i < position.count; i += 1) {
        a.fromBufferAttribute(position, i);
        normal.fromBufferAttribute(normals, i);
        c.fromBufferAttribute(colors, i);
        if (!Number.isFinite(a.lengthSq())) invalid += 1;
        if (!(Math.abs(normal.length() - 1) < 1e-3)) invalid += 1;
        if (!(Math.min(c.x, c.y, c.z) >= 0 && Math.max(c.x, c.y, c.z) <= 1)) invalid += 1;
      }
      let inverted = 0;
      for (let i = 0; i < index.count; i += 3) {
        const ia = index.getX(i);
        const ib = index.getX(i + 1);
        const ic = index.getX(i + 2);
        if (Math.max(ia, ib, ic) >= position.count) invalid += 1;
        a.fromBufferAttribute(position, ia);
        b.fromBufferAttribute(position, ib);
        c.fromBufferAttribute(position, ic);
        face.copy(b).sub(a).cross(c.sub(a));
        if (face.length() < 1e-10) continue;
        const lit = [ia, ib, ic].reduce(
          (sum, vertex) => sum + face.dot(normal.fromBufferAttribute(normals, vertex)),
          0,
        );
        if (lit <= 0) inverted += 1;
      }
      expect(invalid, `${mesh.name} invalid vertices`).toBe(0);
      expect(inverted, `${mesh.name} inverted faces`).toBe(0);
      if (mesh instanceof InstancedMesh) {
        for (let i = 0; i < mesh.count; i += 1) {
          expect(instanceMatrix(mesh, i).determinant()).toBeGreaterThan(0);
        }
      }
    }
    prop.dispose();
  });

  it('shows three tall separate bottles, each held by two chains', () => {
    const prop = oxygenCradle(3);
    const spans = BOTTLE_X.map(() => new Box3());
    let strays = 0;
    eachVertex(meshNamed(prop, 'bottles'), (point) => {
      const span = spans[BOTTLE_X.findIndex((x) => Math.abs(point.x - x) < 0.1085)];
      if (span) span.expandByPoint(point);
      else strays += 1;
    });
    // Nothing between the bottles: the gaps keep the silhouette readable.
    expect(strays).toBe(0);
    for (const span of spans) expect(span.max.y - span.min.y).toBeGreaterThan(0.9);

    const chains = instancesNamed(prop, 'chains');
    const links = Array.from({ length: chains.count }, (_, i) => instancePosition(chains, i));
    const rows = [
      [0.34, 0.39],
      [0.75, 0.8],
    ] as const;
    for (const x of BOTTLE_X) {
      for (const [low, high] of rows) {
        const row = links.filter(
          (link) => link.y > low && link.y < high && Math.abs(link.x - x) < 0.125,
        );
        expect(row.some((link) => link.z > 0.115)).toBe(true);
        expect(row.some((link) => link.z < -0.12 && link.x < x)).toBe(true);
        expect(row.some((link) => link.z < -0.12 && link.x > x)).toBe(true);
      }
    }
    prop.dispose();
  });

  it('is deterministic per seed and accepts any seed', () => {
    const fingerprint = (seed: number): number[] => {
      const prop = oxygenCradle(seed);
      prop.tick(4, 0.6, 1, false);
      const data = [
        ...Array.from(meshNamed(prop, 'brass').geometry.getAttribute('color').array),
        ...pose(prop),
      ];
      prop.dispose();
      return data;
    };
    const first = fingerprint(42);
    expect(fingerprint(42)).toEqual(first);
    expect(fingerprint(43)).not.toEqual(first);
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, -12.5, 0.25, 1e300]) {
      expect(allFinite(fingerprint(seed))).toBe(true);
    }
  });
});

describe('oxygenCradle manometers', () => {
  it('starts at the given fill without sweeping in', () => {
    const prop = oxygenCradle(5);
    prop.tick(1234, 0.62, 0, false);
    for (const i of BOTTLE_X.keys()) expect(needleReading(prop, i)).toBeCloseTo(0.62, 5);
    prop.dispose();
  });

  it('points lower left when empty, up at half and lower right when full', () => {
    const prop = oxygenCradle(5);
    const tip = (fill: number): Vector3 => {
      prop.tick(0, fill, 0, true);
      const needles = instancesNamed(prop, 'needles');
      return new Vector3(0, 1, 0).transformDirection(instanceMatrix(needles, 1));
    };
    const empty = tip(0);
    expect(empty.x).toBeLessThan(-0.6);
    expect(empty.y).toBeLessThan(-0.6);
    const half = tip(0.5);
    expect(half.x).toBeCloseTo(0, 5);
    expect(half.y).toBeCloseTo(1, 5);
    const full = tip(1);
    expect(full.x).toBeGreaterThan(0.6);
    expect(full.y).toBeLessThan(-0.6);
    prop.dispose();
  });

  it('lags, climbs, barely overshoots and then settles on a new fill', () => {
    const prop = oxygenCradle(5);
    prop.tick(0, 0.1, 0, false);
    const samples: number[] = [];
    let peak = 0;
    for (let frame = 1; frame <= 60 * 4; frame += 1) {
      prop.tick(frame / 60, 0.9, 0, false);
      const value = needleReading(prop, 0);
      peak = Math.max(peak, value);
      if (frame === 3 || frame === 9 || frame === 18) samples.push(value);
    }
    const [early = 0, middle = 0, late = 0] = samples;
    expect(early).toBeGreaterThan(0.1);
    expect(early).toBeLessThan(0.3);
    expect(middle).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(middle);
    expect(late).toBeLessThan(0.9);
    expect(peak).toBeLessThan(0.94);
    for (const i of BOTTLE_X.keys()) expect(needleReading(prop, i)).toBeCloseTo(0.9, 4);
    prop.dispose();
  });

  it('only trembles slightly while working', () => {
    const prop = oxygenCradle(8);
    let widest = 0;
    for (let frame = 0; frame < 600; frame += 1) {
      prop.tick(frame / 60, 0.5, 1, false);
      widest = Math.max(widest, Math.abs(needleReading(prop, 2) - 0.5));
    }
    expect(widest).toBeGreaterThan(0.001);
    expect(widest).toBeLessThan(0.01);
    prop.dispose();
  });
});

describe('oxygenCradle relief valves', () => {
  it('never leaks while idle', () => {
    const prop = oxygenCradle(11);
    for (let frame = 0; frame < 60 * 12; frame += 1) {
      prop.tick(frame / 60, 1, 0, false);
      expect(instancesNamed(prop, 'vapour').visible).toBe(false);
      for (const i of BOTTLE_X.keys()) {
        expect(valveAlpha(prop, i)).toBe(0);
        expect(capLift(prop, i)).toBeCloseTo(0, 6);
      }
    }
    prop.dispose();
  });

  it('never leaks from empty bottles', () => {
    const prop = oxygenCradle(11);
    for (let frame = 0; frame < 60 * 6; frame += 1) {
      prop.tick(frame / 60, 0, 1, false);
      expect(instancesNamed(prop, 'vapour').visible).toBe(false);
    }
    prop.dispose();
  });

  it('opens, vents, reseats and lets the last vapour disperse', () => {
    const prop = oxygenCradle(21);
    const opening = runToOpening(prop);
    const at = (delay: number): void => prop.tick(opening + delay, 0.8, 1, false);
    const cap = instancePosition(instancesNamed(prop, 'relief-caps'), 0);
    const vapour = instancesNamed(prop, 'vapour');

    at(0.15);
    const youngPosition = instancePosition(vapour, 0);
    const youngRadius = puffRadius(prop, 0);
    expect(puffColors(prop).getW(0)).toBeGreaterThan(0);
    expect(youngPosition.distanceTo(cap)).toBeLessThan(0.08);

    at(0.5);
    expect(capLift(prop, 0)).toBeGreaterThan(0.004);
    expect(valveAlpha(prop, 0)).toBeGreaterThan(0.05);
    expect(vapour.visible).toBe(true);

    at(0.6);
    const olderPosition = instancePosition(vapour, 0);
    expect(olderPosition.z).toBeGreaterThan(youngPosition.z);
    expect(olderPosition.y).toBeGreaterThan(youngPosition.y);
    expect(puffRadius(prop, 0)).toBeGreaterThan(youngRadius);

    at(1.6);
    expect(capLift(prop, 0)).toBeCloseTo(0, 6);
    expect(valveAlpha(prop, 0)).toBeGreaterThan(0);

    at(2.7);
    expect(capLift(prop, 0)).toBeCloseTo(0, 6);
    expect(valveAlpha(prop, 0)).toBe(0);
    prop.dispose();
  });

  it('stays faint, small and inside the envelope, from every valve', () => {
    const prop = oxygenCradle(33);
    const vapour = instancesNamed(prop, 'vapour');
    const sphere = vapour.boundingSphere;
    if (!sphere) throw new Error('vapour needs fixed culling bounds');
    const venting = new Set<number>();
    for (let frame = 0; frame < 30 * 12; frame += 1) {
      prop.tick(frame / 30, 1, 1, false);
      for (let puff = 0; puff < vapour.count; puff += 1) {
        const alpha = puffColors(prop).getW(puff);
        const radius = puffRadius(prop, puff);
        const spot = instancePosition(vapour, puff);
        expect(alpha).toBeLessThanOrEqual(0.18);
        expect(radius).toBeLessThan(0.025);
        expect(Math.abs(spot.x) + radius).toBeLessThanOrEqual(LIMIT);
        expect(Math.abs(spot.z) + radius).toBeLessThanOrEqual(LIMIT);
        expect(spot.y + radius).toBeLessThan(1.32);
        expect(spot.distanceTo(sphere.center) + radius).toBeLessThanOrEqual(sphere.radius);
        if (alpha > 0) venting.add(Math.floor(puff / PUFFS_PER_VALVE));
      }
    }
    expect([...venting].sort()).toEqual([0, 1, 2]);
    prop.dispose();
  });

  it('leaks less at low activity', () => {
    const heaviest = (activity: number): number => {
      const prop = oxygenCradle(33);
      let most = 0;
      for (let frame = 0; frame < 30 * 6; frame += 1) {
        prop.tick(frame / 30, 1, activity, false);
        most = Math.max(most, valveAlpha(prop, 0));
      }
      prop.dispose();
      return most;
    };
    const low = heaviest(0.2);
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(heaviest(1) * 0.5);
  });

  it('clears within half a second of work stopping and stays clear', () => {
    const prop = oxygenCradle(21);
    const stop = runToOpening(prop) + 0.5;
    prop.tick(stop, 0.8, 1, false);
    expect(instancesNamed(prop, 'vapour').visible).toBe(true);
    for (let frame = 1; frame <= 60 * 8; frame += 1) {
      prop.tick(stop + frame / 60, 0.8, 0, false);
      if (frame < 30) continue;
      expect(instancesNamed(prop, 'vapour').visible).toBe(false);
      expect(capLift(prop, 0)).toBeCloseTo(0, 6);
    }
    prop.dispose();
  });
});

describe('oxygenCradle timing and resources', () => {
  it('reaches the same pose at any frame rate, including one slow frame', () => {
    const finalPose = (frames: number): number[] => {
      const prop = oxygenCradle(14);
      prop.tick(0, 0.15, 0, false);
      for (let frame = 1; frame <= frames; frame += 1) {
        prop.tick((2.5 * frame) / frames, 0.7, 0.8, false);
      }
      const result = pose(prop);
      prop.dispose();
      return result;
    };
    const reference = finalPose(600);
    for (const frames of [1, 12, 60, 150]) {
      expect(largestGap(finalPose(frames), reference)).toBeLessThan(1e-4);
    }
  });

  it('freezes with the clock and survives long gaps and backwards time', () => {
    const prop = oxygenCradle(14);
    prop.tick(10, 0.4, 1, false);
    prop.tick(10.5, 0.4, 1, false);
    const paused = pose(prop);
    prop.tick(10.5, 0.4, 1, false);
    expect(pose(prop)).toEqual(paused);

    prop.tick(3, 0.4, 0, false);
    expect(allFinite(pose(prop))).toBe(true);
    prop.tick(90_000, 0.8, 0, false);
    expect(needleReading(prop, 1)).toBeCloseTo(0.8, 5);
    expect(instancesNamed(prop, 'vapour').visible).toBe(false);
    prop.dispose();
  });

  it('keeps every buffer, mesh and material across frames', () => {
    const prop = oxygenCradle(14);
    const inventory = (): unknown[] => {
      const items: unknown[] = [...prop.group.children];
      for (const mesh of drawables(prop)) {
        items.push(mesh.geometry, mesh.material);
        items.push(mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('color'));
        if (mesh instanceof InstancedMesh) {
          items.push(mesh.instanceMatrix, mesh.instanceMatrix.array);
        }
      }
      return items;
    };
    const before = inventory();
    for (let frame = 0; frame < 500; frame += 1) {
      prop.tick(frame / 144, (frame % 100) / 100, (frame % 7) / 6, frame % 50 === 0);
    }
    const after = inventory();
    expect(after.length).toBe(before.length);
    expect(after.every((item, i) => item === before[i])).toBe(true);
    prop.dispose();
  });

  it('uploads nothing once idle and settled', () => {
    const prop = oxygenCradle(14);
    prop.tick(0, 0.2, 0, false);
    for (let frame = 1; frame <= 60 * 8; frame += 1) prop.tick(frame / 60, 0.7, 0, false);
    const settled = versions(prop);
    for (let frame = 1; frame <= 120; frame += 1) prop.tick(8 + frame / 60, 0.7, 0, false);
    expect(versions(prop)).toEqual(settled);
    prop.dispose();
  });

  it('stays finite and in range with invalid inputs', () => {
    const prop = oxygenCradle(2);
    const odd = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -5, 1e300, 0.5];
    for (const seconds of odd) {
      for (const fill of odd) {
        for (const activity of odd) {
          for (const reduced of [false, true]) {
            prop.tick(seconds, fill, activity, reduced);
            expect(allFinite(pose(prop))).toBe(true);
            for (const i of BOTTLE_X.keys()) {
              expect(needleReading(prop, i)).toBeGreaterThanOrEqual(-0.031);
              expect(needleReading(prop, i)).toBeLessThanOrEqual(1.041);
            }
          }
        }
      }
    }
    prop.dispose();
  });

  it('clamps fill, holds the last valid one, and treats bad activity as idle', () => {
    const prop = oxygenCradle(2);
    prop.tick(0, 4, 0, true);
    expect(needleReading(prop, 0)).toBeCloseTo(1, 5);
    prop.tick(0, -4, 0, true);
    expect(needleReading(prop, 0)).toBeCloseTo(0, 5);
    prop.tick(0, 0.3, 1, true);
    expect(instancesNamed(prop, 'vapour').visible).toBe(true);
    prop.tick(0, Number.NaN, Number.NaN, true);
    expect(needleReading(prop, 0)).toBeCloseTo(0.3, 5);
    expect(instancesNamed(prop, 'vapour').visible).toBe(false);
    prop.dispose();
  });
});

describe('oxygenCradle reduced motion', () => {
  it('holds one still pose whatever the time, without uploads', () => {
    const prop = oxygenCradle(6);
    prop.tick(0, 0.45, 0.7, true);
    const first = pose(prop);
    const uploaded = versions(prop);
    for (const time of [0.016, 0.8, 3.3, 47, 1000]) {
      prop.tick(time, 0.45, 0.7, true);
      expect(pose(prop)).toEqual(first);
    }
    expect(versions(prop)).toEqual(uploaded);
    prop.dispose();
  });

  it('still conveys fill and activity, immediately', () => {
    const prop = oxygenCradle(6);
    prop.tick(0, 0.2, 1, true);
    expect(instancesNamed(prop, 'vapour').visible).toBe(true);
    for (const i of BOTTLE_X.keys()) expect(capLift(prop, i)).toBeGreaterThan(0.004);
    prop.tick(0.01, 0.9, 0, true);
    for (const i of BOTTLE_X.keys()) {
      expect(needleReading(prop, i)).toBeCloseTo(0.9, 5);
      expect(capLift(prop, i)).toBeCloseTo(0, 6);
    }
    expect(instancesNamed(prop, 'vapour').visible).toBe(false);
    prop.dispose();
  });

  it('returns to motion from the still reading without a jump', () => {
    const prop = oxygenCradle(6);
    prop.tick(0, 0.5, 0, false);
    prop.tick(1, 0.8, 0, true);
    prop.tick(1.016, 0.8, 0, false);
    expect(needleReading(prop, 0)).toBeCloseTo(0.8, 5);
    prop.dispose();
  });
});

describe('oxygenCradle disposal', () => {
  it('frees each owned resource exactly once', () => {
    const prop = oxygenCradle(9);
    const resources = new Set<Disposable>();
    for (const mesh of drawables(prop)) {
      resources.add(mesh.geometry);
      resources.add(materialOf(mesh));
      if (mesh instanceof InstancedMesh) resources.add(mesh);
    }
    // 11 geometries, 10 materials (caps share the brass) and 4 instanced meshes.
    expect(resources.size).toBe(25);
    const spies = [...resources].map((resource) => vi.spyOn(resource, 'dispose'));
    prop.dispose();
    prop.dispose();
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('leaves the parent, siblings and guests of the group untouched', () => {
    const prop = oxygenCradle(9);
    const parent = new Group();
    const foreign: Disposable[] = [];
    const outsider = (): Mesh => {
      const geometry = new BufferGeometry();
      const material = new MeshStandardMaterial();
      foreign.push(geometry, material);
      return new Mesh(geometry, material);
    };
    const sibling = outsider();
    const guest = outsider();
    const spies = foreign.map((resource) => vi.spyOn(resource, 'dispose'));
    parent.add(prop.group, sibling);
    prop.group.add(guest);

    prop.dispose();

    expect(parent.children.length).toBe(2);
    expect(prop.group.parent).toBe(parent);
    expect(sibling.parent).toBe(parent);
    expect(prop.group.children.length).toBe(1);
    expect(guest.parent).toBe(prop.group);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it('ignores ticks after disposal and does not affect another cradle', () => {
    const gone = oxygenCradle(9);
    const kept = oxygenCradle(9);
    const needles = instancesNamed(gone, 'needles');
    gone.tick(0, 0.3, 0, false);
    const version = needles.instanceMatrix.version;
    gone.dispose();
    expect(() => gone.tick(5, 0.9, 1, false)).not.toThrow();
    expect(needles.instanceMatrix.version).toBe(version);

    kept.tick(0, 0.6, 0, false);
    expect(drawables(kept).length).toBe(11);
    expect(needleReading(kept, 0)).toBeCloseTo(0.6, 5);
    kept.dispose();
  });
});
