/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// cue-bag.ts: deterministic variation for repeated game cues. Pure, no I/O.

export type CueCategory = 'machine' | 'speech' | 'button' | 'weapon' | 'passage';

export interface CuePick {
  /** Sample to play, in [0, count). */
  readonly index: number;
  /** Playback-rate multiplier. Exactly 1 for speech and passage. */
  readonly rate: number;
  /** Linear gain multiplier, in (0, 1]. */
  readonly level: number;
  /** Delay before the attack, in milliseconds. 0 for speech and passage. */
  readonly offsetMs: number;
}

interface Profile {
  /** Random detune: +/- this many cents. */
  readonly pitchCents: number;
  /** Extra downward detune at energy 0, in cents (softer = slightly duller). */
  readonly tiltCents: number;
  /** Random attenuation: 0 to this many dB. */
  readonly trimDb: number;
  /** Extra attenuation at energy 0, in dB. */
  readonly energyDb: number;
  /** Random attack delay: 0 to this many ms. */
  readonly offsetMs: number;
}

const PROFILES: Readonly<Record<CueCategory, Profile>> = {
  machine: { pitchCents: 40, tiltCents: 25, trimDb: 3, energyDb: 12, offsetMs: 18 },
  button: { pitchCents: 45, tiltCents: 10, trimDb: 2.5, energyDb: 8, offsetMs: 6 },
  weapon: { pitchCents: 60, tiltCents: 30, trimDb: 2.5, energyDb: 9, offsetMs: 5 },
  speech: { pitchCents: 0, tiltCents: 0, trimDb: 0.75, energyDb: 4, offsetMs: 0 },
  passage: { pitchCents: 0, tiltCents: 0, trimDb: 0.5, energyDb: 6, offsetMs: 0 },
};

const MAX_KEYS = 256;
/** Bounds memory per key; larger counts use only the first MAX_COUNT samples. */
const MAX_COUNT = 1024;
/** Omitted or NaN energy means full intensity. */
const DEFAULT_ENERGY = 1;
/** Minimum move between consecutive draws, as a fraction of the range (< 0.5). */
const MIN_STEP = 0.2;

function hash(text: string, basis: number, prime: number): number {
  let h = basis;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), prime);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}

/** sfc32 generator, seeded from text. */
class Rng {
  private a: number;
  private b: number;
  private c = 0x9e3779b9 | 0;
  private d = 1;

  constructor(seedText: string) {
    this.a = hash(seedText, 0x811c9dc5, 0x01000193);
    this.b = hash(seedText, 0x2f0b4c47, 0x5bd1e995);
    for (let i = 0; i < 12; i++) this.next();
  }

  /** Uniform in [0, 1). */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (((this.c << 21) | (this.c >>> 11)) + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  /** Integer in [0, n). */
  below(n: number): number {
    return Math.floor(this.next() * n);
  }
}

interface Track {
  readonly rng: Rng;
  bag: Uint16Array;
  cursor: number;
  last: number;
  pitchPos: number;
  levelPos: number;
}

function sanitizeCount(count: number): number {
  if (!Number.isFinite(count)) return 1;
  return Math.min(MAX_COUNT, Math.max(1, Math.floor(count)));
}

function sanitizeEnergy(energy: number | undefined): number {
  if (energy === undefined || Number.isNaN(energy)) return DEFAULT_ENERGY;
  return Math.min(1, Math.max(0, energy));
}

function identityBag(count: number): Uint16Array {
  const bag = new Uint16Array(count);
  for (let i = 0; i < count; i++) bag[i] = i;
  return bag;
}

function swap(bag: Uint16Array, i: number, j: number): void {
  const held = bag[i] ?? 0;
  bag[i] = bag[j] ?? 0;
  bag[j] = held;
}

/** Fisher-Yates, then move `last` off the front if it landed there. */
function shuffle(bag: Uint16Array, last: number, rng: Rng): void {
  for (let i = bag.length - 1; i > 0; i--) swap(bag, i, rng.below(i + 1));
  if (bag.length > 1 && bag[0] === last) {
    swap(bag, 0, 1 + rng.below(bag.length - 1));
  }
}

/** Uniform over [0, 1) minus the band within MIN_STEP of `previous`. */
function stepAway(previous: number, random: number): number {
  const low = Math.max(0, previous - MIN_STEP);
  const high = Math.min(1, previous + MIN_STEP);
  const band = high - low;
  const x = random * (1 - band);
  return x < low ? x : x + band;
}

export class CueBag {
  private readonly seedText: string;
  /** Map insertion order doubles as recency order, oldest first. */
  private readonly tracks = new Map<string, Track>();
  private evictions = 0;

  /** Any number is a valid seed, including NaN and fractions. */
  constructor(seed: number) {
    this.seedText = String(seed);
  }

  /** Number of keys currently remembered (at most 256). */
  get size(): number {
    return this.tracks.size;
  }

  /**
   * Invalid or non-positive counts are treated as 1, so check for an empty
   * sample list before calling. Energy is clamped to [0, 1].
   */
  pick(key: string, count: number, category: CueCategory, energy?: number): CuePick {
    const n = sanitizeCount(count);
    const power = sanitizeEnergy(energy);
    const profile = PROFILES[category];
    const track = this.touch(key, n);
    const { rng } = track;

    if (track.bag.length !== n) {
      track.bag = identityBag(n);
      track.cursor = n;
    }
    if (track.cursor >= n) {
      shuffle(track.bag, track.last, rng);
      track.cursor = 0;
    }
    const index = track.bag[track.cursor] ?? 0;
    track.cursor += 1;
    track.last = index;

    // Always consume three values, so category and energy never alter the order.
    track.pitchPos = stepAway(track.pitchPos, rng.next());
    track.levelPos = stepAway(track.levelPos, rng.next());
    const offsetPos = rng.next();

    const softness = 1 - power;
    const cents = (2 * track.pitchPos - 1) * profile.pitchCents - softness * profile.tiltCents;
    const attenuationDb = track.levelPos * profile.trimDb + softness * profile.energyDb;

    return {
      index,
      rate: Math.pow(2, cents / 1200),
      level: Math.pow(10, -attenuationDb / 20),
      offsetMs: offsetPos * profile.offsetMs,
    };
  }

  /** Fetch or create a track and mark it most recently used. */
  private touch(key: string, count: number): Track {
    const existing = this.tracks.get(key);
    if (existing !== undefined) {
      this.tracks.delete(key);
      this.tracks.set(key, existing);
      return existing;
    }

    if (this.tracks.size >= MAX_KEYS) {
      const oldest = this.tracks.keys().next();
      if (!oldest.done) this.tracks.delete(oldest.value);
      this.evictions += 1;
    }

    // The eviction count stops a returning key from replaying its old stream.
    const rng = new Rng(`${this.seedText}|${this.evictions}|${key}`);
    const track: Track = {
      rng,
      bag: identityBag(count),
      cursor: count,
      last: -1,
      pitchPos: rng.next(),
      levelPos: rng.next(),
    };
    this.tracks.set(key, track);
    return track;
  }
}
