/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { describe, expect, it } from 'vitest';
import { readWork, workReading } from './workReading.js';
import type { PhaseClock, WorkLanguage } from './workReading.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const START = 1_700_000_000_000;
const END = START + 2 * HOUR;
const MAX = Number.MAX_SAFE_INTEGER;

const INVALID = { phase: 'invalid', remainingRealMs: 0, percent: 0, wouldEndAtMs: null };

/** A two-hour job, observed live at its start unless overridden. */
function clockAt(overrides: Partial<PhaseClock> = {}): PhaseClock {
  return {
    sealedAtMs: null,
    serverNowMs: START,
    startedAtMs: START,
    endsAtMs: END,
    ...overrides,
  };
}

/** What a server does on release: shift the schedule by the time held. */
function release(clock: PhaseClock): PhaseClock {
  const heldMs = clock.sealedAtMs === null ? 0 : clock.serverNowMs - clock.sealedAtMs;
  return {
    sealedAtMs: null,
    serverNowMs: clock.serverNowMs,
    startedAtMs: clock.startedAtMs + heldMs,
    endsAtMs: clock.endsAtMs + heldMs,
  };
}

function plainSpaces(text: string): string {
  return text.replaceAll('\u00a0', ' ');
}

/** Seeded generator (mulberry32), so a failing case can be reproduced. */
function seededInteger(seed: number): (min: number, max: number) => number {
  let state = seed;
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    return min + Math.floor(unit * (max - min + 1));
  };
}

describe('workReading, live clock', () => {
  it('is incoming one millisecond before the start', () => {
    expect(workReading(clockAt({ serverNowMs: START - 1 }))).toEqual({
      phase: 'incoming',
      remainingRealMs: 2 * HOUR + 1,
      percent: 0,
      wouldEndAtMs: END,
    });
  });

  it('is running at the very instant it starts', () => {
    expect(workReading(clockAt())).toEqual({
      phase: 'running',
      remainingRealMs: 2 * HOUR,
      percent: 0,
      wouldEndAtMs: END,
    });
  });

  it('stays below 100% until the last millisecond has passed', () => {
    expect(workReading(clockAt({ serverNowMs: END - 1 }))).toEqual({
      phase: 'running',
      remainingRealMs: 1,
      percent: 99,
      wouldEndAtMs: END,
    });
  });

  it.each([END, END + 1, END + DAY])('is due from the end onwards (%i)', (serverNowMs) => {
    expect(workReading(clockAt({ serverNowMs }))).toEqual({
      phase: 'due',
      remainingRealMs: 0,
      percent: 100,
      wouldEndAtMs: END,
    });
  });

  it('treats a start at 0 as a real instant', () => {
    const clock = clockAt({ startedAtMs: 0, serverNowMs: 0, endsAtMs: 100 });
    expect(workReading(clock)).toMatchObject({ phase: 'running', percent: 0 });
    expect(workReading({ ...clock, serverNowMs: 50 })).toMatchObject({
      phase: 'running',
      percent: 50,
    });
  });

  it('supports work whose start and end are the same instant', () => {
    const clock = clockAt({ endsAtMs: START });
    expect(workReading({ ...clock, serverNowMs: START - 1 })).toMatchObject({
      phase: 'incoming',
      remainingRealMs: 1,
      percent: 0,
    });
    expect(workReading(clock)).toMatchObject({ phase: 'due', percent: 100 });
  });

  it('reads every whole percent exactly', () => {
    for (let elapsed = 0; elapsed < 100; elapsed += 1) {
      const clock = clockAt({ startedAtMs: 0, serverNowMs: elapsed, endsAtMs: 100 });
      expect(workReading(clock).percent).toBe(elapsed);
    }
  });

  it('stays exact at the edge of the safe integer range', () => {
    const clock = clockAt({ startedAtMs: 0, serverNowMs: MAX - 1, endsAtMs: MAX });
    expect(workReading(clock)).toEqual({
      phase: 'running',
      remainingRealMs: 1,
      percent: 99,
      wouldEndAtMs: MAX,
    });
  });

  it('follows an observation that goes backward, without keeping state', () => {
    const later = clockAt({ serverNowMs: START + HOUR });
    const earlier = clockAt({ serverNowMs: START + 30 * MINUTE });
    expect(workReading(later).percent).toBe(50);
    expect(workReading(earlier).percent).toBe(25);
    expect(workReading(later).percent).toBe(50);
  });
});

