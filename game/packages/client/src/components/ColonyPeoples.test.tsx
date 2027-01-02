/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 */
/** @verifies docs/BACKLOG.md#O2-56 | docs/DESIGN_SYSTEM_APP.md §14.213 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @verifies docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.128 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHASSIS_PARTS_T, emptyResidents, keptForPeople, PEOPLE_NEEDS, residentNeeds, type Trade, type Trades, RECYCLE_SHARE } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { CODEX_FACTS } from '../codex/facts';
import { peoplesCopy } from '../codex/peoplesCopy';
import { peopleLabels } from '../i18n/peopleLabels';
import { LanguageScope } from '../i18n/session';
import { partyNeeds } from '../registry/partyNeeds';
import { weight } from '../i18n/displayUnits';
import { countsOf, lacksWorkshop } from './colonyCensus';
import { PeopleMix } from './ColonyPeoples';
import { NeedsTable } from './NeedsTable';
import { flowLines, PeopleFlow, wholeParts } from './PeopleFlow';
import { TradeMap } from './TradeMap';
import { WorkshopDesk } from './WorkshopDesk';

type Lang = 'en' | 'fr';
const plain = (html: string) => html.replace(/[\s\u00a0\u202f]+/g, ' ');
const nobody = { children: 0, actives: 0, seniors: 0 };
const mixed = { human: { children: 60, actives: 110, seniors: 40 }, forged: { children: 0, actives: 40, seniors: 3 },
  vess: { children: 20, actives: 30, seniors: 10 } };

function peoples(change: Partial<PlanetDetail['peoples']> = {}): PlanetDetail['peoples'] {
  return {
    counts: mixed, boardable: emptyResidents(), forged: { awake: 30, standby: 10, maintained: 0.5 },
    needs: { food: 0.25, meals: { human: 0.2, vess: 0.05 }, water: 0.3, oxygen: 0.2, cells: 0.04, coolant: 0.01, parts: 0.016 },
    next: { supply: 'cells', at: '2026-12-25T21:07:00.000Z', now: false },
    workshop: { capacity: 4, order: 12, overhauls: 0, hold: 'steel_l', crew: { state: 'best', crew: 28, best: 28 },
      recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } },
    table: { served: { human: 0.15, vess: 0.05 }, eaten: { human: { food_1: 0.1, food_2: 0.05, food_3: 0.05 }, vess: { food_3: 0.05 } } },
    ...change,
  } as PlanetDetail['peoples'];
}
const home = (change?: Partial<PlanetDetail['peoples']>, world: Partial<PlanetDetail> = {}) => ({ id: 'home', climate: 'hot', population: 313,
  clockDeadlines: {}, buildings: [], peoples: peoples(change), ...world }) as unknown as PlanetDetail;
const show = (lang: Lang, node: ReactNode) => plain(renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>));
const words = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const needs = (lang: Lang, change?: Partial<PlanetDetail['peoples']>, world?: Partial<PlanetDetail>) =>
  show(lang, <NeedsTable planet={home(change, world)} lang={lang} />);
const row = (html: string, people: string) => html.split('data-people="').find((part) => part.startsWith(`${people}"`))!.split('</tr>')[0]!;

describe('the peoples of a world', () => {
  it('gives each people only its own needs, one column for each good', () => {
    const html = needs('en');
    expect(words(html.split('<tbody>')[0]!)).toMatch(/Meals and needs.*People Real meals Water Oxygen Fuel cells Silicon parts/);
    const wanted = (people: string) => [...row(html, people).matchAll(/data-need="(\w+)"/g)].map(([, need]) => need);
    expect(wanted('human')).toEqual(['meals', 'water', 'oxygen']);
    expect(wanted('vess')).toEqual(['meals', 'water', 'oxygen']);
    expect(wanted('forged')).toEqual(['water', 'cells', 'parts']);
  });

  /** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
  it('says how much of its ration each people receives, in red when it is short', () => {
    const meals = (html: string, people: string) => row(html, people).split('data-need="meals"')[1]!.split('</td>')[0]!;
    // The ration for a whole number of residents.
    expect(words(meals(needs('en'), 'human'))).toContain('128 kg / 170 kg short');
    expect(meals(needs('en'), 'human')).toContain('data-short="true"');
    expect(words(meals(needs('fr'), 'human'))).toContain('128 kg / 170 kg manque');
    expect(words(meals(needs('en'), 'vess'))).toContain('38 kg / 38 kg');
    expect(meals(needs('en'), 'vess')).not.toContain('data-short');
    const nothing = needs('en', { table: { served: { human: 0, vess: 0 }, eaten: { human: {}, vess: {} } } });
    expect(words(meals(nothing, 'vess'))).toContain('0 kg / 38 kg short');
  });

  it('reads the other goods from the lines of the ledger, and says when there is none', () => {
    const ledger = { fuel_cells: { made: [], daily: [], used: [{ source: { kind: 'people', people: 'forged' }, tPerDay: 0.003 }] } };
    const cells = (html: string) => words(row(html, 'forged').split('data-need="cells"')[1]!.split('</td>')[0]!);
    expect(cells(needs('en', {}, { ledger } as unknown as Partial<PlanetDetail>))).toMatch(/3 kg \/ [\d.]+ kg short/);
    expect(cells(needs('en'))).toMatch(/— \/ [\d.]+ kg/);
  });

  it('draws the Forged like the others, by their state and never by an age', () => {
    const flow = { human: { born: 1, toActives: 2, toSeniors: 1.5, seniorDeaths: 0.5 }, vess: { born: 0, toActives: 0, toSeniors: 0, seniorDeaths: 0 },
      forged: { built: 3, worn: 0.4, overhauled: 0 } };
    const line = (people: string, lang: Lang = 'en') => words(show(lang, <PeopleFlow lang={lang} lines={flowLines(mixed, flow)} />)
      .split('data-people="').find((part) => part.startsWith(`${people}"`))!.split('</ol>')[0]!);
    expect(line('forged')).toMatch(/Forged 43k 3k built 40k In service 0\.4k wear out 0 overhauled 3k Worn out/);
    expect(line('human')).toMatch(/Humans 210k 1k born 60k Children 2k grow up 110k Adults 1\.5k grow old 40k Seniors 0\.5k die of age/);
    expect(line('human', 'fr')).toMatch(/Humains 210k 1k naissent 60k Enfants 2k grandissent 110k Adultes 1,5k vieillissent 40k Seniors 0,5k meurent âgés/);
    // A passenger list has no movement: the boxes stand alone.
    expect(show('en', <PeopleFlow lang="en" lines={flowLines(mixed)} />)).not.toContain('data-pass');
  });

  // @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193
  it('ends the line of the Forged with those recycled today, only when there are some', () => {
    const still = { born: 0, toActives: 0, toSeniors: 0, seniorDeaths: 0 };
    const line = (lang: Lang, recycled?: number) => words(show(lang, <PeopleFlow lang={lang} lines={flowLines(mixed,
      { human: still, vess: still, forged: { built: 0, worn: 0, overhauled: 0, recycled } })} />));
    expect(line('en', 4)).toMatch(/Worn out 4k recycled/);
    expect(line('fr', 4)).toMatch(/Usés 4k recyclés/);
    for (const none of [undefined, 0]) expect(line('en', none)).not.toContain('recycled');
  });

  it('rounds the ages of a line so that they add up to its total', () => {
    for (const counts of [{ children: 90, actives: 189.7, seniors: 64 }, { children: 0, actives: 22.3, seniors: 31.7 },
      { children: 0.0004, actives: 0.003, seniors: 0.001 }, { children: 33.4, actives: 33.4, seniors: 33.4 }]) {
      const { total, parts } = wholeParts(counts);
      expect(parts.children + parts.actives + parts.seniors).toBeCloseTo(total, 9);
      expect(total).toBeCloseTo(counts.children + counts.actives + counts.seniors, total < 10 ? 2 : 0);
    }
  });

  const desk = (lang: Lang, workshop: Partial<PlanetDetail['peoples']['workshop']> = {}) => show(lang, <WorkshopDesk lang={lang} planet={home({ workshop: {
    capacity: 4, order: 0, overhauls: 0, hold: null, crew: { state: 'best', crew: 28, best: 28 },
    recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 }, ...workshop } })} />);
  const orderKey = (html: string) => html.match(/<button[^>]*>(Order|Commander)<\/button>/)![0];

  it('says why the workshop waits', () => {
    expect(desk('en', { order: 2, hold: 'steel_l' })).toContain('Waiting for stock · Light steel.');
    expect(desk('en', { order: 2, hold: 'room' })).toContain('This world is full.');
    expect(desk('en')).not.toMatch(/Cancel the rest|Waiting for stock|workshop-desk__hold/);
  });

  it('says what share of the day the overhauls take, when they take any', () => {
    expect(desk('en', { capacity: 4, overhauls: 4 })).toContain('Overhauls take 100% of the day’s work.');
    expect(desk('en', { capacity: 4, overhauls: 1 })).toContain('Overhauls take 25% of the day’s work.');
    expect(desk('fr', { capacity: 4, overhauls: 1 })).toContain('Les révisions prennent 25 % du travail du jour.');
    expect(desk('en', { capacity: 4, overhauls: 0.01 })).not.toContain('Overhauls take');
    expect(desk('en', { capacity: 0, overhauls: 0 })).not.toContain('Overhauls take');
  });

  it('tells apart no crew, a crew too small and one too large, in both languages', () => {
    const cases = [
      ['empty', 0, 0, 'The workshop has no crew.', 'L’atelier n’a pas d’équipe.'],
      ['small', 4, 0.708, 'The crew is too small.', 'L’équipe est trop petite.'],
      ['large', 40, 0.541, 'The crew is too large.', 'L’équipe est trop nombreuse.'],
    ] as const;
    for (const [state, crew, capacity, en, fr] of cases) {
      const workshop = { capacity, crew: { state, crew, best: 28 } };
      expect(desk('en', workshop)).toContain(en);
      expect(desk('fr', workshop)).toContain(fr);
      expect(orderKey(desk('en', workshop)).includes('disabled')).toBe(capacity === 0);
    }
  });

  it('keeps the crew and the missing material as two sentences', () => {
    const html = desk('en', { capacity: 0.541, order: 3, hold: 'steel_l', crew: { state: 'large', crew: 40, best: 28 } });
    expect(html).toContain('The crew is too large.');
    expect(html).toContain('Waiting for stock · Light steel.');
  });

  it('shows the work and the order as served, down to one inhabitant', () => {
    expect(desk('en', { capacity: 0.541, order: 9.459 })).toMatch(/Work each day<\/dt><dd>0\.541k<.*Still to build<\/dt><dd>9\.459k</);
    expect(desk('fr', { capacity: 0.541, order: 9.459 })).toMatch(/Travail par jour<\/dt><dd>0,541k<.*Restent à construire<\/dt><dd>9,459k</);
  });

  it('labels every control and heading in both languages', () => {
    const keys = (value: unknown): unknown => value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, keys(inner)])) : typeof value;
    expect(keys(peopleLabels.fr)).toEqual(keys(peopleLabels.en));
    expect(desk('fr')).toMatch(/aria-label="Forgés à construire \(milliers\)"/);
  });

  it('lists only the peoples that are there', () => {
    const html = show('en', <PeopleMix counts={countsOf({ ...mixed, vess: nobody })} />);
    // Name and total, the Forged like the others.
    expect(words(html).trim()).toBe('Humans 210k Forged 43k');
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
  it('explains who gets silicon first and how the rest is shared', () => {
    expect(peoplesCopy('en').paragraphs.join(' ')).toMatch(/parts for the Forged first.*in proportion to their needs/);
    expect(peoplesCopy('fr').paragraphs.join(' ')).toMatch(/d’abord aux pièces des Forgés.*en proportion de leurs besoins/);
  });

  it('applies the daily wear percentages only to awake Forged, including in the quick reference', () => {
    const en = peoplesCopy('en'), fr = peoplesCopy('fr');
    expect(en.paragraphs.join(' ')).not.toContain('A Forged in service wears out');
    expect(fr.paragraphs.join(' ')).not.toContain('Un Forgé en service s’use');
    expect(en.facts.find(([label]) => label?.includes('wear'))?.[0]).toContain('awake Forged');
    expect(fr.facts.find(([label]) => label?.includes('Usure'))?.[0]).toContain('Forgés éveillés');
  });

  // @verifies docs/BACKLOG.md#O5-44 | docs/MANUAL_PLAN.md §10.171
  it('teaches recycling with the shares of the live rules', () => {
    const half = RECYCLE_SHARE.inService * 100, quarter = RECYCLE_SHARE.worn * 100;
    for (const lang of ['en', 'fr'] as const) {
      const unit = lang === 'fr' ? ' %' : '%', copy = peoplesCopy(lang);
      const text = plain(copy.paragraphs.join(' '));
      expect(text).toContain(lang === 'en' ? 'Recycle' : 'Recycler');
      expect(text).toContain(`${half}${unit}`);
      expect(text).toContain(`${quarter}${unit}`);
      expect(copy.facts.map(([, value]) => plain(value!))).toContain(`${half}${unit} / ${quarter}${unit}`);
    }
  });

  it('reads every figure from the live rules', () => {
    for (const lang of ['en', 'fr'] as const) {
      const text = plain(JSON.stringify(peoplesCopy(lang)));
      expect(text).not.toMatch(/undefined|NaN|\[object/);
      expect(text).toContain(`${CHASSIS_PARTS_T * 100 * 1000} kg`);
      expect(text).toContain(plain(`${CODEX_FACTS.peoples.forgedOutput * 100}${lang === 'fr' ? ' ' : ''}%`));
    }
    expect(peoplesCopy('fr').paragraphs).toHaveLength(peoplesCopy('en').paragraphs.length);
    for (const [lang, label] of [['en', 'by level of a workshop at its best crew, 70% of its posts'],
      ['fr', 'selon le niveau d’un atelier à sa meilleure équipe, 70 % de ses postes']] as const) {
      const [name, value] = peoplesCopy(lang).facts.find(([name]) => plain(name!).includes(label))!;
      expect(name).toBeDefined();
      expect(plain(value!)).toBe('4k / 10k / 20k');
      expect(plain(peoplesCopy(lang).paragraphs.join(' '))).not.toContain(lang === 'en' ? 'on the day it is finished' : 'le jour où il est terminé');
    }
    expect(peoplesCopy('fr').facts).toHaveLength(peoplesCopy('en').facts.length);
  });
});

/** @verifies docs/BACKLOG.md#O2-48 | docs/BACKLOG.md#O1-97 | docs/DESIGN_SYSTEM_APP.md §§14.134, 14.146 */
describe('the trades of a world', () => {
  const housing = [{ key: 'residential', status: 'active' }];
  const counts = { ...peoples().counts, human: { ...peoples().counts.human, actives: 120 } };
  const needs = residentNeeds(counts, false, 0);
  const school = (lang: Lang, roll: Trades = {}, buildings: unknown[] = housing, stock = {}) =>
    show(lang, <TradeMap busy={false} send={() => undefined} planet={home({ trades: roll, counts, needs }, { pyramid: { children: 80, actives: 190, seniors: 53 }, buildings,
      worksStore: { stock, base: {}, kept: keptForPeople(needs), queue: [], dayMs: 86400000 } } as unknown as Partial<PlanetDetail>)} />);
  const handles = (html: string) => html.match(/<[^>]*role="slider"[^>]*>/g)!;
  const corner = (html: string, trade: Trade) => html.split(`data-corner="${trade}"`)[1]!.split('data-corner="')[0]!.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  const mixed: Trades = { active: { engineer: 57 }, senior: { engineer: 3 }, training: { medic: 2 },
    target: { civilian: 40, engineer: 60, medic: 0, official: 0, soldier: 0 } };

  it('sets the shares on five handles, never in a field to type in', () => {
    const html = school('en', mixed);
    expect(html).not.toContain('<input');
    expect(handles(html).map((handle) => /aria-label="([^"]*)"/.exec(handle)![1])).toEqual(
      ['Civilians', 'Engineers', 'Medics', 'Officials', 'Soldiers'].map((name) => `${name} · Target share`));
    for (const handle of handles(html)) expect(handle).toMatch(/tabindex="0".*aria-valuemin="0".*aria-valuemax="100"/);
    expect(handles(html)[1]).toContain('aria-valuenow="60"');
    expect(handles(html)[1]).toContain('aria-valuetext="Engineers today 30%, mining +5%. Once trained 60%, mining +10%."');
    expect(handles(school('fr', mixed))[0]).toMatch(/aria-valuetext="Civils aujourd’hui 70\s%, tous les travaux. Après formation 40\s%, tous les travaux."/);
  });

  it('puts present figures first and names the gain after training', () => {
    const html = school('en', mixed);
    expect(corner(html, 'engineer')).toMatch(/Engineers 30% Today · 57k mining \+5% Once trained 60% mining \+10%/);
    expect(corner(html, 'medic')).toContain('food, medicine: no gain');
    expect(corner(html, 'civilian')).toMatch(/Civilians 70% Today · 133k every job Once trained 40%/);
    expect(corner(school('fr', mixed), 'engineer')).toMatch(/Ingénieurs 30 % Aujourd’hui · 57k extraction \+5 % Après formation 60 % extraction \+10 %/);
  });

  it('starts from the shares of the day when no order has been given', () => {
    const html = school('en');
    expect(handles(html).map((handle) => /aria-valuenow="(\d+)"/.exec(handle)![1])).toEqual(['100', '0', '0', '0', '0']);
  });

  it('keeps the key quiet until a share changes, beside a reset', () => {
    const html = school('en', mixed);
    expect(html).toMatch(/<button[^>]*data-testid="trade-send"[^>]*aria-disabled="true"/);
    expect(html).toMatch(/<button[^>]*data-testid="trade-reset"[^>]*aria-disabled="true"/);
    expect(plain(html.replace(/<[^>]*>/g, ' '))).toMatch(/Set shares.*No change to send.*Reset/);
  });

  it('names the class once and the retired specialists only when there are some', () => {
    const en = plain(school('en', mixed).replace(/<[^>]*>/g, ' ')), fr = plain(school('fr', mixed).replace(/<[^>]*>/g, ' '));
    expect(en).toContain('Engineers: 3k retired');
    // Lessons over, before the count: no other line counts these pupils.
    expect(en).toContain('In class: 2k Medics');
    expect(en.match(/2k/g)).toHaveLength(1);
    expect(fr).toContain('En classe : 2k Médecins');
    expect(school('en')).not.toMatch(/In class|retired/);
    expect(school('en')).toContain('an extra ration');
  });

  it('says that the order waits for housing when none is in service', () => {
    const waits = 'No housing in service: the order waits for it. Nobody is trained until then.';
    expect(school('en', {}, [])).toContain(waits);
    expect(school('fr', {}, [{ key: 'residential', status: 'under_construction' }]))
      .toContain('Aucun logement en service : l’ordre l’attend. Personne n’est formé d’ici là.');
    expect(school('en')).not.toContain(waits);
  });

  it('reads the real shortage for each people or both, and stops warning once seats are filled', () => {
    const ordered = { target: mixed.target! };
    expect(school('en', ordered)).toContain('Waiting for food and fuel cells');
    expect(school('fr', ordered, housing, { fuel_cells: 5 })).toContain('En attente de vivres · 0 sur 114k formés');
    expect(school('en', ordered, housing, { food_1: 5 })).toContain('Waiting for fuel cells · 0 of 114k trained');
    expect(school('en', ordered, housing, { food_1: 5, fuel_cells: 5 })).toContain('Enough through the last class');
    expect(school('en', { active: { engineer: 57 }, senior: { engineer: 3 } })).not.toContain('Waiting for');
    expect(school('en', { active: { engineer: 114 }, target: mixed.target! })).toContain('Targets met · 114k of 114k trained');
    expect(school('en', mixed)).toContain('Course paid in full');
  });
});

it('calls for a workshop only on a world that wears its Forged out and has none', () => {
  const census = { ...mixed, forged: { children: 0, actives: 28.4, seniors: 25.6 } };
  const world = (day: object, buildings: unknown[] = []) => ({ buildings, peoples: peoples(),
    ageForecast: { points: [{ residents: census }], movements: { forged: { worn: 0.284, overhauled: 0, built: 0, ...day } } } }) as unknown as PlanetDetail;
  expect(lacksWorkshop(world({}))).toBe(true);
  expect(lacksWorkshop(world({ overhauled: 0.284 }))).toBe(false);
  expect(lacksWorkshop(world({}, [{ key: 'workshop' }]))).toBe(false);
});

it('fills the whole line below a thousand residents, even when only one person is left', () => {
  for (const [actives, seniors, expected] of [[0.003, 0.001, 0.75], [0, 0.001, 0], [0.001, 0, 1]] as const) {
    const html = renderToStaticMarkup(<PeopleFlow lang="en" lines={flowLines({ ...emptyResidents(), forged: { children: 0, actives, seniors } })} />);
    const shares = [...html.matchAll(/--share:([.0-9]+)/g)].map(([, value]) => Number(value));
    expect(shares).toEqual([expected, 1 - expected]);
  }
});
