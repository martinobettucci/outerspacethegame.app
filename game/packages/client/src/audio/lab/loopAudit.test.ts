/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { describe, expect, it } from 'vitest';
import { edgeQuality, profile, similarity } from './loopAudit';

const RATE = 48_000;

function randomSource(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** All machines share a loud 60 Hz hum and a 2 Hz cycle; only noise differs. */
function machine(seed: number, seconds: number): Float32Array {
  const random = randomSource(seed);
  let low = 0;
  return Float32Array.from({ length: seconds * RATE }, (_, i) => {
    const time = i / RATE;
    const white = 2 * random() - 1;
    low += 0.05 * (2 * random() - 1 - low);
    const cycle = 1 + 0.5 * Math.sin(2 * Math.PI * 2 * time);
    return 0.4 * Math.sin(2 * Math.PI * 60 * time) + cycle * (0.3 * low + 0.05 * white);
  });
}

function rotate(pcm: Float32Array, shift: number): Float32Array {
  const output = new Float32Array(pcm.length);
  output.set(pcm.subarray(shift));
  output.set(pcm.subarray(0, shift), pcm.length - shift);
  return output;
}

function sine(frequency: number, amplitude: number): Float32Array {
  return Float32Array.from(
    { length: 4 * RATE },
    (_, i) => amplitude * Math.sin((2 * Math.PI * frequency * i) / RATE),
  );
}

describe('edgeQuality', () => {
  it('accepts a continuous loop, silence and constant DC', () => {
    expect(edgeQuality(sine(100, 0.5)).warning).toBe(false);
    expect(edgeQuality(new Float32Array(RATE)).score).toBe(1);
    expect(edgeQuality(new Float32Array(RATE).fill(0.25)).score).toBe(1);
  });

  it('flags a broken seam at normal and very low level', () => {
    const loud = edgeQuality(sine(100.0625, 0.5));
    expect(loud.warning).toBe(true);
    expect(loud.score).toBeLessThan(0.5);
    expect(loud.jump).toBeCloseTo(0.5, 1);
    expect(edgeQuality(sine(100.0625, 0.0005)).warning).toBe(true);
  });

  it('accepts a natural attack at the loop start', () => {
    const random = randomSource(7);
    const bursts = Float32Array.from(
      { length: 4 * RATE },
      (_, i) => (2 * random() - 1) * Math.exp(-(i % 12_000) / 600),
    );
    expect(edgeQuality(bursts).warning).toBe(false);
  });

  it('does not let a distant transient hide a click', () => {
    const random = randomSource(8);
    const pcm = sine(100.0625, 0.1);
    for (let i = 0; i < 2_000; i++) {
      pcm[2 * RATE + i] = 2 * random() - 1;
    }
    expect(edgeQuality(pcm).warning).toBe(true);
  });
});

describe('profile and similarity', () => {
  const original = machine(1, 6);
  const reference = profile(original);

  it('is reflexive for informative audio, symmetric and bounded', () => {
    const other = profile(machine(2, 6));
    expect(similarity(reference, reference)).toBe(1);
    const score = similarity(reference, other);
    expect(score).toBe(similarity(other, reference));
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('matches a rotated copy with new gain, polarity and DC', () => {
    const copy = rotate(original, 101_237).map((x) => -0.2 * x + 0.05);
    expect(similarity(reference, profile(copy))).toBeGreaterThan(0.8);
  });

  it('matches a trimmed and then rotated copy', () => {
    const trimmed = original.slice(9_111, original.length - 13_777);
    const copy = rotate(trimmed, 120_011);
    expect(similarity(reference, profile(copy))).toBeGreaterThan(0.6);
  });

  it('matches after codec-like low-pass filtering and added noise', () => {
    // A synthetic stand-in, not a real MP3 round trip.
    const random = randomSource(99);
    let state = 0;
    const copy = rotate(original, 77_777).map((x) => {
      state += 0.8 * (x - state);
      return state + 0.005 * (2 * random() - 1);
    });
    expect(similarity(reference, profile(copy))).toBeGreaterThan(0.6);
  });

  it('separates machines that share the same bass and tempo', () => {
    for (const seed of [11, 12, 13, 14]) {
      const score = similarity(reference, profile(machine(seed, 6)));
      expect(score).toBeLessThan(0.3);
    }
  });

  it('reports no evidence for silence', () => {
    const silent = profile(new Float32Array(4 * RATE));
    expect(similarity(silent, silent)).toBe(0);
  });

  it('rejects unusable input', () => {
    expect(() => profile(new Float32Array(100))).toThrow(RangeError);
    const broken = new Float32Array(4 * RATE);
    broken[5] = Number.NaN;
    expect(() => profile(broken)).toThrow(RangeError);
    expect(() => edgeQuality(broken)).toThrow(RangeError);
  });

  it('compares 60 x 60 twenty-second profiles within budget', () => {
    const distinct = [21, 22, 23, 24].map((seed) => profile(machine(seed, 20)));
    const library = Array.from({ length: 15 }, () => distinct).flat();
    let total = 0;
    const started = Date.now();
    for (const a of library) {
      for (const b of library) total += similarity(a, b);
    }
    const elapsed = Date.now() - started;
    expect(library).toHaveLength(60);
    expect(total).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(15_000);
  }, 60_000);
});
