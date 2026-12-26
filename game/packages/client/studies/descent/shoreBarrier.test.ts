/** @verifies docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
import { BufferAttribute, Group, InstancedMesh, Material, Matrix4, Mesh, Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SHORE_BARRIER_BOUNDS, shoreBarrier } from './shoreBarrier';
import type { ShoreBarrier } from './shoreBarrier';

const NAMES = [
  'shore-barrier-armour',
  'shore-barrier-hazard-plates',
  'shore-barrier-cables',
  'shore-barrier-pilings',
  'shore-barrier-clamps',
  'shore-barrier-bolts',
  'shore-barrier-capstans',
  'shore-barrier-masts',
  'shore-barrier-lamp-housings',
  'shore-barrier-lamp-lenses',
] as const;
const MASTS = 'shore-barrier-masts';
const CAPSTANS = 'shore-barrier-capstans';
const CABLES = 'shore-barrier-cables';
const LENSES = 'shore-barrier-lamp-lenses';

const SEEDS = [0, 1, 7, 42, 0.37, -12, 987654321];
const RIPPLE_PERIOD = 3.6;
const FULL_TURN_AT_ALARM = 0.35 * Math.PI * 2;
const FOOT_TOP = 0.024;
const EPSILON = 1e-5;

// --- Access helpers ---------------------------------------------------------------------------

function meshesOf(barrier: ShoreBarrier): Mesh[] {
  return barrier.group.children.filter((child): child is Mesh => child instanceof Mesh);
}

function meshNamed(barrier: ShoreBarrier, name: string): Mesh {
  const mesh = meshesOf(barrier).find((candidate) => candidate.name === name);
  if (!mesh) throw new Error(`Missing mesh ${name}`);
  return mesh;
}

function instancedNamed(barrier: ShoreBarrier, name: string): InstancedMesh {
  const mesh = meshNamed(barrier, name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`${name} is not instanced`);
  return mesh;
}

function attributeOf(mesh: Mesh, name: string): BufferAttribute {
  const attribute = mesh.geometry.attributes[name];
  if (!(attribute instanceof BufferAttribute)) throw new Error(`${mesh.name} has no plain ${name} attribute`);
  return attribute;
}

function lampColours(barrier: ShoreBarrier): BufferAttribute {
  const colours = instancedNamed(barrier, LENSES).instanceColor;
  if (!colours) throw new Error('Lamp colours are missing');
  return colours;
}

function instanceMatrices(mesh: Mesh): Matrix4[] {
  if (!(mesh instanceof InstancedMesh)) return [new Matrix4()];
  return Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    return matrix;
  });
}

function dynamicBuffers(barrier: ShoreBarrier): BufferAttribute[] {
  return [
    lampColours(barrier),
    instancedNamed(barrier, CAPSTANS).instanceMatrix,
    instancedNamed(barrier, MASTS).instanceMatrix,
    attributeOf(meshNamed(barrier, CABLES), 'position'),
  ];
}

function pose(barrier: ShoreBarrier): number[] {
  return dynamicBuffers(barrier).flatMap((attribute) => Array.from(attribute.array));
}

function versions(barrier: ShoreBarrier): number[] {
  return dynamicBuffers(barrier).map((attribute) => attribute.version);
}

function largestDifference(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let largest = 0;
  for (let i = 0; i < a.length; i += 1) {
    const difference = Math.abs((a[i] ?? Number.NaN) - (b[i] ?? Number.NaN));
    if (Number.isNaN(difference)) return Number.POSITIVE_INFINITY;
    largest = Math.max(largest, difference);
  }
  return largest;
}

/** Plays (from, to] at a fixed rate, landing exactly on `to`. */
function play(
  barrier: ShoreBarrier,
  from: number,
  to: number,
  alarm: number | ((frame: number) => number),
  hz = 60,
  onFrame?: (seconds: number) => void,
): void {
  const frames = Math.max(1, Math.round((to - from) * hz));
  for (let frame = 1; frame <= frames; frame += 1) {
    const seconds = from + ((to - from) * frame) / frames;
    barrier.tick(seconds, typeof alarm === 'number' ? alarm : alarm(frame), false);
    onFrame?.(seconds);
  }
}

interface Lamp {
  readonly x: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly brightness: number;
  /** Hue only: independent of the ripple's brightness. */
  readonly warmth: number;
}

