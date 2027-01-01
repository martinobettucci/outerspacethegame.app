/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-55 | docs/AUDIO_PLAN.md §11 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §5/14 | docs/DESIGN_SYSTEM_APP.md §13/14.143 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { SkyPlayer } from './skyPlayer';
import { CueBag } from './cueBag';
import { ActionState, ListeningDesk } from './listeningDesk';
import { Score } from './score';
import { SoundLibrary } from './soundLibrary';
import { Transmissions } from './transmissions';
import { ResponseRack } from './responses';
import type { CueEvent, Mood } from './cueDirector';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/**
 * @spec Implements docs/BACKLOG.md §P0.3-audio “A — Audio layer”; docs/AUDIO_PLAN.md
 * §4 (mix buses, background volume, ambience summing, one-shot selection),
 * §5 (autoplay-gesture gate, mute, localStorage persistence); docs/DAT.md §2
 * “Audio subsystem”; docs/DESIGN_SYSTEM_APP.md §13. The building/unit/context→clip
 * mapping and default levels come from @atg/shared (anti-drift); this file owns
 * only the runtime Web Audio graph and the state machine.
 *
 * Testability: the state machine (bgm context, ambience set, last selection,
 * prefs) is independent of the audio nodes. When no AudioContext exists
 * (jsdom / SSR) the manager runs SILENT but still tracks state, so unit tests
 * and the E2E `window.__atgAudio` hook work without real playback.
 */
import {
  AUDIO_BUS_DEFAULTS,
  AUDIO_CROSSFADE_MS,
  AUDIO_PREFS_KEY,
  isActorSound,
  isNewsChannel,
  isRadioActor,
  isNpcRole,
  isVoice,
  speakerVoice,
  type Voice,
  type VoiceLanguage,
  EXCHANGE_CUES,
  type ExchangeCue,
  type ActorSound,
  AMBIENCE_MAX_VOICES,
  bgmSources,
  defaultAudioPrefs,
  type AudioBus,
  type AudioPrefs,
  type BgmContext,
  type BuildingKey,
  type SelectableKey,
  type ListeningSpace,
  type SkyWorld,
  ENVIRONMENT_TRIM,
  NEARNESS,
  environmentSources,
} from '@atg/shared';

import type { EffectKey, RoomHit } from '@atg/shared';
import { EffectRack } from './effects';
import { RoomRack, type Struck } from './roomRack';

type AudioContextCtor = typeof AudioContext;
type TuningCue = 'power' | 'detent' | 'latch' | 'hail';

export interface AudioSnapshot {
  prefs: AudioPrefs;
  mood: Mood;
  bgm: BgmContext | null;
  ambience: BuildingKey[];
  lastSelection: SelectableKey | null;
  ready: boolean; // AudioContext resumed after a user gesture
  /** What the player cannot hear: everything, the machines, the ambiences or both. */
  silent: 'all' | 'machines' | 'ambience' | 'both' | null;
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Pick the first source the browser can play (ogg preferred, mp3 fallback). */
function pickSource(sources: string[]): string {
  const fallback = sources[sources.length - 1] ?? sources[0] ?? '';
  if (typeof document === 'undefined') return sources[0] ?? fallback;
  const probe = document.createElement('audio');
  for (const src of sources) {
    const type = src.endsWith('.ogg') ? 'audio/ogg' : 'audio/mpeg';
    if (probe.canPlayType(type)) return src;
  }
  return fallback;
}

interface Loop {
  el: HTMLAudioElement;
  src: MediaElementAudioSourceNode;
  gain: GainNode;
}

export class AudioManager {
  private prefs: AudioPrefs;
  private bgm: BgmContext | null = null;
  private lastSelection: SelectableKey | null = null;

  private ctxCtor: AudioContextCtor | null;
  private ctx: AudioContext | null = null;
  private rack: EffectRack | null = null;
  private tuning?: EffectRack;
  private things?: RoomRack;
  private trading = false;
  private tuneToken = 0;
  private transmissions?: Transmissions;
  private language: VoiceLanguage = 'en';

