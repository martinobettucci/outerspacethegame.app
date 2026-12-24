/** @spec docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §§10/11 | docs/AUDIO_TAKES.md | docs/BROADCAST.md §7 */
/**
 * Offline QA matcher: finds one known UI one-shot inside a recording.
 *
 * Both inputs are mono 8 kHz PCM. The recording is modelled as
 *
 *   observation[n] = gain * sample((n - offset) * rate) + anything else
 *
 * and the reported score is the normalised correlation between the two sides
 * over the whole clip. The search runs coarse to fine:
 *
 *   1. correlate short distinctive segments of the clip with the entire
 *      recording, by FFT, on a coarse grid of playback rates;
 *   2. follow the best hypotheses while doubling the compared duration, which
 *      sharpens the rate estimate at every step;
 *   3. settle the exact cycle, then polish time and rate on the real waveform.
 *
 * Steps 1 and 2 use the analytic (complex) clip: the magnitude of a complex
 * correlation does not depend on sub-sample alignment, and its phase tells how
 * far to move.
 */

export interface OneShotMatch {
  /** Normalised waveform correlation over the whole clip, from 0 to 1. */
  score: number;
  /** Position of the clip's first sample in the recording; negative if cut. */
  offsetMs: number;
  /** Playback rate: above 1 is higher pitched and shorter. */
  rate: number;
  /** Least-squares amplitude of the clip in the recording. */
  gain: number;
}

const SAMPLE_RATE = 8000;

/** Product bounds, plus one cent for rounding and clock differences. */
const RATE_TOLERANCE_CENTS = 1;
const MIN_RATE = 2 ** ((-56 - RATE_TOLERANCE_CENTS) / 1200);
const MAX_RATE = 2 ** ((46 + RATE_TOLERANCE_CENTS) / 1200);

/** -80 dBFS: anything whose peak stays below this is treated as silence. */
const SILENCE_PEAK = 1e-4;
const MIN_WINDOW_ENERGY = SILENCE_PEAK * SILENCE_PEAK;
/** Windows this far below the total energy are numerically meaningless. */
const RELATIVE_ENERGY_FLOOR = 1e-9;
const MIN_CLIP_SAMPLES = 4;

const HIGH_PASS_HZ = 20;
/** Energy share ignored at each end of the clip (silence, inaudible tail). */
const EDGE_ENERGY = 1e-3;
/** Quiet margin compared around the clip, so that onsets count as evidence. */
const MAX_GUARD = 160;
/** Extra zeros so that interpolation never reads outside the clip buffers. */
const READ_MARGIN = 48;

const SEGMENT_SAMPLES = 512;
const MAX_SEGMENTS = 3;
const MIN_SEGMENT_RANK = 0.1;

const COARSE_BIN_BITS = 6;
const COARSE_PEAKS = 8;
const COARSE_PEAK_DISTANCE = 48;
/** Coarse and tracking steps, in units of a band's rate resolution. */
const COARSE_RATE_STEP = 0.7;
const TRACKING_RATE_STEP = 0.4;
const MAX_TRACKING_SIDE = 12;
const FIRST_LEVEL_SURVIVORS = 4;
const FINALISTS = 2;
/** Above this, the remaining segments cannot change the conclusion. */
const CONFIDENT_SCORE = 0.9;
const DUPLICATE_SAMPLES = 8;

const POLISH_ROUNDS = 3;
const POLISH_SHRINK = 0.3;

const TAU = 2 * Math.PI;
const MIN_ANGULAR_FREQUENCY = (TAU * HIGH_PASS_HZ) / SAMPLE_RATE;

/** The clip, high-passed and zero-padded; positions index the padded buffers. */
interface Clip {
  readonly real: Float64Array;
  readonly imag: Float64Array;
  /** Running sum of the analytic energy, one entry longer than the buffers. */
  readonly energy: Float64Array;
  /** Padded position of the caller's sample index 0. */
  readonly origin: number;
  /** Compared range, guards included; `hi` is exclusive. */
  readonly lo: number;
  readonly hi: number;
  readonly peak: number;
}

interface Recording {
  readonly samples: Float64Array;
  readonly energy: Float64Array;
  readonly energyFloor: number;
}

