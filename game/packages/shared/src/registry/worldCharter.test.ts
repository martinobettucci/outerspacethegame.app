/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';

import {
  GRADES,
  MAX_ATTEMPTS_PER_WORLD,
  MAX_CENTROID_MAGNITUDE,
  MAX_TOTAL_WEIGHT,
  MEDIAN_RADIUS,
  RADIUS_SIGMA,
  minimumSeparation,
  parseCharterOrder,
  parseGradeWeights,
  quoteCharter,
  settleCharter,
} from './worldCharter.js';
import type {
  CharterRequest,
  CharterResult,
  Grade,
  GradeWeights,
  MinimumGrade,
  PackSize,
  Point,
  UniformStream,
} from './worldCharter.js';

const WEIGHTS: GradeWeights = { A: 1, B: 2, C: 3, D: 5, E: 8, F: 13 };
const TOTAL_WEIGHT = 32;
const ORIGIN: Point = { x: 0, y: 0 };
const MINIMUMS: ReadonlyArray<MinimumGrade | null> = [null, 'E', 'D', 'C'];

/** With these three uniforms a world lands at the median radius, due "west" (angle pi). */
const MEDIAN_WEST = [0.5, 0.25, 0.5] as const;
/** Same radius, due "north" (angle pi / 2). */
const MEDIAN_NORTH = [0.5, 0.25, 0.25] as const;

const anywhere = (): boolean => true;
const nowhere = (): boolean => false;

function streamOf(...values: number[]): UniformStream {
  return values.values();
}

/** Small reproducible test generator (mulberry32), shifted into the open interval (0, 1). */
function* seeded(seed: number): Generator<number, never, undefined> {
  let state = seed | 0;
  for (;;) {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    yield (((mixed ^ (mixed >>> 14)) >>> 0) + 0.5) / 2 ** 32;
  }
}

function counting(source: UniformStream): { stream: UniformStream; draws: () => number } {
  let draws = 0;
  return {
    stream: {
      next() {
        draws += 1;
        return source.next();
      },
    },
    draws: () => draws,
  };
}

function request(overrides: Partial<CharterRequest> = {}): CharterRequest {
  return {
    order: { worlds: 5, minimumGrade: null },
    weights: WEIGHTS,
    centroid: ORIGIN,
    stream: seeded(1),
    isSeparated: anywhere,
    maxAttemptsPerWorld: 100,
    ...overrides,
  };
}

/** Bypasses the compiler to exercise runtime validation. */
function untypedRequest(patch: Record<string, unknown>): CharterRequest {
  return { ...request(), ...patch } as unknown as CharterRequest;
}

function valueOf<T>(result: CharterResult<T>): T {
  if (!result.ok) throw new Error(`Unexpected ${result.code}: ${result.message}`);
  return result.value;
}

function codeOf(result: CharterResult<unknown>): string {
  return result.ok ? 'ok' : result.code;
}

