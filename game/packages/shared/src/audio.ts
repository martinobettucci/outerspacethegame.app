/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/**
 * @spec Implements docs/BACKLOG.md §P0.3-audio “A — Audio layer”; docs/AUDIO_PLAN.md
 * §0–§5; docs/DESIGN_SYSTEM_APP.md §13 Audio; docs/ASSET_PIPELINE.md §9; docs/DAT.md §2
 * “Audio subsystem”. Single source of truth (anti-drift): the mapping of every
 * building/unit/hull/screen to its audio clip id, the default mix-bus levels,
 * and the ambience summing law all live here — never hardcoded in the client,
 * and rendered live by the Codex (docs/MANUAL_PLAN.md §6.11).
 */
/** @spec docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
import { ALL_BUILDING_KEYS, type BuildingKey } from './buildings.js';
import { ALL_UNIT_KEYS, type UnitKey } from './units.js';
import { ALL_HULL_KEYS, HULLS } from './ships.js';
import { GENDERS } from './characters.js';
import { NPC_ROLES, PEOPLES, type NpcRole } from './types.js';
import type { Voice } from './voices.js';
import { isRoomLoop, type RoomLoop } from './roomSounds.js';

/** A ship hull identity, e.g. `combat_m`. */
export type HullKey = keyof typeof HULLS;

/** Anything that can be “selected” and fire a StarCraft-style stinger. */
export type SelectableKey = UnitKey | HullKey;

/** The three distinct background-music beds (AUDIO_PLAN §0). */
export type BgmContext = 'menu' | 'galaxy' | 'planet';

export const ALL_BGM_CONTEXTS: readonly BgmContext[] = ['menu', 'galaxy', 'planet'];

/**
 * Active screen (`state.tsx` View.kind, plus `menu` for the logged-out shell)
 * → BGM bed. `comms` and `market` deliberately reuse the `galaxy` bed
 * (documented reuse, AUDIO_PLAN §0 — not a silent gap).
 */
export type ViewKind = 'menu' | 'galaxy' | 'planet' | 'comms' | 'market';
export const VIEW_BGM: Record<ViewKind, BgmContext> = {
  menu: 'menu',
  galaxy: 'galaxy',
  planet: 'planet',
  comms: 'galaxy',
  market: 'galaxy',
};

/**
 * Mix buses and their default gains (0..1). `music` sits low on purpose — the
 * “background volume” the owner asked for; BGM never competes with SFX
 * (AUDIO_PLAN §4, DESIGN_SYSTEM_APP §13).
 */
export const AUDIO_BUS_DEFAULTS = {
  master: 1,
  music: 0.35,
  /** Nature and the air of a place. */
  ambience: 0.5,
  /** Everything that works, near the player or inside a room. */
  machines: 0.5,
  sfx: 0.7,
} as const;
export type AudioBus = keyof typeof AUDIO_BUS_DEFAULTS;
export const ALL_AUDIO_BUSES = Object.keys(AUDIO_BUS_DEFAULTS) as AudioBus[];

/** Persisted user preferences (localStorage `atg.audio`, only after an explicit action, §11). */
export interface AudioPrefs {
  master: number;
  music: number;
  ambience: number;
  machines: number;
  sfx: number;
  muted: boolean;
  responses: boolean;
  lighting: boolean;
}
export const AUDIO_PREFS_KEY = 'atg.audio';
export function defaultAudioPrefs(): AudioPrefs {
  return {
    master: AUDIO_BUS_DEFAULTS.master,
    music: AUDIO_BUS_DEFAULTS.music,
    ambience: AUDIO_BUS_DEFAULTS.ambience,
    machines: AUDIO_BUS_DEFAULTS.machines,
    sfx: AUDIO_BUS_DEFAULTS.sfx,
    muted: false,
    responses: true,
    lighting: true,
  };
}

/** Cross-fade time between BGM beds on screen change (ms). */
export const AUDIO_CROSSFADE_MS = 300;

/** Target clip lengths (seconds) for generation + acceptance (AUDIO_PLAN §2/§3). */
export const AUDIO_DURATIONS = { bgm: 40, ambience: 10, selection: 1.2 } as const;

/** Clip-id manifests. The id doubles as the file basename under /audio/<family>/. */
export const AUDIO_BGM: Record<BgmContext, string> = {
  menu: 'menu',
  galaxy: 'galaxy',
  planet: 'planet',
};

/** The deck over water keeps its loop with the working parts (AUDIO_PLAN §16). */
const DECK = 'platform';
export const AUDIO_AMBIENCE = Object.fromEntries(ALL_BUILDING_KEYS.map((k) => [k, k === 'artificial_land' ? DECK : k])) as Record<
  BuildingKey,
  string