/** Lamps of one wing, from the gap outwards. */
function wingLamps(barrier: ShoreBarrier, side: -1 | 1 = 1): Lamp[] {
  const colours = lampColours(barrier);
  return instanceMatrices(meshNamed(barrier, LENSES))
    .map((matrix, index) => {
      const r = colours.getX(index);
      const g = colours.getY(index);
      const b = colours.getZ(index);
      return { x: new Vector3().setFromMatrixPosition(matrix).x, r, g, b, brightness: r + g + b, warmth: r / (r + b) };
    })
    .filter((lamp) => Math.sign(lamp.x) === side)
    .sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
}

function first<T>(list: readonly T[]): T {
  const value = list[0];
  if (value === undefined) throw new Error('Empty list');
  return value;
}

function last<T>(list: readonly T[]): T {
  const value = list[list.length - 1];
  if (value === undefined) throw new Error('Empty list');
  return value;
}

function capstanAngles(barrier: ShoreBarrier): { x: number; angle: number }[] {
  return instanceMatrices(meshNamed(barrier, CAPSTANS)).map((matrix) => {
    const axis = new Vector3(1, 0, 0).transformDirection(matrix);
    return { x: new Vector3().setFromMatrixPosition(matrix).x, angle: Math.atan2(-axis.z, axis.x) };
  });
}

/** Signed rotation from one reading to the next, in (-PI, PI]. */
function turned(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function capstanTravel(barrier: ShoreBarrier, rest: readonly { angle: number }[]): number[] {
  return capstanAngles(barrier).map(({ angle }, index) => turned(rest[index]?.angle ?? Number.NaN, angle));
}

function mastTips(barrier: ShoreBarrier): Vector3[] {
  return instanceMatrices(meshNamed(barrier, MASTS)).map((matrix) => new Vector3(0, 0.13, 0).applyMatrix4(matrix));
}

function lowestCablePoint(barrier: ShoreBarrier): number {
  const positions = attributeOf(meshNamed(barrier, CABLES), 'position');
  let lowest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < positions.count; i += 1) lowest = Math.min(lowest, positions.getY(i));
  return lowest;
}

// --- Geometry helpers -------------------------------------------------------------------------

function vertexOrder(mesh: Mesh): number[] {
  const index = mesh.geometry.getIndex();
  return index ? Array.from(index.array) : Array.from({ length: attributeOf(mesh, 'position').count }, (_, i) => i);
}

interface Envelope {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Triangles that touch or bridge the crew gap. */
  gapIntrusions: number;
  finite: boolean;
}

function envelopeOf(meshes: readonly Mesh[]): Envelope {
  const envelope: Envelope = {
    minX: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minZ: Number.POSITIVE_INFINITY,
    maxZ: Number.NEGATIVE_INFINITY,
    gapIntrusions: 0,
    finite: true,
  };
  const point = new Vector3();
  for (const mesh of meshes) {
    const positions = attributeOf(mesh, 'position');
    const order = vertexOrder(mesh);
    for (const matrix of instanceMatrices(mesh)) {
      let low = Number.POSITIVE_INFINITY;
      let high = Number.NEGATIVE_INFINITY;
      order.forEach((vertex, corner) => {
        point.fromBufferAttribute(positions, vertex).applyMatrix4(matrix);
        if (!Number.isFinite(point.x + point.y + point.z)) envelope.finite = false;
        envelope.minX = Math.min(envelope.minX, point.x);
        envelope.maxX = Math.max(envelope.maxX, point.x);
        envelope.minY = Math.min(envelope.minY, point.y);
        envelope.maxY = Math.max(envelope.maxY, point.y);
        envelope.minZ = Math.min(envelope.minZ, point.z);
        envelope.maxZ = Math.max(envelope.maxZ, point.z);
        low = Math.min(low, point.x);
        high = Math.max(high, point.x);
        if (corner % 3 === 2) {
          const gap = SHORE_BARRIER_BOUNDS.gapHalfWidth;
          if (low <= gap && high >= -gap) envelope.gapIntrusions += 1;
          low = Number.POSITIVE_INFINITY;
          high = Number.NEGATIVE_INFINITY;
        }
      });
    }
  }
  return envelope;
}

function expectInsideEnvelope(barrier: ShoreBarrier): void {
  const all = envelopeOf(meshesOf(barrier));
  const body = envelopeOf(meshesOf(barrier).filter((mesh) => mesh.name !== MASTS));
  const { width, depth, bodyHeight, mastHeight } = SHORE_BARRIER_BOUNDS;
  expect(all.finite).toBe(true);
  expect(all.gapIntrusions).toBe(0);
  expect(all.minX).toBeGreaterThanOrEqual(-width / 2 - EPSILON);
  expect(all.maxX).toBeLessThanOrEqual(width / 2 + EPSILON);
  expect(all.minZ).toBeGreaterThanOrEqual(-depth / 2 - EPSILON);
  expect(all.maxZ).toBeLessThanOrEqual(depth / 2 + EPSILON);
  expect(all.minY).toBeGreaterThanOrEqual(-EPSILON);
  expect(all.maxY).toBeLessThanOrEqual(mastHeight + EPSILON);
  expect(body.maxY).toBeLessThanOrEqual(bodyHeight + EPSILON);
}

