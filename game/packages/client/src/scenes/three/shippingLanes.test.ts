/** @verifies docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import { describe, expect, it } from 'vitest';
import {
  SHIPPING_LANE_RULES as RULES,
  shippingLanes,
  type HeightSampler,
  type ShippingLane,
} from './shippingLanes';

const EPSILON = 1e-9;
const DEEP = -2;
const LAND = 0;

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, 16],
  [16, 1],
  [2, 3],
  [5, 5],
  [8, 7],
  [10, 12],
  [16, 16],
];

interface Point {
  x: number;
  z: number;
}

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const openSea: HeightSampler = () => DEEP;

/** Direction of travel, computed from the documented heading convention only. */
function direction(lane: ShippingLane): Point {
  return { x: Math.round(Math.sin(lane.heading)), z: Math.round(-Math.cos(lane.heading)) };
}

function pointOn(lane: ShippingLane, along: number, across: number): Point {
  const d = direction(lane);
  return { x: lane.x + d.x * along - d.z * across, z: lane.z + d.z * along + d.x * across };
}

function footprint(lane: ShippingLane): Rect {
  const a = pointOn(lane, 0, -RULES.halfWidth);
  const b = pointOn(lane, lane.span, RULES.halfWidth);
  return {
    minX: Math.min(a.x, b.x),
    maxX: Math.max(a.x, b.x),
    minZ: Math.min(a.z, b.z),
    maxZ: Math.max(a.z, b.z),
  };
}

function overlap(a: Rect, b: Rect, slack = 0): boolean {
  return (
    a.minX < b.maxX - slack &&
    a.maxX > b.minX + slack &&
    a.minZ < b.maxZ - slack &&
    a.maxZ > b.minZ + slack
  );
}

function contains(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.minX && point.x <= rect.maxX && point.z >= rect.minZ && point.z <= rect.maxZ
  );
}

/** Points of a lane at intervals no wider than 0.10, edges and ends included. */
function soundings(lane: ShippingLane): Point[] {
  const alongCount = Math.round(lane.span / (RULES.maxSpan / 61));
  const points: Point[] = [];
  for (let i = 0; i <= alongCount; i += 1) {
    for (let j = -6; j <= 6; j += 1) {
      points.push(pointOn(lane, (lane.span * i) / alongCount, (RULES.halfWidth * j) / 6));
    }
  }
  return points;
}

function expectValidPlan(
  lanes: ShippingLane[],
  cols: number,
  rows: number,
  height: HeightSampler,
): void {
  expect(lanes.length).toBeLessThanOrEqual(RULES.maxLanes);
  const plateau = { minX: -cols / 2, maxX: cols / 2, minZ: -rows / 2, maxZ: rows / 2 };
  const prints = lanes.map(footprint);

  lanes.forEach((lane, index) => {
    expect(Object.values(lane).every(Number.isFinite)).toBe(true);
    expect([0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]).toContain(lane.heading);
    expect(lane.span).toBeGreaterThanOrEqual(RULES.minSpan);
    expect(lane.span).toBeLessThanOrEqual(RULES.maxSpan);

    const print = footprint(lane);
    expect(overlap(print, plateau)).toBe(false);
    expect(print.minX).toBeGreaterThanOrEqual(plateau.minX - RULES.margin - EPSILON);
    expect(print.maxX).toBeLessThanOrEqual(plateau.maxX + RULES.margin + EPSILON);
    expect(print.minZ).toBeGreaterThanOrEqual(plateau.minZ - RULES.margin - EPSILON);
    expect(print.maxZ).toBeLessThanOrEqual(plateau.maxZ + RULES.margin + EPSILON);

    const highest = Math.max(...soundings(lane).map((p) => height(p.x, p.z)));
    expect(highest).toBeLessThanOrEqual(RULES.maxBedHeight + 1e-6);

    prints.slice(index + 1).forEach((other) => expect(overlap(print, other)).toBe(false));
  });
}

/** Counts calls and records where the relief was read. */
function recorder(height: HeightSampler): { sample: HeightSampler; points: Point[] } {
  const points: Point[] = [];
  return {
    points,
    sample: (x, z) => {
      points.push({ x, z });
      return height(x, z);
    },
  };
}

/** Land everywhere except in the given pools. */
function pools(...rects: Rect[]): HeightSampler {
  return (x, z) => (rects.some((rect) => contains(rect, { x, z })) ? DEEP : LAND);
}

