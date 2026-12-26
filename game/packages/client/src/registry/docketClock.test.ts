/** @verifies docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  elapsedFraction,
  formatClosing,
  formatCredits,
  formatRemaining,
  initialGuard,
  inspectReading,
  observe,
  phaseOf,
  remainingMinutes,
  requestConfirm,
  setLever,
} from './docketClock';
import type { DocketReading, GuardState, ReadingDefect } from './docketClock';

/** 2027-01-15T08:00:00Z */
const CREATED = 1_800_000_000_000;
const MINUTE = 60_000;
/** 2027-01-15T08:10:07Z */
const EXPIRES = CREATED + 10 * MINUTE + 7_000;

function reading(patch: Partial<DocketReading> = {}): DocketReading {
  return {
    docket: 'DKT-0042',
    createdMs: CREATED,
    expiresMs: EXPIRES,
    nowMs: CREATED + MINUTE,
    totalCents: 1_250,
    count: 5,
    minimum: 'D',
    depositPercent: 80,
    busy: false,
    ...patch,
  };
}

function armed(on: DocketReading = reading()): GuardState {
  const state = setLever(initialGuard(on), on, true);
  expect(state.armed).toBe(true);
  return state;
}

/** Intl may group with U+00A0 or U+202F. */
function plainSpaces(text: string | null): string | null {
  return text === null ? null : text.replace(/\s/gu, ' ');
}

describe('inspectReading', () => {
  it('accepts a sound reading, including a free one without a minimum', () => {
    expect(inspectReading(reading())).toBeNull();
    expect(inspectReading(reading({ totalCents: 0, minimum: null, count: 1 }))).toBeNull();
  });

  it.each<[string, Partial<DocketReading>, ReadingDefect]>([
    ['blank docket', { docket: '  ' }, 'docket'],
    ['NaN creation', { createdMs: Number.NaN }, 'window'],
    ['infinite expiry', { expiresMs: Number.POSITIVE_INFINITY }, 'window'],
    ['expiry beyond Date range', { expiresMs: 8.64e15 + 1_000 }, 'window'],
    ['expiry before creation', { expiresMs: CREATED - 1 }, 'window'],
    ['empty window', { expiresMs: CREATED }, 'window'],
    ['NaN clock', { nowMs: Number.NaN }, 'clock'],
    ['negative clock', { nowMs: -1 }, 'clock'],
    ['negative total', { totalCents: -1 }, 'total'],
    ['fractional total', { totalCents: 12.5 }, 'total'],
    ['unknown count', { count: 3 as unknown as 1 }, 'count'],
    ['unknown minimum', { minimum: 'Z' as unknown as 'E' }, 'minimum'],
    ['missing deposits', { depositPercent: undefined as unknown as number }, 'deposits'],
    ['deposits under the floor', { depositPercent: 10 }, 'deposits'],
  ])('rejects %s and refuses to arm', (_label, patch, defect) => {
    const bad = reading(patch);
    const state = initialGuard(bad);
    expect(inspectReading(bad)).toBe(defect);
    expect(phaseOf(state, bad)).toBe('malformed');
    expect(setLever(state, bad, true).armed).toBe(false);
    expect(requestConfirm({ ...state, armed: true }, bad).docket).toBeNull();
  });
});

