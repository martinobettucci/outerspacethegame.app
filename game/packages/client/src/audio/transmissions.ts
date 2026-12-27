/** @spec docs/BACKLOG.md#O1-55 | docs/AUDIO_PLAN.md §11 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-37 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §9–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/MANUAL_PLAN.md §10/10.1 */
import { EXCHANGE_CUES, type RecordedCue } from '@atg/shared';
import type { CueBag } from './cueBag';
import type { SoundLibrary } from './soundLibrary';

type Family = RecordedCue['family'];
interface Lane {
  version: number;
  family?: Family;
  active?: { source: AudioBufferSourceNode; gain: GainNode; family: Family };
  until: number;
  readyAt?: number;
}

/** One speaker across orders and TV. A second lane carries short Exchange
 * mechanisms. Neither lane keeps a queue or replays work after a mute. */
export class Transmissions {
  private speech: Lane = { version: 0, until: 0 };
  private desk: Lane = { version: 0, until: 0 };
  private next = new Map<string, number>();
  private orderUntil = 0;

  constructor(
    private ctx: AudioContext,
    private bus: GainNode,
    private books: SoundLibrary,
    private bag: CueBag,
    private duck: (seconds: number) => void,
  ) {}

  async play(cue: RecordedCue, pan = 0) {
    const at = this.ctx.currentTime;
    if (this.ctx.state !== 'running') return;
    const lane = cue.family === 'exchange' ? this.desk : this.speech;
    const receipt = cue.family === 'radio' && cue.occasion === 'accept';
    if (cue.family === 'exchange') {
      if (at < (this.next.get(cue.effect) ?? 0)) return;
      this.next.set(cue.effect, at + EXCHANGE_CUES[cue.effect].gapMs / 1000);
    } else {
      if (!receipt && at < this.orderUntil) return;
      if (cue.family === 'radio' && !receipt && at < lane.until) return;
      if (receipt) this.orderUntil = Math.max(this.orderUntil, at + 0.55);
      lane.until = Math.max(lane.until, at + 0.35);
    }

    const version = ++lane.version;
    lane.family = cue.family;
    const take = await this.books.readTake(cue, this.bag);
    const now = this.ctx.currentTime;
    // The receiver can spend the first part of its ident drawing glass.
    const expiry = cue.family === 'relay' ? 1.55 : 0.55;
    if (!take || version !== lane.version || now - at > expiry || this.ctx.state !== 'running') return;

    this.fade(lane);
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    const stereo = this.ctx.createStereoPanner();
    stereo.pan.value = Number.isFinite(pan) ? Math.min(0.35, Math.max(-0.35, pan)) : 0;
    source.buffer = take.buffer;
    source.playbackRate.value = take.rate;
    gain.gain.value = take.level;
    source.connect(gain).connect(stereo).connect(this.bus);
    source.onended = () => {
      if (lane.active?.source === source) lane.active = undefined;
      source.disconnect();
      gain.disconnect();
      stereo.disconnect();
    };
    lane.active = { source, gain, family: cue.family };
    const start = Math.max(now, lane.readyAt ?? 0) + take.offsetMs / 1000;
    const end = start + take.buffer.duration / take.rate;
    if (lane === this.speech) {
      lane.until = end + take.gapMs / 1000;
      if (receipt) this.orderUntil = lane.until;
      this.duck(end - now);
    }
    source.start(start);
  }

  private fade(lane: Lane) {
    const voice = lane.active;
    if (!voice) return;
    lane.active = undefined;
    const now = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(0, now, 0.007);
    voice.source.stop(now + 0.035);
    lane.readyAt = now + 0.065;
  }

  /** A folded receiver must never cancel an order or its pending decode, nor
   * the Exchange. `speech` is every spoken line. */
  stop(owner?: 'radio' | 'set' | 'desk' | 'speech') {
    const matches = (family?: Family) =>
      !owner || (owner === 'radio' ? family === 'radio'
        : owner === 'speech' ? family !== 'exchange'
        : family === (owner === 'set' ? 'relay' : 'exchange'));
    for (const lane of [this.speech, this.desk]) {
      if (matches(lane.family)) {
        lane.version++;
        lane.family = undefined;
        lane.until = 0;
      }
      if (lane.active && matches(lane.active.family)) {
        this.fade(lane);
        if (lane === this.speech) this.duck(0);
      }
    }
    if (!owner || owner === 'radio' || owner === 'speech') this.orderUntil = 0;
    if (!owner || owner === 'desk') this.next.clear();
  }
}
