/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// weldLoop.ts

const CONTEXT_SECONDS = 0.025; // analysed per side (2 x 25 ms = 50 ms in total)
const FADE_SECONDS = 0.012; // longest edit per side
const GUARD_SECONDS = 0.001; // zone next to the seam searched for clicks
const MAX_ORDER = 32; // linear-prediction order
const RELATIVE_FLOOR = 0.002; // -54 dB relative to local RMS
const ABSOLUTE_FLOOR = 1 / 32768; // one 16-bit step
const MAX_PEAK_DIP = 0.3; // deepest smooth gain dip used to respect the peak

interface Track {
  readonly source: Float32Array;
  /** Both sides are stored seam-outward: index 0 touches the seam. */
  readonly tail: Float64Array;
  readonly head: Float64Array;
  readonly model: Float64Array;
  readonly ceiling: number;
  readonly cleaned: boolean;
  readonly rough: boolean;
}

const at = (a: ArrayLike<number>, i: number): number => a[i] ?? 0;

/** Burg fit pooled over both sides, never predicting across the seam. */
function fitModel(sides: readonly Float64Array[], skip: number, order: number): Float64Array {
  const segments = sides.map((side) => ({
    f: side.slice(skip),
    b: side.slice(skip),
  }));
  const model = new Float64Array(order + 1);
  model[0] = 1;
  let initialPower = 0;

  for (let m = 1; m <= order; m++) {
    let cross = 0;
    let power = 0;
    for (const { f, b } of segments) {
      for (let n = m; n < f.length; n++) {
        const x = at(f, n);
        const y = at(b, n - 1);
        cross += x * y;
        power += x * x + y * y;
      }
    }
    if (m === 1) initialPower = power;
    // Silence, or already predicted to about float32 precision.
    if (power <= initialPower * 1e-12) break;

    const k = (-2 * cross) / power;
    for (const { f, b } of segments) {
      for (let n = f.length - 1; n >= m; n--) {
        const x = at(f, n);
        const y = at(b, n - 1);
        f[n] = x + k * y;
        b[n] = y + k * x;
      }
    }
    const previous = model.slice();
    for (let i = 1; i <= m; i++) {
      model[i] = at(previous, i) + k * at(previous, m - i);
    }
  }
  return model;
}

/** Continues `past` (index 0 = most recent) with zero innovation. */
function extrapolate(model: Float64Array, past: Float64Array, count: number): Float64Array {
  const out = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = 1; k < model.length; k++) {
      sum -= at(model, k) * (k <= i ? at(out, i - k) : at(past, k - i - 1));
    }
    out[i] = sum;
  }
  return out;
}

/** Prediction error at `i`, approaching the seam from inside one side. */
function innerResidual(model: Float64Array, side: Float64Array, i: number): number {
  let sum = 0;
  for (let k = 0; k < model.length; k++) sum += at(model, k) * at(side, i + k);
  return sum;
}

/** Prediction error at own[i] when its history runs across the seam. */
function crossingResidual(model: Float64Array, own: Float64Array, other: Float64Array, i: number): number {
  let sum = 0;
  for (let k = 0; k < model.length; k++) {
    sum += at(model, k) * (k <= i ? at(own, i - k) : at(other, k - i - 1));
  }
  return sum;
}

/** Replaces isolated outliers beside the seam; undefined if none qualify. */
function declick(
  model: Float64Array,
  side: Float64Array,
  guard: number,
  limit: number,
): Float64Array | undefined {
  const repaired = side.slice();
  let count = 0;
  for (let i = guard - 1; i >= 0; i--) {
    const residual = innerResidual(model, repaired, i);
    if (Math.abs(residual) > limit) {
      repaired[i] = at(repaired, i) - residual;
      count++;
    }
  }
  // Many outliers indicate a real onset rather than a click.
  return count > 0 && count <= Math.ceil(guard / 2) ? repaired : undefined;
}

