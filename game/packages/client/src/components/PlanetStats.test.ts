/** @verifies docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4 */
import { describe, expect, it } from 'vitest';
import { textFor } from '../i18n/language';
import { birthRows, clinicText, forecastTone, stockOutLabel } from './PlanetStats';

describe('stock-out date of a survival alarm', () => {
  it('is a forecast while something is left and a fact once the clock runs', () => {
    expect(stockOutLabel('projected', textFor('en'))).toBe('Stock-out projected');
    expect(stockOutLabel('countdown', textFor('en'))).toBe('Ran out');
    expect(stockOutLabel('projected', textFor('fr'))).toBe('Rupture prévue');
    expect(stockOutLabel('countdown', textFor('fr'))).toBe('Réserve épuisée le');
  });
});

describe('colour of a survival alarm', () => {
  const air = (deathAt: string | null) => ({ state: 'projected', instantDeath: true, deathAt }) as Parameters<typeof forecastTone>[0];
  it('is a danger when air running out would kill, and a warning when the arrivals still serve', () => {
    expect(forecastTone(air('2026-07-20T00:00:00.000Z'))).toBe('danger');
    expect(forecastTone(air(null))).toBe('warning');
  });
});

/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 */
describe('the factors of births', () => {
  const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');
  const rows = (lang: 'en' | 'fr', change: Partial<Parameters<typeof birthRows>[0]> = {}) => birthRows({
    employedActives: 90, meanEfficiency: 0.8, efficiencyModulator: 0.9, lifeModulator: 0.75, growthModulator: 0.675, ...change,
  } as Parameters<typeof birthRows>[0], lang).map((row) => row.map(plain));

  it('says each factor in words, as a change of the births', () => {
    expect(rows('en')).toEqual([['Work efficiency 80%', '−10% births'],
      ['Local food, water and air', '−25% births'], ['Both together', '−32.5% births']]);
    expect(rows('fr')).toEqual([['Rendement des équipes : 80 %', '−10 % de naissances'],
      ['Vivres, eau et air produits sur place', '−25 % de naissances'], ['Les deux ensemble', '−32,5 % de naissances']]);
  });

  it('never writes a reduction of zero', () => {
    const whole = rows('en', { meanEfficiency: 1, efficiencyModulator: 1, lifeModulator: 0.9999, growthModulator: 0.9999 });
    expect(whole.map(([, value]) => value)).toEqual(['births unchanged', 'births unchanged', 'births unchanged']);
    expect(rows('fr', { lifeModulator: 1 })[1]![1]).toBe('naissances inchangées');
  });

  it('says that nobody is at work instead of an efficiency nobody measured', () => {
    expect(rows('en', { employedActives: 0, efficiencyModulator: 0.85 })[0]).toEqual(['Work efficiency: nobody at work', '−15% births']);
    expect(rows('fr', { employedActives: 0 })[0]![0]).toBe('Rendement des équipes : personne au travail');
  });

  it('says when a clinic changes nothing', () => {
    expect(plain(clinicText(0.3, 'en'))).toBe('−30%');
    expect(plain(clinicText(0.3, 'fr'))).toBe('−30 %');
    expect(clinicText(0, 'en')).toBe('no reduction');
    expect(clinicText(0.004, 'fr')).toBe('sans effet');
  });
});
