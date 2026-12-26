/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import {
  BoxGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Scene,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import { propellantRack } from './propellantRack';
import type { PropellantRack, PropellantVariant } from './propellantRack';

const VARIANTS: readonly PropellantVariant[] = ['cold', 'hot', 'gas'];
const PERIOD = 12;
const FLAG_COUNT = 22;

/* ------------------------------------------------------------------ helpers */

function meshesOf(rack: PropellantRack): Mesh[] {
  const meshes: Mesh[] = [];
  rack.group.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return meshes;
}

function part(rack: PropellantRack, name: string): Mesh {
  const found = rack.group.getObjectByName(name);
  if (!(found instanceof Mesh)) throw new Error(`missing part: ${name}`);
  return found;
}

function flagsOf(rack: PropellantRack): InstancedMesh {
  const found = part(rack, 'level-flags');
  if (!(found instanceof InstancedMesh)) throw new Error('level-flags is not instanced');
  return found;
}

function materialsOf(rack: PropellantRack): Set<MeshStandardMaterial> {
  const materials = new Set<MeshStandardMaterial>();
  for (const mesh of meshesOf(rack)) {
    const material: unknown = mesh.material;
    if (!(material instanceof MeshStandardMaterial)) throw new Error(`${mesh.name}: unexpected material`);
    materials.add(material);
  }
  return materials;
}

/** Full pose as plain numbers; adding 0 turns -0 into 0 for comparisons. */
function pose(rack: PropellantRack): number[] {
  const values: number[] = [];
  for (const mesh of meshesOf(rack)) {
    const { position, rotation } = mesh;
    values.push(position.x + 0, position.y + 0, position.z + 0, rotation.x + 0, rotation.y + 0, rotation.z + 0);
  }
  for (const value of Array.from(flagsOf(rack).instanceMatrix.array)) values.push(value + 0);
  return values;
}

function poseAt(
  rack: PropellantRack,
  seconds: number,
  fill: number,
  activity: number,
  reduced = false,
): number[] {
  rack.tick(seconds, fill, activity, reduced);
  return pose(rack);
}

interface Reading {
  readonly shuttle: number;
  readonly feed: number;
  readonly vent: number;
  readonly feedClamp: number;
  readonly ventClamp: number;
  readonly needle: number;
  readonly rod: number;
}

/** Readings are signed so that larger means more open, more clamped, more pressure. */
function read(rack: PropellantRack): Reading {
  return {
    shuttle: part(rack, 'interlock-shuttle').position.x,
    feed: part(rack, 'feed-lever').rotation.z,
    vent: -part(rack, 'vent-lever').rotation.z,
    feedClamp: -part(rack, 'feed-coupling').position.x,
    ventClamp: part(rack, 'vent-coupling').position.x,
    needle: -part(rack, 'gauge-needle').rotation.z,
    rod: part(rack, 'pressure-rod').position.y,
  };
}

function readAt(rack: PropellantRack, seconds: number, fill = 0.8, activity = 1): Reading {
  rack.tick(seconds, fill, activity, false);
  return read(rack);
}

/** The cycle start is seeded: find when the shuttle begins to free the feed valve. */
function findCycleStart(rack: PropellantRack): number {
  const step = PERIOD / 1200;
  let lowest = Infinity;
  for (let i = 0; i < 1200; i += 1) lowest = Math.min(lowest, readAt(rack, i * step).shuttle);
  for (let i = 0; i <= 1200; i += 1) {
    const now = readAt(rack, i * step).shuttle;
    const next = readAt(rack, (i + 1) * step).shuttle;
    if (now <= lowest + 1e-12 && next > now + 1e-12) return i * step;
  }
  throw new Error('the interlock never moved');
}

/** World-space triangles, nine numbers each, instances included. */
function trianglesOf(rack: PropellantRack): Vector3[] {
  rack.group.updateMatrixWorld(true);
  const corners: Vector3[] = [];
  const instance = new Matrix4();
  for (const mesh of meshesOf(rack)) {
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const count = index === null ? position.count : index.count;
    const copies = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let copy = 0; copy < copies; copy += 1) {
      if (mesh instanceof InstancedMesh) mesh.getMatrixAt(copy, instance);
      else instance.identity();
      instance.premultiply(mesh.matrixWorld);
      for (let i = 0; i < count; i += 1) {
        const vertex = index === null ? i : index.getX(i);
        corners.push(
          new Vector3(position.getX(vertex), position.getY(vertex), position.getZ(vertex)).applyMatrix4(instance),
        );
      }
    }
  }
  return corners;
}

