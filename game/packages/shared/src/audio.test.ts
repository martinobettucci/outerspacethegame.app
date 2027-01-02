/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/**
 * @verifies docs/BACKLOG.md §P0.3-audio “A — Audio layer” (completeness contract);
 * docs/AUDIO_PLAN.md §0/§1 (enumerable sets delivered exhaustively — one loop per
 * BuildingKey, one stinger per unit/hull, three BGM contexts) and §4 (bus levels,
 * ambience summing law). Proves the shared manifest cannot silently drop a member.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { GENDERS } from './characters.js';
import { NPC_ROLES, PEOPLES } from './types.js';
import { ALL_BUILDING_KEYS } from './buildings.js';
import { ALL_UNIT_KEYS } from './units.js';
import { ALL_HULL_KEYS } from './ships.js';
import {
  AUDIO_AMBIENCE,
  MACHINE_LOOPS, PART_LOOPS, LOOP_LOUDNESS, loopTrim,
  AUDIO_SELECTION,
  AUDIO_BGM,
  ALL_BGM_CONTEXTS,
  ALL_SELECTABLE_KEYS,
  AUDIO_BUS_DEFAULTS,
  VIEW_BGM,
  ambienceVoiceGain,
  ambienceSources,
  selectionSources,
  bgmSources,
  defaultAudioPrefs,
  LINK_VOICE,
  PRESENTER_VOICES,
  RADIO_ACTORS,
  RADIO_KINDS,
  RELAY_IDENTS,
  VOICE_LANGUAGES,
  recordingSources,
  speakerVoice,
  type NewsChannel,
  type RecordedCue,
  type Speaker,
  type VoiceLanguage,
  machineSources,
} from './audio.js';
import { ROOM_FILES, ROOM_HITS, ROOM_LOOPS } from './roomSounds.js';

describe('audio manifest completeness', () => {
  it('keeps the descriptions for every machine together with its recording', () => {
    const script = readFileSync(new URL('../../../scripts/genAudio.mjs', import.meta.url), 'utf8');
    const list = script.split('const AMBIENCE = {')[1]!.split('};')[0]!;
    expect([...list.matchAll(/^  (\w+):/gm)].map(([, key]) => key).sort()).toEqual(ALL_BUILDING_KEYS.filter((key) => AUDIO_AMBIENCE[key] === key).sort());
  });

  it('has one ambience loop for every building (32, one among the working parts, no gaps)', () => {
    expect(ALL_BUILDING_KEYS.length).toBe(32);
    expect(ALL_BUILDING_KEYS.filter((key) => AUDIO_AMBIENCE[key] !== key)).toEqual(['artificial_land']);
    expect(ambienceSources('artificial_land')).toEqual(machineSources('platform'));
    for (const key of ALL_BUILDING_KEYS) {
      expect(AUDIO_AMBIENCE[key], `ambience for ${key}`).toBeTruthy();
    }
    expect(Object.keys(AUDIO_AMBIENCE).sort()).toEqual([...ALL_BUILDING_KEYS].sort());
  });

  it('has one selection stinger for every unit and hull (6 + 9 = 15)', () => {
    expect(ALL_UNIT_KEYS.length).toBe(6);
    expect(ALL_HULL_KEYS.length).toBe(9);
    expect(ALL_SELECTABLE_KEYS.length).toBe(15);
    for (const key of ALL_SELECTABLE_KEYS) {
      expect(AUDIO_SELECTION[key], `selection for ${key}`).toBeTruthy();
    }
  });

  it('has three BGM beds and maps every view to one of them', () => {
    expect(Object.keys(AUDIO_BGM).sort()).toEqual([...ALL_BGM_CONTEXTS].sort());
    for (const ctx of Object.values(VIEW_BGM)) {
      expect(ALL_BGM_CONTEXTS).toContain(ctx);
    }
    // comms/market reuse galaxy (documented reuse)
    expect(VIEW_BGM.comms).toBe('galaxy');
    expect(VIEW_BGM.market).toBe('galaxy');
  });
});

describe('audio mix model', () => {
  it('keeps music low (background volume) under sfx/ambience', () => {
    expect(AUDIO_BUS_DEFAULTS.master).toBe(1);
    expect(AUDIO_BUS_DEFAULTS.music).toBeLessThan(AUDIO_BUS_DEFAULTS.ambience);
    expect(AUDIO_BUS_DEFAULTS.music).toBeLessThan(AUDIO_BUS_DEFAULTS.sfx);
    // @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14
    expect(AUDIO_BUS_DEFAULTS.machines).toBe(AUDIO_BUS_DEFAULTS.ambience);
    expect(defaultAudioPrefs().muted).toBe(false);
  });

  it('normalizes ambience voice gain by 1/sqrt(n) and never exceeds 1', () => {
    expect(ambienceVoiceGain(1)).toBe(1);
    expect(ambienceVoiceGain(4)).toBeCloseTo(0.5, 6);
    expect(ambienceVoiceGain(0)).toBe(1); // guarded
    for (let n = 1; n <= 30; n++) expect(ambienceVoiceGain(n)).toBeLessThanOrEqual(1);
  });
});

describe('audio source resolution (dual codec, ogg preferred)', () => {
  it('emits /audio/<family>/<id>.{ogg,mp3} in preference order', () => {
    expect(bgmSources('menu')).toEqual(['/audio/bgm/menu.ogg', '/audio/bgm/menu.mp3']);
    expect(ambienceSources('mine')).toEqual([
      '/audio/ambience/mine.ogg',
      '/audio/ambience/mine.mp3',
    ]);
    expect(selectionSources('combat_m')).toEqual([
      '/audio/select/combat_m.ogg',
      '/audio/select/combat_m.mp3',
    ]);
  });
});

/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
describe('the file of a spoken line', () => {
  interface Line {
    id: string; speaker: string; people: string; gender: string; language: VoiceLanguage;
    occasion: string; take: number;
  }
  const lines = readFileSync(new URL('../../../content/voices/lines.jsonl', import.meta.url), 'utf8')
    .trimEnd().split('\n').map((row) => JSON.parse(row) as Line);
  const channelOf = (name: string) =>
    Number(Object.entries(RELAY_IDENTS).find(([, ident]) => ident === name)?.[0]) as NewsChannel;
  const cueOf = (line: Line): RecordedCue => line.occasion === 'ident'
    ? { family: 'relay', channel: channelOf(line.speaker), language: line.language }
    : {
        family: 'radio', speaker: line.speaker.replaceAll('-', '_') as Speaker, language: line.language,
        occasion: line.occasion as 'select' | 'accept',
        voice: { people: line.people, gender: line.gender } as never,
      };
  const file = (line: Line) => `/audio/${line.occasion === 'ident' ? 'relay' : 'radio'}/${line.id}`;

  it('reaches every line of the table', () => {
    expect(lines).toHaveLength(1986);
    for (const line of lines) {
      expect(recordingSources(cueOf(line), line.take - 1), line.id).toEqual([file(line) + '.ogg', file(line) + '.mp3']);
    }
  });

  it('asks for no name that the table does not hold', () => {
    const known = new Set(lines.map(file));
    const asked: string[] = [];
    const ask = (cue: RecordedCue) => {
      for (let take = 0; take < 3; take++) {
        try {
          asked.push(...recordingSources(cue, take).map((path) => path.replace(/\.(ogg|mp3)$/, '')));
        } catch (error) {
          expect(error).toBeInstanceOf(RangeError);
        }
      }
    };
    const holders = [null, ...PEOPLES.flatMap((people) => GENDERS.map((gender) => ({ people, gender })))];
    for (const language of VOICE_LANGUAGES) {
      for (const speaker of [...RADIO_ACTORS, ...NPC_ROLES]) {
        for (const occasion of RADIO_KINDS) {
          for (const voice of holders) ask({ family: 'radio', speaker, voice, language, occasion });
        }
      }
      for (const channel of [1, 2, 3] as const) ask({ family: 'relay', channel, language });
    }
    expect(asked.filter((path) => !known.has(path))).toEqual([]);
    expect(new Set(asked).size).toBe(1986);
  });

  it('has a voice of its own for the automatic links and each presenter, and none without a holder', () => {
    const holder = { people: 'vess', gender: 'she' } as const;
    expect(speakerVoice('probe', holder)).toEqual(LINK_VOICE);
    expect(speakerVoice('personal', null)).toEqual(LINK_VOICE);
    expect(speakerVoice('cargo_s', holder)).toEqual(holder);
    expect(speakerVoice('cargo_s', null)).toBeNull();
    expect(speakerVoice('pilot')).toBeNull();
    expect(Object.keys(PRESENTER_VOICES)).toEqual(Object.values(RELAY_IDENTS));
  });

  it('refuses a speaker, a voice, a language or an occasion that the table does not have', () => {
    const good = {
      family: 'radio', speaker: 'cargo_s', voice: { people: 'human', gender: 'he' }, language: 'fr', occasion: 'select',
    } as const;
    expect(recordingSources(good, 0)[0]).toBe('/audio/radio/cargo-s-human-he-fr-select-1.ogg');
    for (const bad of [
      { ...good, speaker: 'telescope' }, { ...good, speaker: '../cargo_s' }, { ...good, voice: null },
      { ...good, voice: { people: 'nox', gender: 'he' } }, { ...good, voice: { people: 'human', gender: 'x' } },
      { ...good, language: 'de' }, { ...good, occasion: 'ident' }, { ...good, speaker: 'pilot', occasion: 'accept' },
    ]) expect(() => recordingSources(bad as RecordedCue, 0)).toThrow(RangeError);
  });
});

/** @verifies docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/ASSET_PIPELINE.md §10.17 */
describe('sounds of the rooms', () => {
  it('names each recording once, in the family of the rooms, and the crane uses what exists', () => {
    expect(new Set(ROOM_FILES).size).toBe(ROOM_FILES.length);
    expect(ROOM_FILES).toHaveLength(ROOM_LOOPS.length + 39);
    expect(ROOM_LOOPS).toHaveLength(25);
    for (const clip of ROOM_LOOPS) {
      expect(LOOP_LOUDNESS[`room/${clip}`][1]).toBeLessThan(0);
      expect(loopTrim(`room/${clip}`)).toBe(1);
    }
    for (const clip of ['rollers', 'cage', 'jars', 'servo', 'beam', 'rail', 'liquor', 'charge'])
      expect(ROOM_LOOPS).toContain(clip);
    expect(ROOM_HITS.scale.files).toEqual(['room/scale-1','room/scale-2','room/scale-3']);
    for (const hit of ['tip', 'coupling', 'dip'] as const) {
      expect(ROOM_HITS[hit].files).toEqual([1, 2, 3].map(n => 'machine/' + hit + '-' + n));
      expect(ROOM_HITS[hit].files.some(file => ROOM_FILES.includes(file))).toBe(false);
    }
    expect(ROOM_FILES.every((f) => /^room\/[a-z]+(-\d)?$/.test(f))).toBe(true);
    for (const hit of ['hook', 'rest', 'release'] as const) expect(ROOM_HITS[hit].files[0]).toMatch(/^exchange\//);
  });
  it('gives a loop of a room its own folder', () => {
    expect(machineSources('room/crane')).toEqual(['/audio/room/crane.ogg', '/audio/room/crane.mp3']);
    expect(machineSources('repair')).toEqual(['/audio/machine/repair.ogg', '/audio/machine/repair.mp3']);
  });
});

it('keeps the thirty-seven part loops distinct from speech, contacts and selection sounds', () => {
  expect(new Set(MACHINE_LOOPS).size).toBe(59);
  expect(new Set(PART_LOOPS).size).toBe(37);
  for (const clip of PART_LOOPS) {
    expect(MACHINE_LOOPS).toContain(clip);
    expect(loopTrim(clip)).toBeGreaterThan(0);
    expect(LOOP_LOUDNESS[clip][1]).toBeLessThan(0);
    expect(machineSources(clip)).toEqual(['/audio/machine/' + clip + '.ogg', '/audio/machine/' + clip + '.mp3']);
    expect(ALL_SELECTABLE_KEYS).not.toContain(clip);
  }
  expect(VOICE_LANGUAGES).toEqual(['en', 'fr']);
});

it('keeps the deck over water separate from the orbital ring and the two contacts out of loops', () => {
  expect(PART_LOOPS).toEqual(expect.arrayContaining(['platform', 'orbital', 'rake', 'jet', 'wheel']));
  for (const hit of ['press', 'discharge'] as const) {
    expect(ROOM_HITS[hit].files).toEqual(['machine/' + hit + '-1']);
    expect(MACHINE_LOOPS).not.toContain(hit);
  }
});
