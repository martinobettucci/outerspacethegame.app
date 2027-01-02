/** @verifies docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';

import { callSigns } from './callSigns';

/** Builds a synthetic UUID from its leading digits, zero-filled to 32. */
function uuid(leading: string): string {
  const digits = leading.padEnd(32, '0');
  if (digits.length !== 32) {
    throw new Error(`Test UUID has too many digits: ${leading}`);
  }
  return [
    digits.slice(0, 8),
    digits.slice(8, 12),
    digits.slice(12, 16),
    digits.slice(16, 20),
    digits.slice(20),
  ].join('-');
}

function normalize(id: string): string {
  return id.replaceAll('-', '').toUpperCase();
}

/** Straightforward quadratic reference used to check the real implementation. */
function referenceSign(id: string, ids: readonly string[], minimum: number): string {
  const digits = normalize(id);
  const others = ids.filter((other) => other !== id).map(normalize);
  let length = minimum;
  while (others.some((other) => other.startsWith(digits.slice(0, length)))) {
    length += 1;
  }
  return digits.slice(0, length);
}

/** Distinct UUIDs whose leading digits are only 0 or 1, so prefixes collide often. */
function crowdedFleet(size: number): string[] {
  let state = 0x5eed;
  return Array.from({ length: size }, (_, index) => {
    let leading = '';
    for (let digit = 0; digit < 12; digit += 1) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      leading += String(state >>> 31);
    }
    return uuid(leading + index.toString(16).padStart(8, '0'));
  });
}

