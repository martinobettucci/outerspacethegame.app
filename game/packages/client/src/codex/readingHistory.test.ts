/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { describe, expect, it } from 'vitest';
import {
  HISTORY_LIMIT,
  MAX_TOP,
  createReading,
  stepReading,
  type Place,
  type Reading,
  type ReadingEvent,
} from './readingHistory';

const ALL = ['a', 'b', 'c'] as const;
const BACK: ReadingEvent = { type: 'back' };
const FORWARD: ReadingEvent = { type: 'forward' };
const RECONCILE: ReadingEvent = { type: 'reconcile' };
const open = (id: string): ReadingEvent => ({ type: 'open', id });
const scroll = (id: string, top: number): ReadingEvent => ({ type: 'scroll', id, top });

function run(
  start: Reading,
  events: readonly ReadingEvent[],
  available: readonly string[] = ALL,
): Reading {
  return events.reduce((state, event) => stepReading(state, event, available), start);
}

function trail(state: Reading): Place[] {
  return [...state.past, ...(state.current === null ? [] : [state.current]), ...state.future];
}

const idsOf = (places: readonly Place[]): string[] => places.map((place) => place.id);

function isDeeplyFrozen(state: Reading): boolean {
  return [state, state.past, state.future, ...trail(state)].every((part) => Object.isFrozen(part));
}

describe('opening chapters', () => {
  it('starts at the top of the requested chapter', () => {
    expect(createReading('a', ALL)).toEqual({ current: { id: 'a', top: 0 }, past: [], future: [] });
  });

  it('starts without a current chapter when the id is unavailable or the list is empty', () => {
    const nothing = { current: null, past: [], future: [] };
    expect(createReading('secret', ALL)).toEqual(nothing);
    expect(createReading('a', [])).toEqual(nothing);
  });

  it('records the page left behind and drops the forward pages on a new visit', () => {
    const state = run(createReading('a', ALL), [scroll('a', 40), open('b'), BACK, open('c')]);
    expect(state).toEqual({
      current: { id: 'c', top: 0 },
      past: [{ id: 'a', top: 40 }],
      future: [],
    });
  });

  it('returns to the beginning when the current chapter is reopened, keeping both directions', () => {
    const middle = run(createReading('a', ALL), [open('b'), open('c'), BACK, scroll('b', 90)]);
    const state = stepReading(middle, open('b'), ALL);
    expect(state.current).toEqual({ id: 'b', top: 0 });
    expect(idsOf(state.past)).toEqual(['a']);
    expect(idsOf(state.future)).toEqual(['c']);
  });

  it('ignores an unavailable chapter without losing the forward pages', () => {
    const before = run(createReading('a', ALL), [open('b'), BACK]);
    expect(stepReading(before, open('secret'), ALL)).toBe(before);
  });
});

describe('back and forward', () => {
  it('restores the scroll offset in both directions', () => {
    const start = run(createReading('a', ALL), [scroll('a', 12), open('b'), scroll('b', 34)]);
    const back = stepReading(start, BACK, ALL);
    expect(back.current).toEqual({ id: 'a', top: 12 });
    expect(stepReading(back, FORWARD, ALL)).toEqual(start);
  });

  it('returns the same state when there is nowhere to go', () => {
    const start = createReading('a', ALL);
    expect(stepReading(start, BACK, ALL)).toBe(start);
    expect(stepReading(start, FORWARD, ALL)).toBe(start);
  });

  it(`keeps the ${HISTORY_LIMIT} most recent prior pages`, () => {
    const pages = Array.from({ length: 40 }, (_, index) => `p${index}`);
    const end = run(createReading('p0', pages), pages.slice(1).map(open), pages);
    expect(idsOf(end.past)).toEqual(pages.slice(39 - HISTORY_LIMIT, 39));

    const backs = Array.from({ length: HISTORY_LIMIT }, () => BACK);
    const oldest = run(end, backs, pages);
    expect(oldest.current?.id).toBe(`p${39 - HISTORY_LIMIT}`);
    expect(oldest.past).toEqual([]);
    expect(oldest.future).toHaveLength(HISTORY_LIMIT);

    const forwards = Array.from({ length: HISTORY_LIMIT }, () => FORWARD);
    expect(run(oldest, forwards, pages)).toEqual(end);
  });
});