>;

export const ALL_SELECTABLE_KEYS: readonly SelectableKey[] = [
  ...ALL_UNIT_KEYS,
  ...(ALL_HULL_KEYS as HullKey[]),
];

export const AUDIO_SELECTION = Object.fromEntries(ALL_SELECTABLE_KEYS.map((k) => [k, k])) as Record<
  SelectableKey,
  string
>;

/** Shipped codecs, in preference order (AUDIO_PLAN §3). */
export const AUDIO_EXTENSIONS = ['ogg', 'mp3'] as const;
export type AudioExt = (typeof AUDIO_EXTENSIONS)[number];
export const AUDIO_BASE_PATH = '/audio';

function sources(
  family: 'bgm' | 'ambience' | 'select' | 'effects' | 'environment' | 'machine' | 'program' | RecordedCue['family'],
  id: string,
): string[] {
  return AUDIO_EXTENSIONS.map((ext) => `${AUDIO_BASE_PATH}/${family}/${id}.${ext}`);
}
/** A recording named with its family. */
export const fileSources = (file: string) => AUDIO_EXTENSIONS.map((ext) => `${AUDIO_BASE_PATH}/${file}.${ext}`);
/** Per-recording trim and minimum retrigger interval. Values are applied
 * before the SFX fader. The clock used here is always real time. */
export const AUDIO_EFFECTS = {
  key: { gain: 0.32, gapMs: 65 },
  latch: { gain: 0.39, gapMs: 85 },
  on: { gain: 0.45, gapMs: 85 },
  off: { gain: 0.45, gapMs: 85 },
  detent: { gain: 0.31, gapMs: 66 },
  fader: { gain: 0.19, gapMs: 100 },
  accept: { gain: 0.27, gapMs: 280 },
  reject: { gain: 0.23, gapMs: 460 },
  hail: { gain: 0.26, gapMs: 1400 },
  power: { gain: 0.46, gapMs: 300 },
  survey: { gain: 0.42, gapMs: 260 },
  sovereign: { gain: 0.38, gapMs: 570 },
  dock: { gain: 0.46, gapMs: 420 },
  thrust: { gain: 0.4, gapMs: 1080 },
  assembly: { gain: 0.33, gapMs: 550 },
  salvo: { gain: 0.58, gapMs: 190 },
  strike: { gain: 0.54, gapMs: 315 },
  rupture: { gain: 0.51, gapMs: 790 },
} as const;
export type EffectKey = keyof typeof AUDIO_EFFECTS;
export const ALL_EFFECT_KEYS = Object.keys(AUDIO_EFFECTS) as EffectKey[];
export const effectSources = (key: EffectKey) => sources('effects', key);

export type ListeningSpace = import('./types.js').Climate | 'bridge' | 'hangar';
export const ENVIRONMENT_TRIM: Record<ListeningSpace, number> = {
  temperate: 0.32, // [TUNE]
  cold: 0.31, // [TUNE]
  hot: 0.33, // [TUNE]
  poison: 0.3, // [TUNE]
  bridge: 0.32,
  hangar: 0.42,
};
export const environmentSources = (space: ListeningSpace) => sources('environment', space);
export const bgmSources = (ctx: BgmContext): string[] => sources('bgm', AUDIO_BGM[ctx]);
export const ambienceSources = (key: BuildingKey): string[] =>
  sources(key === 'artificial_land' ? 'machine' : 'ambience', AUDIO_AMBIENCE[key]);
export const selectionSources = (key: SelectableKey): string[] => sources('select', AUDIO_SELECTION[key]);

/**
 * Per-voice gain when several distinct building ambiences are summed on a
 * planet — equal-power normalization so N loops never clip the ambience bus
 * (AUDIO_PLAN §4). All distinct present types are mixed (no silent drop); the
 * cap is a documented performance safety only.
 */
export const AMBIENCE_MAX_VOICES = 8;
export function ambienceVoiceGain(distinctCount: number): number {
  return 1 / Math.sqrt(Math.max(1, distinctCount));
}

