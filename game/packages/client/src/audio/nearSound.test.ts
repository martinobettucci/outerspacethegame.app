/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §14 | docs/DESIGN_SYSTEM_APP.md §14.143 */
import { describe, expect, it } from 'vitest';
import {
  ALL_BUILDING_KEYS,
  ALL_HULL_KEYS,
  ALL_UNIT_KEYS,
  AMBIENCE_MAX_VOICES,
  AUDIO_AMBIENCE,
  AUDIO_BUS_DEFAULTS,
  ENVIRONMENT_TRIM,
  LOOP_LOUDNESS,
  MACHINE_LOOPS,
  NEARNESS,
  loopTrim,
  type MachineSound,
} from '@atg/shared';
import { aimMix } from './aimMix';
import { hearing, type Emission } from './listeningDesk';
import { berthedNoise, engineNoise, garrisonNoise, hullSound, siteVoices } from './locations';
import { ROOM_PRIORITY, ROOM_ZOOM } from '../scenes/three/sideview/microphone';
import type { PlanetDetail } from '../api';
import type { Burn } from '../scenes/three/burn';

/** Integrated loudness of the shipped beds (ffmpeg ebur128). */
const SCORE = -17.9;
const NATURE = { temperate: -21.3, cold: -22.2, hot: -22.5, poison: -20.7 } as const;
const db = (n: number) => 20 * Math.log10(n);
const score = SCORE + db(AUDIO_BUS_DEFAULTS.music);
const nature = (near: number) =>
  Math.max(
    ...(Object.keys(NATURE) as (keyof typeof NATURE)[]).map(
      (k) =>
        NATURE[k] +
        db((ENVIRONMENT_TRIM[k] * (1 - (1 - NEARNESS.nature) * near)) / Math.sqrt(1.22) * AUDIO_BUS_DEFAULTS.ambience),
    ),
  );

/** What the player hears of one thing in the middle of the picture, in LUFS. */
function heard(point: Emission, zoom: number, inspecting = false) {
  const { voices, near } = hearing([point], zoom, new Set(), inspecting);
  const voice = voices[0];
  if (!voice) return { level: -Infinity, near };
  return {
    level: LOOP_LOUDNESS[voice.clip as keyof typeof LOOP_LOUDNESS][0] + db(voice.gain * AUDIO_BUS_DEFAULTS.machines),
    near,
  };
}
/** The zooms of the played colony: from far, the usual distance, close to a building. */
const FAR = 0.5 * 1.38, USUAL = 1 * 1.38, NEAR = 2.85 * 1.38;
const centre = { x: 0, y: 0, selected: false };
const HALF = Math.SQRT1_2;
const site = (key: PlanetDetail['buildings'][number]['key'], duty: number, open = true) =>
  siteVoices(
    { id: key, key, status: open ? 'active' : 'constructing', level: 1 } as PlanetDetail['buildings'][number],
    true,
    duty,
    false,
    centre,
    centre,
    0,
    1,
  ).sources[0]!;
const still = { heat: 0, thrust: 0, brake: 0, phase: 'hover' } as Burn;
const hull = (key: string, status: string, monitor = false): Emission | undefined => {
  const [category, size] = key.includes('_') ? key.split('_') : [key, null];
  return engineNoise(
    { id: key, hullCategory: category!, hullSize: size ?? null, status, crewCount: 2 },
    still,
    { x: 0, y: 0 },
    false,
    monitor,
  )[0];
};
const HULLS = [...ALL_HULL_KEYS, 'personal', 'probe'];
const unit = (key: (typeof ALL_UNIT_KEYS)[number], powered: boolean) =>
  garrisonNoise([{ id: key, key, powered }], [{ id: key, x: 300, y: 300 }], 600, 600)[0]!;

/** « Clearly above » at the default volumes: over the score, and far over nature. */
function clearly(point: Emission, label: string, zoom = NEAR, inspecting = false) {
  const close = heard(point, zoom, inspecting);
  expect(close.level, `${label}: over the score (${close.level.toFixed(1)} dB)`).toBeGreaterThan(score + 2.5);
  expect(close.level, `${label}: over nature`).toBeGreaterThan(nature(close.near) + 10);
}

