/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/MANUAL_PLAN.md §10.185 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/MANUAL_PLAN.md §10.185 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/MANUAL_PLAN.md §10.185 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/MANUAL_PLAN.md §10.185 */
import { BUILDINGS, CLIMATE_CRYSTAL, CRYSTAL_RESOURCES, resourceName } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a crystal extractor in %s', (lang, book) => {
  const text = book.buildings.insideExtractor(CODEX_FACTS.extractorArms);
  it('takes the number of arms from the levels of the building', () => {
    expect(CODEX_FACTS.extractorArms).toBe(BUILDINGS.crystal_extractor.batchesPerDayByLevel!.length);
    expect(text).toContain(String(CODEX_FACTS.extractorArms));
    expect(book.buildings.insideExtractor(71)).toContain('71');
    // No other figure: a tonnage or a count of crystals would say what lies elsewhere.
    expect(book.buildings.insideExtractor(71).match(/\d+/g)).toEqual(['71']);
  });
  it('names no crystal and no world, and says nothing of others', () => {
    const low = text.toLowerCase(), words = low.split(/[^\p{L}]+/u);
    for (const r of CRYSTAL_RESOURCES) expect(low, r).not.toContain(resourceName(lang, r).toLowerCase());
    for (const climate of [...Object.keys(CLIMATE_CRYSTAL), 'nox', 'chaud', 'froid', 'tempéré', 'toxique']) expect(words, climate).not.toContain(climate);
    expect(low).not.toMatch(/other worlds?|another world|autres? mondes?|kinds of crystal|sortes de cristaux|\bfour\b|quatre/u);
  });
  it('says that the place is in the open, and how both signs of the deposit are read', () => {
    expect(text).toMatch(lang === 'fr' ? /en plein air/ : /in the open/);
    expect(text).toMatch(lang === 'fr' ? /racines/ : /roots/);
    // The hall and its gate are gone.
    expect(text).not.toMatch(lang === 'fr' ? /suspendues|près de la porte|sort du sol/ : /hanging lamps|by the gate|through the floor/);
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase();
    for (const desk of ['spires', 'beams', 'shift', 'level'] as const) expect(text.toLowerCase(), desk).toContain(first(interiorLabels[lang].desks[desk]));
  });
  it('is on the page of the buildings, whose first lines name the extractor among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideExtractor(CODEX_FACTS.extractorArms)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'extracteur de cristaux' : 'crystal extractor');
  });
});
