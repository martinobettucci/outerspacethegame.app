/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { describe, expect, it } from 'vitest';
import {
  REASON_ORDER,
  WATCH_LEXICON,
  classifyWatch,
  describeEntry,
  isUrgent,
} from './classifyWatch';
import type { Duty, WatchEntry, WatchLocale, WatchReason } from './classifyWatch';

const NOW = 1_000_000;

/** A ship with nothing to report. */
const CALM: Duty = {
  code: 'SP-1',
  status: 'docked',
  hp: 100,
  capacity: 100,
  people: 4,
  minimum: 2,
  rationDays: 10,
  oxygenKnown: true,
  onboardDrain: true,
  fuel: 5,
  tank: 10,
};

const ship = (changes: Partial<Duty> = {}): Duty => ({ ...CALM, ...changes });

/** Simulates unchecked JSON whose fields do not respect the Duty type. */
const rawShip = (changes: Record<string, unknown>): Duty =>
  ({ ...CALM, ...changes }) as unknown as Duty;

function entryFor(duty: Duty, now = NOW): WatchEntry {
  const entry = classifyWatch([duty], now).all[0];
  if (entry === undefined) throw new Error('expected one entry per row');
  return entry;
}

const reasonsOf = (entry: WatchEntry): WatchReason[] => entry.flags.map((flag) => flag.reason);
const codesOf = (entries: readonly WatchEntry[]): (string | null)[] =>
  entries.map((entry) => entry.code);

describe('reasons', () => {
  it('reports nothing for a ship in order', () => {
    expect(entryFor(ship())).toEqual({ code: 'SP-1', place: 'other', flags: [] });
  });

  const cases: [string, Partial<Duty>, WatchReason[]][] = [
    ['rations at zero', { rationDays: 0 }, ['survival_now']],
    ['rations below zero', { rationDays: -2 }, ['survival_now']],
    ['a fraction of a day left', { rationDays: 0.01 }, []],
    ['no rations figure', { rationDays: null }, []],
    ['zero rations without onboard drain', { rationDays: 0, onboardDrain: false }, []],
    ['zero rations with nobody aboard', { rationDays: 0, people: 0, minimum: 0 }, []],
    ['crew one short', { people: 1 }, ['crew_short']],
    ['crew exactly at minimum', { people: 2 }, []],
    ['an empty tank', { fuel: 0 }, ['fuel_empty']],
    ['very little fuel', { fuel: 0.001 }, []],
    ['a ship without a tank', { fuel: 0, tank: 0 }, []],
    ['slight damage', { hp: 99 }, ['integrity_reduced']],
    ['integrity at zero', { hp: 0 }, ['integrity_reduced']],
    ['no integrity scale', { hp: 0, capacity: 0 }, []],
    ['unknown oxygen', { oxygenKnown: false }, ['oxygen_unknown']],
    ['a port check due exactly now', { inspectionAt: NOW }, ['port_check_due']],
    ['a port check one tick away', { inspectionAt: NOW + 1 }, []],
    ['a waived port check', { inspectionAt: NOW - 1, waived: true }, []],
  ];

  it.each(cases)('%s', (_name, changes, expected) => {
    expect(reasonsOf(entryFor(ship(changes)))).toEqual(expected);
  });

  it('lists every reason that applies, most urgent first', () => {
    const entry = entryFor(
      ship({
        rationDays: 0,
        people: 1,
        fuel: 0,
        hp: 1,
        oxygenKnown: false,
        minimum: 2,
        capacity: 10,
        inspectionAt: 0,
      }),
    );
    expect(reasonsOf(entry)).toEqual(
      REASON_ORDER.filter((reason) => reason !== 'readings_incomplete'),
    );
  });

  it('lets a waiver hide the port check only', () => {
    const entry = entryFor(ship({ waived: true, inspectionAt: 0, rationDays: 0, fuel: 0 }));
    expect(reasonsOf(entry)).toEqual(['survival_now', 'fuel_empty']);
  });
});

