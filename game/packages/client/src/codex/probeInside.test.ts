/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/MANUAL_PLAN.md §10.208 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/MANUAL_PLAN.md §10.208 */
import { PROBE } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { term } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a probe pad in %s', (lang, book) => {
  const text = book.buildings.insideProbe(PROBE.startsPerDay.pad), low = text.toLowerCase();
  it('takes the starts of each level from the rules, and gives no other figure', () => {
    expect(book.buildings.insideProbe([71, 72, 73]).match(/\d+/g)).toEqual(['71', '1', '72', '2', '73', '3']);
    expect(text).not.toMatch(/%/u);
  });
  it('says that an order takes no time, and why the cradle can be empty', () => {
    expect(text).toContain(lang === 'fr' ? 'Une sonde est prête dès que vous la commandez' : 'A probe is ready as soon as you order it');
    expect(text).toContain(lang === 'fr' ? 'Le berceau est vide quand aucune sonde ne peut être commandée.' : 'The cradle is empty when no probe can be ordered.');
  });
  it('tells of a pad in the open, with its tower, its table and its two low houses, and of no hall', () => {
    for (const word of lang === 'fr' ? ['en plein air', 'au pied de la tour', 'table ronde', 'maison basse', 'plus haut'] : ['in the open', 'foot of the tower', 'round table', 'low house', 'look higher']) expect(low).toContain(word);
    expect(low).not.toMatch(/\bhall\b|\bpier\b|jetée|opening|ouverture/u);
  });
  it('names no accessory, nothing that a probe may find, and announces nothing', () => {
    for (const item of ['probe_cradle', 'probe_cradle_enhanced'] as const) expect(low, item).not.toContain(term(lang, item).toLowerCase());
    expect(low).not.toMatch(/undiscovered|hidden|secret|unknown|inconnu|caché|not yet|later|(?<!as )soon|bientôt|pas encore|plus tard/u);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const name of [words.cradle(null), words.starts(2), words.rack(4), words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the pad among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideProbe(PROBE.startsPerDay.pad)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'une rampe de sondes' : 'probe pad');
  });
});
