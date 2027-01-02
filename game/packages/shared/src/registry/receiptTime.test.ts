/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { describe, expect, it } from 'vitest';

import {
  FIRST_HOLDER_DAYS,
  PACK_HOURS,
  nextChange,
  packingDue,
  projectReceipt,
  timeText,
  transferUnlock,
} from './receiptTime.js';
import type { EndedPhase, PackingReceipt, ReceiptState, SealedReceipt } from './receiptTime.js';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const PACK_GAME_MS = 172_800_000;
const MAX_INSTANT = 8_640_000_000_000_000;
const MAX_TIMER_DELAY = 2_147_483_647;
const T0 = Date.UTC(2026, 11, 24, 12, 0, 0);

const ENDED_PHASES: readonly EndedPhase[] = ['interrupted', 'released', 'lost', 'conquered'];

const BAD_INSTANTS: readonly number[] = [
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  -1,
  0.5,
  T0 + 0.25,
  MAX_INSTANT + 1,
  Number.MAX_SAFE_INTEGER,
  Number.MAX_SAFE_INTEGER + 1,
  new Date(Number.NaN).getTime(),
];

const packing = (durationMs: number, orderedMs = T0): PackingReceipt => ({
  phase: 'packing',
  orderedMs,
  dueMs: orderedMs + durationMs,
});

const sealed = (durationMs = FIRST_HOLDER_DAYS * DAY, sealedMs = T0): SealedReceipt => ({
  phase: 'sealed',
  sealedMs,
  unlockMs: sealedMs + durationMs,
});

/** Collapses the typographic spaces used by French labels and ICU numbers. */
const plain = (text: string): string => text.replace(/\s/gu, ' ');

/** Seeded generator (mulberry32), so a failing property is reproducible. */
function randomIntegers(seed: number): (min: number, max: number) => number {
  let a = seed >>> 0;
  return (min, max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    return min + Math.floor(unit * (max - min + 1));
  };
}