function limitsOf(corners: readonly Vector3[]): { min: Vector3; max: Vector3 } {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const corner of corners) {
    min.min(corner);
    max.max(corner);
  }
  return { min, max };
}

/** Front silhouette on a 32 x 32 grid, sampled at pixel centres. */
function silhouette(rack: PropellantRack): Uint8Array {
  const size = 32;
  const extent = 1.4;
  const pixels = new Uint8Array(size * size);
  const corners = trianglesOf(rack);
  const toColumn = (x: number): number => (x / extent + 0.5) * size - 0.5;
  const toRow = (y: number): number => (y / extent) * size - 0.5;
  for (let i = 0; i + 2 < corners.length; i += 3) {
    const a = corners[i];
    const b = corners[i + 1];
    const c = corners[i + 2];
    if (a === undefined || b === undefined || c === undefined) continue;
    const ax = toColumn(a.x);
    const ay = toRow(a.y);
    const bx = toColumn(b.x);
    const by = toRow(b.y);
    const cx = toColumn(c.x);
    const cy = toRow(c.y);
    const lastRow = Math.min(size - 1, Math.floor(Math.max(ay, by, cy)));
    const lastColumn = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx)));
    for (let row = Math.max(0, Math.ceil(Math.min(ay, by, cy))); row <= lastRow; row += 1) {
      for (let column = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); column <= lastColumn; column += 1) {
        const ab = (bx - ax) * (row - ay) - (by - ay) * (column - ax);
        const bc = (cx - bx) * (row - by) - (cy - by) * (column - bx);
        const ca = (ax - cx) * (row - cy) - (ay - cy) * (column - cx);
        if ((ab >= 0 && bc >= 0 && ca >= 0) || (ab <= 0 && bc <= 0 && ca <= 0)) {
          pixels[row * size + column] = 1;
        }
      }
    }
  }
  return pixels;
}

function flippedFlags(rack: PropellantRack): number {
  const matrix = new Matrix4();
  let flipped = 0;
  for (let i = 0; i < FLAG_COUNT; i += 1) {
    flagsOf(rack).getMatrixAt(i, matrix);
    if ((matrix.elements[5] ?? 0) < -0.999) flipped += 1;
  }
  return flipped;
}

/* ----------------------------------------------------------------- geometry */

