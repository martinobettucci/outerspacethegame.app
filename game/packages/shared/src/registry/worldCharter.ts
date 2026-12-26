/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * World charters: simulated paid offers for randomly graded, randomly placed worlds.
 *
 * Every amount is fictional simulator money. This module performs no I/O, keeps no state
 * and owns no randomness: the caller supplies the stream of uniform numbers.
 *
 * See charter.md for the method and its limits.
 */

import { DEPOSIT_FLOOR_PERCENT, isDepositPercent } from './worldContent.js';

/** Best to worst. The order is load-bearing: a later grade is a worse grade. */
export const GRADES = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F'] as const);
export type Grade = (typeof GRADES)[number];

/** Grades that may be bought as a guaranteed minimum. A and B are never for sale. */
export type MinimumGrade = 'C' | 'D' | 'E';
export type PackSize = 1 | 5;

/** Fictional euro cents for the whole pack, before any minimum-grade surcharge. */
export const BASE_CENTS: Readonly<Record<PackSize, number>> = Object.freeze({ 1: 299, 5: 999 });

/** Fictional euro cents added for each world in the pack. */
export const MINIMUM_GRADE_CENTS_PER_WORLD: Readonly<Record<MinimumGrade, number>> = Object.freeze({
  E: 200,
  D: 500,
  C: 1000,
});

/** Radius law: MEDIAN_RADIUS * lognormal(0, RADIUS_SIGMA), in the caller's chart units. */
export const MEDIAN_RADIUS = 50;
export const RADIUS_SIGMA = 0.6;

/** Keeps every weight far coarser than the resolution of a double-precision uniform. */
export const MAX_TOTAL_WEIGHT = 2 ** 32;
/** Keeps placement offsets well above the rounding error of the centroid. */
export const MAX_CENTROID_MAGNITUDE = 1e9;
/** Hard ceiling on the caller's own per-world attempt limit. */
export const MAX_ATTEMPTS_PER_WORLD = 10_000;

export interface CharterOrder {
  readonly worlds: PackSize;
  /** `null` means no guaranteed minimum. The key must always be present. */
  readonly minimumGrade: MinimumGrade | null;
}

export type GradeWeights = Readonly<Record<Grade, number>>;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Any iterator of numbers strictly between 0 and 1, including a generator. */
export interface UniformStream {
  next(): IteratorResult<number, unknown>;
}

/**
 * Returns `true` when `candidate` respects the minimum separation from everything already
 * on the chart and from `siblings`, the worlds already placed by this same order.
 */
export type SeparationCheck = (candidate: Point, siblings: readonly Point[]) => boolean;

export interface CharterQuote {
  readonly simulated: true;
  readonly currency: 'EUR';
  readonly order: CharterOrder;
  readonly baseCents: number;
  readonly surchargeCentsPerWorld: number;
  readonly totalCents: number;
  readonly originalWeights: GradeWeights;
  /** The distribution actually on offer once the minimum grade has been applied. */
  readonly offeredWeights: GradeWeights;
  /** Denominator for both distributions: probability = weight / totalWeight. */
  readonly totalWeight: number;
  /** Share of the ordinary deposits that each world holds, fixed for the life of the quote. */
  readonly depositPercent: number;
}

export interface CharteredWorld {
  /** Grade drawn from the original distribution, before the minimum was applied. */
  readonly drawnGrade: Grade;
  /** Grade delivered: `drawnGrade`, or the guaranteed minimum if that is better. */
  readonly grade: Grade;
  readonly position: Point;
  /** Candidate positions examined for this world, including the accepted one. */
  readonly attempts: number;
}

export interface CharterReceipt {
  readonly quote: CharterQuote;
  readonly worlds: readonly CharteredWorld[];
}

export interface CharterRequest {
  readonly order: CharterOrder;
  readonly weights: GradeWeights;
  readonly centroid: Point;
  readonly stream: UniformStream;
  readonly isSeparated: SeparationCheck;
  readonly maxAttemptsPerWorld: number;
}

export type CharterFailureCode =
  | 'invalid-request'
  | 'invalid-order'
  | 'invalid-weights'
  | 'invalid-centroid'
  | 'stream-exhausted'
  | 'stream-invalid'
  | 'separation-invalid'
  | 'no-feasible-placement';

export type CharterResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: CharterFailureCode; readonly message: string };

