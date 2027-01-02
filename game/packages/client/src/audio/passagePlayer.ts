/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
// PassagePlayer.ts
const LEAD = 0.01; // s: scheduling headroom ahead of currentTime
const DECLICK = 0.008; // s: shortest fade on audible material; keep < LEAD (voice bound)
const HANDOFF = 0.03; // s: how far ahead of the natural fade-out onAdvance is cued
const MAX_TAILS = 3; // full-length fade-outs allowed besides the current voice
const STEPS = 8; // linear segments per quarter-sine fade

interface Point {
  readonly time: number;
  readonly value: number;
}

interface Voice {
  readonly token: number;
  readonly source: AudioBufferSourceNode;
  readonly cue: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly start: number;
  points: Point[]; // mirror of the gain automation, so any instant can be evaluated
  fadeAt: number;
  end: number;
  advanced: boolean;
}

function rampTo(v: Voice, value: number, time: number): void {
  v.points.push({ time, value });
  v.gain.gain.linearRampToValueAtTime(value, time);
}

function addFade(v: Voice, peak: number, at: number, seconds: number, rising: boolean): void {
  for (let i = 1; i <= STEPS; i++) {
    const phase = (rising ? i : STEPS - i) / STEPS;
    rampTo(v, peak * Math.sin((phase * Math.PI) / 2), at + (seconds * i) / STEPS);
  }
}

function levelAt(points: readonly Point[], time: number): number {
  let prev: Point | undefined;
  for (const p of points) {
    if (p.time >= time) {
      if (!prev) return p.value;
      return prev.value + ((p.value - prev.value) * (time - prev.time)) / (p.time - prev.time);
    }
    prev = p;
  }
  return prev?.value ?? 0;
}

/**
 * Hands over between finite excerpts with equal-power crossfades.
 * The caller owns the context and bus; the bus must reach the destination, and
 * should stay connected ~20 ms after stop()/dispose() so the final fade completes.
 * `energy` is relative power: peak gain is sqrt(energy).
 */
export class PassagePlayer {
  private readonly voices = new Set<Voice>();
  private readonly silence: AudioBuffer;
  private current: Voice | null = null;
  private disposed = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly bus: AudioNode,
    private readonly onAdvance: (token: number) => void,
  ) {
    this.silence = ctx.createBuffer(1, 128, ctx.sampleRate);
    ctx.addEventListener('statechange', this.onStateChange);
  }

  /** Throws RangeError on an empty or non-finite excerpt, leaving playback untouched. */
  transition(
    token: number,
    buffer: AudioBuffer,
    startSeconds: number,
    lengthSeconds: number,
    overlapSeconds: number,
    energy: number,
  ): void {
    if (this.disposed || this.ctx.state === 'closed') return;
    const length = Math.min(lengthSeconds, buffer.duration - startSeconds);
    const finite = [startSeconds, lengthSeconds, overlapSeconds, energy].every(Number.isFinite);
    if (!finite || startSeconds < 0 || !(length > 0)) {
      throw new RangeError('PassagePlayer: empty or invalid excerpt');
    }

    const now = this.ctx.currentTime;
    const fade = Math.min(Math.max(overlapSeconds, DECLICK), length / 2);
    const peak = Math.sqrt(Math.min(1, Math.max(0, energy)));
    const next = this.createVoice(token, buffer, startSeconds, length, now + LEAD, fade, peak);

    // Newest first: keep a few musical tails and quickly fade anything older.
    let tails = 0;
    for (const v of [...this.voices].reverse()) {
      this.retire(v, now, tails < MAX_TAILS ? Math.max(fade, DECLICK) : DECLICK);
      if (this.voices.has(v)) tails++;
    }
    this.voices.add(next);
    this.current = next;
  }

  /** Cancels pending starts and callbacks now; audible voices get a short declick fade. */
  fadeOut(seconds: number): void {
    this.current = null;
    for (const voice of this.voices) this.retire(voice, this.ctx.currentTime, Math.max(DECLICK, seconds));
  }

  stop(): void {
    this.current = null;
    const now = this.ctx.currentTime;
    for (const v of this.voices) this.retire(v, now, DECLICK);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.detachIfIdle();
  }

  private createVoice(
    token: number,
    buffer: AudioBuffer,
    offset: number,
    length: number,
    start: number,
    fade: number,
    peak: number,
  ): Voice {
    const gain = this.ctx.createGain();
    const source = this.ctx.createBufferSource();
    const cue = this.ctx.createBufferSource();
    source.buffer = buffer;
    cue.buffer = this.silence;
    cue.loop = true;

    const end = start + length;
    const fadeAt = Math.max(start + fade, end - fade);
    const voice: Voice = {
      token,
      source,
      cue,
      gain,
      start,
      fadeAt,
      end,
      points: [{ time: start, value: 0 }],
      advanced: false,
    };
    gain.gain.setValueAtTime(0, start);
    addFade(voice, peak, start, fade, true);
    rampTo(voice, peak, fadeAt);
    addFade(voice, peak, fadeAt, end - fadeAt, false);

    gain.connect(this.bus);
    source.connect(gain);
    cue.connect(gain); // some engines only fire `ended` on nodes that are rendered
    cue.onended = () => this.advance(voice);
    source.onended = () => this.finish(voice);
    source.start(start, offset, length);
    cue.start(start);
    cue.stop(Math.max(start + length / 4, fadeAt - HANDOFF));
    return voice;
  }

  private advance(v: Voice): void {
    this.disarm(v);
    if (v !== this.current || v.advanced) return;
    v.advanced = true;
    this.onAdvance(v.token);
  }

  private finish(v: Voice): void {
    // For tiny excerpts both `ended` events may share a render quantum, in any order.
    const due = v === this.current && !v.advanced;
    if (v === this.current) this.current = null;
    this.release(v);
    if (due) this.onAdvance(v.token);
  }

  private retire(v: Voice, now: number, fade: number): void {
    this.disarm(v);
    // Not rendering, not yet audible, or already over: no fade is needed.
    if (this.ctx.state !== 'running' || now <= v.start || now >= v.end) {
      this.release(v);
      return;
    }
    const at = now + LEAD;
    const end = Math.min(v.end, at + fade);
    if (at >= v.fadeAt && end >= v.end) return; // already fading out soon enough

    // Re-adding a ramp to the interpolated value retraces the cancelled segment
    // exactly, without relying on cancelAndHoldAtTime.
    const level = levelAt(v.points, at);
    v.gain.gain.cancelScheduledValues(at);
    v.points = v.points.filter((p) => p.time < at);
    rampTo(v, level, at);
    addFade(v, level, at, end - at, false);
    v.fadeAt = at;
    v.end = end;
    v.source.stop(end);
  }

  private disarm(v: Voice): void {
    v.cue.onended = null;
    v.cue.stop();
    v.cue.disconnect();
  }

  private release(v: Voice): void {
    if (!this.voices.delete(v)) return;
    this.disarm(v);
    v.source.onended = null;
    v.source.stop();
    v.source.disconnect();
    v.gain.disconnect();
    this.detachIfIdle();
  }

  // A halted context fires no `ended` events, so drop fading voices here.
  private readonly onStateChange = (): void => {
    if (this.ctx.state === 'running') return;
    if (this.ctx.state === 'closed') this.current = null;
    for (const v of this.voices) if (v !== this.current) this.release(v);
  };

  private detachIfIdle(): void {
    if (this.disposed && this.voices.size === 0) {
      this.ctx.removeEventListener('statechange', this.onStateChange);
    }
  }
}
