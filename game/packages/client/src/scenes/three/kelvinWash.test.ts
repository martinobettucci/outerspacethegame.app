/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { BufferAttribute, Group, InstancedMesh, Material, Matrix4, Mesh, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import {
  KELVIN_WASH_HALF_WIDTH,
  KELVIN_WASH_MAX_SPAN,
  kelvinCrestPoint,
  kelvinWash,
} from './kelvinWash';
import type { KelvinLane, KelvinWash } from './kelvinWash';

const COAST: readonly KelvinLane[] = [
  { x: 0, z: 0, heading: 0, span: 6 },
  { x: 3, z: -2, heading: Math.PI / 2, span: 4 },
  { x: -4, z: 5, heading: 3.9, span: 1.2 },
];
const SHORT_LANE: readonly KelvinLane[] = [{ x: 1, z: 2, heading: 0.7, span: 2 }];

const live: KelvinWash[] = [];

function create(seed: number, lanes: readonly KelvinLane[]): KelvinWash {
  const wash = kelvinWash(seed, lanes);
  live.push(wash);
  return wash;
}

afterEach(() => {
  for (const wash of live.splice(0)) wash.dispose();
});

function meshesOf(wash: KelvinWash): Mesh[] {
  const meshes: Mesh[] = [];
  wash.root.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function fleet(wash: KelvinWash, name: string): InstancedMesh {
  const mesh = wash.root.getObjectByName(`kelvin-wash-${name}`);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`Missing fleet ${name}`);
  return mesh;
}

function attribute(mesh: Mesh, name: string): BufferAttribute {
  const value: unknown = mesh.geometry.getAttribute(name);
  if (!(value instanceof BufferAttribute)) throw new Error(`Missing attribute ${name}`);
  return value;
}

function waterMesh(wash: KelvinWash): Mesh {
  const mesh = wash.root.getObjectByName('kelvin-wash-water');
  if (!(mesh instanceof Mesh)) throw new Error('Missing water mesh');
  return mesh;
}

function totalAlpha(wash: KelvinWash): number {
  const colors = attribute(waterMesh(wash), 'color');
  let sum = 0;
  for (let i = 0; i < colors.count; i += 1) sum += colors.getW(i);
  return sum;
}

function boatMatrix(wash: KelvinWash, index = 0): Matrix4 {
  const matrix = new Matrix4();
  fleet(wash, 'hull').getMatrixAt(index, matrix);
  return matrix;
}

function boatScale(wash: KelvinWash): number {
  if (fleet(wash, 'hull').count === 0) return 0;
  return new Vector3().setFromMatrixScale(boatMatrix(wash)).x;
}

/** Everything that reaches the GPU; stale instances past `count` do not. */
function snapshot(wash: KelvinWash): number[][] {
  const water = waterMesh(wash);
  const frames = [
    Array.from(attribute(water, 'position').array),
    Array.from(attribute(water, 'color').array),
  ];
  for (const name of ['hull', 'brass', 'propeller', 'lamps']) {
    const mesh = fleet(wash, name);
    frames.push([mesh.count], Array.from(mesh.instanceMatrix.array).slice(0, mesh.count * 16));
  }
  return frames;
}

/** Moves a single-boat wash to the first sampled time at which `ready` holds. */
function seekUntil(wash: KelvinWash, from: number, ready: () => boolean): number {
  for (let time = from; time < from + 60; time += 0.05) {
    wash.tick(time, 1, false);
    if (ready()) return time;
  }
  throw new Error('No matching frame within 60 seconds');
}

describe('kelvinWash rendering budget', () => {
  it('uses at most seven draw calls whatever the number of lanes', () => {
    const many = Array.from({ length: 70 }, (_, i) => ({ x: i * 2, z: 0, heading: 0, span: 6 }));
    for (const lanes of [SHORT_LANE, COAST, many]) {
      const wash = create(1, lanes);
      wash.tick(4, 1, false);
      const meshes = meshesOf(wash);
      expect(meshes.length).toBeGreaterThan(0);
      expect(meshes.length).toBeLessThanOrEqual(7);
      for (const mesh of meshes) {
        expect(Array.isArray(mesh.material)).toBe(false);
        expect(mesh.castShadow).toBe(false);
      }
    }
  });

  it('uses stock materials without textures', () => {
    for (const mesh of meshesOf(create(1, COAST))) {
      const material = mesh.material;
      if (!(material instanceof Material)) throw new Error('Expected one material per mesh');
      expect(['MeshStandardMaterial', 'MeshBasicMaterial']).toContain(material.type);
      expect('map' in material ? material.map : null).toBeNull();
    }
  });

  it('builds a boat .24 tile long with red to port and green to starboard', () => {
    const wash = create(1, SHORT_LANE);
    const hull = fleet(wash, 'hull').geometry;
    hull.computeBoundingBox();
    const size = new Vector3();
    hull.boundingBox?.getSize(size);
    expect(Math.abs(size.z - 0.24)).toBeLessThan(0.002);

    const lamps = fleet(wash, 'lamps');
    const position = attribute(lamps, 'position');
    const color = attribute(lamps, 'color');
    const sides = new Set<number>();
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      if (Math.abs(x) < 0.01) continue;
      sides.add(Math.sign(x));
      if (x < 0) expect(color.getX(i)).toBeGreaterThan(color.getY(i));
      else expect(color.getY(i)).toBeGreaterThan(color.getX(i));
    }
    expect(sides).toEqual(new Set([-1, 1]));
  });
});

