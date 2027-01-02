/** @verifies docs/BACKLOG.md#O6-71 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md §P0.4 | docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/MANUAL_PLAN.md §§5/10.32 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlanetIntel } from '@atg/shared';
import { LanguageScope } from '../i18n/session';
import { Observation } from './Report';

const report = {
  tier: 4,
  x: 10,
  y: 20,
  climate: 'temperate',
  size: 'm',
  tiles: 12,
  tilesUsed: 1,
  spaceportOpen: null,
  buildings: [{ key: 'crystal_extractor', level: 2, status: 'active' }],
  deposits: [{ resource: 'crystal_nox', initialT: 900, remainingT: 800, dryAt: null }],
  techDna: { available: ['unit_tank_combined', 'colony_program'], maxLevel: { unit_tank_combined: 3 } },
  marketPairs: [{ give: 'ore', get: 'steel_l' }],
} as unknown as PlanetIntel;
const read = (lang: 'en' | 'fr') =>
  renderToStaticMarkup(
    <LanguageScope lang={lang}>
      <Observation report={report} />
    </LanguageScope>,
  );

describe('a survey copy received from another Sovereign', () => {
  it('uses the names of the chart report in English', () => {
    const page = read('en');
    for (const words of ['Nox crystal', 'Crystal extractor · L2', 'Combined tank · L3', 'Colony program · L1', 'Temperate'])
      expect(page).toContain(words);
    expect(page).not.toMatch(/unit tank/i);
  });
  it('uses the reader’s language', () => {
    const page = read('fr');
    for (const words of ['Extracteur de cristaux · N2', 'En activité', 'Char polyvalent · N3', 'Programme colonial · N1', 'Tempéré', 'Minerai'])
      expect(page).toContain(words);
    expect(page).not.toMatch(/crystal nox|tank|temperate|colony|>Ore/i);
  });
});
