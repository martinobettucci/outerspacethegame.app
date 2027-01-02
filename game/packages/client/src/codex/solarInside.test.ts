/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('visiting the solar field in %s', (lang, book) => {
  const b = book.buildings;
  it('starts on the Buildings page, by the other places to enter', () => {
    expect(b.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un champ solaire' : 'solar field');
    const page = readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8');
    expect(page).toContain('c.buildings.insideSolar');
  });
  it('follows the moving light to the racks and gives the names on the signs', () => {
    const low = b.insideSolar.toLowerCase(), names = interiorLabels[lang].desks;
    for (const desk of [names.power, names.guard, names.level, names.stand])
      expect(low).toContain(desk.split(' · ')[0]!.toLowerCase());
    const words = lang === 'fr' ? ['panneaux', 'nuit', 'ventilateur', 'câbles', 'râteliers', 'à plat', 'bobine']
      : ['panels', 'night', 'fan', 'cables', 'racks', 'flat', 'coil'];
    for (const word of words) expect(low).toContain(word);
    expect(low).not.toMatch(/[0-9%]|battery|batterie|not yet|pas encore|bientôt|soon/u);
  });
});
