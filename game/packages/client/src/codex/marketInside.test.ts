/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/MANUAL_PLAN.md §10.200 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/MANUAL_PLAN.md §10.200 */
import { ALL_RESOURCE_IDS, AUCTION_MARKET_LEVEL } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a market in %s', (lang, book) => {
  const text = book.buildings.insideMarket(AUCTION_MARKET_LEVEL), low = text.toLowerCase();
  it('takes its only figure from the rules', () => {
    expect(book.buildings.insideMarket(71).match(/\d+/g)).toEqual(['71']);
    expect(text).not.toMatch(/%|\bhalf\b|moitié/u);
  });
  it('says which way each good goes, and that no bid is drawn', () => {
    expect(text).toContain(lang === 'fr' ? 'Le plateau de gauche porte ce que votre marché prend' : 'The left pan holds what your market takes');
    expect(text).toContain(lang === 'fr' ? 'Aucune offre n’y est montrée.' : 'No bid is shown there.');
  });
  it('names no good that the reader has not met', () => {
    for (const r of ALL_RESOURCE_IDS) expect(` ${low.replace(/[^\p{L}\p{N}]+/gu, ' ')} `, r).not.toContain(` ${resourceName(lang, r).toLowerCase()} `);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase(), words = interiorLabels[lang];
    for (const name of [words.counter(1, '').replace(/ 1 .*/, ''), words.desks.shift, words.desks.level]) expect(low, name).toContain(first(name));
  });
  it('is on the page of the buildings, whose first lines name the market among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideMarket(AUCTION_MARKET_LEVEL)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un marché' : 'market');
  });
});
