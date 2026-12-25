/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COLONIZER_ITEM_KEY, COLONY_MIN_SETTLERS, COLONY_SEED_STOCK } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { bookFor } from '../codex/language';
import { LanguageScope } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { NextBerths } from '../scenes/PlanetView';
import { hull } from '../testkit/fixtures';
import { LastSupplies, SupplyReview, awaitingSupplies, supplyHold } from './FoundingSupplies';
import { ProductionRow } from './Machining';
import { YardReadout, type LaunchWorld } from './YardReadout';

const read = (node: ReactNode, lang: Language = 'en') =>
  renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>).replace(/\u202f|\u00a0/g, ' ');
const review = (props: Partial<Parameters<typeof SupplyReview>[0]>, lang?: Language) =>
  read(<SupplyReview world="Dawn" stock={null} unknown={false} expeditions={1} {...props} />, lang);

describe('founding supplies in the course review', () => {
  it('shows the debit, what stays at home and the world that pays', () => {
    const page = review({ stock: { food_1: 40, water: 41.26, oxygen: 20 } });
    for (const tons of Object.values(COLONY_SEED_STOCK)) expect(page).toContain(`<td>${tons} T</td>`);
    expect(page).toContain('<td>10 T</td>');
    expect(page).toContain('<td>11.2 T</td>');
    expect(page).toContain('Taken from Dawn at launch');
    expect(page).not.toContain('data-short');
  });

  it('names each shortage and never rounds one down to nothing', () => {
    const page = review({ stock: { food_1: 29.97, water: 12.5 } }, 'fr');
    expect(page).toContain('<strong>0,1 T manquants</strong>');
    expect(page).toContain('<strong>17,5 T manquants</strong>');
    expect(page).toContain('<strong>20 T manquants</strong>');
    expect(page.match(/data-short/g)).toHaveLength(3);
  });

  it('asks for one load per expedition', () => {
    expect(review({ stock: { food_1: 60, water: 60, oxygen: 40 }, expeditions: 2 })).toContain('<td>60 T</td>');
  });

  it('separates a pending reading, a failed reading and a departure from elsewhere', () => {
    expect(review({})).toContain('Reading the stock');
    expect(review({ unknown: true })).toContain('The server checks it at launch');
    expect(review({ world: null })).toMatch(/data-alert="true">No founding supplies aboard/);
  });

  it('holds the launch while the stock is unread or short, and leaves a failed reading to the server', () => {
    const full = { food_1: 30, water: 30, oxygen: 20 };
    expect(supplyHold('dawn', undefined, 1)).toBe('reading');
    expect(supplyHold('dawn', { id: 'elsewhere', stock: full }, 1)).toBe('reading');
    expect(supplyHold('dawn', { id: 'dawn', stock: null }, 1)).toBeNull();
    expect(supplyHold('dawn', { id: 'dawn', stock: { ...full, oxygen: 19.9 } }, 1)).toBe('short');
    expect(supplyHold('dawn', { id: 'dawn', stock: full }, 1)).toBeNull();
    expect(supplyHold('dawn', { id: 'dawn', stock: full }, 2)).toBe('short');
    expect(supplyHold(undefined, undefined, 1)).toBeNull();
  });

  it('concerns only expeditions that have not loaded yet', () => {
    const ark = { hullCategory: 'civil', hullSize: 'm', itemCargo: [COLONIZER_ITEM_KEY] as string[], settlers: COLONY_MIN_SETTLERS, foundingSupplies: null };
    const ships = [hull({ ...ark, id: 'a' }), hull({ ...ark, id: 'b', settlers: 10 }), hull({ ...ark, id: 'c', itemCargo: [] }),
      hull({ ...ark, id: 'd', foundingSupplies: { water: 30 } }), hull({ id: 'e' })];
    expect(awaitingSupplies(ships).map((ship) => ship.id)).toEqual(['a']);
  });
});

describe('founding supplies in the review of an abandonment', () => {
  const full = { food_1: 31, water: 31, oxygen: 21 };
  const last = (props: Partial<Parameters<typeof LastSupplies>[0]>, lang?: Language) => read(
    <LastSupplies stock={full} category="civil" size="m" items={[COLONIZER_ITEM_KEY]} settlers={COLONY_MIN_SETTLERS} {...props} />, lang);

  it('shows what the last residents take with them', () => {
    expect(last({})).toContain('<td>1 T</td>');
    expect(last({})).toContain('board with the last residents');
    expect(last({})).not.toContain('data-alert');
  });

  it('warns before the order that a missing ton leaves the settlers without a colony', () => {
    expect(last({ stock: { ...full, oxygen: 19 } })).toContain('1 T missing');
    expect(last({ stock: { ...full, oxygen: 19 } })).toMatch(/data-alert="true">[^<]*without founding supplies[^<]*cannot found a colony/);
    expect(last({ stock: { ...full, oxygen: 19 } }, 'fr')).toMatch(/data-alert="true">[^<]*sans provisions de fondation[^<]*ne pourra pas fonder/);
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
