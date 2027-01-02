/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/DESIGN_SYSTEM_APP.md §14.28 | docs/ANIMATION.md §2/§3 | docs/MANUAL_PLAN.md §10.6 | docs/OVERHAUL.md §O6.15 */
import { describe, expect, it } from 'vitest';
import { MIN_DIAMETER, projectedRadii, type ProjectedSymbol } from './projectedRadii';

type Random = () => number;

/** Seeded mulberry32 generator, so every failure is reproducible. */
function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, low: number, high: number): number {
  return low + (high - low) * random();
}

function randomRadius(random: Random): number {
  const kind = random();
  if (kind < 0.1) return between(random, 0, 1.5);
  if (kind < 0.2) return between(random, 100, 300);
  return between(random, 2, 40);
}

/** Mixes crowded, sparse and grid-aligned scenes (ties, coincident centres). */
function randomScene(random: Random, maxCount = 60): ProjectedSymbol[] {
  const count = 1 + Math.floor(random() * maxCount);
  const span = between(random, 20, 2000);
  const snapped = random() < 0.3;
  return Array.from({ length: count }, (_, index) => {
    const x = between(random, -span / 2, span / 2);
    const y = between(random, -span / 2, span / 2);
    return {
      id: `s${index}`,
      x: snapped ? Math.round(x) : x,
      y: snapped ? Math.round(y) : y,
      r: randomRadius(random),
    };
  });
}

function shuffled<T>(items: readonly T[], random: Random): T[] {
  return items
    .map((item) => ({ item, key: random() }))
    .sort((p, q) => p.key - q.key)
    .map(({ item }) => item);
}

function radiusOf(radii: ReadonlyMap<string, number>, id: string): number {
  const radius = radii.get(id);
  if (radius === undefined) throw new Error(`missing radius for ${id}`);
  return radius;
}

function floorOf(symbol: ProjectedSymbol): number {
  return Math.min(symbol.r, MIN_DIAMETER / 2);
}

function distanceBetween(p: ProjectedSymbol, q: ProjectedSymbol): number {
  return Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
}

function roomBetween(p: ProjectedSymbol, q: ProjectedSymbol, gutter: number): number {
  return Math.max(0, distanceBetween(p, q) - gutter - floorOf(p) - floorOf(q));
}

function growthAt(slack: number, level: number): number {
  return slack === 0 ? 0 : slack / (1 + slack / level);
}

function largestDifference(
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>,
): number {
  let largest = 0;
  for (const [id, radius] of before) {
    largest = Math.max(largest, Math.abs(radius - radiusOf(after, id)));
  }
  return largest;
}

function largestMove(before: readonly ProjectedSymbol[], after: readonly ProjectedSymbol[]): number {
  const targets = new Map(after.map((symbol) => [symbol.id, symbol]));
  let largest = 0;
  for (const symbol of before) {
    const target = targets.get(symbol.id);
    if (target === undefined) throw new Error(`missing symbol ${symbol.id}`);
    largest = Math.max(largest, distanceBetween(symbol, target));
  }
  return largest;
}

describe('projectedRadii: examples', () => {
  it('handles empty input and leaves separated symbols exactly unchanged', () => {
    expect(projectedRadii([]).size).toBe(0);
    const radii = projectedRadii([
      { id: 'a', x: 0, y: 0, r: 10.1 },
      { id: 'b', x: 100, y: 0, r: 20.7 },
    ]);
    expect(radiusOf(radii, 'a')).toBe(10.1);
    expect(radiusOf(radii, 'b')).toBe(20.7);
  });

  it('splits space equally between equals and honours the gutter', () => {
    const symbols = [
      { id: 'a', x: 0, y: 0, r: 20 },
      { id: 'b', x: 36, y: 0, r: 20 },
    ];
    const standard = projectedRadii(symbols);
    expect(radiusOf(standard, 'a')).toBeCloseTo(15, 10);
    expect(radiusOf(standard, 'b')).toBeCloseTo(15, 10);

    const touching = projectedRadii(symbols, 0);
    expect(radiusOf(touching, 'a')).toBeCloseTo(18, 10);
    expect(radiusOf(touching, 'b')).toBeCloseTo(18, 10);
  });

  it('keeps a small icon nearly intact beside a huge one', () => {
    const radii = projectedRadii([
      { id: 'scout', x: 110, y: 0, r: 4 },
      { id: 'star', x: 0, y: 0, r: 400 },
    ]);
    const scout = radiusOf(radii, 'scout');
    const star = radiusOf(radii, 'star');
    expect(scout).toBeGreaterThan(3.85);
    expect(scout + star + 6).toBeCloseTo(110, 9);
  });

  it('stops at the floor and never enlarges symbols already below it', () => {
    const radii = projectedRadii([
      { id: 'a', x: 0, y: 0, r: 30 },
      { id: 'b', x: 0, y: 0, r: 12 },
      { id: 'c', x: 0, y: 0, r: 1 },
      { id: 'd', x: 0, y: 0, r: 0 },
    ]);
    expect([...radii.values()]).toEqual([1.5, 1.5, 1, 0]);
  });

  it('rejects ambiguous or invalid input', () => {
    const valid = { id: 'a', x: 0, y: 0, r: 1 };
    expect(() => projectedRadii([valid, valid])).toThrow(RangeError);
    expect(() => projectedRadii([{ ...valid, x: Number.NaN }])).toThrow(RangeError);
    expect(() => projectedRadii([{ ...valid, y: Infinity }])).toThrow(RangeError);
    expect(() => projectedRadii([{ ...valid, r: -1 }])).toThrow(RangeError);
    expect(() => projectedRadii([valid], -1)).toThrow(RangeError);
    expect(() => projectedRadii([valid], Number.NaN)).toThrow(RangeError);
  });
});