describe.each(VARIANTS)('propellantRack: %s construction', (variant) => {
  it('stays inside its envelope and on the ground in every pose', () => {
    const rack = propellantRack(7, variant);
    for (const fill of [0, 0.47, 1]) {
      for (let step = 0; step < 6; step += 1) {
        rack.tick((step / 6) * PERIOD, fill, 1, false);
        const { min, max } = limitsOf(trianglesOf(rack));
        expect(min.x).toBeGreaterThanOrEqual(-0.58);
        expect(max.x).toBeLessThanOrEqual(0.58);
        expect(min.z).toBeGreaterThanOrEqual(-0.47);
        expect(max.z).toBeLessThanOrEqual(0.47);
        expect(max.y).toBeLessThanOrEqual(1.29);
        expect(min.y).toBeCloseTo(0, 5);
      }
    }
    rack.dispose();
  });

  it('fills enough of its envelope to read as a hero prop', () => {
    const rack = propellantRack(7, variant);
    const { min, max } = limitsOf(trianglesOf(rack));
    expect(max.x - min.x).toBeGreaterThan(1);
    expect(max.y).toBeGreaterThan(1.1);
    rack.dispose();
  });

  it('respects the draw call and triangle budgets', () => {
    const rack = propellantRack(7, variant);
    const meshes = meshesOf(rack);
    expect(meshes.length).toBeLessThanOrEqual(18);
    for (const mesh of meshes) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups).toHaveLength(0);
    }
    expect(trianglesOf(rack).length / 3).toBeLessThan(60_000);
    // Nothing but meshes: no lights, sprites, points or lines.
    expect(rack.group.children).toHaveLength(meshes.length);
    rack.dispose();
  });

  it('has finite positions, unit normals and outward-facing triangles', () => {
    const rack = propellantRack(7, variant);
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    const normal = new Vector3();
    for (const mesh of meshesOf(rack)) {
      const positions = mesh.geometry.getAttribute('position');
      const normals = mesh.geometry.getAttribute('normal');
      const index = mesh.geometry.getIndex();
      if (index === null) throw new Error(`${mesh.name}: geometry is not indexed`);
      let broken = 0;
      let inverted = 0;
      for (let i = 0; i < positions.count; i += 1) {
        const sum = positions.getX(i) + positions.getY(i) + positions.getZ(i);
        const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
        if (!Number.isFinite(sum) || !(Math.abs(length - 1) < 1e-3)) broken += 1;
      }
      for (let i = 0; i < index.count; i += 3) {
        const first = index.getX(i);
        a.fromBufferAttribute(positions, first);
        b.fromBufferAttribute(positions, index.getX(i + 1)).sub(a);
        c.fromBufferAttribute(positions, index.getX(i + 2)).sub(a);
        const face = b.cross(c);
        // Slivers below float precision have no meaningful direction.
        if (face.length() < 1e-9) continue;
        normal.fromBufferAttribute(normals, first);
        if (face.dot(normal) <= 0) inverted += 1;
      }
      expect(broken, `${mesh.name}: broken vertices`).toBe(0);
      expect(inverted, `${mesh.name}: inverted triangles`).toBe(0);
    }
    rack.dispose();
  });

  it('uses opaque, unlit-free PBR finishes with plausible values', () => {
    const rack = propellantRack(7, variant);
    for (const material of materialsOf(rack)) {
      expect(material.transparent).toBe(false);
      expect(material.opacity).toBe(1);
      expect(material.emissive.getHex()).toBe(0);
      expect(material.map).toBeNull();
      expect(material.vertexColors).toBe(true);
      expect(material.roughness).toBeGreaterThanOrEqual(0.3);
      expect(material.roughness).toBeLessThanOrEqual(0.95);
      expect(material.metalness).toBeLessThan(1);
    }
    for (const mesh of meshesOf(rack)) {
      let lowest = Infinity;
      let highest = -Infinity;
      for (const value of Array.from(mesh.geometry.getAttribute('color').array)) {
        lowest = Math.min(lowest, value);
        highest = Math.max(highest, value);
      }
      expect(lowest).toBeGreaterThan(0.002);
      expect(highest).toBeLessThan(0.9);
    }
    rack.dispose();
  });
});