describe('levels', () => {
  it('raises alerts for survival, crew and fuel only', () => {
    const entry = entryFor(
      ship({ rationDays: 0, people: 1, fuel: 0, hp: 1, oxygenKnown: false, inspectionAt: 0 }),
    );
    expect(entry.flags.filter((flag) => flag.level === 'alert').map((flag) => flag.reason)).toEqual(
      ['survival_now', 'crew_short', 'fuel_empty'],
    );
  });

  it('keeps crew and fuel as cautions on a stored ship', () => {
    const entry = entryFor(ship({ inStorage: true, people: 0, fuel: 0 }));
    expect(entry.flags).toEqual([
      { reason: 'crew_short', level: 'caution' },
      { reason: 'fuel_empty', level: 'caution' },
    ]);
    expect(isUrgent(entry)).toBe(false);
  });

  it('still alerts for survival on a stored ship', () => {
    const report = classifyWatch([ship({ inStorage: true, rationDays: 0 })], NOW);
    expect(codesOf(report.urgent)).toEqual(['SP-1']);
    expect(codesOf(report.stored)).toEqual(['SP-1']);
  });
});

describe('views', () => {
  it('handles an empty fleet', () => {
    expect(classifyWatch([], NOW)).toEqual({ urgent: [], away: [], stored: [], all: [] });
  });

  it('sorts urgent by top reason and keeps input order for ties', () => {
    const report = classifyWatch(
      [
        ship({ code: 'fuel-1', fuel: 0 }),
        ship({ code: 'calm' }),
        ship({ code: 'crew', people: 0 }),
        ship({ code: 'fuel-2', fuel: 0 }),
        ship({ code: 'survival', rationDays: 0 }),
      ],
      NOW,
    );
    expect(codesOf(report.urgent)).toEqual(['survival', 'crew', 'fuel-1', 'fuel-2']);
    expect(codesOf(report.all)).toEqual(['fuel-1', 'calm', 'crew', 'fuel-2', 'survival']);
  });

  it('matches away statuses without case or outer spaces', () => {
    expect(entryFor(ship({ status: ' In_Transit ' })).place).toBe('away');
  });

  it('never presents an unrecognised status as away', () => {
    expect(entryFor(ship({ status: 'something-new' })).place).toBe('other');
    expect(entryFor(ship({ status: '' })).place).toBe('other');
  });

  it('puts storage ahead of an away status', () => {
    expect(entryFor(ship({ status: 'away', inStorage: true })).place).toBe('stored');
  });

  it('accepts the statuses of the calling application', () => {
    const rows = [ship({ code: 'A', status: 'jumping' }), ship({ code: 'B', status: 'away' })];
    expect(codesOf(classifyWatch(rows, NOW, ['Jumping']).away)).toEqual(['A']);
  });

  it('keeps rows that share a display code', () => {
    const report = classifyWatch([ship({ fuel: 0 }), ship()], NOW);
    expect(codesOf(report.all)).toEqual(['SP-1', 'SP-1']);
    expect(report.urgent).toHaveLength(1);
  });
});

describe('unusable input', () => {
  const numericFields = ['hp', 'capacity', 'people', 'minimum', 'fuel', 'tank'] as const;
  const badValues: unknown[] = [NaN, Infinity, -Infinity, undefined, null, '5'];

  it.each(numericFields)('flags an unusable %s instead of guessing', (field) => {
    for (const value of badValues) {
      expect(reasonsOf(entryFor(rawShip({ [field]: value })))).toEqual(['readings_incomplete']);
    }
  });

  it('flags unusable rations, drain and port check dates', () => {
    for (const changes of [
      { rationDays: NaN },
      { rationDays: undefined },
      { onboardDrain: undefined },
      { inspectionAt: NaN },
    ]) {
      expect(reasonsOf(entryFor(rawShip(changes)))).toEqual(['readings_incomplete']);
    }
  });

  it('reads a null port check date as no date', () => {
    expect(entryFor(rawShip({ inspectionAt: null })).flags).toEqual([]);
  });

  it('does not decide a port check without a usable clock', () => {
    expect(reasonsOf(entryFor(ship({ inspectionAt: 0 }), NaN))).toEqual(['readings_incomplete']);
    expect(entryFor(ship(), NaN).flags).toEqual([]);
  });

  it('still reports what the other readings show', () => {
    expect(reasonsOf(entryFor(ship({ hp: NaN, fuel: 0 })))).toEqual([
      'fuel_empty',
      'readings_incomplete',
    ]);
  });

  it('cleans display codes and keeps rows without one', () => {
    expect(entryFor(ship({ code: ' SP\u202e-\u00002\n' })).code).toBe('SP-2');
    expect(entryFor(ship({ code: ' \u200b ' })).code).toBeNull();
    expect(entryFor(rawShip({ code: undefined })).code).toBeNull();
  });
});

