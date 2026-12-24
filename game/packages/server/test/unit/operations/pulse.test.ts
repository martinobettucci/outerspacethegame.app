/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { describe, expect, it } from 'vitest';
import { createPulse } from '../../../src/operations/pulse.js';
import type { PassObservation, Pulse, PulseOptions, PulseSummary } from '../../../src/operations/pulse.js';

const LIMIT = Number.MAX_SAFE_INTEGER;
const EMPTY: PassObservation = { committed: 0, unknown: 0, errors: 0 };
const FAILED: PassObservation = { committed: 0, unknown: 0, errors: 1 };
const commit = (committed: number): PassObservation => ({ committed, unknown: 0, errors: 0 });
const malformed = (value: unknown): PassObservation => value as PassObservation;

/** A pulse already in `ok`, whose first summary has been taken, with its clock at 0. */
function startedPulse(options?: PulseOptions): Pulse {
  const pulse = createPulse(options);
  expect(pulse.record(0, EMPTY)).toMatchObject({ reason: 'transition', state: 'ok' });
  return pulse;
}

describe('summaries', () => {
  it('announces the first pass, then stays silent within the window', () => {
    const pulse = createPulse({ windowMs: 1_000 });
    expect(pulse.record(500, commit(2))).toEqual({
      sequence: 1,
      reason: 'transition',
      state: 'ok',
      saturated: false,
      windowMs: 0,
      longestGapMs: 0,
      passes: 1,
      batches: 1,
      committed: 2,
      unknown: 0,
      errors: 0,
      emptyPolls: 0,
      invalidPasses: 0,
      clockAnomalies: 0,
    });
    expect(pulse.record(1_499, EMPTY)).toBeNull();
  });

  it('emits exactly at the window boundary and starts the next window from zero', () => {
    const pulse = startedPulse({ windowMs: 1_000 });
    expect(pulse.record(400, commit(3))).toBeNull();
    expect(pulse.record(999, EMPTY)).toBeNull();
    expect(pulse.record(1_000, commit(4))).toMatchObject({
      sequence: 2,
      reason: 'period',
      state: 'ok',
      windowMs: 1_000,
      longestGapMs: 599,
      passes: 3,
      batches: 2,
      committed: 7,
      emptyPolls: 1,
    });
    expect(pulse.record(1_999, EMPTY)).toBeNull();
    expect(pulse.record(2_000, EMPTY)).toMatchObject({
      sequence: 3,
      reason: 'period',
      windowMs: 1_000,
      passes: 2,
      committed: 0,
      emptyPolls: 2,
    });
  });

  it('emits one summary, not a burst, after a long gap', () => {
    const pulse = startedPulse({ windowMs: 1_000 });
    expect(pulse.record(50_000, EMPTY)).toMatchObject({
      reason: 'period',
      windowMs: 50_000,
      longestGapMs: 50_000,
      passes: 1,
      clockAnomalies: 0,
    });
    expect(pulse.record(50_001, EMPTY)).toBeNull();
  });

  it('does not count a failed or unknown-only pass as an empty poll', () => {
    const pulse = startedPulse();
    pulse.record(1, FAILED);
    pulse.record(2, { committed: 0, unknown: 2, errors: 0 });
    pulse.record(3, EMPTY);
    expect(pulse.stop(4)).toMatchObject({ passes: 2, batches: 0, unknown: 2, emptyPolls: 1 });
  });

  it('does not alternate states when a healthy worker alternates work and rest', () => {
    const pulse = startedPulse();
    for (let i = 1; i <= 100; i += 1) {
      expect(pulse.record(i, i % 2 === 0 ? EMPTY : commit(1))).toBeNull();
    }
  });

  it('returns frozen summaries that later passes cannot alter', () => {
    const pulse = createPulse();
    const first = pulse.record(0, commit(1));
    pulse.record(1, commit(9));
    expect(Object.isFrozen(first)).toBe(true);
    expect(first).toMatchObject({ committed: 1, passes: 1 });
  });

  it('keeps separate pulses independent', () => {
    const left = startedPulse();
    const right = startedPulse();
    left.record(1, commit(5));
    expect(right.stop(2)).toMatchObject({ committed: 0, passes: 0 });
    expect(left.stop(2)).toMatchObject({ committed: 5, passes: 1 });
  });
});

