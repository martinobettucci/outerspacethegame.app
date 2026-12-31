/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/MANUAL_PLAN.md §10.201 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/MANUAL_PLAN.md §10.201 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/MANUAL_PLAN.md §10.201 */
import { ACCESSORY_NODES, FEED_DAYS, RECIPES, technologySubject, type ResourceId } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { term } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { LAB_RECIPES } from '../interior/lab';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a lab in %s', (lang, book) => {
  const text = book.buildings.insideLab(FEED_DAYS), low = text.toLowerCase();
  it('takes its only figure from the rules', () => {
    expect(book.buildings.insideLab(71).match(/\d+/g)).toEqual(['71']);
    expect(text).not.toMatch(/%|\bhalf\b|moitié/u);
  });
  it('names no medicine, ingredient or accessory that the reader has not met', () => {
    const goods = LAB_RECIPES.flatMap((r) => [...Object.keys(RECIPES[r].inputs), ...Object.keys(RECIPES[r].outputs)] as ResourceId[]).filter((r) => r !== 'water');
    expect(goods).toHaveLength(6);
    for (const r of goods) expect(low, r).not.toContain(resourceName(lang, r).toLowerCase());
    for (const node of ACCESSORY_NODES) expect(low, node).not.toContain(term(lang, technologySubject(node)).toLowerCase());
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const desk of ['control', 'bench', 'shift', 'level'] as const) expect(low, desk).toContain(first(words.desks[desk]));
    expect(low).toContain(lang === 'fr' ? 'un réacteur pour' : 'a reactor to');
  });
  it('is on the page of the buildings, whose first lines name the lab among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideLab(FEED_DAYS)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un laboratoire' : 'lab');
  });
});
