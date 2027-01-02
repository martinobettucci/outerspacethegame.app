/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { describe, expect, it } from 'vitest';
import { REEL_LOOP_ROWS, REEL_NEEDLE, reelState } from './routingReel';
import type { ReelInput } from './routingReel';

const input = (overrides: Partial<ReelInput> = {}): ReelInput => ({
  phase: 'playing',
  now: 150,
  started: 100,
  due: 200,
  ordinal: 2,
  total: 4,
  reduced: false,
  elapsed: 0,
  ...overrides,
});

const PHASES: readonly ReelInput['phase'][] = ['waiting', 'playing', 'paused', 'done'];

describe('timing', () => {
  it('reads progress and remaining ticks from game time', () => {
    const state = reelState(input({ now: 125 }));
    expect(state.face).toBe('running');
    expect(state.progress).toBe(0.25);
    expect(state.remaining).toBe(75);
  });

  it('moves the needle linearly between the two leg marks', () => {
    const middle = (REEL_NEEDLE.start + REEL_NEEDLE.end) / 2;
    expect(reelState(input()).needle).toBeCloseTo(middle, 10);
  });

  it('never lets real seconds alter the reported progress', () => {
    const early = reelState(input({ elapsed: 0 }));
    const late = reelState(input({ elapsed: 12_345.6 }));
    expect(late.progress).toBe(early.progress);
    expect(late.remaining).toBe(early.remaining);
    expect(late.needle).toBe(early.needle);
  });

  it('returns equal states for equal inputs and leaves the input untouched', () => {
    const frozen = Object.freeze(input({ elapsed: 7.3 }));
    expect(reelState(frozen)).toEqual(reelState({ ...frozen }));
  });
});

describe('endpoints', () => {
  it('starts on the first mark with a full leg remaining', () => {
    const state = reelState(input({ now: 100 }));
    expect(state.face).toBe('running');
    expect(state.progress).toBe(0);
    expect(state.remaining).toBe(100);
    expect(state.needle).toBe(REEL_NEEDLE.start);
    expect(state.travel).toBe(0);
  });

  it('completes on the last mark when reported done at the due tick', () => {
    const state = reelState(input({ phase: 'done', now: 200 }));
    expect(state.face).toBe('complete');
    expect(state.lamp).toBe('mint');
    expect(state.progress).toBe(1);
    expect(state.remaining).toBe(0);
    expect(state.needle).toBeCloseTo(REEL_NEEDLE.end, 10);
    expect(state.moving).toBe(false);
  });

  it('clamps ticks beyond the due tick', () => {
    const state = reelState(input({ phase: 'done', now: 10_000 }));
    expect(state.progress).toBe(1);
    expect(state.remaining).toBe(0);
  });
});

describe('interlocks', () => {
  const invalid: readonly (readonly [string, Partial<ReelInput>])[] = [
    ['missing start', { started: null }],
    ['missing due tick', { due: null }],
    ['empty range', { started: 200, due: 200 }],
    ['reversed range', { started: 300, due: 200 }],
    ['non-finite clock', { now: Number.NaN }],
    ['non-finite start', { started: Number.NEGATIVE_INFINITY }],
    ['non-finite due tick', { due: Number.POSITIVE_INFINITY }],
  ];

  it.each(invalid)('shows a neutral face in every phase: %s', (_label, overrides) => {
    for (const phase of PHASES) {
      const state = reelState(input({ ...overrides, phase, elapsed: 9 }));
      expect(state.face).toBe('neutral');
      expect(state.progress).toBeNull();
      expect(state.remaining).toBeNull();
      expect(state.lamp).toBe('off');
      expect(state.lampLevel).toBe(0);
      expect(state.needle).toBe(REEL_NEEDLE.park);
      expect(state.moving).toBe(false);
      expect(state.engaged).toBe(false);
      expect(state.travel).toBe(0);
      expect(state.pattern.every((code) => code === 0)).toBe(true);
    }
  });

  it('does not announce completion before the order is reported done', () => {
    const state = reelState(input({ now: 200, elapsed: 5 }));
    expect(state.face).toBe('settling');
    expect(state.lamp).toBe('amber');
    expect(state.moving).toBe(false);
    expect(state.engaged).toBe(false);
  });

  it('does not announce completion before the due tick', () => {
    const state = reelState(input({ phase: 'done', now: 150 }));
    expect(state.face).toBe('settling');
    expect(state.progress).toBe(0.5);
  });

  it('keeps a waiting order at its start whatever the clock says', () => {
    const state = reelState(input({ phase: 'waiting', now: 190, elapsed: 5 }));
    expect(state.face).toBe('waiting');
    expect(state.progress).toBe(0);
    expect(state.remaining).toBe(100);
    expect(state.moving).toBe(false);
  });

  it('does not run the tape before the start tick', () => {
    const state = reelState(input({ now: 50, elapsed: 5 }));
    expect(state.face).toBe('waiting');
    expect(state.progress).toBe(0);
    expect(state.travel).toBe(0);
  });

  it('engages the roller only while running', () => {
    expect(PHASES.filter((phase) => reelState(input({ phase })).engaged)).toEqual(['playing']);
  });
});

