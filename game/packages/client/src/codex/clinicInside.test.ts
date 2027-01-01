/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/MANUAL_PLAN.md §10.190 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/MANUAL_PLAN.md §10.190 */
import { FEED_DAYS, MEDICINE_RESOURCES } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a clinic in %s', (lang, book) => {
  const text = book.buildings.insideClinic(FEED_DAYS), low = text.toLowerCase();
  it('takes its only figure from the rules', () => {
    expect(book.buildings.insideClinic(71).match(/\d+/g)).toEqual(['71']);
    expect(text).not.toMatch(/%|\bhalf\b|moitié/u);
  });
  it('says that the picture is no count, and who is never ill', () => {
    expect(text).toContain(lang === 'fr' ? 'un échantillon et non un compte' : 'a sample and not a count');
    expect(text).toContain(lang === 'fr' ? 'Un Forgé n’est jamais malade.' : 'A Forged is never ill.');
  });
  it('names no medicine that the reader has not met', () => {
    for (const r of MEDICINE_RESOURCES) expect(low, r).not.toContain(resourceName(lang, r).toLowerCase());
  });
  it('says what the first picture shows, and nothing of a level to come', () => {
    for (const word of lang === 'fr' ? ['jardin', 'météo', 'étages', 'allée'] : ['garden', 'weather', 'storeys', 'lane']) expect(low, word).toContain(word);
    expect(low).not.toMatch(/dome|dôme|tower|\btour\b|ambulance|rover|ascenseur|\blift\b|\bhall\b/u);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const name of [words.care.seats, words.care.consult, words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the clinic among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideClinic(FEED_DAYS)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'une clinique' : 'clinic');
  });
});
