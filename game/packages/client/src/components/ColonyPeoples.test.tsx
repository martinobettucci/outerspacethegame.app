/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHASSIS_PARTS_T, emptyResidents, PEOPLE_NEEDS, SILICON_ORDERS, type SiliconLane } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { CODEX_FACTS } from '../codex/facts';
import { peoplesCopy } from '../codex/peoplesCopy';
import { peopleLabels } from '../i18n/peopleLabels';
import { LanguageScope } from '../i18n/session';
import { partyNeeds } from '../registry/partyNeeds';
import { ColonyPeoples, PeopleMix, countsOf, weight } from './ColonyPeoples';

type Lang = 'en' | 'fr';
const plain = (html: string) => html.replace(/[\s\u00a0\u202f]+/g, ' ');
const nobody = { children: 0, actives: 0, seniors: 0 };
const mixed = { human: { children: 60, actives: 110, seniors: 40 }, forged: { children: 0, actives: 40, seniors: 3 },
  vess: { children: 20, actives: 30, seniors: 10 } };
const estimates = SILICON_ORDERS.map((order) => ({ order: [...order] as SiliconLane[],
  parts: order[0] === 'parts' ? 1 : 0.25, meals: order[0] === 'meals' ? 1 : 0.1, emergency: 1, cellsPerDay: order[0] === 'fleet' ? 0.4 : 0 }));

function peoples(change: Partial<PlanetDetail['peoples']> = {}): PlanetDetail['peoples'] {
  return {
    counts: mixed, boardable: emptyResidents(), forged: { awake: 30, standby: 10, maintained: 0.5 }, vessEmergency: 0.25,
    needs: { food: 0.2, cultured: 0.05, water: 0.3, oxygen: 0.2, cells: 0.04, coolant: 0.01, parts: 0.016 },
    next: { supply: 'cells', at: '2026-12-25T21:07:00.000Z', now: false },
    workshop: { capacity: 4, order: 12, hold: 'steel_l' },
    silicon: { order: ['parts', 'meals', 'fleet'], stockT: 1, floorT: 0.02, short: true, estimates },
    ...change,
  } as PlanetDetail['peoples'];
}
const panel = (lang: Lang, change?: Partial<PlanetDetail['peoples']>, world: Partial<PlanetDetail> = {}) =>
  plain(renderToStaticMarkup(<LanguageScope lang={lang}><ColonyPeoples planet={{ id: 'home', climate: 'hot', population: 313,
    clockDeadlines: {}, peoples: peoples(change), ...world } as unknown as PlanetDetail} /></LanguageScope>));
const card = (html: string, people: string) => html.split('data-people="').find((part) => part.startsWith(`${people}"`))!.split('</article>')[0]!;

