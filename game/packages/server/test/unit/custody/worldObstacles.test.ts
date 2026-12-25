/** @verifies docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { refusals } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import {
  allObstacles,
  isWorldObstacles,
  worldRefusal,
  worldObstacle,
  worldRisk,
  type WorldObstacles,
  type WorldRisk,
} from '../../../src/custody/worldObstacles.js';

type Code = keyof WorldObstacles;

// Expectations are restated here on purpose, so that an accidental change to the
// module's order or severities fails instead of being mirrored by the tests.
const ORDER: readonly Code[] = [
  'home',
  'dead',
  'pending',
  'titleLost',
  'underAttack',
  'inTransfer',
  'inCustody',
  'pledges',
  'openMarket',
  'outstandingContract',
  'alreadyHeld',
];

const EXPECTED_RISK: Readonly<Record<Code, WorldRisk>> = {
  home: 'warning',
  dead: 'critical',
  pending: 'info',
  titleLost: 'critical',
  underAttack: 'critical',
  inTransfer: 'warning',
  inCustody: 'critical',
  pledges: 'warning',
  openMarket: 'warning',
  outstandingContract: 'warning',
  alreadyHeld: 'info',
};

const RANK: Readonly<Record<WorldRisk, number>> = { none: 0, info: 1, warning: 2, critical: 3 };

const LANGUAGES: readonly WorldLanguage[] = ['en', 'fr'];

const PAIRS: [Code, Code][] = ORDER.flatMap((first, index) =>
  ORDER.slice(index + 1).map((second): [Code, Code] => [first, second]),
);

const ORDERED_PAIRS: [Code, Code][] = PAIRS.flatMap(([a, b]): [Code, Code][] => [
  [a, b],
  [b, a],
]);

function stateWith(...present: readonly Code[]): WorldObstacles {
  const state: WorldObstacles = {
    home: false,
    dead: false,
    pending: false,
    titleLost: false,
    underAttack: false,
    inTransfer: false,
    inCustody: false,
    pledges: false,
    openMarket: false,
    outstandingContract: false,
    alreadyHeld: false,
  };
  for (const code of present) state[code] = true;
  return state;
}

/** Passes runtime data that the type system would reject. */
function untyped(value: unknown): WorldObstacles {
  return value as WorldObstacles;
}

describe('eligible world', () => {
  it('has no obstacle and no risk', () => {
    const state = stateWith();
    expect(worldObstacle(state)).toBeNull();
    expect(allObstacles(state)).toEqual([]);
    expect(worldRisk(state)).toBe('none');
  });
});

describe('single obstacle', () => {
  it.each([...ORDER])('%s is reported alone with its severity', (code) => {
    const state = stateWith(code);
    expect(worldObstacle(state)).toBe(code);
    expect(allObstacles(state)).toEqual([code]);
    expect(worldRisk(state)).toBe(EXPECTED_RISK[code]);
  });
});

describe('simultaneous obstacles', () => {
  it('enumerates all 55 pairs', () => {
    expect(PAIRS).toHaveLength(55);
  });

  it.each(PAIRS)('%s takes priority over %s', (first, second) => {
    const state = stateWith(second, first);
    expect(worldObstacle(state)).toBe(first);
    expect(allObstacles(state)).toEqual([first, second]);
    const worst = Math.max(RANK[EXPECTED_RISK[first]], RANK[EXPECTED_RISK[second]]);
    expect(RANK[worldRisk(state)]).toBe(worst);
  });

  it('is correct for all 2048 combinations', () => {
    for (let mask = 0; mask < 2 ** ORDER.length; mask += 1) {
      const expected = ORDER.filter((_, bit) => (mask & (1 << bit)) !== 0);
      const state = stateWith(...expected);
      expect(allObstacles(state)).toEqual(expected);
      expect(worldObstacle(state)).toBe(expected[0] ?? null);
    }
  });

  it('does not depend on property insertion order', () => {
    const reversed = untyped(Object.fromEntries(ORDER.map((code) => [code, true]).reverse()));
    expect(worldObstacle(reversed)).toBe('home');
    expect(allObstacles(reversed)).toEqual(ORDER);
  });
});

