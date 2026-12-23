/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import { describe, expect, it } from 'vitest';
import { auditClock, GAME_DAY_MS, TIME_TOLERANCE_MS } from './reserveAudit.js';
import type { ClockAudit } from './reserveAudit.js';

const START = Date.UTC(2026, 0, 1);

/** Rounded epoch time reached after a number of game days. */
function timeAt(days: number, scale: number): number {
  return START + Math.round((days * GAME_DAY_MS) / scale);
}

/**
 * Two pilots use 0.02 tonnes of food per day and 0.01 tonnes of air per day.
 * Default cargo lasts 30 days for food and water and 40 days for air.
 * The warning threshold is 6 days of autonomy.
 */
function voyage(alarmDays: number, lossDays: number, overrides: Partial<ClockAudit> = {}): ClockAudit {
  // An intentionally invalid multiplier tests the model alone. Keep the
  // two observed timestamps valid unless the caller overrides them.
  const scale =
    overrides.scale && overrides.scale > 0 && Number.isFinite(overrides.scale) ? overrides.scale : 1;
  return {
    scale,
    start: START,
    alarm: timeAt(alarmDays, scale),
    loss: timeAt(lossDays, scale),
    food: 0.6,
    water: 0.6,
    oxygen: 0.4,
    crew: 2,
    daily: 0.01,
    airRatio: 0.5,
    capacityDays: 30,
    alarmFraction: 0.2,
    ...overrides,
  };
}

