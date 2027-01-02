/** @spec docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/MANUAL_PLAN.md §10.209 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/MANUAL_PLAN.md §10.209 */
import { buildableSizes, GEAR } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { interiorLabels } from '../i18n/interiorLabels';
import { term } from '../i18n/catalogue';
import { CODEX_FACTS } from './facts';
import { codexEn } from './strings';
import { codexFr } from './stringsFr';

describe.each([['en', codexEn], ['fr', codexFr]] as const)('the passage on the inside of a shipyard in %s', (lang, book) => {
  const text = book.buildings.insideYard(CODEX_FACTS.yardSizes), low = text.toLowerCase();
  it('takes the largest hull of each level from the rules, and gives no other figure', () => {
    expect(CODEX_FACTS.yardSizes).toEqual(([1, 2, 3] as const).map((level) => buildableSizes(level).at(-1)!.toUpperCase()));
    expect(book.buildings.insideYard(['X', 'Y', 'Z'])).toContain(lang === 'fr' ? 'taille X au niveau 1, taille Y au niveau 2, taille Z au niveau 3' : 'size X at level 1, size Y at level 2, size Z at level 3');
    expect(text.match(/\d+/g)).toEqual(['1', '2', '3']);
    expect(text).not.toMatch(/%/u);
  });
  it('tells the five stages in the order of the slip, and why a slip is bare', () => {
    const stages = lang === 'fr' ? ['la quille', 'les membrures', 'le bordé', 'ses moteurs', 'la coque fermée'] : ['the keel', 'the frames', 'the plates', 'its engines', 'the closed hull'];
    const at = stages.map((s) => low.indexOf(s));
    expect(Math.min(...at)).toBeGreaterThan(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(text).toContain(lang === 'fr' ? 'Une cale sans coque indique qu’aucune commande n’a commencé.' : 'A slip without a hull means that no order has begun.');
  });
  it('tells of an open slip under its portal and its two cranes, and of no hall', () => {
    for (const word of lang === 'fr' ? ['en plein air', 'le portique', 'grue à flèche', 'grue à tour', 'poste de contrôle', 'la pluie et la neige ne changent rien au travail'] : ['in the open', 'the portal', 'jib crane', 'tower crane', 'control house', 'rain and snow change nothing in the work']) expect(low, word).toContain(word);
    expect(low).not.toMatch(lang === 'fr' ? /halle|hangar|une porte|pont roulant/u : /\bhall\b|hangar|\bgate\b/u);
  });
  it('names no accessory, and announces nothing', () => {
    for (const item of Object.values(GEAR)) if (item.fabricator === 'shipyard') expect(low, item.key).not.toContain(term(lang, item.key).toLowerCase());
    expect(low).not.toMatch(/not yet|later|soon|bientôt|pas encore|plus tard/u);
  });
  it('names the objects as the room does', () => {
    const words = interiorLabels[lang];
    for (const name of [words.desks.bench, words.desks.shift, words.desks.level]) expect(low, name).toContain(name.split(/ · | : |: /)[0]!.toLowerCase());
  });
  it('is on the page of the buildings, whose first lines name the shipyard among the rooms to enter', () => {
    expect(readFileSync(new URL('./sections.tsx', import.meta.url), 'utf8')).toContain('c.buildings.insideYard(CODEX_FACTS.yardSizes)');
    expect(book.buildings.interior(24, 2, [1], [1], 3, 3).split('\n\n')[0]).toContain(lang === 'fr' ? 'un chantier naval' : 'shipyard');
  });
});
