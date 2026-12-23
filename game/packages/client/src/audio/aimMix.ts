/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// aimMix.ts

export interface LocalSound {
  readonly id: string;
  /** Projected position: 0,0 is the visible centre, ±1 the visible edges. */
  readonly x: number;
  readonly y: number;
  /** Nominal linear source volume, 0..1. */
  readonly power: number;
  readonly selected: boolean;
}

export type Voice = {
  /** Copied from the source. */
  id: string;
  /** Linear amplitude. The sum of gain² over all voices never exceeds 1. */
  gain: number;
  /** Equal-power pan position, negative is left. */
  pan: number;
  /** Low-pass cutoff in Hz. */
  cutoff: number;
};

import { AMBIENCE_MAX_VOICES as MAX_VOICES } from '@atg/shared';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const FALLBACK_ZOOM = 1;

/** Gain of a full-power source at the focus at MAX_ZOOM. Leaves room for the selection boost. */
const NEAR_GAIN = 0.7;
/** Focus level at MIN_ZOOM relative to MAX_ZOOM (about -10.9 dB). */
const WIDE_PROXIMITY = 2 / 7;
/** Radius at which level halves (-6 dB), at each end of the zoom range. */
const WIDE_REACH = 1.2;
const NEAR_REACH = 0.35;

const SELECTED_BOOST = 10 ** (2.5 / 20);
/** Ranking advantage of a playing voice. It never alters the output gain. */
const INCUMBENT_BONUS = 10 ** (1.5 / 20);

/** Sources below -60 dB do not occupy a voice. */
const AUDIBLE_FLOOR = 0.001;
/** Width of the fade just inside the visible edge, which avoids pops when panning. */
const EDGE_FADE = 0.1;
/** Below 1, so the far ear always keeps some signal. */
const MAX_PAN = 0.8;

const OPEN_CUTOFF_HZ = 20_000;
const CUTOFF_EXPONENT = 0.8;

interface Candidate extends Voice {
  readonly rank: number;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function voiceLimit(cap: number): number {
  return Number.isNaN(cap) ? 0 : clamp(Math.floor(cap), 0, MAX_VOICES);
}

/** Maps zoom to 0 (widest) .. 1 (closest), linear in octaves. */
function closeness(zoom: number): number {
  const safe = Number.isNaN(zoom) ? FALLBACK_ZOOM : clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  return clamp(Math.log2(safe / MIN_ZOOM) / Math.log2(MAX_ZOOM / MIN_ZOOM), 0, 1);
}

/** 1 inside the view, easing to exactly 0 at the visible edge and beyond. */
function edgeFade(x: number, y: number): number {
  const inset = 1 - Math.max(Math.abs(x), Math.abs(y));
  const t = clamp(inset / EDGE_FADE, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Total order over audible output, so input order can never affect the result. */
function compareCandidates(a: Candidate, b: Candidate): number {
  if (a.rank !== b.rank) return b.rank - a.rank;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  if (a.pan !== b.pan) return a.pan - b.pan;
  return b.cutoff - a.cutoff;
}

/**
 * Chooses and mixes the voices for one frame, returned in priority order.
 *
 * Pure: inputs are not modified and nothing is remembered between calls. Pass
 * the ids returned by the previous call as `incumbents` to get hysteresis.
 *
 * Every source entry is its own emitter. Entries are never merged, even when
 * they share a position or an id.
 */
export function aimMix(
  sources: readonly LocalSound[],
  zoom: number,
  incumbents: ReadonlySet<string>,
  cap: number,
): Array<Voice> {
  const limit = voiceLimit(cap);
  if (limit === 0) return [];

  const near = closeness(zoom);
  const focusLevel = WIDE_PROXIMITY ** (1 - near);
  const reach = WIDE_REACH * (NEAR_REACH / WIDE_REACH) ** near;

  const candidates: Candidate[] = [];
  for (const { id, x, y, power, selected } of sources) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(power)) continue;

    const fade = edgeFade(x, y);
    if (fade === 0) continue;

    const radius = Math.hypot(x, y) / reach;
    const proximity = focusLevel / (1 + radius * radius);
    const boost = selected ? SELECTED_BOOST : 1;
    const gain = clamp(power, 0, 1) * NEAR_GAIN * proximity * fade * boost;
    if (gain < AUDIBLE_FLOOR) continue;

    candidates.push({
      id,
      gain,
      pan: MAX_PAN * x + 0, // + 0 turns -0 into 0
      cutoff: OPEN_CUTOFF_HZ * proximity ** CUTOFF_EXPONENT,
      rank: incumbents.has(id) ? gain * INCUMBENT_BONUS : gain,
    });
  }

  const active = candidates.sort(compareCandidates).slice(0, limit);

  // The budget is a ceiling, not a target: quiet scenes must stay quiet.
  const energy = active.reduce((sum, voice) => sum + voice.gain * voice.gain, 0);
  const scale = energy > 1 ? 1 / Math.sqrt(energy) : 1;

  return active.map(({ id, gain, pan, cutoff }) => ({ id, gain: gain * scale, pan, cutoff }));
}
