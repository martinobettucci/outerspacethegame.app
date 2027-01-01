/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { term } from '../i18n/catalogue';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('inside the weapon foundry in %s', (lang, book) => {
  const text = book.buildings.insideFoundry.toLowerCase();
  it('only tells what one can see, hear and open', () => {
    for (const key of ['weapon_foundry', 'salvo_router']) expect(text).toContain(term(lang, key).toLowerCase());
    expect(text).not.toMatch(/[0-9%_]|not open|pas encore|locked|débloquer/u);
    const words = lang === 'fr'
      ? ['jauge', 'tube', 'frettes', 'bouche', 'établi', 'modules', 'contacts', 'registre', 'réserve privée', 'étagère', 'équipe', 'niveau', 'garnison', 'réparations']
      : ['gauge', 'barrel', 'bands', 'muzzle', 'bench', 'modules', 'contacts', 'book', 'private store', 'shelf', 'crew', 'level', 'garrison', 'repairs'];
    for (const word of words) expect(text).toContain(word);
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideFoundry.split');
  });
});