function analyse(source: Float32Array, span: number, guard: number, order: number): Track | undefined {
  const rawTail = new Float64Array(span);
  const rawHead = new Float64Array(span);
  let ceiling = 0;
  let energy = 0;
  for (let i = 0; i < span; i++) {
    const t = at(source, source.length - 1 - i);
    const h = at(source, i);
    rawTail[i] = t;
    rawHead[i] = h;
    ceiling = Math.max(ceiling, Math.abs(t), Math.abs(h));
    energy += t * t + h * h;
  }
  if (!Number.isFinite(energy)) return undefined;

  const model = fitModel([rawTail, rawHead], guard, order);

  // What "normal" prediction error looks like away from the seam.
  let peak = 0;
  let total = 0;
  let count = 0;
  let blockPeak = 0;
  for (const side of [rawTail, rawHead]) {
    let block = 0;
    let filled = 0;
    for (let i = guard; i + order < span; i++) {
      const residual = innerResidual(model, side, i);
      const power = residual * residual;
      peak = Math.max(peak, Math.abs(residual));
      total += power;
      count++;
      block += power;
      if (++filled === order) {
        blockPeak = Math.max(blockPeak, block / order);
        block = 0;
        filled = 0;
      }
    }
  }
  const variance = total / Math.max(1, count);
  const sigma = Math.sqrt(variance);
  const floor = RELATIVE_FLOOR * Math.sqrt(energy / (2 * span)) + ABSOLUTE_FLOOR;

  const clickLimit = Math.max(8 * sigma, 1.5 * peak, 2 * floor);
  const cleanTail = declick(model, rawTail, guard, clickLimit);
  const cleanHead = declick(model, rawHead, guard, clickLimit);
  const tail = cleanTail ?? rawTail;
  const head = cleanHead ?? rawHead;

  let seamPeak = 0;
  let tailPower = 0;
  let headPower = 0;
  for (let i = 0; i < order; i++) {
    const t = crossingResidual(model, tail, head, i);
    const h = crossingResidual(model, head, tail, i);
    seamPeak = Math.max(seamPeak, Math.abs(t), Math.abs(h));
    tailPower += t * t;
    headPower += h * h;
  }
  const seamPower = Math.max(tailPower, headPower) / order;
  const rough =
    seamPeak > Math.max(5 * sigma, 1.25 * peak, floor) ||
    seamPower > Math.max(3 * variance, 1.5 * blockPeak, floor * floor);

  return {
    source,
    tail,
    head,
    model,
    ceiling,
    cleaned: cleanTail !== undefined || cleanHead !== undefined,
    rough,
  };
}

/**
 * Moves `own` halfway toward the trajectory implied by `other`. Only the
 * predictable state mismatch is edited, so the noise texture survives.
 */
function weldSide(
  model: Float64Array,
  own: Float64Array,
  other: Float64Array,
  fade: Float64Array,
): Float64Array {
  const order = model.length - 1;
  const mismatch = extrapolate(model, own, order);
  for (let i = 0; i < order; i++) mismatch[i] = at(other, i) - at(mismatch, i);
  const ring = extrapolate(model, mismatch, fade.length);
  const out = own.slice(0, fade.length);
  for (let i = 0; i < fade.length; i++) {
    out[i] = at(own, i) + 0.5 * at(fade, i) * at(ring, i);
  }
  return out;
}

/**
 * Repairs the wrap from the last sample to the first, in place.
 * Returns false, with every sample untouched, when no repair is needed or
 * the audio is too short or contains non-finite samples near the seam.
 * Channels must be time-aligned and equally long.
 */