describe('propellantRack: identity', () => {
  it('gives each variant its own silhouette at 32 px', () => {
    const shapes = VARIANTS.map((variant) => {
      const rack = propellantRack(3, variant);
      const pixels = silhouette(rack);
      rack.dispose();
      return pixels;
    });
    for (let i = 0; i < shapes.length; i += 1) {
      for (let j = i + 1; j < shapes.length; j += 1) {
        const first = shapes[i];
        const second = shapes[j];
        if (first === undefined || second === undefined) throw new Error('missing silhouette');
        const different = first.reduce((sum, pixel, at) => sum + (pixel === second[at] ? 0 : 1), 0);
        expect(different, `${VARIANTS[i]} / ${VARIANTS[j]}`).toBeGreaterThanOrEqual(16);
      }
    }
  });

  it('is deterministic for a seed and varies between seeds, fractional ones included', () => {
    const colours = (seed: number): number[] => {
      const rack = propellantRack(seed, 'hot');
      const values = Array.from(part(rack, 'static-composite').geometry.getAttribute('color').array);
      rack.dispose();
      return values;
    };
    expect(colours(42)).toEqual(colours(42));
    expect(colours(42)).not.toEqual(colours(43));
    expect(colours(0.25)).not.toEqual(colours(0.75));
  });

  it('shares no resource between two racks', () => {
    const first = propellantRack(1, 'cold');
    const second = propellantRack(1, 'cold');
    const geometries = new Set(meshesOf(first).map((mesh) => mesh.geometry));
    const materials = materialsOf(first);
    expect(meshesOf(second).some((mesh) => geometries.has(mesh.geometry))).toBe(false);
    expect([...materialsOf(second)].some((material) => materials.has(material))).toBe(false);
    first.dispose();
    second.dispose();
  });
});

/* ---------------------------------------------------------------- mechanism */

describe.each(VARIANTS)('propellantRack: %s mechanism', (variant) => {
  it('runs shuttle, coupling, valve, then the mirror sequence', () => {
    const rack = propellantRack(11, variant);
    const start = findCycleStart(rack);
    const at = (phase: number): Reading => readAt(rack, start + phase * PERIOD);
    const rest = at(0.995);
    const travel = Math.abs(rest.shuttle);
    expect(travel).toBeGreaterThan(0.01);
    expect(rest.shuttle).toBeCloseTo(-travel, 9);

    const crossing = at(0.04);
    expect(Math.abs(crossing.shuttle)).toBeLessThan(travel * 0.5);
    expect(crossing.feed).toBeCloseTo(0, 9);
    expect(crossing.feedClamp).toBeCloseTo(rest.feedClamp, 9);

    const clamping = at(0.105);
    expect(clamping.shuttle).toBeCloseTo(travel, 9);
    expect(clamping.feedClamp).toBeGreaterThan(rest.feedClamp + 0.004);
    expect(clamping.feed).toBeCloseTo(0, 9);

    const opening = at(0.17);
    expect(opening.feedClamp).toBeGreaterThan(clamping.feedClamp);
    expect(opening.feed).toBeGreaterThan(0.3);
    expect(opening.feed).toBeLessThan(1.3);

    const feeding = at(0.285);
    expect(feeding.feed).toBeCloseTo(Math.PI / 2, 6);
    expect(feeding.vent).toBeCloseTo(0, 9);

    const releasing = at(0.465);
    expect(releasing.feed).toBeCloseTo(0, 9);
    expect(releasing.feedClamp).toBeLessThan(feeding.feedClamp);
    expect(releasing.feedClamp).toBeGreaterThan(rest.feedClamp);

    const venting = at(0.785);
    expect(venting.shuttle).toBeCloseTo(-travel, 9);
    expect(venting.vent).toBeCloseTo(Math.PI / 2, 6);
    expect(venting.ventClamp).toBeGreaterThan(rest.ventClamp + 0.01);
    expect(venting.feed).toBeCloseTo(0, 9);
    rack.dispose();
  });

  it('never opens a valve against the interlock, nor both valves together', () => {
    const rack = propellantRack(23, variant);
    const readings: Reading[] = [];
    for (let i = 0; i < 1500; i += 1) readings.push(readAt(rack, (i / 1500) * PERIOD));
    const travel = Math.max(...readings.map((reading) => reading.shuttle));
    const clamped = Math.max(...readings.map((reading) => reading.feedClamp));
    let feeding = 0;
    let venting = 0;
    for (const reading of readings) {
      if (reading.feed > 1e-6) {
        feeding += 1;
        expect(Math.abs(reading.vent)).toBe(0);
        expect(reading.shuttle).toBeCloseTo(travel, 9);
        expect(reading.feedClamp).toBeCloseTo(clamped, 9);
      }
      if (reading.vent > 1e-6) {
        venting += 1;
        expect(Math.abs(reading.feed)).toBe(0);
        expect(reading.shuttle).toBeCloseTo(-travel, 9);
        expect(reading.ventClamp).toBeCloseTo(clamped, 9);
      }
    }
    expect(feeding).toBeGreaterThan(300);
    expect(venting).toBeGreaterThan(300);
    rack.dispose();
  });

  it('changes pressure only through an open valve: up on feed, down on vent', () => {
    const rack = propellantRack(5, variant);
    const start = findCycleStart(rack);
    const at = (phase: number): Reading => readAt(rack, start + phase * PERIOD);
    expect(at(0.46).rod).toBeGreaterThan(at(0.12).rod + 0.01);
    expect(at(0.46).needle).toBeGreaterThan(at(0.12).needle + 0.5);
    expect(at(0.96).rod).toBeLessThan(at(0.62).rod - 0.01);

    let previous = at(0);
    for (let i = 1; i <= 1200; i += 1) {
      const current = at(i / 1200);
      const shut = [previous, current].every((reading) => reading.feed < 1e-6 && reading.vent < 1e-6);
      if (shut) {
        expect(current.rod).toBeCloseTo(previous.rod, 6);
        expect(current.needle).toBeCloseTo(previous.needle, 5);
      }
      previous = current;
    }
    rack.dispose();
  });
});

