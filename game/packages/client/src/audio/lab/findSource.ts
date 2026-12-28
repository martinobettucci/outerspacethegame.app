/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// findSource.ts
//
// Locates a known repeating loop in a stereo recording and estimates its level.
//
// CAVEATS
// - All inputs must already be 8000 Hz. This cannot be detected from the arrays.
// - sample.length IS the loop period. Silence inside the loop is fine, but trim
//   MP3/AAC encoder padding first: a wrong period drifts further every repeat.
// - Jitter is +/-50 ms around a fixed grid. Cumulative drift is not tracked.
// - The source should play throughout the window; otherwise gain reads low.
//   Digital silence at both ends of the recording is trimmed automatically.
// - Gain is measured in about 100..1800 Hz, relative to the supplied sample.
//   Air absorption inside that band reads as a slightly lower gain.
// - Left and right are assumed time-aligned and not polarity-inverted. HRTF
//   delays, strong reverb, Doppler or resampling drift reduce accuracy.
// - A channel where the source is inaudible returns a noise-limited estimate,
//   not a true level. Ignore dB and phase when confidence is low.
// - Confidence is a heuristic score, NOT a probability. Calibrate your threshold
//   on real recordings. Self-similar loops (regular ticking) score lower because
//   their phase is ambiguous. Very loud isolated bangs also lower it.
// - Memory grows with window length; prefer windows of about a minute or less.
//
// The "!" assertions below are on indices bounded by the surrounding loops.

const SAMPLE_RATE = 8000;
const JITTER_FRAMES = Math.round(0.05 * SAMPLE_RATE);
const MIN_FRAMES = SAMPLE_RATE; // One second: the least we try to analyse.
const FLOOR_DB = -120;
const SILENT_POWER = 1e-12; // -120 dBFS mean-square, measured in-band.
const TRIM_LEVEL = 1e-5; // -100 dBFS: treated as recording padding.
const WHITENING_RADIUS_HZ = 20;
const WHITENING_FLOOR = 1e-3; // Limits the boost of nearly empty bands.
const MIN_OVERLAP = 0.05; // Ignore loop copies with <5% of the loop's energy.
const Z_UNRELIABLE = 8; // Peak height, in robust deviations, scoring 0.
const Z_RELIABLE = 20; // Peak height, in robust deviations, scoring 1.

export interface SourceMatch {
  /** Gain relative to the sample, in dB. -120 means silent or not measurable. */
  leftDb: number;
  rightDb: number;
  /** Heuristic reliability, 0..1. */
  confidence: number;
  /**
   * Loop position at recording frame 0, as a fraction of the period in [0, 1).
   * With jitter, it follows the repeat that matched most strongly.
   */
  phase: number;
}

type Fft = (re: Float64Array, im: Float64Array) => void;

interface Spectrum {
  re: Float64Array;
  im: Float64Array;
}

/** Arrays are indexed by lag + period, so index 0 is lag -period. */
interface ChannelAnalysis {
  correlation: Float64Array;
  overlapEnergy: Float64Array;
  loopEnergy: number;
  channelEnergy: number;
}