  /** Only a deliberate opening or preset change carries a channel number.
   * Close, quiet mode and unmount revoke even an in-flight station decode. */
  tune(key: TuningCue | null, channel?: number) {
    if (!key || channel !== undefined) {
      this.tuneToken++;
      this.tuning?.stop();
      this.transmissions?.stop('set');
    }
    if (!key || !this.audible('sfx')) return;
    if (channel !== undefined && (!this.ctx || this.ctx.state === 'suspended')) {
      // The receiver captures N before the global gesture handler can see it.
      const token = this.tuneToken;
      void this.resume().then(() => {
        if (token === this.tuneToken) this.playTuning(key, channel);
      });
      return;
    }
    this.playTuning(key, channel);
  }

  private playTuning(key: TuningCue, channel?: number) {
    if (
      !this.ctx || !this.buses.sfx || !this.audible('sfx') ||
      this.ctx.state !== 'running' || this.ctx.currentTime < this.urgentUntil
    ) return;
    this.tuning ??= new EffectRack(this.ctx, this.buses.sfx, this.seed);
    void this.tuning.play(key, 0.16);
    if (channel !== undefined && isNewsChannel(channel)) {
      void this.transmissions?.play({ family: 'relay', channel, language: this.language });
    }
  }

  /** The Exchange station owns its sounds from its opening to its closing. */
  openExchange() {
    this.trading = true;
    this.exchange('ticker');
  }

  closeExchange() {
    this.trading = false;
    this.transmissions?.stop('desk');
  }

  /** Silent once the station is closed. Load and delivery require a settled server receipt. */
  exchange(effect: ExchangeCue) {
    if (
      !this.trading || !Object.hasOwn(EXCHANGE_CUES, effect) ||
      !this.ctx || !this.audible('sfx') || this.ctx.currentTime < this.urgentUntil
    ) return;
    void this.transmissions?.play({ family: 'exchange', effect });
  }

  private master: GainNode | null = null;
  private game: GainNode | null = null;
  private showing = false;
  private filmSources = new WeakMap<HTMLVideoElement, MediaElementAudioSourceNode>();

  /** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219
   * All game buses keep running behind a closed gain. The film alone goes
   * straight to the master, even on phones with no element volume control. */
  filmSound(video: HTMLVideoElement): () => void {
    this.showing = true;
    if (this.game) this.game.gain.value = 0;
    let source = this.filmSources.get(video);
    if (!source && this.ctx?.state === 'running' && this.master) {
      try {
        source = this.ctx.createMediaElementSource(video);
        this.filmSources.set(video, source);
      } catch {
        // The browser may support native video playback without media sources.
      }
    }
    if (source && this.master) source.connect(this.master);
    const off = source ? undefined : this.subscribe(({ prefs }) => {
      video.volume = prefs.muted ? 0 : prefs.master;
    });
    return () => {
      source?.disconnect();
      off?.();
      this.showing = false;
      if (this.game) this.game.gain.value = 1;
    };
  }

  private buses: Partial<Record<Exclude<AudioBus, 'master'>, GainNode>> = {};