describe('nominal voyage', () => {
  it.each([
    { scale: 1, alarmMs: 2_073_600_000, lossMs: 2_592_000_000 },
    { scale: 1800, alarmMs: 1_152_000, lossMs: 1_440_000 },
    { scale: 3600, alarmMs: 576_000, lossMs: 720_000 },
  ])('matches the theoretical clock at speed $scale', ({ scale, alarmMs, lossMs }) => {
    const result = auditClock(voyage(24, 30, { scale, alarm: START + alarmMs, loss: START + lossMs }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBeCloseTo(START + alarmMs, 2);
    expect(result.expectedLoss).toBeCloseTo(START + lossMs, 2);
    expect(result.airLeft).toBeCloseTo(0.1, 10);
  });

  it('halves the autonomy when the crew doubles', () => {
    const result = auditClock(voyage(9, 15, { crew: 4 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedLoss).toBeCloseTo(timeAt(15, 1), 2);
  });
});

describe('cargo above the resupply ceiling', () => {
  it.each([1, 1800, 3600])('keeps the full surplus at speed %d', (scale) => {
    const result = auditClock(voyage(144, 150, { scale, food: 3, water: 4, oxygen: 2 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBeCloseTo(timeAt(144, scale), 2);
    expect(result.expectedLoss).toBeCloseTo(timeAt(150, scale), 2);
    expect(result.airLeft).toBeCloseTo(0.5, 10);
  });

  it('reports times computed from a capped cargo', () => {
    const result = auditClock(voyage(24, 30, { food: 3, water: 4, oxygen: 2 }));

    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toMatch(/^alarm observed .* ms early$/);
    expect(result.errors[1]).toMatch(/^loss observed .* ms early$/);
  });
});

describe('limiting reserve', () => {
  it.each([
    { name: 'food', cargo: { food: 0.2 }, alarmDays: 4, lossDays: 10, airLeft: 0.3 },
    { name: 'water', cargo: { water: 0.2 }, alarmDays: 4, lossDays: 10, airLeft: 0.3 },
    { name: 'air', cargo: { oxygen: 0.2 }, alarmDays: 14, lossDays: 20, airLeft: 0 },
  ])('follows $name when it runs out first', ({ cargo, alarmDays, lossDays, airLeft }) => {
    const result = auditClock(voyage(alarmDays, lossDays, cargo));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBeCloseTo(timeAt(alarmDays, 1), 2);
    expect(result.expectedLoss).toBeCloseTo(timeAt(lossDays, 1), 2);
    expect(result.airLeft).toBeCloseTo(airLeft, 10);
  });

  it('returns exactly zero when air runs out first', () => {
    expect(auditClock(voyage(14, 20, { oxygen: 0.2 })).airLeft).toBe(0);
  });
});

describe('warning threshold', () => {
  it('warns at departure when the cargo is already low', () => {
    const result = auditClock(voyage(0, 5, { food: 0.1 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBe(START);
    expect(result.expectedLoss).toBeCloseTo(timeAt(5, 1), 2);
  });

  it('warns at departure when the cargo equals the threshold', () => {
    const result = auditClock(voyage(0, 6, { food: 0.12 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBeCloseTo(START, 2);
  });

  it('aligns the warning with the loss for a zero fraction', () => {
    const result = auditClock(voyage(30, 30, { alarmFraction: 0 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBe(result.expectedLoss);
  });

  it('warns at departure for a full cargo and a fraction of one', () => {
    const result = auditClock(voyage(0, 30, { alarmFraction: 1 }));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBeCloseTo(START, 2);
  });
});

describe('empty reserves', () => {
  it.each([
    { name: 'food', cargo: { food: 0 }, airLeft: 0.4 },
    { name: 'water', cargo: { water: 0 }, airLeft: 0.4 },
    { name: 'air', cargo: { oxygen: 0 }, airLeft: 0 },
    { name: 'all', cargo: { food: 0, water: 0, oxygen: 0 }, airLeft: 0 },
  ])('places both events at departure with empty $name', ({ cargo, airLeft }) => {
    const result = auditClock(voyage(0, 0, cargo));

    expect(result.errors).toEqual([]);
    expect(result.expectedAlarm).toBe(START);
    expect(result.expectedLoss).toBe(START);
    expect(result.airLeft).toBeCloseTo(airLeft, 10);
  });
});

describe('legacy voyage without air data', () => {
  it.each([0, 0.5, 1000])('ignores air with a ratio of %d', (airRatio) => {
    const result = auditClock(voyage(24, 30, { oxygen: null, airRatio }));

    expect(result.errors).toEqual([]);
    expect(result.expectedLoss).toBeCloseTo(timeAt(30, 1), 2);
    expect(result.airLeft).toBeNull();
  });

  it('rejects a missing air value', () => {
    const result = auditClock(voyage(24, 30, { oxygen: undefined as unknown as null }));

    expect(result.errors).toEqual(['oxygen must be a finite non-negative number or null']);
    expect(result.expectedLoss).toBeNaN();
    expect(result.airLeft).toBeNull();
  });
});

describe('shifted observations', () => {
  it.each([1, 1800, 3600])('reports a delayed warning at speed %d', (scale) => {
    const input = voyage(24, 30, { scale });
    const result = auditClock({ ...input, alarm: input.alarm + 5000 });

    expect(result.errors).toEqual(['alarm observed 5000.000 ms late']);
    expect(result.expectedAlarm).toBeCloseTo(input.alarm, 2);
  });

  it('reports a delayed loss', () => {
    const input = voyage(24, 30);
    const result = auditClock({ ...input, loss: input.loss + 60_000 });

    expect(result.errors).toEqual(['loss observed 60000.000 ms late']);
    expect(result.expectedLoss).toBeCloseTo(input.loss, 2);
  });

  it('reports early events', () => {
    const input = voyage(24, 30);
    const result = auditClock({
      ...input,
      alarm: input.alarm - 5000,
      loss: input.loss - 5000,
    });

    expect(result.errors).toEqual(['alarm observed 5000.000 ms early', 'loss observed 5000.000 ms early']);
  });

  it('reports a warning recorded before departure', () => {
    const result = auditClock(voyage(0, 5, { food: 0.1, alarm: START - 5000 }));

    expect(result.errors).toEqual(['alarm observed 5000.000 ms early', 'alarm precedes start']);
  });

  it('reports a loss recorded before the warning', () => {
    const input = voyage(24, 30);
    const result = auditClock({ ...input, loss: input.alarm - 5000 });

    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toMatch(/^loss observed .* ms early$/);
    expect(result.errors[1]).toBe('loss precedes alarm');
  });
});

describe('millisecond rounding', () => {
  const fractional = voyage(24, 30, { scale: 7 });
  const alarmTime = START + (24 * GAME_DAY_MS) / 7;
  const lossTime = START + (30 * GAME_DAY_MS) / 7;

  it.each([
    { name: 'floor', round: Math.floor },
    { name: 'nearest', round: Math.round },
    { name: 'ceiling', round: Math.ceil },
  ])('accepts $name rounding of fractional times', ({ round }) => {
    const result = auditClock({ ...fractional, alarm: round(alarmTime), loss: round(lossTime) });

    expect(result.errors).toEqual([]);
    expect(Number.isInteger(result.expectedAlarm)).toBe(false);
    expect(Number.isInteger(result.expectedLoss)).toBe(false);
  });

  it('rejects the next millisecond outside the rounded interval', () => {
    const early = auditClock({ ...fractional, loss: Math.floor(lossTime) - 1 });
    const late = auditClock({ ...fractional, loss: Math.ceil(lossTime) + 1 });

    expect(early.errors).toHaveLength(1);
    expect(early.errors[0]).toMatch(/^loss observed 1\.\d{3} ms early$/);
    expect(late.errors).toHaveLength(1);
    expect(late.errors[0]).toMatch(/^loss observed 1\.\d{3} ms late$/);
  });

  it.each([-TIME_TOLERANCE_MS, 0, TIME_TOLERANCE_MS])('accepts an exact offset of %d ms', (offset) => {
    const time = START + offset;
    expect(auditClock(voyage(0, 0, { food: 0, alarm: time, loss: time })).errors).toEqual([]);
  });

  it('rejects an offset slightly above the tolerance', () => {
    const time = START + 1.25;
    const result = auditClock(voyage(0, 0, { food: 0, alarm: time, loss: time }));

    expect(result.errors).toEqual(['alarm observed 1.250 ms late', 'loss observed 1.250 ms late']);
  });
});

describe('safety checks', () => {
  const invalidModels: ReadonlyArray<{ overrides: Partial<ClockAudit>; message: string }> = [
    { overrides: { scale: 0 }, message: 'scale must be a finite positive number' },
    { overrides: { scale: Number.NaN }, message: 'scale must be a finite positive number' },
    { overrides: { daily: 0 }, message: 'daily must be a finite positive number' },
    { overrides: { daily: -0.01 }, message: 'daily must be a finite positive number' },
    { overrides: { capacityDays: 0 }, message: 'capacityDays must be a finite positive number' },
    { overrides: { food: -1 }, message: 'food must be a finite non-negative number' },
    {
      overrides: { water: Number.POSITIVE_INFINITY },
      message: 'water must be a finite non-negative number',
    },
    { overrides: { airRatio: -1 }, message: 'airRatio must be a finite non-negative number' },
    { overrides: { airRatio: 0 }, message: 'airRatio must be positive when oxygen is measured' },
    {
      overrides: { oxygen: -1 },
      message: 'oxygen must be a finite non-negative number or null',
    },
    {
      overrides: { oxygen: Number.NaN },
      message: 'oxygen must be a finite non-negative number or null',
    },
    { overrides: { crew: 0 }, message: 'crew must be a positive integer' },
    { overrides: { crew: 1.5 }, message: 'crew must be a positive integer' },
    { overrides: { alarmFraction: -0.1 }, message: 'alarmFraction must be between 0 and 1' },
    { overrides: { alarmFraction: 1.1 }, message: 'alarmFraction must be between 0 and 1' },
    {
      overrides: { start: Number.NaN },
      message: 'start must be a valid epoch time in milliseconds',
    },
    {
      overrides: { start: 8.65e15 },
      message: 'start must be a valid epoch time in milliseconds',
    },
  ];

  it.each(invalidModels)('$message', ({ overrides, message }) => {
    const result = auditClock(voyage(24, 30, overrides));

    expect(result.errors).toEqual([message]);
    expect(result.expectedAlarm).toBeNaN();
    expect(result.expectedLoss).toBeNaN();
    expect(result.airLeft).toBeNull();
  });

  it('collects every invalid field in a stable order', () => {
    const result = auditClock(voyage(24, 30, { crew: 0, scale: 0, loss: Number.NaN }));

    expect(result.errors).toEqual([
      'scale must be a finite positive number',
      'crew must be a positive integer',
      'loss must be a valid epoch time in milliseconds',
    ]);
  });

  it.each(['alarm', 'loss'] as const)('keeps the projection when %s is invalid', (field) => {
    const result = auditClock({ ...voyage(24, 30), [field]: Number.NaN });

    expect(result.errors).toEqual([`${field} must be a valid epoch time in milliseconds`]);
    expect(result.expectedAlarm).toBeCloseTo(timeAt(24, 1), 2);
    expect(result.expectedLoss).toBeCloseTo(timeAt(30, 1), 2);
  });

  it.each([
    { name: 'huge reserves', overrides: { food: 1e300, water: 1e300, oxygen: null } },
    { name: 'a departure at the date limit', overrides: { start: 8.64e15 } },
    { name: 'overflowing consumption', overrides: { daily: 1e308, crew: 100 } },
    { name: 'underflowing air consumption', overrides: { airRatio: Number.MIN_VALUE } },
  ])('reports $name', ({ overrides }) => {
    const result = auditClock(voyage(24, 30, overrides));

    expect(result.errors).toEqual(['theoretical timeline exceeds the supported numeric range']);
    expect(result.expectedLoss).toBeNaN();
    expect(result.airLeft).toBeNull();
  });
});

describe('determinism', () => {
  it('returns equal independent results for a frozen input', () => {
    const input = Object.freeze(voyage(24, 30));
    const first = auditClock(input);
    const second = auditClock(input);

    expect(second).toEqual(first);
    expect(second.errors).not.toBe(first.errors);
  });
});