describe('stale decisions', () => {
  it.each([...ORDER])('an earlier approval does not survive the arrival of %s', (code) => {
    const state = stateWith();
    expect(worldObstacle(state)).toBeNull();
    state[code] = true;
    expect(worldObstacle(state)).toBe(code);
    expect(worldRisk(state)).toBe(EXPECTED_RISK[code]);
    state[code] = false;
    expect(worldObstacle(state)).toBeNull();
  });

  it.each(ORDERED_PAIRS)('%s resolved while %s appears is still refused', (before, after) => {
    const previewed = stateWith(before);
    const current = stateWith(after);
    expect(worldObstacle(previewed)).toBe(before);
    expect(worldObstacle(current)).toBe(after);
    expect(allObstacles(current)).toEqual([after]);
    expect(worldObstacle(previewed)).toBe(before);
  });

  it.each(PAIRS)('resolving %s reveals %s', (first, second) => {
    const state = stateWith(first, second);
    expect(worldObstacle(state)).toBe(first);
    state[first] = false;
    expect(worldObstacle(state)).toBe(second);
  });

  it('returns an independent list on each call', () => {
    const state = stateWith('dead', 'pledges');
    allObstacles(state).length = 0;
    expect(allObstacles(state)).toEqual(['dead', 'pledges']);
  });

  it('accepts a frozen snapshot', () => {
    const state = Object.freeze(stateWith('openMarket'));
    expect(worldObstacle(state)).toBe('openMarket');
    expect(allObstacles(state)).toEqual(['openMarket']);
    expect(worldRisk(state)).toBe('warning');
  });
});

describe('malformed state fails closed', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'home'],
    ['a number', 0],
    ['false', false],
    ['an empty array', []],
    ['an empty object', {}],
    ['inherited flags', Object.create(stateWith())],
  ])('%s reports every obstacle', (_label, value: unknown) => {
    expect(isWorldObstacles(value)).toBe(false);
    expect(worldObstacle(untyped(value))).toBe('home');
    expect(allObstacles(untyped(value))).toEqual(ORDER);
    expect(worldRisk(untyped(value))).toBe('critical');
  });

  it.each([...ORDER])('a missing %s flag blocks', (code) => {
    const entries = Object.entries(stateWith()).filter(([key]) => key !== code);
    const state = untyped(Object.fromEntries(entries));
    expect(isWorldObstacles(state)).toBe(false);
    expect(worldObstacle(state)).toBe(code);
    expect(worldRisk(state)).toBe('critical');
  });

  it.each([...ORDER])('a non-boolean %s flag blocks', (code) => {
    for (const value of [undefined, null, 0, 1, '', 'false', Number.NaN, {}, []]) {
      const state = untyped({ ...stateWith(), [code]: value });
      expect(isWorldObstacles(state)).toBe(false);
      expect(worldObstacle(state)).toBe(code);
      expect(worldRisk(state)).toBe('critical');
    }
  });

  it('ignores unrelated extra properties', () => {
    const state = { ...stateWith(), name: 'example' };
    expect(isWorldObstacles(state)).toBe(true);
    expect(worldObstacle(state)).toBeNull();
  });
});

const worldAdvice = (code: Code, language: 'en' | 'fr') => worldRefusal(code)[language];
const unverifiedAdvice = (language: 'en' | 'fr') => refusals.worlds.unverified[language];

describe('advice', () => {
  it('gives each obstacle its own copy in each language', () => {
    const copy = LANGUAGES.flatMap((language) => [
      ...ORDER.map((code) => worldAdvice(code, language)),
      unverifiedAdvice(language),
    ]);
    expect(new Set(copy).size).toBe((ORDER.length + 1) * LANGUAGES.length);
  });

  it.each([...ORDER])('%s is a short statement and a remedy, without raw data', (code) => {
    for (const language of LANGUAGES) {
      const advice = worldAdvice(code, language);
      expect(advice).toMatch(/^\p{Lu}[^.]+\. \p{Lu}[^.]+\.$/u);
      expect(advice.length).toBeLessThanOrEqual(120);
      expect(advice).not.toMatch(/[\d{}<>$@/_]/);
    }
  });

  it('pins representative copy', () => {
    expect(worldAdvice('openMarket', 'en')).toBe(
      'This world still has an open market. Close it, then try again.',
    );
    expect(worldAdvice('openMarket', 'fr')).toBe(
      'Ce monde a encore un marché ouvert. Fermez-le, puis réessayez.',
    );
  });

  it.each(['unknown', '', 'toString', 'constructor', '__proto__'])(
    'falls back to the unverified copy for code "%s"',
    (code) => {
      for (const language of LANGUAGES) {
        expect(worldAdvice(code as Code, language)).toBe(unverifiedAdvice(language));
      }
    },
  );
});