/** A range of the clip and the precision it can offer. */
interface Band {
  readonly lo: number;
  readonly hi: number;
  /** Energy centroid. Pivoting here decouples time from rate. */
  readonly centre: number;
  /** Mean angular frequency, in radians per clip sample. */
  readonly frequency: number;
  readonly rmsFrequency: number;
  /** Rate change that drifts by one full cycle across the band. */
  readonly rateUnit: number;
}

/** Clip position `anchor` is heard at recording index `time`. */
interface Candidate {
  readonly anchor: number;
  readonly time: number;
  readonly rate: number;
  readonly score: number;
}

interface Fit {
  readonly time: number;
  readonly rate: number;
  readonly score: number;
  readonly gain: number;
}

interface FftPlan {
  readonly size: number;
  readonly reversed: Uint32Array;
  readonly cos: Float64Array;
  readonly sin: Float64Array;
}

interface SpectrumBlock {
  /** Recording index of the block's first sample; may be negative. */
  readonly start: number;
  readonly re: Float64Array;
  readonly im: Float64Array;
}

interface RecordingSpectra {
  readonly plan: FftPlan;
  readonly width: number;
  readonly validLags: number;
  readonly blocks: readonly SpectrumBlock[];
  /** 1 / window energy for lag `index - width`, or 0 when insignificant. */
  readonly inverseEnergy: Float64Array;
}

interface Workspace {
  readonly clip: Clip;
  readonly recording: Recording;
  readonly re: Float64Array;
  readonly im: Float64Array;
}

/** Recording samples covered by a band under a time and rate hypothesis. */
interface Span {
  readonly first: number;
  readonly count: number;
  readonly position: number;
}

export function spotOneShot(sample: Float32Array, observation: Float32Array): OneShotMatch {
  assertFinite(sample, 'sample');
  assertFinite(observation, 'observation');

  const clip = prepareClip(sample);
  const recording = prepareRecording(observation);
  if (clip === null || recording === null) return noMatch();

  const capacity = Math.ceil((clip.hi - clip.lo) / MIN_RATE) + 8;
  const workspace: Workspace = {
    clip,
    recording,
    re: new Float64Array(capacity),
    im: new Float64Array(capacity),
  };
  const full = describeBand(clip, clip.lo, clip.hi);
  const width = Math.min(SEGMENT_SAMPLES, clip.hi - clip.lo);
  const spectra = buildSpectra(recording, width);

  let finalists: Candidate[] = [];
  for (const start of chooseSegments(clip, width)) {
    const segment = describeBand(clip, start, start + width);
    const tracked = track(workspace, segment, searchSegment(clip, spectra, segment));
    finalists = keepBest([...finalists, ...tracked], full.rateUnit, FINALISTS);
    const leader = finalists[0];
    if (leader !== undefined && leader.score >= CONFIDENT_SCORE) break;
  }

  let best: Fit | null = null;
  for (const finalist of finalists) {
    const fit = polish(workspace, settleCycle(workspace, finalist, full), full);
    if (best === null || fit.score > best.score) best = fit;
  }

  if (best === null) return noMatch();
  if (best.score <= chanceLevel(observation.length, full)) return noMatch();
  if (best.gain * clip.peak < SILENCE_PEAK) return noMatch();

  const offset = best.time + (clip.origin - full.centre) / best.rate;
  return {
    score: Math.min(1, best.score),
    offsetMs: (offset * 1000) / SAMPLE_RATE,
    rate: best.rate,
    gain: best.gain,
  };
}

function noMatch(): OneShotMatch {
  return { score: 0, offsetMs: 0, rate: 1, gain: 0 };
}

/**
 * Highest score white noise is expected to reach by luck, given how many
 * positions and rates were tried. Capped so that very short arrays, for which
 * chance explains almost anything, can still report an obvious match.
 */
function chanceLevel(observationLength: number, band: Band): number {
  const width = band.hi - band.lo;
  const rateCells = 1 + (MAX_RATE - MIN_RATE) / band.rateUnit;
  const trials = (observationLength + width) * rateCells;
  return Math.min(0.5, Math.sqrt((2 * Math.log(trials)) / width));
}