/** A recorded point source belongs to one installation or actor. */
export type ActorSound = BuildingKey | SelectableKey | 'personal' | 'probe';
export type DriveSound = 'fire' | 'repair' | 'building' | 'coast' | 'hot';
export const PART_LOOPS = [
  'drill', 'cable', 'crusher', 'belt', 'slide', 'tyres',
  'compressor', 'fan', 'relief', 'bottle', 'separator', 'irrigation',
  'dose', 'shutter', 'tray', 'vent', 'channel', 'tap',
  'sampler', 'draw', 'pump', 'return', 'gate', 'orbital',
  'dome', 'furnace', 'pour', 'rolling', 'arc', 'transformer',
  'flare', 'saw', 'shaker', 'rake', 'jet', 'wheel', 'platform',
] as const;
export type PartSound = (typeof PART_LOOPS)[number];
export type MachineSound = ActorSound | DriveSound | PartSound | RoomLoop;
/** How a working thing comes forward when one is close to it (AUDIO_PLAN §14.1). */
export const NEARNESS = {
  /** Proximity of a voice where its lift starts, just over the middle of a room. [TUNE] */
  from: 0.56,
  /** Proximity where the lift is complete. [TUNE] */
  full: 0.92,
  /** Gain of a voice in full lift. [TUNE] */
  lift: 3.2,
  /** Level of the least activity when close; full activity is 1. [TUNE] */
  floor: 0.7,
  /** Share of nature that remains when something works close. [TUNE] */
  nature: 0.35,
  /** The lift reaches this many times farther from the middle than the plain
   * falloff of the level. [TUNE] */
  spread: 2,
  /** Power of the focus of an inspecting camera that gives its proximity: under
   * 1, the whole view is already close and the closer shot is louder. [TUNE] */
  inspect: 0.6,
} as const;
/** Power of a powered unit on watch. [TUNE] */
export const UNIT_WATCH = 0.6;
/** Integrated loudness (LUFS) and peak (dBFS) of each shipped loop, measured on
 * the decoded Ogg samples. A new or replaced recording takes a new line here. */
export const LOOP_LOUDNESS: Readonly<
  Record<MachineSound, readonly [number, number]>
