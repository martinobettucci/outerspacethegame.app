/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { INTEL_TIER_STRATEGIC, STAR_FLARE_FRACTION, JUNK_DUMPS_PER_DAY, JUNK_NO_DUMP_STARTER_PC } from '@atg/shared';
import { CODEX_SECTIONS } from './sections';
import { defaultSectionFor } from './route';
import { BookLanguage } from './language';

function page(id: string, lang: 'en' | 'fr' = 'en') {
  const Body = CODEX_SECTIONS.find(section => section.id === id)!.Body;
  return render(<BookLanguage lang={lang}><Body lang={lang} planetId={null} /></BookLanguage>);
}

it('gives the real exclusion, attribution and flare rules on their own screens', () => {
  const cargo = page(defaultSectionFor('galaxy'));
  expect(cargo).toContain(JUNK_NO_DUMP_STARTER_PC + ' pc');
  expect(cargo).toContain('only world');
  expect(cargo).toContain(JUNK_DUMPS_PER_DAY + ' dumps');
  expect(page('flight')).toContain('Cancel claim');
  expect(page('flight')).toContain('below ' + STAR_FLARE_FRACTION * 100 + '%');
  expect(page(defaultSectionFor('combat'))).toContain('Level ' + INTEL_TIER_STRATEGIC);
});

it('gives the same rules with live figures on a French bridge', () => {
  const cargo = page(defaultSectionFor('galaxy'), 'fr');
  expect(cargo).toContain(JUNK_NO_DUMP_STARTER_PC + ' pc');
  expect(cargo).toContain('seul monde de son Souverain');
  expect(cargo).toContain(JUNK_DUMPS_PER_DAY + ' largages');
  const flight = page('flight', 'fr');
  expect(flight).toContain('Annuler la récupération');
  expect(flight).toContain('en dessous de ' + STAR_FLARE_FRACTION * 100);
  expect(page(defaultSectionFor('combat'), 'fr')).toContain('télescope de niveau ' + INTEL_TIER_STRATEGIC);
});