function withRock(height: HeightSampler, rock: Point, radius: number): HeightSampler {
  return (x, z) => (Math.hypot(x - rock.x, z - rock.z) <= radius ? LAND : height(x, z));
}

function testRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

/** Plateau, a shore dropping over 1 to 2 tiles, and isolated offshore hills. */
function ruggedCoast(cols: number, rows: number, seed: number): HeightSampler {
  const random = testRandom(seed * 7919 + cols * 31 + rows);
  const width = cols + 2 * RULES.margin;
  const depth = rows + 2 * RULES.margin;
  const hills = Array.from({ length: Math.round((width * depth - cols * rows) * 0.12) }, () => ({
    x: (random() - 0.5) * width,
    z: (random() - 0.5) * depth,
    radius: 0.2 + random() * 0.3,
    top: -0.55 + random() * 0.9,
  }));
  const phase = random() * Math.PI * 2;

  return (x, z) => {
    const outside = Math.max(Math.abs(x) - cols / 2, Math.abs(z) - rows / 2);
    if (outside <= 0) return LAND;
    const shore = 1.5 + 0.5 * Math.sin(phase + 1.7 * x + 2.3 * z);
    const t = Math.min(1, outside / shore);
    let ground = -1.5 * t * t * (3 - 2 * t);
    for (const hill of hills) {
      const distance = Math.hypot(x - hill.x, z - hill.z) / hill.radius;
      if (distance < 1) {
        const rise = (1 + Math.cos(Math.PI * distance)) / 2;
        ground = Math.max(ground, -1.5 + (hill.top + 1.5) * rise);
      }
    }
    return ground;
  };
}

describe('shippingLanes in open water', () => {
  it.each(SIZES)('serves both near sides and one far side at full span (%i x %i)', (cols, rows) => {
    for (let seed = 0; seed < 12; seed += 1) {
      const lanes = shippingLanes(cols, rows, seed, openSea);
      expectValidPlan(lanes, cols, rows, openSea);
      expect(lanes).toHaveLength(3);
      lanes.forEach((lane) => expect(lane.span).toBeCloseTo(RULES.maxSpan, 9));

      const [south, east] = lanes.map(footprint);
      expect(south?.minZ).toBeGreaterThan(rows / 2);
      expect(east?.minX).toBeGreaterThan(cols / 2);
    }
  });

  it('starts at x,z and runs along the heading, with all lanes circulating one way', () => {
    const circulations = new Set<number>();
    for (let seed = 0; seed < 40; seed += 1) {
      const turns = shippingLanes(8, 8, seed, openSea).map((lane) => {
        const d = direction(lane);
        const centre = pointOn(lane, lane.span / 2, 0);
        return Math.sign(centre.x * d.z - centre.z * d.x);
      });
      expect(new Set(turns).size).toBe(1);
      turns.forEach((turn) => circulations.add(turn));
    }
    expect([...circulations].sort((a, b) => a - b)).toEqual([-1, 1]);
  });
});

describe('shippingLanes determinism', () => {
  it('repeats the same lanes and the same soundings', () => {
    const relief = ruggedCoast(9, 11, 4);
    const a = recorder(relief);
    const b = recorder(relief);
    expect(shippingLanes(9, 11, 77, a.sample)).toEqual(shippingLanes(9, 11, 77, b.sample));
    expect(a.points).toEqual(b.points);
  });

  it('varies with integer and fractional seeds', () => {
    const plans = (seeds: number[]): number =>
      new Set(seeds.map((seed) => JSON.stringify(shippingLanes(10, 10, seed, openSea)))).size;
    const seeds = Array.from({ length: 20 }, (_, index) => index);
    expect(plans(seeds)).toBeGreaterThan(5);
    expect(plans(seeds.map((seed) => seed / 20))).toBeGreaterThan(5);
  });
});

