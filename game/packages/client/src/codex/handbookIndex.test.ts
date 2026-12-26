/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { describe, expect, it } from 'vitest';

import {
  MAX_EXCERPT_LENGTH,
  MAX_QUERY_LENGTH,
  rankEntries,
  type HandbookEntry,
  type HandbookResult,
  type HighlightedText,
} from './handbookIndex';

function en(id: string, title: string, body = '', terms?: readonly string[]): HandbookEntry {
  return { id, en: terms === undefined ? { title, body } : { title, body, terms } };
}

function fr(id: string, title: string, body = '', terms?: readonly string[]): HandbookEntry {
  return {
    id,
    en: { title: 'Untranslated', body: '' },
    fr: terms === undefined ? { title, body } : { title, body, terms },
  };
}

function ids(results: readonly HandbookResult[]): string[] {
  return results.map((result) => result.id);
}

function marked(value: HighlightedText | undefined): string[] {
  return (value?.highlights ?? []).map(({ start, end }) => value?.text.slice(start, end) ?? '');
}

describe('ranking', () => {
  it('orders title, term, prefix, then content', () => {
    const results = rankEntries(
      [
        en('content', 'Harbour', 'Ships dock here.'),
        en('prefix', 'Docking port'),
        en('term', 'Berth', '', ['dock']),
        en('title', 'Dock'),
      ],
      'dock',
      'en',
    );
    expect(results.map(({ id, match }) => [id, match])).toEqual([
      ['title', 'title'],
      ['term', 'term'],
      ['prefix', 'prefix'],
      ['content', 'content'],
    ]);
  });

  it('places a title opening with the query before one containing it', () => {
    const entries = [en('inside', 'Main engine'), en('opening', 'Engine room')];
    expect(ids(rankEntries(entries, 'eng', 'en'))).toEqual(['opening', 'inside']);
  });

  it('requires every term, across all fields', () => {
    const entries = [
      en('both', 'Oxygen', 'Close the valve.'),
      en('one', 'Oxygen', 'Breathe normally.'),
    ];
    expect(ids(rankEntries(entries, 'valve oxygen', 'en'))).toEqual(['both']);
  });

  it('keeps the input order of ties and is repeatable', () => {
    const entries = [en('b', 'Airlock'), en('a', 'Airlock'), en('c', 'Airlock')];
    const first = rankEntries(entries, 'airlock', 'en');
    expect(ids(first)).toEqual(['b', 'a', 'c']);
    expect(rankEntries(entries, 'airlock', 'en')).toEqual(first);
  });

  it('uses typed accents only to separate otherwise equal results', () => {
    const entries = [fr('coast', 'Côte'), fr('side', 'Côté')];
    expect(ids(rankEntries(entries, 'côté', 'fr'))).toEqual(['side', 'coast']);
    expect(ids(rankEntries(entries, 'cote', 'fr'))).toEqual(['coast', 'side']);
  });

  it('reports the supplied terms that matched', () => {
    const [result] = rankEntries([en('air', 'Breathing', '', ['air', 'O₂'])], 'o2', 'en');
    expect(result?.match).toBe('term');
    expect(result?.matchedTerms).toEqual([{ text: 'O₂', highlights: [{ start: 0, end: 2 }] }]);
  });
});

