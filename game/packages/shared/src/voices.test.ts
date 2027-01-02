/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1 */
import { describe, expect, it } from 'vitest';
import { GENDERS } from './characters.js';
import { PEOPLES, type People } from './types.js';
import { shipVoice, unitVoice, type Aboard } from './voices.js';

const aboard = (people: People, role: string, awake = true, gender: Aboard['gender'] = 'she'): Aboard =>
  ({ people, role, awake, gender });
const ids = Array.from({ length: 6000 }, (_, i) => `unit-${i}`);
const drawn = (residents: Record<People, number>) => ids.map((id) => unitVoice(id, residents)!);
const share = (voices: { people: People }[], people: People) =>
  voices.filter((v) => v.people === people).length / voices.length;

describe('the voice of a ship', () => {
  it('is that of the awake pilot, wherever the manifest lists them', () => {
    expect(shipVoice([aboard('human', 'engineer'), aboard('vess', 'pilot', true, 'he')]))
      .toEqual({ people: 'vess', gender: 'he' });
  });
  it('takes the first of two awake pilots', () => {
    expect(shipVoice([aboard('forged', 'pilot'), aboard('vess', 'pilot')])?.people).toBe('forged');
  });
  it('falls back on the first awake character of the manifest', () => {
    expect(shipVoice([aboard('forged', 'pilot', false), aboard('vess', 'soldier', false),
      aboard('human', 'merchant', true, 'androgynous'), aboard('vess', 'engineer')]))
      .toEqual({ people: 'human', gender: 'androgynous' });
  });
  it('is null with nobody aboard or nobody awake', () => {
    expect(shipVoice([])).toBeNull();
    expect(shipVoice([aboard('forged', 'pilot', false)])).toBeNull();
  });
});

describe('the voice of a ground unit', () => {
  const mixed = { human: 600, forged: 300, vess: 100 };

  it('is stable for one identifier and one set of residents', () => {
    expect(drawn(mixed)).toEqual(drawn(mixed));
    expect(drawn({ human: 6, forged: 3, vess: 1 })).toEqual(drawn(mixed));
  });
  it('draws each people in proportion and the three genders alike', () => {
    const voices = drawn(mixed);
    expect(share(voices, 'human')).toBeCloseTo(0.6, 1);
    expect(share(voices, 'forged')).toBeCloseTo(0.3, 1);
    expect(share(voices, 'vess')).toBeCloseTo(0.1, 1);
    for (const gender of GENDERS)
      expect(voices.filter((v) => v.gender === gender).length / voices.length).toBeCloseTo(1 / 3, 1);
  });
  it('never names a people that does not live there', () => {
    for (const people of PEOPLES) {
      const only = { human: 0, forged: 0, vess: 0, [people]: 4 };
      expect(share(drawn(only), people)).toBe(1);
    }
  });
  it('moves only the units of a people that disappears, and keeps every gender', () => {
    const before = drawn(mixed), after = drawn({ ...mixed, vess: 0 });
    before.forEach((voice, i) => {
      if (voice.people !== 'vess') expect(after[i]).toEqual(voice);
      else expect(after[i]!.gender).toBe(voice.gender);
    });
  });
  it('changes a unit only toward a people whose share grew', () => {
    const before = drawn(mixed), after = drawn({ ...mixed, forged: 360 });
    before.forEach((voice, i) => {
      if (after[i]!.people !== voice.people) expect(after[i]!.people).toBe('forged');
    });
  });
  it('is null where the residents are unknown or nobody lives', () => {
    expect(unitVoice('unit', null)).toBeNull();
    expect(unitVoice('unit', { human: 0, forged: 0, vess: 0 })).toBeNull();
  });
});