describe('propellantRack: inputs', () => {
  it('scales the valve stroke with activity and leaves the timing alone', () => {
    const rack = propellantRack(9, 'gas');
    const feeding = findCycleStart(rack) + 0.285 * PERIOD;
    expect(readAt(rack, feeding, 0.8, 0.55).feed).toBeCloseTo(Math.PI / 4, 6);
    expect(readAt(rack, feeding, 0.8, 1).feed).toBeCloseTo(Math.PI / 2, 6);
    // Low demand throws the interlock before any valve moves.
    const primed = readAt(rack, feeding, 0.8, 0.08);
    expect(primed.shuttle).toBeGreaterThan(0);
    expect(primed.feed).toBeCloseTo(0, 9);
    rack.dispose();
  });

  it('rests with both valves locked when idle or empty', () => {
    const rack = propellantRack(9, 'cold');
    for (const [fill, activity] of [[0.6, 0], [0, 1]] as const) {
      const first = poseAt(rack, 0, fill, activity);
      const { shuttle, feed, vent } = read(rack);
      expect(shuttle).toBeCloseTo(0, 12);
      expect(feed).toBeCloseTo(0, 12);
      expect(vent).toBeCloseTo(0, 12);
      for (const seconds of [1.7, 5.3, 9.1, 4000]) {
        expect(poseAt(rack, seconds, fill, activity)).toEqual(first);
      }
    }
    rack.dispose();
  });

  it('shows fill on the follower and on the flag column', () => {
    const rack = propellantRack(9, 'hot');
    const heights = [0, 0.25, 0.5, 0.75, 1].map((fill) => {
      rack.tick(0, fill, 0, false);
      return part(rack, 'level-follower').position.y;
    });
    heights.reduce((below, height) => {
      expect(height).toBeGreaterThan(below + 0.1);
      return height;
    }, -Infinity);

    for (const [fill, expected] of [[0, 0], [0.5, FLAG_COUNT / 2], [1, FLAG_COUNT], [0, 0]] as const) {
      rack.tick(0, fill, 0, false);
      expect(flippedFlags(rack)).toBe(expected);
    }
    rack.dispose();
  });

  it('clamps out-of-range numbers and treats non-finite ones as zero', () => {
    const rack = propellantRack(9, 'gas');
    const zero = poseAt(rack, 0, 0.5, 0);
    const full = poseAt(rack, 3, 1, 1);
    expect(poseAt(rack, 3, 7, 1e9)).toEqual(full);
    expect(poseAt(rack, 0, 0.5, -4)).toEqual(zero);
    for (const bad of [Number.NaN, Infinity, -Infinity]) {
      expect(poseAt(rack, 0, 0.5, bad)).toEqual(zero);
      expect(poseAt(rack, bad, 0.5, 1)).toEqual(poseAt(rack, 0, 0.5, 1));
      expect(poseAt(rack, 2, bad, 1)).toEqual(poseAt(rack, 2, 0, 1));
    }
    for (const seconds of [-1, -1e9, Number.MAX_VALUE, Number.MIN_VALUE]) {
      expect(poseAt(rack, seconds, 0.5, 1).every(Number.isFinite)).toBe(true);
    }
    rack.dispose();
  });

  it('accepts any seed and shows an unknown variant as cold', () => {
    for (const seed of [Number.NaN, Infinity, -0, -12.5, Number.MAX_VALUE]) {
      const rack = propellantRack(seed, 'cold');
      expect(poseAt(rack, 4, 0.5, 1).every(Number.isFinite)).toBe(true);
      rack.dispose();
    }
    const unknown = propellantRack(2, 'plasma' as PropellantVariant);
    const cold = propellantRack(2, 'cold');
    expect(limitsOf(trianglesOf(unknown))).toEqual(limitsOf(trianglesOf(cold)));
    unknown.dispose();
    cold.dispose();
  });
});

