/** @verifies docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { railTags } from './railTags';

interface World {
  readonly id: string;
  readonly name: string;
}

// Captured at load time, so it stays available while the fallback is under test.
const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
const countGlyphs = (text: string): number => Array.from(segmenter.segment(text)).length;

/** Deliberately independent from the production fold. */
const onScreen = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

const asWorlds = (names: readonly string[]): World[] =>
  names.map((name, index) => ({ id: `hidden-${String(index).padStart(4, '0')}`, name }));

/** Captions in the order of the given names. */
function captions(names: readonly string[], limit?: number): string[] {
  const worlds = asWorlds(names);
  const tags = railTags(worlds, limit);
  return worlds.map(({ id }) => tags.get(id) ?? '<missing>');
}

function expectSound(worlds: readonly World[], tags: Map<string, string>, limit: number): void {
  const ids = new Set(worlds.map(({ id }) => id));
  const values = [...tags.values()];
  expect(new Set(tags.keys())).toEqual(ids);
  expect(new Set(values.map(onScreen)).size).toBe(ids.size);
  for (const value of values) {
    expect(value.trim()).not.toBe('');
    expect(value).toBe(value.trim());
    expect(countGlyphs(value)).toBeLessThanOrEqual(limit);
    expect(countGlyphs(value.toUpperCase())).toBeLessThanOrEqual(limit);
    expect(value).not.toMatch(/\p{Cs}/u);
    expect(value).not.toMatch(/[\u061C\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]/u);
    expect(value).not.toContain('hidden');
  }
}