// ---------------------------------------------------------------------------
// Preparation
// ---------------------------------------------------------------------------

function assertFinite(values: Float32Array, name: string): void {
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i]!)) {
      throw new RangeError(`${name} contains a non-finite value at index ${i}`);
    }
  }
}

/** First-order high-pass. `resting` is the level assumed before index 0. */
function removeDrift(input: Float32Array, resting: number): Float64Array {
  const output = new Float64Array(input.length);
  const decay = Math.exp(-MIN_ANGULAR_FREQUENCY);
  let previousInput = resting;
  let previousOutput = 0;
  for (let i = 0; i < input.length; i++) {
    const value = input[i]!;
    previousOutput = value - previousInput + decay * previousOutput;
    previousInput = value;
    output[i] = previousOutput;
  }
  return output;
}

function peakOf(values: Float64Array): number {
  let peak = 0;
  for (let i = 0; i < values.length; i++) peak = Math.max(peak, Math.abs(values[i]!));
  return peak;
}

function prepareRecording(observation: Float32Array): Recording | null {
  if (observation.length === 0) return null;
  let sum = 0;
  for (let i = 0; i < observation.length; i++) sum += observation[i]!;

  const samples = removeDrift(observation, sum / observation.length);
  if (peakOf(samples) < SILENCE_PEAK) return null;

  const energy = new Float64Array(samples.length + 1);
  for (let i = 0; i < samples.length; i++) {
    const value = samples[i]!;
    energy[i + 1] = energy[i]! + value * value;
  }
  const total = energy[samples.length]!;
  return {
    samples,
    energy,
    energyFloor: Math.max(MIN_WINDOW_ENERGY, total * RELATIVE_ENERGY_FLOOR),
  };
}

function prepareClip(sample: Float32Array): Clip | null {
  if (sample.length < MIN_CLIP_SAMPLES) return null;
  const filtered = removeDrift(sample, 0);
  const peak = peakOf(filtered);
  if (peak < SILENCE_PEAK) return null;

  const [first, last] = significantRange(filtered);
  const guard = Math.min(MAX_GUARD, (last - first + 1) >> 3);
  const origin = guard + READ_MARGIN;
  const plan = fftPlan(nextPowerOfTwo(filtered.length + 2 * origin));

  const real = new Float64Array(plan.size);
  real.set(filtered, origin);
  const imag = quadrature(plan, real);

  const energy = new Float64Array(plan.size + 1);
  for (let i = 0; i < plan.size; i++) {
    const re = real[i]!;
    const im = imag[i]!;
    energy[i + 1] = energy[i]! + re * re + im * im;
  }
  return {
    real,
    imag,
    energy,
    origin,
    lo: origin + first - guard,
    hi: origin + last + 1 + guard,
    peak,
  };
}

/** First and last index left once the negligible energy at each end is cut. */
function significantRange(values: Float64Array): readonly [number, number] {
  let total = 0;
  for (let i = 0; i < values.length; i++) total += values[i]! * values[i]!;
  const negligible = total * EDGE_ENERGY;

  let first = 0;
  let last = values.length - 1;
  for (let sum = values[first]! ** 2; sum <= negligible && first < last; ) {
    first++;
    sum += values[first]! ** 2;
  }
  for (let sum = values[last]! ** 2; sum <= negligible && last > first; ) {
    last--;
    sum += values[last]! ** 2;
  }
  return [first, last];
}

/** Hilbert transform: the imaginary part of the analytic signal. */
function quadrature(plan: FftPlan, real: Float64Array): Float64Array {
  const re = real.slice();
  const im = new Float64Array(plan.size);
  transform(plan, re, im);

  // Keep DC and Nyquist, double the positive bins, drop the negative ones.
  // Conjugating here turns the next forward transform into an inverse.
  const half = plan.size / 2;
  for (let k = 0; k < plan.size; k++) {
    const weight = k === 0 || k === half ? 1 : k < half ? 2 : 0;
    re[k] = re[k]! * weight;
    im[k] = -im[k]! * weight;
  }
  transform(plan, re, im);
  for (let i = 0; i < plan.size; i++) im[i] = -im[i]! / plan.size;
  return im;
}

