/** @verifies docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
import { describe, expect, it } from 'vitest';
import { spotOneShot } from './spotOneShot.js';

/**
 * Fixtures are plain numbers, not sounds: each entry is
 * [time index, amplitude, half-width], drawn as one smooth bump. Bumps have a
 * closed form at fractional indices, so shifted and stretched recordings are
 * exact and never depend on the interpolation under test.
 */
type Bump = readonly [time: number, amplitude: number, halfWidth: number];

const CLIP_LENGTH = 1800;

const CLIP: readonly Bump[] = [
  [62, 0.9, 3],
  [95, -0.7, 2.5],
  [131, 0.5, 3.5],
  [190, -0.8, 3],
  [244, 0.6, 2.5],
  [287, 0.75, 4],
  [351, -0.55, 3],
  [402, 0.85, 2.5],
  [475, -0.65, 3.5],
  [533, -0.4, 3],
  [611, 0.7, 3],
  [668, -0.9, 2.5],
  [742, 0.45, 4],
  [803, 0.6, 3],
  [871, -0.75, 2.5],
  [960, 0.5, 3],
  [1013, 0.8, 3.5],
  [1102, -0.6, 3],
  [1187, 0.55, 2.5],
  [1240, -0.85, 3],
  [1333, 0.65, 3],
  [1421, -0.5, 3.5],
  [1498, 0.7, 2.5],
  [1607, -0.6, 3],
];

const OTHER_ENDING: readonly Bump[] = [
  [716, -0.6, 3],
  [779, 0.8, 2.5],
  [846, 0.5, 3.5],
  [925, -0.7, 3],
  [987, -0.55, 2.5],
  [1059, 0.9, 3],
  [1148, 0.4, 3],
  [1211, 0.65, 3.5],
  [1290, -0.8, 2.5],
  [1377, 0.6, 3],
  [1462, 0.75, 3],
  [1570, -0.5, 2.5],
];

/** Same first half as CLIP, different second half. */
const LOOKALIKE: readonly Bump[] = [...CLIP.slice(0, 12), ...OTHER_ENDING];

const UNRELATED: readonly Bump[] = [
  [48, -0.6, 3],
  [117, 0.8, 2.5],
  [163, 0.45, 3],
  [221, 0.7, 3.5],
  [309, -0.9, 3],
  [377, 0.55, 2.5],
  [438, 0.6, 3],
  [506, -0.5, 4],
  [579, 0.85, 3],
  [640, 0.4, 2.5],
  [701, -0.75, 3],
  [789, -0.65, 3],
  [846, 0.9, 2.5],
  [911, 0.5, 3.5],
  [985, -0.7, 3],
  [1071, -0.45, 3],
  [1129, 0.8, 2.5],
  [1214, 0.6, 3],
  [1302, -0.85, 3],
  [1367, 0.5, 3.5],
  [1455, 0.7, 2.5],
  [1533, -0.55, 3],
  [1590, 0.65, 3],
  [1660, 0.6, 2.5],
];

interface Placement {
  readonly length: number;
  /** Recording index of the clip's index 0; may be fractional or negative. */
  readonly offset?: number;
  readonly rate?: number;
  readonly gain?: number;
}

function draw(bumps: readonly Bump[], placement: Placement): Float32Array {
  const { length, offset = 0, rate = 1, gain = 1 } = placement;
  return Float32Array.from({ length }, (_, index) => {
    const position = (index - offset) * rate;
    let value = 0;
    for (const [time, amplitude, halfWidth] of bumps) {
      value += amplitude * Math.exp(-(((position - time) / halfWidth) ** 2));
    }
    return gain * value;
  });
}

function later(bumps: readonly Bump[], delay: number): Bump[] {
  return bumps.map(([time, amplitude, halfWidth]): Bump => [time + delay, amplitude, halfWidth]);
}

/** Repeatable numeric disturbance, evenly spread between -level and +level. */
function disturbance(length: number, level: number): Float32Array {
  let state = 20231;
  return Float32Array.from({ length }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return level * (state / 2 ** 31 - 1);
  });
}