describe('workReading, sealed clock', () => {
  const sealedAtMs = START + 48 * MINUTE;

  it('reads the same at the instant of the seal as just before it', () => {
    const live = workReading(clockAt({ serverNowMs: sealedAtMs }));
    const sealed = workReading(clockAt({ serverNowMs: sealedAtMs, sealedAtMs }));
    expect(sealed).toEqual({ ...live, phase: 'paused' });
  });

  it('does not count held time, even once the original end has passed', () => {
    const serverNowMs = END + 30 * DAY;
    expect(workReading(clockAt({ sealedAtMs, serverNowMs }))).toEqual({
      phase: 'paused',
      remainingRealMs: 72 * MINUTE,
      percent: 40,
      wouldEndAtMs: serverNowMs + 72 * MINUTE,
    });
  });

  it('does not release the clock before its seal when the observation is older', () => {
    const atSeal = workReading(clockAt({ sealedAtMs, serverNowMs: sealedAtMs }));
    const older = workReading(clockAt({ sealedAtMs, serverNowMs: sealedAtMs - HOUR }));
    expect(older).toEqual(atSeal);
    expect(older.wouldEndAtMs).toBe(END);
  });

  it('freezes work that had not started, wait included', () => {
    const serverNowMs = START + DAY;
    const clock = clockAt({ sealedAtMs: START - 5 * MINUTE, serverNowMs });
    expect(workReading(clock)).toEqual({
      phase: 'paused',
      remainingRealMs: 2 * HOUR + 5 * MINUTE,
      percent: 0,
      wouldEndAtMs: serverNowMs + 2 * HOUR + 5 * MINUTE,
    });
  });

  it('is paused at 0% when sealed at the start', () => {
    expect(workReading(clockAt({ sealedAtMs: START }))).toMatchObject({
      phase: 'paused',
      percent: 0,
      remainingRealMs: 2 * HOUR,
    });
  });

  it('is paused with 1 ms left when sealed just before the end', () => {
    expect(workReading(clockAt({ sealedAtMs: END - 1, serverNowMs: END }))).toEqual({
      phase: 'paused',
      remainingRealMs: 1,
      percent: 99,
      wouldEndAtMs: END + 1,
    });
  });

  it.each([END, END + HOUR])('is due when the work was over at the seal (%i)', (sealed) => {
    expect(workReading(clockAt({ sealedAtMs: sealed, serverNowMs: END + DAY }))).toEqual({
      phase: 'due',
      remainingRealMs: 0,
      percent: 100,
      wouldEndAtMs: END,
    });
  });

  it('treats a seal at 0 as a seal', () => {
    const clock = { sealedAtMs: 0, serverNowMs: 90, startedAtMs: 0, endsAtMs: 100 };
    expect(workReading(clock)).toEqual({
      phase: 'paused',
      remainingRealMs: 100,
      percent: 0,
      wouldEndAtMs: 190,
    });
  });
});

describe('workReading, unusable clocks', () => {
  const badInstants: unknown[] = [
    undefined,
    '1700000000000',
    1n,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    0.5,
    -1,
    MAX + 1,
  ];
  const fields = ['sealedAtMs', 'serverNowMs', 'startedAtMs', 'endsAtMs'] as const;

  it.each(fields)('rejects anything but a non-negative safe integer in %s', (field) => {
    for (const value of badInstants) {
      const clock = { ...clockAt(), [field]: value } as unknown as PhaseClock;
      expect(workReading(clock)).toEqual(INVALID);
    }
  });

  it('accepts null for the seal only', () => {
    expect(workReading(clockAt({ sealedAtMs: null })).phase).toBe('running');
    for (const field of ['serverNowMs', 'startedAtMs', 'endsAtMs'] as const) {
      const clock = { ...clockAt(), [field]: null } as unknown as PhaseClock;
      expect(workReading(clock)).toEqual(INVALID);
    }
  });

  it('rejects an end before the start', () => {
    expect(workReading(clockAt({ endsAtMs: START - 1 }))).toEqual(INVALID);
  });

  it('rejects a hypothetical end outside the safe range', () => {
    const clock = { sealedAtMs: 0, serverNowMs: MAX, startedAtMs: 0, endsAtMs: 1 };
    expect(workReading(clock)).toEqual(INVALID);
  });

  it.each([null, undefined, 42, 'clock', {}])('rejects a value that is no clock (%s)', (value) => {
    expect(workReading(value as unknown as PhaseClock)).toEqual(INVALID);
  });
});