function describeBand(clip: Clip, lo: number, hi: number): Band {
  const { real, imag } = clip;
  let power = Number.MIN_VALUE;
  let moment = 0;
  let secondMoment = 0;
  let lagReal = 0;
  let lagImag = 0;
  let difference = 0;
  for (let q = lo; q < hi; q++) {
    const re = real[q]!;
    const im = imag[q]!;
    const energy = re * re + im * im;
    const position = q - lo;
    power += energy;
    moment += energy * position;
    secondMoment += energy * position * position;
    if (q + 1 < hi) {
      const nextRe = real[q + 1]!;
      const nextIm = imag[q + 1]!;
      lagReal += nextRe * re + nextIm * im;
      lagImag += nextIm * re - nextRe * im;
      difference += (nextRe - re) ** 2 + (nextIm - im) ** 2;
    }
  }
  const mean = moment / power;
  const spread = Math.sqrt(Math.max(0, secondMoment / power - mean * mean));
  // Length of the evenly loud band that would have the same spread.
  const effectiveWidth = Math.max(1, spread * Math.sqrt(12));
  const rmsFrequency = clamp(
    2 * Math.asin(Math.min(1, Math.sqrt(difference / power) / 2)),
    MIN_ANGULAR_FREQUENCY,
    Math.PI,
  );
  return {
    lo,
    hi,
    centre: lo + mean,
    frequency: clamp(Math.atan2(lagImag, lagReal), MIN_ANGULAR_FREQUENCY, Math.PI),
    rmsFrequency,
    rateUnit: Math.min(1, TAU / (rmsFrequency * effectiveWidth)),
  };
}

/**
 * Starts of the most useful segments, best first. Loudness alone would favour
 * steady or decaying stretches that look alike everywhere, so it is balanced
 * with how much the level moves inside the segment.
 */
function chooseSegments(clip: Clip, width: number): number[] {
  const hop = Math.max(1, width >> 2);
  const finalStart = clip.hi - width;
  const ranked: { start: number; rank: number }[] = [];
  for (let start = clip.lo; start < finalStart; start += hop) {
    ranked.push({ start, rank: segmentRank(clip, start, width) });
  }
  ranked.push({ start: finalStart, rank: segmentRank(clip, finalStart, width) });
  ranked.sort((a, b) => b.rank - a.rank);

  const minimum = (ranked[0]?.rank ?? 0) * MIN_SEGMENT_RANK;
  const chosen: number[] = [];
  for (const { start, rank } of ranked) {
    if (chosen.length === MAX_SEGMENTS || rank < minimum) break;
    if (chosen.every((other) => Math.abs(other - start) * 2 >= width)) chosen.push(start);
  }
  return chosen;
}

function segmentRank(clip: Clip, start: number, width: number): number {
  const block = Math.max(1, width >> 4);
  let novelty = 0;
  let previous = -1;
  for (let from = start; from + block <= start + width; from += block) {
    const level = Math.sqrt(Math.max(0, clip.energy[from + block]! - clip.energy[from]!));
    if (previous >= 0) novelty += (level - previous) ** 2;
    previous = level;
  }
  const energy = Math.max(0, clip.energy[start + width]! - clip.energy[start]!);
  return Math.sqrt(energy * novelty);
}

// ---------------------------------------------------------------------------
// Coarse search
// ---------------------------------------------------------------------------

/** Overlapping recording spectra, shared by every segment and rate. */
function buildSpectra(recording: Recording, width: number): RecordingSpectra {
  const { samples } = recording;
  const plan = fftPlan(Math.max(256, nextPowerOfTwo(width * 8)));
  const validLags = plan.size - width + 1;

  const blocks: SpectrumBlock[] = [];
  for (let start = -width; start < samples.length; start += validLags) {
    const re = new Float64Array(plan.size);
    const im = new Float64Array(plan.size);
    const from = Math.max(0, start);
    const to = Math.min(samples.length, start + plan.size);
    re.set(samples.subarray(from, to), from - start);
    transform(plan, re, im);
    blocks.push({ start, re, im });
  }

  const inverseEnergy = new Float64Array(samples.length + width);
  for (let i = 0; i < inverseEnergy.length; i++) {
    const energy = windowEnergy(recording, i - width, width);
    inverseEnergy[i] = energy > recording.energyFloor ? 1 / energy : 0;
  }
  return { plan, width, validLags, blocks, inverseEnergy };
}

