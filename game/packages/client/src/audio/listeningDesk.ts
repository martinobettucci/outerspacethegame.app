/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */
import {
  AMBIENCE_MAX_VOICES,
  isActorSound,
  isSiteSound,
  machineSources,
  type MachineSound,
  type ActorSound,
  type BuildingKey,
  type Voice,
} from '@atg/shared';
import { aimMix, type LocalSound } from './aimMix';
import { LocalStage } from './localStage';
import { shipped } from './roomRack';
import type { SoundLibrary } from './soundLibrary';
import { CueDirector, type Cue, type Visible, type CueEvent } from './cueDirector';

export interface Emission extends LocalSound {
  clip: MachineSound;
  rate?: number;
  /** Highest frequency that reaches the listener, for a source behind something. */
  ceiling?: number;
}
/** A sound of the player's own, with whoever answers for it. Without a voice
 * it keeps only its mechanical sound. */
export interface Actor {
  actor: ActorSound;
  voice?: Voice | null;
}
type Frame = { points: readonly Emission[]; zoom: number; priority: number };
/** Scenes submit independent layers. The selected ship or a live action
 * close-up can cover a wide chart. An old cleanup only releases its own view. */
export class ListeningDesk {
  private frames = new Map<object, Frame>();
  private active?: Frame;
  private currents = new Set<string>();
  private stage?: LocalStage;
  private live = false;
  private actors = new Map<object, ReadonlyMap<string, Actor>>();
  ambience: BuildingKey[] = [];
  constructor(private changed: () => void) {}
  attach(ctx: AudioContext, bus: AudioNode, library: SoundLibrary) {
    this.stage = new LocalStage(
      ctx,
      bus,
      // A recording that is still ordered is never asked for: its thing is silent.
      (clip) => shipped(clip) ? library.read(machineSources(clip as MachineSound)) : Promise.resolve(null),
      () => this.render(),
    );
  }
  field(owner: object, points: readonly Emission[], zoom: number, priority = 0) {
    const value = { points, zoom, priority };
    this.frames.set(owner, value);
    this.focus();
  }
  /** This view is the one that the player listens to. */
  hears(owner: object) {
    return !!this.active && this.frames.get(owner) === this.active;
  }
  register(owner: object, cast: ReadonlyMap<string, Actor>) {
    this.actors.set(owner, cast);
  }
  clear(owner: object) {
    this.actors.delete(owner);
    if (this.frames.delete(owner)) this.focus();
  }
  identify(id?: string) {
    const source = this.active?.points.find((p) => p.id === id);
    const pan = source ? Math.max(-1, Math.min(1, source.x)) : 0;
    let known: Actor | undefined;
    if (id)
      for (const cast of this.actors.values()) {
        known = cast.get(id);
        if (known) break;
      }
    const actor = isActorSound(source?.clip) ? source.clip : known?.actor;
    return { actor, pan, voice: known?.voice };
  }
  private focus() {
    let next: Frame | undefined;
    for (const frame of this.frames.values()) if (!next || frame.priority >= next.priority) next = frame;
    if (next === this.active) return;
    this.active = next;
    const keys = new Set<BuildingKey>();
    for (const p of next?.points ?? []) if (isSiteSound(p.clip)) keys.add(p.clip);
    const nextKeys = [...keys].sort().slice(0, AMBIENCE_MAX_VOICES);
    if (nextKeys.join() !== this.ambience.join()) {
      this.ambience = nextKeys;
      this.changed();
    }
    this.render();
  }
  enable(play: boolean) {
    if (this.live === play) return;
    this.live = play;
    if (!play) {
      this.currents.clear();
      this.stage?.stop();
    } else this.render();
  }
  private render() {
    if (!this.live || !this.stage) return;
    const list = this.active?.points ?? [];
    const index = new Map(list.map((e) => [e.id, e]));
    const voices = aimMix(list, this.active?.zoom ?? 1, this.currents, AMBIENCE_MAX_VOICES);
    this.currents = new Set(voices.map((v) => v.id));
    this.stage.update(
      voices.map((v) => {
        const point = index.get(v.id)!;
        return { ...v, cutoff: Math.min(v.cutoff, point.ceiling ?? Infinity), clip: point.clip, rate: point.rate ?? 1 };
      }),
    );
  }
  dispose() {
    this.stage?.dispose();
    this.stage = undefined;
    this.frames.clear();
    this.actors.clear();
    this.active = undefined;
    this.live = false;
    this.ambience = [];
  }
}

/** Real-time deadlines are deliberately independent of the dev clock. */
export class ActionState {
  private director = new CueDirector();
  private views = new Map<object, Visible>();
  private timer?: ReturnType<typeof setTimeout>;
  now: Cue = { mood: 'idle', energy: 0, nextMs: null };
  constructor(private onSample: (event: Cue) => void) {}
  visible(owner: object, kind: Visible | null) {
    if (kind) this.views.set(owner, kind);
    else this.views.delete(owner);
    this.pulse();
  }
  pulse(order?: CueEvent) {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    if (order === 'reset') this.views.clear();
    const active = [...this.views.values()];
    const visible = active.includes('battle')
      ? 'battle'
      : active.includes('trade')
        ? 'trade'
        : active.includes('work')
          ? 'work'
          : 'idle';
    const now = performance.now();
    this.now = this.director.sample(now, visible, order);
    this.onSample(this.now);
    if (this.now.nextMs !== null)
      this.timer = setTimeout(() => this.pulse(), Math.max(1, Math.ceil(this.now.nextMs - now)));
  }
  dispose() {
    clearTimeout(this.timer);
    this.views.clear();
  }
}
