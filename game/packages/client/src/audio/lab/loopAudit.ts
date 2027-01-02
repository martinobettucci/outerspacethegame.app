/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/**
 * loopAudit.ts: seam-click and near-duplicate checks for 48 kHz mono loops.
 *
 * PROPERTIES THAT FOLLOW FROM THE MATH (up to floating-point rounding)
 *  - edgeQuality ignores DC: its statistics are differences of samples.
 *  - profile ignores gain and polarity above the silence floor: it uses band
 *    power, and every per-band threshold is relative to the signal.
 *  - similarity is symmetric, and is 1 for a profile against itself whenever
 *    that profile has at least MIN_SHARED_BANDS informative bands.
 *  - profile costs O(samples). similarity costs O(frames^2) on a 25 Hz
 *    envelope capped at 750 frames, never O(samples^2).
 *
 * HEURISTICS (evidence for a reviewer, not proof)
 *  - Every threshold, and the mapping from correlation to 0..1.
 *  - A high similarity suggests a shared source recording. It is not a
 *    probability, and it does not prove identity or provenance.
 *  - A low similarity does not prove independence. Pitch or time stretching,
 *    heavy mixing and featureless steady tones can all hide a shared source.
 *
 * Non-null assertions are used only on indices bounded by the enclosing loop.
 */

const SAMPLE_RATE = 48_000;

// Seam analysis
const SEAM_WINDOW = 480; // 10 ms on each side
const SEAM_GUARD = 4; // keeps reference stencils from crossing the seam
const SEAM_FLOOR = 1 / 32_768; // one 16-bit LSB
const SEAM_LIMIT = 3; // multiple of the local 95th percentile
const KINK_WEIGHT = 0.5; // slope breaks are less audible than steps
const MIN_EDGE_SAMPLES = 1_024;

// Fingerprint
const HOP = 1_920; // nominal 40 ms, giving a 25 Hz envelope
const MIN_SECONDS = 2;
const MAX_SECONDS = 30;
const BANDS = 8;
const LOWEST_CENTRE = 180;
const HIGHEST_CENTRE = 8_000;
const FILTER_Q = 1.6;
const PRIME_FRAMES = 5;
const SILENCE_POWER = 1e-16;
const RELATIVE_BAND_FLOOR = 1e-7; // -70 dB relative to the whole signal
const LOG_FLOOR = 1e-4; // -40 dB relative to the band's own mean
const DETREND_HALF_WIDTH = 25;
const MIN_FLUCTUATION = 0.01; // natural-log power units
const CLIP = 3;
const QUANT = 32;

// Periodicity removal
const MIN_PERIOD = 4;
const MAX_PERIOD = 75;
const PERIODIC_THRESHOLD = 0.35;

// Comparison
const MIN_SHARED_BANDS = 3;
const COARSE_STEP = 2;
const CANDIDATES = 6;
const FRAMES_PER_DOF = 2.6; // approximate envelope correlation time
const CHANCE_SIGMAS = 4;
const FULL_MATCH = 0.9;

export interface EdgeQuality {
  /** Seam step after removing the local slope, in full-scale units. */
  readonly jump: number;
  /** 1 is clean, 0.5 is the warning threshold, 0 is a severe discontinuity. */
  readonly score: number;
  readonly warning: boolean;
}

export interface Profile {
  readonly frames: number;
  /** Bit k is set when band k carries usable fluctuation. */
  readonly activeMask: number;
  /** Sum of squared quantised features. */
  readonly energy: number;
  /** Time-major layout: features[frame * 8 + band]. */
  readonly features: Int8Array;
}

interface Row {
  readonly band: number;
  readonly x: Float64Array;
}