function searchSegment(clip: Clip, spectra: RecordingSpectra, segment: Band): Candidate[] {
  const { plan, width, validLags, blocks, inverseEnergy } = spectra;
  const { size } = plan;
  const half = (width - 1) / 2;
  const middle = segment.lo + half;

  const rateCount = Math.max(1, Math.ceil((MAX_RATE - MIN_RATE) / (COARSE_RATE_STEP * segment.rateUnit)));
  const rateStep = (MAX_RATE - MIN_RATE) / rateCount;

  // Best hypothesis for each short stretch of lags.
  const binCount = (inverseEnergy.length >> COARSE_BIN_BITS) + 1;
  const binScore = new Float64Array(binCount);
  const binLag = new Int32Array(binCount);
  const binRate = new Float64Array(binCount);

  const templateRe = new Float64Array(size);
  const templateIm = new Float64Array(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);

  for (let i = 0; i < rateCount; i++) {
    const rate = MIN_RATE + (i + 0.5) * rateStep;
    const position = middle - half * rate;
    templateRe.fill(0);
    templateIm.fill(0);
    interpolate(clip.real, position, rate, width, templateRe);
    interpolate(clip.imag, position, rate, width, templateIm);
    const templateEnergy = analyticEnergy(templateRe, templateIm, width);
    if (templateEnergy <= 0) continue;
    transform(plan, templateRe, templateIm);
    const scale = 1 / (size * size * templateEnergy);

    for (const block of blocks) {
      // Transforming conj(X) * H yields the conjugate of the correlation,
      // which is enough here: only its magnitude is used.
      for (let k = 0; k < size; k++) {
        const xr = block.re[k]!;
        const xi = block.im[k]!;
        const hr = templateRe[k]!;
        const hi = templateIm[k]!;
        re[k] = xr * hr + xi * hi;
        im[k] = xr * hi - xi * hr;
      }
      transform(plan, re, im);

      const shift = block.start + width;
      const count = Math.min(validLags, inverseEnergy.length - shift);
      for (let m = 0; m < count; m++) {
        const index = shift + m;
        const zr = re[m]!;
        const zi = im[m]!;
        const squared = (zr * zr + zi * zi) * scale * inverseEnergy[index]!;
        const bin = index >> COARSE_BIN_BITS;
        if (squared > binScore[bin]!) {
          binScore[bin] = squared;
          binLag[bin] = index - width;
          binRate[bin] = rate;
        }
      }
    }
  }

  const order = Array.from(binScore.keys())
    .filter((bin) => binScore[bin]! > 0)
    .sort((a, b) => binScore[b]! - binScore[a]!);
  const peaks: Candidate[] = [];
  for (const bin of order) {
    if (peaks.length === COARSE_PEAKS) break;
    const time = binLag[bin]! + half;
    const rate = binRate[bin]!;
    const isShoulder = peaks.some(
      (peak) =>
        Math.abs(peak.time - time) < COARSE_PEAK_DISTANCE && Math.abs(peak.rate - rate) < 1.5 * rateStep,
    );
    if (!isShoulder) {
      peaks.push({ anchor: middle, time, rate, score: Math.sqrt(binScore[bin]!) });
    }
  }
  return peaks;
}

// ---------------------------------------------------------------------------
// Progressive tracking
// ---------------------------------------------------------------------------

/** Follows candidates from one segment out to the entire clip. */
function track(workspace: Workspace, segment: Band, found: readonly Candidate[]): Candidate[] {
  const { clip } = workspace;
  const fullWidth = clip.hi - clip.lo;
  let candidates = [...found];
  let previous = segment;
  let keep = FIRST_LEVEL_SURVIVORS;
  let done = false;
  while (!done) {
    const width = previous.hi - previous.lo;
    const nextWidth = Math.min(2 * width, fullWidth);
    const lo = clamp(previous.lo - (width >> 1), clip.lo, clip.hi - nextWidth);
    const band = describeBand(clip, lo, lo + nextWidth);
    const previousUnit = previous.rateUnit;
    candidates = keepBest(
      candidates.map((candidate) => sharpen(workspace, candidate, band, previousUnit)),
      band.rateUnit,
      keep,
    );
    previous = band;
    keep = FINALISTS;
    done = nextWidth === fullWidth;
  }
  return candidates;
}

