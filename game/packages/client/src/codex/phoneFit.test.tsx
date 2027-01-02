/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BookLanguage } from './language';
import { CODEX_SECTIONS } from './sections';
import { readerPages } from './topics';

const pages = [
  ['flight', 'Drive line names the engine', 'ligne Moteur indique'],
  ['combat', 'above the battle map', 'au-dessus de la carte du combat'],
  ['buildings', 'above the plots', 'au-dessus des parcelles'],
  ['buildings', 'Tab to reach a plot', 'Tab pour atteindre une parcelle'],
  ['buildings', 'stage and percentage', 'étape et le pourcentage'],
  ['buildings', 'below a kilogram', 'inférieure au kilo'],
  ['efficiency', 'Used above', 'Consommé au-dessus'],
  ['discovery', 'service pier', 'ponton de service'],
  ['crusader', 'Used above', 'Consommé au-dessus'],
] as const;

describe.each(['en', 'fr'] as const)('finding the first readings in the %s handbook', lang => {
  it.each(pages)('on the %s page, explains %s', (id, en, fr) => {
    const { Body } = readerPages(CODEX_SECTIONS, false, id === 'crusader').find(p => p.id === id)!;
    const text = renderToStaticMarkup(<BookLanguage lang={lang}><Body planetId={null} lang={lang} /></BookLanguage>)
      .replace(/<[^>]*>/g, ' ').replace(/\s+/gu, ' ');
    expect(text.includes(lang === 'fr' ? fr : en)).toBe(true);
    if (id !== 'crusader') expect(text).not.toMatch(/Upper decks|Ponts supérieurs/);
  });
});