// ----------------------------------------------------------------------------------------------

describe('shoreBarrier: form', () => {
  it('uses exactly ten single-material draws', () => {
    const barrier = shoreBarrier(1);
    expect(barrier.group.children.map((child) => child.name).sort()).toEqual([...NAMES].sort());
    for (const mesh of meshesOf(barrier)) {
      expect(Array.isArray(mesh.material)).toBe(false);
      expect(mesh.geometry.groups).toHaveLength(0);
      expect(mesh.castShadow).toBe(false);
      expect(mesh.children).toHaveLength(0);
    }
    barrier.dispose();
  });

  it('fills the specified envelope and leaves the crew gap empty, for every seed', () => {
    for (const seed of SEEDS) {
      const barrier = shoreBarrier(seed);
      expectInsideEnvelope(barrier);
      const all = envelopeOf(meshesOf(barrier));
      const body = envelopeOf(meshesOf(barrier).filter((mesh) => mesh.name !== MASTS));
      expect(all.maxX - all.minX).toBeCloseTo(SHORE_BARRIER_BOUNDS.width, 4);
      expect(all.maxZ - all.minZ).toBeCloseTo(SHORE_BARRIER_BOUNDS.depth, 4);
      expect(all.minY).toBeCloseTo(0, 5);
      expect(body.maxY).toBeCloseTo(SHORE_BARRIER_BOUNDS.bodyHeight, 4);
      expect(all.maxY).toBeGreaterThan(0.22);
      barrier.dispose();
    }
  });

  it('stays inside the envelope while everything moves', () => {
    const barrier = shoreBarrier(42);
    barrier.tick(0, 0, false);
    for (let i = 1; i <= 24; i += 1) {
      barrier.tick(i * 0.43, i < 14 ? 1 : 0.2, false);
      expectInsideEnvelope(barrier);
    }
    barrier.dispose();
  });

  it('has outward winding, unit normals and no degenerate triangle', () => {
    const barrier = shoreBarrier(7);
    const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
    const normal = new Vector3();
    const sum = new Vector3();
    const edge = new Vector3();
    const face = new Vector3();
    for (const mesh of meshesOf(barrier)) {
      const positions = attributeOf(mesh, 'position');
      const normals = attributeOf(mesh, 'normal');
      const order = vertexOrder(mesh);
      let inverted = 0;
      let degenerate = 0;
      let worstLength = 0;
      expect(order.length % 3).toBe(0);
      for (let i = 0; i < order.length; i += 3) {
        sum.set(0, 0, 0);
        corners.forEach((corner, k) => {
          const vertex = order[i + k] ?? -1;
          corner.fromBufferAttribute(positions, vertex);
          normal.fromBufferAttribute(normals, vertex);
          worstLength = Math.max(worstLength, Math.abs(normal.length() - 1));
          sum.add(normal);
        });
        face.subVectors(corners[1], corners[0]).cross(edge.subVectors(corners[2], corners[0]));
        if (!(face.length() > 1e-11)) degenerate += 1;
        if (!(face.dot(sum) > 0)) inverted += 1;
      }
      expect({ mesh: mesh.name, inverted, degenerate }).toEqual({ mesh: mesh.name, inverted: 0, degenerate: 0 });
      expect(worstLength).toBeLessThan(1e-4);
      for (const matrix of instanceMatrices(mesh)) expect(matrix.determinant()).toBeGreaterThan(0);
    }
    barrier.dispose();
  });

  it('stays within a modest triangle budget', () => {
    const barrier = shoreBarrier(3);
    const triangles = meshesOf(barrier).reduce(
      (total, mesh) => total + (vertexOrder(mesh).length / 3) * instanceMatrices(mesh).length,
      0,
    );
    expect(triangles).toBeGreaterThan(5_000);
    expect(triangles).toBeLessThan(50_000);
    barrier.dispose();
  });

  it('relies on stock materials, vertex colours and no texture', () => {
    const barrier = shoreBarrier(3);
    for (const mesh of meshesOf(barrier)) {
      const material = mesh.material;
      if (Array.isArray(material)) throw new Error('Unexpected material array');
      expect(['MeshStandardMaterial', 'MeshBasicMaterial']).toContain(material.type);
      expect(material.type === 'MeshBasicMaterial').toBe(mesh.name === LENSES);
      expect(material.vertexColors).toBe(true);
      expect(material.transparent).toBe(false);
      expect(Object.values(material).some((value) => Boolean(value?.isTexture))).toBe(false);
      expect(attributeOf(mesh, 'color').count).toBe(attributeOf(mesh, 'position').count);
    }
    barrier.dispose();
  });

  it('is reproducible from its seed and varies between seeds', () => {
    const snapshot = (seed: number): number[] => {
      const barrier = shoreBarrier(seed);
      barrier.tick(0, 0, false);
      barrier.tick(1.3, 0.7, false);
      const values = meshesOf(barrier).flatMap((mesh) => [
        ...Array.from(attributeOf(mesh, 'position').array),
        ...Array.from(attributeOf(mesh, 'color').array),
        ...instanceMatrices(mesh).flatMap((matrix) => matrix.elements),
      ]);
      barrier.dispose();
      return values;
    };
    const reference = snapshot(11);
    expect(largestDifference(reference, snapshot(11))).toBe(0);
    expect(largestDifference(reference, snapshot(12))).toBeGreaterThan(0);
    expect(largestDifference(snapshot(0.25), snapshot(0.75))).toBeGreaterThan(0);
  });

  it('accepts any number as a seed', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0, 1e300, -1.5]) {
      const barrier = shoreBarrier(seed);
      expectInsideEnvelope(barrier);
      barrier.dispose();
    }
  });
});