describe('short names and numbers', () => {
  const resources = [
    en('hydrogen', 'Hydrogen', 'Stored as H₂.'),
    en('water', 'Water', 'H₂O is drinkable.'),
    en('oxygen', 'Oxygen', 'Stored as O₂.'),
    en('carbon', 'Carbon dioxide', 'Scrub CO₂ often.'),
  ];

  it.each([
    ['H2', 'hydrogen', 'H₂'],
    ['H₂', 'hydrogen', 'H₂'],
    ['h2o', 'water', 'H₂O'],
    ['O2', 'oxygen', 'O₂'],
    ['CO2', 'carbon', 'CO₂'],
  ])('finds only the resource named %s', (query, id, text) => {
    const results = rankEntries(resources, query, 'en');
    expect(ids(results)).toEqual([id]);
    expect(marked(results[0]?.excerpt)).toEqual([text]);
  });

  it('does not expand short words inside body text', () => {
    const entries = [
      fr('beam', 'Tir', 'Un laser chauffe.'),
      fr('hull', 'Structure', 'Inspectez la coque.'),
    ];
    expect(ids(rankEntries(entries, 'la', 'fr'))).toEqual(['hull']);
  });

  it('does not fuse separate numbers', () => {
    const entries = [en('range', 'Bays 1-2'), en('half', 'Load ½'), en('mix', 'H₂-O₂ burner')];
    expect(rankEntries(entries, '12', 'en')).toEqual([]);
    expect(rankEntries(entries, 'H2O2', 'en')).toEqual([]);
    expect(ids(rankEntries(entries, 'H2-O2', 'en'))).toEqual(['mix']);
  });

  it('treats MK-2 and MK2 as the same name', () => {
    expect(ids(rankEntries([en('a', 'MK-2')], 'mk2', 'en'))).toEqual(['a']);
    expect(ids(rankEntries([en('a', 'MK2')], 'mk-2', 'en'))).toEqual(['a']);
  });
});

describe('French and English typography', () => {
  it('ignores accents in composed and decomposed text', () => {
    for (const title of ['Réserve', 'Re\u0301serve']) {
      const [result] = rankEntries([fr('r', title)], 'RESERVE', 'fr');
      expect(result?.match).toBe('title');
      expect(marked(result?.title)).toEqual([title]);
    }
  });

  it('never splits a combining sequence or a ligature', () => {
    const cases = [
      ['Re\u0301serve', 're', 'Re\u0301'],
      ['Cœur du réacteur', 'co', 'Cœ'],
      ['Cœur du réacteur', 'coeur', 'Cœur'],
      ['Con\uFB01guration', 'conf', 'Con\uFB01'],
    ] as const;
    for (const [title, query, expected] of cases) {
      const [result] = rankEntries([fr('x', title)], query, 'fr');
      expect(marked(result?.title)).toEqual([expected]);
    }
  });

  it('finds oe when œ is typed', () => {
    expect(ids(rankEntries([fr('x', 'Manoeuvre')], 'manœuvre', 'fr'))).toEqual(['x']);
  });

  it.each(["l'oxygène", 'l’oxygene', "d'oxygène", 'oxygène', "jusqu'oxygène"])(
    'sets elided words aside in %s',
    (query) => {
      const [result] = rankEntries([fr('x', 'L’oxygène')], query, 'fr');
      expect(result?.match).toBe('title');
      expect(marked(result?.title)).toEqual(['oxygène']);
    },
  );

  it('handles elision inside a compound', () => {
    const entries = [fr('crew', 'Main-d’œuvre')];
    const [spaced] = rankEntries(entries, "main d'oeuvre", 'fr');
    expect(spaced?.match).toBe('title');
    expect(marked(spaced?.title)).toEqual(['Main', 'œuvre']);

    const [hyphenated] = rankEntries(entries, "main\u2011d'œuvre", 'fr');
    expect(marked(hyphenated?.title)).toEqual(['Main-d’œuvre']);
  });

  it('keeps words that merely contain an apostrophe', () => {
    const entries = [fr('today', 'Aujourd’hui')];
    for (const query of ["aujourd'hui", 'aujourdhui']) {
      expect(marked(rankEntries(entries, query, 'fr')[0]?.title)).toEqual(['Aujourd’hui']);
    }
  });

  it('accepts possessives with or without the apostrophe', () => {
    const entries = [en('log', 'Captain’s log')];
    for (const query of ["captain's", 'captains', 'captain']) {
      expect(ids(rankEntries(entries, query, 'en'))).toEqual(['log']);
    }
  });

  it.each(['re-entry', 're\u2010entry', 're\u2011entry', 're\u2013entry', 'reentry', 're entry'])(
    'normalizes hyphens in %s',
    (query) => {
      expect(rankEntries([en('x', 'Re-entry')], query, 'en')[0]?.match).toBe('title');
    },
  );

  it('sees through soft hyphens', () => {
    const [result] = rankEntries([en('x', 'Hyper\u00ADdrive')], 'hyperdrive', 'en');
    expect(marked(result?.title)).toEqual(['Hyper\u00ADdrive']);
  });

  it('ignores French spacing before punctuation', () => {
    const [result] = rankEntries([fr('x', 'Alerte\u202F: oxygène')], 'alerte : oxygene', 'fr');
    expect(result?.match).toBe('title');
  });

  it.each(['EVA', 'E.V.A.', 'e.v.a', "l'EVA"])('unifies the acronym %s', (query) => {
    const results = rankEntries([fr('dots', 'E.V.A.'), fr('plain', 'EVA')], query, 'fr');
    expect(results.map(({ id, match }) => [id, match])).toEqual([
      ['dots', 'title'],
      ['plain', 'title'],
    ]);
    expect(marked(results[0]?.title)).toEqual(['E.V.A']);
  });
});