> = {
  'room/crane': [-24.1, -13.9],
  'room/hoist': [-24.1, -13.3],
  'room/forklift': [-23.0, -13.2],
  'room/forks': [-24.1, -14.7],
  'room/cart': [-25.1, -15.8],
  'room/keys': [-30.3, -5.5],
  'room/talk': [-30.0, -15.6],
  'room/rollers': [-24.1, -12.9],
  'room/bath': [-25.0, -14.2],
  'room/beam': [-25.4, -11.5],
  'room/cage': [-25.2, -14.7],
  'room/charge': [-25.0, -15.7],
  'room/drums': [-25.0, -15.6],
  'room/fill': [-25.2, -9.4],
  'room/finish': [-26.4, -14.6],
  'room/jars': [-25.3, -15.5],
  'room/lance': [-24.2, -10.3],
  'room/leaves': [-25.3, -11.9],
  'room/liquor': [-26.1, -10.0],
  'room/rail': [-24.0, -15.5],
  'room/servo': [-26.0, -10.8],
  'room/sickle': [-26.4, -12.6],
  'room/steam': [-26.5, -18.4],
  'room/stir': [-26.0, -15.9],
  'room/wash': [-25.0, -14.1],
  arc: [-25.4, -7.1],
  flare: [-25.0, -16.4],
  furnace: [-24.1, -14.7],
  jet: [-25.4, -14.0],
  platform: [-26.0, -16.6],
  pour: [-24.3, -7.8],
  rake: [-26.4, -18.2],
  rolling: [-23.4, -13.9],
  saw: [-25.4, -17.4],
  shaker: [-24.3, -10.9],
  transformer: [-26.0, -17.4],
  wheel: [-26.3, -11.1],
  drill: [-23.3, -11.2],
  cable: [-24.1, -13.1],
  crusher: [-22.9, -13.3],
  belt: [-25.2, -15.5],
  slide: [-25.4, -15.1],
  tyres: [-24.2, -11.4],
  compressor: [-23.1, -13.7],
  fan: [-25.2, -14.9],
  relief: [-25.2, -15.1],
  bottle: [-25.1, -14.7],
  separator: [-23.2, -14.0],
  irrigation: [-24.4, -7.7],
  dose: [-25.0, -15.4],
  shutter: [-24.1, -14.2],
  tray: [-24.1, -8.8],
  vent: [-26.2, -15.7],
  channel: [-24.3, -15.1],
  tap: [-26.2, -12.4],
  sampler: [-24.3, -14.9],
  draw: [-24.4, -13.7],
  pump: [-23.2, -13.1],
  return: [-25.3, -10.5],
  gate: [-24.1, -15.3],
  orbital: [-24.1, -14.5],
  dome: [-26.0, -16.1],
  // The recording of the water plant.
  artificial_land: [-26.0, -16.6],
  artificial_planet_yard: [-24.5, -10.3],
  casino: [-22.9, -4.6],
  clinic: [-23.2, -10.3],
  commerce_district: [-28.9, -13.4],
  crystal_extractor: [-25.6, -6.5],
  depot: [-23.2, -6.4],
  diplomatic_district: [-24.3, -1.4],
  faction_hq: [-23.9, -10.5],
  farm: [-21.2, -10.4],
  fuelcell_plant: [-21.3, -9.6],
  lab: [-26.1, -11.9],
  market: [-24.0, -7.4],
  military_district: [-23.6, -10.4],
  mine: [-21.2, -5.6],
  obs_station: [-27.7, -13.4],
  probe_pad: [-22.8, -7.2],
  refinery: [-27.6, -14.6],
  research_center: [-24.0, -8.3],
  residential: [-22.7, -10.5],
  shipyard: [-20.8, -5.2],
  smelter: [-23.5, -7.6],
  spaceport: [-20.9, -9.1],
  stargate_yard: [-25.6, -8.7],
  solar_field: [-23.1, -5.7],
  wind_turbine: [-23.2, -4.9],
  telescope: [-23.4, -8.9],
  terraformer: [-25.2, -9.5],
  warehouse: [-21.4, -3.2],
  waterworks: [-22.0, -12.7],
  weapon_foundry: [-22.2, -3.0],
  workshop: [-21.6, -10.1],
  building: [-18.9, -1.7],
  cannon: [-18.1, -3.8],
  cargo_l: [-17.8, -3.5],
  cargo_m: [-19.4, -3.7],
  cargo_s: [-20.3, -2.0],
  civil_l: [-18.0, -3.6],
  civil_m: [-17.9, -4.4],
  civil_s: [-18.0, -5.2],
  coast: [-18.4, -7.1],
  combat_l: [-18.1, -3.6],
  combat_m: [-18.3, -3.2],
  combat_s: [-17.8, -5.1],
  fire: [-17.9, -3.5],
  hot: [-18.2, -5.2],
  personal: [-20.9, -2.5],
  probe: [-25.9, -2.6],
  repair: [-18.7, -2.2],
  tank_antiair: [-22.2, -2.5],
  tank_combined: [-17.9, -5.5],
  tank_ground: [-18.1, -2.0],
  turret_heavy: [-21.6, -1.9],
  turret_light: [-26.6, -2.5],
};
/** Common loudness of the loops of near things, in LUFS. [TUNE] */
export const LOOP_REFERENCE = -21.5;
/** Highest peak that a trimmed loop reaches, in dBFS. [TUNE] */
export const LOOP_PEAK = 1;
/** Linear gain that brings a loop to the common loudness, held by its peak. */
export function loopTrim(id: MachineSound): number {
  if (isRoomLoop(id)) return 1;
  const [loudness, peak] = LOOP_LOUDNESS[id];
  return 10 ** (Math.min(LOOP_REFERENCE - loudness, LOOP_PEAK - peak) / 20);
}
export const MACHINE_LOOPS: readonly (SelectableKey | 'personal' | 'probe' | DriveSound | PartSound)[] = [
  ...PART_LOOPS,
  ...ALL_SELECTABLE_KEYS,
  'personal',
  'probe',
  'building',
  'repair',
  'fire',
  'coast',
  'hot',
];
export const ALL_ACTOR_SOUNDS: ReadonlySet<string> = new Set([
  ...ALL_BUILDING_KEYS,
  ...ALL_SELECTABLE_KEYS,
  'personal',
  'probe',
]);
export const isActorSound = (s: unknown): s is ActorSound =>
  typeof s === 'string' && ALL_ACTOR_SOUNDS.has(s);
export const isSiteSound = (s: MachineSound): s is BuildingKey => Object.hasOwn(AUDIO_AMBIENCE, s);
export const machineSources = (id: MachineSound) =>
  isSiteSound(id) ? ambienceSources(id) : isRoomLoop(id) ? fileSources(id) : sources('machine', id);
export const PROGRAM_REELS = {
  work: 'foundry',
  trade: 'exchange',
  battle: 'siege',
  release: 'release',
} as const;
export type ProgramContext = keyof typeof PROGRAM_REELS;
export const PROGRAM_COUNT = 3;
export const programSources = (mode: ProgramContext, index: number) => {
  if (!Number.isInteger(index) || index < 0 || index >= PROGRAM_COUNT) throw Error('Unknown passage');
  return sources('program', PROGRAM_REELS[mode] + '-' + (index + 1));
};