  private bgmVoice: Loop | null = null;
  private room: ListeningSpace | null = null;
  private world: SkyWorld | null = null;
  private sky?: SkyPlayer;
  private roomVoice: Loop | null = null;
  private seed = new CueBag(Date.now() + performance.now());
  private bed: GainNode | null = null;
  private score: Score | null = null;
  private responses: ResponseRack | null = null;
  private library: SoundLibrary | null = null;
  private masterMeter?: [AnalyserNode, AnalyserNode];
  private meterBlock = new Float32Array(2048);
  private duckLanes: GainNode[] = [];
  private duckEnd = 0;
  private speechEnd = 0;
  private responseBus?: GainNode;
  private natureStep?: GainNode;
  private thingsBus?: GainNode;
  private urgentUntil = 0;
  private disposed = false;
  private mood: Mood = 'idle';
  readonly listener = new ListeningDesk(
    () => {
      this.syncBackground();
      this.emit();
    },
    (near) => this.stepBack(near),
    {
      prime: hits => this.prepareHits(hits),
      play: (hit, how, owner) => this.roomHit(hit, how, owner),
      stop: () => this.silenceRoom(),
    },
  );
  readonly action = new ActionState((cue) => {
    this.syncScore();
    if (this.mood !== cue.mood) {
      this.mood = cue.mood;
      this.emit();
    }
  });

  private listeners = new Set<(s: AudioSnapshot) => void>();
  private storage: Storage | null;

  constructor(opts: { ctxCtor?: AudioContextCtor | null; storage?: Storage | null } = {}) {
    this.ctxCtor = opts.ctxCtor !== undefined ? opts.ctxCtor : getAudioContextCtor();
    this.storage =
      opts.storage !== undefined
        ? opts.storage
        : typeof localStorage !== 'undefined'
          ? localStorage
          : null;
    this.prefs = this.loadPrefs();
  }

  // ---- state / persistence ----
  private loadPrefs(): AudioPrefs {
    const base = defaultAudioPrefs();
    try {
      const raw = this.storage?.getItem(AUDIO_PREFS_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
      return {
        master: clamp01(parsed.master ?? base.master),
        music: clamp01(parsed.music ?? base.music),
        ambience: clamp01(parsed.ambience ?? base.ambience),
        // @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §5: machines were heard on the ambience.
        machines: clamp01(parsed.machines ?? parsed.ambience ?? base.machines),
        sfx: clamp01(parsed.sfx ?? base.sfx),
        muted: Boolean(parsed.muted ?? base.muted),
        lighting: parsed.lighting !== false,
        responses: parsed.responses !== false,
      };
    } catch {
      return base;
    }
  }

  /** Persist ONLY after an explicit user action (CLAUDE.md §11). */
  private savePrefs(): void {
    try {
      this.storage?.setItem(AUDIO_PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      /* storage unavailable / denied — audio still works at runtime */
    }
  }

  snapshot(): AudioSnapshot {
    return {
      prefs: { ...this.prefs },
      bgm: this.bgm,
      ambience: [...this.listener.ambience],
      mood: this.mood,
      lastSelection: this.lastSelection,
      ready: this.ctx?.state === 'running',
      silent: this.silent(),
    };
  }

  private silent(): AudioSnapshot['silent'] {
    if (!this.ctxCtor || this.prefs.muted || !this.prefs.master) return 'all';
    const machines = !this.prefs.machines, ambience = !this.prefs.ambience;
    return machines && ambience ? 'both' : machines ? 'machines' : ambience ? 'ambience' : null;
  }

  subscribe(fn: (s: AudioSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const fn of this.listeners) fn(snap);
  }

  // ---- gesture gate ----
  /** Resume the AudioContext after a user gesture, then (re)start current beds. */
  async resume(): Promise<void> {
    if (!this.ctxCtor || this.disposed) {
      this.emit();
      return;
    }
    if (!this.ctx) {
      try {
        this.buildGraph();
      } catch {
        this.emit();
        return;
      }
    }
    if (this.ctx && this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignore */
      }
    }
    if (this.bgm && !this.bgmVoice && this.audible('music')) this.startBgm(this.bgm);
    this.syncBackground();
    this.syncMachines();
    this.syncScore();
    this.emit();
  }

  private buildGraph(): void {
    if (!this.ctxCtor) return;
    this.ctx = new this.ctxCtor();
    this.master = this.ctx.createGain();
    this.game = this.ctx.createGain();
    this.game.gain.value = this.showing ? 0 : 1;
    this.game.connect(this.master);
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 4;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    const ctx = this.ctx;
    // Leave room for transients that get through during the attack.
    // The meter and the speakers must hear the same sum.
    const output = ctx.createGain();
    output.gain.value = 10 ** (-1.5 / 20);
    this.master.connect(limiter).connect(output).connect(ctx.destination);
    const splitter = ctx.createChannelSplitter(2);
    output.connect(splitter);
    this.masterMeter = [ctx.createAnalyser(), ctx.createAnalyser()];
    this.masterMeter.forEach((meter, i) => {
      meter.fftSize = this.meterBlock.length;
      splitter.connect(meter, i, 0);
    });
    for (const bus of ['music', 'ambience', 'machines', 'sfx'] as const) {
      const g = ctx.createGain();
      if (bus === 'sfx') g.connect(this.game);
      else {
        const duck = ctx.createGain();
        g.connect(duck).connect(this.game);
        this.duckLanes.push(duck);
      }
      this.buses[bus] = g;
    }
    const music = this.buses.music!;
    this.bed = ctx.createGain();
    this.bed.connect(music);
    this.library = new SoundLibrary(ctx);
    this.responseBus = ctx.createGain();
    this.responseBus.connect(this.buses.sfx!);
    this.responses = new ResponseRack(ctx, this.responseBus, this.library, this.seed, (seconds) =>
      this.duck(seconds, false),
    );
    this.transmissions = new Transmissions(ctx, this.buses.sfx!, this.library, this.seed, (seconds) =>
      this.speaking(seconds),
    );
    // Nature steps back under a near working thing; the faders stay the player's.
    this.natureStep = ctx.createGain();
    this.natureStep.connect(this.buses.ambience!);
    this.sky = new SkyPlayer(ctx, this.natureStep, this.library);
    ctx.addEventListener?.('statechange', this.syncSky);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.syncSky);
      document.addEventListener('visibilitychange', this.syncMachines);
    }
    this.thingsBus = ctx.createGain();
    this.thingsBus.connect(this.buses.machines!);
    this.things = new RoomRack(ctx, this.thingsBus, this.library, this.seed);
    this.listener.attach(ctx, this.buses.machines!, this.library);
    this.score = new Score(ctx, music, this.library, this.seed, (v, s) => {
      if (this.bed) this.ramp(this.bed, v, s * 1000);
    });
    this.rack = new EffectRack(ctx, this.buses.sfx!, this.seed);
    this.applyGains();
    void this.rack.prime();
  }