/* --------------------------------------------------------------- time, motion */

describe('propellantRack: time', () => {
  it('gives the same pose for the same arguments, whatever was shown before', () => {
    const rack = propellantRack(31, 'cold');
    const fresh = propellantRack(31, 'cold');
    const times = [0, 2.4, 7.9, 3.1, 11.99, 2.4, -5, 86_400];
    const first = times.map((seconds) => poseAt(rack, seconds, 0.63, 0.8));
    const second = [...times].reverse().map((seconds) => poseAt(rack, seconds, 0.63, 0.8)).reverse();
    expect(second).toEqual(first);
    expect(poseAt(fresh, 3.1, 0.63, 0.8)).toEqual(first[3]);
    rack.dispose();
    fresh.dispose();
  });

  it('repeats each period and moves without jumps, also late in a session', () => {
    const rack = propellantRack(31, 'hot');
    const early = readAt(rack, 3.3);
    const later = readAt(rack, 3.3 + PERIOD * 1000);
    expect(later.shuttle).toBeCloseTo(early.shuttle, 6);
    expect(later.feed).toBeCloseTo(early.feed, 6);
    expect(later.rod).toBeCloseTo(early.rod, 6);

    const origin = 1_000_000;
    let previous = readAt(rack, origin);
    for (let i = 1; i <= PERIOD * 240; i += 1) {
      const current = readAt(rack, origin + i / 240);
      expect(Math.abs(current.feed - previous.feed)).toBeLessThan(0.02);
      expect(Math.abs(current.vent - previous.vent)).toBeLessThan(0.02);
      expect(Math.abs(current.shuttle - previous.shuttle)).toBeLessThan(0.001);
      expect(Math.abs(current.needle - previous.needle)).toBeLessThan(0.02);
      previous = current;
    }
    rack.dispose();
  });

  it('does not jump when activity changes late in a session', () => {
    const rack = propellantRack(31, 'hot');
    const before = readAt(rack, 500_003.3, 0.8, 0.6);
    const after = readAt(rack, 500_003.3, 0.8, 0.601);
    expect(Math.abs(after.feed - before.feed)).toBeLessThan(0.01);
    expect(Math.abs(after.vent - before.vent)).toBeLessThan(0.01);
    expect(Math.abs(after.needle - before.needle)).toBeLessThan(0.01);
    rack.dispose();
  });
});