describe('shoreBarrier: alarm sequence', () => {
  it('shows steady muted cyan when clear', () => {
    const barrier = shoreBarrier(7);
    barrier.tick(0, 0, false);
    const before = Array.from(lampColours(barrier).array);
    for (const lamp of [...wingLamps(barrier, -1), ...wingLamps(barrier, 1)]) {
      expect(lamp.b).toBeGreaterThan(lamp.r * 2);
      expect(lamp.g).toBeGreaterThan(lamp.r * 2);
      expect(Math.max(lamp.r, lamp.g, lamp.b)).toBeLessThan(0.8);
    }
    play(barrier, 0, 6, 0);
    expect(largestDifference(before, Array.from(lampColours(barrier).array))).toBe(0);
    barrier.dispose();
  });

  it('spreads amber from the gap outwards at successive instants', () => {
    const barrier = shoreBarrier(7);
    barrier.tick(0, 0, false);
    const cold = first(wingLamps(barrier)).warmth;

    play(barrier, 0, 0.4, 1);
    let lamps = wingLamps(barrier);
    expect(first(lamps).warmth).toBeGreaterThan(cold + 0.2);
    expect(last(lamps).warmth).toBeCloseTo(cold, 4);

    play(barrier, 0.4, 0.9, 1);
    lamps = wingLamps(barrier);
    const hot = first(lamps).warmth;
    expect(hot).toBeGreaterThan(0.9);
    expect(last(lamps).warmth).toBeCloseTo(cold, 4);
    for (let i = 1; i < lamps.length; i += 1) {
      expect(lamps[i]?.warmth ?? 1).toBeLessThanOrEqual((lamps[i - 1]?.warmth ?? 0) + 1e-5);
    }

    play(barrier, 0.9, 1.6, 1);
    const outer = last(wingLamps(barrier)).warmth;
    expect(outer).toBeGreaterThan(cold + 0.2);
    expect(outer).toBeLessThan(hot);

    play(barrier, 1.6, 10, 1);
    for (const lamp of wingLamps(barrier)) {
      expect(lamp.warmth).toBeCloseTo(hot, 3);
      expect(lamp.r).toBeGreaterThan(lamp.g);
      expect(lamp.g).toBeGreaterThan(lamp.b);
      expect(lamp.r).toBeLessThan(0.8);
    }
    barrier.dispose();
  });

  it('lights both wings symmetrically', () => {
    const barrier = shoreBarrier(5);
    barrier.tick(0, 0, false);
    play(barrier, 0, 1.1, 1);
    const left = wingLamps(barrier, -1);
    const right = wingLamps(barrier, 1);
    expect(left).toHaveLength(12);
    expect(right).toHaveLength(12);
    expect(largestDifference(left.map((lamp) => lamp.brightness), right.map((lamp) => lamp.brightness))).toBeLessThan(1e-6);
    barrier.dispose();
  });

  it('reads a partial alarm as a partial length of amber', () => {
    const barrier = shoreBarrier(5);
    barrier.tick(0, 0.5, false);
    const lamps = wingLamps(barrier);
    expect(first(lamps).warmth).toBeGreaterThan(0.9);
    expect(last(lamps).warmth).toBeLessThan(0.3);
    barrier.dispose();
  });

  it('returns to cyan once the alarm clears', () => {
    const barrier = shoreBarrier(5);
    barrier.tick(0, 0, false);
    const clear = pose(barrier).slice(0, lampColours(barrier).array.length);
    play(barrier, 0, 8, 1);
    play(barrier, 8, 20, 0);
    expect(largestDifference(clear, Array.from(lampColours(barrier).array))).toBeLessThan(1e-6);
    barrier.dispose();
  });

  it('carries the crest outwards, one lamp after the other', () => {
    const barrier = shoreBarrier(9);
    barrier.tick(0, 1, false);
    play(barrier, 0, 20, 1);
    const peaks = wingLamps(barrier).map(() => ({ time: 0, brightness: 0 }));
    play(barrier, 20, 20 + RIPPLE_PERIOD, 1, 60, (seconds) => {
      wingLamps(barrier).forEach((lamp, index) => {
        const peak = peaks[index];
        if (peak && lamp.brightness > peak.brightness) {
          peak.time = seconds;
          peak.brightness = lamp.brightness;
        }
      });
    });
    const origin = first(peaks).time;
    const delays = peaks.map((peak) => (peak.time - origin + RIPPLE_PERIOD) % RIPPLE_PERIOD);
    for (let i = 1; i < delays.length; i += 1) {
      expect(delays[i] ?? 0).toBeGreaterThan(delays[i - 1] ?? Number.POSITIVE_INFINITY);
    }
    barrier.dispose();
  });
});

