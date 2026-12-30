/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/MANUAL_PLAN.md §10.189 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/MANUAL_PLAN.md §10.189 */
import { CHASSIS_COST, FEED_DAYS, GEAR, OVERHAUL_COST, WORKSHOP_CHASSIS_PER_DAY } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { term } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

const made = Object.values(GEAR).filter((i) => i.fabricator === 'workshop');

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a workshop in %s', (lang, book) => {
  const text = book.buildings.insideWorkshop(CODEX_FACTS.workshopCouches, CODEX_FACTS.workshopBenchLevel, FEED_DAYS), low = text.toLowerCase();
  it('takes its three figures from the rules, and gives no other', () => {
    expect(CODEX_FACTS.workshopCouches).toBe(WORKSHOP_CHASSIS_PER_DAY.length);
    expect(made.length).toBeGreaterThan(0);
    for (const item of made) expect(item.fabricatorMinLevel ?? 1, item.key).toBeGreaterThanOrEqual(CODEX_FACTS.workshopBenchLevel);
    expect(made.some((i) => (i.fabricatorMinLevel ?? 1) === CODEX_FACTS.workshopBenchLevel)).toBe(true);
    expect(book.buildings.insideWorkshop(71, 72, 73).match(/\d+/g)).toEqual(['71', '72', '73']);
  });
  it('names no article, and no share of what comes back', () => {
    for (const item of made) expect(low, item.key).not.toContain(term(lang, item.key).toLowerCase());
    expect(text).not.toMatch(/%|\bhalf\b|moitié/u);
    // The third good of a new body is not in an overhaul, and never comes back: no bin is announced for it.
    expect(Object.keys(OVERHAUL_COST).length).toBe(Object.keys(CHASSIS_COST).length - 1);
    expect(low).toContain(lang === 'fr' ? 'deux bacs, l’acier dans l’un, le silicium dans l’autre' : 'two bins, steel in one and silicon in the other');
  });
  it('names the objects as the room does', () => {
    const first = (s: string) => s.split(/ · | : |: /)[0]!.toLowerCase();
    for (const desk of ['forged', 'shift', 'level'] as const) expect(low, desk).toContain(first(interiorLabels[lang].desks[desk]));
    for (const thing of [interiorLabels[lang].couch(1, null), interiorLabels[lang].workbench(1, null)]) expect(low, thing).toContain(first(thing).replace(/ \d+$/, ''));
  });
  it('is on the page of the buildings, whose first lines name the workshop among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideWorkshop(CODEX_FACTS.workshopCouches, CODEX_FACTS.workshopBenchLevel, FEED_DAYS)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un atelier' : 'workshop');
  });
});