describe('states', () => {
  it.each([
    ['an error', FAILED],
    ['an unknown event', { committed: 1, unknown: 1, errors: 0 }],
    ['a partly failed batch', { committed: 1, unknown: 0, errors: 1 }],
  ])('degrades at once on %s', (_label, pass) => {
    expect(startedPulse().record(1, pass)).toMatchObject({ reason: 'transition', state: 'degraded' });
  });

  it('recovers only after consecutive clean passes', () => {
    const pulse = startedPulse({ recoverAfter: 3 });
    pulse.record(1, FAILED);
    expect(pulse.record(2, EMPTY)).toBeNull();
    expect(pulse.record(3, EMPTY)).toBeNull();
    expect(pulse.record(4, { committed: 1, unknown: 1, errors: 0 })).toBeNull();
    expect(pulse.record(5, EMPTY)).toBeNull();
    expect(pulse.record(6, commit(1))).toBeNull();
    expect(pulse.record(7, EMPTY)).toMatchObject({ reason: 'transition', state: 'ok' });
  });

  it('reaches failing even when empty polls separate the failures', () => {
    const pulse = startedPulse({ failAfter: 3 });
    expect(pulse.record(1, FAILED)).toMatchObject({ state: 'degraded' });
    expect(pulse.record(2, EMPTY)).toBeNull();
    expect(pulse.record(3, FAILED)).toBeNull();
    expect(pulse.record(4, EMPTY)).toBeNull();
    expect(pulse.record(5, FAILED)).toMatchObject({ reason: 'transition', state: 'failing', errors: 2 });
  });

  it('does not call a worker failing while it still commits', () => {
    const pulse = startedPulse({ failAfter: 2 });
    expect(pulse.record(1, FAILED)).toMatchObject({ state: 'degraded' });
    for (let i = 2; i < 20; i += 2) {
      expect(pulse.record(i, { committed: 1, unknown: 0, errors: 1 })).toBeNull();
      expect(pulse.record(i + 1, FAILED)).toBeNull();
    }
  });

  it('leaves failing for degraded on the first commit, then for ok once clean', () => {
    const pulse = startedPulse({ failAfter: 1, recoverAfter: 2 });
    expect(pulse.record(1, FAILED)).toMatchObject({ state: 'failing' });
    expect(pulse.record(2, commit(1))).toMatchObject({ state: 'degraded' });
    expect(pulse.record(3, EMPTY)).toMatchObject({ state: 'ok' });
  });

  it('forgets earlier failures after a recovery', () => {
    const pulse = startedPulse({ failAfter: 2, recoverAfter: 1 });
    expect(pulse.record(1, FAILED)).toMatchObject({ state: 'degraded' });
    expect(pulse.record(2, EMPTY)).toMatchObject({ state: 'ok' });
    expect(pulse.record(3, FAILED)).toMatchObject({ state: 'degraded' });
  });

  it('bounds the summaries a flapping worker can cause', () => {
    const pulse = startedPulse({ failAfter: 3 });
    let emitted = 0;
    for (let i = 0; i < 400; i += 1) {
      if (pulse.record(0, i % 4 === 3 ? commit(1) : FAILED) !== null) emitted += 1;
    }
    // Entering degraded once, then failing and degraded again in each group of four.
    expect(emitted).toBe(201);
  });
});

