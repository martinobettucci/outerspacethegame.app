/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_DIAL,
  ACCOUNT_LOCK_MS,
  DAY_MS,
  GAME_DIAL,
  GAME_WAIT_MS,
  HOUR_MS,
  MINUTE_MS,
  SealClocks,
  accountRemainingMs,
  elapsedFromRemaining,
  estimateGameRemainingMs,
  formatDuration,
  formatUtcDate,
  handPositions,
  headlineKey,
  readAccountDial,
  readGameDial,
  validScale,
} from './SealClocks';
import type { SealClocksProps } from './SealClocks';

const START = Date.UTC(2027, 0, 15, 8, 0, 0);
const SCALE = 60;
const REAL_WAIT = GAME_WAIT_MS / SCALE;

/** A quarter of the way through the wait: 12 game hours, 12 real minutes. */
const base: SealClocksProps = {
  lang: 'en',
  nowMs: START + REAL_WAIT / 4,
  startMs: START,
  endMs: START + REAL_WAIT,
  unlockMs: null,
  scale: SCALE,
  phase: 'packing',
};

const render = (overrides: Partial<SealClocksProps> = {}): string =>
  renderToStaticMarkup(<SealClocks {...base} {...overrides} />);

const count = (html: string, needle: string): number => html.split(needle).length - 1;

describe('validScale', () => {
  it('accepts the contract range and rejects everything else', () => {
    expect(validScale(1)).toBe(1);
    expect(validScale(100_000)).toBe(100_000);
    for (const bad of [0, 0.5, -3, 100_001, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validScale(bad)).toBeNull();
    }
  });
});

describe('estimateGameRemainingMs', () => {
  it('multiplies the real difference by the scale', () => {
    expect(estimateGameRemainingMs(base)).toBe(36 * HOUR_MS);
  });

  it.each([1, 7, 60, 2_880])('gives the full wait at the start, at scale %i', (scale) => {
    expect(
      estimateGameRemainingMs({
        nowMs: START,
        startMs: START,
        endMs: START + GAME_WAIT_MS / scale,
        scale,
      }),
    ).toBe(GAME_WAIT_MS);
  });

  it('works at the highest scale', () => {
    expect(
      estimateGameRemainingMs({
        nowMs: START + 864,
        startMs: START,
        endMs: START + 1_728,
        scale: 100_000,
      }),
    ).toBe(24 * HOUR_MS);
  });

  it('stays within the wait before the start and after the end', () => {
    expect(estimateGameRemainingMs({ ...base, nowMs: START - DAY_MS })).toBe(GAME_WAIT_MS);
    expect(estimateGameRemainingMs({ ...base, nowMs: base.endMs + DAY_MS })).toBe(0);
  });

  it('gives no estimate for unusable inputs', () => {
    expect(estimateGameRemainingMs({ ...base, scale: 0 })).toBeNull();
    expect(estimateGameRemainingMs({ ...base, nowMs: Number.NaN })).toBeNull();
    expect(estimateGameRemainingMs({ ...base, endMs: START })).toBeNull();
  });
});

describe('accountRemainingMs', () => {
  it('is a plain real difference that never goes negative', () => {
    expect(accountRemainingMs(START, START + 5 * DAY_MS)).toBe(5 * DAY_MS);
    expect(accountRemainingMs(START, START - 1)).toBe(0);
  });

  it('gives nothing without a server date', () => {
    expect(accountRemainingMs(START, null)).toBeNull();
    expect(accountRemainingMs(START, Number.NaN)).toBeNull();
  });
});

describe('elapsedFromRemaining', () => {
  it('complements the time left within the period', () => {
    expect(elapsedFromRemaining(36 * HOUR_MS, GAME_WAIT_MS)).toBe(12 * HOUR_MS);
    expect(elapsedFromRemaining(0, GAME_WAIT_MS)).toBe(GAME_WAIT_MS);
    expect(elapsedFromRemaining(2 * GAME_WAIT_MS, GAME_WAIT_MS)).toBe(0);
  });
});

describe('readGameDial', () => {
  it('stays right when the end date moves after a change of scale', () => {
    // Ten hours at scale 1, then the remaining 38 game hours at scale 10.
    const nowMs = START + 10 * HOUR_MS;
    const reading = readGameDial({
      nowMs,
      startMs: START,
      endMs: nowMs + (38 * HOUR_MS) / 10,
      scale: 10,
      phase: 'packing',
    });
    expect(reading).toEqual({
      status: 'running',
      elapsedMs: 10 * HOUR_MS,
      remainingMs: 38 * HOUR_MS,
    });
  });

  it('waits for the server at zero while packing', () => {
    expect(readGameDial({ ...base, nowMs: base.endMs }).status).toBe('pending');
    expect(readGameDial({ ...base, nowMs: base.endMs - 1 }).status).toBe('running');
  });

  it('is done at zero once the server says sealed', () => {
    expect(readGameDial({ ...base, nowMs: base.endMs, phase: 'sealed' }).status).toBe('done');
  });

  it('shows no figure when lost or unusable', () => {
    const blank = { elapsedMs: null, remainingMs: null };
    expect(readGameDial({ ...base, phase: 'lost' })).toEqual({ status: 'stopped', ...blank });
    expect(readGameDial({ ...base, scale: 0 })).toEqual({ status: 'unknown', ...blank });
  });
});