export function findSource(sample: Float32Array, left: Float32Array, right: Float32Array): SourceMatch {
  const period = sample.length;
  const { begin, end } = activeRange(left, right);
  const length = end - begin;
  if (period < MIN_FRAMES || length < MIN_FRAMES) return notFound();

  // Zero-padding to length + period keeps the correlation linear, not circular.
  let size = 1;
  while (size < length + period) size *= 2;
  const fft = createFft(size);
  const band = createBand(size);

  const loop = spectrumOf(sample, 0, period, size, fft);
  if (bandPower(loop, band, period) < SILENT_POWER) return notFound();

  const analyse = (channel: Float32Array): ChannelAnalysis | null =>
    analyseChannel(channel, begin, length, period, loop, band, size, fft);
  const leftAnalysis = analyse(left);
  const rightAnalysis = analyse(right);
  const active = [leftAnalysis, rightAnalysis].filter((a): a is ChannelAnalysis => a !== null);
  if (active.length === 0) return notFound();

  // Evidence = fraction of channel energy explained by one loop copy at a lag.
  // Channels are combined after squaring, so their gains stay independent.
  const lagCount = length + period;
  const evidence = new Float64Array(lagCount);
  for (const a of active) {
    for (let i = 0; i < lagCount; i++) {
      const c = a.correlation[i]!;
      const energy = a.overlapEnergy[i]!;
      if (c > 0 && energy >= MIN_OVERLAP * a.loopEnergy) {
        const explained = (c * c) / (energy * a.channelEnergy);
        evidence[i] = evidence[i]! + explained / active.length;
      }
    }
  }

  // Each repeat may pick its own best lag within the jitter window.
  const bestLag = slidingArgMax(evidence, JITTER_FRAMES);
  const scores = new Float64Array(period);
  let bestStart = 0;
  for (let start = 0; start < period; start++) {
    let score = 0;
    for (let i = start; i < lagCount; i += period) {
      score += evidence[bestLag[i]!]!;
    }
    scores[start] = score;
    if (score > scores[bestStart]!) bestStart = start;
  }
  if (scores[bestStart]! <= 0) return notFound();

  const copies: number[] = [];
  for (let i = bestStart; i < lagCount; i += period) copies.push(bestLag[i]!);

  let strongest = copies[0]!;
  for (const index of copies) {
    if (evidence[index]! > evidence[strongest]!) strongest = index;
  }
  // Convert the array index to a launch frame in the untrimmed recording.
  const launch = begin + strongest - period;

  return {
    leftDb: gainDb(leftAnalysis, copies),
    rightDb: gainDb(rightAnalysis, copies),
    confidence: peakConfidence(scores, bestStart),
    phase: positiveModulo(-launch, period) / period,
  };
}

function notFound(): SourceMatch {
  return { leftDb: FLOOR_DB, rightDb: FLOOR_DB, confidence: 0, phase: 0 };
}

/** Range left after removing digital silence shared by both channels' ends. */
function activeRange(left: Float32Array, right: Float32Array): { begin: number; end: number } {
  const audible = (i: number): boolean =>
    Math.abs(left[i]!) > TRIM_LEVEL || Math.abs(right[i]!) > TRIM_LEVEL;
  let begin = 0;
  let end = Math.min(left.length, right.length);
  while (begin < end && !audible(begin)) begin++;
  while (end > begin && !audible(end - 1)) end--;
  return { begin, end };
}

/** Correlates one channel with the loop; null when it is silent in-band. */
function analyseChannel(
  channel: Float32Array,
  begin: number,
  length: number,
  period: number,
  loop: Spectrum,
  band: Float64Array,
  size: number,
  fft: Fft,
): ChannelAnalysis | null {
  const x = spectrumOf(channel, begin, length, size, fft);
  if (bandPower(x, band, length) < SILENT_POWER) return null;
  const filter = whiteningFilter(x, band);

  // The same zero-phase filter shapes both signals, so it cancels in the gain.
  const crossRe = new Float64Array(size);
  const crossIm = new Float64Array(size);
  const loopRe = new Float64Array(size);
  const loopIm = new Float64Array(size);
  let channelEnergy = 0;
  for (let k = 0; k < size; k++) {
    const h = filter[Math.min(k, size - k)]!;
    const xr = x.re[k]! * h;
    const xi = x.im[k]! * h;
    const sr = loop.re[k]! * h;
    const si = loop.im[k]! * h;
    crossRe[k] = xr * sr + xi * si; // X * conj(S)
    crossIm[k] = xi * sr - xr * si;
    loopRe[k] = sr;
    loopIm[k] = si;
    channelEnergy += xr * xr + xi * xi;
  }
  channelEnergy /= size; // Parseval
  inverseFft(crossRe, crossIm, fft);
  inverseFft(loopRe, loopIm, fft);

  // Prefix sums give the energy of any visible part of the loop in O(1).
  const prefix = new Float64Array(period + 1);
  for (let i = 0; i < period; i++) {
    prefix[i + 1] = prefix[i]! + loopRe[i]! * loopRe[i]!;
  }
  const loopEnergy = prefix[period]!;
  if (!(loopEnergy > 0 && channelEnergy > 0)) return null;

  const lagCount = length + period;
  const correlation = new Float64Array(lagCount);
  const overlapEnergy = new Float64Array(lagCount);
  for (let i = 0; i < lagCount; i++) {
    const lag = i - period;
    correlation[i] = crossRe[lag < 0 ? lag + size : lag]!;
    const from = Math.max(0, -lag);
    const to = Math.min(period, length - lag);
    overlapEnergy[i] = prefix[to]! - prefix[from]!;
  }
  return { correlation, overlapEnergy, loopEnergy, channelEnergy };
}