/** mulberry32: small seeded generator, so that a failure can be replayed. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(items: readonly T[], random: () => number): T =>
  items[Math.floor(random() * items.length)] as T;

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, rank: random() }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}

const STEMS = [
  'Ormir',
  'Ormires',
  'Ormiré',
  'ORMIR',
  'Ormire\u0301',
  'Öresund',
  'Straße',
  'Łuna',
  'Москва',
  'Ἀθῆναι',
  'שלום',
  'السلام',
  'नमस्ते',
  '東京都市圏',
  '서울특별시',
  'กรุงเทพ',
  '👩‍🚀',
  '🇫🇷',
  '',
  '\u202E',
];
const LINKS = [' ', '-', '', ' \u200F', '\u200D'];
const ENDS = ['', 'VII', 'VIII', 'A', 'B', 'β', '٣', '12', 'Station', '\uD800'];

function randomWorlds(random: () => number): World[] {
  const size = 1 + Math.floor(random() * 80);
  const names = Array.from({ length: size }, () =>
    [
      pick(STEMS, random),
      pick(LINKS, random),
      pick(ENDS, random),
      pick(LINKS, random),
      pick(ENDS, random),
    ].join(''),
  );
  return asWorlds(names);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('railTags: readable captions', () => {
  it('keeps the fitting names of a crowded family and shortens the others by their ends', () => {
    expect(
      captions([
        'Ormir',
        'Ormires',
        'Ormires VII',
        'Ormires VIII',
        'Ormiré',
        'Ormir A',
        'Ormir B',
        'Ormir C',
      ]),
    ).toEqual(['Ormir', 'Ormires', 'Orm VII', 'Or VIII', 'Ormiré', 'Ormir A', 'Ormir B', 'Ormir C']);
  });

  it.each([
    ['a lone long name', ['Aldebaran'], ['Aldebar']],
    ['an early difference', ['Nova Alpha Station', 'Nova Beta Station'], ['Nova Al', 'Nova Be']],
    ['a middle word', ['Ormires Alpha VII', 'Ormires Beta VII'], ['O Alpha', 'Or Beta']],
    ['a late difference in one word', ['Aldebaran', 'Aldebarius'], ['Aldeban', 'Aldeius']],
    ['a hyphenated designation', ['Kepler-186e', 'Kepler-186f'], ['Ke-186e', 'Ke-186f']],
    ['Cyrillic words', ['Москва Альфа', 'Москва Бета'], ['М Альфа', 'Мо Бета']],
  ])('abbreviates %s', (_case, names, expected) => {
    expect(captions(names)).toEqual(expected);
  });

  it('never lets an abbreviation take the name of another world', () => {
    expect(captions(['Kepler Prime', 'Kepler'])[1]).toBe('Kepler');
  });
});

describe('railTags: look-alikes', () => {
  it('numbers names that differ only by case, accents or barred letters', () => {
    expect(captions(['Ormir', 'Ormir'])).toEqual(['Ormir', 'Ormir~2']);
    expect(captions(['Luna', 'Łuna'])).toEqual(['Luna', 'Łuna~2']);
    expect(new Set(captions(['Ormire', 'ORMIRE', 'Ormiré', 'Ormire\u0301']).map(onScreen)).size).toBe(4);
  });

  it('steps over a real name that looks like a numbered one', () => {
    expect(captions(['Ormir', 'Ormir', 'Ormir~2'])).toEqual(['Ormir', 'Ormir~3', 'Ormir~2']);
  });

  it('gives blank and invisible names a neutral placeholder', () => {
    expect(captions(['', ' \t\n', '\u202E\u200B', '\u3164', '\u200D'])).toEqual([
      '?',
      '?~2',
      '?~3',
      '?~4',
      '?~5',
    ]);
  });
});

describe('railTags: scripts and glyphs', () => {
  it('removes direction overrides and hidden joiners', () => {
    expect(captions(['\u202EOrmir\u202C'])).toEqual(['Ormir']);
    expect(new Set(captions(['Ormir', '\u202EOrmir\u202C', 'Or\u200Dmir']))).toEqual(
      new Set(['Ormir', 'Ormir~2', 'Ormir~3']),
    );
  });

  it('keeps right-to-left text in logical order and its meaningful joiners', () => {
    expect(captions(['ירושלים החדשה'])).toEqual(['ירושלים']);
    expect(captions(['می\u200Cخ'])).toEqual(['می\u200Cخ']);
  });

  it('budgets letters that widen in upper case', () => {
    expect(captions(['Groß'])).toEqual(['Groß']);
    expect(captions(['Straßen'])).toEqual(['Strasse']);
  });

  it.each([
    ['with Intl.Segmenter', true],
    ['without Intl.Segmenter', false],
  ])('keeps glyphs whole %s', (_case, supported) => {
    if (!supported) {
      vi.stubGlobal('Intl', Object.create(Intl, { Segmenter: { value: undefined } }));
    }
    expect(captions(['👩‍🚀👩‍🚀👩‍🚀'], 2)).toEqual(['👩‍🚀👩‍🚀']);
    expect(captions(['🇫🇷🇩🇪🇮🇹'], 2)).toEqual(['🇫🇷🇩🇪']);
    expect(captions(['x\u0323\u0301yz'], 2)).toEqual(['x\u0323\u0301y']);
  });
});

describe('railTags: properties', () => {
  it.each([
    ['with Intl.Segmenter', true],
    ['without Intl.Segmenter', false],
  ])('is distinct, bounded, clean and independent of input order %s', (_case, supported) => {
    if (!supported) {
      vi.stubGlobal('Intl', Object.create(Intl, { Segmenter: { value: undefined } }));
    }
    for (let seed = 1; seed <= 60; seed++) {
      const random = createRandom(seed);
      const worlds = randomWorlds(random);
      const limit = 4 + Math.floor(random() * 7);
      const tags = railTags(worlds, limit);
      expectSound(worlds, tags, limit);
      const again = railTags(shuffle(worlds, random), limit);
      expect([...again], `seed ${seed}`).toEqual([...tags]);
    }
  });

  it('resolves a repeated id the same way in any order', () => {
    const worlds: World[] = [
      { id: 'x', name: 'Vega' },
      { id: 'x', name: 'Altair' },
    ];
    expect([...railTags(worlds)]).toEqual([['x', 'Altair']]);
    expect([...railTags([...worlds].reverse())]).toEqual([['x', 'Altair']]);
  });

  it('does not modify its input', () => {
    const worlds = Object.freeze(asWorlds(['Ormires VII', 'Ormir']).map((world) => Object.freeze(world)));
    expect(() => railTags(worlds)).not.toThrow();
  });
});

describe('railTags: scale and limits', () => {
  it('keeps the numeral of 1000 numbered colonies', () => {
    const names = Array.from({ length: 1000 }, (_, index) => `Ormires Colony ${index + 1}`);
    const result = captions(names);
    expect(new Set(result.map(onScreen)).size).toBe(1000);
    result.forEach((caption, index) => {
      expect(caption.endsWith(` ${index + 1}`)).toBe(true);
      expect(caption.length).toBeLessThanOrEqual(7);
    });
  });

  it.each([
    ['identical names', () => 'Ormires'],
    [
      'names differing only in the middle',
      (index: number) => `Ormires${String(index).padStart(4, '0')}station`,
    ],
  ])('separates 1000 %s', (_case, nameOf) => {
    const worlds = asWorlds(Array.from({ length: 1000 }, (_, index) => nameOf(index)));
    expectSound(worlds, railTags(worlds), 7);
  });

  it('accepts an empty rail', () => {
    expect(railTags([]).size).toBe(0);
  });

  it.each([0, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects the limit %s', (limit) => {
    expect(() => railTags([], limit)).toThrow(RangeError);
  });

  it('reports a limit that cannot separate every world instead of repeating a caption', () => {
    expect(captions(['A', 'B'], 1)).toEqual(['A', 'B']);
    expect(() => captions(['A', 'A'], 1)).toThrow(RangeError);
  });
});
