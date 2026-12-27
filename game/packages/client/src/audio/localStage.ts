/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.1–14.2 | docs/DESIGN_SYSTEM_APP.md §14.143 */
export type Heard = {
  id: string;
  clip: string;
  pan: number;
  gain: number;
  cutoff: number;
  rate: number;
};

import { AMBIENCE_MAX_VOICES as MAX_LIVE } from '@atg/shared'; // audible voices
const MAX_STRIPS = 24; // live + fading voices, hard physical bound
const MAX_CLOCKS = 96; // remembered loop phases (LRU)
const MAX_CLIPS = 32; // tracked decode requests
const LEAD = 0.02; // s; schedule ahead of the render thread
const GLIDE = 0.04; // s; time constant for parameter morphs
const FADE = 0.02; // s; time constant for retirement
const SPIN = 0.4; // s; time constant of a machine that stops
const SPIN_TAIL = 4 * SPIN; // s; about -35 dB under its level when the source stops
const SPIN_RATE = 0.6; // share of its speed that a stopping machine falls to
const MAX_GAIN = 6; // a near voice is lifted above unity; the master limiter holds it
const TAIL = 12 * FADE; // s; e^-12 is about -104 dB when the source stops
const MARGIN = 0.03; // s; safety distance around a scheduled stop
const RETRY = 2; // s of audio time before retrying a failed clip
const FOREVER = 1e9; // s; finite "no stop scheduled" value

/** Analytic mirror of a loop's play head; stays valid while the loop is virtual. */
interface Clock {
  readonly key: string;
  duration: number;
  pos: number;
  at: number;
  rate: number;
  target: number;
}

interface Clip {
  readonly name: string;
  buffer: AudioBuffer | null;
  pending: boolean;
  retryAt: number;
  tick: number;
}

/** Reusable chain: source -> gain -> lowpass -> pan -> bus. */
interface Strip {
  readonly gain: GainNode;
  readonly filter: BiquadFilterNode;
  readonly pan: StereoPannerNode;
  readonly ended: () => void;
  source: AudioBufferSourceNode | null;
  clock: Clock | null;
  id: string;
  clip: string;
  tick: number;
  stopAt: number;
  level: number;
  side: number;
  cutoff: number; // last scheduled targets
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const panOf = (h: Heard): number => clamp(h.pan, -1, 1);
const rateOf = (h: Heard): number => clamp(h.rate, 0.25, 4);

const isFiniteHeard = (h: Heard): boolean =>
  Number.isFinite(h.pan) &&
  Number.isFinite(h.gain) &&
  Number.isFinite(h.cutoff) &&
  Number.isFinite(h.rate);

/** FNV-1a with an avalanche finaliser, mapped to [0, 1). */
function seededUnit(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

/** Integrates rate(t) = target + (rate - target) * e^(-t / GLIDE) up to `at`. */
function seek(c: Clock, at: number): void {
  const dt = Math.max(0, at - c.at);
  const decay = Math.exp(-dt / GLIDE);
  const excess = c.rate - c.target;
  c.pos = (c.pos + c.target * dt + excess * GLIDE * (1 - decay)) % c.duration;
  c.rate = c.target + excess * decay;
  c.at = Math.max(c.at, at);
}

/** Redirects a parameter from wherever its curve is; returns the target in force. */
function glide(p: AudioParam, last: number, next: number, eps: number, at: number): number {
  if (Math.abs(next - last) <= eps) return last;
  p.setTargetAtTime(next, at, GLIDE);
  return next;
}

export class LocalStage {
  private readonly strips: Strip[] = [];
  private readonly clocks = new Map<string, Clock>();
  private readonly clips = new Map<string, Clip>();
  private readonly picked: string[] = [];
  private readonly maxCutoff: number;
  private tick = 0;
  private disposed = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly bus: AudioNode,
    private readonly resolve: (clip: string) => Promise<AudioBuffer | null>,
    private readonly refresh?: () => void,
  ) {
    this.maxCutoff = Math.min(20000, ctx.sampleRate * 0.49);
  }

  /** Declares the full audible set. Voices are only ever started from here. */
  update(heard: readonly Heard[], stopped?: ReadonlySet<string>): void {
    if (this.disposed) return;
    if (this.ctx.state === 'closed') {
      this.stop();
      return;
    }
    const now = this.ctx.currentTime;
    const at = now + LEAD;
    this.tick++;
    for (const s of this.strips) if (now >= s.stopAt + MARGIN) this.release(s);

    this.picked.length = 0;
    for (const h of heard) {
      if (this.picked.length === MAX_LIVE) break;
      if (!isFiniteHeard(h) || this.picked.includes(h.id)) continue;
      this.picked.push(h.id);
      const clip = this.clips.get(h.clip);
      if (clip) clip.tick = this.tick;
      const strip = this.find(h, at) ?? this.spawn(h, now, at);
      if (strip) this.steer(strip, h, at);
    }
    for (const s of this.strips) {
      if (s.tick === this.tick) continue;
      if (stopped?.has(s.id)) this.windDown(s, at);
      else this.retire(s, at);
    }
    this.prune(now);
  }

  /** Fades everything out. A later update() may start voices again. */
  stop(): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const closed = this.ctx.state === 'closed';
    this.tick++;
    for (const s of this.strips) {
      if (closed) this.release(s);
      else this.retire(s, now + LEAD);
    }
    this.prune(now);
  }

