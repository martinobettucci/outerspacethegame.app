/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_PERIOD_DAYS,
  MAX_SCALE,
  MIN_PERIOD_DAYS,
  MIN_SCALE,
  MS_PER_DAY,
  dayEta,
  departure,
  missedSlots,
  slotTime,
  type Cadence,
} from './fleetClock.js';

const MAX = Number.MAX_SAFE_INTEGER;
const EPOCH_2026 = Date.UTC(2026, 0, 1);

type ExactScale = { scale: number; num: bigint; den: bigint };

/** Hand-written rationals, independent from the parser under test. */
const EXACT_SCALES: readonly ExactScale[] = [
  { scale: 0.001, num: 1n, den: 1_000n },
  { scale: 0.0010000000000000002, num: 10_000_000_000_000_002n, den: 10n ** 19n },
  { scale: 0.007, num: 7n, den: 1_000n },
  { scale: 0.1, num: 1n, den: 10n },
  { scale: 0.3, num: 3n, den: 10n },
  { scale: 1, num: 1n, den: 1n },
  { scale: 1.0000000000000002, num: 10_000_000_000_000_002n, den: 10n ** 16n },
  { scale: 1.1, num: 11n, den: 10n },
  { scale: 2.5, num: 5n, den: 2n },
  { scale: 7, num: 7n, den: 1n },
  { scale: 1234.567, num: 1_234_567n, den: 1_000n },
  { scale: 86_399.999, num: 86_399_999n, den: 1_000n },
  { scale: 86_400, num: 86_400n, den: 1n },
];

function cadence(overrides: Partial<Cadence> = {}): Cadence {
  return { anchorMs: 0, periodDays: 1, scale: 1, ...overrides };
}

/** Small seeded generator that keeps every randomized run reproducible. */
function createRandom(seed: number): (min: number, max: number) => number {
  let state = seed >>> 0;
  return (min, max) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return min + Math.floor((state / 2 ** 32) * (max - min + 1));
  };
}

function pick<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`No item at index ${index}`);
  }
  return item;
}

/** Checks a ceiling by cross multiplication, without any division. */
function isExactCeiling(
  offsetMs: number,
  slot: number,
  periodDays: number,
  exact: { num: bigint; den: bigint },
): boolean {
  const offset = BigInt(offsetMs);
  const target = BigInt(slot) * BigInt(periodDays) * BigInt(MS_PER_DAY) * exact.den;
  return offset * exact.num >= target && (offset - 1n) * exact.num < target;
}

describe('public limits', () => {
  it('exposes the documented constants', () => {
    expect(MS_PER_DAY).toBe(86_400_000);
    expect([MIN_PERIOD_DAYS, MAX_PERIOD_DAYS]).toEqual([1, 365]);
    expect([MIN_SCALE, MAX_SCALE]).toEqual([0.001, 86_400]);
  });
});