describe('malformed observations', () => {
  const throwing = {
    committed: 1,
    unknown: 0,
    get errors(): number {
      throw new Error('marker-from-data');
    },
  };

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a primitive', 7],
    ['a missing field', { committed: 1, unknown: 0 }],
    ['a negative count', { committed: 5, unknown: 0, errors: -1 }],
    ['a fraction', { committed: 1.5, unknown: 0, errors: 0 }],
    ['NaN', { committed: Number.NaN, unknown: 0, errors: 0 }],
    ['Infinity', { committed: 5, unknown: Number.POSITIVE_INFINITY, errors: 0 }],
    ['an unsafe integer', { committed: LIMIT + 1, unknown: 0, errors: 0 }],
    ['a numeric string', { committed: '5', unknown: 0, errors: 0 }],
    ['a bigint', { committed: 5n, unknown: 0, errors: 0 }],
    ['a throwing accessor', throwing],
  ])('rejects %s as a whole and degrades', (_label, value) => {
    expect(startedPulse().record(1, malformed(value))).toMatchObject({
      reason: 'transition',
      state: 'degraded',
      passes: 1,
      invalidPasses: 1,
      batches: 0,
      committed: 0,
      unknown: 0,
      errors: 0,
      emptyPolls: 0,
    });
  });

  it('reads each field once, so its value cannot change after validation', () => {
    let reads = 0;
    const shifting = {
      get committed(): number {
        reads += 1;
        return reads === 1 ? 2 : Number.NaN;
      },
      unknown: 0,
      errors: 0,
    };
    expect(createPulse().record(0, shifting)).toMatchObject({ committed: 2, invalidPasses: 0 });
    expect(reads).toBe(1);
  });

  it('never carries data strings or extra fields into a summary', () => {
    const pulse = createPulse();
    const extra = { ...commit(1), payload: 'marker-from-data', 'marker-key': 1 };
    const summaries = [
      pulse.record(0, extra),
      pulse.record(1, malformed({ ...extra, committed: 'marker-from-data' })),
      pulse.stop(2),
    ];
    const keys = [
      'batches',
      'clockAnomalies',
      'committed',
      'emptyPolls',
      'errors',
      'invalidPasses',
      'longestGapMs',
      'passes',
      'reason',
      'saturated',
      'sequence',
      'state',
      'unknown',
      'windowMs',
    ];
    for (const summary of summaries) {
      expect(summary).not.toBeNull();
      expect(Object.keys(summary ?? {}).sort()).toEqual(keys);
      expect(JSON.stringify(summary)).not.toContain('marker');
    }
  });
});

describe('clock anomalies', () => {
  it.each([
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['a negative time', -1],
    ['a time beyond the safe range', LIMIT + 1],
    ['a string', '20'],
    ['a bigint', 20n],
  ])('keeps the pass but flags %s', (_label, now) => {
    const pulse = startedPulse();
    expect(pulse.record(now as number, commit(3))).toMatchObject({
      state: 'degraded',
      committed: 3,
      clockAnomalies: 1,
      windowMs: 0,
    });
    // The next usable reading still measures from the last trusted one.
    expect(pulse.stop(30)).toMatchObject({ windowMs: 30, clockAnomalies: 0 });
  });

  it('restarts from a clock that went backwards, without negative time', () => {
    const pulse = startedPulse({ windowMs: 1_000 });
    expect(pulse.record(900, EMPTY)).toBeNull();
    expect(pulse.record(100, EMPTY)).toMatchObject({
      reason: 'transition',
      state: 'degraded',
      windowMs: 900,
      clockAnomalies: 1,
    });
    expect(pulse.record(1_099, EMPTY)).toBeNull();
    expect(pulse.record(1_100, EMPTY)).toMatchObject({ reason: 'period', windowMs: 1_000 });
  });

  it('accepts a clock that stands still', () => {
    const pulse = startedPulse();
    expect(pulse.record(0, EMPTY)).toBeNull();
    expect(pulse.stop(0)).toMatchObject({ windowMs: 0, clockAnomalies: 0, state: 'ok' });
  });

  it('signals a permanently broken clock once and loses no count at shutdown', () => {
    const pulse = startedPulse();
    expect(pulse.record(Number.NaN, commit(1))).toMatchObject({ state: 'degraded' });
    for (let i = 0; i < 50; i += 1) expect(pulse.record(Number.NaN, commit(1))).toBeNull();
    expect(pulse.stop(Number.NaN)).toMatchObject({
      reason: 'shutdown',
      state: 'degraded',
      committed: 50,
      clockAnomalies: 51,
    });
  });

  it('reports fractional clocks in whole milliseconds', () => {
    const pulse = startedPulse();
    pulse.record(10.25, EMPTY);
    expect(pulse.stop(20.75)).toMatchObject({ windowMs: 21, longestGapMs: 11 });
  });
});

describe('overflow', () => {
  it('stays exact up to the largest safe integer', () => {
    const pulse = startedPulse();
    pulse.record(1, commit(LIMIT - 1));
    pulse.record(2, commit(1));
    expect(pulse.stop(3)).toMatchObject({ committed: LIMIT, saturated: false });
  });

  it('caps and flags a larger count, for that window only', () => {
    const pulse = startedPulse({ windowMs: 10 });
    expect(pulse.record(1, commit(LIMIT))).toBeNull();
    expect(pulse.record(10, commit(1))).toMatchObject({ committed: LIMIT, batches: 2, saturated: true });
    expect(pulse.record(20, commit(4))).toMatchObject({ committed: 4, saturated: false });
  });

  it('caps the elapsed time of a clock that keeps jumping', () => {
    const pulse = startedPulse({ windowMs: LIMIT });
    expect(pulse.record(LIMIT - 1, EMPTY)).toBeNull();
    expect(pulse.record(0, EMPTY)).toMatchObject({ state: 'degraded' });
    expect(pulse.record(LIMIT - 1, EMPTY)).toBeNull();
    expect(pulse.record(0, EMPTY)).toBeNull();
    expect(pulse.record(LIMIT - 1, EMPTY)).toMatchObject({
      reason: 'period',
      windowMs: LIMIT,
      saturated: true,
      clockAnomalies: 1,
    });
  });
});