describe('chapters that disappear', () => {
  it('merges neighbours made equal, keeping the most recent offset', () => {
    const state = run(createReading('a', ALL), [
      scroll('a', 10),
      open('b'),
      open('a'),
      scroll('a', 20),
      open('c'),
    ]);
    expect(stepReading(state, RECONCILE, ['a', 'c'])).toEqual({
      current: { id: 'c', top: 0 },
      past: [{ id: 'a', top: 20 }],
      future: [],
    });
  });

  it('leaves no current chapter when it is removed, then goes back exactly one page', () => {
    const onB = run(createReading('a', ALL), [open('c'), open('b')]);
    const without = stepReading(onB, RECONCILE, ['a', 'c']);
    expect(without.current).toBeNull();
    expect(idsOf(without.past)).toEqual(['a', 'c']);

    // The same page is reached whether or not "reconcile" was sent first.
    expect(stepReading(without, BACK, ['a', 'c']).current?.id).toBe('c');
    expect(stepReading(onB, BACK, ['a', 'c'])).toEqual(stepReading(without, BACK, ['a', 'c']));
  });

  it('merges past and future when the page between them is removed', () => {
    const middle = run(createReading('a', ALL), [open('b'), open('a'), BACK]);
    const state = stepReading(middle, RECONCILE, ['a']);
    expect(state.current).toBeNull();
    expect(idsOf(state.past)).toEqual(['a']);
    expect(state.future).toEqual([]);
  });

  it('does not duplicate the last prior page when it is opened with no current chapter', () => {
    const gap = run(run(createReading('a', ALL), [open('b')]), [RECONCILE], ['a']);
    expect(stepReading(gap, open('a'), ['a'])).toEqual({
      current: { id: 'a', top: 0 },
      past: [],
      future: [],
    });
  });

  it('does not bring entries back when a chapter becomes available again', () => {
    const state = run(createReading('a', ALL), [open('b'), open('c')]);
    const hidden = stepReading(state, RECONCILE, ['a', 'c']);
    expect(stepReading(hidden, RECONCILE, ALL)).toBe(hidden);
    expect(stepReading(hidden, BACK, ALL).current?.id).toBe('a');
  });

  it('forgets everything when no chapter is available', () => {
    const state = run(createReading('a', ALL), [open('b'), open('c'), BACK]);
    for (const event of [RECONCILE, BACK, FORWARD, open('a'), scroll('b', 5)]) {
      expect(stepReading(state, event, [])).toEqual({ current: null, past: [], future: [] });
    }
  });
});

describe('untrusted values', () => {
  const toxicIds = [
    '__proto__',
    'constructor',
    'hasOwnProperty',
    '',
    '../../etc/passwd',
    '<img src=x onerror=alert(1)>',
    'a\u0000',
    'a ',
    'x'.repeat(100_000),
  ];

  it('never accepts an id that is not listed exactly', () => {
    const start = createReading('a', ALL);
    for (const id of toxicIds) {
      expect(stepReading(start, open(id), ALL)).toBe(start);
      expect(createReading(id, ALL).current).toBeNull();
    }
    // Same appearance, different code points.
    expect(createReading('e\u0301', ['\u00e9']).current).toBeNull();
  });

  it('treats listed ids as plain text, whatever they contain', () => {
    const available = ['a', ...toxicIds];
    for (const id of toxicIds) {
      const state = run(createReading('a', available), [open(id), BACK, FORWARD], available);
      expect(state.current?.id === id).toBe(true);
      expect(idsOf(state.past)).toEqual(['a']);
    }
  });

  it.each([
    [0, 0],
    [-0, 0],
    [-50, 0],
    [12.5, 12.5],
    [Number.MAX_VALUE, MAX_TOP],
    [Number.POSITIVE_INFINITY, MAX_TOP],
    [Number.NEGATIVE_INFINITY, 0],
  ])('records the scroll offset %d as %d', (given, kept) => {
    const start = run(createReading('a', ALL), [scroll('a', 7)]);
    expect(stepReading(start, scroll('a', given), ALL).current?.top).toBe(kept);
  });

  it('keeps the known offset when the measurement is not a number', () => {
    const start = run(createReading('a', ALL), [scroll('a', 7)]);
    expect(stepReading(start, scroll('a', Number.NaN), ALL)).toBe(start);
  });

  it('ignores a late measurement of another chapter', () => {
    const start = run(createReading('a', ALL), [open('b')]);
    expect(stepReading(start, scroll('a', 300), ALL)).toBe(start);
  });

  it('accepts a missing state', () => {
    expect(stepReading(null, BACK, ALL)).toEqual({ current: null, past: [], future: [] });
    expect(stepReading(null, open('b'), ALL).current).toEqual({ id: 'b', top: 0 });
  });

  it('ignores an unknown event sent by untyped code', () => {
    const start = createReading('a', ALL);
    expect(stepReading(start, { type: 'erase' } as unknown as ReadingEvent, ALL)).toBe(start);
  });

  it('repairs a hand-made state without modifying it', () => {
    const long = Array.from({ length: 60 }, (_, index) => ({
      id: index % 2 === 0 ? 'a' : 'b',
      top: index,
    }));
    const handMade = {
      current: { id: 'c', top: Number.NaN },
      past: [...long, { id: 'b', top: -3 }],
      future: [{ id: 'c', top: 1 }, { id: 'secret', top: 2 }, ...long],
    };
    const copy = structuredClone(handMade);
    const state = stepReading(handMade, RECONCILE, ALL);

    expect(handMade).toEqual(copy);
    expect(isDeeplyFrozen(state)).toBe(true);
    expect(state.current).toEqual({ id: 'c', top: 0 });
    expect(state.past).toHaveLength(HISTORY_LIMIT);
    expect(state.past.at(-1)).toEqual({ id: 'b', top: 0 });
    expect(state.future).toHaveLength(HISTORY_LIMIT);
    expect(state.future.at(0)).toEqual({ id: 'a', top: 0 });
    for (const event of [BACK, FORWARD]) {
      const moved = stepReading(state, event, ALL);
      expect(moved.past.length).toBeLessThanOrEqual(HISTORY_LIMIT);
      expect(moved.future.length).toBeLessThanOrEqual(HISTORY_LIMIT);
    }
  });

  it('returns a frozen copy of a valid but mutable state', () => {
    const mutable = { current: { id: 'a', top: 3 }, past: [], future: [] };
    const state = stepReading(mutable, RECONCILE, ALL);
    expect(state).not.toBe(mutable);
    expect(state).toEqual(mutable);
    expect(isDeeplyFrozen(state)).toBe(true);
  });
});