function add(first: Float32Array, second: Float32Array): Float32Array {
  return first.map((value, index) => value + (second[index] ?? 0));
}

function centsOf(rate: number): number {
  return 1200 * Math.log2(rate);
}

function distance(actual: number, expected: number): number {
  return Math.abs(actual - expected);
}

const NO_MATCH = { score: 0, offsetMs: 0, rate: 1, gain: 0 };
const clip = draw(CLIP, { length: CLIP_LENGTH });

describe('spotOneShot without any significant signal', () => {
  it.each([
    ['an empty clip', new Float32Array(0), clip],
    ['an empty recording', clip, new Float32Array(0)],
    ['two empty arrays', new Float32Array(0), new Float32Array(0)],
    ['a silent clip', new Float32Array(1200), clip],
    ['a silent recording', clip, new Float32Array(8000)],
    ['a recording holding a constant offset', clip, new Float32Array(8000).fill(0.25)],
    ['a recording below -80 dBFS', clip, draw(CLIP, { length: 8000, offset: 900, gain: 5e-5 })],
  ])('returns no candidate for %s', (_, sample, observation) => {
    expect(spotOneShot(sample, observation)).toEqual(NO_MATCH);
  });
});

describe('spotOneShot on a known clip', () => {
  it('finds a handful of literal values', () => {
    const values = [0.1, -0.4, 0.9, -0.7, 0.2, 0.5, -0.8, 0.3, 0.6, -0.9, 0.4, 0.1, -0.5, 0.7, -0.6, 0.1];
    const observation = new Float32Array(96);
    observation.set(
      values.map((value) => value / 2),
      40,
    );

    const match = spotOneShot(Float32Array.from(values), observation);

    expect(match.score).toBeGreaterThan(0.95);
    expect(distance(match.offsetMs, 5)).toBeLessThan(0.125);
    expect(distance(match.gain, 0.5)).toBeLessThan(0.05);
  });

  it.each([-56, -23, 0, 17, 46])('recovers offset, rate and gain at %i cents', (cents) => {
    const observation = draw(CLIP, {
      length: 12000,
      offset: 3217.4,
      rate: 2 ** (cents / 1200),
      gain: 0.4,
    });

    const match = spotOneShot(clip, observation);

    expect(match.score).toBeGreaterThan(0.99);
    expect(match.score).toBeLessThanOrEqual(1);
    expect(distance(match.offsetMs, 3217.4 / 8)).toBeLessThan(0.25);
    expect(distance(centsOf(match.rate), cents)).toBeLessThan(1.5);
    expect(distance(match.gain, 0.4)).toBeLessThan(0.01);
  });

  it('keeps time and rate consistent across a longer clip', () => {
    const bumps = [...CLIP, ...later(UNRELATED, 1800), ...later(OTHER_ENDING, 3000)];
    const observation = draw(bumps, {
      length: 16000,
      offset: 5200.6,
      rate: 2 ** (-31 / 1200),
      gain: 0.35,
    });

    const match = spotOneShot(draw(bumps, { length: 4700 }), observation);

    expect(match.score).toBeGreaterThan(0.98);
    expect(distance(match.offsetMs, 5200.6 / 8)).toBeLessThan(0.25);
    expect(distance(centsOf(match.rate), -31)).toBeLessThan(1);
  });

  it('still locates the clip under an additive disturbance', () => {
    const observation = add(
      draw(CLIP, { length: 12000, offset: 6100.7, rate: 2 ** (29 / 1200), gain: 0.5 }),
      disturbance(12000, 0.08),
    );

    const match = spotOneShot(clip, observation);

    expect(match.score).toBeGreaterThan(0.7);
    expect(match.score).toBeLessThan(0.95);
    expect(distance(match.offsetMs, 6100.7 / 8)).toBeLessThan(0.5);
    expect(distance(centsOf(match.rate), 29)).toBeLessThan(3);
    expect(distance(match.gain, 0.5)).toBeLessThan(0.05);
  });

  it('scores the shape, not the level', () => {
    const observation = draw(CLIP, { length: 9000, offset: 2500.5, gain: 0.5 });
    const quiet = observation.map((value) => value * 0.01);

    const loudMatch = spotOneShot(clip, observation);
    const quietMatch = spotOneShot(clip, quiet);

    expect(quietMatch.score).toBeCloseTo(loudMatch.score, 3);
    expect(quietMatch.offsetMs).toBeCloseTo(loudMatch.offsetMs, 1);
    expect(quietMatch.gain).toBeCloseTo(0.005, 4);
  });

  it('ignores a constant recording offset', () => {
    const observation = draw(CLIP, { length: 9000, offset: 2500 }).map((value) => value + 0.2);

    const match = spotOneShot(clip, observation);

    expect(match.score).toBeGreaterThan(0.98);
    expect(distance(match.offsetMs, 312.5)).toBeLessThan(0.25);
  });

  it('prefers the cleaner of two occurrences', () => {
    const occurrences = add(
      draw(CLIP, { length: 12000, offset: 1000 }),
      draw(CLIP, { length: 12000, offset: 6000.5 }),
    );

    const match = spotOneShot(clip, add(occurrences, disturbance(3500, 0.15)));

    expect(match.score).toBeGreaterThan(0.98);
    expect(distance(match.offsetMs, 6000.5 / 8)).toBeLessThan(0.25);
  });
});

