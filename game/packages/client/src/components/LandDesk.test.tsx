/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { LandReading } from '@atg/shared';
import type { Language } from '../i18n/terms';
import { DarkPlot, LandAlarm, LandDesk } from './LandDesk';

const land = (over: Partial<LandReading> = {}): LandReading => ({
  limit: 3, buildingId: 'l', plots: 2, used: 1, powered: true, cutAt: null, upkeepCells: 8, restartCells: 1 / 3, outAt: null, ...over });
const world = (reading: LandReading | null, cells = 40) =>
  ({ stock: { fuel_cells: { amount: cells, ratePerDay: -8 } }, hibernation: null, land: reading }) as never;
const text = (node: React.ReactElement) => renderToStaticMarkup(node).replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, '’').replace(/\s+/gu, ' ');
const desk = (reading: LandReading | null, lang: Language = 'en') => text(<LandDesk world={world(reading)} lang={lang} />);

describe('the panel of the artificial land', () => {
  it('shows plots, cells and the end of the store', () => {
    const lit = desk(land({ outAt: new Date(Date.now() + 5e6).toISOString() }));
    expect(lit).toContain('The plots have power.');
    expect(lit).toMatch(/Plots open 2 of 3/);
    expect(lit).toMatch(/Plots in use 1 of 2/);
    expect(lit).toMatch(/Fuel cells used a day 8/);
    expect(lit).toContain('Cells run out in');
    expect(desk(land())).toContain('At the present pace the cells do not run out.');
  });

  it('says in both languages what a cut stops, keeps and needs', () => {
    const cut = land({ powered: false, cutAt: '2026-12-28T10:00:00.000Z' });
    expect(desk(cut)).toMatch(/No fuel cells: the plots are dark.*Nothing is lost.*start again on their own.*one game hour/);
    // A third of a tonne reads to the kilo, never short of what is needed.
    expect(desk(cut, 'fr')).toMatch(/avec 0,334\sT en stock/);
    expect(desk(cut, 'fr')).toMatch(/les parcelles sont éteintes.*Rien n’est perdu.*Tout repart seul.*une heure de jeu/);
    expect(text(<LandAlarm land={cut} lang="fr" locate={() => {}} />)).toMatch(/Terre artificielle.*les parcelles sont éteintes/);
    const dark = renderToStaticMarkup(<DarkPlot world={world(cut)} lang="en" locate={() => {}} />);
    expect(dark).toContain('Its team stays with it.');
    expect(dark).toMatch(/<button[^>]*>.*Show the artificial land/);
  });

  it('is absent from a world without any', () => {
    expect(desk(null)).toBe('');
  });
});
