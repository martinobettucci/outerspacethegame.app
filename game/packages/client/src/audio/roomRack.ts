/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §§4, 12 | docs/ASSET_PIPELINE.md §10.17 | docs/DAT.md §14.96 */
import { fileSources, ROOM_HIT_VOICES, ROOM_HITS, type RoomHit } from '@atg/shared';
import type { CueBag } from './cueBag';
import type { SoundLibrary } from './soundLibrary';

/** Recordings of the rooms that the build found, both codecs present. A sound that is only ordered is not in it. */
declare const __ROOM_SOUNDS__: readonly string[] | undefined;
const found: ReadonlySet<string> = new Set(typeof __ROOM_SOUNDS__ === 'undefined' ? [] : __ROOM_SOUNDS__);
/** Every other family of the catalogue is complete. */
export const shipped = (file: string) => !file.startsWith('room/') || found.has(file);

/** Side, level and dullness of a short sound where it happens. */
export interface Struck { pan: number; level: number; ceiling: number }

/** Short contacts in every view, on the Machines fader. They have their own
 * limit, so that a crowd never takes the place of a key of the console. */
export class RoomRack {
  private last = new Map<string, number>();
  private voices = new Map<AudioBufferSourceNode, { trim: GainNode; side: StereoPannerNode; file: string; owner: string }>();
  private visit = 0;
  /** Few and short: kept here, so that the long loops which fill the library
   * never push out a contact between its preparation and its strike. */
  private held = new Map<string, Promise<AudioBuffer | null>>();
  constructor(
    private ctx: AudioContext,
    private bus: AudioNode,
    private library: Pick<SoundLibrary, 'read'>,
    private bag: CueBag,
    private ready: (file: string) => boolean = shipped,
  ) {}
  private take(file: string) {
    let kept = this.held.get(file);
    if (!kept) {
      const read = kept = this.library.read(fileSources(file));
      this.held.set(file, read);
      // A failed reading is asked for again at the next need.
      void read.then(buffer => { if (!buffer && this.held.get(file) === read) this.held.delete(file); });
    }
    return kept;
  }
  /** Reads the recordings before the first of them is due. */
  prime(wanted: readonly RoomHit[]) {
    for (const hit of wanted) for (const file of ROOM_HITS[hit].files) if (this.ready(file)) void this.take(file);
  }
  async play(hit: RoomHit, { pan, level, ceiling }: Struck, owner: string = hit) {
    const { files, gain, gapMs } = ROOM_HITS[hit], takes = files.filter(this.ready), due = this.ctx.currentTime;
    if (!takes.length || !(level > 0.01) || this.ctx.state !== 'running') return;
    if (due - (this.last.get(owner) ?? -Infinity) < gapMs / 1000 || this.voices.size >= ROOM_HIT_VOICES) return;
    this.last.set(owner, due);
    if (this.last.size > 64)
      for (const [id, at] of this.last) if (due - at > 1) this.last.delete(id);
    const visit = this.visit, take = this.bag.pick('room/' + hit, takes.length, 'machine', 1);
    const buffer = await this.take(takes[take.index]!);
    // A sound that comes after its picture is worse than none.
    if (!buffer || visit !== this.visit || this.ctx.state !== 'running' || this.ctx.currentTime - due > 0.12 || this.voices.size >= ROOM_HIT_VOICES) return;
    const source = this.ctx.createBufferSource(), trim = this.ctx.createGain(), veil = this.ctx.createBiquadFilter(), side = this.ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = take.rate;
    trim.gain.value = gain * Math.min(1, level) * take.level;
    veil.type = 'lowpass';
    veil.Q.value = -3.0103;
    veil.frequency.value = Math.min(ceiling, this.ctx.sampleRate * 0.49);
    side.pan.value = Math.min(1, Math.max(-1, pan));
    source.connect(trim).connect(veil).connect(side).connect(this.bus);
    this.voices.set(source, { trim, side, file: takes[take.index]!, owner });
    source.onended = () => {
      this.voices.delete(source);
      for (const n of [source, trim, veil, side]) n.disconnect();
    };
    source.start();
  }
  /** Everything fades within a few hundredths of a second, and nothing on its way is played. */
  stop() {
    this.visit++;
    this.last.clear();
    const now = this.ctx.currentTime;
    for (const [source, { trim }] of this.voices) {
      trim.gain.setTargetAtTime(0, now, 0.012);
      source.stop(now + 0.07);
    }
  }
}