describe('privacy', () => {
  it('returns only the documented fields', () => {
    const row = rawShip({
      status: 'SECRET-status',
      ownerId: 'SECRET-owner',
      owner: { email: 'SECRET-email' },
      fuel: 0,
    });
    const report = classifyWatch([row], NOW);

    expect(JSON.stringify(report)).not.toContain('SECRET');
    expect(Object.keys(report).sort()).toEqual(['all', 'away', 'stored', 'urgent']);
    for (const entry of report.all) {
      expect(Object.keys(entry).sort()).toEqual(['code', 'flags', 'place']);
      for (const flag of entry.flags) {
        expect(Object.keys(flag).sort()).toEqual(['level', 'reason']);
      }
    }
  });
});

/** Mulberry32: a small seeded generator, so a failing seed can be replayed. */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function randomFleet(seed: number): Duty[] {
  const random = randomFrom(seed);
  const chance = (probability: number): boolean => random() < probability;
  // A narrow range around zero makes boundary values frequent.
  const small = (): number => Math.floor(random() * 6) - 1;
  const status = (): string => (chance(0.4) ? 'in_transit' : chance(0.5) ? 'docked' : 'unlisted');

  return Array.from({ length: Math.floor(random() * 12) }, (_unused, index) => ({
    code: `S${seed}-${index}`,
    status: status(),
    hp: small(),
    capacity: small(),
    people: small(),
    minimum: small(),
    rationDays: chance(0.2) ? null : small() / 2,
    oxygenKnown: chance(0.5),
    onboardDrain: chance(0.5),
    fuel: small(),
    tank: small(),
    ...(chance(0.3) ? { waived: chance(0.5) } : {}),
    ...(chance(0.5) ? { inspectionAt: NOW + small() - 1 } : {}),
    ...(chance(0.3) ? { inStorage: chance(0.7) } : {}),
  }));
}

/** The rules as stated in the brief, written separately from the module. */
function expectedReasons(duty: Duty): Set<WatchReason> {
  const expected = new Set<WatchReason>();
  if (duty.rationDays !== null && duty.rationDays <= 0 && duty.onboardDrain && duty.people > 0) {
    expected.add('survival_now');
  }
  if (duty.people < duty.minimum) expected.add('crew_short');
  if (duty.tank > 0 && duty.fuel <= 0) expected.add('fuel_empty');
  if (duty.capacity > 0 && duty.hp < duty.capacity) expected.add('integrity_reduced');
  if (!duty.oxygenKnown) expected.add('oxygen_unknown');
  if (duty.inspectionAt !== undefined && duty.inspectionAt <= NOW && !duty.waived) {
    expected.add('port_check_due');
  }
  return expected;
}

function forEachFleet(check: (rows: Duty[], seed: number) => void): void {
  for (let seed = 1; seed <= 400; seed += 1) {
    const rows = randomFleet(seed);
    try {
      check(rows, seed);
    } catch (error) {
      throw new Error(`Property failed for seed ${seed}`, { cause: error });
    }
  }
}