/** Validates an untrusted order, for example a decoded request body. */
export function parseCharterOrder(input: unknown): CharterResult<CharterOrder> {
  return capture(() => readOrder(input));
}

/** Validates an untrusted or configured grade distribution. */
export function parseGradeWeights(input: unknown): CharterResult<GradeWeights> {
  return capture(() => readWeights(input));
}

/** Prices an order and previews its exact grade distribution. Consumes no randomness. */
export function quoteCharter(
  order: CharterOrder,
  weights: GradeWeights,
  depositPercent = 100,
): CharterResult<CharterQuote> {
  return capture(() => buildQuote(readOrder(order), readWeights(weights), depositPercent));
}

/**
 * Resolves an order into concrete worlds, or fails without returning any of them.
 *
 * All grades are drawn before the first position, so neither chart occupancy nor the number
 * of rejected positions can influence a grade. Inputs are validated before the first draw.
 */
export function settleCharter(
  request: CharterRequest,
  planetGrades?: readonly Grade[],
): CharterResult<CharterReceipt> {
  return capture(() => {
    const { order, weights, centroid, stream, isSeparated, maxAttemptsPerWorld } = readRequest(request);
    const quote = buildQuote(order, weights);

    // The persistent generator rolls size, climate, grade and tiles in a
    // dedicated stream per planet. Reuse those grades without a second draw.
    if (
      planetGrades !== undefined &&
      (!Array.isArray(planetGrades) ||
        planetGrades.length !== order.worlds ||
        !Array.from(planetGrades).every((g) => GRADES.includes(g)))
    )
      throw new CharterFailure('invalid-request', 'Expected one ordinary grade per planet.');
    const drawnGrades: Grade[] = planetGrades ? [...planetGrades] : [];
    while (drawnGrades.length < order.worlds) {
      drawnGrades.push(gradeAt(drawUniform(stream), weights, quote.totalWeight));
    }

    let siblings: readonly Point[] = Object.freeze([]);
    const worlds: CharteredWorld[] = [];
    for (const drawnGrade of drawnGrades) {
      const { position, attempts } = placeWorld(
        centroid,
        stream,
        isSeparated,
        siblings,
        maxAttemptsPerWorld,
      );
      siblings = Object.freeze([...siblings, position]);
      worlds.push({
        drawnGrade,
        grade: raiseToMinimum(drawnGrade, order.minimumGrade),
        position,
        attempts,
      });
    }

    return { quote, worlds };
  });
}

/**
 * Builds a Euclidean separation check against `occupied` and the order's own siblings.
 * A candidate at exactly `distance` is accepted. `occupied` is copied when called.
 *
 * @throws RangeError when the distance or an occupied point is not usable.
 */
export function minimumSeparation(distance: number, occupied: readonly Point[]): SeparationCheck {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError('Minimum separation must be a finite, nonnegative number.');
  }
  const obstacles = occupied.map(({ x, y }) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new RangeError('Occupied points must have finite coordinates.');
    }
    return { x, y };
  });
  return (candidate, siblings) => {
    const isClear = (other: Point): boolean =>
      Math.hypot(candidate.x - other.x, candidate.y - other.y) >= distance;
    return obstacles.every(isClear) && siblings.every(isClear);
  };
}

class CharterFailure extends Error {
  readonly code: CharterFailureCode;

  constructor(code: CharterFailureCode, message: string) {
    super(message);
    this.name = 'CharterFailure';
    this.code = code;
  }
}

/** Turns expected failures into results. Exceptions from caller code pass through. */
function capture<T>(operation: () => T): CharterResult<T> {
  try {
    return { ok: true, value: operation() };
  } catch (error: unknown) {
    if (error instanceof CharterFailure) {
      return { ok: false, code: error.code, message: error.message };
    }
    throw error;
  }
}

function buildQuote(order: CharterOrder, weights: GradeWeights, depositPercent = 100): CharterQuote {
  if (!isDepositPercent(depositPercent))
    throw new CharterFailure(
      'invalid-request',
      `The share of the deposits must be a whole percent from ${DEPOSIT_FLOOR_PERCENT} to 100.`,
    );
  const baseCents = BASE_CENTS[order.worlds];
  const surchargeCentsPerWorld =
    order.minimumGrade === null ? 0 : MINIMUM_GRADE_CENTS_PER_WORLD[order.minimumGrade];

  // The preview and the outcomes share raiseToMinimum, so they cannot disagree.
  const offeredWeights: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  for (const grade of GRADES) {
    offeredWeights[raiseToMinimum(grade, order.minimumGrade)] += weights[grade];
  }

  return {
    simulated: true,
    currency: 'EUR',
    order,
    baseCents,
    surchargeCentsPerWorld,
    totalCents: baseCents + surchargeCentsPerWorld * order.worlds,
    originalWeights: weights,
    offeredWeights,
    totalWeight: sumWeights(weights),
    depositPercent,
  };
}