/** Least-squares gain over all sufficiently visible loop copies. */
function gainDb(a: ChannelAnalysis | null, copies: readonly number[]): number {
  if (a === null) return FLOOR_DB;
  let correlation = 0;
  let energy = 0;
  for (const i of copies) {
    const overlap = a.overlapEnergy[i]!;
    if (overlap < MIN_OVERLAP * a.loopEnergy) continue;
    correlation += a.correlation[i]!;
    energy += overlap;
  }
  if (energy <= 0 || correlation <= 0) return FLOOR_DB;
  return Math.max(FLOOR_DB, 20 * Math.log10(correlation / energy));
}

/**
 * Compares the peak with scores at unrelated phases of the same recording.
 * Those contain the same jitter-search bias, so they form a fair noise floor.
 */
function peakConfidence(scores: Float64Array, peakIndex: number): number {
  const period = scores.length;
  const guard = 3 * JITTER_FRAMES;
  const background = scores
    .filter((_, i) => {
      const distance = Math.abs(i - peakIndex);
      return Math.min(distance, period - distance) > guard;
    })
    .sort();
  if (background.length === 0) return 0;

  const middle = background.length >> 1;
  const median = background[middle]!;
  const deviations = background.map((v) => Math.abs(v - median)).sort();
  const peak = scores[peakIndex]!;
  const excess = peak - median;
  if (excess <= 0) return 0;

  // 1.4826 * MAD approximates a standard deviation while ignoring outliers.
  const spread = Math.max(1.4826 * deviations[middle]!, 1e-9 * peak);
  const z = excess / spread;
  const detection = clamp01((z - Z_UNRELIABLE) / (Z_RELIABLE - Z_UNRELIABLE));
  const runnerUp = background[background.length - 1]!;
  const uniqueness = clamp01(1 - (runnerUp - median) / excess);
  return detection * uniqueness;
}

/** Index of the maximum within +/-radius of every position, in O(n). */
function slidingArgMax(values: Float64Array, radius: number): Int32Array {
  const n = values.length;
  const result = new Int32Array(n);
  const queue = new Int32Array(n); // Candidate indices, values decreasing.
  let head = 0;
  let tail = 0;
  let next = 0;
  for (let i = 0; i < n; i++) {
    const last = Math.min(n - 1, i + radius);
    while (next <= last) {
      while (tail > head && values[queue[tail - 1]!]! < values[next]!) tail--;
      queue[tail] = next;
      tail++;
      next++;
    }
    while (queue[head]! < i - radius) head++;
    result[i] = queue[head]!;
  }
  return result;
}

/** Band-pass with smooth edges: rejects DC, hum and air-absorbed treble. */
function createBand(size: number): Float64Array {
  const band = new Float64Array(size / 2 + 1);
  for (let k = 0; k < band.length; k++) {
    const hz = (k * SAMPLE_RATE) / size;
    band[k] = smoothRamp(hz, 100, 200) * (1 - smoothRamp(hz, 1500, 1800));
  }
  return band;
}