function gradesOf(charter: CharterRequest): Grade[] {
  return valueOf(settleCharter(charter)).worlds.map((world) => world.grade);
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

describe('quoteCharter', () => {
  const prices: Array<{ worlds: PackSize; minimumGrade: MinimumGrade | null; cents: number }> = [
    { worlds: 1, minimumGrade: null, cents: 299 },
    { worlds: 1, minimumGrade: 'E', cents: 499 },
    { worlds: 1, minimumGrade: 'D', cents: 799 },
    { worlds: 1, minimumGrade: 'C', cents: 1299 },
    { worlds: 5, minimumGrade: null, cents: 999 },
    { worlds: 5, minimumGrade: 'E', cents: 1999 },
    { worlds: 5, minimumGrade: 'D', cents: 3499 },
    { worlds: 5, minimumGrade: 'C', cents: 5999 },
  ];

  it.each(prices)(
    'charges $cents cents for $worlds world(s) with minimum $minimumGrade',
    ({ worlds, minimumGrade, cents }) => {
      const quote = valueOf(quoteCharter({ worlds, minimumGrade }, WEIGHTS));
      expect(quote.totalCents).toBe(cents);
      expect(quote.baseCents + quote.surchargeCentsPerWorld * worlds).toBe(cents);
      expect(quote.simulated).toBe(true);
    },
  );

  const previews: Array<{ minimumGrade: MinimumGrade | null; offered: GradeWeights }> = [
    { minimumGrade: null, offered: { A: 1, B: 2, C: 3, D: 5, E: 8, F: 13 } },
    { minimumGrade: 'E', offered: { A: 1, B: 2, C: 3, D: 5, E: 21, F: 0 } },
    { minimumGrade: 'D', offered: { A: 1, B: 2, C: 3, D: 26, E: 0, F: 0 } },
    { minimumGrade: 'C', offered: { A: 1, B: 2, C: 29, D: 0, E: 0, F: 0 } },
  ];

  it.each(previews)('moves only the grades below minimum $minimumGrade', ({ minimumGrade, offered }) => {
    const quote = valueOf(quoteCharter({ worlds: 1, minimumGrade }, WEIGHTS));
    expect(quote.offeredWeights).toEqual(offered);
    expect(quote.originalWeights).toEqual(WEIGHTS);
    expect(quote.totalWeight).toBe(TOTAL_WEIGHT);
  });

  it('does not alias the caller’s distribution', () => {
    const weights = { ...WEIGHTS };
    const quote = valueOf(quoteCharter({ worlds: 1, minimumGrade: null }, weights));
    weights.A = 999;
    expect(quote.originalWeights).toEqual(WEIGHTS);
  });
});

describe('order validation', () => {
  const inherited: unknown = Object.create({ worlds: 5, minimumGrade: null });
  const computed: unknown = {
    get worlds() {
      return 5;
    },
    minimumGrade: null,
  };

  const invalidOrders: Array<{ label: string; input: unknown }> = [
    { label: 'null', input: null },
    { label: 'undefined', input: undefined },
    { label: 'a string', input: '5' },
    { label: 'an array', input: [5, null] },
    { label: 'an empty object', input: {} },
    { label: 'inherited fields', input: inherited },
    { label: 'a computed field', input: computed },
    { label: 'zero worlds', input: { worlds: 0, minimumGrade: null } },
    { label: 'two worlds', input: { worlds: 2, minimumGrade: null } },
    { label: 'ten worlds', input: { worlds: 10, minimumGrade: null } },
    { label: 'a negative count', input: { worlds: -1, minimumGrade: null } },
    { label: 'a NaN count', input: { worlds: Number.NaN, minimumGrade: null } },
    { label: 'a numeric string', input: { worlds: '5', minimumGrade: null } },
    { label: 'a missing count', input: { minimumGrade: null } },
    { label: 'a missing minimum', input: { worlds: 1 } },
    { label: 'an undefined minimum', input: { worlds: 1, minimumGrade: undefined } },
    { label: 'minimum A', input: { worlds: 1, minimumGrade: 'A' } },
    { label: 'minimum B', input: { worlds: 1, minimumGrade: 'B' } },
    { label: 'minimum F', input: { worlds: 1, minimumGrade: 'F' } },
    { label: 'a lowercase minimum', input: { worlds: 1, minimumGrade: 'c' } },
    { label: 'a padded minimum', input: { worlds: 1, minimumGrade: 'C ' } },
    { label: 'several minimums', input: { worlds: 1, minimumGrade: ['C'] } },
    { label: 'a client price', input: { worlds: 1, minimumGrade: null, totalCents: 1 } },
    { label: 'an unknown field', input: { worlds: 1, minimumGrade: null, coupon: 'FREE' } },
    { label: 'a symbol field', input: { worlds: 1, minimumGrade: null, [Symbol('x')]: 1 } },
  ];

  it.each(invalidOrders)('rejects $label', ({ input }) => {
    expect(codeOf(parseCharterOrder(input))).toBe('invalid-order');

    const { stream, draws } = counting(seeded(1));
    expect(codeOf(settleCharter(untypedRequest({ order: input, stream })))).toBe('invalid-order');
    expect(draws()).toBe(0);
  });

  it('accepts a decoded JSON order', () => {
    const input: unknown = JSON.parse('{"minimumGrade":"D","worlds":5}');
    expect(valueOf(parseCharterOrder(input))).toEqual({ worlds: 5, minimumGrade: 'D' });
  });
});

describe('distribution validation', () => {
  const invalidWeights: Array<{ label: string; input: unknown }> = [
    { label: 'null', input: null },
    { label: 'an array', input: [1, 2, 3, 5, 8, 13] },
    { label: 'a missing grade', input: { A: 1, B: 2, C: 3, D: 5, E: 8 } },
    { label: 'an extra grade', input: { ...WEIGHTS, G: 1 } },
    { label: 'a negative weight', input: { ...WEIGHTS, F: -1 } },
    { label: 'a fractional weight', input: { ...WEIGHTS, F: 0.5 } },
    { label: 'a NaN weight', input: { ...WEIGHTS, F: Number.NaN } },
    { label: 'an infinite weight', input: { ...WEIGHTS, F: Number.POSITIVE_INFINITY } },
    { label: 'a string weight', input: { ...WEIGHTS, F: '13' } },
    { label: 'only zero weights', input: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 } },
    { label: 'an excessive total', input: { A: MAX_TOTAL_WEIGHT, B: 1, C: 0, D: 0, E: 0, F: 0 } },
  ];

  it.each(invalidWeights)('rejects $label', ({ input }) => {
    expect(codeOf(parseGradeWeights(input))).toBe('invalid-weights');
    expect(codeOf(settleCharter(untypedRequest({ weights: input })))).toBe('invalid-weights');
  });

  it('accepts the largest total and normalises negative zero', () => {
    const weights = valueOf(parseGradeWeights({ A: -0, B: 0, C: 0, D: 0, E: 0, F: MAX_TOTAL_WEIGHT }));
    expect(Object.is(weights.A, 0)).toBe(true);
    expect(weights.F).toBe(MAX_TOTAL_WEIGHT);
  });
});

