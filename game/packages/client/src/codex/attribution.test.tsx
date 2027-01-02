/** @verifies docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @verifies docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/MANUAL_PLAN.md §10.96 */
import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { INTEL_TIER_STRATEGIC, STAR_FLARE_MIN_FRACTION, STAR_FLARE_MAX_FRACTION } from '@atg/shared';
import { CODEX_SECTIONS } from './sections';
import { defaultSectionFor } from './route';
import { BookLanguage } from './language';

function page(id: string, lang: 'en' | 'fr' = 'en') {
  const Body = CODEX_SECTIONS.find(section => section.id === id)!.Body;
  return render(<BookLanguage lang={lang}><Body lang={lang} planetId={null} /></BookLanguage>);
}

it('says that jettisoned cargo is lost, and gives the attribution and flare rules on their own screens', () => {
  const cargo = page(defaultSectionFor('galaxy'));
  expect(cargo).toContain('Jettisoned cargo scatters and is lost');
  expect(cargo).not.toMatch(/dumps per|founding world|who dumped/);
  expect(page('flight')).toContain('Cancel claim');
  expect(page('flight')).toContain(`between ${STAR_FLARE_MIN_FRACTION * 100}% and ${STAR_FLARE_MAX_FRACTION * 100}%`);
  expect(page('flight')).toContain('reports it as unstable');
  expect(page(defaultSectionFor('combat'))).toContain('Level ' + INTEL_TIER_STRATEGIC);
});

it('gives the same rules with live figures on a French bridge', () => {
  const cargo = page(defaultSectionFor('galaxy'), 'fr');
  expect(cargo).toContain('Le fret largué se disperse et il est perdu');
  expect(cargo).not.toMatch(/largages par|monde fondateur|ceux qui y ont largué/);
  const flight = page('flight', 'fr');
  expect(flight).toContain('Annuler la récupération');
  expect(flight).toContain(`entre ${STAR_FLARE_MIN_FRACTION * 100}\u00a0% et ${STAR_FLARE_MAX_FRACTION * 100}\u00a0%`);
  expect(flight).toContain('la signale instable');
  expect(page(defaultSectionFor('combat'), 'fr')).toContain('télescope de niveau ' + INTEL_TIER_STRATEGIC);
});
