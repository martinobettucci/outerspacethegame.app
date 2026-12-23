/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// master-meter.ts: streaming stereo loudness/quality meter, 48 kHz only.
// Engineering approximation of BS.1770 / R128 measurements. Not certified.

export interface MeterSummary {
  /** Gated integrated loudness, LUFS. -Infinity if no block passes the gate. */
  integrated: number;
  /** Maximum 400 ms loudness, LUFS. -Infinity before 400 ms of input. */
  momentary: number;
  /** Maximum 3 s loudness, LUFS. -Infinity before 3 s of input. */
  shortTerm: number;
  /** Maximum estimated true peak over both channels, dBTP. */
  dbtp: number;
  /** Full-scale samples + non-finite samples + unpaired tail samples. */
  clipped: number;
  /** Zero-lag L/R correlation, -1..1. 0 if either channel has no energy. */
  correlation: number;
  /** Right minus left RMS level, dB. Positive means right is louder. */
  balance: number;
}

const HOP_FRAMES = 4800; // 100 ms at 48 kHz
const MOMENTARY_HOPS = 4; // 400 ms, 75 % overlap
const SHORT_TERM_HOPS = 30; // 3 s
const LOUDNESS_OFFSET = -0.691;
const ABSOLUTE_GATE_POWER = 10 ** ((-70 - LOUDNESS_OFFSET) / 10);
const RELATIVE_GATE_RATIO = 0.1; // -10 LU
const CLIP_LEVEL = 32767 / 32768; // also catches positive int16 full scale
const STATE_FLOOR = 1e-30;

// BS.1770 stage 1 (high shelf), 48 kHz.
const S_B0 = 1.53512485958697;
const S_B1 = -2.69169618940638;
const S_B2 = 1.19839281085285;
const S_A1 = -1.69065929318241;
const S_A2 = 0.73248077421585;
// BS.1770 stage 2 (RLB high-pass), 48 kHz. Numerator is 1, -2, 1.
const H_A1 = -1.99004745483398;
const H_A2 = 0.99007225036621;

// True-peak interpolator: 24 taps per phase, Kaiser-windowed sinc.
const TAPS = 24;
const KAISER_BETA = 5.65; // about 60 dB nominal stopband

function besselI0(x: number): number {
  const q = (x * x) / 4;
  let term = 1;
  let sum = 1;
  for (let k = 1; term > sum * 1e-17; k++) {
    term *= q / (k * k);
    sum += term;
  }
  return sum;
}

/** Kernel evaluating the signal `fraction` of a sample after tap TAPS/2 - 1. */
function fractionalKernel(fraction: number): Float64Array {
  const kernel = new Float64Array(TAPS);
  const center = TAPS / 2 - 1 + fraction;
  let sum = 0;
  for (let k = 0; k < TAPS; k++) {
    const t = k - center; // never zero: fraction is strictly between 0 and 1
    const u = t / (TAPS / 2);
    const taper = besselI0(KAISER_BETA * Math.sqrt(1 - u * u)) / besselI0(KAISER_BETA);
    const value = (Math.sin(Math.PI * t) / (Math.PI * t)) * taper;
    kernel[k] = value;
    sum += value;
  }
  for (let k = 0; k < TAPS; k++) kernel[k] = kernel[k]! / sum; // unity DC gain
  return kernel;
}

function snap(state: number): number {
  return Math.abs(state) < STATE_FLOOR ? 0 : state;
}

function powerToLufs(power: number): number {
  return power > 0 ? LOUDNESS_OFFSET + 10 * Math.log10(power) : -Infinity;
}

/** Two cascaded biquads, transposed direct form II, double precision. */
class KWeighting {
  private s1 = 0;
  private s2 = 0;
  private h1 = 0;
  private h2 = 0;

  consume(x: number): number {
    const y = S_B0 * x + this.s1;
    this.s1 = S_B1 * x - S_A1 * y + this.s2;
    this.s2 = S_B2 * x - S_A2 * y;
    const z = y + this.h1;
    this.h1 = -2 * y - H_A1 * z + this.h2;
    this.h2 = y - H_A2 * z;
    return z;
  }

  /** Prevents slow subnormal arithmetic during long digital silence. */
  snapToZero(): void {
    this.s1 = snap(this.s1);
    this.s2 = snap(this.s2);
    this.h1 = snap(this.h1);
    this.h2 = snap(this.h2);
  }
}

/** 4x peak detector: original samples plus three interpolated phases. */
class TruePeakDetector {
  private readonly quarter = fractionalKernel(0.25);
  private readonly half = fractionalKernel(0.5);
  // Every sample is written twice so the FIR taper is always contiguous.
  private readonly line = new Float64Array(TAPS * 2);
  private readonly saved = new Float64Array(TAPS * 2);
  private pos = 0;
  private peak = 0;

  consume(x: number): void {
    const line = this.line;
    const quarter = this.quarter;
    const half = this.half;
    line[this.pos] = x;
    line[this.pos + TAPS] = x;
    const start = this.pos + 1 === TAPS ? 0 : this.pos + 1; // oldest sample
    this.pos = start;

    let q1 = 0;
    let q2 = 0;
    let q3 = 0;
    for (let k = 0; k < TAPS; k++) {
      const s = line[start + k]!;
      q1 += s * quarter[k]!;
      q2 += s * half[k]!;
      q3 += s * quarter[TAPS - 1 - k]!; // the 3/4 phase mirrors the 1/4 phase
    }
    this.peak = Math.max(this.peak, Math.abs(x), Math.abs(q1), Math.abs(q2), Math.abs(q3));
  }

