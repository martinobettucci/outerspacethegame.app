/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { PROGRAM_COUNT, programSources } from '@atg/shared';
import type { Cue, Mood } from './cueDirector';
import type { SoundLibrary } from './soundLibrary';
import { PassagePlayer } from './passagePlayer';
import { CueBag } from './cueBag';

/** Order complete recorded passages, then vary handover, dynamics and
 * the space left for ambience. The simulation owns none of this time. */
export class Score {
  private readonly deck: PassagePlayer;
  private generation = 0;
  private mood: Mood = 'idle';
  private energy = 0;
  private next?: ReturnType<Score['prepare']>;
  private failed = 0;
  private playing = false;
  private disposed = false;
  constructor(
    ctx: AudioContext,
    bus: AudioNode,
    private library: SoundLibrary,
    private bag: CueBag,
    private bed: (level: number, seconds: number) => void,
  ) {
    this.deck = new PassagePlayer(ctx, bus, (t) => {
      if (t === this.generation) void this.advance(t);
    });
  }
  update(cue: Cue, enabled: boolean) {
    if (this.disposed) return;
    if (!enabled && this.mood === 'idle') {
      // A manual mute during a return fade must also cancel its tail.
      this.deck.stop();
      return;
    }
    const mood = enabled ? cue.mood : 'idle';
    this.energy = cue.energy;
    if (this.mood === mood) return;
    this.mood = mood;
    this.next = undefined;
    this.failed = 0;
    const gen = ++this.generation;
    if (mood === 'idle') {
      if (enabled && this.playing) this.deck.fadeOut(1.6);
      else this.deck.stop();
      this.playing = false;
      this.bed(1, enabled ? 1.5 : 0);
    } else void this.advance(gen);
  }
  private prepare() {
    if (this.mood === 'idle') return;
    const pick = this.bag.pick('passage/' + this.mood, PROGRAM_COUNT, 'passage');
    const read = this.library.read(programSources(this.mood, pick.index));
    return { read, index: pick.index };
  }
  private async advance(token: number) {
    const passage = this.next ?? this.prepare();
    this.next = undefined;
    if (!passage) return;
    const buffer = await passage.read;
    if (token !== this.generation || this.disposed || this.mood === 'idle') return;
    if (!buffer || buffer.duration < 2) {
      if (++this.failed < PROGRAM_COUNT) {
        void this.advance(token);
        return;
      }
      this.deck.fadeOut(0.7);
      this.playing = false;
      this.bed(1, 0.7);
      return;
    }
    this.failed = 0;
    const i = this.bag.pick('handover', 4, 'passage').index;
    const overlap = this.mood === 'battle' ? 0.55 + i * 0.19 : 1.15 + i * 0.36;
    const level = this.mood === 'release' ? 0.72 : 0.78 + this.energy * 0.19;
    // Leave the stingers and dialogue at centre, without running a second
    // tune over the first. Mechanical clocks never retime the recording.
    this.bed(0, overlap * 0.85);
    this.deck.transition(token, buffer, 0, buffer.duration, overlap, level * level);
    this.playing = true;
    this.next = this.prepare();
  }
  dispose() {
    this.generation++;
    this.disposed = true;
    this.next = undefined;
    this.deck.dispose();
  }
}
