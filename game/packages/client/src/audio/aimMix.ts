/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.1 | docs/DESIGN_SYSTEM_APP.md §14.143 */
// aimMix.ts

export interface LocalSound {
  readonly id: string;
  /** Projected position: 0,0 is the visible centre, ±1 the visible edges. */
  readonly x: number;
  readonly y: number;
  /** Nominal linear source volume, 0..1. */
  readonly power: number;
  readonly selected: boolean;
  /** Brings the recording to the common loudness of the loops, once lifted. */
  readonly trim?: number;
  /** A source that already brakes with the visible drive. */
  readonly motor?: number;
  /** A part's share of its machine, retained even under the near lift. */
  readonly weight?: number;
  /** Where its nearness is measured, when that is not where it is heard: the
   * plot of the building aimed at, for that building and its parts. */
  readonly from?: { readonly x: number; readonly y: number };
  /** A continuous part of the building aimed at. It keeps its voice. */
  readonly holds?: boolean;
}

export type Voice = {
  /** Copied from the source. */
  id: string;
  /** Linear amplitude. Before the lift of a near thing, the sum of gain² over
   * all voices never exceeds 1; the master limiter holds what the lift adds. */
  gain: number;
  /** Equal-power pan position, negative is left. */
  pan: number;
  /** Low-pass cutoff in Hz. */
  cutoff: number;
  /** How close this thing is heard: 0 part of the city, 1 in full lift. */
  near: number;
};

import { AMBIENCE_MAX_VOICES as MAX_VOICES, NEARNESS } from '@atg/shared';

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
  readonly lift: number;
  readonly rank: number;
  readonly holds: boolean;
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

/** The share of the lift that a proximity earns. */
function nearness(proximity: number): number {
  const t = clamp((proximity - NEARNESS.from) / (NEARNESS.full - NEARNESS.from), 0, 1);
  return t * t * (3 - 2 * t);
}

// The same lens opens detail and lifts the building. A distant plot does
// no work on its bearings for sound and asks for no close recordings.
export function detailAt(x: number, y: number, zoom: number) {
  const close = closeness(zoom);
  const reach = WIDE_REACH * (NEAR_REACH / WIDE_REACH) ** close;
  const r = Math.hypot(x, y) / (reach * NEARNESS.spread);
  return nearness(WIDE_PROXIMITY ** (1 - close) / (1 + r*r)) * edgeFade(x, y);
}

/** Total order over audible output, so input order can never affect the result. */
function compareCandidates(a: Candidate, b: Candidate): number {
  if (a.holds !== b.holds) return a.holds ? -1 : 1;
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
 *
 * Without `listen` this is the plain law of the camera. `near` lifts a working
 * thing that one comes close to; `inspect` is a view that looks at one thing,
 * heard close whatever its camera shows.
 */
export function aimMix(
  sources: readonly LocalSound[],
  zoom: number,
  incumbents: ReadonlySet<string>,
  cap: number,
  listen: 'plain' | 'near' | 'inspect' = 'plain',
): Array<Voice> {
  const limit = voiceLimit(cap);
  if (limit === 0) return [];

  const near = closeness(zoom);
  const focusLevel = WIDE_PROXIMITY ** (1 - near);
  const reach = WIDE_REACH * (NEAR_REACH / WIDE_REACH) ** near;

  const candidates: Candidate[] = [];
  for (const { id, x, y, power, selected, trim = 1, motor, weight = 1, from, holds = false } of sources) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(power) || !Number.isFinite(weight)) continue;

    const fade = edgeFade(x, y);
    if (fade === 0) continue;

    const radius = Math.hypot(from?.x ?? x, from?.y ?? y) / reach;
    const proximity = listen === 'inspect' ? focusLevel ** NEARNESS.inspect : focusLevel / (1 + radius * radius);
    const boost = selected ? SELECTED_BOOST : 1;
    const gain = clamp(power, 0, 1) * clamp(weight, 0, 1) * NEAR_GAIN * proximity * fade * boost;
    if (gain < AUDIBLE_FLOOR) continue;

    // Close to a working thing, its activity counts for less and its recording
    // is brought forward.
    const lifted = listen === 'inspect' ? 1 : nearness(focusLevel / (1 + (radius / NEARNESS.spread) ** 2));
    const t = listen === 'plain' ? 0 : lifted * fade;
    const activity = clamp(power, 0, 1);
    // Do not amplify the last whisper of a coasting motor back to full level.
    const opening = motor === undefined ? 1 : clamp(motor / .2, 0, 1);
    const rise = opening * opening * (3 - 2 * opening);
    const full = ((NEARNESS.floor * rise + (1 - NEARNESS.floor) * activity) / activity) * NEARNESS.lift * trim;
    const lift = 1 + t * (full - 1);

    candidates.push({
      id,
      gain,
      pan: MAX_PAN * x + 0, // + 0 turns -0 into 0
      cutoff: OPEN_CUTOFF_HZ * proximity ** CUTOFF_EXPONENT,
      near: t * rise,
      lift,
      rank: gain * lift * (incumbents.has(id) ? INCUMBENT_BONUS : 1),
      holds,
    });
  }

  const active = candidates.sort(compareCandidates).slice(0, limit);

  // The budget is a ceiling, not a target: quiet scenes must stay quiet.
  const energy = active.reduce((sum, voice) => sum + voice.gain * voice.gain, 0);
  const scale = energy > 1 ? 1 / Math.sqrt(energy) : 1;

  return active.map(({ id, gain, pan, cutoff, near, lift }) => ({ id, gain: gain * scale * lift, pan, cutoff, near }));
}