describe('grade fairness', () => {
  it.each(MINIMUMS.map((minimumGrade) => ({ minimumGrade })))(
    'delivers exactly the previewed counts over every ticket with minimum $minimumGrade',
    ({ minimumGrade }) => {
      const tally: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
      const order = { worlds: 1, minimumGrade } as const;
      for (let ticket = 0; ticket < TOTAL_WEIGHT; ticket += 1) {
        const stream = streamOf((ticket + 0.5) / TOTAL_WEIGHT, ...MEDIAN_WEST);
        for (const grade of gradesOf(request({ order, stream }))) tally[grade] += 1;
      }
      expect(tally).toEqual(valueOf(quoteCharter(order, WEIGHTS)).offeredWeights);
    },
  );

  it('raises the original draw instead of drawing again', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const plain = valueOf(settleCharter(request({ stream: seeded(seed) }))).worlds;
      for (const minimumGrade of ['E', 'D', 'C'] as const) {
        const raised = valueOf(
          settleCharter(request({ order: { worlds: 5, minimumGrade }, stream: seeded(seed) })),
        ).worlds;
        const floor = GRADES.indexOf(minimumGrade);
        expect(raised).toEqual(
          plain.map((world) => ({
            ...world,
            grade: GRADES.indexOf(world.drawnGrade) > floor ? minimumGrade : world.drawnGrade,
          })),
        );
      }
    }
  });

  it('assigns a boundary ticket to the grade it opens', () => {
    const weights: GradeWeights = { A: 1, B: 0, C: 0, D: 0, E: 0, F: 1 };
    const order = { worlds: 1, minimumGrade: null } as const;
    const gradeFor = (uniform: number): Grade[] =>
      gradesOf(request({ order, weights, stream: streamOf(uniform, ...MEDIAN_WEST) }));

    expect(gradeFor(Number.MIN_VALUE)).toEqual(['A']);
    expect(gradeFor(0.5 - Number.EPSILON)).toEqual(['A']);
    expect(gradeFor(0.5)).toEqual(['F']);
    expect(gradeFor(1 - Number.EPSILON / 2)).toEqual(['F']);
  });
});

