/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/MANUAL_PLAN.md §10.207 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/MANUAL_PLAN.md §10.207 */
import { GEAR, MAX_RESEARCH_DISCOUNT, RESEARCH_CENTER_DISCOUNT } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { postPercent } from '../i18n/buildingPosts';
import { term } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { buildingGuideFr } from './buildingGuideFr';
import { BUILDING_CODEX } from './codexBuildings';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a research center in %s', (lang, book) => {
  const [discount, cap] = [postPercent(lang, RESEARCH_CENTER_DISCOUNT), postPercent(lang, MAX_RESEARCH_DISCOUNT)];
  const text = book.buildings.insideResearch(discount, cap), low = text.toLowerCase();
  it('takes the discount and its cap from the rules, and gives no other figure', () => {
    expect(book.buildings.insideResearch('71', '72').match(/\d+/g)).toEqual(['71', '72']);
    expect(text).toContain(discount); expect(text).toContain(cap);
  });
  it('says that the samples announce nothing, since a study is learned at once', () => {
    expect(text).toContain(lang === 'fr' ? 'une étude est acquise dès que vous la payez' : 'a study is learned as soon as you pay for it');
    expect(low).not.toMatch(/not yet|later|bientôt|pas encore|plus tard|under study|en cours d’étude/u);
  });
  it('names no accessory made there', () => {
    const made = Object.values(GEAR).filter((i) => i.fabricator === 'research_center').map((i) => i.key);
    expect(made.length).toBeGreaterThan(2);
    for (const item of made) expect(low, item).not.toContain(term(lang, item).toLowerCase());
  });
  it('names the objects as the room does', () => {
    const words = interiorLabels[lang], first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase();
    for (const name of [words.studyTable, words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the center among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideResearch(postPercent(lang, RESEARCH_CENTER_DISCOUNT), postPercent(lang, MAX_RESEARCH_DISCOUNT))');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un centre de recherche' : 'research center');
  });
});
it('gives the same rule on the card of the building: cheaper studies here, not more science', () => {
  expect(BUILDING_CODEX.research_center!.role).toContain('cost of studies on its own world'); expect(buildingGuideFr.research_center!.role).toContain('coût des études sur son propre monde');
});