describe('readAccountDial', () => {
  const unlockMs = START + ACCOUNT_LOCK_MS;

  it('is unset without a server date', () => {
    expect(readAccountDial({ nowMs: START, unlockMs: null, phase: 'packing' })).toEqual({
      status: 'unset',
      elapsedMs: null,
      remainingMs: null,
    });
  });

  it('runs, then waits for the server instead of announcing a release', () => {
    expect(readAccountDial({ nowMs: START + DAY_MS, unlockMs, phase: 'sealed' })).toEqual({
      status: 'running',
      elapsedMs: DAY_MS,
      remainingMs: 59 * DAY_MS,
    });
    expect(readAccountDial({ nowMs: unlockMs, unlockMs, phase: 'sealed' }).status).toBe('pending');
  });

  it('follows the server when released early, without inventing elapsed time', () => {
    expect(readAccountDial({ nowMs: START + DAY_MS, unlockMs, phase: 'released' })).toEqual({
      status: 'done',
      elapsedMs: DAY_MS,
      remainingMs: 0,
    });
    expect(readAccountDial({ nowMs: START, unlockMs: null, phase: 'released' }).elapsedMs).toBeNull();
  });
});

describe('handPositions', () => {
  it('places both hands precisely', () => {
    const hands = handPositions(12.5 * HOUR_MS, GAME_DIAL, 1, false);
    expect(hands.mainDeg).toBeCloseTo(93.75, 9);
    expect(hands.fineDeg).toBeCloseTo(180, 9);
    expect(handPositions(15.25 * DAY_MS, ACCOUNT_DIAL, 1, false).mainDeg).toBeCloseTo(91.5, 9);
  });

  it('ends on a full turn', () => {
    expect(handPositions(GAME_WAIT_MS, GAME_DIAL, 1, false)).toEqual({
      fraction: 1,
      mainDeg: 360,
      fineDeg: 0,
    });
  });

  it('removes the thin hand when a turn lasts under 30 real seconds', () => {
    expect(handPositions(HOUR_MS, GAME_DIAL, 120, false).fineDeg).not.toBeNull();
    expect(handPositions(HOUR_MS, GAME_DIAL, 121, false).fineDeg).toBeNull();
  });

  it('steps from tick to tick in reduced mode', () => {
    const hands = handPositions(12.9 * HOUR_MS, GAME_DIAL, 1, true);
    expect(hands.mainDeg).toBeCloseTo(90, 9);
    expect(hands.fineDeg).toBeNull();
  });
});

describe('formatDuration', () => {
  it('formats hours, days and the last hour', () => {
    expect(formatDuration(41 * HOUR_MS + 7 * MINUTE_MS, 'en', 'hours', 'up')).toBe('41 h 07 min');
    expect(formatDuration(59 * DAY_MS + 3 * HOUR_MS, 'en', 'days', 'up')).toBe('59 d 03 h 00 min');
    expect(formatDuration(59 * DAY_MS + 3 * HOUR_MS, 'fr', 'days', 'up')).toBe('59 j 03 h 00 min');
    expect(formatDuration(5 * MINUTE_MS + 9_000, 'en', 'days', 'up')).toBe('5 min 09 s');
  });

  it('reads zero only at zero when rounding up', () => {
    expect(formatDuration(1, 'en', 'hours', 'up')).toBe('0 min 01 s');
    expect(formatDuration(0, 'en', 'hours', 'up')).toBe('0 min 00 s');
  });

  it('carries into the next unit', () => {
    expect(formatDuration(HOUR_MS - 1, 'en', 'hours', 'up')).toBe('1 h 00 min');
    expect(formatDuration(DAY_MS - 1, 'en', 'days', 'up')).toBe('1 d 00 h 00 min');
  });

  it('keeps elapsed plus remaining equal to the period', () => {
    const remaining = 36 * HOUR_MS + 1;
    const elapsed = elapsedFromRemaining(remaining, GAME_WAIT_MS);
    expect(formatDuration(remaining, 'en', 'hours', 'up')).toBe('36 h 01 min');
    expect(formatDuration(elapsed, 'en', 'hours', 'down')).toBe('11 h 59 min');
  });
});

describe('formatUtcDate', () => {
  it('formats in UTC and rejects impossible dates', () => {
    expect(formatUtcDate(START)).toBe('2027-01-15 08:00');
    expect(formatUtcDate(null)).toBeNull();
    expect(formatUtcDate(Number.NaN)).toBeNull();
    expect(formatUtcDate(9e15)).toBeNull();
  });
});