function requirePcm(pcm: Float32Array, min: number, max: number): void {
  if (pcm.length < min || pcm.length > max) {
    throw new RangeError(`Expected ${min}..${max} samples, received ${pcm.length}`);
  }
  for (let i = 0; i < pcm.length; i++) {
    if (!Number.isFinite(pcm[i]!)) {
      throw new RangeError(`Non-finite sample at index ${i}`);
    }
  }
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function quantile(values: Float64Array, q: number): number {
  const sorted = values.slice().sort();
  return sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
}

// ---------------------------------------------------------------------------
// Seam quality
// ---------------------------------------------------------------------------

/**
 * Compares the discontinuity at the wrap point with the same statistic
 * measured in the 10 ms on each side. The louder side sets the reference, so an
 * attack placed at sample 0 is tolerated, while a distant transient cannot
 * hide a click.
 */
export function edgeQuality(pcm: Float32Array): EdgeQuality {
  requirePcm(pcm, MIN_EDGE_SAMPLES, Number.MAX_SAFE_INTEGER);
  const n = pcm.length;
  const at = (i: number): number => pcm[(i + n) % n]!;

  // Step between i-1 and i, minus the mean of the two neighbouring slopes.
  const step = (i: number): number =>
    Math.abs(at(i) - at(i - 1) - 0.5 * (at(i - 1) - at(i - 2) + at(i + 1) - at(i)));

  // Change of slope across the boundary, without using the step itself.
  const kink = (i: number): number => 0.5 * Math.abs(at(i + 2) - at(i) - (at(i - 1) - at(i - 3)));

  const reference = (statistic: (i: number) => number): number => {
    const left = new Float64Array(SEAM_WINDOW);
    const right = new Float64Array(SEAM_WINDOW);
    for (let k = 0; k < SEAM_WINDOW; k++) {
      left[k] = statistic(-SEAM_GUARD - k);
      right[k] = statistic(SEAM_GUARD + k);
    }
    return Math.max(quantile(left, 0.95), quantile(right, 0.95), SEAM_FLOOR);
  };

  const jump = step(0);
  const ratio = Math.max(jump / reference(step), (KINK_WEIGHT * kink(0)) / reference(kink));
  const normalised = ratio / SEAM_LIMIT;
  return {
    jump,
    score: 1 / (1 + normalised * normalised),
    warning: ratio > SEAM_LIMIT,
  };
}

// ---------------------------------------------------------------------------
// Fingerprint
// ---------------------------------------------------------------------------

/** Mean power per frame after two cascaded band-pass biquads. */
function bandPower(pcm: Float32Array, mean: number, frames: number, centre: number): Float64Array {
  const omega = (2 * Math.PI * centre) / SAMPLE_RATE;
  const alpha = Math.sin(omega) / (2 * FILTER_Q);
  const gain = alpha / (1 + alpha);
  const a1 = (-2 * Math.cos(omega)) / (1 + alpha);
  const a2 = (1 - alpha) / (1 + alpha);
  const output = new Float64Array(frames);
  const n = pcm.length;
  let s1 = 0;
  let s2 = 0;
  let u1 = 0;
  let u2 = 0;

  // Negative frames replay the loop's tail so the filter state is circular.
  for (let f = -PRIME_FRAMES; f < frames; f++) {
    const source = f < 0 ? f + frames : f;
    const start = Math.round((source * n) / frames);
    const end = Math.round(((source + 1) * n) / frames);
    let sum = 0;
    for (let i = start; i < end; i++) {
      const input = gain * (pcm[i]! - mean);
      const first = input + s1;
      s1 = s2 - a1 * first;
      s2 = -input - a2 * first;
      const middle = gain * first;
      const second = middle + u1;
      u1 = u2 - a1 * second;
      u2 = -middle - a2 * second;
      sum += second * second;
    }
    // Avoid slow subnormal arithmetic during long silences.
    if (Math.abs(s1) + Math.abs(s2) + Math.abs(u1) + Math.abs(u2) < 1e-30) {
      s1 = s2 = u1 = u2 = 0;
    }
    if (f >= 0) output[f] = sum / (end - start);
  }
  return output;
}

/** Circular binomial smoothing: tolerates sub-frame shifts, limits aliasing. */
function smoothCircular(x: Float64Array): Float64Array {
  const n = x.length;
  const output = new Float64Array(n);
  for (let t = 0; t < n; t++) {
    output[t] =
      (x[(t + n - 2) % n]! + 4 * x[(t + n - 1) % n]! + 6 * x[t]! + 4 * x[(t + 1) % n]! + x[(t + 2) % n]!) /
      16;
  }
  return output;
}

function detrendCircular(x: Float64Array): Float64Array {
  const n = x.length;
  const half = Math.min(DETREND_HALF_WIDTH, Math.floor((n - 1) / 2));
  const width = 2 * half + 1;
  const output = new Float64Array(n);
  let sum = 0;
  for (let k = -half; k <= half; k++) sum += x[(k + n) % n]!;
  for (let t = 0; t < n; t++) {
    output[t] = x[t]! - sum / width;
    sum += x[(t + half + 1) % n]! - x[(t - half + n) % n]!;
  }
  return output;
}

function centreAndScale(x: Float64Array): { centre: number; scale: number } {
  const centre = quantile(x, 0.5);
  const deviations = x.map((value) => Math.abs(value - centre));
  return { centre, scale: 1.4826 * quantile(deviations, 0.5) };
}

/** Removes broadband level changes that unrelated machines may share. */
function removeCommonGain(rows: readonly Row[], frames: number): void {
  const weights = rows.map(({ x }) => {
    const scale = Math.max(centreAndScale(x).scale, MIN_FLUCTUATION);
    return 1 / (scale * scale);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  for (let t = 0; t < frames; t++) {
    let common = 0;
    rows.forEach(({ x }, r) => {
      common += weights[r]! * x[t]!;
    });
    common /= total;
    for (const { x } of rows) x[t] = x[t]! - common;
  }
}

/**
 * Subtracts the part of each envelope predictable from neighbouring machine
 * cycles. Matching then relies on irregular detail, not on a shared tempo.
 */
function removePeriodicPart(rows: readonly Row[], frames: number): void {
  const maxPeriod = Math.min(MAX_PERIOD, Math.floor(frames / 4));
  const energies = rows.map(({ x }) => x.reduce((sum, value) => sum + value * value, 0));
  let period = 0;
  let strongest = PERIODIC_THRESHOLD;
  for (let lag = MIN_PERIOD; lag <= maxPeriod; lag++) {
    let correlation = 0;
    rows.forEach(({ x }, r) => {
      const energy = energies[r]!;
      if (energy <= 0) return;
      let sum = 0;
      for (let t = 0; t < frames; t++) sum += x[t]! * x[(t + lag) % frames]!;
      correlation += sum / energy;
    });
    correlation /= rows.length;
    if (correlation > strongest) {
      strongest = correlation;
      period = lag;
    }
  }
  if (period === 0) return;

  for (const { x } of rows) {
    const predicted = new Float64Array(frames);
    let cross = 0;
    let energy = 0;
    for (let t = 0; t < frames; t++) {
      const value =
        (x[(t + period) % frames]! +
          x[(t - period + frames) % frames]! +
          x[(t + 2 * period) % frames]! +
          x[(t - 2 * period + frames) % frames]!) /
        4;
      predicted[t] = value;
      cross += x[t]! * value;
      energy += value * value;
    }
    const gain = energy > 0 ? clamp(cross / energy, 0, 1) : 0;
    for (let t = 0; t < frames; t++) x[t] = x[t]! - gain * predicted[t]!;
  }
}

/** Robust z-score, clipped so one impact cannot dominate the fingerprint. */
function standardise(x: Float64Array): Float64Array | undefined {
  const { centre, scale } = centreAndScale(x);
  if (scale < MIN_FLUCTUATION) return undefined;
  const z = x.map((value) => clamp((value - centre) / scale, -CLIP, CLIP));
  const mean = z.reduce((sum, value) => sum + value, 0) / z.length;
  const variance = z.reduce((sum, value) => sum + (value - mean) ** 2, 0) / z.length;
  if (variance <= 0) return undefined;
  const rms = Math.sqrt(variance);
  return z.map((value) => (value - mean) / rms);
}

/**
 * Builds an 8-band fingerprint of envelope fluctuations. Each band is
 * normalised separately, so strong bass gets no extra weight.
 * Accepts 2..30 s at 48 kHz.
 */
export function profile(pcm: Float32Array): Profile {
  requirePcm(pcm, MIN_SECONDS * SAMPLE_RATE, MAX_SECONDS * SAMPLE_RATE);
  const n = pcm.length;
  const frames = Math.round(n / HOP);

  let mean = 0;
  for (let i = 0; i < n; i++) mean += pcm[i]!;
  mean /= n;
  let power = 0;
  for (let i = 0; i < n; i++) power += (pcm[i]! - mean) ** 2;
  power /= n;

  const rows: Row[] = [];
  if (power > SILENCE_POWER) {
    for (let band = 0; band < BANDS; band++) {
      const centre = LOWEST_CENTRE * (HIGHEST_CENTRE / LOWEST_CENTRE) ** (band / (BANDS - 1));
      const envelope = bandPower(pcm, mean, frames, centre);
      const level = envelope.reduce((sum, value) => sum + value, 0) / frames;
      if (level <= power * RELATIVE_BAND_FLOOR) continue;
      const logarithmic = smoothCircular(envelope).map((value) => Math.log(value + level * LOG_FLOOR));
      rows.push({ band, x: detrendCircular(logarithmic) });
    }
  }

  const features = new Int8Array(frames * BANDS);
  let activeMask = 0;
  let energy = 0;
  if (rows.length >= MIN_SHARED_BANDS) {
    removeCommonGain(rows, frames);
    removePeriodicPart(rows, frames);
    for (const { band, x } of rows) {
      const z = standardise(x);
      if (z === undefined) continue;
      activeMask |= 1 << band;
      for (let t = 0; t < frames; t++) {
        const value = clamp(Math.round(z[t]! * QUANT), -127, 127);
        features[t * BANDS + band] = value;
        energy += value * value;
      }
    }
  }
  return { frames, activeMask, energy, features };
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------

function countBits(mask: number): number {
  let count = 0;
  for (let bits = mask; bits !== 0; bits &= bits - 1) count++;
  return count;
}

/** Longer profile first, with a content tie-break for exact symmetry. */
function orderPair(a: Profile, b: Profile): readonly [Profile, Profile] {
  if (a.frames !== b.frames) return a.frames > b.frames ? [a, b] : [b, a];
  for (let i = 0; i < a.features.length; i++) {
    const difference = a.features[i]! - b.features[i]!;
    if (difference !== 0) return difference > 0 ? [a, b] : [b, a];
  }
  return [a, b];
}

function coarseCorrelation(extended: Int8Array, short: Profile, lag: number): number {
  const other = short.features;
  let sum = 0;
  for (let t = 0; t < short.frames; t += COARSE_STEP) {
    const p = (t + lag) * BANDS;
    const q = t * BANDS;
    for (let k = 0; k < BANDS; k++) sum += extended[p + k]! * other[q + k]!;
  }
  return sum;
}

/**
 * Best correlation using firstLag before one switch point and secondLag after
 * it. This is the alignment left by a contiguous trim followed by rotation.
 */
function splitCorrelation(
  extended: Int8Array,
  short: Profile,
  firstLag: number,
  secondLag: number,
): number {
  const other = short.features;
  let secondTotal = 0;
  let advantage = 0;
  let bestAdvantage = 0;
  for (let t = 0; t < short.frames; t++) {
    const p = (t + firstLag) * BANDS;
    const r = (t + secondLag) * BANDS;
    const q = t * BANDS;
    let first = 0;
    let second = 0;
    for (let k = 0; k < BANDS; k++) {
      const value = other[q + k]!;
      first += extended[p + k]! * value;
      second += extended[r + k]! * value;
    }
    secondTotal += second;
    advantage += first - second;
    if (advantage > bestAdvantage) bestAdvantage = advantage;
  }
  return secondTotal + bestAdvantage;
}

/**
 * Heuristic evidence, 0..1, that two loops share one source recording.
 * Values above about 0.5 deserve a listen; calibrate that on labelled data.
 * Returns 0 when there is too little shared evidence, including silence and
 * featureless steady tones.
 */
export function similarity(a: Profile, b: Profile): number {
  const shared = countBits(a.activeMask & b.activeMask);
  if (shared < MIN_SHARED_BANDS) return 0;

  const [long, short] = orderPair(a, b);
  const extended = new Int8Array((long.frames + short.frames) * BANDS);
  extended.set(long.features);
  extended.set(long.features.subarray(0, short.frames * BANDS), long.features.length);

  const coarse = new Float64Array(Math.ceil(long.frames / COARSE_STEP));
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = coarseCorrelation(extended, short, i * COARSE_STEP);
  }

  const wrap = (lag: number): number => ((lag % long.frames) + long.frames) % long.frames;
  const trim = long.frames - short.frames;
  let best = 0;

  for (let c = 0; c < CANDIDATES; c++) {
    let peak = 0;
    for (let i = 1; i < coarse.length; i++) {
      if (coarse[i]! > coarse[peak]!) peak = i;
    }
    for (let offset = -1; offset <= 1; offset++) {
      const lag = peak * COARSE_STEP + offset;
      best = Math.max(best, splitCorrelation(extended, short, wrap(lag), wrap(lag + trim)));
      if (trim > 0) {
        best = Math.max(best, splitCorrelation(extended, short, wrap(lag - trim), wrap(lag)));
      }
    }
    // Suppress this peak and its neighbours before the next pick.
    for (let offset = -1; offset <= 1; offset++) {
      coarse[(peak + offset + coarse.length) % coarse.length] = -Infinity;
    }
  }

  const expectedLongEnergy = (long.energy * short.frames) / long.frames;
  const correlation = best / Math.sqrt(expectedLongEnergy * short.energy);

  // Short loops have fewer independent observations, so they need more.
  const chance = Math.min(0.7, CHANCE_SIGMAS * Math.sqrt(FRAMES_PER_DOF / (short.frames * (shared - 1))));
  return clamp((correlation - chance) / (FULL_MATCH - chance), 0, 1);
}
