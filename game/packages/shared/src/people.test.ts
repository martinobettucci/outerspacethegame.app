/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
import { describe, expect, it } from 'vitest';
import { PEOPLE_UNIT, people, peoplePlural, peopleUnit } from './people.js';

describe('inhabitants are written in thousands', () => {
  it('adds the unit to the whole number, never converting to millions', () => {
    expect(PEOPLE_UNIT).toBe('k');
    expect(people(178, 'en')).toBe('178k');
    expect(people(18, 'fr')).toBe('18k');
    expect(people(1, 'en')).toBe('1k');
    expect(people(12_300, 'en')).toBe('12,300k');
    expect(people(12_300, 'fr')).toBe('12\u202f300k');
    expect(people(2_500_000, 'en')).toBe('2,500,000k');
  });

  it('keeps zero bare, including what rounds to zero', () => {
    for (const count of [0, -0, 0.4, -0.4]) {
      expect(people(count, 'en')).toBe('0');
      expect(people(count, 'fr')).toBe('0');
    }
  });

  it('rounds to whole people unless the screen keeps decimals', () => {
    expect(people(343.7, 'en')).toBe('344k');
    expect(people(0.5, 'en')).toBe('1k');
    expect(people(3.46, 'en', 1)).toBe('3.5k');
    expect(people(3.46, 'fr', 1)).toBe('3,5k');
    expect(people(3, 'fr', 1)).toBe('3k');
    expect(people(0.04, 'fr', 1)).toBe('0');
    expect(people(-2, 'en')).toBe('-2k');
  });

  it('adds the unit to a figure formatted elsewhere', () => {
    expect(peopleUnit('12300')).toBe('12300k');
    expect(peopleUnit('2.500')).toBe('2.500k');
    expect(peopleUnit('0')).toBe('0');
    expect(peopleUnit('?')).toBe('?');
    expect(peopleUnit('\u2014')).toBe('\u2014');
  });

  it('shows a dash for an unreadable count', () => {
    for (const count of [Number.NaN, Infinity, -Infinity]) expect(people(count, 'en')).toBe('\u2014');
  });

  it('agrees the noun: thousands are plural, French nothing is singular', () => {
    expect(peoplePlural(1, 'en')).toBe(true);
    expect(peoplePlural(1, 'fr')).toBe(true);
    expect(peoplePlural(0, 'en')).toBe(true);
    expect(peoplePlural(0, 'fr')).toBe(false);
    expect(peoplePlural(0.4, 'fr')).toBe(false);
    expect(peoplePlural(0.4, 'fr', 1)).toBe(true);
  });
});