describe('shippingLanes depth and width', () => {
  it('accepts a bed at the limit and rejects one just above it', () => {
    expect(shippingLanes(8, 8, 1, () => RULES.maxBedHeight)).toHaveLength(3);
    expect(shippingLanes(8, 8, 1, () => RULES.maxBedHeight + 1e-6)).toEqual([]);
  });

  it('fits a lane to an isolated channel, up to both of its ends', () => {
    const channel = { minX: -2, maxX: 2.1, minZ: 6, maxZ: 7.3 };
    const relief = pools(channel);
    const lanes = shippingLanes(8, 8, 3, relief);
    expectValidPlan(lanes, 8, 8, relief);
    expect(lanes).toHaveLength(1);
    expect(lanes[0]?.span).toBeGreaterThan(3.9);
    expect(lanes[0]?.span).toBeLessThanOrEqual(4.1);
  });

  it('refuses channels that are too short or too narrow', () => {
    const plan = (rect: Rect): ShippingLane[] => shippingLanes(8, 8, 3, pools(rect));
    expect(plan({ minX: -0.85, maxX: 0.85, minZ: 6, maxZ: 7.3 })).toEqual([]);
    expect(plan({ minX: -3, maxX: 3, minZ: 6, maxZ: 7 })).toEqual([]);
    expect(plan({ minX: -1.05, maxX: 1.05, minZ: 6, maxZ: 7.3 })).toHaveLength(1);
  });

  it('prefers the longest route over a better placed one', () => {
    const central = { minX: -1.5, maxX: 1.5, minZ: 10, maxZ: 11.3 };
    const longer = { minX: 3, maxX: 8, minZ: 10, maxZ: 11.3 };
    for (let seed = 0; seed < 10; seed += 1) {
      const lanes = shippingLanes(16, 16, seed, pools(central, longer));
      expect(lanes).toHaveLength(1);
      expect(lanes[0]?.span).toBeGreaterThan(4.7);
      expect(lanes[0]?.x).toBeGreaterThanOrEqual(3);
    }
  });

  it('shares a contested corner between the two near sides', () => {
    const relief = pools(
      { minX: -4.5, maxX: 3.8, minZ: 2.5, maxZ: 3.8 },
      { minX: 2.5, maxX: 3.8, minZ: -4.5, maxZ: 3.8 },
    );
    for (let seed = 0; seed < 10; seed += 1) {
      const lanes = shippingLanes(1, 1, seed, relief);
      expectValidPlan(lanes, 1, 1, relief);
      expect(lanes).toHaveLength(2);
      lanes.forEach((lane) => expect(lane.span).toBeCloseTo(RULES.maxSpan, 9));
    }
  });
});