describe('pause', () => {
  it('holds progress and stops the tape in a detent', () => {
    const state = reelState(input({ phase: 'paused', now: 133, elapsed: 4.37 }));
    expect(state.face).toBe('held');
    expect(state.lamp).toBe('red');
    expect(state.progress).toBeCloseTo(0.33, 10);
    expect(state.moving).toBe(false);
    expect(state.rowOffset).toBe(0);
  });

  it('ignores real seconds while held', () => {
    const paused = input({ phase: 'paused' });
    expect(reelState({ ...paused, elapsed: 90.7 })).toEqual(reelState(paused));
  });

  it('never turns into completion, even past the due tick', () => {
    expect(reelState(input({ phase: 'paused', now: 500 })).face).toBe('held');
  });
});

describe('cycle indices', () => {
  it.each([
    [1, 4, 0, 0],
    [4, 4, 3, 0],
    [5, 4, 0, 1],
    [11, 4, 2, 2],
    [3, 1, 0, 2],
  ])('maps ordinal %i of %i to leg %i on lap %i', (ordinal, total, leg, lap) => {
    expect(reelState(input({ ordinal, total })).cycle).toEqual({ leg, lap, total });
  });

  it.each([
    [0, 4],
    [-1, 4],
    [1.5, 4],
    [1, 0],
    [Number.NaN, 4],
  ])('leaves the tape unpunched for ordinal %d of %d but keeps timing', (ordinal, total) => {
    const state = reelState(input({ ordinal, total }));
    expect(state.cycle).toBeNull();
    expect(state.pattern.every((code) => code === 0)).toBe(true);
    expect(state.progress).toBe(0.5);
  });

  it('punches a full loop of non-empty four-bit codes', () => {
    const { pattern } = reelState(input());
    expect(pattern).toHaveLength(REEL_LOOP_ROWS);
    expect(pattern.every((code) => Number.isInteger(code) && code >= 1 && code <= 15)).toBe(true);
  });

  it('gives each leg its own tape and repeats it on the next lap', () => {
    const first = reelState(input({ ordinal: 1 })).pattern;
    expect(reelState(input({ ordinal: 2 })).pattern).not.toEqual(first);
    expect(reelState(input({ ordinal: 5 })).pattern).toEqual(first);
  });

  it('gears the drive wheel to the tape and advances whole rows', () => {
    const start = reelState(input({ now: 100, elapsed: 0 }));
    const later = reelState(input({ now: 100, elapsed: 4 }));
    expect(later.row - start.row).toBe(12);
    expect(later.capstan).toBeCloseTo(Math.PI, 10);
  });

  it('wraps after one loop and stays inside the pattern', () => {
    const start = reelState(input({ elapsed: 0 }));
    const wrapped = reelState(input({ elapsed: 32 }));
    expect(wrapped.travel).toBe(start.travel);
    for (const elapsed of [0.1, 31.99, 1_000.5, 1e9, Number.MAX_VALUE]) {
      const state = reelState(input({ elapsed }));
      expect(state.row).toBeGreaterThanOrEqual(0);
      expect(state.row).toBeLessThan(REEL_LOOP_ROWS);
      expect(state.rowOffset).toBeGreaterThanOrEqual(0);
      expect(state.rowOffset).toBeLessThan(1);
    }
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -5])('treats elapsed %d as zero', (elapsed) => {
    expect(reelState(input({ elapsed }))).toEqual(reelState(input({ elapsed: 0 })));
  });
});

describe('reduced motion', () => {
  it('freezes everything decorative while running', () => {
    const still = reelState(input({ reduced: true, elapsed: 0 }));
    expect(reelState(input({ reduced: true, elapsed: 17.3 }))).toEqual(still);
    expect(still.moving).toBe(false);
    expect(still.travel).toBe(0);
    expect(still.capstan).toBe(0);
  });

  it('still reports the running state and real progress', () => {
    const early = reelState(input({ reduced: true, now: 120 }));
    const late = reelState(input({ reduced: true, now: 180 }));
    expect(late.face).toBe('running');
    expect(late.engaged).toBe(true);
    expect(late.needle).toBeGreaterThan(early.needle);
    expect(late.travel).toBe(early.travel);
  });

  it('keeps the same timing as full motion', () => {
    const full = reelState(input({ now: 175 }));
    const reduced = reelState(input({ now: 175, reduced: true }));
    expect(reduced.progress).toBe(full.progress);
    expect(reduced.needle).toBe(full.needle);
    expect(reduced.face).toBe(full.face);
  });
});
