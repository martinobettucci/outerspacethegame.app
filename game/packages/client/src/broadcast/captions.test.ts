/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { describe, expect, it } from 'vitest';
import { captionAt, captions, type Cue } from './captions';

type Measure = (s: string) => number;

const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
const clusters = (s: string): string[] => Array.from(segmenter.segment(s), (x) => x.segment);
const mono: Measure = (s) => clusters(s).length;
const mixed: Measure = (s) =>
  clusters(s).reduce((sum, g) => sum + (/^[ -~]$/u.test(g) ? (/[il.,' ]/u.test(g) ? 0.5 : 1) : 2), 0);
const linesOf = (cues: readonly Cue[]): string[] => cues.flatMap((cue) => [...cue.lines]);

function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = [
  'signal',
  'the',
  'of',
  'tonight.',
  'No.',
  'deep-field',
  'Zoë',
  'e\u0301clair',
  '$',
  '1,200',
  '3',
  '1/2',
  '½',
  'km',
  'light-years,',
  '40',
  '%',
  '—',
  '“Run!”',
  'wait…',
  'Dr.',
  'Vega',
  'नमस्ते',
  '👩‍🚀👩‍🚀👩‍🚀',
  '🇮🇹🇯🇵🇧🇷',
  '👨‍👩‍👧‍👦'.repeat(12),
  '\u0007ping',
  '\u202Eevil\u202C',
  'xX_'.repeat(24),
  '電波は深い。応答せよ！',
] as const;
const SPACES = [' ', ' ', '  ', '\n', '\t ', '\r\n'] as const;

function story(next: () => number): string {
  const count = 1 + Math.floor(next() * 45);
  let text = '';
  for (let i = 0; i < count; i++) {
    const word = WORDS[Math.floor(next() * WORDS.length)] ?? 'signal';
    const space = SPACES[Math.floor(next() * SPACES.length)] ?? ' ';
    if (text.length + word.length + space.length > 450) break;
    text += word + space;
  }
  return text;
}

/** Replays lines against the source: only a single space may vanish, and only at a wrap. */
function checkText(text: string, cues: readonly Cue[], width: number, measure: Measure): void {
  const source = text.trim().replace(/\s+/gu, ' ');
  const edges = new Set(Array.from(segmenter.segment(source), (x) => x.index));
  let cursor = 0;
  for (const line of linesOf(cues)) {
    if (!source.startsWith(line, cursor)) {
      expect(source[cursor]).toBe(' ');
      cursor++;
    } else if (cursor > 0) {
      const left = source.lastIndexOf(' ', cursor - 1) + 1;
      const right = source.indexOf(' ', cursor);
      const word = source.slice(left, right < 0 ? source.length : right);
      expect(measure(word)).toBeGreaterThan(width);
    }
    expect(edges.has(cursor)).toBe(true);
    expect(source.startsWith(line, cursor)).toBe(true);
    cursor += line.length;
    expect(measure(line) <= width || clusters(line).length === 1).toBe(true);
  }
  expect(cursor).toBe(source.length);
}

function checkTime(cues: readonly Cue[], duration: number): void {
  let clock = 0;
  cues.forEach((cue, i) => {
    expect(cue.start).toBe(clock);
    expect(cue.end).toBeGreaterThan(cue.start);
    expect(cue.lines.length).toBeGreaterThanOrEqual(1);
    expect(cue.lines.length).toBeLessThanOrEqual(2);
    expect(captionAt(cues, cue.start)).toBe(i);
    expect(captionAt(cues, (cue.start + cue.end) / 2)).toBe(i);
    clock = cue.end;
  });
  expect(clock).toBe(duration);
  expect(captionAt(cues, duration)).toBe(-1);
}

describe('caption properties', () => {
  it.each([
    ['mono', mono],
    ['mixed', mixed],
  ] as const)('preserves text, width and time (%s)', (_, measure) => {
    const next = random(0x7e1e);
    for (let run = 0; run < 200; run++) {
      const text = story(next);
      const width = 0.5 + next() * 44;
      const duration = 0.5 + next() * 40;
      const cues = captions(text, duration, width, measure);
      checkText(text, cues, width, measure);
      checkTime(cues, duration);
    }
  });

  it('is deterministic and deeply frozen', () => {
    const text = 'Tonight, the deep-field array heard Zoë. Nobody slept.';
    const cues = captions(text, 6, 20, mono);
    expect(captions(text, 6, 20, mono)).toEqual(cues);
    expect(Object.isFrozen(cues)).toBe(true);
    expect(cues.every((cue) => Object.isFrozen(cue) && Object.isFrozen(cue.lines))).toBe(true);
  });
});

describe('prosody', () => {
  it('separates readable sentences and holds after punctuation', () => {
    const cues = captions('Signal lost again tonight. Signal lost again tonight', 10, 30, mono);
    expect(cues.map((cue) => cue.lines)).toEqual([
      ['Signal lost again tonight.'],
      ['Signal lost again tonight'],
    ]);
    const [first, second] = cues;
    if (!first || !second) throw new Error('expected two cues');
    expect(first.end - first.start).toBeGreaterThan(second.end - second.start);
  });

  it('combines sentences that would otherwise flash past', () => {
    expect(captions('No. Stop.', 1, 30, mono).map((cue) => cue.lines)).toEqual([['No.', 'Stop.']]);
  });
});

describe('wrapping', () => {
  it('keeps prices, fractions and units together whenever they fit', () => {
    const text = 'Pay $ 1,200 for 3 1/2 light-years, at 40 km/h, or € 9.50 and ½ credit today.';
    for (let width = 18; width <= 42; width++) {
      const lines = linesOf(captions(text, 9, width, mono));
      for (const phrase of ['$ 1,200', '3 1/2 light-years,', '40 km/h,', '€ 9.50', '½ credit'])
        expect(lines.some((line) => line.includes(phrase))).toBe(true);
    }
  });

  it('keeps deep-field whole, then falls back to its hyphen', () => {
    const text = 'The deep-field array woke.';
    expect(linesOf(captions(text, 4, 10, mono)).some((line) => line.includes('deep-field'))).toBe(true);
    const narrow = linesOf(captions(text, 4, 9, mono));
    expect(narrow.some((line) => line.endsWith('deep-'))).toBe(true);
    expect(narrow.some((line) => line.startsWith('field'))).toBe(true);
  });

  it('never cuts through long emoji groups', () => {
    const text = '👩‍👩‍👧‍👦'.repeat(25) + '🇮🇹'.repeat(20) + '👍🏽'.repeat(20);
    for (const width of [1, 2, 7, 13]) checkText(text, captions(text, 12, width, mono), width, mono);
  });

  it('respects no-break spaces and preserves controls', () => {
    const lines = linesOf(captions('pay 5\u00A0km now', 2, 8, mono));
    expect(lines.some((line) => line.includes('5\u00A0km'))).toBe(true);
    expect(linesOf(captions('\u0000\u0007', 2, 8, mono))).toEqual(['\u0000\u0007']);
  });
});

describe('pathological input', () => {
  it('gives each grapheme its own line when nothing fits', () => {
    expect(linesOf(captions('ab c', 1, 0.5, mono))).toEqual(['a', 'b', 'c']);
  });

  it('limits ordinary lines at infinite width but keeps a huge name whole', () => {
    const name = 'N'.repeat(60);
    const lines = linesOf(captions(`${'signal '.repeat(30)}${name}`, 20, Infinity, mono));
    expect(lines).toContain(name);
    expect(lines.filter((line) => line !== name).every((line) => mono(line) <= 42)).toBe(true);
  });

  it('rejects invalid numbers and accepts blank text', () => {
    for (const width of [0, -1, NaN]) expect(() => captions('a', 1, width, mono)).toThrow(RangeError);
    for (const time of [0, -1, NaN, Infinity])
      expect(() => captions('a', time, 9, mono)).toThrow(RangeError);
    for (const size of [-1, NaN]) expect(() => captions('a', 1, 9, () => size)).toThrow(RangeError);
    expect(captions(' \n\t ', 1, 9, mono)).toEqual([]);
  });

  it('reports no active cue outside the timeline', () => {
    const cues = captions('Hello.', 1, 9, mono);
    for (const time of [-0.1, 1, NaN, Infinity]) expect(captionAt(cues, time)).toBe(-1);
    expect(captionAt([], 0)).toBe(-1);
  });
});
