/** @verifies docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// master-meter.test.ts
import { describe, expect, it } from 'vitest';
import { MasterMeter, type MeterSummary } from './masterMeter';

const FS = 48_000;
type Segment = readonly [seconds: number, dbfsPeak: number];

function tone(segments: readonly Segment[], hz = 997): Float32Array {
  const total = segments.reduce((n, [s]) => n + Math.round(s * FS), 0);
  const out = new Float32Array(total);
  let n = 0;
  for (const [seconds, dbfs] of segments) {
    const amplitude = 10 ** (dbfs / 20);
    const end = n + Math.round(seconds * FS);
    for (; n < end; n++) {
      out[n] = amplitude * Math.sin((2 * Math.PI * hz * n) / FS);
    }
  }
  return out;
}

/** fs/4 sine sampled 45 degrees off its peaks: +a, +a, -a, -a, with fades. */
function offPeakSine(a: number): Float32Array {
  const length = FS;
  return Float32Array.from({ length }, (_, n) => {
    const envelope = Math.min(1, n / 4800, (length - 1 - n) / 4800);
    return (n % 4 < 2 ? a : -a) * envelope;
  });
}

function noise(length: number, seed: number): Float32Array {
  let state = seed >>> 0;
  return Float32Array.from({ length }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 2 ** 32) * 1.6 - 0.8;
  });
}

function measure(left: Float32Array, right: Float32Array): MeterSummary {
  const meter = new MasterMeter();
  meter.push(left, right);
  return meter.summary();
}

function expectNear(actual: number, expected: number, tolerance: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
}

describe('loudness', () => {
  it('reads a -23 dBFS 997 Hz stereo sine as -23 LUFS', () => {
    const x = tone([[10, -23]]);
    const s = measure(x, x);
    expectNear(s.integrated, -23, 0.03);
    expectNear(s.momentary, -23, 0.05);
    expectNear(s.shortTerm, -23, 0.05);
  });

  it('reads a 0 dBFS 997 Hz sine in one channel as -3.01 LUFS', () => {
    const x = tone([[5, 0]]);
    expectNear(measure(x, new Float32Array(x.length)).integrated, -3.01, 0.03);
  });

  it('matches the closed-form K-weighting gain at Nyquist', () => {
    // z = -1: shelf +3.9999 dB, high-pass +0.0433 dB.
    // -0.691 + 10*log10(2 * 0.1^2) + 4.0431 = -13.6376 LUFS
    const x = Float32Array.from({ length: 5 * FS }, (_, n) => (n % 2 === 0 ? 0.1 : -0.1));
    expectNear(measure(x, x).integrated, -13.6376, 0.01);
  });

  it('applies the relative gate', () => {
    // Relative to the loud power: 197 full blocks and 6 edge blocks remain.
    // Edge blocks sum to 3 loud + 3 quiet (0.01 each) = 3.03.
    const x = tone([
      [5, -40],
      [20, -20],
      [5, -40],
    ]);
    const expected = -20 + 10 * Math.log10((197 + 3.03) / 203);
    expectNear(measure(x, x).integrated, expected, 0.03);
  }, 30_000);

  it('applies the absolute gate only to integrated loudness', () => {
    const x = tone([[4, -80]]);
    const s = measure(x, x);
    expect(s.integrated).toBe(-Infinity);
    expectNear(s.momentary, -80, 0.05);
  });

  it('reports maximum momentary and short-term loudness', () => {
    const x = tone([
      [3, -40],
      [0.4, -20],
      [4, -40],
    ]);
    const s = measure(x, x);
    expectNear(s.momentary, -20, 0.05);
    // Best 3 s window: 4 loud hops and 26 hops at 1/100 of the power.
    expectNear(s.shortTerm, -20 + 10 * Math.log10(4.26 / 30), 0.05);
  });
});

describe('true peak', () => {
  it('recovers a peak lying between samples', () => {
    const x = offPeakSine(0.5);
    expectNear(measure(x, x).dbtp, 20 * Math.log10(0.5 * Math.SQRT2), 0.03);
  });

  it('reports +3.01 dBTP for full-scale samples and counts them', () => {
    const x = offPeakSine(1);
    const s = measure(x, x);
    expectNear(s.dbtp, 3.01, 0.03);
    expect(s.clipped).toBe(2 * 38_400); // plateau frames, both channels
  });

  it('includes the filter tail without changing meter state', () => {
    const x = new Float32Array(64);
    x[62] = 1;
    x[63] = 1;
    const meter = new MasterMeter();
    meter.push(x, x);
    const first = meter.summary();
    // Ideal midpoint of two unit impulses: 2 * sinc(1/2) = 4 / pi.
    expectNear(first.dbtp, 20 * Math.log10(4 / Math.PI), 0.1);
    expect(meter.summary()).toEqual(first);
    meter.push(new Float32Array(64), new Float32Array(64));
    expect(meter.summary().dbtp).toBe(first.dbtp);
  });
});

describe('stereo image', () => {
  it('identifies identical, inverted and quadrature channels', () => {
    const sine = tone([[1, -6]], 1000);
    const cosine = Float32Array.from(sine, (_, n) => 0.5 * Math.cos((2 * Math.PI * 1000 * n) / FS));
    expect(measure(sine, sine).correlation).toBeCloseTo(1, 10);
    expect(
      measure(
        sine,
        sine.map((v) => -v),
      ).correlation,
    ).toBeCloseTo(-1, 10);
    expect(measure(sine, cosine).correlation).toBeCloseTo(0, 5);
  });

  it('reports right-minus-left balance in dB', () => {
    const x = tone([[1, -6]]);
    const halved = x.map((v) => v * 0.5);
    expect(measure(x, x).balance).toBe(0);
    expect(measure(x, halved).balance).toBeCloseTo(-6.0206, 4);
    expect(measure(halved, x).balance).toBeCloseTo(6.0206, 4);

    const leftOnly = measure(x, new Float32Array(x.length));
    expect(leftOnly.balance).toBe(-Infinity);
    expect(leftOnly.correlation).toBe(0);
  });
});

describe('streaming and invalid input', () => {
  it('gives bit-identical results for any block size', () => {
    const left = noise(170_003, 1);
    const right = noise(170_003, 2);
    const expected = measure(left, right);
    for (const size of [1, 7, 128, 4799, 4801]) {
      const meter = new MasterMeter();
      for (let i = 0; i < left.length; i += size) {
        meter.push(left.subarray(i, i + size), right.subarray(i, i + size));
      }
      expect(meter.summary()).toEqual(expected);
    }
  }, 30_000);

  it('counts full-scale, non-finite and unpaired tail samples', () => {
    const s = measure(Float32Array.of(NaN, Infinity, 1, 0.5, 0.5), Float32Array.of(0, 0, 0));
    expect(s.clipped).toBe(5); // 2 non-finite + 1 full-scale + 2 unpaired
    expect(s.dbtp).toBe(0); // only the unit impulse was measured
  });

  it('has defined results for empty and silent input', () => {
    const silent: MeterSummary = {
      integrated: -Infinity,
      momentary: -Infinity,
      shortTerm: -Infinity,
      dbtp: -Infinity,
      clipped: 0,
      correlation: 0,
      balance: 0,
    };
    expect(new MasterMeter().summary()).toEqual(silent);
    const zeros = new Float32Array(4 * FS);
    expect(measure(zeros, zeros)).toEqual(silent);
  });
});