describe('projectedRadii: randomized geometry', () => {
  it('respects bounds, separation and the guaranteed minimum share', () => {
    const random = createRandom(0x51a7);
    for (let run = 0; run < 250; run += 1) {
      const symbols = randomScene(random);
      const gutter = random() < 0.2 ? 0 : between(random, 0, 12);
      const radii = projectedRadii(symbols, gutter);
      expect(radii.size).toBe(symbols.length);

      let boundsError = 0;
      let separationError = 0;
      let shareError = 0;

      for (const p of symbols) {
        const radius = radiusOf(radii, p.id);
        const floor = floorOf(p);
        boundsError = Math.max(boundsError, floor - radius, radius - p.r);

        let smallestRoom = Infinity;
        for (const q of symbols) {
          if (q === p) continue;
          smallestRoom = Math.min(smallestRoom, roomBetween(p, q, gutter));
          const permitted = Math.max(distanceBetween(p, q), floor + floorOf(q) + gutter);
          separationError = Math.max(separationError, radius + radiusOf(radii, q.id) + gutter - permitted);
        }

        const guaranteed = floor + growthAt(p.r - floor, smallestRoom / 2);
        shareError = Math.max(shareError, guaranteed - radius);
      }

      expect(boundsError, `bounds, run ${run}`).toBe(0);
      expect(separationError, `separation, run ${run}`).toBeLessThan(1e-9);
      expect(shareError, `minimum share, run ${run}`).toBeLessThan(1e-9);
    }
  });

  it('gives every reduced symbol a tight and fair blocker', () => {
    const random = createRandom(0xfa1e);
    const tolerance = 1e-6;
    for (let run = 0; run < 250; run += 1) {
      const symbols = randomScene(random);
      const radii = projectedRadii(symbols);

      const unjustified = symbols.filter((p) => {
        const radius = radiusOf(radii, p.id);
        if (radius >= p.r - tolerance) return false;

        const slack = p.r - floorOf(p);
        const growth = radius - floorOf(p);
        const level = (growth * slack) / (slack - growth);

        return !symbols.some((q) => {
          if (q === p) return false;
          const otherGrowth = radiusOf(radii, q.id) - floorOf(q);
          const tight = growth + otherGrowth >= roomBetween(p, q, 6) - tolerance;
          const fair = otherGrowth <= growthAt(q.r - floorOf(q), level) + tolerance;
          return tight && fair;
        });
      });

      expect(unjustified, `run ${run}`).toEqual([]);
    }
  });

  it('preserves size order in pairs and shrinks the larger one more', () => {
    const random = createRandom(0x9a12);
    for (let run = 0; run < 1000; run += 1) {
      const first = between(random, 0.1, 200);
      const second = between(random, 0.1, 200);
      const small = Math.min(first, second);
      const large = Math.max(first, second);
      const radii = projectedRadii([
        { id: 'large', x: 0, y: 0, r: large },
        { id: 'small', x: between(random, 0, 420), y: 0, r: small },
      ]);
      const smallRadius = radiusOf(radii, 'small');
      const largeRadius = radiusOf(radii, 'large');
      expect(smallRadius).toBeLessThanOrEqual(largeRadius + 1e-10);
      expect(largeRadius / large).toBeLessThanOrEqual(smallRadius / small + 1e-10);
    }
  });

  it('is bit-for-bit independent of input order', () => {
    const random = createRandom(0x0bde);
    for (let run = 0; run < 150; run += 1) {
      const symbols = randomScene(random);
      const expected = [...projectedRadii(symbols)];
      expect([...projectedRadii(shuffled(symbols, random))]).toEqual(expected);
    }
  });

  it('is unaffected by rotation and translation', () => {
    const random = createRandom(0x2077);
    for (let run = 0; run < 150; run += 1) {
      const symbols = randomScene(random);
      const angle = between(random, 0, 2 * Math.PI);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const shiftX = between(random, -500, 500);
      const shiftY = between(random, -500, 500);
      const moved = symbols.map((symbol) => ({
        ...symbol,
        x: cos * symbol.x - sin * symbol.y + shiftX,
        y: sin * symbol.x + cos * symbol.y + shiftY,
      }));
      expect(largestDifference(projectedRadii(symbols), projectedRadii(moved))).toBeLessThan(1e-8);
    }
  });

  it('keeps independent clusters exactly independent', () => {
    const random = createRandom(0xc1a5);
    for (let run = 0; run < 100; run += 1) {
      const left = randomScene(random, 30).map((symbol) => ({
        ...symbol,
        id: `left-${symbol.id}`,
      }));
      const right = randomScene(random, 30).map((symbol) => ({
        ...symbol,
        id: `right-${symbol.id}`,
        x: symbol.x + 10_000,
      }));
      expect([...projectedRadii([...right, ...left])]).toEqual([
        ...projectedRadii(left),
        ...projectedRadii(right),
      ]);
    }
  });
});

