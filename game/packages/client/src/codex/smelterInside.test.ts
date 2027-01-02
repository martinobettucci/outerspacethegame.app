/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/MANUAL_PLAN.md §10.183 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/MANUAL_PLAN.md §10.183 */
import { BASIC_RESOURCES, FEED_DAYS, HOME_CREW, HOME_RESIDENTS, MAX_ROOM_CREW, resourceName, STAR_FUELS } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a smelter in %s', (lang, book) => {
  const page = (days: number = FEED_DAYS, lines: number = CODEX_FACTS.castingLines) => book.buildings.interior(MAX_ROOM_CREW, days, HOME_RESIDENTS, HOME_CREW, CODEX_FACTS.mineGalleries, lines).split('\n\n');
  const start = lang === 'fr' ? 'Dans la fonderie' : 'In the smelter', about = (days?: number, lines?: number) => { const all = page(days, lines), i = all.findIndex((p) => p.startsWith(start)); return all.slice(i, i + 2).join(' '); };

  it('is named among the buildings with a way in', () => { expect(page()[0]!.toLowerCase()).toContain(lang === 'fr' ? 'une fonderie' : 'smelter'); });
  it('takes the days of a glass and the number of lines from the shared rules, and gives no other number', () => {
    expect(about().match(/\d+/g)).toEqual([String(FEED_DAYS), String(CODEX_FACTS.castingLines)]);
    expect(about(77, 71).match(/\d+/g)).toEqual(['77', '71']);
  });
  it('names no good that the reader may not have met', () => {
    const words = about().toLowerCase().split(/[^\p{L}]+/u);
    for (const r of BASIC_RESOURCES) expect(words, r).not.toContain(resourceName(lang, r).toLowerCase());
    for (const r of [...STAR_FUELS, 'steel_l', 'steel_h'] as const) expect(about().toLowerCase(), r).not.toContain(resourceName(lang, r).toLowerCase());
  });
  it('names the objects as the room does', () => {
    const text = about().toLowerCase(), first = (s: string) => s.split(/ · | ?: /)[0]!.toLowerCase();
    for (const desk of ['furnace', 'burner', 'shift', 'level'] as const) expect(text, desk).toContain(first(interiorLabels[lang].desks[desk]));
  });
});