/** Mean-square level inside the analysis band. */
function bandPower(spectrum: Spectrum, band: Float64Array, length: number): number {
  const size = spectrum.re.length;
  let sum = 0;
  for (let k = 0; k < size; k++) {
    const h = band[Math.min(k, size - k)]!;
    const re = spectrum.re[k]! * h;
    const im = spectrum.im[k]! * h;
    sum += re * re + im * im;
  }
  return sum / (size * length);
}

/** Band-pass divided by the locally averaged magnitude of the recording. */
function whiteningFilter(x: Spectrum, band: Float64Array): Float64Array {
  const bins = band.length;
  const size = x.re.length;
  const prefix = new Float64Array(bins + 1);
  let weightedPower = 0;
  let weight = 0;
  for (let k = 0; k < bins; k++) {
    const power = x.re[k]! * x.re[k]! + x.im[k]! * x.im[k]!;
    const w = band[k]! * band[k]!;
    prefix[k + 1] = prefix[k]! + power;
    weightedPower += w * power;
    weight += w;
  }
  const floor = (WHITENING_FLOOR * weightedPower) / weight;
  const radius = Math.max(1, Math.round((WHITENING_RADIUS_HZ * size) / SAMPLE_RATE));
  const filter = new Float64Array(bins);
  for (let k = 0; k < bins; k++) {
    const from = Math.max(0, k - radius);
    const to = Math.min(bins, k + radius + 1);
    const local = (prefix[to]! - prefix[from]!) / (to - from);
    filter[k] = band[k]! / Math.sqrt(local + floor);
  }
  return filter;
}

/** Mean-removed, zero-padded spectrum. Non-finite input is treated as zero. */
function spectrumOf(
  signal: Float32Array,
  begin: number,
  length: number,
  size: number,
  fft: Fft,
): Spectrum {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let sum = 0;
  for (let i = 0; i < length; i++) {
    const value = signal[begin + i]!;
    const safe = Number.isFinite(value) ? value : 0;
    re[i] = safe;
    sum += safe;
  }
  const mean = sum / length;
  for (let i = 0; i < length; i++) re[i] = re[i]! - mean;
  fft(re, im);
  return { re, im };
}

/** In-place iterative radix-2 FFT. Size must be a power of two. */
export function createFft(size: number): Fft {
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = -Math.sin((2 * Math.PI * i) / size);
  }
  return (re, im) => {
    // Bit-reversal reordering.
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      while ((j & bit) !== 0) {
        j ^= bit;
        bit >>= 1;
      }
      j ^= bit;
      if (i < j) {
        const r = re[i]!;
        const m = im[i]!;
        re[i] = re[j]!;
        im[i] = im[j]!;
        re[j] = r;
        im[j] = m;
      }
    }
    // Butterflies.
    for (let half = 1; half < size; half *= 2) {
      const stride = size / (2 * half);
      for (let start = 0; start < size; start += 2 * half) {
        for (let k = 0; k < half; k++) {
          const wr = cos[k * stride]!;
          const wi = sin[k * stride]!;
          const a = start + k;
          const b = a + half;
          const ar = re[a]!;
          const ai = im[a]!;
          const br = re[b]!;
          const bi = im[b]!;
          const tr = br * wr - bi * wi;
          const ti = br * wi + bi * wr;
          re[a] = ar + tr;
          im[a] = ai + ti;
          re[b] = ar - tr;
          im[b] = ai - ti;
        }
      }
    }
  };
}

/** Swapping real and imaginary parts turns a forward FFT into an inverse. */
function inverseFft(re: Float64Array, im: Float64Array, fft: Fft): void {
  fft(im, re);
  const size = re.length;
  for (let i = 0; i < size; i++) {
    re[i] = re[i]! / size;
    im[i] = im[i]! / size;
  }
}

function smoothRamp(value: number, from: number, to: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function positiveModulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}