describe('language selection', () => {
  it('reports translated and fallback entries, translated first on ties', () => {
    const entries: HandbookEntry[] = [
      { id: 'fallback', en: { title: 'Navigation', body: 'Plot a course.' } },
      {
        id: 'translated',
        en: { title: 'Navigation', body: 'Set a heading.' },
        fr: { title: 'Navigation', body: 'Tracer une route.' },
      },
    ];
    const summary = rankEntries(entries, 'navigation', 'fr').map(
      ({ id, language, fallback, excerpt }) => [id, language, fallback, excerpt.text],
    );
    expect(summary).toEqual([
      ['translated', 'fr', false, 'Tracer une route.'],
      ['fallback', 'en', true, 'Plot a course.'],
    ]);
    expect(rankEntries(entries, 'navigation', 'en').every((r) => !r.fallback)).toBe(true);
  });

  it('searches only the language it shows', () => {
    const entry: HandbookEntry = {
      id: 'fuel',
      en: { title: 'Fuel', body: '' },
      fr: { title: 'Carburant', body: '' },
    };
    expect(rankEntries([entry], 'fuel', 'fr')).toEqual([]);
    expect(rankEntries([entry], 'carburant', 'en')).toEqual([]);
  });

  it('falls back when the French title is blank', () => {
    const entry: HandbookEntry = {
      id: 'x',
      en: { title: 'Beacon', body: '' },
      fr: { title: ' ', body: 'Beacon' },
    };
    expect(rankEntries([entry], 'beacon', 'fr')[0]).toMatchObject({
      language: 'en',
      fallback: true,
      title: { text: 'Beacon' },
    });
  });
});

