/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/MANUAL_PLAN.md §10.202 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/MANUAL_PLAN.md §10.202 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/MANUAL_PLAN.md §10.202 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/MANUAL_PLAN.md §10.202 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a telescope in %s', (lang, book) => {
  const text = book.buildings.insideTelescope, low = text.toLowerCase();
  it('gives no figure: the panel and the level table have them', () => {
    expect(text).not.toMatch(/\d|%/u);
  });
  it('says that the table repeats the chart, and that the weather takes nothing from the range', () => {
    expect(text).toContain(lang === 'fr' ? 'Elle répète la carte et ne montre rien de plus.' : 'It repeats the chart and shows nothing more.');
    expect(text).toContain(lang === 'fr' ? 'une tempête dehors n’enlève rien à la vue' : 'a storm outside takes nothing from the view');
  });
  it('says that the place is in the open under the real sky, that the crew has shelter, and speaks of no hall', () => {
    for (const word of lang === 'fr' ? ['en plein air', 'l’heure et la météo de ce monde', 'sous les toits et sous la coupe', 'regardez plus haut'] : ['in the open', 'the hour and the weather of this world', 'under the roofs and under the bowl', 'look higher']) expect(low).toContain(word);
    expect(low).not.toMatch(/shutter|opening|\bhall\b|volet|ouverture|\bsalle\b/u);
  });
  it('hints at nothing that waits to be found', () => {
    expect(low).not.toMatch(/undiscovered|hidden|secret|unknown|fog|inconnu|caché|brouillard|découvrir/u);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const name of [words.skyTable, words.bench(null), words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the telescope among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideTelescope.split');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un télescope' : 'telescope');
  });
});