describe('callSigns', () => {
  describe('formatting', () => {
    it('returns an empty map for an empty fleet', () => {
      expect(callSigns([]).size).toBe(0);
    });

    it('shows six uppercase digits by default', () => {
      const id = uuid('abcdef12');
      expect(callSigns([id]).get(id)).toBe('ABCDEF');
    });

    it('preserves leading zeroes', () => {
      const id = uuid('00000a7b');
      expect(callSigns([id]).get(id)).toBe('00000A');
    });

    it('omits hyphens when a call sign spans several groups', () => {
      const id = '01234567-89ab-cdef-0123-456789abcdef';
      expect(callSigns([id], 14).get(id)).toBe('0123456789ABCD');
      expect(callSigns([id], 32).get(id)).toBe('0123456789ABCDEF0123456789ABCDEF');
    });

    it('keys entries by the identifiers exactly as supplied', () => {
      const lower = uuid('abcdef');
      const upper = uuid('FEDCBA');
      const mixed = uuid('aBcD12');
      expect([...callSigns([lower, upper, mixed])]).toEqual([
        [lower, 'ABCDEF'],
        [upper, 'FEDCBA'],
        [mixed, 'ABCD12'],
      ]);
    });
  });

  describe('disambiguation', () => {
    it('extends only the vessels that collide, each as far as it needs', () => {
      const deepA = uuid('abcdef11');
      const deepB = uuid('abcdef12');
      const shallow = uuid('abcdef2');
      const alone = uuid('123456');
      const signs = callSigns([deepA, alone, shallow, deepB]);

      expect(signs.get(deepA)).toBe('ABCDEF11');
      expect(signs.get(deepB)).toBe('ABCDEF12');
      expect(signs.get(shallow)).toBe('ABCDEF2');
      expect(signs.get(alone)).toBe('123456');
    });

    it('does not extend vessels that already differ within the minimum', () => {
      const a = uuid('abcde1');
      const b = uuid('abcde2');
      expect([...callSigns([a, b]).values()]).toEqual(['ABCDE1', 'ABCDE2']);
    });

    it('detects collisions between identifiers written in different cases', () => {
      const lower = uuid('abcdefa');
      const upper = uuid('ABCDEFB');
      expect([...callSigns([lower, upper]).values()]).toEqual(['ABCDEFA', 'ABCDEFB']);
    });

    it('uses all 32 digits when only the last one differs', () => {
      const a = uuid('0'.repeat(31) + '1');
      const b = uuid('0'.repeat(31) + '2');
      expect([...callSigns([a, b]).values()]).toEqual([normalize(a), normalize(b)]);
    });

    it.each([1, 6, 14])('matches the quadratic reference with minimum %i', (minimum) => {
      const fleet = crowdedFleet(300);
      const signs = callSigns(fleet, minimum);

      expect(signs.size).toBe(fleet.length);
      for (const id of fleet) {
        expect(signs.get(id)).toBe(referenceSign(id, fleet, minimum));
      }
    });
  });

  describe('determinism', () => {
    it('gives each vessel the same call sign whatever the input order', () => {
      const fleet = crowdedFleet(200);
      const expected = callSigns(fleet);
      const orders = [
        [...fleet].reverse(),
        [...fleet].sort(),
        [...fleet.slice(77), ...fleet.slice(0, 77)],
      ];

      for (const order of orders) {
        const signs = callSigns(order);
        expect(signs.size).toBe(expected.size);
        for (const id of fleet) {
          expect(signs.get(id)).toBe(expected.get(id));
        }
      }
    });

    it('lists vessels in first-seen order', () => {
      const ids = [uuid('c'), uuid('a'), uuid('b')];
      expect([...callSigns(ids).keys()]).toEqual(ids);
    });

    it('leaves the input untouched', () => {
      const ids = Object.freeze([uuid('c'), uuid('a'), uuid('b')]);
      const before = [...ids];
      callSigns(ids);
      expect(ids).toEqual(before);
    });
  });

  describe('duplicates', () => {
    it('collapses exact repeats without lengthening their call sign', () => {
      const id = uuid('abcdef12');
      const other = uuid('123456');
      expect([...callSigns([id, other, id])]).toEqual([
        [id, 'ABCDEF'],
        [other, '123456'],
      ]);
    });

    it('rejects identifiers that differ only by case', () => {
      const lower = uuid('abcdef12');
      const upper = lower.toUpperCase();
      expect(() => callSigns([lower, upper])).toThrow(TypeError);
      expect(() => callSigns([upper, lower])).toThrow(/index 1.*differs only by case/);
    });

    it('rejects a case variant that follows an exact repeat', () => {
      const id = uuid('abcdef12');
      expect(() => callSigns([id, id, uuid('Abcdef12')])).toThrow(/index 2/);
    });
  });

  describe('invalid identifiers', () => {
    const valid = '01234567-89ab-cdef-0123-456789abcdef';

    it.each([
      ['an empty string', ''],
      ['missing hyphens', normalize(valid)],
      ['misplaced hyphens', '0123456-789ab-cdef-0123-456789abcdef'],
      ['a non-hex letter', valid.replace('a', 'g')],
      ['a full-width digit', valid.replace('0', '\uff10')],
      ['a missing digit', valid.slice(0, -1)],
      ['an extra digit', `${valid}0`],
      ['leading whitespace', ` ${valid}`],
      ['a trailing newline', `${valid}\n`],
      ['surrounding braces', `{${valid}}`],
      ['a URN prefix', `urn:uuid:${valid}`],
    ])('rejects %s', (_label, invalid) => {
      expect(() => callSigns([invalid])).toThrow(TypeError);
    });

    it('rejects an invalid identifier beside the valid one it resembles', () => {
      expect(() => callSigns([valid, `${valid} `])).toThrow(/Invalid vessel ID at index 1/);
    });

    it('rejects a missing identifier from untyped callers', () => {
      const ids = [valid, undefined] as unknown as readonly string[];
      expect(() => callSigns(ids)).toThrow(/Invalid vessel ID at index 1/);
    });
  });

  describe('minimum', () => {
    it('accepts both bounds', () => {
      const a = uuid('a');
      const b = uuid('b');
      expect([...callSigns([a, b], 1).values()]).toEqual(['A', 'B']);
      expect([...callSigns([a, b], 32).values()]).toEqual([normalize(a), normalize(b)]);
    });

    it.each([0, -1, 33, 6.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects %s, even for an empty fleet',
      (minimum) => {
        expect(() => callSigns([], minimum)).toThrow(RangeError);
      },
    );
  });

  it('keeps a large fleet unique and prefix-free', () => {
    // Multiplying by an odd constant is a bijection on 32-bit integers, so the
    // leading eight digits are all distinct.
    const fleet = Array.from({ length: 50_000 }, (_, index) =>
      uuid((Math.imul(index, 0x9e3779b1) >>> 0).toString(16).padStart(8, '0')),
    );
    const signs = callSigns(fleet, 1);
    expect(signs.size).toBe(fleet.length);

    // Once sorted, a call sign that prefixes any other also prefixes its successor.
    const sorted = [...signs.values()].sort();
    const clashes = sorted.filter((sign, index) => sorted[index + 1]?.startsWith(sign) ?? false);
    expect(clashes).toEqual([]);
  });
});