describe('propellantRack: reduced motion', () => {
  it.each(VARIANTS)('holds one %s pose over time while reporting the inputs', (variant) => {
    const rack = propellantRack(13, variant);
    const still = poseAt(rack, 0, 0.7, 0.8, true);
    for (const seconds of [0.016, 1, 4.4, 8.8, 1e7, Number.NaN]) {
      expect(poseAt(rack, seconds, 0.7, 0.8, true)).toEqual(still);
    }
    const busy = read(rack);
    expect(busy.feed).toBeGreaterThan(0.5);
    expect(Math.abs(busy.vent)).toBe(0);

    rack.tick(0, 0.2, 0.3, true);
    const quiet = read(rack);
    expect(quiet.feed).toBeLessThan(busy.feed);
    expect(quiet.rod).toBeLessThan(busy.rod);
    expect(flippedFlags(rack)).toBeLessThan(FLAG_COUNT / 2);
    rack.dispose();
  });

  it('returns to the absolute-time pose when motion is allowed again', () => {
    const rack = propellantRack(13, 'gas');
    const moving = poseAt(rack, 6.2, 0.7, 0.8);
    rack.tick(6.2, 0.7, 0.8, true);
    expect(poseAt(rack, 6.2, 0.7, 0.8)).toEqual(moving);
    rack.dispose();
  });
});

/* ---------------------------------------------------------------- resources */

describe('propellantRack: resources', () => {
  it('keeps every object and buffer while ticking', () => {
    const rack = propellantRack(17, 'gas');
    rack.tick(0, 0.4, 1, false);
    const snapshot = (): unknown[] =>
      meshesOf(rack).flatMap((mesh) => [
        mesh,
        mesh.geometry,
        mesh.material,
        ...['position', 'normal', 'color'].map((name) => mesh.geometry.getAttribute(name).array),
      ]);
    const before = snapshot();
    const { instanceMatrix } = flagsOf(rack);
    const { array, version } = instanceMatrix;
    for (let i = 0; i < 600; i += 1) rack.tick(i / 60, 0.4, 1, false);
    const after = snapshot();
    expect(after).toHaveLength(before.length);
    expect(after.every((item, i) => item === before[i])).toBe(true);
    // A constant level uploads nothing; a new one reuses the same buffer.
    expect(instanceMatrix.version).toBe(version);
    rack.tick(10, 0.41, 1, false);
    expect(instanceMatrix.version).toBe(version + 1);
    expect(flagsOf(rack).instanceMatrix.array).toBe(array);
    rack.dispose();
  });

  it.each(VARIANTS)('frees each %s resource exactly once', (variant) => {
    const rack = propellantRack(17, variant);
    const released = new Map<object, number>();
    const count = (owner: object) => (): void => {
      released.set(owner, (released.get(owner) ?? 0) + 1);
    };
    const geometries = new Set(meshesOf(rack).map((mesh) => mesh.geometry));
    const materials = materialsOf(rack);
    const flags = flagsOf(rack);
    for (const geometry of geometries) geometry.addEventListener('dispose', count(geometry));
    for (const material of materials) material.addEventListener('dispose', count(material));
    flags.addEventListener('dispose', count(flags));

    rack.dispose();
    rack.dispose();
    expect(released.size).toBe(geometries.size + materials.size + 1);
    expect([...released.values()].every((times) => times === 1)).toBe(true);
    expect(meshesOf(rack)).toHaveLength(0);
  });

  it("leaves the caller's scene and additions alone, and ignores later ticks", () => {
    const rack = propellantRack(17, 'cold');
    const scene = new Scene();
    const geometry = new BoxGeometry(0.1, 0.1, 0.1);
    const material = new MeshBasicMaterial();
    const guest = new Mesh(geometry, material);
    let touched = 0;
    geometry.addEventListener('dispose', () => { touched += 1; });
    material.addEventListener('dispose', () => { touched += 1; });
    scene.add(rack.group);
    rack.group.add(guest);

    const lever = part(rack, 'feed-lever');
    rack.tick(0, 0.8, 1, true);
    const angle = lever.rotation.z;
    rack.dispose();
    expect(touched).toBe(0);
    expect(rack.group.parent).toBe(scene);
    expect(rack.group.children).toEqual([guest]);

    expect(() => rack.tick(5, 0.1, 0, true)).not.toThrow();
    expect(lever.rotation.z).toBe(angle);
    geometry.dispose();
    material.dispose();
  });
});
