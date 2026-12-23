/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// findSource.test.ts
import { describe, expect, it } from 'vitest';
import { findSource } from './findSource';

const RATE = 8000;
const PERIOD = 5 * RATE;
const LENGTH = 20 * RATE;

/** Deterministic uniform noise in [-0.5, 0.5) (mulberry32). */
function noise(seed: number, length: number): Float32Array {
  let state = seed >>> 0;
  return Float32Array.from({ length }, () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  });
}

/** Repeats the loop, starting at `phase`, with optional per-launch offsets. */
function repeat(
  sample: Float32Array,
  length: number,
  phase: number,
  jitter: readonly number[] = [],
): Float32Array {
  const out = new Float32Array(length);
  const first = -Math.round(phase * sample.length);
  for (let k = 0; first + k * sample.length < length; k++) {
    const launch = first + k * sample.length + (jitter[k] ?? 0);
    for (let n = 0; n < sample.length; n++) {
      const at = launch + n;
      if (at >= 0 && at < length) out[at] = out[at]! + sample[n]!;
    }
  }
  return out;
}

function mix(length: number, ...parts: ReadonlyArray<readonly [Float32Array, number]>): Float32Array {
  return Float32Array.from({ length }, (_, i) =>
    parts.reduce((sum, [signal, gain]) => sum + (signal[i] ?? 0) * gain, 0),
  );
}

function lowpass(signal: Float32Array, cutoffHz: number): Float32Array {
  const alpha = 1 - Math.exp((-2 * Math.PI * cutoffHz) / RATE);
  let y = 0;
  return signal.map((x) => (y += alpha * (x - y)));
}

const db = (gain: number): number => 20 * Math.log10(gain);

function phaseError(a: number, b: number): number {
  const distance = Math.abs(a - b) % 1;
  return Math.min(distance, 1 - distance);
}

function expectWithin(actual: number, expected: number, limit: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(limit);
}

describe('findSource', () => {
  const sample = noise(1, PERIOD);

  it('recovers gain and phase from a clean recording', () => {
    const source = repeat(sample, LENGTH, 0.37);
    const result = findSource(sample, mix(LENGTH, [source, 0.5]), mix(LENGTH, [source, 0.25]));
    expectWithin(result.leftDb, db(0.5), 0.3);
    expectWithin(result.rightDb, db(0.25), 0.3);
    expect(phaseError(result.phase, 0.37)).toBeLessThan(0.001);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('reports equal levels for a centred source in independent noise', () => {
    const source = repeat(sample, LENGTH, 0.6);
    const result = findSource(
      sample,
      mix(LENGTH, [source, 0.5], [noise(2, LENGTH), 0.5]),
      mix(LENGTH, [source, 0.5], [noise(3, LENGTH), 0.5]),
    );
    expectWithin(result.leftDb, result.rightDb, 0.5);
    expectWithin(result.leftDb, db(0.5), 0.5);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('measures an off-centre source below the background level', () => {
    const source = repeat(sample, LENGTH, 0.15);
    const result = findSource(
      sample,
      mix(LENGTH, [source, 0.3], [noise(4, LENGTH), 1]),
      mix(LENGTH, [source, 0.1], [noise(5, LENGTH), 1]),
    );
    expectWithin(result.leftDb, db(0.3), 1);
    expectWithin(result.rightDb, db(0.1), 2);
    expect(phaseError(result.phase, 0.15)).toBeLessThan(0.001);
    expect(result.confidence).toBeGreaterThan(0.7);
  });

  it('tolerates DC, strong low-frequency noise and a 2 kHz lowpass', () => {
    const source = lowpass(repeat(sample, LENGTH, 0.8), 2000);
    const hum = lowpass(lowpass(noise(6, LENGTH), 60), 60);
    const dc = new Float32Array(LENGTH).fill(0.2);
    const channel = mix(LENGTH, [source, 0.5], [hum, 5], [dc, 1], [noise(7, LENGTH), 0.3]);
    const result = findSource(sample, channel, channel);
    expect(result.leftDb).toBeGreaterThan(db(0.5) - 3);
    expect(result.leftDb).toBeLessThan(db(0.5) + 0.5);
    expect(phaseError(result.phase, 0.8)).toBeLessThan(0.001);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('tolerates independent launch jitter within 50 ms', () => {
    const source = repeat(sample, LENGTH, 0.4, [300, -350, 120, -80, 390]);
    const result = findSource(
      sample,
      mix(LENGTH, [source, 0.5], [noise(8, LENGTH), 0.5]),
      mix(LENGTH, [source, 0.5], [noise(9, LENGTH), 0.5]),
    );
    expectWithin(result.leftDb, db(0.5), 0.7);
    expect(phaseError(result.phase, 0.4)).toBeLessThan(0.02);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('ignores silent padding around the recording', () => {
    const lead = 2 * RATE;
    const content = mix(LENGTH, [repeat(sample, LENGTH, 0.7), 0.5], [noise(10, LENGTH), 0.3]);
    const padded = new Float32Array(lead + LENGTH + RATE);
    padded.set(content, lead);
    const result = findSource(sample, padded, padded);
    expectWithin(result.leftDb, db(0.5), 0.5);
    expect(phaseError(result.phase, 0.7 - lead / PERIOD)).toBeLessThan(0.001);
  });

  it('accepts silence that belongs to the loop itself', () => {
    const gapped = sample.slice();
    gapped.fill(0, 4 * RATE);
    const channel = mix(LENGTH, [repeat(gapped, LENGTH, 0.25), 0.5], [noise(11, LENGTH), 0.3]);
    const result = findSource(gapped, channel, channel);
    expectWithin(result.leftDb, db(0.5), 0.5);
    expect(phaseError(result.phase, 0.25)).toBeLessThan(0.001);
  });

  it('has low confidence when the source is absent', () => {
    const result = findSource(sample, noise(12, LENGTH), noise(13, LENGTH));
    expect(result.confidence).toBeLessThan(0.2);
  });

  it('handles one silent channel', () => {
    const result = findSource(
      sample,
      mix(LENGTH, [repeat(sample, LENGTH, 0.5), 0.5]),
      new Float32Array(LENGTH),
    );
    expectWithin(result.leftDb, db(0.5), 0.3);
    expect(result.rightDb).toBe(-120);
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  it('returns a finite empty result for silent or missing input', () => {
    const none = { leftDb: -120, rightDb: -120, confidence: 0, phase: 0 };
    const silent = new Float32Array(LENGTH);
    const audible = noise(14, LENGTH);
    const empty = new Float32Array(0);
    expect(findSource(sample, silent, silent)).toEqual(none);
    expect(findSource(new Float32Array(PERIOD), audible, audible)).toEqual(none);
    expect(findSource(empty, empty, empty)).toEqual(none);
  });
});