export function raiseToMinimum(grade: Grade, minimum: MinimumGrade | null): Grade {
  if (minimum === null) return grade;
  return GRADES.indexOf(grade) > GRADES.indexOf(minimum) ? minimum : grade;
}

function sumWeights(weights: GradeWeights): number {
  return GRADES.reduce((total, grade) => total + weights[grade], 0);
}

/** Maps a uniform number to one of `totalWeight` equal tickets, dealt from A to F. */
function gradeAt(uniform: number, weights: GradeWeights, totalWeight: number): Grade {
  const ticket = Math.floor(uniform * totalWeight);
  let firstTicketOfNextGrade = 0;
  for (const grade of GRADES) {
    firstTicketOfNextGrade += weights[grade];
    if (ticket < firstTicketOfNextGrade) return grade;
  }
  throw new Error('Unreachable: a uniform below 1 always yields a ticket below the total.');
}

function placeWorld(
  centroid: Point,
  stream: UniformStream,
  isSeparated: SeparationCheck,
  siblings: readonly Point[],
  maxAttempts: number,
): { readonly position: Point; readonly attempts: number } {
  for (let attempts = 1; attempts <= maxAttempts; attempts += 1) {
    const position = drawPosition(centroid, stream);
    const verdict: unknown = isSeparated(position, siblings);
    // A truthy non-boolean, such as a promise, must never pass for an approval.
    if (typeof verdict !== 'boolean') {
      throw new CharterFailure(
        'separation-invalid',
        'The separation check must synchronously return true or false.',
      );
    }
    if (verdict) return { position, attempts };
  }
  throw new CharterFailure(
    'no-feasible-placement',
    `No position with enough separation was found for world ${siblings.length + 1} ` +
      `within ${maxAttempts} attempts. No world was chartered.`,
  );
}

/** Consumes exactly three uniforms: two for the radius (Box-Muller), one for the angle. */
function drawPosition(centroid: Point, stream: UniformStream): Point {
  const magnitude = Math.sqrt(-2 * Math.log(drawUniform(stream)));
  const standardNormal = magnitude * Math.cos(2 * Math.PI * drawUniform(stream));
  const radius = MEDIAN_RADIUS * Math.exp(RADIUS_SIGMA * standardNormal);
  const angle = 2 * Math.PI * drawUniform(stream);
  return Object.freeze({
    x: centroid.x + radius * Math.cos(angle),
    y: centroid.y + radius * Math.sin(angle),
  });
}

function drawUniform(stream: UniformStream): number {
  const step: unknown = stream.next();
  if (typeof step !== 'object' || step === null) {
    throw new CharterFailure('stream-invalid', 'The random stream must return iterator results.');
  }
  if ('done' in step && step.done === true) {
    throw new CharterFailure(
      'stream-exhausted',
      'The random stream ended before the order was complete. No world was chartered.',
    );
  }
  const value: unknown = 'value' in step ? step.value : undefined;
  if (typeof value !== 'number' || !(value > 0 && value < 1)) {
    throw new CharterFailure(
      'stream-invalid',
      'The random stream must yield numbers strictly between 0 and 1.',
    );
  }
  return value;
}

const REQUEST_KEYS = [
  'order',
  'weights',
  'centroid',
  'stream',
  'isSeparated',
  'maxAttemptsPerWorld',
] as const;

function readRequest(input: unknown): CharterRequest {
  const fields = readExactRecord(input, REQUEST_KEYS, 'invalid-request', 'The charter request');
  const order = readOrder(fields.order);
  const weights = readWeights(fields.weights);
  const centroid = readCentroid(fields.centroid);
  const { stream, isSeparated, maxAttemptsPerWorld } = fields;

  if (!isUniformStream(stream)) {
    throw new CharterFailure('invalid-request', 'The random stream must have a next() method.');
  }
  if (!isSeparationCheck(isSeparated)) {
    throw new CharterFailure('invalid-request', 'The separation check must be a function.');
  }
  if (
    typeof maxAttemptsPerWorld !== 'number' ||
    !Number.isInteger(maxAttemptsPerWorld) ||
    maxAttemptsPerWorld < 1 ||
    maxAttemptsPerWorld > MAX_ATTEMPTS_PER_WORLD
  ) {
    throw new CharterFailure(
      'invalid-request',
      `The attempt limit must be an integer from 1 to ${MAX_ATTEMPTS_PER_WORLD}.`,
    );
  }
  return { order, weights, centroid, stream, isSeparated, maxAttemptsPerWorld };
}