/** Re-estimates rate, then time, on a longer band. */
function sharpen(workspace: Workspace, candidate: Candidate, band: Band, previousUnit: number): Candidate {
  const time = candidate.time + (band.centre - candidate.anchor) / candidate.rate;
  const step = TRACKING_RATE_STEP * band.rateUnit;
  const side = clamp(Math.ceil(previousUnit / band.rateUnit), 1, MAX_TRACKING_SIDE);

  const scores = new Float64Array(2 * side + 1).fill(-1);
  let bestIndex = side;
  let bestPhase = 0;
  for (let i = 0; i < scores.length; i++) {
    const rate = candidate.rate + (i - side) * step;
    if (rate < MIN_RATE || rate > MAX_RATE) continue;
    const { score, phase } = probe(workspace, band, time, rate);
    scores[i] = score;
    if (score > scores[bestIndex]! || i === bestIndex) {
      bestIndex = i;
      bestPhase = phase;
    }
  }

  const score = Math.max(0, scores[bestIndex]!);
  const before = scores[bestIndex - 1] ?? -1;
  const after = scores[bestIndex + 1] ?? -1;
  const shift = before >= 0 && after >= 0 ? vertexShift(before, score, after) : 0;
  const rate = clampRate(candidate.rate + (bestIndex - side + shift) * step);
  return {
    anchor: band.centre,
    time: time - bestPhase / (band.frequency * rate),
    rate,
    score,
  };
}

/** Strongest distinct candidates; all must share the same anchor. */
function keepBest(candidates: readonly Candidate[], rateUnit: number, keep: number): Candidate[] {
  const kept: Candidate[] = [];
  const ordered = candidates.filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  for (const candidate of ordered) {
    if (kept.length === keep) break;
    const isDuplicate = kept.some(
      (other) =>
        Math.abs(other.time - candidate.time) < DUPLICATE_SAMPLES &&
        Math.abs(other.rate - candidate.rate) < rateUnit / 2,
    );
    if (!isDuplicate) kept.push(candidate);
  }
  return kept;
}

/** Complex correlation: magnitude as a score, and phase in radians. */
function probe(
  workspace: Workspace,
  band: Band,
  time: number,
  rate: number,
): { score: number; phase: number } {
  const { clip, recording, re, im } = workspace;
  const span = spanOf(band, time, rate);
  interpolate(clip.real, span.position, rate, span.count, re);
  interpolate(clip.imag, span.position, rate, span.count, im);
  return correlateAnalytic(
    workspace,
    span.first,
    span.count,
    analyticEnergy(re, im, span.count),
    windowEnergy(recording, span.first, span.count),
  );
}

/** Correlates the template held in the workspace with the recording. */
function correlateAnalytic(
  workspace: Workspace,
  first: number,
  count: number,
  templateEnergy: number,
  energy: number,
): { score: number; phase: number } {
  const { recording, re, im } = workspace;
  if (energy <= recording.energyFloor || templateEnergy <= 0) return { score: 0, phase: 0 };
  const { samples } = recording;
  const to = Math.min(count, samples.length - first);
  let sumRe = 0;
  let sumIm = 0;
  for (let n = Math.max(0, -first); n < to; n++) {
    const value = samples[first + n]!;
    sumRe += value * re[n]!;
    sumIm -= value * im[n]!;
  }
  return {
    score: Math.hypot(sumRe, sumIm) / Math.sqrt(templateEnergy * energy),
    phase: Math.atan2(sumIm, sumRe),
  };
}

// ---------------------------------------------------------------------------
// Final alignment
// ---------------------------------------------------------------------------