describe('projectedRadii: continuity', () => {
  it('obeys the displacement bound under random jitter', () => {
    const random = createRandom(0x71e2);
    for (let run = 0; run < 250; run += 1) {
      const symbols = randomScene(random);
      const jitter = 10 ** between(random, -7, -1);
      const moved = symbols.map((symbol) => ({
        ...symbol,
        x: symbol.x + between(random, -jitter, jitter),
        y: symbol.y + between(random, -jitter, jitter),
      }));
      const bound = 2 * (symbols.length - 1) * largestMove(symbols, moved);
      expect(largestDifference(projectedRadii(symbols), projectedRadii(moved))).toBeLessThanOrEqual(
        bound + 1e-8,
      );
    }
  });

  it('does not jump when the nearest neighbour changes', () => {
    const sceneAt = (x: number): ProjectedSymbol[] => [
      { id: 'left', x: -30, y: 0, r: 40 },
      { id: 'mover', x, y: 0, r: 20 },
      { id: 'right', x: 30, y: 0, r: 15 },
    ];
    const step = 0.01;
    let previous = projectedRadii(sceneAt(-1));
    for (let index = 1; index <= 200; index += 1) {
      const next = projectedRadii(sceneAt(-1 + index * step));
      expect(largestDifference(previous, next)).toBeLessThanOrEqual(4 * step + 1e-8);
      previous = next;
    }
  });

  it('stays continuous through a combined 3D rotation and zoom', () => {
    const random = createRandom(0x3dca);
    const bodies = Array.from({ length: 40 }, (_, index) => ({
      id: `body-${index}`,
      x: between(random, -200, 200),
      y: between(random, -200, 200),
      z: between(random, -200, 200),
      r: randomRadius(random),
    }));
    const project = (time: number): ProjectedSymbol[] => {
      const angle = time * Math.PI;
      const zoom = 0.2 * 20 ** time;
      return bodies.map(({ id, x, y, z, r }) => ({
        id,
        x: zoom * (x * Math.cos(angle) + z * Math.sin(angle)),
        y: zoom * y,
        r,
      }));
    };

    let symbols = project(0);
    let radii = projectedRadii(symbols);
    for (let frame = 1; frame <= 2000; frame += 1) {
      const nextSymbols = project(frame / 2000);
      const nextRadii = projectedRadii(nextSymbols);
      const bound = 2 * (bodies.length - 1) * largestMove(symbols, nextSymbols);
      expect(largestDifference(radii, nextRadii)).toBeLessThanOrEqual(bound + 1e-8);
      symbols = nextSymbols;
      radii = nextRadii;
    }
  });
});
