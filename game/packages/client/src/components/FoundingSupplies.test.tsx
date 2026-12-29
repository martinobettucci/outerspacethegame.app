/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COLONIZER_ITEM_KEY, COLONY_MIN_SETTLERS, COLONY_SEED_STOCK, CRUSADER, emptyResidents, FOOD_VALUE, PEOPLE_NEEDS } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { bookFor } from '../codex/language';
import { LanguageScope } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { NextBerths } from '../scenes/PlanetView';
import { hull } from '../testkit/fixtures';
import { DurationProvider } from '../hooks/durations';
import { CheckFlight } from '../watch/expeditionReadings';
import { HomeWarning, LastSupplies, SupplyReview, awaitingSupplies, supplyHold } from './FoundingSupplies';
import { ProductionRow } from './Machining';
import { launchEstimate, YardReadout, type LaunchWorld } from './YardReadout';

const { food_2: FOOD, water: WATER, oxygen: AIR } = COLONY_SEED_STOCK as Record<'food_2' | 'water' | 'oxygen', number>;
const read = (node: ReactNode, lang: Language = 'en') =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>).replace(/\u202f|\u00a0/g, ' ');
const review = (props: Partial<Parameters<typeof SupplyReview>[0]>, lang?: Language) =>
  read(<SupplyReview world="Dawn" stock={null} unknown={false} expeditions={1} {...props} />, lang);

describe('founding supplies in the course review', () => {
  it('shows the debit, what stays at home and the world that pays', () => {
    const page = review({ stock: { food_2: FOOD + 10, water: WATER + 11.26, oxygen: AIR } });
    for (const tons of Object.values(COLONY_SEED_STOCK)) expect(page).toContain(`<td>${tons} T</td>`);
    expect(page).toContain('<td>10 T</td>');
    expect(page).toContain('<td>11.2 T</td>');
    expect(page).toContain('Taken from Dawn at launch');
    expect(page).not.toContain('data-short');
  });

  it('keeps every weight on one line with its unit', () => {
    const page = renderToStaticMarkup(<LanguageScope lang="en">
      <SupplyReview world="Dawn" stock={{ food_2: 4, food_3: 100, water: WATER, oxygen: AIR }} unknown={false} expeditions={1} />
    </LanguageScope>);
    const table = page.slice(page.indexOf('<table'), page.indexOf('</table>'));
    expect(table).toMatch(/\d\u00a0T/u);
    expect(table).not.toMatch(/\d T/u);
  });

  it('names the foods that make the meals, and what each weighs', () => {
    // Staple rations: a quarter of their weight feeds nobody, so the load is heavier.
    const page = review({ stock: { food_1: 100, water: WATER, oxygen: AIR } });
    expect(page).toContain(`Real meals<small>Staple rations ${FOOD / FOOD_VALUE.food_1.human} T</small>`);
    expect(page).toContain(`<td>${FOOD} T</td>`);
    expect(page).not.toContain('data-short');
    expect(review({ stock: { food_2: 4, food_3: 100, water: WATER, oxygen: AIR } }))
      .toContain(`<small>Preserved food 4 T</small><small>Cultured meals ${(FOOD - 4) / FOOD_VALUE.food_3.human} T</small>`);
  });

  it('names each shortage and never rounds one down to nothing', () => {
    const page = review({ stock: { food_2: FOOD - 0.03, water: WATER - 7.5 } }, 'fr');
    expect(page).toContain('<strong>0,1 T manquants</strong>');
    expect(page).toContain('<strong>7,5 T manquants</strong>');
    expect(page).toContain(`<strong>${AIR} T manquants</strong>`);
    expect(page.match(/data-short/g)).toHaveLength(3);
  });

  it('writes what leaves in the taken column, and what is missing beside it', () => {
    const page = review({ stock: { food_2: FOOD - 2.2, water: WATER, oxygen: AIR } });
    const food = page.split('<tr').find((row) => row.includes('>Real meals'))!;
    expect(food).toContain('<td>9.8 T</td><td>9.8 T</td><td><strong>2.2 T missing</strong></td>');
  });

  it('asks for one load per expedition', () => {
    expect(review({ stock: { food_2: 2 * FOOD, water: 2 * WATER, oxygen: 2 * AIR }, expeditions: 2 })).toContain(`<td>${2 * FOOD} T</td>`);
  });

  it('separates a pending reading, a failed reading and a departure from elsewhere', () => {
    expect(review({})).toContain('Reading the stock');
    expect(review({ unknown: true })).toContain('The server checks it at launch');
    expect(review({ world: null })).toMatch(/data-alert="true">No founding supplies aboard/);
  });

  it('holds the launch while the stock is unread or short, and leaves a failed reading to the server', () => {
    const full = { food_2: FOOD, water: WATER, oxygen: AIR };
    expect(supplyHold('dawn', undefined, 1)).toBe('reading');
    expect(supplyHold('dawn', { id: 'elsewhere', stock: full }, 1)).toBe('reading');
    expect(supplyHold('dawn', { id: 'dawn', stock: null }, 1)).toBeNull();
    expect(supplyHold('dawn', { id: 'dawn', stock: { ...full, oxygen: AIR - 0.1 } }, 1)).toBe('short');
    expect(supplyHold('dawn', { id: 'dawn', stock: full }, 1)).toBeNull();
    expect(supplyHold('dawn', { id: 'dawn', stock: full }, 2)).toBe('short');
    expect(supplyHold(undefined, undefined, 1)).toBeNull();
  });

  it('concerns only expeditions that have not loaded yet', () => {
    const ark = { hullCategory: 'civil', hullSize: 'm', itemCargo: [COLONIZER_ITEM_KEY] as string[], settlers: COLONY_MIN_SETTLERS, foundingSupplies: null };
    const ships = [hull({ ...ark, id: 'a' }), hull({ ...ark, id: 'b', settlers: 10 }), hull({ ...ark, id: 'c', itemCargo: [] }),
      hull({ ...ark, id: 'd', foundingSupplies: { water: WATER } }), hull({ id: 'e' })];
    expect(awaitingSupplies(ships).map((ship) => ship.id)).toEqual(['a']);
  });
});