/** Tonal clips can lock one cycle early or late: compare the neighbours. */
function settleCycle(workspace: Workspace, candidate: Candidate, full: Band): Candidate {
  const { clip, recording, re, im } = workspace;
  const { rate } = candidate;
  const span = spanOf(full, candidate.time, rate);
  interpolate(clip.real, span.position, rate, span.count, re);
  interpolate(clip.imag, span.position, rate, span.count, im);
  const templateEnergy = analyticEnergy(re, im, span.count);

  const frequency = full.frequency * rate;
  const reach = clamp(Math.ceil((1.5 * TAU) / frequency), 8, 64);
  let best: Candidate | null = null;
  for (let lag = -reach; lag <= reach; lag++) {
    const first = span.first + lag;
    const { score, phase } = correlateAnalytic(
      workspace,
      first,
      span.count,
      templateEnergy,
      windowEnergy(recording, first, span.count),
    );
    // The magnitude is only reached if the phase peak is next to this lag.
    const correction = -phase / frequency;
    if (Math.abs(correction) > 0.6) continue;
    if (best === null || score > best.score) {
      best = { ...candidate, time: candidate.time + lag + correction, score };
    }
  }
  return best ?? candidate;
}

/** Alternating parabolic search on the real, signed correlation. */
function polish(workspace: Workspace, candidate: Candidate, full: Band): Fit {
  let timeStep = (0.15 * TAU) / (full.rmsFrequency * candidate.rate);
  let rateStep = 0.2 * full.rateUnit;
  let best = fitWaveform(workspace, full, candidate.time, candidate.rate);
  for (let round = 0; round < POLISH_ROUNDS; round++) {
    best = climb(workspace, full, best, timeStep, 0);
    best = climb(workspace, full, best, 0, rateStep);
    timeStep *= POLISH_SHRINK;
    rateStep *= POLISH_SHRINK;
  }
  return best;
}

function climb(workspace: Workspace, band: Band, from: Fit, timeStep: number, rateStep: number): Fit {
  const at = (amount: number): Fit =>
    fitWaveform(workspace, band, from.time + amount * timeStep, clampRate(from.rate + amount * rateStep));
  const before = at(-1);
  const after = at(1);
  const vertex = at(vertexShift(before.score, from.score, after.score));
  let best = from;
  for (const fit of [before, after, vertex]) {
    if (fit.score > best.score) best = fit;
  }
  return best;
}

function fitWaveform(workspace: Workspace, band: Band, time: number, rate: number): Fit {
  const { clip, recording, re } = workspace;
  const { samples } = recording;
  const { first, count, position } = spanOf(band, time, rate);
  interpolate(clip.real, position, rate, count, re);

  let templateEnergy = 0;
  for (let n = 0; n < count; n++) templateEnergy += re[n]! * re[n]!;
  const energy = windowEnergy(recording, first, count);
  if (energy <= recording.energyFloor || templateEnergy <= 0) {
    return { time, rate, score: 0, gain: 0 };
  }

  // Clip samples falling outside the recording count in `templateEnergy` but
  // not here, so a truncated clip scores lower instead of being extrapolated.
  const to = Math.min(count, samples.length - first);
  let product = 0;
  for (let n = Math.max(0, -first); n < to; n++) product += samples[first + n]! * re[n]!;
  return {
    time,
    rate,
    score: product / Math.sqrt(templateEnergy * energy),
    gain: product / templateEnergy,
  };
}

// ---------------------------------------------------------------------------
// Shared numerics
// ---------------------------------------------------------------------------

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function clampRate(rate: number): number {
  return clamp(rate, MIN_RATE, MAX_RATE);
}

/** Peak position, in steps, of the parabola through three even points. */
function vertexShift(before: number, centre: number, after: number): number {
  const curvature = before - 2 * centre + after;
  if (!(curvature < 0)) return 0;
  return clamp((0.5 * (before - after)) / curvature, -1, 1);
}

/** `time` is where the band's centre is heard. */
function spanOf(band: Band, time: number, rate: number): Span {
  const first = Math.ceil(time + (band.lo - band.centre) / rate);
  const last = Math.floor(time + (band.hi - 1 - band.centre) / rate);
  return {
    first,
    count: Math.max(0, last - first + 1),
    position: band.centre + (first - time) * rate,
  };
}

/** Energy of a recording window; everything outside the recording is zero. */
function windowEnergy(recording: Recording, first: number, count: number): number {
  const { length } = recording.samples;
  const from = clamp(first, 0, length);
  const to = clamp(first + count, 0, length);
  return recording.energy[to]! - recording.energy[from]!;
}