function readOrder(input: unknown): CharterOrder {
  const { worlds, minimumGrade } = readExactRecord(
    input,
    ['worlds', 'minimumGrade'] as const,
    'invalid-order',
    'The order',
  );
  if (!isPackSize(worlds)) {
    throw new CharterFailure('invalid-order', 'An order must be for exactly 1 or 5 worlds.');
  }
  if (minimumGrade !== null && !isMinimumGrade(minimumGrade)) {
    throw new CharterFailure(
      'invalid-order',
      'The minimum grade must be "C", "D", "E", or null for no minimum.',
    );
  }
  return { worlds, minimumGrade };
}

function readWeights(input: unknown): GradeWeights {
  const fields = readExactRecord(input, GRADES, 'invalid-weights', 'The grade distribution');
  const weights: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  for (const grade of GRADES) {
    const weight = fields[grade];
    if (typeof weight !== 'number' || !Number.isSafeInteger(weight) || weight < 0) {
      throw new CharterFailure(
        'invalid-weights',
        `The weight of grade ${grade} must be a nonnegative integer.`,
      );
    }
    // Adding to the initial 0 also normalises a negative zero.
    weights[grade] += weight;
  }
  const totalWeight = sumWeights(weights);
  if (totalWeight < 1 || totalWeight > MAX_TOTAL_WEIGHT) {
    throw new CharterFailure(
      'invalid-weights',
      `The grade weights must add up to between 1 and ${MAX_TOTAL_WEIGHT}.`,
    );
  }
  return weights;
}

function readCentroid(input: unknown): Point {
  const { x, y } = readExactRecord(input, ['x', 'y'] as const, 'invalid-centroid', 'The centroid');
  if (!isCentroidCoordinate(x) || !isCentroidCoordinate(y)) {
    throw new CharterFailure(
      'invalid-centroid',
      `Centroid coordinates must be finite and within ${MAX_CENTROID_MAGNITUDE} of the origin.`,
    );
  }
  return { x, y };
}

function isPackSize(value: unknown): value is PackSize {
  return value === 1 || value === 5;
}

function isMinimumGrade(value: unknown): value is MinimumGrade {
  return value === 'C' || value === 'D' || value === 'E';
}

function isCentroidCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Math.abs(value) <= MAX_CENTROID_MAGNITUDE;
}

function isUniformStream(value: unknown): value is UniformStream {
  return (
    typeof value === 'object' && value !== null && 'next' in value && typeof value.next === 'function'
  );
}

function isSeparationCheck(value: unknown): value is SeparationCheck {
  return typeof value === 'function';
}

/**
 * Copies a plain object holding exactly `keys` as ordinary data properties. Missing, extra,
 * symbol, inherited and computed properties are refused, so each value is read only once.
 */
function readExactRecord<K extends string>(
  input: unknown,
  keys: readonly K[],
  code: CharterFailureCode,
  label: string,
): Record<K, unknown> {
  if (typeof input !== 'object' || input === null) {
    throw new CharterFailure(code, `${label} must be a plain object.`);
  }
  const prototype: unknown = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new CharterFailure(code, `${label} must be a plain object.`);
  }

  const allowedKeys: readonly PropertyKey[] = keys;
  for (const key of Reflect.ownKeys(input)) {
    if (!allowedKeys.includes(key)) {
      throw new CharterFailure(code, `${label} has an unexpected field: ${String(key)}.`);
    }
  }

  const copy = {} as Record<K, unknown>;
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (descriptor === undefined) {
      throw new CharterFailure(code, `${label} is missing the field: ${key}.`);
    }
    if (descriptor.enumerable !== true || !('value' in descriptor)) {
      throw new CharterFailure(code, `${label} must hold plain data in the field: ${key}.`);
    }
    copy[key] = descriptor.value;
  }
  return copy;
}
