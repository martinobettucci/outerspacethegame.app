/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
import {
  AMBIENCE_MAX_VOICES,
  isActorSound,
  isSiteSound,
  machineSources,
  isRoomLoop,
  loopTrim,
  LOOP_LOUDNESS,
  type MachineSound,
  type ActorSound,
  type BuildingKey,
  type Voice,
} from '@atg/shared';
import { aimMix, type LocalSound } from './aimMix';
import { crossings, type Contact, type ContactSink } from './machineContacts';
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
type Frame = { owner: object; contacts: readonly Contact[]; points: readonly Emission[]; zoom: number; priority: number; inspecting: boolean };
/** The voices of one view as they are played, and how close the closest is. */
export function hearing(
  points: readonly Emission[],
  zoom: number,
  incumbents: ReadonlySet<string>,
  inspecting: boolean,
) {
  const sources = points.map((p) => ({ ...p, trim: loopTrim(p.clip) }));
  const index = new Map(sources.map((e) => [e.id, e]));
  const listen = inspecting ? 'inspect' : 'near';
  const mix = aimMix(sources, zoom, incumbents, AMBIENCE_MAX_VOICES, listen);
  // Measuring the parts of the building aimed at from its plot changes what is
  // heard of it, never how much: together its voices are at most as loud as
  // they would be, each at its own distance.
  let now = 0, there = 0;
  for (const v of mix) {
    const point = index.get(v.id)!;
    if (!point.from || isRoomLoop(point.clip)) continue;
    const power = 10 ** (LOOP_LOUDNESS[point.clip][0] / 10);
    const [own] = aimMix([{ ...point, from: undefined }], zoom, new Set(), 1, listen);
    now += v.gain ** 2 * power;
    there += (own?.gain ?? 0) ** 2 * power;
  }
  const held = now > there ? Math.sqrt(there / now) : 1;
  const voices = mix.map((v) => {
    const point = index.get(v.id)!;
    return { ...v, gain: point.from ? v.gain * held : v.gain,
      cutoff: Math.min(v.cutoff, point.ceiling ?? Infinity), clip: point.clip, rate: point.rate ?? 1 };
  });
  return { voices, near: voices.reduce((most, v) => Math.max(most, v.near), 0) };
}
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
  private close = 0;
  /** `nearby` tells how close the closest working thing is heard, 0 to 1. */
  constructor(
    private changed: () => void,
    private nearby: (near: number) => void = () => {},
    private strikes?: ContactSink,
  ) {}
  attach(ctx: AudioContext, bus: AudioNode, library: SoundLibrary) {
    this.stage = new LocalStage(
      ctx,
      bus,
      // A recording that is still ordered is never asked for: its thing is silent.
      (clip) => shipped(clip) ? library.read(machineSources(clip as MachineSound)) : Promise.resolve(null),
      () => this.render(),
    );
  }
  field(owner: object, points: readonly Emission[], zoom: number, priority = 0, inspecting = false,
    contacts: readonly Contact[] = []) {
    const visible = contacts.filter(p => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.power > 0);
    const value = { owner, points, zoom, priority, inspecting, contacts: visible };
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
    const prior = this.active;
    this.active = next;
    if (this.live && this.strikes) {
      const same = prior?.owner === next?.owner;
      if (!same && prior) this.strikes.stop();
      if (next?.contacts.length)
        crossings(this.strikes, same && prior ? prior.contacts : [], next.contacts, next.zoom, next.inspecting);
    }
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
      this.strikes?.stop();
      this.tell(0);
    } else {
      const active = this.active;
      if (active && this.strikes) crossings(this.strikes, [], active.contacts, active.zoom, active.inspecting);
      this.render();
    }
  }
  private render() {
    if (!this.live || !this.stage) return;
    const list = this.active?.points ?? [];
    const { voices, near } = hearing(list, this.active?.zoom ?? 1, this.currents, !!this.active?.inspecting);
    this.currents = new Set(voices.map((v) => v.id));
    // A thing that has stopped winds down; one that only left the picture fades.
    this.stage.update(voices, new Set(list.filter((p) => p.power <= 0 && p.motor === undefined).map((p) => p.id)));
    this.tell(near);
  }
  private tell(near: number) {
    if (Math.abs(near - this.close) < 0.01) return;
    this.close = near;
    this.nearby(near);
  }
  dispose() {
    this.strikes?.stop();
    this.stage?.dispose();
    this.stage = undefined;
    this.frames.clear();
    this.actors.clear();
    this.active = undefined;
    this.live = false;
    this.ambience = [];
    this.close = 0;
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