describe('shoreBarrier: light safety', () => {
  it('ripples slowly and never goes dark', () => {
    const barrier = shoreBarrier(9);
    barrier.tick(0, 1, false);
    play(barrier, 0, 12, 1);
    const count = wingLamps(barrier).length;
    const tracks: number[][] = Array.from({ length: count }, () => []);
    play(barrier, 12, 22, 1, 60, () => {
      wingLamps(barrier).forEach((lamp, index) => tracks[index]?.push(lamp.brightness));
    });
    for (const track of tracks) {
      const high = Math.max(...track);
      const low = Math.min(...track);
      expect(low / high).toBeGreaterThan(0.45);
      expect(low / high).toBeLessThan(0.7);
      let crests = 0;
      let fastest = 0;
      for (let i = 1; i < track.length; i += 1) {
        const previous = track[i - 1] ?? 0;
        const current = track[i] ?? 0;
        const next = track[i + 1] ?? Number.POSITIVE_INFINITY;
        fastest = Math.max(fastest, Math.abs(current - previous) / high);
        if (current > previous && current >= next) crests += 1;
      }
      // Ten seconds hold fewer than three periods.
      expect(crests).toBeLessThanOrEqual(3);
      expect(fastest).toBeLessThan(0.02);
    }
    barrier.dispose();
  });

  it('absorbs a chattering alarm instead of flashing', () => {
    const barrier = shoreBarrier(9);
    barrier.tick(0, 0, false);
    // Six frames on, six frames off: a 5 Hz square wave.
    const chatter = (frame: number): number => (Math.floor(frame / 6) % 2 === 0 ? 1 : 0);
    play(barrier, 0, 8, chatter);
    const ranges = wingLamps(barrier).map(() => ({ low: 1, high: 0 }));
    play(barrier, 8, 12, chatter, 60, () => {
      wingLamps(barrier).forEach((lamp, index) => {
        const range = ranges[index];
        if (!range) return;
        range.low = Math.min(range.low, lamp.warmth);
        range.high = Math.max(range.high, lamp.warmth);
      });
    });
    for (const range of ranges) expect(range.high - range.low).toBeLessThan(0.15);
    barrier.dispose();
  });
});