describe('properties over generated fleets', () => {
  it('flags exactly the reasons in the rules, in urgency order', () => {
    forEachFleet((rows) => {
      const { all } = classifyWatch(rows, NOW);
      expect(all).toHaveLength(rows.length);
      rows.forEach((row, index) => {
        const expected = expectedReasons(row);
        const entry = all[index];
        expect(entry?.code).toBe(row.code);
        expect(entry?.flags.map((flag) => flag.reason)).toEqual(
          REASON_ORDER.filter((reason) => expected.has(reason)),
        );
      });
    });
  });

  it('never lists a caution before an alert', () => {
    forEachFleet((rows) => {
      for (const entry of classifyWatch(rows, NOW).all) {
        const levels = entry.flags.map((flag) => flag.level);
        // "alert" sorts before "caution" alphabetically.
        expect(levels).toEqual([...levels].sort());
      }
    });
  });

  it('builds each view from the entries of all', () => {
    forEachFleet((rows) => {
      const { all, urgent, away, stored } = classifyWatch(rows, NOW);
      expect(away).toEqual(all.filter((entry) => entry.place === 'away'));
      expect(stored).toEqual(all.filter((entry) => entry.place === 'stored'));
      expect(new Set(urgent)).toEqual(new Set(all.filter(isUrgent)));
      expect(urgent).toHaveLength(all.filter(isUrgent).length);
    });
  });

  it('orders urgent by top reason, then by input position', () => {
    forEachFleet((rows) => {
      const { all, urgent } = classifyWatch(rows, NOW);
      const keys = urgent.map((entry) => {
        const top = entry.flags[0];
        const rank = top === undefined ? REASON_ORDER.length : REASON_ORDER.indexOf(top.reason);
        return rank * 1_000 + all.indexOf(entry);
      });
      expect(keys).toEqual([...keys].sort((a, b) => a - b));
    });
  });

  it('classifies each row independently of its neighbours', () => {
    forEachFleet((rows) => {
      const { all } = classifyWatch(rows, NOW);
      expect(rows.map((row) => entryFor(row))).toEqual(all);
    });
  });

  it('gives the same result twice and accepts frozen input', () => {
    forEachFleet((rows) => {
      const before = rows.map((row) => ({ ...row }));
      const frozen = Object.freeze(rows.map((row) => Object.freeze(row)));
      expect(classifyWatch(frozen, NOW)).toEqual(classifyWatch(frozen, NOW));
      expect(frozen).toEqual(before);
    });
  });
});

describe('lexicon', () => {
  const forbidden: Record<WatchLocale, RegExp> = {
    en: /\b(dead|died|death|killed|arrived?|arrival|evict\w*|must|should|please)\b/i,
    fr: /(mort|décéd|décès|arrivé|expuls|évacu|devez|doit|veuillez|il faut)/i,
  };

  const textsOf = (locale: WatchLocale): string[] => {
    const words = WATCH_LEXICON[locale];
    return [
      ...Object.values(words.views),
      ...Object.values(words.levels),
      ...Object.values(words.reasons).flatMap(({ label, detail }) => [label, detail]),
      words.noCode,
      words.noFlags,
    ];
  };

  it.each(['en', 'fr'] as const)('is complete and claims no outcome in %s', (locale) => {
    const labels = REASON_ORDER.map((reason) => WATCH_LEXICON[locale].reasons[reason].label);
    expect(new Set(labels).size).toBe(REASON_ORDER.length);
    for (const text of textsOf(locale)) {
      expect(text.trim()).not.toBe('');
      expect(text).not.toMatch(forbidden[locale]);
    }
  });

  it('describes an entry in both languages with its levels in words', () => {
    const entry = entryFor(ship({ fuel: 0, oxygenKnown: false }));
    expect(describeEntry(entry, 'en')).toBe('SP-1. Alert: Fuel empty. Caution: Oxygen unknown.');
    expect(describeEntry(entry, 'fr')).toBe(
      'SP-1. Alerte\u00a0: Carburant épuisé. Mise en garde\u00a0: Oxygène inconnu.',
    );
  });

  it('describes an entry with no flags and no code', () => {
    expect(describeEntry(entryFor(ship({ code: '' })), 'en')).toBe(
      'Ship without a display code. No alerts or cautions in the available readings.',
    );
  });
});
