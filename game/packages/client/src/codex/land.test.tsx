/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/MANUAL_PLAN.md §§5, 10.160 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/MANUAL_PLAN.md §§5, 10.160 */
import { describe, expect, it } from 'vitest';
import { ARTIFICIAL_LAND, ALL_BUILDING_KEYS, buildHours, term, LAND_LEVEL_BY_SIZE, LAND_UPKEEP_CELLS } from '@atg/shared';
import { landCopy } from './landCopy';

const words = (lang: 'en' | 'fr', passage: 'land' | 'schemas') => landCopy[lang][passage].join(' ').replace(/\s/gu, ' ');

describe('the pages on artificial land', () => {
  it('has the same passages in both languages', () => {
    for (const passage of ['land', 'schemas'] as const) expect(landCopy.fr[passage]).toHaveLength(landCopy.en[passage].length);
  });

  it.each(['en', 'fr'] as const)('reads its figures from the rules (%s)', (lang) => {
    const page = words(lang, 'land');
    for (const level of [1, 2, 3]) expect(page).toContain(String(buildHours(ARTIFICIAL_LAND, level)));
    expect(page).toContain(`${LAND_UPKEEP_CELLS} ${lang === 'en' ? 'fuel cells' : 'piles'}`);
    for (const level of Object.values(LAND_LEVEL_BY_SIZE)) expect(page).toMatch(new RegExp(`(level|at|niveau) ${level}`));
  });

  it.each(['en', 'fr'] as const)('names no design that a world may lack, except those it refuses (%s)', (lang) => {
    const page = (words(lang, 'land') + words(lang, 'schemas')).toLowerCase();
    // « ferme » is also a verb and the market is a screen.
    const allowed: string[] = ['mine', 'crystal_extractor', ARTIFICIAL_LAND, 'farm', 'market'];
    for (const key of ALL_BUILDING_KEYS)
      if (!allowed.includes(key)) expect(page).not.toContain(term(lang, key).toLowerCase());
  });
});