describe('shoreBarrier: mechanics', () => {
  it('winds the capstans smoothly to a stop, in opposite directions at the ends of a wing', () => {
    const barrier = shoreBarrier(21);
    barrier.tick(0, 0, false);
    const rest = capstanAngles(barrier);
    const history: number[][] = [];
    let previous = 0;
    for (const instant of [0.1, 0.4, 0.9, 1.6, 3, 9]) {
      play(barrier, previous, instant, 1);
      history.push(capstanTravel(barrier, rest));
      previous = instant;
    }

    rest.forEach(({ x }, index) => {
      const inner = Math.abs(x) < 1;
      const direction = Math.sign(x) * (inner ? -1 : 1);
      const travel = history.map((sample) => (sample[index] ?? Number.NaN) * direction);
      for (let i = 1; i < travel.length; i += 1) {
        expect(travel[i] ?? 0).toBeGreaterThan(travel[i - 1] ?? Number.POSITIVE_INFINITY);
      }
      // A heavy drum starts gently: after 0.1 s it has barely moved.
      expect(first(travel)).toBeGreaterThan(0);
      expect(first(travel)).toBeLessThan(FULL_TURN_AT_ALARM * 0.05);
      expect(last(travel)).toBeCloseTo(FULL_TURN_AT_ALARM, 3);
    });

    play(barrier, 9, 20, 0);
    for (const travel of capstanTravel(barrier, rest)) expect(travel).toBeCloseTo(0, 4);
    barrier.dispose();
  });

  it('takes up cable slack with the alarm while clamped points hold still', () => {
    const barrier = shoreBarrier(21);
    barrier.tick(0, 0, false);
    const positions = attributeOf(meshNamed(barrier, CABLES), 'position');
    const slack = Array.from(positions.array);
    const heights = [lowestCablePoint(barrier)];
    expect(first(heights)).toBeGreaterThan(FOOT_TOP);
    let previous = 0;
    for (const instant of [0.5, 1.2, 2.5, 9]) {
      play(barrier, previous, instant, 1);
      heights.push(lowestCablePoint(barrier));
      previous = instant;
    }
    for (let i = 1; i < heights.length; i += 1) {
      expect(heights[i] ?? 0).toBeGreaterThan(heights[i - 1] ?? Number.POSITIVE_INFINITY);
    }

    let sideways = 0;
    let dropped = 0;
    let still = 0;
    for (let i = 0; i < positions.count; i += 1) {
      sideways = Math.max(sideways, Math.abs(positions.getX(i) - (slack[i * 3] ?? Number.NaN)));
      sideways = Math.max(sideways, Math.abs(positions.getZ(i) - (slack[i * 3 + 2] ?? Number.NaN)));
      const lift = positions.getY(i) - (slack[i * 3 + 1] ?? Number.NaN);
      if (lift < -1e-7) dropped += 1;
      if (Math.abs(lift) < 1e-7) still += 1;
    }
    expect(sideways).toBe(0);
    expect(dropped).toBe(0);
    // Eleven clamped rings of six vertices on each of the four runs, at the very least.
    expect(still).toBeGreaterThanOrEqual(4 * 11 * 6);
    barrier.dispose();
  });

  it('sways the masts gently around upright', () => {
    const barrier = shoreBarrier(21);
    barrier.tick(0, 0, false);
    const upright = mastTips(barrier);
    expect(upright).toHaveLength(6);
    let widest = 0;
    let fastest = 0;
    let before = mastTips(barrier);
    play(barrier, 0, 15, 0, 60, () => {
      const now = mastTips(barrier);
      now.forEach((tip, index) => {
        widest = Math.max(widest, tip.distanceTo(upright[index] ?? new Vector3(Number.NaN)));
        fastest = Math.max(fastest, tip.distanceTo(before[index] ?? new Vector3(Number.NaN)));
      });
      before = now;
    });
    expect(widest).toBeGreaterThan(0.002);
    expect(widest).toBeLessThan(0.012);
    expect(fastest).toBeLessThan(0.0005);
    barrier.dispose();
  });

  it('reaches the same pose at any frame rate', () => {
    const run = (hz: number): number[] => {
      const barrier = shoreBarrier(33);
      barrier.tick(0, 0, false);
      play(barrier, 0, 2.1, 1, hz);
      const result = pose(barrier);
      barrier.dispose();
      return result;
    };
    const reference = run(240);
    // The last rate covers the whole interval in one stalled frame.
    for (const hz of [144, 60, 30, 7, 1 / 2.1]) {
      expect(largestDifference(reference, run(hz))).toBeLessThan(1e-4);
    }
  });
});

