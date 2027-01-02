/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/MANUAL_PLAN.md §10.188 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/MANUAL_PLAN.md §10.188 */
import { FEED_DAYS, HOME_CREW, HOME_RESIDENTS, MAX_ROOM_CREW, resourceName } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn, 'In the fuel cell plant'], ['fr', codexFr, 'Dans l’usine de piles']] as const)('the passage on the inside of a fuel cell plant in %s', (lang, book, start) => {
  const page = (days: number) => book.buildings.interior(MAX_ROOM_CREW, days, HOME_RESIDENTS, HOME_CREW, 3, 3).split('\n\n');
  const about = (days = FEED_DAYS) => { const all = page(days), i = all.findIndex((p) => p.startsWith(start)); expect(i).toBeGreaterThan(0); return all.slice(i, i + 2).join(' '); };

  it('is named among the buildings with a way in, and in the passage on sounds', () => {
    expect(page(FEED_DAYS)[0]).toMatch(/fuel cell plant|usine de piles/);
    expect(page(FEED_DAYS).at(-1)).toMatch(/In the fuel cell plant you hear|Dans l’usine de piles, on entend/);
  });
  it('gives the days of a full rack from the shared rule, and no other number', () => {
    expect(about().match(/\d+/g)).toEqual([String(FEED_DAYS)]);
    expect(about(77)).toContain('77');
  });
  it('names none of the crystals that the reader may not have met', () => {
    const text = about().toLowerCase();
    for (const r of ['crystal_hot', 'crystal_cold', 'crystal_temperate', 'crystal_nox'] as const) expect(text, r).not.toContain(resourceName(lang, r).toLowerCase());
    expect(text).not.toMatch(/\bnox\b|\bfour cells|quatre piles/);
  });
  it('describes the climb, sheltered lane and the controls that are still within reach', () => {
    const text = about().toLowerCase();
    for (const word of (lang === 'fr' ? ['caméra', 'inclin', 'pluie', 'transformateurs', 'bobine', 'presse', 'pupitre', 'établi', 'raffinerie', 'rouge', 'ambre', 'bleu', 'vert'] : ['camera', 'leaning', 'rain', 'transformers', 'coil', 'press', 'control desk', 'bench', 'refinery', 'red', 'amber', 'blue', 'green'])) expect(text).toContain(word);
  });
  it('names the product and the desks as the room does', () => {
    const text = about().toLowerCase();
    expect(text).toContain(resourceName(lang, 'fuel_cells').toLowerCase());
    expect(text).toContain(resourceName(lang, 'silicon').toLowerCase());
    for (const desk of ['shift', 'level'] as const) expect(text, desk).toContain(interiorLabels[lang].desks[desk].split(/ · | : |: /)[0]!.toLowerCase());
  });
});