describe('Kelvin geometry', () => {
  it('spans the theoretical half-angle asin(1/3)', () => {
    let widest = 0;
    for (let theta = 0; theta < 1.5; theta += 0.0005) {
      const { trail, side } = kelvinCrestPoint(theta);
      widest = Math.max(widest, Math.atan2(side, trail));
    }
    expect(widest).toBeCloseTo(Math.asin(1 / 3), 5);
  });

  it('is symmetric about the lane axis', () => {
    const port = kelvinCrestPoint(-0.6);
    const starboard = kelvinCrestPoint(0.6);
    expect(port.trail).toBeCloseTo(starboard.trail, 12);
    expect(port.side).toBeCloseTo(-starboard.side, 12);
  });

  it('faces every water triangle upwards', () => {
    const wash = create(5, [
      { x: 0, z: 0, heading: 0.4, span: 3 },
      { x: 0, z: 0, heading: 3.6, span: 3 },
    ]);
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    for (const time of [0, 3, 9, 14]) {
      wash.tick(time, 1, false);
      const water = waterMesh(wash);
      const position = attribute(water, 'position');
      const index = water.geometry.getIndex();
      if (!index) throw new Error('Water must be indexed');
      let lowest = Infinity;
      for (let i = 0; i < index.count; i += 3) {
        a.fromBufferAttribute(position, index.getX(i));
        b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
        lowest = Math.min(lowest, b.cross(c).y);
      }
      expect(lowest).toBeGreaterThan(-1e-7);
    }
  });
});

describe('lanes', () => {
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7, 9])(
    'sails bow first along heading %f, clockwise from -Z',
    (heading) => {
      const wash = create(3, [{ x: 2, z: -1, heading, span: 5 }]);
      const direction = new Vector3(Math.sin(heading), 0, -Math.cos(heading));
      wash.tick(0, 1, true);
      const bow = new Vector3(0, 0, -1).transformDirection(boatMatrix(wash));
      expect(bow.dot(direction)).toBeGreaterThan(0.99);

      const single = create(3, [{ x: 2, z: -1, heading, span: 3 }]);
      const time = seekUntil(single, 0, () => boatScale(single) > 0.99);
      const before = new Vector3().setFromMatrixPosition(boatMatrix(single));
      single.tick(time + 0.5, 1, false);
      const step = new Vector3().setFromMatrixPosition(boatMatrix(single)).sub(before);
      step.y = 0;
      expect(step.length()).toBeGreaterThan(0.08);
      expect(step.normalize().dot(direction)).toBeCloseTo(1, 3);
    },
  );

  it('keeps boats and water inside the documented corridor', () => {
    for (const lane of [...COAST, { x: 0, z: 0, heading: 1.1, span: 0.8 }]) {
      const wash = create(11, [lane]);
      const fx = Math.sin(lane.heading);
      const fz = -Math.cos(lane.heading);
      let minAlong = Infinity;
      let maxAlong = -Infinity;
      let maxSide = 0;
      const measure = (x: number, z: number, margin: number): void => {
        const along = (x - lane.x) * fx + (z - lane.z) * fz;
        minAlong = Math.min(minAlong, along - margin);
        maxAlong = Math.max(maxAlong, along + margin);
        maxSide = Math.max(maxSide, Math.abs((z - lane.z) * fx - (x - lane.x) * fz));
      };
      const at = new Vector3();
      for (let time = 0; time < 45; time += 0.9) {
        wash.tick(time, 1, false);
        const position = attribute(waterMesh(wash), 'position');
        for (let i = 0; i < position.count; i += 1) measure(position.getX(i), position.getZ(i), 0);
        for (let i = 0; i < fleet(wash, 'hull').count; i += 1) {
          const matrix = boatMatrix(wash, i);
          at.setFromMatrixPosition(matrix);
          measure(at.x, at.z, 0.12 * new Vector3().setFromMatrixScale(matrix).x);
        }
      }
      expect(minAlong).toBeGreaterThan(-1e-4);
      expect(maxAlong).toBeLessThan(lane.span + 1e-4);
      expect(maxSide).toBeLessThanOrEqual(KELVIN_WASH_HALF_WIDTH);
    }
  });

  it('clamps long lanes to six tiles', () => {
    const long = create(2, [{ x: 0, z: 0, heading: 0, span: 100 }]);
    const limit = create(2, [{ x: 0, z: 0, heading: 0, span: KELVIN_WASH_MAX_SPAN }]);
    long.tick(8, 1, false);
    limit.tick(8, 1, false);
    expect(snapshot(long)).toEqual(snapshot(limit));
  });

  it('skips unusable lanes, reports them, and tolerates an empty coast', () => {
    const wash = create(2, [
      { x: Number.NaN, z: 0, heading: 0, span: 3 },
      { x: 0, z: 0, heading: Infinity, span: 3 },
      { x: 0, z: 0, heading: 0, span: 0.1 },
      { x: 0, z: 0, heading: 0, span: 2 },
    ]);
    expect(wash.root.userData['kelvinWash']).toMatchObject({ lanes: 1, skippedLanes: 3, boats: 1 });

    const empty = create(2, []);
    empty.tick(1, 1, false);
    expect(meshesOf(empty)).toHaveLength(0);
  });

  it('does not depend on later changes to the caller’s lanes', () => {
    const lane = { x: 0, z: 0, heading: 0, span: 3 };
    const wash = create(2, [lane]);
    lane.x = 50;
    lane.span = 1;
    wash.tick(5, 1, false);
    const reference = create(2, [{ x: 0, z: 0, heading: 0, span: 3 }]);
    reference.tick(5, 1, false);
    expect(snapshot(wash)).toEqual(snapshot(reference));
  });
});