  /** Terminal stop(). Fading strips disconnect themselves through onended. */
  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.strips.length = 0;
    this.clips.clear();
    this.clocks.clear();
  }

  /** Finds a live voice, or a fading one early enough to be revived. */
  private find(h: Heard, at: number): Strip | null {
    for (const s of this.strips) {
      if (s.source && s.id === h.id && s.clip === h.clip && at < s.stopAt - MARGIN) return s;
    }
    return null;
  }

  private spawn(h: Heard, now: number, at: number): Strip | null {
    const buffer = this.acquire(h.clip, now);
    if (!buffer) return null;
    const strip = this.vacantStrip();
    if (!strip) return null; // every strip is still fading; retried next update

    const clock = this.recall(h, buffer.duration, at);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = clock.rate;
    source.onended = strip.ended;

    strip.source = source;
    strip.clock = clock;
    strip.id = h.id;
    strip.clip = h.clip;
    strip.stopAt = FOREVER;
    strip.level = 0;
    strip.side = panOf(h);
    strip.cutoff = clamp(h.cutoff, 20, this.maxCutoff);
    strip.gain.gain.setValueAtTime(0, at);
    strip.pan.pan.setValueAtTime(strip.side, at);
    strip.filter.frequency.setValueAtTime(strip.cutoff, at);
    source.connect(strip.gain);
    strip.pan.connect(this.bus);
    source.start(at, clock.pos);
    return strip;
  }

  private steer(s: Strip, h: Heard, at: number): void {
    const { source, clock } = s;
    if (!source || !clock) return;
    s.tick = this.tick;
    if (s.stopAt !== FOREVER) {
      s.stopAt = FOREVER;
      source.stop(FOREVER); // the last stop() call wins, so this revokes the retirement
    }
    s.level = glide(s.gain.gain, s.level, clamp(h.gain, 0, MAX_GAIN), 1e-5, at);
    s.side = glide(s.pan.pan, s.side, panOf(h), 1e-4, at);
    s.cutoff = glide(s.filter.frequency, s.cutoff, clamp(h.cutoff, 20, this.maxCutoff), 0.5, at);
    const rate = rateOf(h);
    if (Math.abs(rate - clock.target) > 1e-5) {
      seek(clock, at);
      clock.target = rate;
      source.playbackRate.setTargetAtTime(rate, at, GLIDE);
    }
  }

  private retire(s: Strip, at: number): void {
    if (!s.source || !s.clock || s.stopAt !== FOREVER) return;
    this.remember(s.clock);
    s.level = 0;
    s.stopAt = at + TAIL;
    s.gain.gain.setTargetAtTime(0, at, FADE);
    s.source.stop(s.stopAt);
  }

  /** The thing itself has stopped: it slows and dies instead of being cut. */
  private windDown(s: Strip, at: number): void {
    if (!s.source || !s.clock || s.stopAt !== FOREVER) return;
    seek(s.clock, at);
    s.clock.target *= SPIN_RATE;
    this.remember(s.clock);
    s.level = 0;
    s.stopAt = at + SPIN_TAIL;
    s.gain.gain.setTargetAtTime(0, at, SPIN);
    s.source.playbackRate.setTargetAtTime(s.clock.target, at, SPIN);
    s.source.stop(s.stopAt);
  }

  /** Idempotent: reached from onended, or from update() if that event was lost. */
  private release(s: Strip): void {
    const source = s.source;
    if (!source) return;
    s.source = null;
    s.clock = null;
    s.stopAt = FOREVER;
    source.onended = null;
    source.disconnect();
    s.pan.disconnect();
  }

  private vacantStrip(): Strip | null {
    for (const s of this.strips) if (!s.source) return s;
    if (this.strips.length >= MAX_STRIPS) return null;
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const pan = this.ctx.createStereoPanner();
    gain.gain.value = 0;
    filter.type = 'lowpass';
    filter.Q.value = -3.0103; // dB; Butterworth, no resonant peak
    gain.connect(filter);
    filter.connect(pan);
    const strip: Strip = {
      gain,
      filter,
      pan,
      ended: () => this.release(strip),
      source: null,
      clock: null,
      id: '',
      clip: '',
      tick: 0,
      stopAt: FOREVER,
      level: 0,
      side: 0,
      cutoff: 0,
    };
    this.strips.push(strip);
    return strip;
  }

  /** Returns the loop's clock moved to `at`, or a new one at its seeded phase. */
  private recall(h: Heard, duration: number, at: number): Clock {
    const key = `${h.id.length}:${h.id}${h.clip}`;
    let clock = this.clocks.get(key);
    if (clock) {
      seek(clock, at);
      clock.duration = duration;
      clock.pos %= duration;
    } else {
      clock = { key, duration, pos: seededUnit(key) * duration, at, rate: 1, target: 1 };
    }
    clock.rate = clock.target = rateOf(h);
    this.remember(clock);
    return clock;
  }

  private remember(clock: Clock): void {
    this.clocks.delete(clock.key);
    this.clocks.set(clock.key, clock);
    if (this.clocks.size <= MAX_CLOCKS) return;
    for (const oldest of this.clocks.keys()) {
      this.clocks.delete(oldest);
      break;
    }
  }

  private acquire(name: string, now: number): AudioBuffer | null {
    let clip = this.clips.get(name);
    if (!clip) {
      if (this.clips.size >= MAX_CLIPS) return null;
      clip = { name, buffer: null, pending: false, retryAt: now, tick: this.tick };
      this.clips.set(name, clip);
    }
    if (!clip.buffer && !clip.pending && now >= clip.retryAt) this.request(clip);
    return clip.buffer;
  }

  private request(clip: Clip): void {
    clip.pending = true;
    // The executor turns a synchronous throw from resolve() into a rejection.
    new Promise<AudioBuffer | null>((ok) => ok(this.resolve(clip.name))).then(
      (buffer) => this.settle(clip, buffer),
      () => this.settle(clip, null),
    );
  }

  /** Only records the result; it never starts sound, so late decodes are harmless. */
  private settle(clip: Clip, buffer: AudioBuffer | null): void {
    if (this.clips.get(clip.name) !== clip) return;
    clip.pending = false;
    if (!buffer || !(buffer.duration > 0)) clip.retryAt = this.ctx.currentTime + RETRY;
    else if (clip.tick === this.tick) {
      clip.buffer = buffer;
      this.refresh?.();
    } else this.clips.delete(clip.name);
  }

  /** Drops unwanted buffers; keeps in-flight requests and failure cooldowns. */
  private prune(now: number): void {
    for (const c of this.clips.values()) {
      if (c.tick === this.tick || c.pending) continue;
      if (c.buffer || now >= c.retryAt) this.clips.delete(c.name);
    }
  }
}
