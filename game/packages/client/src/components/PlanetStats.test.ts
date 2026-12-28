/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md §P0.4 | docs/MVP.md §9 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/MANUAL_PLAN.md §10.4 */
import { describe, expect, it } from 'vitest';
import { NOW, statsWorld } from '../testkit/statsWorld';
import { birthRows, clinicText } from './PlanetStats';
import { shortagesOf } from './Shortages';

describe('the supplies above the tabs', () => {
  const now = NOW, rows = (change: object, lang: 'en' | 'fr' = 'en') => {
    const world = statsWorld();
    world.peoples.next = null;
    Object.assign(world.survivalForecasts, change);
    return shortagesOf(world, lang, now);
  };
  const { food, oxygen } = statsWorld().survivalForecasts;
  const later = new Date(now + 3_600_000).toISOString();

  it('says how long is left, then that nothing is left', () => {
    expect(rows({})).toMatchObject([{ supply: 'food', at: Date.parse(food!.dryAt!), tone: 'warning' }]);
    expect(rows({ food: { ...food!, state: 'countdown' } })).toMatchObject([{ at: null, tone: 'danger' }]);
    expect(rows({ food: { ...food!, state: 'stable', dryAt: null, deathAt: null } })).toEqual([]);
  });

  it('is a danger when air running out would kill, and a warning when the arrivals still serve', () => {
    const air = (deathAt: string | null) => ({ food: null, oxygen: { ...oxygen!, state: 'projected', dryAt: later, instantDeath: true, deathAt } });
    expect(rows(air(later))).toMatchObject([{ supply: 'oxygen', tone: 'danger', who: 'Humans, Vess · die at once' }]);
    expect(rows(air(null), 'fr')).toMatchObject([{ tone: 'warning', who: 'Personne n’en meurt' }]);
  });
});

/** @verifies docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §14.146 */
describe('the factors of births', () => {
  const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');
  const rows = (lang: 'en' | 'fr', change: Partial<Parameters<typeof birthRows>[0]> = {}) => birthRows({
    employedActives: 90, meanEfficiency: 0.8, efficiencyModulator: 0.9, lifeModulator: 0.75, growthModulator: 0.675, ...change,
  } as Parameters<typeof birthRows>[0], lang).map((row) => row.map(plain));

  it('says each factor in words, as a change of the births', () => {
    expect(rows('en')).toEqual([['Efficiency of the crews', '80.0% · −10% births'], ['Local food, water and air', '−25% births']]);
    expect(rows('fr')).toEqual([['Rendement des équipes', '80,0 % · −10 % de naissances'],
      ['Vivres, eau et air produits sur place', '−25 % de naissances']]);
  });

  it('never writes a reduction of zero', () => {
    const whole = rows('en', { meanEfficiency: 1, efficiencyModulator: 1, lifeModulator: 0.9999, growthModulator: 0.9999 });
    expect(whole.map(([, value]) => value)).toEqual(['100.0% · births unchanged', 'births unchanged']);
    expect(rows('fr', { lifeModulator: 1 })[1]![1]).toBe('naissances inchangées');
  });

  it('says that nobody is at work instead of an efficiency nobody measured', () => {
    expect(rows('en', { employedActives: 0, efficiencyModulator: 0.85 })[0]).toEqual(['Nobody at work', '−15% births']);
    expect(rows('fr', { employedActives: 0 })[0]![0]).toBe('Personne au travail');
  });

  it('says when a clinic changes nothing', () => {
    expect(plain(clinicText(0.3, 'en'))).toBe('−30%');
    expect(plain(clinicText(0.3, 'fr'))).toBe('−30 %');
    expect(clinicText(0, 'en')).toBe('no reduction');
    expect(clinicText(0.004, 'fr')).toBe('sans effet');
  });
});