describe('packingDue', () => {
  it('exposes the agreed rule constants', () => {
    expect(PACK_HOURS).toBe(48);
    expect(FIRST_HOLDER_DAYS).toBe(60);
  });

  it.each([
    [1, 172_800_000],
    [0.125, 1_382_400_000],
    [24, 7_200_000],
    [1_440, 120_000],
    [3_600, 48_000],
    [9_600, 18_000],
    [1_000_000, 173],
    [7, 24_685_715],
  ])('projects 48 game hours at scale %d to %d ms', (scale, durationMs) => {
    expect(packingDue(0, scale)).toBe(durationMs);
    expect(packingDue(T0, scale)).toBe(T0 + durationMs);
  });

  it('returns the smallest whole duration covering 48 game hours', () => {
    const pick = randomIntegers(48);
    for (let i = 0; i < 1_000; i += 1) {
      const scale = pick(1, 1_000_000);
      const durationMs = packingDue(T0, scale) - T0;
      expect(Number.isSafeInteger(durationMs)).toBe(true);
      expect(durationMs * scale).toBeGreaterThanOrEqual(PACK_GAME_MS);
      expect((durationMs - 1) * scale).toBeLessThan(PACK_GAME_MS);
    }
  });

  it('lasts at least one millisecond at any finite scale', () => {
    expect(packingDue(T0, Number.MAX_VALUE)).toBe(T0 + 1);
  });

  it('accepts the last representable date and rejects anything later', () => {
    expect(packingDue(MAX_INSTANT - PACK_GAME_MS, 1)).toBe(MAX_INSTANT);
    expect(() => packingDue(MAX_INSTANT - PACK_GAME_MS + 1, 1)).toThrow(RangeError);
    expect(() => packingDue(0, Number.MIN_VALUE)).toThrow(RangeError);
  });

  it.each([0, -0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'rejects the time scale %d',
    (scale) => {
      expect(() => packingDue(T0, scale)).toThrow(RangeError);
    },
  );

  it.each(BAD_INSTANTS)('rejects the order instant %d', (instant) => {
    expect(() => packingDue(instant, 1)).toThrow(RangeError);
  });
});

describe('transferUnlock', () => {
  it('adds 60 days of exactly 24 hours', () => {
    expect(transferUnlock(0)).toBe(5_184_000_000);
  });

  it('crosses year ends, leap days and daylight-saving changes in UTC', () => {
    expect(transferUnlock(Date.UTC(2026, 11, 24))).toBe(Date.UTC(2027, 1, 22));
    expect(transferUnlock(Date.UTC(2028, 1, 29))).toBe(Date.UTC(2028, 3, 29));
  });

  it('stops at the last representable date', () => {
    expect(transferUnlock(MAX_INSTANT - 60 * DAY)).toBe(MAX_INSTANT);
    expect(() => transferUnlock(MAX_INSTANT - 60 * DAY + 1)).toThrow(RangeError);
  });

  it.each(BAD_INSTANTS)('rejects the sealing instant %d', (instant) => {
    expect(() => transferUnlock(instant)).toThrow(RangeError);
  });
});

describe('projectReceipt', () => {
  it('starts a packing order at zero', () => {
    expect(projectReceipt(packing(HOUR), T0)).toEqual({
      phase: 'packing',
      remainingMs: HOUR,
      elapsedMs: 0,
      fraction: 0,
      canRelease: false,
      canTransfer: false,
      waitingForSettlement: false,
    });
  });

  it('changes exactly on the packing deadline, without completing the order', () => {
    const state = packing(HOUR);
    const before = projectReceipt(state, state.dueMs - 1);
    expect(before.remainingMs).toBe(1);
    expect(before.fraction).toBeLessThan(1);
    expect(before.waitingForSettlement).toBe(false);

    for (const nowMs of [state.dueMs, state.dueMs + 1, state.dueMs + 365 * DAY, MAX_INSTANT]) {
      expect(projectReceipt(state, nowMs)).toEqual({
        phase: 'packing',
        remainingMs: 0,
        elapsedMs: HOUR,
        fraction: 1,
        canRelease: false,
        canTransfer: false,
        waitingForSettlement: true,
      });
    }
  });

  it('opens transfer exactly at the unlock instant', () => {
    const state = sealed();
    expect(projectReceipt(state, state.unlockMs - 1)).toMatchObject({
      phase: 'sealed',
      remainingMs: 1,
      canRelease: true,
      canTransfer: false,
      waitingForSettlement: false,
    });
    expect(projectReceipt(state, state.unlockMs)).toEqual({
      phase: 'sealed',
      remainingMs: 0,
      elapsedMs: 60 * DAY,
      fraction: 1,
      canRelease: true,
      canTransfer: true,
      waitingForSettlement: false,
    });
  });

  it('clamps an estimated clock that lags the server', () => {
    for (const state of [packing(HOUR), sealed(HOUR)]) {
      expect(projectReceipt(state, T0 - 5_000)).toEqual(projectReceipt(state, T0));
    }
  });

  it.each(ENDED_PHASES)('freezes the figures once %s', (phase) => {
    const state: ReceiptState = { phase, endedMs: T0 };
    const expected = {
      phase,
      remainingMs: 0,
      elapsedMs: 0,
      fraction: 0,
      canRelease: false,
      canTransfer: false,
      waitingForSettlement: false,
    };
    for (const nowMs of [T0 - 1, T0, T0 + 1, T0 + 60 * DAY]) {
      expect(projectReceipt(state, nowMs)).toEqual(expected);
    }
  });

  it('handles a one-millisecond window', () => {
    const state = packing(1);
    expect(projectReceipt(state, T0).fraction).toBe(0);
    expect(projectReceipt(state, T0 + 1).fraction).toBe(1);
  });

  it('does not round progress up to 1 on the largest window', () => {
    const state = packing(MAX_INSTANT, 0);
    const projection = projectReceipt(state, MAX_INSTANT - 1);
    expect(projection.remainingMs).toBe(1);
    expect(projection.fraction).toBeLessThan(1);
    expect(projection.waitingForSettlement).toBe(false);
  });

  it('keeps its invariants over arbitrary windows and clocks', () => {
    const pick = randomIntegers(2_026);
    for (let i = 0; i < 1_000; i += 1) {
      const durationMs = pick(1, 90 * DAY);
      const nowMs = T0 + pick(-DAY, 100 * DAY);
      for (const state of [packing(durationMs), sealed(durationMs)]) {
        const projection = projectReceipt(state, nowMs);
        const later = projectReceipt(state, nowMs + pick(0, DAY));
        const reached = nowMs >= T0 + durationMs;

        expect(projection.phase).toBe(state.phase);
        expect(projection.remainingMs + projection.elapsedMs).toBe(durationMs);
        expect(projection.remainingMs).toBeGreaterThanOrEqual(0);
        expect(projection.elapsedMs).toBeGreaterThanOrEqual(0);
        expect(projection.fraction).toBeGreaterThanOrEqual(0);
        expect(projection.fraction).toBeLessThanOrEqual(1);
        expect(projection.fraction === 1).toBe(reached);
        expect(projection.waitingForSettlement).toBe(reached && state.phase === 'packing');
        expect(projection.canTransfer).toBe(reached && state.phase === 'sealed');
        expect(later.fraction).toBeGreaterThanOrEqual(projection.fraction);
      }
    }
  });
});

describe('nextChange', () => {
  it('aligns ticks with the deadline', () => {
    const state = packing(10_500);
    expect(nextChange(state, T0, SECOND)).toBe(500);
    expect(nextChange(state, T0 + 500, SECOND)).toBe(SECOND);
    expect(nextChange(state, T0 + 501, SECOND)).toBe(999);
  });

  it('never steps over the deadline', () => {
    const state = sealed(10_500);
    expect(nextChange(state, T0, HOUR)).toBe(10_500);
    expect(nextChange(state, state.unlockMs - 1, HOUR)).toBe(1);
  });

  it('polls while a packing order awaits settlement', () => {
    const state = packing(HOUR);
    expect(nextChange(state, state.dueMs, 5_000)).toBe(5_000);
    expect(nextChange(state, state.dueMs + 7 * DAY, 5_000)).toBe(5_000);
  });

  it('stops once transfer is open', () => {
    const state = sealed();
    expect(nextChange(state, state.unlockMs, SECOND)).toBeNull();
    expect(nextChange(state, state.unlockMs + DAY, SECOND)).toBeNull();
  });

  it.each(ENDED_PHASES)('never schedules anything once %s', (phase) => {
    expect(nextChange({ phase, endedMs: T0 }, T0 - 1, SECOND)).toBeNull();
    expect(nextChange({ phase, endedMs: T0 }, T0 + DAY, SECOND)).toBeNull();
  });

  it('includes the wait before the window opens when the clock lags', () => {
    expect(nextChange(packing(10_000), T0 - 300, SECOND)).toBe(1_300);
  });

  it('stays within the range of setTimeout', () => {
    expect(nextChange(sealed(), T0, 60 * DAY)).toBe(MAX_TIMER_DELAY);
    expect(nextChange(sealed(), 0, SECOND)).toBe(MAX_TIMER_DELAY);
    expect(nextChange(packing(1), T0 + 1, Number.MAX_SAFE_INTEGER)).toBe(MAX_TIMER_DELAY);
  });

  it('walks from any instant to exactly the deadline', () => {
    const pick = randomIntegers(60);
    for (let i = 0; i < 200; i += 1) {
      const durationMs = pick(1, HOUR);
      const resolutionMs = pick(MINUTE, 10 * MINUTE);
      const state = packing(durationMs);
      let nowMs = T0 + pick(0, durationMs - 1);
      let steps = 0;
      while (nowMs < state.dueMs && steps < 100) {
        const delayMs = nextChange(state, nowMs, resolutionMs);
        expect(delayMs).not.toBeNull();
        expect(delayMs).toBeGreaterThan(0);
        nowMs += delayMs ?? 0;
        steps += 1;
      }
      expect(nowMs).toBe(state.dueMs);
    }
  });

  it.each([0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'rejects the resolution %d',
    (resolutionMs) => {
      expect(() => nextChange(packing(HOUR), T0, resolutionMs)).toThrow(RangeError);
      expect(() => nextChange({ phase: 'lost', endedMs: T0 }, T0, resolutionMs)).toThrow(RangeError);
    },
  );
});

describe('timeText', () => {
  it('gives real time and a game-time estimate while packing', () => {
    const state: ReceiptState = { phase: 'packing', orderedMs: T0, dueMs: packingDue(T0, 24) };
    expect(timeText(state, T0, 'en')).toBe(
      'Packing: 120 minutes remaining in real time, about 48 game hours.',
    );
    expect(timeText(state, T0 + HOUR, 'en')).toBe(
      'Packing: 60 minutes remaining in real time, about 24 game hours.',
    );
    expect(plain(timeText(state, T0 + HOUR, 'fr'))).toBe(
      'Conditionnement : encore 60 minutes en temps réel, soit environ 24 heures de jeu.',
    );
  });

  it('uses the singular for the last unit', () => {
    const state = packing(HOUR);
    expect(timeText(state, state.dueMs - 1, 'en')).toBe(
      'Packing: 1 second remaining in real time, about 1 game hour.',
    );
    expect(plain(timeText(state, state.dueMs - 1, 'fr'))).toBe(
      'Conditionnement : encore 1 seconde en temps réel, soit environ 1 heure de jeu.',
    );
  });

  it('says the server must confirm once the packing deadline has passed', () => {
    const state = packing(HOUR);
    expect(timeText(state, state.dueMs, 'en')).toBe(
      'Packing time has elapsed. Waiting for the server to confirm.',
    );
    expect(timeText(state, state.dueMs + DAY, 'fr')).toBe(
      'Délai de conditionnement écoulé. En attente de confirmation du serveur.',
    );
  });

  it('describes a sealed receipt in real time only', () => {
    const state = sealed();
    expect(timeText(state, T0, 'en')).toBe('Sealed: transfer opens in 60 days of real time.');
    expect(plain(timeText(state, T0, 'fr'))).toBe(
      'Scellé : transfert possible dans 60 jours en temps réel.',
    );
    expect(timeText(state, state.unlockMs, 'en')).toBe('Sealed: transfer is open.');
    expect(plain(timeText(state, state.unlockMs, 'fr'))).toBe('Scellé : le transfert est ouvert.');
  });

  it.each([
    [2 * DAY + 1, '3 days'],
    [2 * DAY, '48 hours'],
    [2 * HOUR + 1, '3 hours'],
    [2 * HOUR, '120 minutes'],
    [2 * MINUTE + 1, '3 minutes'],
    [2 * MINUTE, '120 seconds'],
    [SECOND + 1, '2 seconds'],
    [SECOND, '1 second'],
    [1, '1 second'],
  ])('rounds %d ms up to %s', (remainingMs, expected) => {
    const state = sealed();
    expect(timeText(state, state.unlockMs - remainingMs, 'en')).toBe(
      `Sealed: transfer opens in ${expected} of real time.`,
    );
  });

  it('groups digits on very long windows', () => {
    const state = sealed(MAX_INSTANT, 0);
    expect(timeText(state, 0, 'en')).toBe('Sealed: transfer opens in 100,000,000 days of real time.');
    expect(plain(timeText(state, 0, 'fr'))).toBe(
      'Scellé : transfert possible dans 100 000 000 jours en temps réel.',
    );
  });

  it('keeps the game-time estimate exact on the largest window', () => {
    const state = packing(MAX_INSTANT, 0);
    const half = MAX_INSTANT / 2;
    expect(timeText(state, half - 1, 'en')).toContain('about 25 game hours');
    expect(timeText(state, half, 'en')).toContain('about 24 game hours');
    expect(timeText(state, half + 1, 'en')).toContain('about 24 game hours');
  });

  it.each([
    ['interrupted', 'interrompu'],
    ['released', 'libéré'],
    ['lost', 'perdu'],
    ['conquered', 'conquis'],
  ] as const)('names the %s status in both languages', (phase, french) => {
    const state: ReceiptState = { phase, endedMs: T0 };
    expect(timeText(state, T0, 'en')).toBe(`Receipt status: ${phase}.`);
    expect(plain(timeText(state, T0, 'fr'))).toBe(`État du récépissé : ${french}.`);
  });

  it('keeps real-time wording stable between one-second changes', () => {
    const pick = randomIntegers(9_600);
    const state = sealed();
    // The square spreads samples over days, hours, minutes and seconds.
    for (let i = 0; i < 500; i += 1) {
      const root = pick(1, 72_000);
      const nowMs = state.unlockMs - root * root;
      const delayMs = nextChange(state, nowMs, SECOND) ?? 0;
      expect(delayMs).toBeGreaterThan(0);
      expect(timeText(state, nowMs + delayMs - 1, 'en')).toBe(timeText(state, nowMs, 'en'));
    }
  });
});

describe('malformed input', () => {
  const readers: ReadonlyArray<
    readonly [name: string, read: (state: ReceiptState, nowMs: number) => unknown]
  > = [
    ['projectReceipt', projectReceipt],
    ['nextChange', (state, nowMs) => nextChange(state, nowMs, SECOND)],
    ['timeText', (state, nowMs) => timeText(state, nowMs, 'en')],
  ];

  it.each(readers)('%s rejects impossible instants in every field', (_name, read) => {
    for (const bad of BAD_INSTANTS) {
      const states: readonly ReceiptState[] = [
        { phase: 'packing', orderedMs: bad, dueMs: T0 },
        { phase: 'packing', orderedMs: T0, dueMs: bad },
        { phase: 'sealed', sealedMs: bad, unlockMs: T0 },
        { phase: 'sealed', sealedMs: T0, unlockMs: bad },
        { phase: 'released', endedMs: bad },
      ];
      for (const state of states) {
        expect(() => read(state, T0)).toThrow(RangeError);
      }
      expect(() => read(packing(HOUR), bad)).toThrow(RangeError);
      expect(() => read({ phase: 'lost', endedMs: T0 }, bad)).toThrow(RangeError);
    }
  });

  it.each(readers)('%s rejects empty and reversed windows', (_name, read) => {
    for (const durationMs of [0, -1]) {
      expect(() => read(packing(durationMs), T0)).toThrow(RangeError);
      expect(() => read(sealed(durationMs), T0)).toThrow(RangeError);
    }
  });

  it.each(readers)('%s rejects a phase it does not know', (_name, read) => {
    const state = { phase: 'exploded', endedMs: T0 } as unknown as ReceiptState;
    expect(() => read(state, T0)).toThrow(RangeError);
  });
});