describe('position law', () => {
  const single = { worlds: 1, minimumGrade: null } as const;

  function positionFor(centroid: Point, uniforms: readonly number[]): Point {
    const stream = streamOf(0.5, ...uniforms);
    const [world] = valueOf(settleCharter(request({ order: single, centroid, stream }))).worlds;
    if (world === undefined) throw new Error('Expected one world.');
    return world.position;
  }

  it('measures the radius and angle from the supplied centroid', () => {
    const west = positionFor({ x: 1200, y: -340 }, MEDIAN_WEST);
    expect(west.x).toBeCloseTo(1200 - MEDIAN_RADIUS, 6);
    expect(west.y).toBeCloseTo(-340, 6);

    const north = positionFor({ x: 1200, y: -340 }, MEDIAN_NORTH);
    expect(north.x).toBeCloseTo(1200, 6);
    expect(north.y).toBeCloseTo(-340 + MEDIAN_RADIUS, 6);
  });

  it('places one standard deviation at 50 * exp(±0.6)', () => {
    const oneSigma = Math.exp(-0.5);
    expect(distance(positionFor(ORIGIN, [oneSigma, 1e-12, 0.3]), ORIGIN)).toBeCloseTo(
      50 * Math.exp(0.6),
      6,
    );
    expect(distance(positionFor(ORIGIN, [oneSigma, 0.5, 0.3]), ORIGIN)).toBeCloseTo(
      50 * Math.exp(-0.6),
      6,
    );
  });

  it('stays finite for the smallest positive uniform', () => {
    const { x, y } = positionFor(ORIGIN, [Number.MIN_VALUE, Number.MIN_VALUE, 0.3]);
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
  });

  it('matches the log-radius moments and has no preferred direction', () => {
    const stream = seeded(20_240);
    const orders = 4000;
    const count = orders * 5;
    let sum = 0;
    let sumOfSquares = 0;
    let sumOfCosines = 0;
    let sumOfSines = 0;
    for (let index = 0; index < orders; index += 1) {
      for (const { position } of valueOf(settleCharter(request({ stream }))).worlds) {
        const radius = distance(position, ORIGIN);
        const logRadius = Math.log(radius / MEDIAN_RADIUS);
        sum += logRadius;
        sumOfSquares += logRadius ** 2;
        sumOfCosines += position.x / radius;
        sumOfSines += position.y / radius;
      }
    }
    const mean = sum / count;
    const deviation = Math.sqrt(sumOfSquares / count - mean ** 2);
    // Each tolerance is at least six standard errors wide.
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(deviation - RADIUS_SIGMA)).toBeLessThan(0.03);
    expect(Math.abs(sumOfCosines / count)).toBeLessThan(0.035);
    expect(Math.abs(sumOfSines / count)).toBeLessThan(0.035);
  });

  it.each([
    { label: 'null', centroid: null },
    { label: 'a missing axis', centroid: { x: 0 } },
    { label: 'an extra axis', centroid: { x: 0, y: 0, z: 0 } },
    { label: 'a NaN axis', centroid: { x: Number.NaN, y: 0 } },
    { label: 'an infinite axis', centroid: { x: 0, y: Number.NEGATIVE_INFINITY } },
    { label: 'a string axis', centroid: { x: '0', y: 0 } },
    { label: 'a remote axis', centroid: { x: MAX_CENTROID_MAGNITUDE * 2, y: 0 } },
  ])('rejects a centroid with $label', ({ centroid }) => {
    expect(codeOf(settleCharter(untypedRequest({ centroid })))).toBe('invalid-centroid');
  });
});

describe('determinism', () => {
  const separated = minimumSeparation(20, [ORIGIN]);
  const settle = (stream: UniformStream, centroid: Point) =>
    valueOf(
      settleCharter(request({ stream, centroid, isSeparated: separated, maxAttemptsPerWorld: 1000 })),
    );
  const east: Point = { x: 30, y: 0 };

  it('repeats a receipt for the same seed and changes it for another', () => {
    expect(settle(seeded(7), ORIGIN)).toEqual(settle(seeded(7), ORIGIN));
    expect(settle(seeded(7), ORIGIN)).not.toEqual(settle(seeded(8), ORIGIN));
  });

  it('gives interleaved orders the same receipts as consecutive orders', () => {
    const first = seeded(11);
    const second = seeded(22);
    const interleaved = {
      first: [settle(first, ORIGIN)],
      second: [settle(second, east)],
    };
    interleaved.first.push(settle(first, ORIGIN));
    interleaved.second.push(settle(second, east));

    const firstAlone = seeded(11);
    const secondAlone = seeded(22);
    expect(interleaved.first).toEqual([settle(firstAlone, ORIGIN), settle(firstAlone, ORIGIN)]);
    expect(interleaved.second).toEqual([settle(secondAlone, east), settle(secondAlone, east)]);
  });

  it('is unaffected by another order settled in the middle of a placement', () => {
    const inner = seeded(22);
    const outer = settleCharter(
      request({
        stream: seeded(11),
        maxAttemptsPerWorld: 1000,
        isSeparated: (candidate, siblings) => {
          settle(inner, east);
          return separated(candidate, siblings);
        },
      }),
    );
    expect(valueOf(outer)).toEqual(settle(seeded(11), ORIGIN));
  });
});