describe('workReading, conservation of work', () => {
  const RUNS = 500;

  it('keeps observation + remaining equal to the end while live', () => {
    const pick = seededInteger(1);
    for (let run = 0; run < RUNS; run += 1) {
      const startedAtMs = START + pick(0, DAY);
      const endsAtMs = startedAtMs + pick(1, 10 * DAY);
      const serverNowMs = pick(START, endsAtMs - 1);
      const reading = workReading({ sealedAtMs: null, serverNowMs, startedAtMs, endsAtMs });
      expect(serverNowMs + reading.remainingRealMs).toBe(endsAtMs);
      expect(reading.wouldEndAtMs).toBe(endsAtMs);
    }
  });

  it('keeps work done and left across a release, at the announced end', () => {
    const pick = seededInteger(2);
    for (let run = 0; run < RUNS; run += 1) {
      const startedAtMs = START + pick(0, DAY);
      const endsAtMs = startedAtMs + pick(1, 10 * DAY);
      const sealedAtMs = pick(START, endsAtMs - 1);
      const clock = {
        sealedAtMs,
        serverNowMs: sealedAtMs + pick(0, 100 * DAY),
        startedAtMs,
        endsAtMs,
      };
      const held = workReading(clock);
      const released = workReading(release(clock));
      expect(held.phase).toBe('paused');
      expect(released.phase).toBe(sealedAtMs < startedAtMs ? 'incoming' : 'running');
      expect(released.remainingRealMs).toBe(held.remainingRealMs);
      expect(released.percent).toBe(held.percent);
      expect(released.wouldEndAtMs).toBe(held.wouldEndAtMs);
    }
  });

  it('moves only the hypothetical end as real time crosses a seal', () => {
    const pick = seededInteger(3);
    for (let run = 0; run < RUNS; run += 1) {
      const sealedAtMs = pick(START, END - 1);
      const waitedMs = pick(0, 100 * DAY);
      const first = workReading(clockAt({ sealedAtMs, serverNowMs: sealedAtMs }));
      const later = workReading(clockAt({ sealedAtMs, serverNowMs: sealedAtMs + waitedMs }));
      expect(first.wouldEndAtMs).toBe(END);
      expect(later).toEqual({ ...first, wouldEndAtMs: END + waitedMs });
    }
  });
});