describe('time', () => {
  it('reaches the same frame at any frame rate and after any seek', () => {
    const target = 21.375;
    const direct = create(9, COAST);
    direct.tick(target, 0.8, false);
    const expected = snapshot(direct);

    for (const rate of [24, 144]) {
      const played = create(9, COAST);
      for (let frame = 0; frame / rate < target; frame += 1) {
        played.tick(frame / rate, 0.8, false);
      }
      played.tick(target, 0.8, false);
      expect(snapshot(played)).toEqual(expected);
    }

    const sought = create(9, COAST);
    for (const [time, activity] of [
      [900, 1],
      [-40, 0],
      [3, 0.2],
    ] as const) {
      sought.tick(time, activity, false);
    }
    sought.tick(1, 1, true);
    sought.tick(target, 0.8, false);
    expect(snapshot(sought)).toEqual(expected);
  });

  it('varies with the seed and with time', () => {
    const first = create(1, COAST);
    const second = create(2, COAST);
    first.tick(5, 1, false);
    second.tick(5, 1, false);
    const frame = snapshot(first);
    expect(snapshot(second)).not.toEqual(frame);
    first.tick(6, 1, false);
    expect(snapshot(first)).not.toEqual(frame);
  });

  it('never pops, including where a lane cycle wraps', () => {
    const wash = create(4, SHORT_LANE);
    const largestStep = (rate: number): { alpha: number; scale: number } => {
      wash.tick(0, 1, false);
      let alpha = totalAlpha(wash);
      let scale = boatScale(wash);
      const largest = { alpha: 0, scale: 0 };
      for (let frame = 1; frame <= 24 * rate; frame += 1) {
        wash.tick(frame / rate, 1, false);
        const nextAlpha = totalAlpha(wash);
        const nextScale = boatScale(wash);
        largest.alpha = Math.max(largest.alpha, Math.abs(nextAlpha - alpha));
        largest.scale = Math.max(largest.scale, Math.abs(nextScale - scale));
        alpha = nextAlpha;
        scale = nextScale;
      }
      return largest;
    };
    // A continuous signal shrinks its steps with the frame time; a pop does not.
    const coarse = largestStep(30);
    const fine = largestStep(120);
    expect(coarse.alpha).toBeGreaterThan(0);
    expect(fine.alpha).toBeLessThan(coarse.alpha * 0.5);
    expect(fine.scale).toBeLessThan(coarse.scale * 0.5);
  }, 30_000);

  it('lets foam outlive the boat, then evaporate completely', () => {
    const wash = create(4, SHORT_LANE);
    const afloat = seekUntil(wash, 0, () => boatScale(wash) > 0.99);
    const gone = seekUntil(wash, afloat, () => boatScale(wash) === 0);
    const justAfter = totalAlpha(wash);
    expect(justAfter).toBeGreaterThan(0.1);
    seekUntil(wash, gone, () => totalAlpha(wash) < 1e-3);
    expect(boatScale(wash)).toBe(0);
  });
});

