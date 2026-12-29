/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.128 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §§5/10.98 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHASSIS_PARTS_T, emptyResidents, keptForPeople, PEOPLE_NEEDS, residentNeeds, type Trade, type Trades, RECYCLE_SHARE } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { CODEX_FACTS } from '../codex/facts';
import { peoplesCopy } from '../codex/peoplesCopy';
import { peopleLabels } from '../i18n/peopleLabels';
import { mountScreen } from '../testkit/liveScreen';
import { ForgedNotice, ForgedPace, ForgedSplit } from './ForgedReading';
import { LanguageScope } from '../i18n/session';
import { partyNeeds } from '../registry/partyNeeds';
import { ColonyPeoples, DeskPeople, PeopleMix, countsOf, weight } from './ColonyPeoples';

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
const panel = (lang: Lang, change?: Partial<PlanetDetail['peoples']>, world: Partial<PlanetDetail> = {}) =>
  plain(renderToStaticMarkup(<LanguageScope lang={lang}><ColonyPeoples planet={{ id: 'home', climate: 'hot', population: 313,
    clockDeadlines: {}, peoples: peoples(change), ...world } as unknown as PlanetDetail} /></LanguageScope>));
const card = (html: string, people: string) => html.split('data-people="').find((part) => part.startsWith(`${people}"`))!.split('</article>')[0]!;

