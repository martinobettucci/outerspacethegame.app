/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/MANUAL_PLAN.md §10.166 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/MANUAL_PLAN.md §10.166 */
import { FEED_DAYS, HOME_CREW, HOME_RESIDENTS, MAX_ROOM_CREW } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the page of the interiors in %s', (lang, book) => {
  const page = (residents: readonly number[], hands: readonly number[]) => book.buildings.interior(MAX_ROOM_CREW, FEED_DAYS, residents, hands, 3, 3);
  it('gives the numbers of the shared rules, and no other', () => {
    expect(page(HOME_RESIDENTS, HOME_CREW)).toContain(HOME_RESIDENTS.join(', '));
    expect(page(HOME_RESIDENTS, HOME_CREW)).toContain(HOME_CREW.join(', '));
    expect(page([71, 72, 73], [74, 75, 76])).toMatch(/71, 72, 73[^]*74, 75, 76/);
  });
  it('names the places as the room does', () => {
    const text = page(HOME_RESIDENTS, HOME_CREW).toLowerCase();
    for (const place of ['circle', 'children', 'seniors'] as const)
      expect(text).toContain(interiorLabels[lang].places[place]('1').split(' · ')[0]!.toLowerCase());
  });
});
