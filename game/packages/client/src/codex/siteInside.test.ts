/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/MANUAL_PLAN.md §10.214 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/MANUAL_PLAN.md §10.214 */
import { WORKS_SHARES } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { crewWords } from '../i18n/construction';
import { worksLabels } from '../i18n/worksLabels';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a building site in %s', (lang, book) => {
  const [structure, semi] = [WORKS_SHARES.structure * 100, WORKS_SHARES.semi * 100];
  const text = book.buildings.insideSite(structure, semi), low = text.toLowerCase(), say = <T>(en: T, fr: T) => (lang === 'fr' ? fr : en);
  it('takes the two turns of the works from the shared rules, and gives no other figure', () => {
    expect(text.match(/\d+/g)).toEqual([String(structure), String(semi)]);
    expect(book.buildings.insideSite(31, 77).match(/\d+/g)).toEqual(['31', '77']);
  });
  it('names the three unfinished stages as the panel does', () => {
    for (const stage of ['grounds', 'structure', 'semi'] as const) expect(low, stage).toContain(worksLabels[lang].stage[stage].toLowerCase());
  });
  it('says who works there, what lies on the ground, what stops it and what follows', () => {
    for (const word of say(
      ['any building', 'the hour and the weather of this world', 'the crew you sent', 'already taken', 'still need', 'one lamp', 'the finished room', 'back to the colony'],
      ['tout bâtiment', 'l’heure et la météo de ce monde', 'l’équipe que vous avez envoyée', 'déjà pris', 'manque encore', 'une seule lampe', 'la salle terminée', 'à la colonie'],
    )) expect(low, word).toContain(word);
    expect(text).toContain(crewWords[lang].suspend); expect(text).toContain(crewWords[lang].resume);
  });
  it('hints at nothing that waits to be found, and names no building', () => {
    expect(low).not.toMatch(/undiscovered|hidden|secret|unknown|inconnu|caché|découvrir|casino|stargate|terraform|porte des étoiles/u);
  });
  it('is on the page of the buildings', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideSite(');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3)).toContain(say('A first building site opens too.', 'Un premier chantier se visite aussi.'));
  });
});
