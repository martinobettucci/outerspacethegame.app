/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @verifies docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { expect, it } from 'vitest';
import { ARCHETYPES } from '@atg/shared';
import { catalogue, cueAt, filmLanguage } from './films';

const sheet = { seconds: 8, cues: [
  { from: 1, to: 3, en: 'One', fr: 'Un' },
  { from: 3, to: 5, en: 'Two', fr: 'Deux' },
] };

it('lists only supplied sheets, in catalogue order, without unrelated JSON', () => {
  expect(catalogue({}).size).toBe(0);
  const all = catalogue(Object.fromEntries(['unused', ...ARCHETYPES, 'silence'].map(id => ['./'+id+'.json', sheet])));
  expect([...all.keys()]).toEqual(['silence', ...ARCHETYPES]);
  expect([...catalogue({'./civic.json': sheet}).keys()]).toEqual(['civic']);
});

it('uses the media clock, including gaps, seeks and exact boundaries', () => {
  expect([0, 1, 2.9, 3, 5, 7, 2].map(t => cueAt(sheet, t, 'fr'))).toEqual(['', 'Un', 'Un', 'Deux', '', '', 'Un']);
  expect(cueAt(sheet, 3, 'en')).toBe('Two');
});

it('takes the browser language only before the bridge has made a choice', () => {
  expect(filmLanguage(undefined, 'fr-CA')).toBe('fr');
  expect(filmLanguage(undefined, 'es')).toBe('en');
  expect(filmLanguage('en', 'fr')).toBe('en');
  expect(filmLanguage('fr', 'en')).toBe('fr');
});

it('paces a long cue in short pages without losing words on a phone', () => {
  const fr = 'Des empires entiers ont disparu en une après-midi. Les guerres qui ont suivi ne se livraient pas pour des terres. On se battait pour savoir qui s’arrêterait le premier.';
  const long = { seconds: 15, cues: [{ from: 0, to: 15, en: '', fr }] };
  const pages = [...new Set(Array.from({ length: 60 }, (_, i) => cueAt(long, i / 4, 'fr')))];
  expect(pages.length).toBeGreaterThan(1);
  expect(pages.join(' ')).toBe(fr);
  expect(pages.every(text => text.length <= 64)).toBe(true);
});