describe('the peoples of a world', () => {
  it('counts each people and gives it only its own needs', () => {
    const html = panel('en');
    expect(card(html, 'human')).toContain('210k');
    expect(card(html, 'human')).not.toMatch(/Fuel cells|Silicon parts|Cultured/);
    expect(card(html, 'forged')).toMatch(/Fuel cells.*Coolant water.*Silicon parts/);
    expect(card(html, 'forged')).not.toMatch(/>Food|Oxygen/);
    expect(card(html, 'vess')).toContain('Cultured meals');
    expect(card(html, 'vess')).not.toContain('Fuel cells');
  });

  it('shows the Forged by their state and never by an age', () => {
    const forged = card(panel('en'), 'forged');
    expect(forged).toMatch(/In service<\/dt><dd>30k/);
    expect(forged).toMatch(/On standby<\/dt><dd>10k/);
    expect(forged).toMatch(/Worn out<\/dt><dd>3k/);
    expect(forged).toContain('50%');
    expect(forged).not.toMatch(/Children|Seniors|Working age/);
  });

  it('names the next shortage and what it stops, and says when there is none', () => {
    expect(panel('en')).toMatch(/Next shortage · Fuel cells.*Dec 25, 2026, 21:07 UTC.*The Forged go on standby/);
    expect(panel('fr')).toMatch(/Prochaine pénurie · Piles à combustible.*Les Forgés passent en veille/);
    expect(panel('en', { next: null })).toContain('None at the current flows.');
    expect(panel('en', { next: { supply: 'water', at: '2026-12-25T21:07:00.000Z', now: true } })).toContain('Short now');
  });

  it('says why the workshop waits', () => {
    expect(panel('en')).toContain('Waiting for stock · Light steel.');
    expect(panel('en', { workshop: { capacity: 0, order: 0, hold: null } })).toContain('Build a workshop and assign a crew to it.');
    expect(panel('en', { workshop: { capacity: 4, order: 2, hold: 'room' } })).toContain('This world is full.');
    expect(panel('en', { workshop: { capacity: 4, order: 0, hold: null } })).not.toMatch(/Cancel the rest|Waiting for stock/);
  });

  it('ranks the three uses of silicon, and hides them where only humans live', () => {
    const html = panel('en');
    const at = ['Parts for the Forged', 'Meals for the Vess', 'Fuel cells and other industries'].map((lane) => html.indexOf(`<strong>${lane}`));
    expect(at.every((x, i) => x > 0 && (i === 0 || x > at[i - 1]!))).toBe(true);
    expect(html).toContain('The last 20 kg stay reserved');
    expect(html).toContain('This order applies now.');
    const alone = panel('en', { counts: { ...mixed, forged: nobody, vess: nobody }, silicon: null });
    expect(alone).not.toContain('silicon-order');
    expect(alone.match(/None here/g)).toHaveLength(2);
  });

  it('labels every control and heading in both languages', () => {
    const keys = (value: unknown): unknown => value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, keys(inner)])) : typeof value;
    expect(keys(peopleLabels.fr)).toEqual(keys(peopleLabels.en));
    expect(panel('fr')).toMatch(/aria-label="Monter · Repas des Vess"/);
    expect(panel('fr')).toMatch(/aria-label="Forgés à construire \(milliers\)"/);
  });

  it('lists only the peoples that are there', () => {
    const html = plain(renderToStaticMarkup(<LanguageScope lang="en"><PeopleMix counts={countsOf({ ...mixed, vess: nobody })} /></LanguageScope>));
    expect(html).toMatch(/Humans <strong>210k.*Forged <strong>43k/);
    expect(html).not.toContain('Vess');
  });

  it('reads small amounts in kilograms', () => {
    expect(plain(weight('en', 0.0004))).toBe('0.4 kg');
    expect(plain(weight('en', 2.5))).toBe('2.5 T');
  });
});

describe('a landing party by people', () => {
  it('asks no food nor air for the Forged, and counts coolant as water', () => {
    const party = partyNeeds([{ ...emptyResidents(), forged: { children: 0, actives: 100, seniors: 0 } }]);
    expect(party.foodT).toBe(0);
    expect(party.oxygenT).toBe(0);
    expect(party.waterT).toBeCloseTo(100 * PEOPLE_NEEDS.forged.water!, 9);
  });
});

describe('the peoples in the Codex', () => {
  it('reads every figure from the live rules', () => {
    for (const lang of ['en', 'fr'] as const) {
      const text = plain(JSON.stringify(peoplesCopy(lang)));
      expect(text).not.toMatch(/undefined|NaN|\[object/);
      expect(text).toContain(`${CHASSIS_PARTS_T * 100 * 1000} kg`);
      expect(text).toContain(plain(`${CODEX_FACTS.peoples.forgedOutput * 100}${lang === 'fr' ? ' ' : ''}%`));
    }
    expect(peoplesCopy('fr').paragraphs).toHaveLength(peoplesCopy('en').paragraphs.length);
    expect(peoplesCopy('fr').facts).toHaveLength(peoplesCopy('en').facts.length);
  });
});