describe('activity', () => {
  it('hides everything at zero and shows the whole fleet at one', () => {
    const wash = create(6, COAST);
    const content = wash.root.getObjectByName('kelvin-wash-content');
    wash.tick(0, 0, true);
    expect(content?.visible).toBe(false);
    expect(fleet(wash, 'hull').count).toBe(0);
    expect(totalAlpha(wash)).toBe(0);

    wash.tick(0, 1, true);
    expect(content?.visible).toBe(true);
    // Three boats on six tiles, two on four, one on the short lane.
    expect(fleet(wash, 'hull').count).toBe(6);
    expect(wash.root.visible).toBe(true);
  });

  it('adds traffic monotonically and without jumps', () => {
    const wash = create(6, COAST);
    wash.tick(0, 1, true);
    const full = totalAlpha(wash);
    let count = 0;
    let alpha = 0;
    for (let step = 0; step <= 500; step += 1) {
      wash.tick(0, step / 500, true);
      const nextCount = fleet(wash, 'hull').count;
      const nextAlpha = totalAlpha(wash);
      expect(nextCount).toBeGreaterThanOrEqual(count);
      expect(nextAlpha).toBeGreaterThanOrEqual(alpha - 1e-6);
      expect(nextAlpha - alpha).toBeLessThan(full * 0.03);
      count = nextCount;
      alpha = nextAlpha;
    }
  });
});

describe('reduced motion', () => {
  it('freezes one legible frame and stops uploading it', () => {
    const wash = create(8, COAST);
    wash.tick(3, 1, true);
    const frozen = snapshot(wash);
    const version = attribute(waterMesh(wash), 'position').version;
    for (const time of [3.016, 700, -5, Number.NaN]) wash.tick(time, 1, true);
    expect(snapshot(wash)).toEqual(frozen);
    expect(attribute(waterMesh(wash), 'position').version).toBe(version);
    expect(totalAlpha(wash)).toBeGreaterThan(0);

    wash.tick(3, 1, false);
    expect(snapshot(wash)).not.toEqual(frozen);
  });
});

describe('robustness and lifetime', () => {
  it('stays finite for hostile inputs', () => {
    for (const seed of [0, -1.5, 1e20, Number.NaN, Infinity]) {
      const wash = create(seed, COAST);
      for (const time of [0, -1e6, 1e12, 1e300, Number.NaN, Infinity, -Infinity]) {
        for (const activity of [0, 0.37, 1, -4, 9, Number.NaN]) {
          wash.tick(time, activity, false);
          expect(snapshot(wash).every((values) => values.every(Number.isFinite))).toBe(true);
        }
      }
      for (const mesh of meshesOf(wash)) {
        const normals = Array.from(attribute(mesh, 'normal').array);
        expect(normals.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('releases each resource exactly once and ignores later calls', () => {
    const scene = new Group();
    const wash = kelvinWash(1, COAST);
    scene.add(wash.root);
    wash.tick(2, 1, false);

    const released = new Map<object, number>();
    const count = (resource: object): void => {
      released.set(resource, (released.get(resource) ?? 0) + 1);
    };
    const meshes = meshesOf(wash);
    const resources = new Set<object>();
    for (const mesh of meshes) {
      const { geometry, material } = mesh;
      if (!(material instanceof Material)) throw new Error('Expected one material per mesh');
      if (!resources.has(geometry)) geometry.addEventListener('dispose', () => count(geometry));
      if (!resources.has(material)) material.addEventListener('dispose', () => count(material));
      resources.add(geometry).add(material);
      if (mesh instanceof InstancedMesh) {
        mesh.addEventListener('dispose', () => count(mesh));
        resources.add(mesh);
      }
    }

    wash.dispose();
    wash.dispose();
    expect(() => wash.tick(3, 1, false)).not.toThrow();
    expect(released.size).toBe(resources.size);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
    expect(scene.children).toHaveLength(0);
    expect(wash.root.children).toHaveLength(0);
  });

  it('keeps emitters independent', () => {
    const kept = create(1, COAST);
    kept.tick(5, 1, false);
    const frame = snapshot(kept);
    const other = kelvinWash(1, COAST);
    other.tick(12, 0.5, false);
    other.dispose();
    kept.tick(6, 1, false);
    kept.tick(5, 1, false);
    expect(snapshot(kept)).toEqual(frame);
  });
});