describe('clock', () => {
  it('never moves backward and ignores malformed values', () => {
    expect(advanceClock(null, CREATED)).toBe(CREATED);
    expect(advanceClock(CREATED, CREATED - MINUTE)).toBe(CREATED);
    expect(advanceClock(CREATED, CREATED + 1)).toBe(CREATED + 1);
    expect(advanceClock(CREATED, Number.NaN)).toBe(CREATED);
    expect(advanceClock(null, Number.NaN)).toBeNull();
  });

  it('is open one millisecond before closing and closed at the exact instant', () => {
    const before = reading({ nowMs: EXPIRES - 1 });
    const at = reading({ nowMs: EXPIRES });
    expect(phaseOf(initialGuard(before), before)).toBe('safe');
    expect(phaseOf(initialGuard(at), at)).toBe('expired');
  });

  it('drops the lever on timeout and stays closed when time goes backward', () => {
    const late = reading({ nowMs: EXPIRES + 1 });
    const closed = observe(armed(), late);
    expect(closed.armed).toBe(false);
    expect(phaseOf(closed, late)).toBe('expired');

    const earlier = reading({ nowMs: CREATED + MINUTE });
    const rewound = observe(closed, earlier);
    expect(rewound.observedMs).toBe(EXPIRES + 1);
    expect(phaseOf(rewound, earlier)).toBe('expired');
    expect(setLever(rewound, earlier, true).armed).toBe(false);
  });

  it('keeps an expired docket closed after a detour through another one', () => {
    const closed = observe(armed(), reading({ nowMs: EXPIRES }));
    const other = reading({ docket: 'DKT-0043', expiresMs: EXPIRES + 10 * MINUTE });
    const detour = observe(closed, other);
    expect(phaseOf(detour, other)).toBe('revised');
    expect(phaseOf(observe(detour, reading()), reading())).toBe('expired');
  });

  it('accepts a minute-floored clock that reads before the creation time', () => {
    const early = reading({ nowMs: CREATED - 30_000 });
    expect(phaseOf(initialGuard(early), early)).toBe('safe');
    expect(armed(early).armed).toBe(true);
  });

  it('drops the lever when the clock becomes unreadable', () => {
    const lost = reading({ nowMs: Number.NaN });
    const state = observe(armed(), lost);
    expect(state.armed).toBe(false);
    expect(state.observedMs).toBe(CREATED + MINUTE);
    expect(observe(state, reading()).armed).toBe(false);
  });
});

describe('lever', () => {
  it('starts down and moves both ways', () => {
    const start = initialGuard(reading());
    expect(start.armed).toBe(false);
    const up = setLever(start, reading(), true);
    expect(phaseOf(up, reading())).toBe('armed');
    expect(phaseOf(setLever(up, reading(), false), reading())).toBe('safe');
  });

  it('stays up while only the clock advances inside the window', () => {
    const later = reading({ nowMs: CREATED + 5 * MINUTE });
    expect(observe(armed(), later).armed).toBe(true);
  });

  it.each<[string, Partial<DocketReading>]>([
    ['docket', { docket: 'DKT-0043' }],
    ['total', { totalCents: 1_251 }],
    ['count', { count: 1 }],
    ['minimum', { minimum: null }],
    ['share of the deposits', { depositPercent: 100 }],
    ['creation time', { createdMs: CREATED + 1 }],
    ['closing time', { expiresMs: EXPIRES + MINUTE }],
  ])('must be raised again when the %s changes', (_label, patch) => {
    const changed = reading(patch);
    const state = observe(armed(), changed);
    expect(phaseOf(state, changed)).toBe('revised');
    expect(requestConfirm(state, changed).docket).toBeNull();
    // Returning to the original terms does not restore the old consent.
    expect(observe(state, reading()).armed).toBe(false);
    expect(phaseOf(setLever(state, changed, true), changed)).toBe('armed');
  });

  it('drops while busy and does not rise again by itself', () => {
    const busy = reading({ busy: true });
    const state = observe(armed(), busy);
    expect(phaseOf(state, busy)).toBe('busy');
    expect(setLever(state, busy, true).armed).toBe(false);
    expect(phaseOf(observe(state, reading()), reading())).toBe('safe');
  });

  it('returns the same reference when nothing changes', () => {
    const state = armed();
    expect(observe(state, reading())).toBe(state);
    const broken = reading({ createdMs: Number.NaN, nowMs: Number.NaN });
    const settled = observe(state, broken);
    expect(observe(settled, broken)).toBe(settled);
  });
});

describe('requestConfirm', () => {
  it('refuses while the lever is down', () => {
    expect(requestConfirm(initialGuard(reading()), reading()).docket).toBeNull();
  });

  it('emits the docket once, then locks it', () => {
    const first = requestConfirm(armed(), reading());
    expect(first.docket).toBe('DKT-0042');
    expect(first.state.armed).toBe(false);
    expect(phaseOf(first.state, reading())).toBe('sent');
    expect(phaseOf(first.state, reading({ busy: true }))).toBe('sending');
    expect(requestConfirm(first.state, reading()).docket).toBeNull();
    expect(setLever(first.state, reading(), true).armed).toBe(false);
  });

  it('keeps a sent docket locked through a reprice or another docket', () => {
    const { state } = requestConfirm(armed(), reading());
    const repriced = reading({ totalCents: 999 });
    expect(setLever(state, repriced, true).armed).toBe(false);

    const other = reading({ docket: 'DKT-0043' });
    const second = requestConfirm(setLever(state, other, true), other);
    expect(second.docket).toBe('DKT-0043');
    expect(setLever(second.state, reading(), true).armed).toBe(false);
  });

  it('refuses when the reading at confirmation is expired or changed', () => {
    expect(requestConfirm(armed(), reading({ nowMs: EXPIRES })).docket).toBeNull();
    expect(requestConfirm(armed(), reading({ docket: 'DKT-0043' })).docket).toBeNull();
  });
});