describe('shoreBarrier: reduced motion', () => {
  it('gives one still pose per alarm level, whatever the time or history', () => {
    for (const alarm of [0, 0.5, 1]) {
      const fresh = shoreBarrier(8);
      fresh.tick(0, alarm, true);
      const reference = pose(fresh);

      const used = shoreBarrier(8);
      used.tick(0, 0, false);
      play(used, 0, 3.7, 1);
      used.tick(3.71, alarm, true);
      expect(largestDifference(reference, pose(used))).toBeLessThan(1e-6);
      used.tick(400, alarm, true);
      expect(largestDifference(reference, pose(used))).toBeLessThan(1e-6);

      fresh.dispose();
      used.dispose();
    }
  });

  it('settles in one tick even with a frozen clock', () => {
    const barrier = shoreBarrier(8);
    barrier.tick(0, 0, true);
    const cold = last(wingLamps(barrier)).warmth;
    barrier.tick(0, 1, true);
    const lamps = wingLamps(barrier);
    for (const lamp of lamps) {
      expect(lamp.warmth).toBeGreaterThan(cold + 0.5);
      expect(lamp.brightness).toBeCloseTo(first(lamps).brightness, 5);
    }
    barrier.tick(0, 0, true);
    expect(last(wingLamps(barrier)).warmth).toBeCloseTo(cold, 5);
    barrier.dispose();
  });

  it('stops uploading buffers once still', () => {
    const barrier = shoreBarrier(8);
    barrier.tick(0, 0, false);
    play(barrier, 0, 2, 1);
    barrier.tick(2.1, 1, true);
    const settled = versions(barrier);
    for (let i = 1; i <= 50; i += 1) barrier.tick(2.1 + i / 60, 1, true);
    expect(versions(barrier)).toEqual(settled);
    barrier.dispose();
  });

  it('resumes motion without a jump', () => {
    const barrier = shoreBarrier(8);
    barrier.tick(0, 1, false);
    play(barrier, 0, 7.3, 1);
    barrier.tick(7.35, 1, true);
    const still = pose(barrier);
    barrier.tick(7.35 + 1 / 60, 1, false);
    expect(largestDifference(still, pose(barrier))).toBeLessThan(0.03);
    barrier.dispose();
  });
});

describe('shoreBarrier: input robustness', () => {
  it('is presentable before the first tick and adopts the first alarm at once', () => {
    const barrier = shoreBarrier(4);
    expect(first(wingLamps(barrier)).b).toBeGreaterThan(first(wingLamps(barrier)).r);
    barrier.tick(1234.5, 1, false);
    for (const lamp of wingLamps(barrier)) expect(lamp.warmth).toBeGreaterThan(0.9);
    barrier.dispose();
  });

  it('keeps the last valid alarm when given a non-finite one', () => {
    const expected = shoreBarrier(4);
    const actual = shoreBarrier(4);
    expected.tick(0, 0.8, false);
    actual.tick(0, 0.8, false);
    [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY].forEach((invalid, index) => {
      expected.tick(index + 1, 0.8, false);
      actual.tick(index + 1, invalid, false);
      expect(largestDifference(pose(expected), pose(actual))).toBe(0);
    });
    expected.dispose();
    actual.dispose();
  });

  it('clamps an out-of-range alarm', () => {
    const settledPose = (alarm: number): number[] => {
      const barrier = shoreBarrier(4);
      barrier.tick(0, alarm, true);
      const result = pose(barrier);
      barrier.dispose();
      return result;
    };
    expect(largestDifference(settledPose(1), settledPose(50))).toBe(0);
    expect(largestDifference(settledPose(0), settledPose(-3))).toBe(0);
  });

  it('adds no time for a repeated, reversed or invalid clock, then carries on', () => {
    const barrier = shoreBarrier(4);
    barrier.tick(100, 0, false);
    play(barrier, 100, 101, 1);
    const held = pose(barrier);
    for (const seconds of [101, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 5]) {
      barrier.tick(seconds, 1, false);
      expect(largestDifference(held, pose(barrier))).toBeLessThan(1e-6);
    }
    barrier.tick(5.5, 1, false);
    expect(largestDifference(held, pose(barrier))).toBeGreaterThan(1e-3);
    barrier.dispose();
  });

  it('survives extreme clock jumps', () => {
    const barrier = shoreBarrier(4);
    barrier.tick(-Number.MAX_VALUE, 0, false);
    barrier.tick(Number.MAX_VALUE, 1, false);
    expect(pose(barrier).every(Number.isFinite)).toBe(true);
    expectInsideEnvelope(barrier);
    for (const lamp of wingLamps(barrier)) expect(lamp.warmth).toBeGreaterThan(0.9);
    barrier.dispose();
  });
});

