/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §3/5/10.99 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { CueBag } from './cueBag';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
import { AUDIO_EFFECTS, ALL_EFFECT_KEYS, effectSources, type EffectKey } from '@atg/shared';

interface Signal {
  key: EffectKey;
  pan: number;
}
const channel = 'atg-instrument-sound';
/** No data or game order crosses this boundary. */
export function sound(key: EffectKey, pan = 0) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent<Signal>(channel, { detail: { key, pan } }));
}

export function hearSignals(play: (key: EffectKey, pan: number) => void) {
  const receive = (e: Event) => {
    const detail = (e as CustomEvent<Signal>).detail;
    if (detail && Object.hasOwn(AUDIO_EFFECTS, detail.key)) play(detail.key, detail.pan);
  };
  window.addEventListener(channel, receive);
  return () => window.removeEventListener(channel, receive);
}

/** @spec docs/BACKLOG.md#O3-16 | docs/DAT.md §14.186
 * The table of exchange repeats a sign of presence, and sounds its own orders.
 * Translate a **settled** command, never an optimistic button press.
 * A GET error during polling cannot trigger a refusal cue. */
export function orderCue(path: string, ok: boolean): EffectKey | null {
  if (/^\/(auth|test)(\/|$)/.test(path) || /\/(read|seen|preview|quote|estimate|table)$/.test(path)) return null;
  if (!ok) return 'reject';
  if (/\/(land|dock-crusader|warehouse)$/.test(path)) return 'dock';
  if (/\/(move|undock|undock-crusader|send-probe|probes\/send|jump)$/.test(path)) return 'thrust';
  if (/\/(build|build-ship|units|repair|levelup|fabricate|install|colonize)$/.test(path)) return 'assembly';
  return 'accept';
}

/** Bound lifecycle for discrete one-shots. Decoding is shared between
 * successive uses, with one alternative codec and no network retry loop. */
export class EffectRack {
  private buffers = new Map<EffectKey, Promise<AudioBuffer | null>>();
  private starts = new Map<EffectKey, number>();
  private voices = new Set<AudioBufferSourceNode>();
  private disposal = new AbortController();
  private generation = 0;
  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private bag = new CueBag(Date.now()),
  ) {}

  async prime() {
    const keys = ALL_EFFECT_KEYS.slice();
    const load = async () => {
      while (keys.length && !this.disposal.signal.aborted) {
        const key = keys.shift()!;
        await this.read(key);
      }
    };
    await Promise.all([load(), load(), load()]);
  }

  private read(key: EffectKey) {
    const ready = this.buffers.get(key);
    if (ready) return ready;
    const pending = this.decode(key);
    this.buffers.set(key, pending);
    return pending;
  }

  private async decode(key: EffectKey) {
    for (const src of effectSources(key)) {
      if (this.disposal.signal.aborted) return null;
      try {
        const res = await fetch(src, { signal: this.disposal.signal });
        if (res.ok) return await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        // An unsupported codec may throw during either read or decode.
      }
    }
    return null;
  }

  async play(key: EffectKey, pan = 0) {
    const stamp = this.ctx.currentTime;
    const { gain, gapMs } = AUDIO_EFFECTS[key];
    if (stamp - (this.starts.get(key) ?? -Infinity) < gapMs / 1000) return;
    this.starts.set(key, stamp);
    const generation = this.generation;
    const data = await this.read(key);
    if (
      !data ||
      this.disposal.signal.aborted ||
      this.ctx.state !== 'running' ||
      generation !== this.generation ||
      this.starts.get(key) !== stamp ||
      this.ctx.currentTime - stamp > 0.25 ||
      this.voices.size >= 8
    )
      return;
    const source = this.ctx.createBufferSource();
    source.buffer = data;
    const trim = this.ctx.createGain();
    const variation = this.bag.pick(
      'fx/' + key,
      1,
      ['salvo', 'strike', 'rupture'].includes(key) ? 'weapon' : 'button',
      0.94,
    );
    if (source.playbackRate) source.playbackRate.value = variation.rate;
    trim.gain.value = (gain * variation.level) / Math.sqrt(1 + 0.26 * this.voices.size);
    source.connect(trim);
    const stereo =
      pan && Number.isFinite(pan) && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (stereo) {
      stereo.pan.value = Math.max(-0.72, Math.min(0.72, pan));
      trim.connect(stereo).connect(this.bus);
    } else trim.connect(this.bus);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      trim.disconnect();
      stereo?.disconnect();
      source.disconnect();
    };
    source.start(this.ctx.currentTime + variation.offsetMs / 1000);
  }

  stop() {
    this.generation++;
    this.voices.forEach((source) => source.stop());
    this.voices.clear();
  }

  dispose() {
    this.disposal.abort();
    this.stop();
    this.buffers.clear();
  }
}