describe('the peoples of a world', () => {
  it('counts each people and gives it only its own needs', () => {
    const html = panel('en');
    expect(card(html, 'human')).toContain('210k');
    expect(card(html, 'human')).not.toMatch(/Fuel cells|Silicon parts/);
    expect(card(html, 'forged')).toMatch(/Fuel cells.*Coolant water.*Silicon parts/);
    expect(card(html, 'forged')).not.toMatch(/meals|Oxygen/);
    expect(card(html, 'vess')).toContain('Real meals');
    expect(card(html, 'vess')).not.toContain('Fuel cells');
  });

  /** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.150 */
  it('says what each people eats, what each food is worth to it, and how much of its ration is served', () => {
    const table = (lang: Lang, people: string) => panel(lang).split(`data-testid="table-${people}"`)[1]!.split('</dl>')[0]!
      .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    const human = table('en', 'human');
    expect(human).toMatch(/Preserved food 50 kg .*100%.*Staple rations 100 kg .*75%.*Cultured meals 50 kg .*50%/);
    // The ration is the one the needs line writes, for a whole number of residents.
    expect(human).toContain('128 kg / 170 kg');
    expect(table('en', 'vess')).toMatch(/Cultured meals 50 kg .*100%.*38 kg \/ 38 kg/);
    expect(table('fr', 'human')).toMatch(/Conserves 50 kg .*100 %.*Rations de base 100 kg .*75 %.*Repas de culture 50 kg .*50 %/);
    // The Forged eat nothing: no table for them.
    expect(panel('en')).not.toContain('data-testid="table-forged"');
    expect(panel('en')).toMatch(/data-tone="danger"><dt>[^<]*<\/dt><dd>128 kg/);
    expect(panel('en', { table: { served: { human: 0, vess: 0 }, eaten: { human: {}, vess: {} } } })).toContain('people-table__none');
  });

  it('shows the Forged by their state and never by an age', () => {
    const forged = card(panel('en'), 'forged');
    const text = forged.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    expect(text).toMatch(/Total 43k.*In service 40k.*Worn out 3k/);
    expect(text).toContain('Those in service include 10k on standby.');
    expect(forged).toContain('forged-bar');
    expect(forged).toContain('50%');
    expect(forged).not.toMatch(/Children|Seniors|Working age/);
  });

  it('names the next shortage and what it stops, and says when there is none', () => {
    expect(panel('en')).toMatch(/Next shortage · Fuel cells.*Dec 25, 2026, 21:07 UTC.*The Forged go on standby/);
    expect(panel('fr')).toMatch(/Prochaine pénurie · Piles à combustible.*Les Forgés passent en veille/);
    expect(panel('en', { next: null })).toContain('None at the current flows.');
    expect(panel('en', { next: { supply: 'water', at: '2026-12-25T21:07:00.000Z', now: true } })).toContain('Short now');
  });

  const desk = (lang: Lang, workshop: Partial<PlanetDetail['peoples']['workshop']> = {}) => panel(lang, { workshop: {
    capacity: 4, order: 0, overhauls: 0, hold: null, crew: { state: 'best', crew: 28, best: 28 },
    recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 }, ...workshop } })
    .split('data-testid="forged-workshop"')[1]!.split('</article>')[0]!;
  const orderKey = (html: string) => html.match(/<button[^>]*>(Order|Commander)<\/button>/)![0];

  it('says why the workshop waits', () => {
    expect(panel('en')).toContain('Waiting for stock · Light steel.');
    expect(desk('en', { order: 2, hold: 'room' })).toContain('This world is full.');
    expect(desk('en')).not.toMatch(/Cancel the rest|Waiting for stock|people-hold/);
  });

  it('says what share of the day the overhauls take, when they take any', () => {
    expect(desk('en', { capacity: 4, overhauls: 4 })).toContain('Overhauls take 100% of the day’s work.');
    expect(desk('en', { capacity: 4, overhauls: 1 })).toContain('Overhauls take 25% of the day’s work.');
    expect(desk('fr', { capacity: 4, overhauls: 1 })).toContain('Les révisions prennent 25 % du travail du jour.');
    expect(desk('en', { capacity: 4, overhauls: 0.01 })).not.toContain('Overhauls take');
    expect(desk('en', { capacity: 0, overhauls: 0 })).not.toContain('Overhauls take');
  });

  it('tells apart no workshop, no crew, a crew too small and one too large, in both languages', () => {
    const cases = [
      ['none', 0, 0, 'Build a workshop.', 'Construisez un atelier.'],
      ['empty', 0, 0, 'The workshop has no crew. It works best with 28k.', 'L’atelier n’a pas d’équipe. Il travaille au mieux avec 28k.'],
      ['small', 4, 0.708, 'The crew of 4k is too small. The workshop works best with 28k.', 'L’équipe de 4k est trop petite. L’atelier travaille au mieux avec 28k.'],
      ['large', 40, 0.541, 'The crew of 40k is too large. The workshop works best with 28k.', 'L’équipe de 40k est trop nombreuse. L’atelier travaille au mieux avec 28k.'],
    ] as const;
    for (const [state, crew, capacity, en, fr] of cases) {
      const workshop = { capacity, crew: { state, crew, best: state === 'none' ? 0 : 28 } };
      expect(desk('en', workshop)).toContain(en);
      expect(desk('fr', workshop)).toContain(fr);
      expect(orderKey(desk('en', workshop)).includes('disabled')).toBe(capacity === 0);
    }
  });

  it('keeps the crew and the missing material as two sentences', () => {
    const html = desk('en', { capacity: 0.541, order: 3, hold: 'steel_l', crew: { state: 'large', crew: 40, best: 28 } });
    expect(html).toContain('The crew of 40k is too large.');
    expect(html).toContain('Waiting for stock · Light steel.');
  });

  it('shows the work and the order as served, down to one inhabitant', () => {
    expect(desk('en', { capacity: 0.541, order: 9.459 })).toMatch(/Work each day<\/dt><dd>0\.541k<.*Still to build<\/dt><dd>9\.459k</);
    expect(desk('fr', { capacity: 0.541, order: 9.459 })).toMatch(/Travail par jour<\/dt><dd>0,541k<.*Restent à construire<\/dt><dd>9,459k</);
  });

  it('leaves the workshop alone after the next shortage in both languages', () => {
    for (const lang of ['en', 'fr'] as const) {
      const html = panel(lang, { next: { supply: 'parts', at: '2026-12-25T21:07:00.000Z', now: false } });
      expect(html).toContain(peopleLabels[lang].goods.parts);
      expect(html).toMatch(/data-testid="next-shortage".*21:07 UTC.*<\/article><article [^>]*data-testid="forged-workshop"/);
      expect(html).not.toContain('silicon-order');
    }
    const alone = panel('en', { counts: { ...mixed, forged: nobody, vess: nobody } });
    expect(alone.match(/None here/g)).toHaveLength(2);
  });

  it('labels every control and heading in both languages', () => {
    const keys = (value: unknown): unknown => value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, keys(inner)])) : typeof value;
    expect(keys(peopleLabels.fr)).toEqual(keys(peopleLabels.en));
    expect(panel('fr')).toMatch(/aria-label="Forgés à construire \(milliers\)"/);
  });

  it('lists only the peoples that are there', () => {
    const html = plain(renderToStaticMarkup(<LanguageScope lang="en"><PeopleMix counts={countsOf({ ...mixed, vess: nobody })} forged={mixed.forged} /></LanguageScope>));
    expect(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).toMatch(/Humans 210k.*Forged Total 43k.*In service 40k.*Worn out 3k/);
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
    panel(lang, { trades: roll, counts, needs }, { pyramid: { children: 80, actives: 190, seniors: 53 }, buildings,
      worksStore: { stock, base: {}, kept: keptForPeople(needs), queue: [], dayMs: 86400000 } } as unknown as Partial<PlanetDetail>)
      .split('data-testid="trade-school"')[1]!;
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

  it('names the pupils and the retired specialists only when there are some', () => {
    expect(plain(school('en', mixed).replace(/<[^>]*>/g, ' '))).toContain('Engineers: 3k retired');
    expect(plain(school('fr', mixed).replace(/<[^>]*>/g, ' '))).toContain('En formation 2k');
    expect(school('en')).not.toMatch(/in training|retired/);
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

it('points to the available plan once, then to an idle workshop, with no order or sound', async () => {
  const census = { ...mixed, forged: { children: 0, actives: 28.4, seniors: 25.6 } };
  const morning = { worn: 0.284, overhauled: 0, built: 0 };
  const planet = { buildings: [], peoples: peoples(), ageForecast: { points: [{ residents: census }],
    movements: { forged: morning } } } as unknown as PlanetDetail;
  let visits = 0;
  const screen = await mountScreen(lang =>
    <ForgedNotice lang={lang} planet={planet} onWorkshop={() => { visits++; }} />);
  try {
    expect(screen.all('[role="note"]')).toHaveLength(1);
    expect(screen.find('[role="note"]').textContent).toContain('47.4%');
    expect(screen.all('[role="alert"]')).toHaveLength(0);
    await screen.press(screen.find('button', 'Show workshop plan'));
    expect(visits).toBe(1);
    planet.buildings = [{ key: 'workshop' }] as PlanetDetail['buildings'];
    await screen.speak('fr');
    await screen.press(screen.find('button', 'Ouvrir l’atelier'));
    expect(visits).toBe(2);
    morning.overhauled = 0.284;
    await screen.speak('en');
    expect(screen.all('[role="note"]')).toHaveLength(0);
    expect(screen.requests).toEqual([]);
  } finally { await screen.close(); }
});

it('tells an empty service apart from a steady one', () => {
  const show = (actives: number) => renderToStaticMarkup(<ForgedPace lang="en" counts={{ actives, seniors: 54 }}
    day={{ worn: 0, overhauled: 0, built: 0 }} />);
  expect(show(0)).toContain('None left in service');
  const overhauling = renderToStaticMarkup(<ForgedPace lang="en" counts={{ actives: 0, seniors: 54 }}
    day={{ worn: 0, overhauled: 4, built: 0 }} />);
  expect(overhauling).toMatch(/None left in service.*No net loss.*Overhauls/);
  expect(show(20)).toContain('No net loss');
  expect(show(0) + show(20)).not.toMatch(/in game|NaN|Infinity/);
});

it.each(['en', 'fr'] as const)('reads the actual census in the surface inspector and yields the notice to stats · %s', lang => {
  const counts = { ...mixed, forged: { children: 0, actives: 28.4, seniors: 25.6 } };
  const planet = { buildings: [], peoples: peoples(), ageForecast: { points: [{ residents: counts }],
    movements: { forged: { worn: 0.284, overhauled: 0, built: 0 } } } } as unknown as PlanetDetail;
  const read = (statsOpen: boolean) => plain(renderToStaticMarkup(<LanguageScope lang={lang}>
    <DeskPeople planet={planet} statsOpen={statsOpen} onWorkshop={() => {}} /></LanguageScope>));
  const html = read(false);
  expect(html).toMatch(lang === 'fr' ? /54k.*28,4k.*25,6k.*0,284k.*100 j.*naissances/ : /54k.*28.4k.*25.6k.*0.284k.*100 d.*Births/);
  expect(html.match(/data-testid="forged-warning"/g)).toHaveLength(1);
  expect(read(true)).not.toContain('data-testid="forged-warning"');
});

it('fills the full bar below a thousand residents, even when only one person is left', () => {
  for (const [actives, seniors, expected] of [[0.003, 0.001, 0.75], [0, 0.001, 0], [0.001, 0, 1]] as const) {
    const html = renderToStaticMarkup(<ForgedSplit lang="en" counts={{ actives, seniors }} />);
    const shares = [...html.matchAll(/flex-grow:([.0-9]+)/g)].map(([, value]) => Number(value));
    expect(shares).toEqual([expected, 1 - expected]);
  }
});