describe('slotTime', () => {
  it.each([
    { scale: 1, periodDays: 1, slot: 1, offset: 86_400_000 },
    { scale: 1, periodDays: 365, slot: 1, offset: 31_536_000_000 },
    { scale: 0.001, periodDays: 1, slot: 1, offset: 86_400_000_000 },
    { scale: 0.007, periodDays: 1, slot: 1, offset: 12_342_857_143 },
    { scale: 0.1, periodDays: 1, slot: 1, offset: 864_000_000 },
    { scale: 0.3, periodDays: 1, slot: 1, offset: 288_000_000 },
    { scale: 1.1, periodDays: 1, slot: 1, offset: 78_545_455 },
    { scale: 1.1, periodDays: 1, slot: 11, offset: 864_000_000 },
    { scale: 1.5, periodDays: 1, slot: 1, offset: 57_600_000 },
    { scale: 7, periodDays: 1, slot: 1, offset: 12_342_858 },
    { scale: 7, periodDays: 1, slot: 2, offset: 24_685_715 },
    { scale: 7, periodDays: 1, slot: 7, offset: 86_400_000 },
    { scale: 7, periodDays: 7, slot: 1, offset: 86_400_000 },
    { scale: 86_399.999, periodDays: 1, slot: 1, offset: 1_001 },
    { scale: 86_399.999, periodDays: 1, slot: 86_399_999, offset: 86_400_000_000 },
    { scale: 86_400, periodDays: 1, slot: 1, offset: 1_000 },
  ])(
    'places slot $slot at offset $offset for scale $scale and period $periodDays',
    ({ scale, periodDays, slot, offset }) => {
      const plan = cadence({ anchorMs: 1_234, scale, periodDays });
      expect(slotTime(plan, slot)).toBe(1_234 + offset);
    },
  );

  it.each(EXACT_SCALES)('keeps slot zero on the anchor at scale $scale', ({ scale }) => {
    expect(slotTime(cadence({ anchorMs: EPOCH_2026, scale }), 0)).toBe(EPOCH_2026);
  });

  it.each(EXACT_SCALES)('matches the exact ceiling at scale $scale', (exact) => {
    const failures: string[] = [];
    for (const periodDays of [1, 2, 30, 365]) {
      const plan = cadence({ periodDays, scale: exact.scale });
      for (let slot = 0; slot <= 200; slot += 1) {
        if (!isExactCeiling(slotTime(plan, slot), slot, periodDays, exact)) {
          failures.push(`period ${periodDays} slot ${slot}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('matches the exact ceiling for random decimal scales', () => {
    const random = createRandom(41);
    const failures: string[] = [];
    for (let run = 0; run < 3_000; run += 1) {
      const thousandths = random(1, 86_400_000);
      const periodDays = random(1, 365);
      const slot = random(0, 100);
      const anchorMs = random(0, 4_000_000_000_000);
      const plan = { anchorMs, periodDays, scale: thousandths / 1_000 };
      const offset = slotTime(plan, slot) - anchorMs;
      const exact = { num: BigInt(thousandths), den: 1_000n };
      if (!isExactCeiling(offset, slot, periodDays, exact)) {
        failures.push(JSON.stringify({ plan, slot, offset }));
      }
    }
    expect(failures).toEqual([]);
  });

  it('reaches the largest safe timestamp and rejects the next millisecond', () => {
    const slot = 9_007_199_254_740;
    expect(slotTime(cadence({ anchorMs: 991, scale: 86_400 }), slot)).toBe(MAX);
    expect(() => slotTime(cadence({ anchorMs: 992, scale: 86_400 }), slot)).toThrow(RangeError);
  });

  it('rejects a product far beyond the safe range', () => {
    const plan = cadence({ periodDays: 365, scale: 0.001 });
    expect(() => slotTime(plan, MAX)).toThrow(RangeError);
  });
});

describe('departure', () => {
  it('uses slot zero when the fleet is ready before the anchor', () => {
    const plan = cadence({ anchorMs: 5_000 });
    expect(departure(plan, 0, null)).toEqual({ slot: 0, atMs: 5_000 });
    expect(departure(plan, 4_999, null)).toEqual({ slot: 0, atMs: 5_000 });
  });

  it('launches at the anchor when completion coincides with it', () => {
    const plan = cadence({ anchorMs: 5_000 });
    expect(departure(plan, 5_000, null)).toEqual({ slot: 0, atMs: 5_000 });
  });

  it('moves to slot one a millisecond after the anchor', () => {
    const plan = cadence({ anchorMs: 5_000 });
    expect(departure(plan, 5_001, null)).toEqual({
      slot: 1,
      atMs: 5_000 + MS_PER_DAY,
    });
  });

  it('stays strictly after the last slot when completion is early', () => {
    const plan = cadence({ anchorMs: 5_000, scale: 86_400 });
    expect(departure(plan, 0, 0)).toEqual({ slot: 1, atMs: 6_000 });
    expect(departure(plan, 5_000, 0)).toEqual({ slot: 1, atMs: 6_000 });
    expect(departure(plan, 5_000, 12)).toEqual({ slot: 13, atMs: 18_000 });
  });

  it.each(EXACT_SCALES)('honors every slot boundary at scale $scale', ({ scale }) => {
    const plan = cadence({ anchorMs: 10_000, scale });
    const failures: string[] = [];
    for (let slot = 0; slot <= 60; slot += 1) {
      const atMs = slotTime(plan, slot);
      const before = departure(plan, atMs - 1, null).slot;
      const exact = departure(plan, atMs, null);
      const after = departure(plan, atMs + 1, null).slot;
      if (before !== slot || exact.slot !== slot || exact.atMs !== atMs || after !== slot + 1) {
        failures.push(`slot ${slot}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('agrees with a linear search on short horizons', () => {
    const random = createRandom(97);
    const failures: string[] = [];
    for (let run = 0; run < 500; run += 1) {
      const { scale } = pick(EXACT_SCALES, random(0, EXACT_SCALES.length - 1));
      const plan = { anchorMs: random(0, 1_000_000), periodDays: random(1, 9), scale };
      const ready = random(0, slotTime(plan, 30));
      const last = random(0, 1) === 0 ? null : random(0, 30);
      let expected = last === null ? 0 : last + 1;
      while (slotTime(plan, expected) < ready) {
        expected += 1;
      }
      if (departure(plan, ready, last).slot !== expected) {
        failures.push(JSON.stringify({ plan, ready, last, expected }));
      }
    }
    expect(failures).toEqual([]);
  });

  it('resolves a very late worker directly', () => {
    const plan = cadence({ anchorMs: EPOCH_2026, scale: 86_400 });
    const ready = EPOCH_2026 + 10_000 * MS_PER_DAY + 1;
    expect(departure(plan, ready, 3)).toEqual({
      slot: 864_000_001,
      atMs: EPOCH_2026 + 864_000_001_000,
    });
  });

  it('accepts the final safe millisecond', () => {
    expect(departure(cadence({ anchorMs: MAX }), MAX, null)).toEqual({
      slot: 0,
      atMs: MAX,
    });
    expect(departure(cadence({ anchorMs: 991, scale: 86_400 }), MAX, null)).toEqual({
      slot: 9_007_199_254_740,
      atMs: MAX,
    });
  });

  it('rejects a departure beyond the final safe millisecond', () => {
    expect(() => departure(cadence({ anchorMs: MAX }), MAX, 0)).toThrow(RangeError);
    expect(() => departure(cadence({ anchorMs: 990, scale: 86_400 }), MAX, null)).toThrow(RangeError);
    expect(() => departure(cadence({ scale: 86_400 }), 0, MAX)).toThrow(RangeError);
  });
});

describe('missedSlots', () => {
  it('reports no missed slot up to the anchor', () => {
    const plan = cadence({ anchorMs: 5_000 });
    expect(missedSlots(plan, 0, null)).toBe(0);
    expect(missedSlots(plan, 5_000, null)).toBe(0);
  });

  it('counts a slot once its instant has passed', () => {
    const plan = cadence({ anchorMs: 5_000, scale: 86_400 });
    expect(missedSlots(plan, 5_001, null)).toBe(1);
    expect(missedSlots(plan, 6_000, null)).toBe(1);
    expect(missedSlots(plan, 6_001, null)).toBe(2);
  });

  it('starts counting after the last launched slot', () => {
    const plan = cadence({ anchorMs: 5_000, scale: 86_400 });
    expect(missedSlots(plan, 9_001, 0)).toBe(4);
    expect(missedSlots(plan, 9_001, 3)).toBe(1);
    expect(missedSlots(plan, 9_001, 4)).toBe(0);
    expect(missedSlots(plan, 9_001, 50)).toBe(0);
  });

  it('counts a long outage directly', () => {
    const plan = cadence({ anchorMs: EPOCH_2026, scale: 86_400 });
    const now = EPOCH_2026 + 10_000 * MS_PER_DAY + 1;
    expect(missedSlots(plan, now, null)).toBe(864_000_001);
  });

  it('counts up to the largest safe timestamp', () => {
    const plan = cadence({ scale: 86_400 });
    expect(missedSlots(plan, MAX, null)).toBe(9_007_199_254_741);
  });

  it('rejects a last slot without a safe instant', () => {
    expect(() => missedSlots(cadence(), 0, MAX)).toThrow(RangeError);
  });
});

describe('dayEta', () => {
  it('returns zero for a current or past target', () => {
    expect(dayEta(cadence(), 1_000, 1_000)).toBe(0);
    expect(dayEta(cadence(), 1_000, 999)).toBe(0);
    expect(dayEta(cadence(), MAX, 0)).toBe(0);
  });

  it.each([
    { scale: 1, remaining: 1, days: 1 },
    { scale: 1, remaining: 86_400_000, days: 1 },
    { scale: 1, remaining: 86_400_001, days: 2 },
    { scale: 2, remaining: 43_200_000, days: 1 },
    { scale: 2, remaining: 43_200_001, days: 2 },
    { scale: 7, remaining: 12_342_858, days: 1 },
    { scale: 7, remaining: 12_342_859, days: 2 },
    { scale: 0.001, remaining: 86_400_000_000, days: 1 },
    { scale: 0.001, remaining: 86_400_000_001, days: 2 },
    { scale: 86_400, remaining: 1_000, days: 1 },
    { scale: 86_400, remaining: 1_001, days: 2 },
  ])('returns $days for $remaining ms remaining at scale $scale', ({ scale, remaining, days }) => {
    expect(dayEta(cadence({ scale }), 700, 700 + remaining)).toBe(days);
  });

  it.each(EXACT_SCALES)('spans whole periods between slots at scale $scale', ({ scale }) => {
    const failures: string[] = [];
    for (const periodDays of [1, 3, 365]) {
      const plan = cadence({ anchorMs: 321, periodDays, scale });
      for (let from = 0; from <= 12; from += 1) {
        for (let count = 0; count <= 12; count += 1) {
          const days = dayEta(plan, slotTime(plan, from), slotTime(plan, from + count));
          if (days !== count * periodDays) {
            failures.push(`period ${periodDays} from ${from} count ${count}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('does not depend on the anchor or the period', () => {
    const first = cadence({ anchorMs: 0, periodDays: 1, scale: 3 });
    const second = cadence({ anchorMs: EPOCH_2026, periodDays: 90, scale: 3 });
    expect(dayEta(first, 10, 100_000_000)).toBe(4);
    expect(dayEta(second, 10, 100_000_000)).toBe(4);
  });

  it('covers the whole safe range', () => {
    expect(dayEta(cadence({ scale: 86_400 }), 0, MAX)).toBe(9_007_199_254_741);
    expect(dayEta(cadence({ scale: 0.001 }), 0, MAX)).toBe(104_250);
  });
});

describe('input validation', () => {
  const operations: ReadonlyArray<{
    name: string;
    run: (plan: Cadence) => unknown;
  }> = [
    { name: 'slotTime', run: (plan) => slotTime(plan, 0) },
    { name: 'departure', run: (plan) => departure(plan, 0, null) },
    { name: 'missedSlots', run: (plan) => missedSlots(plan, 0, null) },
    { name: 'dayEta', run: (plan) => dayEta(plan, 0, 0) },
  ];

  const text = '2' as unknown as number;
  const absent = undefined as unknown as number;
  const badCounts = [-1, 0.5, NaN, Infinity, -Infinity, MAX + 1, text, absent];
  const badPeriods = [-1, 0, 1.5, 366, NaN, Infinity, MAX + 1, text, absent];
  const badScales = [
    -1,
    0,
    0.0009999999999999998,
    86_400.00000000001,
    NaN,
    Infinity,
    -Infinity,
    text,
    absent,
  ];

  describe.each(operations)('$name', ({ run }) => {
    it('rejects invalid anchors', () => {
      for (const anchorMs of badCounts) {
        expect(() => run(cadence({ anchorMs }))).toThrow(RangeError);
      }
    });

    it('rejects invalid periods', () => {
      for (const periodDays of badPeriods) {
        expect(() => run(cadence({ periodDays }))).toThrow(RangeError);
      }
    });

    it('rejects invalid scales', () => {
      for (const scale of badScales) {
        expect(() => run(cadence({ scale }))).toThrow(RangeError);
      }
    });

    it('accepts the limits of each range', () => {
      for (const periodDays of [MIN_PERIOD_DAYS, MAX_PERIOD_DAYS]) {
        for (const scale of [MIN_SCALE, MAX_SCALE]) {
          for (const anchorMs of [0, MAX]) {
            expect(() => run({ anchorMs, periodDays, scale })).not.toThrow();
          }
        }
      }
    });
  });

  it('rejects invalid timestamps and slot indexes', () => {
    const plan = cadence();
    for (const value of badCounts) {
      expect(() => slotTime(plan, value)).toThrow(RangeError);
      expect(() => departure(plan, value, null)).toThrow(RangeError);
      expect(() => departure(plan, 0, value)).toThrow(RangeError);
      expect(() => missedSlots(plan, value, null)).toThrow(RangeError);
      expect(() => missedSlots(plan, 0, value)).toThrow(RangeError);
      expect(() => dayEta(plan, value, 0)).toThrow(RangeError);
      expect(() => dayEta(plan, 0, value)).toThrow(RangeError);
    }
  });

  it('names the rejected field', () => {
    expect(() => slotTime(cadence({ anchorMs: -1 }), 0)).toThrow(/anchorMs/);
    expect(() => slotTime(cadence({ periodDays: 0 }), 0)).toThrow(/periodDays/);
    expect(() => slotTime(cadence({ scale: 0 }), 0)).toThrow(/scale/);
    expect(() => slotTime(cadence(), -1)).toThrow(/slot/);
    expect(() => departure(cadence(), -1, null)).toThrow(/readyAtMs/);
    expect(() => departure(cadence(), 0, -1)).toThrow(/lastSlot/);
    expect(() => missedSlots(cadence(), -1, null)).toThrow(/nowMs/);
    expect(() => dayEta(cadence(), 0, -1)).toThrow(/atMs/);
  });
});

describe('randomized constraints', () => {
  it('selects the earliest valid slot and agrees with missedSlots', () => {
    const random = createRandom(2_026);
    const failures: string[] = [];
    for (let run = 0; run < 4_000; run += 1) {
      const { scale } = pick(EXACT_SCALES, random(0, EXACT_SCALES.length - 1));
      const plan = {
        anchorMs: random(0, 4_000_000_000_000),
        periodDays: random(1, 365),
        scale,
      };
      const ready = Math.max(0, plan.anchorMs + random(-1_000_000_000, 1_000_000_000_000));
      const last = random(0, 3) === 0 ? null : random(0, 200);
      const allowed = last === null ? 0 : last + 1;
      const result = departure(plan, ready, last);
      const valid =
        result.atMs >= ready &&
        result.slot >= allowed &&
        result.atMs === slotTime(plan, result.slot) &&
        (result.slot === allowed || slotTime(plan, result.slot - 1) < ready) &&
        missedSlots(plan, ready, last) === result.slot - allowed;
      if (!valid) {
        failures.push(JSON.stringify({ plan, ready, last, result }));
      }
    }
    expect(failures).toEqual([]);
  });

  it('never moves backward when completion moves forward', () => {
    const random = createRandom(77);
    const failures: string[] = [];
    for (const { scale } of EXACT_SCALES) {
      const plan = cadence({ anchorMs: 50_000, periodDays: random(1, 20), scale });
      const period = slotTime(plan, 1) - slotTime(plan, 0);
      let ready = 0;
      let previous = departure(plan, ready, null);
      for (let step = 0; step < 300; step += 1) {
        ready += random(0, period);
        const current = departure(plan, ready, null);
        if (current.slot < previous.slot || current.atMs < previous.atMs) {
          failures.push(`scale ${scale} step ${step}`);
        }
        previous = current;
      }
    }
    expect(failures).toEqual([]);
  });

  it('keeps chained launches strictly increasing', () => {
    const random = createRandom(313);
    const failures: string[] = [];
    for (const { scale } of EXACT_SCALES) {
      const plan = cadence({ anchorMs: EPOCH_2026, periodDays: random(1, 30), scale });
      const period = slotTime(plan, 1) - slotTime(plan, 0);
      let previous = departure(plan, EPOCH_2026, null);
      for (let launch = 0; launch < 400; launch += 1) {
        const ready = previous.atMs + random(0, 2 * period);
        const current = departure(plan, ready, previous.slot);
        if (current.slot <= previous.slot || current.atMs <= previous.atMs || current.atMs < ready) {
          failures.push(`scale ${scale} launch ${launch}`);
        }
        previous = current;
      }
    }
    expect(failures).toEqual([]);
  });
});

describe('fake clock simulations', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(EPOCH_2026);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays exact through ten years of jittered launches', () => {
    const random = createRandom(10);
    const plan = cadence({ anchorMs: EPOCH_2026, scale: 7 });
    const exact = { num: 7n, den: 1n };
    const finalSlot = 3_652 * 7;
    const failures: string[] = [];
    let launch = departure(plan, Date.now(), null);
    for (let expected = 0; expected < finalSlot; expected += 1) {
      const offset = launch.atMs - EPOCH_2026;
      if (launch.slot !== expected || !isExactCeiling(offset, expected, 1, exact)) {
        failures.push(`slot ${expected}`);
      }
      vi.setSystemTime(launch.atMs + random(0, 999));
      launch = departure(plan, Date.now(), launch.slot);
    }
    expect(failures).toEqual([]);
    expect(launch.slot).toBe(finalSlot);
    expect(new Date(launch.atMs).toISOString()).toBe('2036-01-01T00:00:00.000Z');

    const roundedPeriod = slotTime(plan, 1) - slotTime(plan, 0);
    const chained = EPOCH_2026 + finalSlot * roundedPeriod;
    expect(chained - launch.atMs).toBe(21_912);
  });

  it('accounts for every slot through twelve years of outages', () => {
    const random = createRandom(12);
    const plan = cadence({ anchorMs: EPOCH_2026, periodDays: 2, scale: 3.7 });
    const end = Date.UTC(2038, 0, 1);
    const failures: string[] = [];
    let last: number | null = null;
    let launched = 0;
    let missed = 0;
    while (Date.now() < end) {
      vi.advanceTimersByTime(random(0, 40 * MS_PER_DAY));
      const now = Date.now();
      const skipped = missedSlots(plan, now, last);
      const next = departure(plan, now, last);
      const allowed: number = last === null ? 0 : last + 1;
      if (next.slot !== allowed + skipped || next.atMs < now) {
        failures.push(`slot ${next.slot}`);
      }
      vi.setSystemTime(next.atMs);
      last = next.slot;
      launched += 1;
      missed += skipped;
    }
    expect(failures).toEqual([]);
    expect(launched).toBeGreaterThan(100);
    expect(missed).toBeGreaterThan(0);
    expect(launched + missed).toBe((last ?? -1) + 1);
    expect(slotTime(plan, last ?? 0)).toBe(Date.now());
  });

  it('ignores the system clock', () => {
    const plan = cadence({ anchorMs: 1_000, scale: 7 });
    const sample = () => [
      slotTime(plan, 9),
      departure(plan, 90_000_000, 2),
      missedSlots(plan, 90_000_000, 2),
      dayEta(plan, 5, 90_000_000),
    ];
    const before = sample();
    vi.setSystemTime(Date.UTC(2090, 5, 1));
    expect(sample()).toEqual(before);
  });
});

describe('purity', () => {
  it('accepts a frozen plan and leaves it unchanged', () => {
    const plan = Object.freeze(cadence({ anchorMs: 1_000, periodDays: 3, scale: 1.1 }));
    slotTime(plan, 4);
    departure(plan, 2_000, 1);
    missedSlots(plan, 2_000, 1);
    dayEta(plan, 0, 2_000);
    expect(plan).toEqual({ anchorMs: 1_000, periodDays: 3, scale: 1.1 });
  });
});

describe('samples published in cadence.md', () => {
  const plan: Cadence = { anchorMs: 1_767_225_600_000, periodDays: 1, scale: 7 };

  it.each([
    { slot: 0, atMs: 1_767_225_600_000 },
    { slot: 1, atMs: 1_767_237_942_858 },
    { slot: 2, atMs: 1_767_250_285_715 },
    { slot: 3, atMs: 1_767_262_628_572 },
    { slot: 7, atMs: 1_767_312_000_000 },
    { slot: 25_564, atMs: 2_082_758_400_000 },
  ])('lists slot $slot at $atMs', ({ slot, atMs }) => {
    expect(slotTime(plan, slot)).toBe(atMs);
  });

  it.each([
    { ready: 1_767_225_600_000, last: null, slot: 0, atMs: 1_767_225_600_000, missed: 0 },
    { ready: 1_767_237_942_858, last: null, slot: 1, atMs: 1_767_237_942_858, missed: 1 },
    { ready: 1_767_237_942_859, last: null, slot: 2, atMs: 1_767_250_285_715, missed: 2 },
    { ready: 1_767_225_600_000, last: 2, slot: 3, atMs: 1_767_262_628_572, missed: 0 },
    { ready: 1_767_312_000_001, last: 0, slot: 8, atMs: 1_767_324_342_858, missed: 7 },
  ])(
    'lists slot $slot for completion $ready after last slot $last',
    ({ ready, last, slot, atMs, missed }) => {
      expect(departure(plan, ready, last)).toEqual({ slot, atMs });
      expect(missedSlots(plan, ready, last)).toBe(missed);
    },
  );
});