export function weldLoop(channels: readonly Float32Array[], sampleRate: number): boolean {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new RangeError('sampleRate must be a positive finite number');
  }
  const first = channels[0];
  if (first === undefined) return false;
  const length = first.length;
  if (channels.some((channel) => channel.length !== length)) {
    throw new RangeError('all channels must have the same length');
  }

  const span = Math.min(Math.round(sampleRate * CONTEXT_SECONDS), Math.floor(length / 2));
  const order = Math.min(MAX_ORDER, Math.floor(span / 4));
  if (order < 4) return false;
  const guard = Math.max(1, Math.min(Math.round(sampleRate * GUARD_SECONDS), Math.floor(span / 8)));

  const tracks: Track[] = [];
  for (const channel of channels) {
    const track = analyse(channel, span, guard, order);
    if (track === undefined) return false;
    tracks.push(track);
  }
  // Decisions are shared so that all channels are treated alike.
  const weld = tracks.some((track) => track.rough);
  if (!weld && !tracks.some((track) => track.cleaned)) return false;

  const fadeLength = Math.max(guard, Math.min(Math.round(sampleRate * FADE_SECONDS), span));
  const fade = new Float64Array(fadeLength);
  for (let i = 0; i < fadeLength; i++) {
    fade[i] = Math.cos((Math.PI / 2) * ((i + 0.5) / fadeLength)) ** 2;
  }

  const edits = tracks.map(({ source, tail, head, model, ceiling }) => ({
    source,
    ceiling,
    tail: weld ? weldSide(model, tail, head, fade) : tail,
    head: weld ? weldSide(model, head, tail, fade) : head,
  }));

  // One smooth gain dip, common to all channels, absorbs any new overshoot.
  let dip = 0;
  for (const { tail, head, ceiling } of edits) {
    for (let i = 0; i < fadeLength; i++) {
      const size = Math.max(Math.abs(at(tail, i)), Math.abs(at(head, i)));
      if (size > ceiling) {
        dip = Math.max(dip, (1 - ceiling / size) / at(fade, i));
      }
    }
  }
  dip = Math.min(dip, MAX_PEAK_DIP);

  for (const { source, tail, head, ceiling } of edits) {
    for (let i = 0; i < fadeLength; i++) {
      const gain = 1 - dip * at(fade, i);
      const t = at(tail, i) * gain;
      const h = at(head, i) * gain;
      source[length - 1 - i] = Math.max(-ceiling, Math.min(ceiling, t));
      source[i] = Math.max(-ceiling, Math.min(ceiling, h));
    }
  }
  softenTransient(channels, sampleRate);
  return true;
}
/** Some low-rate fallbacks add short ringing over the encoder boundary.
 * Only for outliers compared with adjacent curvature, bridge the short residual
 * across the boundary without a fade through silence or a timing change. A shared mask retains stereo alignment. */
function softenTransient(channels: readonly Float32Array[], rate: number) {
  const radius = Math.max(12, Math.round(rate * 0.0008));
  const length = channels[0]!.length;
  if (radius * 10 >= length) return;
  const noisy = channels.some((a) => {
    const sample = (i: number) => a[(length + i) % length]!;
    const curvature = (i: number) => sample(i - 1) - 2 * sample(i) + sample(i + 1);
    let centre = 0,
      local = 0;
    for (let i = -4; i < 4; i++) centre = Math.max(centre, Math.abs(curvature(i)));
    for (let i = radius; i < radius * 4; i++) local += curvature(i) ** 2 + curvature(-i) ** 2;
    return centre > Math.max(1 / 32768, 4.2 * Math.sqrt(local / (6 * radius)));
  });
  if (!noisy) return;
  const size = 2 * radius;
  for (const a of channels) {
    // Bridge the ringing segment with a smooth cubic. Each end blends
    // gradually into its neighbourhood, retaining texture where reliable.
    const ma = a[length - radius]!,
      mb = a[radius - 1]!;
    for (let j = 1; j < size - 1; j++) {
      const n = (length + j - radius) % length;
      const t = j / (size - 1),
        point = ma + (mb - ma) * (t * t * (3 - 2 * t));
      const mix = Math.min(1, Math.min(t, 1 - t) * 2.8);
      const w = mix * mix * (3 - 2 * mix);
      a[n] = a[n]! * (1 - w) + point * w;
    }
  }
}