describe('excerpts', () => {
  it('returns an exact, bounded slice with convertible highlights', () => {
    const body = `${'Contrôle de routine. '.repeat(30)}Fermez la vanne d’oxygène.${' Puis attendez.'.repeat(30)}`;
    const excerpt = rankEntries([fr('x', 'Procédure', body)], 'oxygene', 'fr')[0]?.excerpt;
    expect(excerpt).toBeDefined();
    if (excerpt === undefined) return;

    expect(excerpt.text.length).toBeLessThanOrEqual(MAX_EXCERPT_LENGTH);
    expect(body.slice(excerpt.sourceStart, excerpt.sourceEnd)).toBe(excerpt.text);
    expect(excerpt.truncatedStart).toBe(true);
    expect(excerpt.truncatedEnd).toBe(true);
    expect(marked(excerpt)).toEqual(['oxygène']);
    const span = excerpt.highlights[0];
    const offset = excerpt.sourceStart + (span?.start ?? 0);
    expect(offset).toBe(body.indexOf('oxygène'));
  });

  it('prefers the passage showing the most query words', () => {
    const body = `Oxygen matters. ${'Filler text. '.repeat(30)}Open the oxygen valve.`;
    const excerpt = rankEntries([en('x', 'Guide', body)], 'oxygen valve', 'en')[0]?.excerpt;
    expect(marked(excerpt)).toEqual(['oxygen', 'valve']);
  });

  it('cuts unbroken text on grapheme boundaries', () => {
    const astronaut = '\u{1F469}\u200D\u{1F680}';
    const body = `${astronaut.repeat(60)}-oxygène-${astronaut.repeat(60)}`;
    const excerpt = rankEntries([fr('x', 'Équipage', body)], 'oxygene', 'fr')[0]?.excerpt;
    const segmenter = new Intl.Segmenter('fr', { granularity: 'grapheme' });
    const starts = new Set([...segmenter.segment(body)].map(({ index }) => index));
    expect(starts.has(excerpt?.sourceStart ?? -1)).toBe(true);
    expect(starts.has(excerpt?.sourceEnd ?? -1)).toBe(true);
    expect(marked(excerpt)).toEqual(['oxygène']);
  });

  it('shows the opening of the body when only the title matches', () => {
    const excerpt = rankEntries([en('x', 'Radar', '  Scan the sector.')], 'radar', 'en')[0]?.excerpt;
    expect(excerpt).toMatchObject({
      text: 'Scan the sector.',
      highlights: [],
      sourceStart: 2,
      truncatedStart: false,
      truncatedEnd: false,
    });
  });
});

describe('safety', () => {
  const entries = [en('x', 'Oxygen valve', 'Turn clockwise.')];

  it.each(['', '   ', '.*', '(', '[', '\\', '^$', '|', '***', '\uD800', '\u0301', '\u{1F680}'])(
    'returns nothing for the wordless query %j',
    (query) => {
      expect(rankEntries(entries, query, 'en')).toEqual([]);
    },
  );

  it('reads operators as punctuation', () => {
    expect(ids(rankEntries(entries, '"oxygen" +valve', 'en'))).toEqual(['x']);
    expect(ids(rankEntries(entries, 'oxygen -valve', 'en'))).toEqual(['x']);
    expect(rankEntries(entries, 'oxygen|radar', 'en')).toEqual([]);
    expect(rankEntries(entries, '(o+)+$ __proto__', 'en')).toEqual([]);
  });

  it('refuses overlong queries instead of dropping terms', () => {
    const longest = 'oxygen '.repeat(100).slice(0, MAX_QUERY_LENGTH - 4).trim();
    expect(longest.length).toBeLessThanOrEqual(MAX_QUERY_LENGTH);
    expect(rankEntries(entries, 'oxygen '.repeat(100), 'en')).toEqual([]);
    expect(ids(rankEntries(entries, longest, 'en'))).toEqual(['x']);
  });

  it('returns markup as unmodified text', () => {
    const title = '<b>Oxygen</b> & co';
    const [result] = rankEntries([en('x', title)], 'oxygen', 'en');
    expect(result?.title.text).toBe(title);
    expect(marked(result?.title)).toEqual(['Oxygen']);
  });

  it('accepts frozen input and never serves text that was since replaced', () => {
    const frozen = Object.freeze([Object.freeze(en('x', 'Beacon'))]);
    expect(ids(rankEntries(frozen, 'beacon', 'en'))).toEqual(['x']);

    const text = { title: 'Beacon', body: 'Old words.' };
    const entry: HandbookEntry = { id: 'x', en: text };
    expect(rankEntries([entry], 'beacon', 'en')[0]?.excerpt.text).toBe('Old words.');
    text.body = 'New words.';
    expect(rankEntries([entry], 'beacon', 'en')[0]?.excerpt.text).toBe('New words.');
    expect(rankEntries([entry], 'old', 'en')).toEqual([]);
  });

  it('returns nothing for an empty handbook', () => {
    expect(rankEntries([], 'oxygen', 'fr')).toEqual([]);
  });
});
