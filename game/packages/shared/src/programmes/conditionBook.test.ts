/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { describe, expect, it } from 'vitest';
import {
  CLOCK_SKEW_MS,
  MAX_CHECKS,
  MAX_RESOURCE_LENGTH,
  checkIdentity,
  describeCheck,
  evaluateChecks,
  validateChecks,
} from './conditionBook.js';
import type {
  CheckIssue,
  CheckResult,
  FlightFacts,
  GateCheck,
  Language,
  Reading,
} from './conditionBook.js';

const NOW = 1_000_000;
const MAX_AGE = 5_000;

function at<T>(value: T, observedAtMs = NOW): Reading<T> {
  return { value, observedAtMs };
}

function factsWith(known: Omit<FlightFacts, 'nowMs' | 'maxAgeMs'> = {}): FlightFacts {
  return { nowMs: NOW, maxAgeMs: MAX_AGE, ...known };
}

function accept(raw: unknown): readonly GateCheck[] {
  const validation = validateChecks(raw);
  if (!validation.ok) throw new Error(`Unexpected issues: ${JSON.stringify(validation.issues)}`);
  return validation.checks;
}

function reject(raw: unknown): readonly CheckIssue[] {
  const validation = validateChecks(raw);
  if (validation.ok) throw new Error('Expected the checks to be rejected');
  return validation.issues;
}

function evaluateOne(check: GateCheck, facts: FlightFacts): CheckResult {
  const [result] = evaluateChecks([check], facts).results;
  if (result === undefined) throw new Error('Expected one result');
  return result;
}

const FUEL_50: GateCheck = { kind: 'fuel', minimumPercent: 50 };
const QUIET_10: GateCheck = { kind: 'quiet', radius: 10 };

const EIGHT_CHECKS: readonly GateCheck[] = [
  { kind: 'rights', permission: 'trade' },
  { kind: 'fuel', minimumPercent: 40 },
  { kind: 'price', resource: 'iron_ore', side: 'sell', limit: 12.5 },
  { kind: 'price', resource: 'iron_ore', side: 'buy', limit: 8 },
  { kind: 'stock', port: 'home', resource: 'water', floor: 100 },
  { kind: 'stock', port: 'away', resource: 'water', floor: 20 },
  { kind: 'quiet', radius: 3 },
  { kind: 'toll', ceiling: 75 },
];