describe('separation', () => {
  it('skips an occupied position and takes the next feasible one', () => {
    const { stream, draws } = counting(streamOf(0.5, ...MEDIAN_WEST, ...MEDIAN_NORTH));
    const { worlds } = valueOf(
      settleCharter(
        request({
          order: { worlds: 1, minimumGrade: null },
          stream,
          isSeparated: minimumSeparation(10, [{ x: -MEDIAN_RADIUS, y: 0 }]),
        }),
      ),
    );
    expect(worlds).toHaveLength(1);
    expect(worlds[0]?.attempts).toBe(2);
    expect(worlds[0]?.position.y).toBeCloseTo(MEDIAN_RADIUS, 6);
    expect(draws()).toBe(1 + 2 * 3);
  });

  it('keeps every world clear of an occupied region and of its siblings', () => {
    const separation = 40;
    const receipt = valueOf(
      settleCharter(
        request({
          stream: seeded(5),
          isSeparated: minimumSeparation(separation, [ORIGIN]),
          maxAttemptsPerWorld: 1000,
        }),
      ),
    );
    const points = [ORIGIN, ...receipt.worlds.map((world) => world.position)];
    expect(points).toHaveLength(6);
    points.forEach((point, index) => {
      for (const other of points.slice(index + 1)) {
        expect(distance(point, other)).toBeGreaterThanOrEqual(separation);
      }
    });
  });

  it('never lets occupancy change the grades', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const open = gradesOf(request({ stream: seeded(seed) }));
      const crowded = gradesOf(
        request({
          stream: seeded(seed),
          isSeparated: minimumSeparation(30, [ORIGIN]),
          maxAttemptsPerWorld: 1000,
        }),
      );
      expect(crowded).toEqual(open);
    }
  });

  it('stops at the attempt limit when nothing is feasible', () => {
    const { stream, draws } = counting(seeded(3));
    let checks = 0;
    const result = settleCharter(
      request({
        stream,
        maxAttemptsPerWorld: 12,
        isSeparated: () => {
          checks += 1;
          return false;
        },
      }),
    );
    expect(codeOf(result)).toBe('no-feasible-placement');
    expect(checks).toBe(12);
    expect(draws()).toBe(5 + 12 * 3);
  });

  it('returns nothing of the order when only the last world fails', () => {
    const result = settleCharter(request({ isSeparated: (_candidate, siblings) => siblings.length < 4 }));
    expect(codeOf(result)).toBe('no-feasible-placement');
    expect(Object.keys(result).sort()).toEqual(['code', 'message', 'ok']);
  });

  it('keeps the grades when a failed order is retried from the same seed', () => {
    const failed = settleCharter(request({ stream: seeded(9), isSeparated: nowhere }));
    expect(codeOf(failed)).toBe('no-feasible-placement');

    let checks = 0;
    const retried = gradesOf(request({ stream: seeded(9), isSeparated: () => (checks += 1) > 50 }));
    expect(retried).toEqual(gradesOf(request({ stream: seeded(9) })));
  });

  it('shows the check immutable points and only earlier siblings', () => {
    const siblingCounts: number[] = [];
    valueOf(
      settleCharter(
        request({
          isSeparated: (candidate, siblings) => {
            siblingCounts.push(siblings.length);
            expect(Object.isFrozen(candidate)).toBe(true);
            expect(Object.isFrozen(siblings)).toBe(true);
            return true;
          },
        }),
      ),
    );
    expect(siblingCounts).toEqual([0, 1, 2, 3, 4]);
  });

  it.each([
    { label: 'a promise', verdict: Promise.resolve(true) },
    { label: 'a truthy number', verdict: 1 },
    { label: 'nothing', verdict: undefined },
  ])('refuses a check that returns $label', ({ verdict }) => {
    const result = settleCharter(untypedRequest({ isSeparated: () => verdict }));
    expect(codeOf(result)).toBe('separation-invalid');
  });

  it('lets an exception from the check reach the caller', () => {
    const isSeparated = (): boolean => {
      throw new TypeError('chart unavailable');
    };
    expect(() => settleCharter(request({ isSeparated }))).toThrow(new TypeError('chart unavailable'));
  });
});