describe('elapsed and remaining time', () => {
  it('clamps the elapsed share', () => {
    const end = CREATED + 10 * MINUTE;
    expect(elapsedFraction(CREATED, end, CREATED - 1)).toBe(0);
    expect(elapsedFraction(CREATED, end, CREATED + 5 * MINUTE)).toBe(0.5);
    expect(elapsedFraction(CREATED, end, end + 1)).toBe(1);
    expect(elapsedFraction(end, CREATED, CREATED)).toBe(1);
    expect(elapsedFraction(CREATED, end, null)).toBe(1);
  });

  it('rounds remaining minutes up and never exceeds the window', () => {
    const end = CREATED + 10 * MINUTE;
    expect(remainingMinutes(CREATED, end, CREATED - 5 * MINUTE)).toBe(10);
    expect(remainingMinutes(CREATED, end, end - MINUTE - 1)).toBe(2);
    expect(remainingMinutes(CREATED, end, end - 1)).toBe(1);
    expect(remainingMinutes(CREATED, end, end)).toBe(0);
    expect(remainingMinutes(CREATED, end, end + MINUTE)).toBe(0);
    expect(remainingMinutes(CREATED, Number.NaN, CREATED)).toBeNull();
  });

  it('words the remaining time', () => {
    expect(formatRemaining('fr', 6)).toBe('Reste 6 min au plus');
    expect(formatRemaining('en', 1)).toBe('At most 1 min left');
    expect(formatRemaining('fr', 60)).toBe('Reste 1 h au plus');
    expect(formatRemaining('en', 125)).toBe('At most 2 h 5 min left');
    expect(formatRemaining('fr', 0)).toBe('Délai écoulé');
    expect(formatRemaining('en', null)).toBe('Time left unknown');
  });
});

describe('formatClosing', () => {
  it('gives the UTC time to the second and names the clock', () => {
    const fr = formatClosing('fr', EXPIRES);
    expect(plainSpaces(fr?.time ?? '')).toBe('08:10:07 UTC');
    expect(plainSpaces(fr?.date ?? '')).toBe('15 janv. 2027');
    expect(fr?.iso).toBe('2027-01-15T08:10:07.000Z');
    expect(plainSpaces(formatClosing('en', EXPIRES)?.date ?? '')).toBe('Jan 15, 2027');
  });

  it('writes midnight as 00, not 24', () => {
    expect(plainSpaces(formatClosing('en', CREATED + 16 * 60 * MINUTE)?.time ?? '')).toBe('00:00:00 UTC');
  });

  it('returns null rather than throwing on malformed input', () => {
    expect(formatClosing('fr', Number.NaN)).toBeNull();
    expect(formatClosing('fr', 9e15)).toBeNull();
  });
});

describe('formatCredits', () => {
  it('formats hundredths for each locale without a currency symbol', () => {
    expect(formatCredits('en', 1_234_567)).toBe('12,345.67');
    expect(plainSpaces(formatCredits('fr', 1_234_567))).toBe('12 345,67');
    expect(formatCredits('fr', 5)).toBe('0,05');
    expect(formatCredits('en', 0)).toBe('0.00');
  });

  it('stays exact at the largest safe integer', () => {
    expect(formatCredits('en', Number.MAX_SAFE_INTEGER)).toBe('90,071,992,547,409.91');
  });

  it('returns null on malformed amounts', () => {
    expect(formatCredits('fr', -1)).toBeNull();
    expect(formatCredits('fr', 0.5)).toBeNull();
    expect(formatCredits('fr', Number.NaN)).toBeNull();
  });
});