describe('shippingLanes obstacles', () => {
  it('stops short of a rock inside a channel and keeps the longer part', () => {
    const rock = { x: 0.4, z: 6.65 };
    const channel = pools({ minX: -3, maxX: 3, minZ: 6, maxZ: 7.3 });
    const relief = withRock(channel, rock, 0.12);
    const lanes = shippingLanes(8, 8, 5, relief);
    expectValidPlan(lanes, 8, 8, relief);
    expect(lanes).toHaveLength(1);
    const [lane] = lanes;
    if (!lane) throw new Error('expected one lane');
    expect(footprint(lane).maxX).toBeLessThan(rock.x);
    expect(lane.span).toBeGreaterThan(3);
  });

  it('avoids small rocks placed on the ends, corners, edges and axis of a lane', () => {
    for (const original of shippingLanes(8, 8, 9, openSea)) {
      for (const along of [0, original.span / 2, original.span]) {
        for (const across of [-RULES.halfWidth, 0, RULES.halfWidth]) {
          const rock = pointOn(original, along, across);
          const relief = withRock(openSea, rock, 0.1);
          const lanes = shippingLanes(8, 8, 9, relief);
          expectValidPlan(lanes, 8, 8, relief);
          expect(lanes.length).toBeGreaterThan(0);
          expect(lanes.some((lane) => contains(footprint(lane), rock))).toBe(false);
        }
      }
    }
  });

  it('sounds the whole corridor, including its exact ends and edges', () => {
    const { sample, points } = recorder(openSea);
    for (const lane of shippingLanes(6, 6, 2, sample)) {
      const print = footprint(lane);
      const nearby = points.filter(
        (p) =>
          p.x >= print.minX - EPSILON &&
          p.x <= print.maxX + EPSILON &&
          p.z >= print.minZ - EPSILON &&
          p.z <= print.maxZ + EPSILON,
      );
      const missing = soundings(lane).filter(
        (wanted) =>
          !nearby.some(
            (p) => Math.abs(p.x - wanted.x) < EPSILON && Math.abs(p.z - wanted.z) < EPSILON,
          ),
      );
      expect(missing).toEqual([]);
    }
  });

  it('never lets gentle relief break the surface between soundings', () => {
    let found = 0;
    for (let seed = 0; seed < 12; seed += 1) {
      const relief: HeightSampler = (x, z) =>
        -0.75 + 0.35 * Math.sin(1.3 * x + seed) * Math.cos(1.1 * z - seed);
      const lanes = shippingLanes(7, 7, seed, relief);
      found += lanes.length;
      for (const lane of lanes) {
        let highest = -Infinity;
        for (let along = 0; along <= lane.span; along += 0.03) {
          for (let across = -RULES.halfWidth; across <= RULES.halfWidth; across += 0.03) {
            const p = pointOn(lane, along, across);
            highest = Math.max(highest, relief(p.x, p.z));
          }
        }
        expect(highest).toBeLessThan(RULES.seaLevel);
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('shippingLanes stress on rugged coasts', () => {
  it.each(SIZES)('stays safe and within budget among offshore hills (%i x %i)', (cols, rows) => {
    const scenarios = 20;
    let found = 0;
    for (let seed = 0; seed < scenarios; seed += 1) {
      const relief = ruggedCoast(cols, rows, seed);
      const { sample, points } = recorder(relief);
      const lanes = shippingLanes(cols, rows, seed, sample);
      expect(points.length).toBeLessThanOrEqual(RULES.maxHeightCalls);
      expectValidPlan(lanes, cols, rows, relief);
      found += lanes.length;
    }
    // Guards against a planner that would be safe only because it gives up.
    expect(found).toBeGreaterThanOrEqual(scenarios);
  });
});

describe('shippingLanes call budget', () => {
  it('stays cheap in open water', () => {
    const { sample, points } = recorder(openSea);
    shippingLanes(16, 16, 1, sample);
    expect(points.length).toBeLessThanOrEqual(10_000);
  });

  it('stays under the cap when walls force an exhaustive search', () => {
    const isWall = (value: number): boolean => value - Math.floor(value / 1.7) * 1.7 < 0.12;
    const { sample, points } = recorder((x, z) =>
      isWall(Math.abs(z) > Math.abs(x) ? x : z) ? LAND : DEEP,
    );
    shippingLanes(16, 16, 1, sample);
    expect(points.length).toBeGreaterThan(30_000);
    expect(points.length).toBeLessThanOrEqual(RULES.maxHeightCalls);
  });

  it('never sounds the plateau nor beyond the margin', () => {
    const { sample, points } = recorder(ruggedCoast(6, 9, 1));
    shippingLanes(6, 9, 1, sample);
    const stray = points.filter(({ x, z }) => {
      const outside = Math.max(Math.abs(x) - 3, Math.abs(z) - 4.5);
      return outside <= 0 || outside > RULES.margin;
    });
    expect(stray).toEqual([]);
  });
});

describe('shippingLanes robustness', () => {
  it.each([NaN, Infinity, -Infinity, -3, 0, 0.5, 16.5, 1e9])(
    'returns nothing, without sounding, for a plateau size of %s',
    (size) => {
      const { sample, points } = recorder(openSea);
      expect(shippingLanes(size, 8, 1, sample)).toEqual([]);
      expect(shippingLanes(8, size, 1, sample)).toEqual([]);
      expect(points).toHaveLength(0);
    },
  );

  it.each([NaN, Infinity, -Infinity, -0, -12.5, Number.MAX_VALUE])('tolerates seed %s', (seed) => {
    const lanes = shippingLanes(8, 8, seed, openSea);
    expect(lanes).toHaveLength(3);
    expectValidPlan(lanes, 8, 8, openSea);
  });

  it('treats malformed heights as obstacles', () => {
    const malformed: unknown[] = [NaN, Infinity, -Infinity, undefined, null, '-2', {}];
    for (const value of malformed) {
      expect(shippingLanes(4, 4, 1, (() => value) as HeightSampler)).toEqual([]);
    }
  });

  it('survives a sampler that throws, everywhere or in places', () => {
    const throwing: HeightSampler = () => {
      throw new Error('no relief');
    };
    expect(shippingLanes(4, 4, 1, throwing)).toEqual([]);

    const partial: HeightSampler = (x) => {
      if (x < 0) throw new Error('no relief');
      return DEEP;
    };
    const lanes = shippingLanes(8, 8, 1, partial);
    expect(lanes.length).toBeGreaterThan(0);
    lanes.forEach((lane) => expect(footprint(lane).minX).toBeGreaterThanOrEqual(-EPSILON));
  });

  it('returns nothing without a sampler or without water', () => {
    expect(shippingLanes(4, 4, 1, undefined as unknown as HeightSampler)).toEqual([]);
    expect(shippingLanes(4, 4, 1, () => LAND)).toEqual([]);
  });
});