describe('shutdown', () => {
  it('delivers the unfinished window once', () => {
    const pulse = startedPulse();
    pulse.record(10, commit(6));
    expect(pulse.stop(15)).toMatchObject({
      sequence: 2,
      reason: 'shutdown',
      state: 'ok',
      windowMs: 15,
      passes: 1,
      committed: 6,
    });
    expect(pulse.stop(16)).toBeNull();
  });

  it('reports a worker stopped before its first pass', () => {
    expect(createPulse().stop(5)).toMatchObject({
      sequence: 1,
      reason: 'shutdown',
      state: 'starting',
      passes: 0,
      windowMs: 0,
    });
  });

  it('keeps the last health state visible', () => {
    const pulse = startedPulse({ failAfter: 1 });
    pulse.record(1, FAILED);
    expect(pulse.stop(2)).toMatchObject({ reason: 'shutdown', state: 'failing' });
  });

  it('hands back each late pass immediately instead of dropping it', () => {
    const pulse = startedPulse();
    pulse.stop(1);
    expect(pulse.record(2, commit(3))).toMatchObject({
      sequence: 3,
      reason: 'late',
      committed: 3,
      passes: 1,
    });
    expect(pulse.record(3, FAILED)).toMatchObject({ sequence: 4, reason: 'late', errors: 1, passes: 1 });
    expect(pulse.stop(4)).toBeNull();
  });
});

describe('options', () => {
  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, LIMIT + 1])('refuses %s', (value) => {
    expect(() => createPulse({ windowMs: value })).toThrow(RangeError);
    expect(() => createPulse({ failAfter: value })).toThrow(RangeError);
    expect(() => createPulse({ recoverAfter: value })).toThrow(RangeError);
  });
});

describe('conservation', () => {
  it('accounts for every pass exactly once over a long irregular run', () => {
    let seed = 20_261;
    const draw = (bound: number): number => {
      seed = (Math.imul(seed, 1_103_515_245) + 12_345) & 0x7fffffff;
      return (seed >>> 8) % bound;
    };
    const pulse = createPulse({ windowMs: 500 });
    const summaries: PulseSummary[] = [];
    const keep = (summary: PulseSummary | null): void => {
      if (summary !== null) summaries.push(summary);
    };
    const expected = {
      passes: 0,
      batches: 0,
      committed: 0,
      unknown: 0,
      errors: 0,
      emptyPolls: 0,
      invalidPasses: 0,
    };
    let now = 0;

    for (let i = 0; i < 5_000; i += 1) {
      now += draw(40);
      expected.passes += 1;
      if (draw(50) === 0) {
        expected.invalidPasses += 1;
        keep(pulse.record(now, malformed({ committed: -1, unknown: 0, errors: 0 })));
        continue;
      }
      const pass = {
        committed: draw(3) === 0 ? 0 : draw(20),
        unknown: draw(15) === 0 ? 1 : 0,
        errors: draw(10) === 0 ? 1 : 0,
      };
      expected.committed += pass.committed;
      expected.unknown += pass.unknown;
      expected.errors += pass.errors;
      if (pass.committed > 0) expected.batches += 1;
      if (pass.committed + pass.unknown + pass.errors === 0) expected.emptyPolls += 1;
      keep(pulse.record(now, pass));
    }
    keep(pulse.stop(now));

    const total = (key: keyof typeof expected): number =>
      summaries.reduce((sum, summary) => sum + summary[key], 0);
    expect({
      passes: total('passes'),
      batches: total('batches'),
      committed: total('committed'),
      unknown: total('unknown'),
      errors: total('errors'),
      emptyPolls: total('emptyPolls'),
      invalidPasses: total('invalidPasses'),
    }).toEqual(expected);
    expect(summaries.map((summary) => summary.sequence)).toEqual(summaries.map((_, index) => index + 1));
    expect(summaries.at(-1)?.reason).toBe('shutdown');
  });
});