describe('shoreBarrier: resources', () => {
  it('creates nothing new while ticking', () => {
    const barrier = shoreBarrier(6);
    const inventory = (): unknown[] =>
      meshesOf(barrier).flatMap((mesh) => [
        mesh,
        mesh.material,
        mesh.geometry,
        ...Object.values(mesh.geometry.attributes),
        attributeOf(mesh, 'position').array,
        ...(mesh instanceof InstancedMesh
          ? [mesh.instanceMatrix, mesh.instanceMatrix.array, mesh.instanceColor, mesh.instanceColor?.array]
          : []),
      ]);
    const before = inventory();
    barrier.tick(0, 0, false);
    play(barrier, 0, 5, (frame) => (frame % 100) / 100);
    const after = inventory();
    expect(after).toHaveLength(before.length);
    expect(after.every((resource, index) => resource === before[index])).toBe(true);
    barrier.dispose();
  });

  it('uploads only the masts once a clear barrier has settled', () => {
    const barrier = shoreBarrier(6);
    barrier.tick(0, 1, false);
    play(barrier, 0, 15, 0);
    const [lamps, capstans, masts, cables] = versions(barrier);
    play(barrier, 15, 16, 0);
    const now = versions(barrier);
    expect(now[0]).toBe(lamps);
    expect(now[1]).toBe(capstans);
    expect(now[2]).toBeGreaterThan(masts ?? Number.POSITIVE_INFINITY);
    expect(now[3]).toBe(cables);
    barrier.dispose();
  });

  it('keeps culling spheres valid in every pose', () => {
    const barrier = shoreBarrier(6);
    barrier.tick(0, 0, false);
    play(barrier, 0, 6, 1, 4, () => {
      for (const mesh of meshesOf(barrier)) {
        const sphere = mesh instanceof InstancedMesh ? mesh.boundingSphere : mesh.geometry.boundingSphere;
        if (!sphere) throw new Error(`${mesh.name} has no culling sphere`);
        const positions = attributeOf(mesh, 'position');
        const point = new Vector3();
        let farthest = 0;
        for (const matrix of instanceMatrices(mesh)) {
          for (let i = 0; i < positions.count; i += 1) {
            point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
            farthest = Math.max(farthest, point.distanceTo(sphere.center));
          }
        }
        expect(farthest).toBeLessThanOrEqual(sphere.radius + EPSILON);
      }
    });
    barrier.dispose();
  });

  it('disposes each owned resource once, and nothing else', () => {
    const barrier = shoreBarrier(6);
    const parent = new Group();
    const guest = new Object3D();
    parent.add(barrier.group);
    barrier.group.add(guest);

    const meshes = meshesOf(barrier);
    const geometries = new Set(meshes.map((mesh) => mesh.geometry));
    const materials = new Set<Material>(meshes.flatMap((mesh) => mesh.material));
    expect(geometries.size).toBe(10);
    expect(materials.size).toBe(5);

    const counts = new Map<object, number>();
    const record = (resource: object) => (): void => {
      counts.set(resource, (counts.get(resource) ?? 0) + 1);
    };
    for (const geometry of geometries) geometry.addEventListener('dispose', record(geometry));
    for (const material of materials) material.addEventListener('dispose', record(material));
    const instanced = meshes.filter((mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh);
    for (const mesh of instanced) mesh.addEventListener('dispose', record(mesh));

    barrier.dispose();
    barrier.dispose();

    expect(counts.size).toBe(geometries.size + materials.size + instanced.length);
    expect([...counts.values()].every((count) => count === 1)).toBe(true);
    expect(barrier.group.children).toEqual([guest]);
    expect(barrier.group.parent).toBe(parent);
  });

  it('ignores ticks after disposal', () => {
    const barrier = shoreBarrier(6);
    barrier.tick(0, 0, false);
    const buffers = dynamicBuffers(barrier);
    const values = buffers.flatMap((attribute) => Array.from(attribute.array));
    const stamps = buffers.map((attribute) => attribute.version);
    barrier.dispose();
    expect(() => barrier.tick(5, 1, false)).not.toThrow();
    expect(() => barrier.tick(6, 1, true)).not.toThrow();
    expect(largestDifference(values, buffers.flatMap((attribute) => Array.from(attribute.array)))).toBe(0);
    expect(buffers.map((attribute) => attribute.version)).toEqual(stamps);
  });

  it('shares nothing between two barriers', () => {
    const one = shoreBarrier(6);
    const two = shoreBarrier(6);
    const owned = new Set<unknown>(meshesOf(one).flatMap((mesh) => [mesh.geometry, mesh.material]));
    for (const mesh of meshesOf(two)) {
      expect(owned.has(mesh.geometry)).toBe(false);
      expect(owned.has(mesh.material)).toBe(false);
    }
    one.dispose();
    two.tick(0, 1, false);
    expect(meshesOf(two)).toHaveLength(10);
    expect(first(wingLamps(two)).warmth).toBeGreaterThan(0.9);
    two.dispose();
  });
});