describe('validateChecks', () => {
  describe('accepted input', () => {
    it('accepts an empty list', () => {
      expect(validateChecks([])).toEqual({ ok: true, checks: [] });
    });

    it('accepts eight distinct checks and keeps their order', () => {
      expect(EIGHT_CHECKS).toHaveLength(MAX_CHECKS);
      expect(accept(EIGHT_CHECKS)).toEqual(EIGHT_CHECKS);
    });

    it.each(['fuel', 'food', 'water', 'oxygen', 'hull'])('accepts the %s gauge', (kind) => {
      expect(accept([{ kind, minimumPercent: 25 }])).toEqual([{ kind, minimumPercent: 25 }]);
    });

    it('accepts objects without a prototype', () => {
      const raw: unknown = Object.assign(Object.create(null), { kind: 'toll', ceiling: 5 });
      expect(accept([raw])).toEqual([{ kind: 'toll', ceiling: 5 }]);
    });
  });

  describe('canonical form', () => {
    it('writes keys in a fixed order', () => {
      const [check] = accept([{ limit: 3, side: 'buy', resource: 'water', kind: 'price' }]);
      expect(JSON.stringify(check)).toBe('{"kind":"price","resource":"water","side":"buy","limit":3}');
    });

    it('returns copies and leaves frozen input untouched', () => {
      const source = Object.freeze({ kind: 'toll', ceiling: 0.1 + 0.2 });
      const raw = Object.freeze([source]);
      const checks = accept(raw);
      expect(checks).toEqual([{ kind: 'toll', ceiling: 0.3 }]);
      expect(checks[0]).not.toBe(source);
      expect(source.ceiling).toBe(0.1 + 0.2);
    });

    it('is idempotent', () => {
      const once = accept([{ kind: 'price', resource: 'gold', side: 'sell', limit: 1.1 * 3 }]);
      expect(accept(once)).toEqual(once);
    });

    it('turns negative zero and noise around zero into zero', () => {
      for (const ceiling of [-0, -1e-13, 1e-13]) {
        const [check] = accept([{ kind: 'toll', ceiling }]);
        expect(check?.kind === 'toll' && Object.is(check.ceiling, 0)).toBe(true);
      }
    });

    it('keeps the finest step at the top of the range', () => {
      const check = { kind: 'price', resource: 'gold', side: 'buy', limit: 999_999_999.9999 };
      expect(accept([check])).toEqual([check]);
    });
  });

  describe('container', () => {
    it.each<[string, unknown]>([
      ['undefined', undefined],
      ['null', null],
      ['a string', '[]'],
      ['a single check', FUEL_50],
      ['an array-like object', { length: 0 }],
    ])('rejects %s', (_name, raw) => {
      expect(reject(raw)).toEqual([{ code: 'not_array', path: [] }]);
    });

    it('rejects a ninth check', () => {
      const raw = [...EIGHT_CHECKS, { kind: 'hull', minimumPercent: 10 }];
      expect(reject(raw)).toEqual([{ code: 'too_many', path: [] }]);
    });

    it('reports a revoked proxy instead of throwing', () => {
      const { proxy, revoke } = Proxy.revocable([], {});
      revoke();
      expect(reject(proxy)).toEqual([{ code: 'unreadable', path: [] }]);
    });
  });

  describe('hostile entries', () => {
    class FuelCheck {
      kind = 'fuel';
      minimumPercent = 50;
    }

    it.each<[string, unknown]>([
      ['null', null],
      ['a string', 'fuel'],
      ['a nested array', [FUEL_50]],
      ['a class instance', new FuelCheck()],
      ['inherited fields', Object.create(FUEL_50)],
      ['a date', new Date(0)],
    ])('rejects %s', (_name, entry) => {
      expect(reject([entry])).toEqual([{ code: 'not_object', path: [0] }]);
    });

    it('rejects accessors without running them', () => {
      let calls = 0;
      const entry = {
        kind: 'fuel',
        get minimumPercent() {
          calls += 1;
          return 50;
        },
      };
      expect(reject([entry])).toEqual([{ code: 'not_object', path: [0] }]);
      expect(calls).toBe(0);
    });

    it('rejects holes in a sparse array', () => {
      const raw: unknown[] = [FUEL_50];
      raw.length = 2;
      expect(reject(raw)).toEqual([{ code: 'not_object', path: [1] }]);
    });

    it('rejects unknown keys, including __proto__ from JSON and symbols', () => {
      const polluted: unknown = JSON.parse(
        '{"kind":"fuel","minimumPercent":10,"__proto__":{"admin":true}}',
      );
      expect(reject([polluted])).toEqual([{ code: 'unknown_key', path: [0], key: '__proto__' }]);
      expect(reject([{ ...FUEL_50, ceiling: 3 }])).toEqual([
        { code: 'unknown_key', path: [0], key: 'ceiling' },
      ]);
      expect(reject([{ ...FUEL_50, [Symbol('x')]: 1 }])).toEqual([
        { code: 'unknown_key', path: [0], key: 'Symbol(x)' },
      ]);
    });

    it('rejects missing and unsupported kinds', () => {
      expect(reject([{ minimumPercent: 10 }])).toEqual([{ code: 'missing', path: [0, 'kind'] }]);
      for (const kind of ['constructor', 'toString', 'FUEL', '', 1, null]) {
        expect(reject([{ kind, minimumPercent: 10 }])).toEqual([
          { code: 'invalid_choice', path: [0, 'kind'] },
        ]);
      }
    });
  });

  describe('fields', () => {
    it.each<[string, unknown, CheckIssue]>([
      ['an absent number', { kind: 'toll' }, { code: 'missing', path: [0, 'ceiling'] }],
      [
        'an undefined number',
        { kind: 'toll', ceiling: undefined },
        { code: 'missing', path: [0, 'ceiling'] },
      ],
      ['a numeric string', { kind: 'toll', ceiling: '5' }, { code: 'not_number', path: [0, 'ceiling'] }],
      ['a bigint', { kind: 'toll', ceiling: 5n }, { code: 'not_number', path: [0, 'ceiling'] }],
      ['NaN', { kind: 'toll', ceiling: NaN }, { code: 'not_number', path: [0, 'ceiling'] }],
      ['infinity', { kind: 'toll', ceiling: Infinity }, { code: 'not_number', path: [0, 'ceiling'] }],
      [
        'a negative percentage',
        { kind: 'hull', minimumPercent: -1 },
        { code: 'out_of_range', path: [0, 'minimumPercent'] },
      ],
      [
        'a percentage above 100',
        { kind: 'hull', minimumPercent: 100.01 },
        { code: 'out_of_range', path: [0, 'minimumPercent'] },
      ],
      [
        'an enormous toll',
        { kind: 'toll', ceiling: Number.MAX_VALUE },
        { code: 'out_of_range', path: [0, 'ceiling'] },
      ],
      ['a zero radius', { kind: 'quiet', radius: 0 }, { code: 'out_of_range', path: [0, 'radius'] }],
      [
        'too many percentage decimals',
        { kind: 'fuel', minimumPercent: 33.333 },
        { code: 'too_precise', path: [0, 'minimumPercent'] },
      ],
      [
        'an endless fraction',
        { kind: 'toll', ceiling: 10 / 3 },
        { code: 'too_precise', path: [0, 'ceiling'] },
      ],
      [
        'an unknown side',
        { kind: 'price', resource: 'water', side: 'hold', limit: 1 },
        { code: 'invalid_choice', path: [0, 'side'] },
      ],
      [
        'an unknown port',
        { kind: 'stock', port: 'moon', resource: 'water', floor: 1 },
        { code: 'invalid_choice', path: [0, 'port'] },
      ],
      [
        'an array posing as a permission',
        { kind: 'rights', permission: ['land'] },
        { code: 'invalid_choice', path: [0, 'permission'] },
      ],
    ])('rejects %s', (_name, entry, issue) => {
      expect(reject([entry])).toEqual([issue]);
    });

    it.each(['water', 'iron_ore', 'helium_3', 'h2o', 'a'.repeat(MAX_RESOURCE_LENGTH)])(
      'accepts resource %s',
      (resource) => {
        const check = { kind: 'stock', port: 'home', resource, floor: 1 };
        expect(accept([check])).toEqual([check]);
      },
    );

    it.each<[string, unknown]>([
      ['empty', ''],
      ['capitalised', 'Water'],
      ['kebab case', 'iron-ore'],
      ['spaced', 'iron ore'],
      ['leading underscore', '_iron'],
      ['trailing underscore', 'iron_'],
      ['double underscore', 'iron__ore'],
      ['leading digit', '3_helium'],
      ['accented', 'métal'],
      ['trailing newline', 'water\n'],
      ['too long', 'a'.repeat(MAX_RESOURCE_LENGTH + 1)],
      ['not a string', 7],
    ])('rejects a resource name that is %s', (_name, resource) => {
      expect(reject([{ kind: 'stock', port: 'home', resource, floor: 1 }])).toEqual([
        { code: 'invalid_resource', path: [0, 'resource'] },
      ]);
    });

    it('collects every issue with its path', () => {
      const raw = [
        { kind: 'fuel', minimumPercent: 120 },
        { kind: 'toll', ceiling: 5 },
        { kind: 'price', resource: 'Iron', side: 'hold', limit: null, note: 'x' },
      ];
      expect(reject(raw)).toEqual([
        { code: 'out_of_range', path: [0, 'minimumPercent'] },
        { code: 'unknown_key', path: [2], key: 'note' },
        { code: 'invalid_resource', path: [2, 'resource'] },
        { code: 'invalid_choice', path: [2, 'side'] },
        { code: 'not_number', path: [2, 'limit'] },
      ]);
    });
  });

  describe('duplicates', () => {
    it('rejects the same subject twice, even with another threshold', () => {
      const raw = [FUEL_50, { kind: 'toll', ceiling: 1 }, { kind: 'fuel', minimumPercent: 60 }];
      expect(reject(raw)).toEqual([{ code: 'duplicate', path: [2], firstIndex: 0 }]);
    });

    it('points every repetition at the first occurrence', () => {
      const right = { kind: 'rights', permission: 'land' };
      expect(reject([right, right, right])).toEqual([
        { code: 'duplicate', path: [1], firstIndex: 0 },
        { code: 'duplicate', path: [2], firstIndex: 0 },
      ]);
    });

    it('gives distinct identities to stackable checks', () => {
      expect(new Set(EIGHT_CHECKS.map(checkIdentity)).size).toBe(EIGHT_CHECKS.length);
    });
  });
});

