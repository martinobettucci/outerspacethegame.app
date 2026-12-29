/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/MANUAL_PLAN.md §10.181 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/MANUAL_PLAN.md §10.181 */
import { BASIC_RESOURCES, FEED_DAYS, HOME_CREW, HOME_RESIDENTS, MAX_ROOM_CREW, resourceName } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a mine in %s', (lang, book) => {
  const page = (galleries: number) => book.buildings.interior(MAX_ROOM_CREW, FEED_DAYS, HOME_RESIDENTS, HOME_CREW, galleries, 3).split('\n\n');
  const start = lang === 'fr' ? 'La mine montre' : 'The mine shows', from = (galleries: number) => { const all = page(galleries), i = all.findIndex((p) => p.startsWith(start)); return all.slice(i, i + 2).join(' '); };

  it('takes the number of galleries from the levels of the building', () => {
    expect(from(CODEX_FACTS.mineGalleries)).toContain(String(CODEX_FACTS.mineGalleries));
    expect(from(71)).toContain('71');
  });
  it('names no resource and no mine that the reader may not have met', () => {
    const text = from(3).toLowerCase();
    for (const r of BASIC_RESOURCES) expect(text.split(/[^\p{L}]+/u), r).not.toContain(resourceName(lang, r).toLowerCase());
    expect(text).not.toMatch(/generic mine|mine générique|several materials|plusieurs matières/u);
  });
  it('names the objects as the room does', () => {
    const text = from(3).toLowerCase(), first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase();
    for (const desk of ['winder', 'flow', 'shift', 'level'] as const) expect(text, desk).toContain(first(interiorLabels[lang].desks[desk]));
  });
});