/** One numbered bank per function. Programme passages have an independent count. */
export const AUDIO_TAKE_COUNT = 3;
export const RADIO_ACTORS = [...ALL_SELECTABLE_KEYS, 'probe', 'personal'] as const;
export type RadioActor = (typeof RADIO_ACTORS)[number];
export const RADIO_KINDS = ['select', 'accept'] as const;
export type RadioKind = (typeof RADIO_KINDS)[number];
/** A post or a hull, an automatic link, or the role of a character (AUDIO_PLAN §12.1). */
export type Speaker = RadioActor | NpcRole;
export const VOICE_LANGUAGES = ['en', 'fr'] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];
/** The table gives the two automatic links this pair to satisfy its format. */
export const LINK_VOICE: Readonly<Voice> = { people: 'human', gender: 'androgynous' };
export const isNpcRole = (s: unknown): s is NpcRole => NPC_ROLES.includes(s as NpcRole);
export const isVoice = (s: unknown): s is Voice =>
  typeof s === 'object' && s !== null &&
  PEOPLES.includes((s as Voice).people) && GENDERS.includes((s as Voice).gender);
export const isRadioActor = (s: unknown): s is RadioActor => isActorSound(s) && !isSiteSound(s);
export const RELAY_IDENTS = { 1: 'elias', 2: 'sable', 3: 'iri' } as const;
export type NewsChannel = keyof typeof RELAY_IDENTS;
export const isNewsChannel = (channel: number): channel is NewsChannel =>
  Number.isInteger(channel) && Object.hasOwn(RELAY_IDENTS, channel);
export const PRESENTER_VOICES: Readonly<Record<(typeof RELAY_IDENTS)[NewsChannel], Voice>> = {
  elias: { people: 'human', gender: 'he' },
  sable: { people: 'forged', gender: 'androgynous' },
  iri: { people: 'vess', gender: 'she' },
};

/** Who is heard for this speaker. Nobody when a post or a hull has no holder. */
export function speakerVoice(speaker: Speaker, holder?: Voice | null): Voice | null {
  if (speaker === 'probe' || speaker === 'personal') return LINK_VOICE;
  return isVoice(holder) ? holder : null;
}

/** Linear trim before the Effects fader. Gaps follow the audio clock. */
export const EXCHANGE_CUES = {
  ticker: { gain: 0.39, gapMs: 650 },
  bell: { gain: 0.26, gapMs: 1400 },
  teletype: { gain: 0.36, gapMs: 950 },
  load: { gain: 0.42, gapMs: 620 },
  delivery: { gain: 0.42, gapMs: 720 },
} as const;
export type ExchangeCue = keyof typeof EXCHANGE_CUES;
export type RecordedCue =
  | { family: 'radio'; speaker: Speaker; voice: Voice | null; language: VoiceLanguage; occasion: RadioKind }
  | { family: 'relay'; channel: NewsChannel; language: VoiceLanguage }
  | { family: 'exchange'; effect: ExchangeCue };

/** The identifier of a line in content/voices/lines.jsonl, without its take. */
const lineId = (speaker: string, voice: Voice, language: VoiceLanguage, occasion: string) =>
  [speaker, voice.people, voice.gender, language, occasion].join('-').replaceAll('_', '-');

/** No names, stories, order payloads or arbitrary path fragments in a URL. */
export function recordingBank(cue: RecordedCue) {
  switch (cue.family) {
    case 'radio': {
      const role = isNpcRole(cue.speaker);
      if (!role && !isRadioActor(cue.speaker)) break;
      const voice = speakerVoice(cue.speaker, cue.voice);
      // A character only answers when selected: an order is answered by the ship.
      if (voice && VOICE_LANGUAGES.includes(cue.language) &&
        (role ? cue.occasion === 'select' : RADIO_KINDS.includes(cue.occasion))) {
        return { id: lineId(cue.speaker, voice, cue.language, cue.occasion), gain: 0.72, gapMs: 120 };
      }
      break;
    }
    case 'relay':
      if (isNewsChannel(cue.channel) && VOICE_LANGUAGES.includes(cue.language)) {
        const name = RELAY_IDENTS[cue.channel];
        return { id: lineId(name, PRESENTER_VOICES[name], cue.language, 'ident'), gain: 0.63, gapMs: 120 };
      }
      break;
    case 'exchange':
      if (typeof cue.effect === 'string' && Object.hasOwn(EXCHANGE_CUES, cue.effect)) {
        return { id: cue.effect, ...EXCHANGE_CUES[cue.effect] };
      }
  }
  throw new RangeError('Unknown recording bank');
}

export function recordingSources(cue: RecordedCue, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= AUDIO_TAKE_COUNT) {
    throw new RangeError('Unknown recording take');
  }
  return sources(cue.family, recordingBank(cue).id + '-' + (index + 1));
}