describe('what a launch leaves at home', () => {
  const low = [
    { key: 'food', left: 3.27, days: 5 }, { key: 'oxygen', left: 0, days: 0 }, { key: 'fuel', fuelType: 'cold', left: 0, days: null },
  ] as const;
  const warning = (lang?: Language, lows: Parameters<typeof HomeWarning>[0]['low'] = low) =>
    read(<DurationProvider value={24}><HomeWarning world="Dawn" low={lows} /></DurationProvider>, lang);

  it('names the world, each low reserve and both durations, and leaves the order open', () => {
    const page = warning();
    expect(page).toContain('role="note"');
    expect(page).toContain('Little stays on Dawn after this launch');
    // Rounded down: never more than there is.
    expect(page).toMatch(/Real meals: 3\.2 T left, empty in 5 d in game · 5 h real time/);
    expect(page).toContain('Oxygen: empty at launch');
    expect(page).toContain('Fuel (cold): empty at launch');
    expect(page).toContain('You can still launch');
  });

  it('says the same in French', () => {
    const page = warning('fr');
    expect(page).toContain('Il reste peu sur Dawn après ce départ');
    expect(page).toMatch(/Vrais repas : 3,2 T, vide dans 5 j en jeu · 5 h en temps réel/);
    expect(page).toContain('Oxygène : vide dès le départ');
    expect(page).toContain('Carburant (froid) : vide dès le départ');
    expect(page).toContain('Le départ reste possible');
  });

  it('says nothing when enough stays', () => {
    expect(warning('en', [])).toBe('');
  });

  it('stands in the departure review of a fleet, from the figures of the server', () => {
    const plan = { label: 'Dawn wing', from: { x: 0, y: 0 }, to: { x: 4, y: 0 }, distance: 4, speed: 8, delayMs: 1000, arrivals: 1000,
      charges: [], signature: 's', instant: false, expiresAt: 1e6 };
    const page = (home?: object) => read(<CheckFlight lang="en" now={0} pursuit={false} plan={{ ...plan, ...home } as never} />);
    expect(page({ home: { name: 'Dawn', low } })).toContain('Little stays on Dawn after this launch');
    expect(page()).not.toContain('Little stays');
  });

  it('names on each hull of a fleet the goods that the server gave it, in both languages', () => {
    const charge = (name: string, foundingSupplies?: { key: string; tons: number }[]) => ({ id: name, name, speed: 8,
      fuelType: 'cold', consumed: 1, loaded: 0, remaining: 1, days: null, crew: 1, foundingSupplies });
    const plan = { label: 'Dawn wing', from: { x: 0, y: 0 }, to: { x: 4, y: 0 }, distance: 4, speed: 8, delayMs: 1000, arrivals: 1000,
      signature: 's', instant: false, expiresAt: 1e6, charges: [charge('Vess', [{ key: 'food', tons: 10.8 }, { key: 'water', tons: 9.6 }, { key: 'oxygen', tons: 4 }]),
      charge('Shield')] };
    const page = (lang: Language) => read(<CheckFlight lang={lang} now={0} pursuit={false} plan={plan as never} />, lang);
    expect(page('en')).toContain('Founding supplies from port · Real meals 10.8 T · Water 9.6 T · Oxygen 4 T<');
    expect(page('fr')).toContain('Provisions de fondation depuis le port · Vrais repas 10,8 T · Eau 9,6 T · Oxygène 4 T<');
    expect(page('en').match(/Founding supplies from port/g)).toHaveLength(1);
  });
});