describe('every trace of up to five steps', () => {
  const DEPTH = 5;
  const SUBSETS: readonly (readonly string[])[] = [
    [],
    ['a'],
    ['b'],
    ['c'],
    ['a', 'b'],
    ['a', 'c'],
    ['b', 'c'],
    ALL,
  ];
  const key = (value: unknown): string => JSON.stringify(value);

  function eventsFor(state: Reading): ReadingEvent[] {
    const measured = state.current === null ? [] : [scroll(state.current.id, 7)];
    return [...ALL.map(open), BACK, FORWARD, RECONCILE, ...measured];
  }

  /** Names the laws broken by one transition; `before` is always a reachable state. */
  function brokenLaws(before: Reading, event: ReadingEvent, available: readonly string[]): string[] {
    const snapshot = key(before);
    const after = stepReading(before, event, available);
    const settled = stepReading(before, RECONCILE, available);
    const ids = idsOf(trail(after));
    const settledIds = idsOf(trail(settled));
    const broken: string[] = [];
    const law = (name: string, holds: boolean): void => {
      if (!holds) broken.push(name);
    };

    law('input untouched', key(before) === snapshot);
    law('output frozen', isDeeplyFrozen(after));
    law('only available ids', ids.every((id) => available.includes(id)));
    law('no equal neighbours', ids.every((id, index) => index === 0 || id !== ids[index - 1]));
    law('history bounded', after.past.length <= HISTORY_LIMIT);
    law('removal comes first', key(after) === key(stepReading(settled, event, available)));
    law('settled once', stepReading(after, RECONCILE, available) === after);

    const known = new Set(idsOf(trail(before)));
    law(
      'nothing resurrected',
      ids.every((id) => known.has(id) || (event.type === 'open' && event.id === id)),
    );

    if (
      event.type === 'open' &&
      available.includes(event.id) &&
      settled.current?.id !== event.id
    ) {
      const visited = settledIds.slice(0, settledIds.length - settled.future.length);
      const prior = visited.at(-1) === event.id ? visited.slice(0, -1) : visited;
      law('visit starts at the top', key(after.current) === key({ id: event.id, top: 0 }));
      law('visit ends the trail', key(ids) === key([...prior, event.id]));
      law('visit clears forward', after.future.length === 0);
    } else {
      law('other events keep the trail', key(ids) === key(settledIds));
    }

    if (settled.current !== null && settled.past.length > 0) {
      const roundTrip = run(settled, [BACK, FORWARD], available);
      law('back then forward is neutral', key(roundTrip) === key(settled));
    }
    return broken;
  }

  it('keeps every law, whatever chapters are available at each step', () => {
    // A step depends only on its arguments, so equal states need exploring once:
    // this covers every trace while visiting far fewer nodes.
    const start = createReading('a', ALL);
    const seen = new Set([key(start)]);
    const failures: string[] = [];
    let frontier: Reading[] = [start];
    let gapStates = 0;

    for (let depth = 0; depth < DEPTH; depth += 1) {
      const next: Reading[] = [];
      for (const before of frontier) {
        for (const event of eventsFor(before)) {
          for (const available of SUBSETS) {
            const broken = brokenLaws(before, event, available);
            if (broken.length > 0) {
              failures.push(`${key(before)} ${key(event)} ${key(available)}: ${broken.join(', ')}`);
            }
            const after = stepReading(before, event, available);
            const afterKey = key(after);
            if (seen.has(afterKey)) continue;
            seen.add(afterKey);
            next.push(after);
            if (after.current === null && after.past.length > 0 && after.future.length > 0) {
              gapStates += 1;
            }
          }
        }
      }
      frontier = next;
    }

    expect(failures.slice(0, 5)).toEqual([]);
    // Guards against a vacuous search: the hardest shape must have been reached.
    expect(gapStates).toBeGreaterThan(0);
  }, 30_000);
});