describe('headlineKey', () => {
  it('lets the server phase decide', () => {
    expect(headlineKey('packing', 'running', 'unset')).toBe('packing');
    expect(headlineKey('packing', 'pending', 'unset')).toBe('packingPending');
    expect(headlineKey('sealed', 'done', 'running')).toBe('sealed');
    expect(headlineKey('sealed', 'done', 'unset')).toBe('sealedUndated');
    expect(headlineKey('sealed', 'done', 'pending')).toBe('sealedPending');
    expect(headlineKey('released', 'done', 'done')).toBe('released');
    expect(headlineKey('lost', 'stopped', 'stopped')).toBe('lost');
  });
});

describe('SealClocks rendering', () => {
  it('shows the wait and no mint while packing', () => {
    const html = render();
    expect(html).toContain('U.T.');
    expect(html).toContain('Other recipients');
    expect(html).toContain('12 h 00 min');
    expect(html).toContain('36 h 00 min');
    expect(html).toContain('36 min 00 s');
    expect(html).not.toMatch(/×60|Requested scale|seal-clock-scale/);
    expect(html).toContain('No mint recorded.');
    expect(html).toContain('Not set');
    expect(html).not.toContain('<time');
    expect(html).toMatch(/class="seal-clock-hand" transform="rotate\(90\.000\)"/);
    // The undated account clock has no hand at all.
    expect(count(html, 'class="seal-clock-hand"')).toBe(1);
  });

  it('awaits the server at zero without claiming completion', () => {
    const html = render({ nowMs: base.endMs + MINUTE_MS });
    expect(html).toContain('Packing: awaiting server');
    expect(html).toContain('No mint recorded.');
    expect(html).not.toContain('Complete');
    expect(html).not.toContain('Released');
  });

  it('never scales the account restriction', () => {
    const unlockMs = START + ACCOUNT_LOCK_MS;
    const nowMs = unlockMs - 29.5 * DAY_MS;
    for (const scale of [1, 60, 100_000]) {
      const html = render({ phase: 'sealed', nowMs, unlockMs, scale });
      expect(html).toContain('29 d 12 h 00 min');
      expect(html).toContain('30 d 12 h 00 min');
      expect(html).toContain('dateTime="2027-03-16T08:00Z"');
    }
  });

  it('offers transfer at the deadline without claiming any release', () => {
    const unlockMs = START + ACCOUNT_LOCK_MS;
    const html = render({ phase: 'sealed', nowMs: unlockMs, unlockMs });
    expect(html).toContain('Transfer available');
    expect(html).not.toContain('Released');
  });

  it('announces release only from the server phase', () => {
    const unlockMs = START + ACCOUNT_LOCK_MS;
    const html = render({ phase: 'released', nowMs: unlockMs, unlockMs });
    expect(html).toContain('Released');
    expect(count(html, 'Complete')).toBe(2);
  });

  it('stops both clocks when lost', () => {
    const html = render({ phase: 'lost', unlockMs: START + ACCOUNT_LOCK_MS });
    expect(count(html, 'seal-clock-cross')).toBe(2);
    expect(html).not.toContain('class="seal-clock-hand"');
    expect(html).not.toContain('<time');
  });

  it('gives no estimate for a scale out of range', () => {
    const html = render({ scale: 100_001 });
    expect(html).not.toMatch(/out of range|Requested scale|×100/);
    expect(html).toContain('Unavailable');
  });

  it('renders French copy', () => {
    const html = render({ lang: 'fr' });
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Autre destinataire');
    expect(html).toContain('Aucune émission enregistrée.');
    expect(html).not.toContain('Account time');
  });

  it('removes the thin hands in reduced mode', () => {
    expect(render()).toContain('seal-clock-fine-hand');
    expect(render({ reduced: true })).not.toContain('seal-clock-fine-hand');
  });

  it('keeps ids unique across instances and every reference valid', () => {
    const html = renderToStaticMarkup(
      <>
        <SealClocks {...base} />
        <SealClocks {...base} lang="fr" />
      </>,
    );
    const capture = (pattern: RegExp): string[] =>
      Array.from(html.matchAll(pattern), (match) => match[1] ?? '');
    const ids = capture(/ id="([^"]+)"/g);
    const references = [...capture(/url\(#([^)]+)\)/g), ...capture(/aria-labelledby="([^"]+)"/g)];
    expect(ids).toHaveLength(14);
    expect(new Set(ids).size).toBe(ids.length);
    expect(references).toHaveLength(14);
    for (const reference of references) expect(ids).toContain(reference);
  });

  it('keeps the drawings out of the accessibility tree and limits live text', () => {
    const html = render();
    expect(count(html, '<svg')).toBe(2);
    expect(count(html, 'aria-hidden="true" focusable="false"')).toBe(2);
    expect(count(html, 'role="status"')).toBe(1);
  });
});