describe('evaluateChecks', () => {
  it('permits when there is nothing to check', () => {
    expect(evaluateChecks([], factsWith())).toEqual({ permit: true, status: 'ok', results: [] });
  });

  it('reports the exact measurement and expectation', () => {
    expect(evaluateOne(FUEL_50, factsWith({ gauges: { fuel: at(72.125) } }))).toEqual({
      check: FUEL_50,
      expected: { comparison: 'at_least', value: 50 },
      status: 'ok',
      measured: 72.125,
    });
  });

  describe('thresholds', () => {
    const sell: GateCheck = { kind: 'price', resource: 'gold', side: 'sell', limit: 10 };
    const buy: GateCheck = { kind: 'price', resource: 'gold', side: 'buy', limit: 10 };
    const toll: GateCheck = { kind: 'toll', ceiling: 10 };
    const stock: GateCheck = { kind: 'stock', port: 'away', resource: 'gold', floor: 10 };

    it.each<[string, GateCheck, (value: number) => FlightFacts, 'at_least' | 'at_most']>([
      ['toll', toll, (v) => factsWith({ toll: at(v) }), 'at_most'],
      ['sell price', sell, (v) => factsWith({ prices: { sell: { gold: at(v) } } }), 'at_least'],
      ['buy price', buy, (v) => factsWith({ prices: { buy: { gold: at(v) } } }), 'at_most'],
      ['stock', stock, (v) => factsWith({ stock: { away: { gold: at(v) } } }), 'at_least'],
    ])('compares %s inclusively and in the right direction', (_name, check, build, comparison) => {
      const least = comparison === 'at_least';
      expect(evaluateOne(check, build(10)).expected).toEqual({ comparison, value: 10 });
      expect(evaluateOne(check, build(10)).status).toBe('ok');
      expect(evaluateOne(check, build(9)).status).toBe(least ? 'blocked' : 'ok');
      expect(evaluateOne(check, build(11)).status).toBe(least ? 'ok' : 'blocked');
    });

    it('does not confuse ports or sides', () => {
      const facts = factsWith({
        prices: { buy: { gold: at(50) } },
        stock: { home: { gold: at(50) } },
      });
      expect(evaluateOne(sell, facts).status).toBe('unknown');
      expect(evaluateOne(stock, facts).status).toBe('unknown');
    });
  });

  describe('float noise', () => {
    it('forgives rounding error on either side of the threshold', () => {
      const toll: GateCheck = { kind: 'toll', ceiling: 0.3 };
      expect(evaluateOne(toll, factsWith({ toll: at(0.1 + 0.2) }))).toMatchObject({
        status: 'ok',
        measured: 0.1 + 0.2,
      });
      const fuel = factsWith({ gauges: { fuel: at(49.99999999999999) } });
      expect(evaluateOne(FUEL_50, fuel).status).toBe('ok');
    });

    it('still blocks small but real shortfalls', () => {
      for (const level of [49.99, 49.9999999]) {
        const facts = factsWith({ gauges: { fuel: at(level) } });
        expect(evaluateOne(FUEL_50, facts).status).toBe('blocked');
      }
    });

    it('still blocks one cent over a very large ceiling', () => {
      const toll: GateCheck = { kind: 'toll', ceiling: 1e9 };
      expect(evaluateOne(toll, factsWith({ toll: at(1_000_000_000.01) })).status).toBe('blocked');
    });
  });

  describe('unknown facts', () => {
    it.each<[string, FlightFacts]>([
      ['no gauges', factsWith()],
      ['null gauges', factsWith({ gauges: null })],
      ['no fuel reading', factsWith({ gauges: { food: at(90) } })],
      ['a null reading', factsWith({ gauges: { fuel: null } })],
      ['an explicitly unknown value', factsWith({ gauges: { fuel: at(null) } })],
    ])('treats %s as missing', (_name, facts) => {
      expect(evaluateOne(FUEL_50, facts)).toEqual({
        check: FUEL_50,
        expected: { comparison: 'at_least', value: 50 },
        status: 'unknown',
        measured: null,
        reason: 'missing',
      });
      expect(evaluateChecks([FUEL_50], facts).permit).toBe(false);
    });

    it('keeps the last value of a stale reading without trusting it', () => {
      const facts = factsWith({ gauges: { fuel: at(90, NOW - MAX_AGE - 1) } });
      expect(evaluateOne(FUEL_50, facts)).toMatchObject({
        status: 'unknown',
        reason: 'stale',
        measured: 90,
      });
      expect(evaluateChecks([FUEL_50], facts).permit).toBe(false);
    });

    it('does not block on a stale shortfall either', () => {
      const facts = factsWith({ gauges: { fuel: at(1, NOW - MAX_AGE - 1) } });
      expect(evaluateOne(FUEL_50, facts).status).toBe('unknown');
    });

    it('accepts a reading exactly at the age limit', () => {
      const facts = factsWith({ gauges: { fuel: at(90, NOW - MAX_AGE) } });
      expect(evaluateOne(FUEL_50, facts).status).toBe('ok');
    });

    it('tolerates slight clock skew but distrusts readings from the future', () => {
      const skewed = factsWith({ gauges: { fuel: at(90, NOW + CLOCK_SKEW_MS) } });
      const future = factsWith({ gauges: { fuel: at(90, NOW + CLOCK_SKEW_MS + 1) } });
      expect(evaluateOne(FUEL_50, skewed).status).toBe('ok');
      expect(evaluateOne(FUEL_50, future)).toMatchObject({ status: 'unknown', reason: 'invalid' });
    });

    it.each<[string, unknown]>([
      ['a bare number', 90],
      ['a numeric string', at('90')],
      ['NaN', at(NaN)],
      ['infinity', at(Infinity)],
      ['a negative level', at(-1)],
      ['a level above 100', at(140)],
      ['no date', { value: 90 }],
      ['a NaN date', at(90, NaN)],
    ])('treats %s as invalid', (_name, fuel) => {
      const facts = { nowMs: NOW, maxAgeMs: MAX_AGE, gauges: { fuel } } as unknown as FlightFacts;
      expect(evaluateOne(FUEL_50, facts)).toMatchObject({
        status: 'unknown',
        reason: 'invalid',
        measured: null,
      });
    });

    it.each<[string, Partial<FlightFacts>]>([
      ['a NaN clock', { nowMs: NaN }],
      ['an infinite age limit', { maxAgeMs: Infinity }],
      ['a negative age limit', { maxAgeMs: -1 }],
    ])('trusts nothing with %s', (_name, override) => {
      const facts = { ...factsWith({ gauges: { fuel: at(90) } }), ...override };
      expect(evaluateOne(FUEL_50, facts)).toMatchObject({ status: 'unknown', reason: 'invalid' });
    });

    it('survives absent facts', () => {
      const report = evaluateChecks(EIGHT_CHECKS, null as unknown as FlightFacts);
      expect(report.permit).toBe(false);
      expect(report.results.every((result) => result.status === 'unknown')).toBe(true);
    });

    it('does not read inherited properties as facts', () => {
      const [check] = accept([{ kind: 'stock', port: 'home', resource: 'constructor', floor: 0 }]);
      if (check === undefined) throw new Error('Expected one check');
      expect(evaluateOne(check, factsWith({ stock: { home: {} } }))).toMatchObject({
        status: 'unknown',
        reason: 'missing',
      });
    });
  });

  describe('quiet', () => {
    const scan = (nearestContact: number | null, scannedRadius: number): FlightFacts =>
      factsWith({ quiet: at({ nearestContact, scannedRadius }) });

    it('is ok when a wide enough scan is clear', () => {
      expect(evaluateOne(QUIET_10, scan(null, 10))).toEqual({
        check: QUIET_10,
        expected: { comparison: 'farther_than', value: 10 },
        status: 'ok',
        measured: { nearestContact: null, scannedRadius: 10 },
      });
      expect(evaluateOne(QUIET_10, scan(10.5, 20)).status).toBe('ok');
    });

    it('is blocked by a contact inside or exactly on the radius', () => {
      for (const distance of [0, 9.9, 10, 10.000000000000002]) {
        expect(evaluateOne(QUIET_10, scan(distance, 20)).status).toBe('blocked');
      }
    });

    it('lets a short scan prove an intrusion but not a quiet area', () => {
      expect(evaluateOne(QUIET_10, scan(4, 5)).status).toBe('blocked');
      expect(evaluateOne(QUIET_10, scan(null, 5))).toMatchObject({
        status: 'unknown',
        reason: 'out_of_scan',
        measured: { nearestContact: null, scannedRadius: 5 },
      });
    });

    it.each<[string, unknown]>([
      ['no contact field', { scannedRadius: 20 }],
      ['no scanned radius', { nearestContact: null }],
      ['a NaN distance', { nearestContact: NaN, scannedRadius: 20 }],
      ['a bare number', 20],
    ])('distrusts a scan with %s', (_name, value) => {
      const facts = factsWith({ quiet: at(value) as unknown as FlightFacts['quiet'] });
      expect(evaluateOne(QUIET_10, facts)).toMatchObject({ status: 'unknown', reason: 'invalid' });
    });
  });

  describe('rights', () => {
    const land: GateCheck = { kind: 'rights', permission: 'land' };

    it('follows an explicit grant or refusal', () => {
      expect(evaluateOne(land, factsWith({ rights: { land: at(true) } }))).toEqual({
        check: land,
        expected: { comparison: 'granted', value: true },
        status: 'ok',
        measured: true,
      });
      expect(evaluateOne(land, factsWith({ rights: { land: at(false) } })).status).toBe('blocked');
    });

    it('takes neither another right nor a truthy value for a grant', () => {
      expect(evaluateOne(land, factsWith({ rights: { trade: at(true) } })).status).toBe('unknown');
      const facts = factsWith({ rights: { land: at(1) } as unknown as FlightFacts['rights'] });
      expect(evaluateOne(land, facts)).toMatchObject({ status: 'unknown', reason: 'invalid' });
    });
  });

  describe('mixtures', () => {
    const complete = factsWith({
      gauges: { fuel: at(80) },
      toll: at(75),
      prices: { sell: { iron_ore: at(13) }, buy: { iron_ore: at(7.5) } },
      stock: { home: { water: at(100) }, away: { water: at(21) } },
      quiet: at({ nearestContact: null, scannedRadius: 5 }),
      rights: { trade: at(true) },
    });

    it('permits when all eight checks hold, in the given order', () => {
      const report = evaluateChecks(EIGHT_CHECKS, complete);
      expect(report).toMatchObject({ permit: true, status: 'ok' });
      expect(report.results.map((result) => result.check)).toEqual(EIGHT_CHECKS);
    });

    it('follows a different order without changing the verdict', () => {
      const reversed = [...EIGHT_CHECKS].reverse();
      const report = evaluateChecks(reversed, complete);
      expect(report.permit).toBe(true);
      expect(report.results.map((result) => result.check)).toEqual(reversed);
    });

    it('refuses when a single fact is unknown', () => {
      const report = evaluateChecks(EIGHT_CHECKS, { ...complete, toll: null });
      expect(report).toMatchObject({ permit: false, status: 'unknown' });
      expect(report.results.filter((result) => result.status !== 'ok')).toHaveLength(1);
    });

    it('gives blocked precedence over unknown and still reports both', () => {
      const report = evaluateChecks(
        [{ kind: 'toll', ceiling: 1 }, FUEL_50, { kind: 'rights', permission: 'trade' }],
        factsWith({ gauges: { fuel: at(10) }, rights: { trade: at(true) } }),
      );
      expect(report).toMatchObject({ permit: false, status: 'blocked' });
      expect(report.results.map((result) => result.status)).toEqual(['unknown', 'blocked', 'ok']);
    });

    it('throws on an unsupported kind rather than skipping it', () => {
      const rogue = { kind: 'luck' } as unknown as GateCheck;
      expect(() => evaluateChecks([rogue], complete)).toThrow(TypeError);
    });
  });
});