describe('A working place is heard when one comes close', () => {
  it('keeps the loudness of every loop of the catalogue', () => {
    for (const clip of [...Object.keys(AUDIO_AMBIENCE), ...MACHINE_LOOPS]) {
      expect(LOOP_LOUDNESS, clip).toHaveProperty(clip);
      expect(loopTrim(clip as MachineSound)).toBeGreaterThan(0);
    }
    expect(loopTrim('room/crane')).toBe(1);
  });

  it('every one of the 32 buildings, at half output: a bed from far, clear from close', () => {
    expect(ALL_BUILDING_KEYS).toHaveLength(32);
    for (const key of ALL_BUILDING_KEYS) {
      const point = site(key, HALF);
      clearly(point, key);
      const far = heard(point, FAR).level, usual = heard(point, USUAL).level, near = heard(point, NEAR).level;
      expect(far, key + ' from far').toBeLessThan(near - 12);
      expect(usual, key + ' grows on the way').toBeGreaterThan(far);
      expect(near).toBeGreaterThan(usual);
    }
  });

  it('close but beside the middle, it is still heard over nature, on its side', () => {
    // A fifth of the width aside, as a player leaves a building after a slide.
    for (const side of [-0.44, 0.44]) {
      const point = { ...site('telescope', HALF), x: side };
      const beside = heard(point, NEAR);
      expect(beside.level).toBeGreaterThan(nature(beside.near) + 4);
      expect(Math.sign(hearing([point], NEAR, new Set(), false).voices[0]!.pan)).toBe(Math.sign(side));
    }
    // Near the edge it is part of the city again.
    expect(heard({ ...site('telescope', HALF), x: 0.85 }, NEAR).near).toBe(0);
  });

  it('the closer shot of an inspection is plainly the louder one', () => {
    // The two shots of a site monitor. The master limiter and the moment of the
    // loop take up to 1 dB of this step at the output.
    const point = site('spaceport', HALF);
    const whole = heard(point, 1.55, true).level;
    expect(heard(point, 3.88, true).level - whole).toBeGreaterThan(2.8);
    expect(whole).toBeGreaterThan(score + 2.5);
  });

  it('a slow line is still heard from close, over the score', () => {
    for (const key of ALL_BUILDING_KEYS) expect(heard(site(key, 0.2), NEAR).level, key).toBeGreaterThan(score);
  });

  it('every hull at the dock, in flight and in its monitor, and every unit on watch', () => {
    expect(HULLS).toHaveLength(11);
    for (const key of HULLS) {
      for (const status of ['docked', 'hovering']) {
        const point = hull(key, status)!;
        clearly(point, key + ' ' + status);
        expect(heard(point, FAR).level, key + ' from far').toBeLessThan(heard(point, NEAR).level - 12);
      }
      clearly(hull(key, 'docked', true)!, key + ' monitor', 2.7, true);
    }
    for (const key of ALL_UNIT_KEYS) {
      clearly(unit(key, true), key);
      clearly(unit(key, true), key + ' inspected', 2.7, true);
      expect(heard(unit(key, true), FAR).level).toBeLessThan(heard(unit(key, true), NEAR).level - 12);
    }
  });

  it('the Crusader answers with the recording of its hull', () => {
    expect(hullSound({ hullCategory: 'combat', hullSize: 'l' })).toBe('combat_l');
    expect(hullSound({ hullCategory: 'civil', hullSize: 'l' })).toBe('civil_l');
  });

  it('activity zero is silent', () => {
    for (const key of ALL_BUILDING_KEYS) {
      expect(site(key, 0).power, key).toBe(0);
      expect(heard(site(key, 0), NEAR, true)).toEqual({ level: -Infinity, near: 0 });
    }
    for (const key of ALL_UNIT_KEYS) expect(heard(unit(key, false), NEAR).level).toBe(-Infinity);
    for (const key of HULLS)
      for (const status of ['warehoused', 'stranded']) {
        expect(hull(key, status), key).toBeUndefined();
        expect(hull(key, status, true)?.power ?? 0, key + ' monitor').toBe(0);
      }
  });

  it('a hull drawn on the colony hums where it stands', () => {
    const ship = { id: 'a', hullCategory: 'cargo', hullSize: 'm', status: 'docked', crewCount: 2 };
    const [point] = berthedNoise([ship], [{ id: 'a', x: 300, y: 300 }, { id: 'unknown', x: 0, y: 0 }], 600, 600);
    expect(point).toMatchObject({ id: 'a', clip: 'cargo_m', x: 0, y: 0 });
    expect(berthedNoise([{ ...ship, status: 'stranded' }], [{ id: 'a', x: 300, y: 300 }], 600, 600)).toEqual([]);
  });

  it('never more voices than the limit, and the one that is close first', () => {
    const crowd = Array.from({ length: 40 }, (_, i): Emission => ({
      id: 'n' + i, clip: 'mine', power: 0.9, x: (i % 7) / 8, y: (i % 5) / 6, selected: false,
    }));
    crowd.push({ id: 'closest', clip: 'refinery', power: 0.5, x: 0, y: 0, selected: false });
    const { voices } = hearing(crowd, NEAR, new Set(), false);
    expect(voices).toHaveLength(AMBIENCE_MAX_VOICES);
    expect(voices[0]!.id).toBe('closest');
  });

  it('leaves the rooms as they were: nothing is lifted at their nearness', () => {
    expect(ROOM_PRIORITY).toBeGreaterThan(0);
    const tone: Emission = { ...site('warehouse', HALF), power: site('warehouse', HALF).power * 0.8 };
    const thing: Emission = { id: 'weld', clip: 'repair', power: 1, x: 0.3, y: -0.2, selected: false };
    const plain = aimMix([tone, thing], ROOM_ZOOM, new Set(), AMBIENCE_MAX_VOICES);
    const { voices, near } = hearing([tone, thing], ROOM_ZOOM, new Set(), false);
    expect(near).toBe(0);
    for (const voice of voices) expect(voice.gain).toBeCloseTo(plain.find((v) => v.id === voice.id)!.gain, 12);
  });
});
