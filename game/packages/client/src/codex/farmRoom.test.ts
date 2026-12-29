/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/MANUAL_PLAN.md §10.179 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/MANUAL_PLAN.md §10.179 */
import { FEED_DAYS, FOODS, HOME_CREW, HOME_RESIDENTS, MAX_ROOM_CREW } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { resourceName } from '../i18n/terms';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn, /farm/i], ['fr', codexFr, /ferme/i]] as const)('the farm on the page of the interiors in %s', (lang, book, farm) => {
  const page = (days: number) => book.buildings.interior(MAX_ROOM_CREW, days, HOME_RESIDENTS, HOME_CREW, 3, 3).split('\n\n');
  const about = (days = FEED_DAYS) => { const all = page(days), at = all.findIndex((p, i) => i > 0 && farm.test(p)); return all.slice(at, at + 2).join(' '); };
  it('is named among the buildings with a way in', () => { expect(page(FEED_DAYS)[0]).toMatch(farm); });
  it('names each food as the panel does', () => {
    for (const food of FOODS) expect(about().toLowerCase(), food).toContain(resourceName(lang, food).toLowerCase());
  });
  it('gives the days of a full glass from the shared rule, and no other number', () => {
    expect(about().match(/\d+/g)).toEqual([String(FEED_DAYS)]);
    expect(about(77)).toContain('77');
  });
  it('sends to the same places as the room', () => {
    for (const desk of ['control', 'shift'] as const) {
      const name = interiorLabels[lang].desks[desk].split(/ · | ?: /)[0]!.toLowerCase();
      expect(about().toLowerCase()).toContain(name.split(' de commande')[0]!);
    }
  });
});