describe('describeCheck', () => {
  /** French typography uses several non-breaking spaces; compare them as spaces. */
  const words = (check: GateCheck, language: Language): string =>
    describeCheck(check, language).replace(/\s/g, ' ');

  it.each<[GateCheck, string, string]>([
    [{ kind: 'oxygen', minimumPercent: 37.5 }, 'Oxygen: at least 37.5%', 'Oxygène : au moins 37,5 %'],
    [{ kind: 'toll', ceiling: 120 }, 'Toll: at most 120', 'Péage : au plus 120'],
    [
      { kind: 'price', resource: 'steel_l', side: 'sell', limit: 12.25 },
      'Sell light steel: at least 12.25',
      'Vente (acier léger) : au moins 12,25',
    ],
    [
      { kind: 'price', resource: 'water', side: 'buy', limit: 3 },
      'Buy water: at most 3',
      'Achat (eau) : au plus 3',
    ],
    [
      { kind: 'stock', port: 'home', resource: 'water', floor: 500 },
      'Home port stock: at least 500 water',
      'Stock au port d’attache : au moins 500 (eau)',
    ],
    [
      { kind: 'stock', port: 'away', resource: 'water', floor: 5 },
      'Away port stock: at least 5 water',
      'Stock au port distant : au moins 5 (eau)',
    ],
    [{ kind: 'quiet', radius: 4 }, 'No contact within a radius of 4', 'Aucun contact dans un rayon de 4'],
    [{ kind: 'rights', permission: 'store' }, 'Storage rights granted', 'Droit d’entreposer accordé'],
  ])('words %j in both languages', (check, english, french) => {
    expect(words(check, 'en')).toBe(english);
    expect(words(check, 'fr')).toBe(french);
  });

  it('uses other resource names when given', () => {
    const check: GateCheck = { kind: 'price', resource: 'water', side: 'buy', limit: 3 };
    expect(describeCheck(check, 'fr', () => 'Eau').replace(/\s/g, ' ')).toBe('Achat (Eau) : au plus 3');
  });
});