describe('spotOneShot on a partly recorded clip', () => {
  it.each([
    ['starts before the recording', -300.25, 8000, 0.7, 0.95],
    ['overflows both ends', -500, 900, 0.55, 0.85],
  ])('lowers the score when the clip %s', (_, offset, length, low, high) => {
    const match = spotOneShot(clip, draw(CLIP, { length, offset }));

    expect(match.score).toBeGreaterThan(low);
    expect(match.score).toBeLessThan(high);
    expect(distance(match.offsetMs, offset / 8)).toBeLessThan(0.5);
  });

  it('does not accept the last bump alone', () => {
    const match = spotOneShot(clip, draw(CLIP, { length: 8000, offset: -1560 }));

    expect(match.score).toBeLessThan(0.45);
  });
});

describe('spotOneShot on something else', () => {
  it('rejects a disturbance without the clip', () => {
    expect(spotOneShot(clip, disturbance(12000, 0.3)).score).toBeLessThan(0.3);
  });

  it('rejects an unrelated clip', () => {
    const observation = draw(UNRELATED, { length: 12000, offset: 4000 });

    expect(spotOneShot(clip, observation).score).toBeLessThan(0.6);
  });

  it('separates a clip from one sharing only its first half', () => {
    const observation = draw(LOOKALIKE, { length: 12000, offset: 4000.3, rate: 1.01 });

    const wrong = spotOneShot(clip, observation);
    const right = spotOneShot(draw(LOOKALIKE, { length: CLIP_LENGTH }), observation);

    expect(right.score).toBeGreaterThan(0.98);
    expect(wrong.score).toBeLessThan(0.8);
  });
});

describe('spotOneShot input contract', () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY])('refuses %s in either input', (value) => {
    const broken = clip.slice();
    broken[17] = value;

    expect(() => spotOneShot(broken, clip)).toThrow(/sample .* index 17/);
    expect(() => spotOneShot(clip, broken)).toThrow(/observation .* index 17/);
  });

  it('leaves both inputs untouched and repeats its answer', () => {
    const observation = draw(CLIP, { length: 9000, offset: 1234.5, gain: 0.7 });
    const clipBefore = clip.slice();
    const observationBefore = observation.slice();

    const first = spotOneShot(clip, observation);
    const second = spotOneShot(clip, observation);

    expect(second).toEqual(first);
    expect(clip).toEqual(clipBefore);
    expect(observation).toEqual(observationBefore);
  });
});