describe('founding supplies in the review of an abandonment', () => {
  const full = { food_2: FOOD + 1, water: WATER + 1, oxygen: AIR + 1 };
  const last = (props: Partial<Parameters<typeof LastSupplies>[0]>, lang?: Language) => read(
    <LastSupplies stock={full} category="civil" size="m" items={[COLONIZER_ITEM_KEY]} settlers={COLONY_MIN_SETTLERS} {...props} />, lang);

  it('shows what the last residents take with them', () => {
    expect(last({})).toContain('<td>1 T</td>');
    expect(last({})).toContain('board with the last residents');
    expect(last({})).not.toContain('data-alert');
  });

  it('warns before the order that a missing ton leaves the settlers without a colony', () => {
    expect(last({ stock: { ...full, oxygen: AIR - 1 } })).toContain('1 T missing');
    expect(last({ stock: { ...full, oxygen: AIR - 1 } })).toMatch(/data-alert="true">[^<]*without founding supplies[^<]*cannot found a colony/);
    expect(last({ stock: { ...full, oxygen: AIR - 1 } }, 'fr')).toMatch(/data-alert="true">[^<]*sans provisions de fondation[^<]*ne pourra pas fonder/);
  });

  it('asks for the colonizer and enough settlers before the last boarding', () => {
    for (const props of [{ items: [] }, { settlers: COLONY_MIN_SETTLERS - 1 }]) {
      expect(last(props)).toMatch(new RegExp(`data-alert="true">[^<]*colonizer and at least ${COLONY_MIN_SETTLERS}k settlers`));
      expect(last(props, 'fr')).toMatch(new RegExp(`data-alert="true">[^<]*colonisateur et au moins ${COLONY_MIN_SETTLERS}k colons`));
      expect(last(props)).not.toContain('<table');
    }
  });

  it('says nothing for a hull that never founds a colony', () => {
    expect(last({ category: 'cargo' })).toBe('');
  });
});