/** Halved, so that it matches the energy of the equivalent real waveform. */
function analyticEnergy(re: Float64Array, im: Float64Array, count: number): number {
  let sum = 0;
  for (let n = 0; n < count; n++) sum += re[n]! * re[n]! + im[n]! * im[n]!;
  return sum / 2;
}

const HALF_TAPS = 8;
const TAPS = 2 * HALF_TAPS;
const PHASES = 512;
const KAISER_BETA = 5;
const KERNEL = buildKernel();

/** Windowed-sinc weights: one row of taps per fractional position. */
function buildKernel(): Float64Array {
  const kernel = new Float64Array((PHASES + 1) * TAPS);
  for (let phase = 0; phase <= PHASES; phase++) {
    const row = phase * TAPS;
    let sum = 0;
    for (let tap = 0; tap < TAPS; tap++) {
      const distance = tap - (HALF_TAPS - 1) - phase / PHASES;
      const ratio = distance / HALF_TAPS;
      const taper = besselI0(KAISER_BETA * Math.sqrt(Math.max(0, 1 - ratio * ratio)));
      const angle = Math.PI * distance;
      const weight = (distance === 0 ? 1 : Math.sin(angle) / angle) * taper;
      kernel[row + tap] = weight;
      sum += weight;
    }
    for (let tap = 0; tap < TAPS; tap++) kernel[row + tap] = kernel[row + tap]! / sum;
  }
  return kernel;
}

function besselI0(x: number): number {
  const quarter = (x * x) / 4;
  let term = 1;
  let sum = 1;
  for (let k = 1; term > sum * 1e-12; k++) {
    term *= quarter / (k * k);
    sum += term;
  }
  return sum;
}

/** Writes `source` read at `position + n * step` for each n below `count`. */
function interpolate(
  source: Float64Array,
  position: number,
  step: number,
  count: number,
  output: Float64Array,
): void {
  for (let n = 0; n < count; n++) {
    const exact = position + n * step;
    const base = Math.floor(exact);
    const row = Math.round((exact - base) * PHASES) * TAPS;
    const start = base - (HALF_TAPS - 1);
    let sum = 0;
    for (let tap = 0; tap < TAPS; tap++) sum += source[start + tap]! * KERNEL[row + tap]!;
    output[n] = sum;
  }
}

function nextPowerOfTwo(value: number): number {
  let size = 1;
  while (size < value) size *= 2;
  return size;
}

const fftPlans = new Map<number, FftPlan>();

function fftPlan(size: number): FftPlan {
  const cached = fftPlans.get(size);
  if (cached !== undefined) return cached;

  const reversed = new Uint32Array(size);
  for (let i = 1; i < size; i++) {
    reversed[i] = (reversed[i >> 1]! >> 1) + (i % 2 === 1 ? size / 2 : 0);
  }
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    cos[i] = Math.cos((TAU * i) / size);
    sin[i] = -Math.sin((TAU * i) / size);
  }
  const plan: FftPlan = { size, reversed, cos, sin };
  fftPlans.set(size, plan);
  return plan;
}

/** In-place forward radix-2 FFT. */
function transform(plan: FftPlan, re: Float64Array, im: Float64Array): void {
  const { size, reversed, cos, sin } = plan;
  for (let i = 0; i < size; i++) {
    const j = reversed[i]!;
    if (j > i) {
      const swapRe = re[i]!;
      const swapIm = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = swapRe;
      im[j] = swapIm;
    }
  }
  for (let half = 1; half < size; half *= 2) {
    const stride = size / (2 * half);
    for (let start = 0; start < size; start += 2 * half) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * stride]!;
        const wi = sin[k * stride]!;
        const a = start + k;
        const b = a + half;
        const br = re[b]!;
        const bi = im[b]!;
        const tr = br * wr - bi * wi;
        const ti = br * wi + bi * wr;
        const ar = re[a]!;
        const ai = im[a]!;
        re[a] = ar + tr;
        im[a] = ai + ti;
        re[b] = ar - tr;
        im[b] = ai - ti;
      }
    }
  }
}