describe('readWork', () => {
  const running = clockAt({ serverNowMs: START + 48 * MINUTE });
  const frozen = clockAt({ sealedAtMs: START + 48 * MINUTE, serverNowMs: END + DAY });
  const incoming = clockAt({ serverNowMs: START - 5 * MINUTE });
  const frozenEarly = clockAt({ sealedAtMs: START - 5 * MINUTE, serverNowMs: END });
  const due = clockAt({ serverNowMs: END });
  const frozenDue = clockAt({ sealedAtMs: END, serverNowMs: END });

  it.each<[string, PhaseClock, string]>([
    ['incoming', incoming, 'Scheduled: starts in 5m, finishes in 2h 5m (game time).'],
    ['running', running, 'In progress: 40% complete, 1h 12m remaining (game time).'],
    [
      'frozen',
      frozen,
      'Frozen: 40% complete, 1h 12m remaining (game time). ' +
        'No work accrues while sealed; if released now, it would finish in 1h 12m.',
    ],
    [
      'frozen before starting',
      frozenEarly,
      'Frozen before starting: if released now, it would start in 5m ' +
        'and finish in 2h 5m (game time). No work accrues while sealed.',
    ],
    ['due', due, 'Due: work time is complete, awaiting settlement.'],
    [
      'due under seal',
      frozenDue,
      'Frozen at 100%: work time was already complete when the clock was sealed, ' +
        'awaiting settlement.',
    ],
  ])('describes %s work in English', (_name, clock, expected) => {
    expect(readWork(clock, 'en', 1)).toBe(expected);
  });

  it.each<[string, PhaseClock, string]>([
    ['incoming', incoming, 'Programmé : début dans 5 min, fin dans 2 h 5 min (temps de jeu).'],
    ['running', running, 'En cours : avancement 40 %, reste 1 h 12 min (temps de jeu).'],
    [
      'frozen',
      frozen,
      'Figé : avancement 40 %, reste 1 h 12 min (temps de jeu). ' +
        'Aucun travail n’avance sous scellé ; ' +
        'si le scellé était levé maintenant, la fin viendrait dans 1 h 12 min.',
    ],
    [
      'frozen before starting',
      frozenEarly,
      'Figé avant le début : si le scellé était levé maintenant, ' +
        'le début viendrait dans 5 min et la fin dans 2 h 5 min (temps de jeu). ' +
        'Aucun travail n’avance sous scellé.',
    ],
    ['due', due, 'À terme : le temps de travail est écoulé, en attente de règlement.'],
    [
      'due under seal',
      frozenDue,
      'Figé à 100 % : le temps de travail était déjà écoulé ' +
        'lors de la mise sous scellé, en attente de règlement.',
    ],
  ])('describes %s work in French', (_name, clock, expected) => {
    expect(plainSpaces(readWork(clock, 'fr', 1))).toBe(expected);
  });

  it('keeps French numbers and units on the same line', () => {
    expect(readWork(running, 'fr', 1)).toContain('1\u00a0h 12\u00a0min');
    expect(readWork(running, 'fr', 1)).toContain('40\u00a0%');
  });

  it.each<[number, string]>([
    [1, '1s'],
    [1_000, '1s'],
    [1_001, '2s'],
    [59_000, '59s'],
    [59_001, '1m'],
    [61_000, '1m 1s'],
    [HOUR - 1_000, '59m 59s'],
    [HOUR - 999, '1h'],
    [HOUR, '1h'],
    [HOUR + 1, '1h 1m'],
    [DAY - MINUTE, '23h 59m'],
    [DAY - MINUTE + 1, '1d'],
    [DAY, '1d'],
    [DAY + 1, '1d 1h'],
    [2 * DAY + 3 * HOUR, '2d 3h'],
  ])('rounds %i ms up to %s', (endsAtMs, expected) => {
    const clock = { sealedAtMs: null, serverNowMs: 0, startedAtMs: 0, endsAtMs };
    expect(readWork(clock, 'en', 1)).toBe(`In progress: 0% complete, ${expected} remaining (game time).`);
  });

  it.each<[number, string]>([
    [0.5, '36m'],
    [1, '1h 12m'],
    [60, '3d'],
  ])('at scale %d changes the duration but not the progress', (scale, expected) => {
    expect(readWork(running, 'en', scale)).toBe(
      `In progress: 40% complete, ${expected} remaining (game time).`,
    );
  });

  it('does not let floating-point noise add a second', () => {
    const clock = { sealedAtMs: null, serverNowMs: 0, startedAtMs: 0, endsAtMs: 100_000 };
    expect(readWork(clock, 'en', 0.07)).toContain(' 7s remaining');
  });

  it('never shows unfinished work as having no time left', () => {
    expect(readWork(running, 'en', Number.MIN_VALUE)).toContain(' 1s remaining');
  });

  it('keeps the frozen text unchanged while real time passes', () => {
    const muchLater = { ...frozen, serverNowMs: frozen.serverNowMs + 365 * DAY };
    expect(readWork(muchLater, 'en', 60)).toBe(readWork(frozen, 'en', 60));
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, '1', undefined])(
    'is unavailable for the scale %s in every phase',
    (scale) => {
      for (const clock of [incoming, running, frozen, due]) {
        expect(readWork(clock, 'en', scale as number)).toBe('Work status unavailable.');
        expect(readWork(clock, 'fr', scale as number)).toBe('État des travaux indisponible.');
      }
    },
  );

  it('is unavailable when the game duration leaves the safe range', () => {
    const clock = { sealedAtMs: null, serverNowMs: 0, startedAtMs: 0, endsAtMs: MAX };
    expect(readWork(clock, 'en', 2)).toBe('Work status unavailable.');
  });

  it('is unavailable for an unusable clock', () => {
    const reversed = clockAt({ endsAtMs: START - 1 });
    expect(readWork(reversed, 'en', 1)).toBe('Work status unavailable.');
    expect(readWork(reversed, 'fr', 1)).toBe('État des travaux indisponible.');
    expect(readWork(null as unknown as PhaseClock, 'en', 1)).toBe('Work status unavailable.');
  });

  it.each(['de', 'EN', '', 'toString', '__proto__', undefined])(
    'is unavailable, in English, for the language %s',
    (language) => {
      expect(readWork(running, language as WorkLanguage, 1)).toBe('Work status unavailable.');
    },
  );
});