  /** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13
   * A short sound of a thing in the room that the player looks at. */
  roomHit(hit: RoomHit, how: Struck, owner?: string) {
    if (!this.ctx || !this.library || !this.thingsBus || !this.audible('machines') || this.ctx.currentTime < this.urgentUntil) return;
    void this.things?.play(hit, how, owner);
  }
  prepareHits(hits: RoomHit[]) {
    if (this.audible('machines')) this.things?.prime(hits);
  }
  silenceRoom() {
    this.things?.stop();
  }

  /** Keep original mechanical levels until a spoken take actually starts.
   * Closing the set releases its attenuation even before a long ident ends. */
  private speaking(seconds: number) {
    if (!this.ctx || !this.responseBus) return;
    const now = this.ctx.currentTime;
    this.speechEnd = now + seconds;
    for (const node of [this.responseBus, this.thingsBus]) {
      if (!node) continue;
      node.gain.cancelScheduledValues(now);
      if (seconds > 0) node.gain.setTargetAtTime(0.42, now, 0.012);
      node.gain.setTargetAtTime(1, this.speechEnd, 0.08);
    }
    this.duck(0, false);
  }

  private duck(duration: number, urgent: boolean) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (urgent) {
      this.responses?.stop();
      this.urgentUntil = now + duration;
      this.tuneToken++;
      this.transmissions?.stop();
      this.duckEnd = this.urgentUntil;
    } else if (now < this.urgentUntil) return;
    this.duckEnd = Math.max(this.duckEnd, now + duration);
    const end = Math.max(this.duckEnd, this.speechEnd);
    for (const node of this.duckLanes) {
      const gain = node.gain;
      gain.cancelScheduledValues(now);
      if (end > now) gain.setTargetAtTime(urgent ? 0.3 : 0.63, now, 0.016);
      gain.setTargetAtTime(1, end, 0.18);
    }
  }
  private audible(bus: AudioBus) {
    return !this.disposed && !this.prefs.muted && this.prefs.master > 0 && this.prefs[bus] > 0;
  }
  stereoPeak(): [number, number] {
    if (!this.masterMeter || this.ctx?.state !== 'running' || !this.audible('master')) return [-90, -90];
    const read = (meter: AnalyserNode) => {
      meter.getFloatTimeDomainData(this.meterBlock);
      let peak = 1e-5;
      for (const sample of this.meterBlock) peak = Math.max(peak, Math.abs(sample));
      return 20 * Math.log10(peak);
    };
    return [read(this.masterMeter[0]), read(this.masterMeter[1])];
  }
  setOption(kind: 'responses' | 'lighting', on: boolean) {
    this.prefs[kind] = on;
    if (!on && kind === 'responses') {
      this.responses?.stop();
      this.transmissions?.stop('radio');
    }
    this.savePrefs();
    this.emit();
  }
  private syncScore() {
    this.score?.update(
      this.action.now,
      this.audible('music') && !!this.bgm && this.bgm !== 'menu' && this.ctx?.state === 'running',
    );
  }
  /** The language of the interface. A line being spoken stops with it. */
  setLanguage(language: VoiceLanguage) {
    if (language === this.language) return;
    this.language = language;
    this.transmissions?.stop('speech');
  }
  acknowledge(receipt: { id?: string; actor?: ActorSound; mood?: CueEvent }) {
    if (receipt.mood) this.action.pulse(receipt.mood);
    const { actor, pan, voice } = this.listener.identify(receipt.id);
    const sound = actor ?? receipt.actor;
    if (sound) this.respond(sound, 'accept', pan, voice);
  }
  /** `holder` is whoever holds the post. The automatic links need none. */
  respond(actor: ActorSound, kind: 'select' | 'accept', pan = 0, holder?: Voice | null) {
    if (!isActorSound(actor) || !this.hears()) return;
    if (kind === 'accept' && !this.prefs.responses) return;
    void this.responses?.play(actor, kind, pan);
    if (!this.prefs.responses || !isRadioActor(actor)) return;
    const voice = speakerVoice(actor, holder);
    if (voice) {
      void this.transmissions?.play(
        { family: 'radio', speaker: actor, voice, language: this.language, occasion: kind }, pan);
    }
  }
  /** A character selected by the player answers. No machine sounds for a person. */
  hail(person: { role: string; people: string; gender: string }) {
    const { role } = person;
    const voice = { people: person.people, gender: person.gender };
    if (!isNpcRole(role) || !isVoice(voice) || !this.prefs.responses || !this.hears()) return;
    void this.transmissions?.play(
      { family: 'radio', speaker: role, voice, language: this.language, occasion: 'select' });
  }
  private hears() {
    return !!this.ctx && this.ctx.currentTime >= this.urgentUntil && this.audible('sfx');
  }

  playEffect(key: EffectKey, pan = 0) {
    if (this.prefs.muted || !this.prefs.master || !this.prefs.sfx) return;
    if (key === 'survey' || key === 'sovereign') {
      this.respond(key === 'survey' ? 'probe' : 'personal', 'select', pan);
      return;
    }
    if (key === 'reject' || key === 'rupture') this.duck(0.66, true);
    void this.rack?.play(key, pan);
  }

  private applyGains(): void {
    if (!this.master) return;
    this.master.gain.value = this.prefs.muted ? 0 : this.prefs.master;
    this.buses.music && (this.buses.music.gain.value = this.prefs.music);
    this.buses.ambience && (this.buses.ambience.gain.value = this.prefs.ambience);
    this.buses.machines && (this.buses.machines.gain.value = this.prefs.machines);
    this.buses.sfx && (this.buses.sfx.gain.value = this.prefs.sfx);
    if (!this.audible('sfx')) {
      this.rack?.stop();
      this.tuneToken++;
      this.tuning?.stop();
      this.transmissions?.stop();
      this.responses?.stop();
    }
    this.syncMachines();
    if (!this.audible('ambience')) {
      this.syncSky();
      this.stopVoice(this.roomVoice);
      this.roomVoice = null;
    } else this.syncBackground();
    if (!this.audible('music')) {
      this.stopVoice(this.bgmVoice);
      this.bgmVoice = null;
    } else if (this.bgm && !this.bgmVoice) this.startBgm(this.bgm);
    this.syncScore();
  }

  private makeVoice(sources: string[], bus: GainNode, loop: boolean, initialGain: number): Loop | null {
    if (!this.ctx) return null;
    const el = new Audio();
    el.loop = loop;
    el.crossOrigin = 'anonymous';
    const preferred = pickSource(sources);
    const fallback = sources.find((src) => src !== preferred);
    el.onerror = () => {
      el.onerror = null;
      if (!fallback || !this.ctx || this.ctx.state === 'closed') return;
      el.src = fallback;
      void el.play().catch(() => undefined);
    };
    el.src = preferred;
    const src = this.ctx.createMediaElementSource(el);
    const gain = this.ctx.createGain();
    gain.gain.value = initialGain;
    src.connect(gain).connect(bus);
    void el.play().catch(() => undefined);
    return { el, src, gain };
  }

  private stopVoice(v: Loop | null): void {
    if (!v) return;
    try {
      v.el.onerror = null;
      v.el.pause();
      v.el.removeAttribute('src');
      v.el.load();
      v.gain.disconnect();
      v.src.disconnect();
    } catch {
      /* ignore */
    }
  }

  private ramp(gain: GainNode, target: number, ms: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target, now + ms / 1000);
  }

  // ---- BGM ----
  setBgm(context: BgmContext | null): void {
    if (this.bgm === context) return;
    this.bgm = context;
    if (!context || context === 'menu') {
      this.action.pulse('reset');
      this.tune(null);
      this.transmissions?.stop();
      this.responses?.stop();
    }
    if (context && this.audible('music')) this.startBgm(context);
    else this.stopBgm();
    this.syncScore();
    this.emit();
  }

  private startBgm(context: BgmContext): void {
    if (!this.ctx || !this.bed) return; // silent mode: state only
    const prev = this.bgmVoice;
    const next = this.makeVoice(bgmSources(context), this.bed, true, 0);
    if (!next) return;
    this.bgmVoice = next;
    this.ramp(next.gain, 1, AUDIO_CROSSFADE_MS);
    if (prev) {
      this.ramp(prev.gain, 0, AUDIO_CROSSFADE_MS);
      setTimeout(() => this.stopVoice(prev), AUDIO_CROSSFADE_MS + 60);
    }
  }

  private stopBgm(): void {
    const prev = this.bgmVoice;
    this.bgmVoice = null;
    if (prev) {
      this.ramp(prev.gain, 0, AUDIO_CROSSFADE_MS);
      setTimeout(() => this.stopVoice(prev), AUDIO_CROSSFADE_MS + 60);
    }
  }

  /** Environmental bed is separate from the eight-site industrial budget. */
  setSpace(space: ListeningSpace | null, id?: string) {
    if (space === this.room && id === this.world?.id) return;
    this.world = id && space && space !== 'bridge' && space !== 'hangar'
      ? { id, climate: space, artificial: false } : null;
    if (this.roomVoice) this.retire(this.roomVoice);
    this.room = space;
    this.roomVoice = null;
    this.syncBackground();
  }

  private retire(voice: Loop) {
    this.ramp(voice.gain, 0, AUDIO_CROSSFADE_MS);
    setTimeout(() => this.stopVoice(voice), AUDIO_CROSSFADE_MS + 60);
  }

  /** @spec docs/BACKLOG.md#O1-96 | docs/DAT.md §14.161 */
  private syncMachines = () => {
    this.listener.enable(this.audible('machines') &&
      (typeof document === 'undefined' || !document.hidden));
  };
  private syncSky = () => {
    const quiet = !this.audible('ambience') || this.ctx?.state !== 'running' ||
      (typeof document !== 'undefined' && document.hidden);
    this.sky?.listen(quiet ? null : this.world, this.listener.ambience.length, quiet);
  };

  flash(id: string, struckAt: number, storm: number) {
    this.sky?.flash(id, struckAt, storm);
  }

  private syncBackground() {
    this.syncSky();
    if (this.world || !this.room || !this.ctx || !this.buses.ambience || !this.audible('ambience')) return;
    this.roomVoice ??= this.makeVoice(environmentSources(this.room), this.natureStep ?? this.buses.ambience, true, 0);
    const level = ENVIRONMENT_TRIM[this.room] / Math.sqrt(1 + 0.22 * this.listener.ambience.length);
    if (this.roomVoice) this.ramp(this.roomVoice.gain, level, AUDIO_CROSSFADE_MS);
  }

  /** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14.1 */
  private stepBack(near: number) {
    if (!this.ctx || !this.natureStep) return;
    this.natureStep.gain.setTargetAtTime(1 - (1 - NEARNESS.nature) * near, this.ctx.currentTime, 0.5);
  }

  /** Readable state for low-fidelity renderers without camera positions. */
  setAmbience(keys: BuildingKey[]) {
    const types = [...new Set(keys)];
    if (types.length > AMBIENCE_MAX_VOICES) console.warn('[audio] background source limit reached');
    if (!keys.length) {
      this.listener.clear(this);
      return;
    }
    this.listener.field(
      this,
      keys.map((clip, i) => ({ clip, id: 'flat-' + i, x: 0, y: 0, power: 0.45, selected: false })),
      1,
      -1,
    );
  }

  playSelection(key: SelectableKey, holder?: Voice | null): void {
    this.lastSelection = key;
    this.respond(key, 'select', 0, holder);
    this.emit();
  }

  // ---- mixer controls (explicit user actions → persist) ----
  setBusVolume(bus: AudioBus, value: number): void {
    this.prefs[bus] = clamp01(value);
    this.applyGains();
    this.savePrefs();
    this.emit();
  }

  setMuted(muted: boolean): void {
    this.prefs.muted = muted;
    this.applyGains();
    this.savePrefs();
    this.emit();
  }

  toggleMuted(): void {
    this.setMuted(!this.prefs.muted);
  }

  getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  dispose(): void {
    this.disposed = true;
    this.listener.dispose();
    this.action.dispose();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.syncSky);
      document.removeEventListener('visibilitychange', this.syncMachines);
    }
    this.ctx?.removeEventListener?.('statechange', this.syncSky);
    this.sky?.listen(null, 0, true);
    this.library?.dispose();
    this.score?.dispose();
    this.responses?.stop();
    this.tuneToken++;
    this.transmissions?.stop();
    this.responseBus?.disconnect();
    this.natureStep?.disconnect();
    this.thingsBus?.disconnect();
    this.tuning?.dispose();
    this.things?.stop();
    this.rack?.dispose();
    this.rack = null;
    this.stopBgm();
    this.stopVoice(this.roomVoice);
    this.roomVoice = null;
    this.masterMeter = undefined;
    this.duckLanes = [];
    this.listeners.clear();
    try {
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
  }
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