  /** Peak if the stream were followed by silence. Leaves state unchanged. */
  peakIncludingTail(): number {
    const pos = this.pos;
    const peak = this.peak;
    this.saved.set(this.line);
    for (let k = 0; k < TAPS; k++) this.consume(0);
    const result = this.peak;
    this.line.set(this.saved);
    this.pos = pos;
    this.peak = peak;
    return result;
  }
}

export class MasterMeter {
  private readonly weightL = new KWeighting();
  private readonly weightR = new KWeighting();
  private readonly peakL = new TruePeakDetector();
  private readonly peakR = new TruePeakDetector();

  /** K-weighted L+R mean square of each complete 100 ms hop. */
  private hops = new Float64Array(2048); // about 204 s before first growth
  private hopCount = 0;
  private hopFill = 0;
  private hopEnergy = 0;

  private sumLL = 0;
  private sumRR = 0;
  private sumLR = 0;
  private flagged = 0;

  /** Accepts any block size. Input arrays are neither kept nor modified. */
  push(left: Float32Array, right: Float32Array): void {
    const frames = Math.min(left.length, right.length);
    // Samples without a partner cannot be measured as stereo: count and skip.
    this.flagged += left.length + right.length - 2 * frames;

    for (let i = 0; i < frames; i++) {
      const l = this.sanitize(left[i]!);
      const r = this.sanitize(right[i]!);

      this.sumLL += l * l;
      this.sumRR += r * r;
      this.sumLR += l * r;

      this.peakL.consume(l);
      this.peakR.consume(r);

      const kl = this.weightL.consume(l);
      const kr = this.weightR.consume(r);
      this.hopEnergy += kl * kl + kr * kr;
      if (++this.hopFill === HOP_FRAMES) this.closeHop();
    }
  }

  /** Can be called at any time; does not alter the measurement. */
  summary(): MeterSummary {
    const peak = Math.max(this.peakL.peakIncludingTail(), this.peakR.peakIncludingTail());
    return {
      integrated: this.integratedLoudness(),
      momentary: powerToLufs(this.maxWindowPower(MOMENTARY_HOPS)),
      shortTerm: powerToLufs(this.maxWindowPower(SHORT_TERM_HOPS)),
      dbtp: peak > 0 ? 20 * Math.log10(peak) : -Infinity,
      clipped: this.flagged,
      correlation: this.correlation(),
      balance: this.balance(),
    };
  }

  /** Counts clipped/non-finite samples; non-finite input becomes silence. */
  private sanitize(x: number): number {
    if (!Number.isFinite(x)) {
      this.flagged++;
      return 0;
    }
    if (Math.abs(x) >= CLIP_LEVEL) this.flagged++;
    return x; // never clamped, so overs still reach the peak detector
  }

  private closeHop(): void {
    if (this.hopCount === this.hops.length) {
      const grown = new Float64Array(this.hops.length * 2);
      grown.set(this.hops);
      this.hops = grown;
    }
    this.hops[this.hopCount++] = this.hopEnergy / HOP_FRAMES;
    this.hopEnergy = 0;
    this.hopFill = 0;
    this.weightL.snapToZero();
    this.weightR.snapToZero();
  }

  private windowPower(start: number, length: number): number {
    let sum = 0;
    for (let i = start; i < start + length; i++) sum += this.hops[i]!;
    return sum / length;
  }

  private maxWindowPower(length: number): number {
    let max = 0;
    for (let i = 0; i + length <= this.hopCount; i++) {
      max = Math.max(max, this.windowPower(i, length));
    }
    return max;
  }

  /** Mean power of the 400 ms blocks strictly above `threshold`. */
  private gatedMean(threshold: number): number {
    let sum = 0;
    let count = 0;
    for (let i = 0; i + MOMENTARY_HOPS <= this.hopCount; i++) {
      const power = this.windowPower(i, MOMENTARY_HOPS);
      if (power > threshold) {
        sum += power;
        count++;
      }
    }
    return count > 0 ? sum / count : 0;
  }

  private integratedLoudness(): number {
    const ungated = this.gatedMean(ABSOLUTE_GATE_POWER);
    const threshold = Math.max(ABSOLUTE_GATE_POWER, ungated * RELATIVE_GATE_RATIO);
    return powerToLufs(this.gatedMean(threshold));
  }

  private correlation(): number {
    if (this.sumLL === 0 || this.sumRR === 0) return 0;
    const value = this.sumLR / (Math.sqrt(this.sumLL) * Math.sqrt(this.sumRR));
    return Math.max(-1, Math.min(1, value));
  }

  private balance(): number {
    if (this.sumLL === 0 && this.sumRR === 0) return 0;
    if (this.sumLL === 0) return Infinity;
    if (this.sumRR === 0) return -Infinity;
    return 10 * Math.log10(this.sumRR / this.sumLL);
  }
}
