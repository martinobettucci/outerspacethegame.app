/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// weldLoop.test.ts
import { describe, expect, it } from 'vitest';
import { weldLoop } from './weldLoop';

const TAU = 2 * Math.PI;
const at = (a: ArrayLike<number>, i: number): number => a[i] ?? 0;

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One second of audio, so integer frequencies loop perfectly. */
const render = (rate: number, f: (t: number) => number): Float32Array =>
  Float32Array.from({ length: rate }, (_, i) => f(i / rate));

const chord = (rate: number, level: number): Float32Array =>
  render(
    rate,
    (t) =>
      level *
      (0.4 * Math.sin(TAU * 110 * t + 0.4) +
        0.2 * Math.sin(TAU * 440 * t + 1.1) +
        0.1 * Math.sin(TAU * 3000 * t + 2)),
  );

const brokenTone = (rate: number, level: number): Float32Array =>
  render(rate, (t) => 0.6 * level * Math.sin(TAU * 220.3 * t));

function noisyStep(rate: number, level: number): Float32Array {
  const next = random(1234);
  return render(rate, (t) => level * (0.2 * (next() - 0.5) + 0.5 * (t - 0.5)));
}

const peakOf = (x: Float32Array): number => x.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0);

const meanOf = (x: Float32Array): number => x.reduce((sum, v) => sum + v, 0) / x.length;

/** Largest second difference centred on circular offsets [from, to). */
function curvature(x: Float32Array, from: number, to: number): number {
  const n = x.length;
  const wrap = (i: number): number => at(x, ((i % n) + n) % n);
  let max = 0;
  for (let i = from; i < to; i++) {
    max = Math.max(max, Math.abs(wrap(i - 1) - 2 * wrap(i) + wrap(i + 1)));
  }
  return max;
}

/** RMS first difference near both ends, excluding the wrap itself. */
function brightness(x: Float32Array, width: number): number {
  let sum = 0;
  for (let i = 1; i <= width; i++) {
    sum += (at(x, i) - at(x, i - 1)) ** 2;
    sum += (at(x, x.length - i) - at(x, x.length - i - 1)) ** 2;
  }
  return Math.sqrt(sum / (2 * width));
}

function offsetJump(x: Float32Array, width: number): number {
  return Math.abs(meanOf(x.slice(0, width)) - meanOf(x.slice(-width)));
}

const cases = [22050, 44100, 48000, 96000].flatMap((rate) =>
  [1, 0.1, 0.01].map((level) => ({ rate, level })),
);

describe.each(cases)('weldLoop at $rate Hz, level $level', ({ rate, level }) => {
  it('leaves a smooth periodic seam bit-identical', () => {
    const x = chord(rate, level);
    const before = x.slice();
    expect(weldLoop([x], rate)).toBe(false);
    expect(x).toEqual(before);
  });

  it('removes value and gradient breaks from a tone', () => {
    const x = brokenTone(rate, level);
    const near = Math.round(rate * 0.002);
    const normal = curvature(x, Math.round(rate * 0.4), Math.round(rate * 0.6));
    expect(curvature(x, -near, near)).toBeGreaterThan(10 * normal);
    expect(weldLoop([x], rate)).toBe(true);
    expect(curvature(x, -near, near)).toBeLessThan(2 * normal);
  });

  it('removes an offset step while keeping noise brightness', () => {
    const x = noisyStep(rate, level);
    const width = Math.round(rate * 0.005);
    const millisecond = Math.round(rate * 0.001);
    const brightBefore = brightness(x, width);
    const jumpBefore = offsetJump(x, millisecond);
    expect(weldLoop([x], rate)).toBe(true);
    expect(offsetJump(x, millisecond)).toBeLessThan(0.35 * jumpBefore);
    const ratio = brightness(x, width) / brightBefore;
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.15);
  });

  it('restores the waveform under boundary impulses', () => {
    const clean = chord(rate, level);
    const x = clean.slice();
    x[x.length - 1] = at(x, x.length - 1) + 0.7 * level;
    x[3] = at(x, 3) - 0.7 * level;
    expect(weldLoop([x], rate)).toBe(true);
    let error = 0;
    for (let i = 0; i < x.length; i++) {
      error = Math.max(error, Math.abs(at(x, i) - at(clean, i)));
    }
    expect(error).toBeLessThan(0.02 * level);
  });

  it('respects peak, length, edit extent and mean', () => {
    for (const x of [brokenTone(rate, level), noisyStep(rate, level)]) {
      const before = x.slice();
      expect(weldLoop([x], rate)).toBe(true);
      const edge = Math.ceil(rate * 0.025);
      expect(x.length).toBe(before.length);
      expect(peakOf(x)).toBeLessThanOrEqual(peakOf(before));
      expect(x.slice(edge, -edge)).toEqual(before.slice(edge, -edge));
      expect(Math.abs(meanOf(x) - meanOf(before))).toBeLessThan(0.003 * level);
    }
  });

  it('preserves channel balance and silence', () => {
    const left = brokenTone(rate, level);
    const right = left.map((v) => v * 0.5);
    const silent = new Float32Array(left.length);
    expect(weldLoop([left, right, silent], rate)).toBe(true);
    expect(right).toEqual(left.map((v) => v * 0.5));
    expect(silent.every((v) => v === 0)).toBe(true);
  });
});

describe('weldLoop input handling', () => {
  it('returns false for empty, tiny, silent or non-finite audio', () => {
    expect(weldLoop([], 48000)).toBe(false);
    expect(weldLoop([new Float32Array(8)], 48000)).toBe(false);
    expect(weldLoop([new Float32Array(48000)], 48000)).toBe(false);
    const bad = brokenTone(48000, 1);
    bad[5] = Number.NaN;
    const before = bad.slice();
    expect(weldLoop([bad], 48000)).toBe(false);
    expect(bad).toEqual(before);
  });

  it('rejects mismatched channels and invalid sample rates', () => {
    const a = new Float32Array(1000);
    expect(() => weldLoop([a, new Float32Array(999)], 48000)).toThrow(RangeError);
    expect(() => weldLoop([a], 0)).toThrow(RangeError);
  });
});