describe('minimumSeparation', () => {
  it('accepts the exact distance and rejects anything closer', () => {
    const check = minimumSeparation(5, [ORIGIN]);
    expect(check({ x: 3, y: 4 }, [])).toBe(true);
    expect(check({ x: 3, y: 3.9 }, [])).toBe(false);
    expect(check({ x: 100, y: 0 }, [{ x: 101, y: 0 }])).toBe(false);
  });

  it('copies the occupied points', () => {
    const occupied: Point[] = [];
    const check = minimumSeparation(5, occupied);
    occupied.push(ORIGIN);
    expect(check(ORIGIN, [])).toBe(true);
  });

  it('rejects unusable settings', () => {
    expect(() => minimumSeparation(-1, [])).toThrow(RangeError);
    expect(() => minimumSeparation(Number.NaN, [])).toThrow(RangeError);
    expect(() => minimumSeparation(1, [{ x: Number.NaN, y: 0 }])).toThrow(RangeError);
  });
});

describe('random stream', () => {
  /** Five grades, then three numbers for each accepted position. */
  const REQUIRED_DRAWS = 5 + 5 * 3;
  const uniforms = Array.from({ length: REQUIRED_DRAWS }, (_, index) => 0.05 + index * 0.04);

  it('fails as a whole wherever the stream ends, and succeeds with exactly enough', () => {
    for (let length = 0; length < REQUIRED_DRAWS; length += 1) {
      const result = settleCharter(request({ stream: streamOf(...uniforms.slice(0, length)) }));
      expect(codeOf(result)).toBe('stream-exhausted');
      expect(result).not.toHaveProperty('value');
    }
    const complete = settleCharter(request({ stream: streamOf(...uniforms) }));
    expect(valueOf(complete).worlds).toHaveLength(5);
  });

  it('fails identically each time an exhausted stream is reused', () => {
    const stream = streamOf(...uniforms.slice(0, 7));
    const failures = [1, 2, 3].map(() => settleCharter(request({ stream })));
    expect(failures.map(codeOf)).toEqual(['stream-exhausted', 'stream-exhausted', 'stream-exhausted']);
    expect(failures[1]).toEqual(failures[0]);
    expect(failures[2]).toEqual(failures[0]);
  });

  it('reports exhaustion while positions are being rejected', () => {
    const result = settleCharter(request({ stream: streamOf(...uniforms), isSeparated: nowhere }));
    expect(codeOf(result)).toBe('stream-exhausted');
  });

  it.each([0, 1, -0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses %s for a grade or a position',
    (value) => {
      expect(codeOf(settleCharter(request({ stream: streamOf(value) })))).toBe('stream-invalid');
      const late = streamOf(...uniforms.slice(0, 5), value);
      expect(codeOf(settleCharter(request({ stream: late })))).toBe('stream-invalid');
    },
  );

  it('refuses values that are not iterator results or numbers', () => {
    for (const step of [undefined, 0.5, {}, { done: false, value: '0.5' }]) {
      const result = settleCharter(untypedRequest({ stream: { next: () => step } }));
      expect(codeOf(result)).toBe('stream-invalid');
    }
  });
});

describe('request validation', () => {
  it.each([
    { label: 'a price', patch: { totalCents: 1 } },
    { label: 'no stream', patch: { stream: null } },
    { label: 'a stream without next()', patch: { stream: [0.5] } },
    { label: 'no separation check', patch: { isSeparated: undefined } },
    { label: 'zero attempts', patch: { maxAttemptsPerWorld: 0 } },
    { label: 'fractional attempts', patch: { maxAttemptsPerWorld: 1.5 } },
    { label: 'unbounded attempts', patch: { maxAttemptsPerWorld: Number.POSITIVE_INFINITY } },
    { label: 'too many attempts', patch: { maxAttemptsPerWorld: MAX_ATTEMPTS_PER_WORLD + 1 } },
  ])('rejects $label', ({ patch }) => {
    expect(codeOf(settleCharter(untypedRequest(patch)))).toBe('invalid-request');
  });
});