describe('leaving the yard', () => {
  const world = (yardExits: PlanetDetail['yardExits']) => ({ name: 'Dawn', yardExits }) as unknown as LaunchWorld;
  const line = (exits: PlanetDetail['yardExits'], category: 'cargo' | 'civil' = 'cargo', lang?: Language) =>
    read(<YardReadout world={world(exits)} category={category} size="m" />, lang);
  it('announces the exit before the order, in both languages', () => {
    expect(line({ s: null, m: 'berth', l: null })).toContain('A berth is free');
    expect(line({ s: null, m: 'vault', l: null })).toContain('goes to a private place');
    expect(line({ s: null, m: null, l: null })).toMatch(/data-exit="none".*takes nothing/);
    expect(line({ s: null, m: null, l: null }, 'cargo', 'fr')).toContain('ne prélève rien');
    expect(line({ s: null, m: null, l: null }, 'civil')).toContain('first departure is allowed');
  });

  /** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3 */
  it('counts the first food of a Crusader in real meals, for the peoples who board', () => {
    const { food: meals, water, oxygen } = CRUSADER.birthStock;
    const stores = (stock: Record<string, number>, vess = 0) => launchEstimate({
      name: 'Dawn', population: 1000, natalEngine: 'cold', carrierMigration: { children: 0, actives: 300, seniors: 0, total: 300 },
      peoples: { counts: { ...emptyResidents(), human: { children: 0, actives: 1000 - vess, seniors: 0 }, vess: { children: 0, actives: vess, seniors: 0 } } },
      stock: Object.fromEntries(Object.entries(stock).map(([key, amount]) => [key, { amount, ratePerDay: 0 }])),
    } as unknown as LaunchWorld).stores;
    const served = (rows: ReturnType<typeof stores>) => Object.fromEntries(rows.map((row) => [row.name, [row.tons, row.cap, row.short]]));
    expect(served(stores({ food_2: 500, water: 500, oxygen: 500 }))).toEqual(
      { food: [meals, meals, false], water: [water, water, false], oxygen: [oxygen, oxygen, false] });
    // The same tonnes of staple rations are three quarters of the meals.
    const [food] = stores({ food_1: meals, water: 500, oxygen: 500 });
    expect(food).toMatchObject({ name: 'food', short: true });
    expect(food!.tons).toBeCloseTo(meals * FOOD_VALUE.food_1.human);
    // The Vess eat less, and breathe less.
    expect(stores({ food_3: 500, water: 500, oxygen: 500 }, 1000)[0]!.cap).toBeCloseTo((meals * PEOPLE_NEEDS.vess.food) / PEOPLE_NEEDS.human.food);
  });

  it('tells a finished hull that waits from work in progress', () => {
    const ticket = { id: '1', hostId: null, completesAt: '2026-01-01T00:00:00Z', order: null, waitingForExit: true as const };
    // The list of works holds several hulls, so each line names its own.
    expect(read(<ProductionRow label="Keel · cargo M" ticket={ticket as never} />)).toContain('Keel · cargo M · Hull finished. Waiting for a free berth');
    expect(read(<ProductionRow label="Keel" details ticket={ticket as never} />)).not.toContain('Keel');
  });
});

describe('the next berths of a colony', () => {
  const planet = (level: number, max: number, status = 'active') => ({
    buildings: [{ id: 'p', key: 'spaceport', level, status }], tech: { maxLevel: { spaceport: max } },
  }) as unknown as PlanetDetail;
  const next = (...args: Parameters<typeof planet>) => read(<NextBerths planet={planet(...args)} open={() => {}} />);
  it('names the level and the size only when this world can build it', () => {
    expect(next(1, 3)).toContain('Spaceport level 2 adds berths for size M hulls');
    expect(next(2, 3)).toContain('Spaceport level 3 adds berths for size L hulls');
    expect(next(1, 1)).toBe('');
    expect(next(3, 3)).toBe('');
    expect(next(1, 3, 'constructing')).toBe('');
  });
});

it('explains the home warning in the handbook', () => {
  expect(bookFor('en').c.flight.homeLeft).toMatch(/leaves too little.*you can still launch/i);
  expect(bookFor('fr').c.flight.homeLeft).toMatch(/laisse trop peu.*le départ reste possible/i);
});

it('explains both rules in the handbook without a figure of its own', () => {
  // A ship can take the berth that a finished hull was going to use.
  expect(bookFor('en').c.buildings.yardExit).toContain('or another ship takes it');
  expect(bookFor('fr').c.buildings.yardExit).toContain('ou si un autre vaisseau la prend');
  for (const lang of ['en', 'fr'] as const) {
    const { c } = bookFor(lang);
    for (const text of [c.flight.founding, c.buildings.yardExit]) {
      expect(text.length).toBeGreaterThan(200);
      expect(text).not.toMatch(/\d/);
    }
  }
});
