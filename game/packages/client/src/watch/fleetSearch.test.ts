/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { describe, expect, it } from 'vitest';
import {
  MAX_QUERY_LENGTH,
  MAX_QUERY_TERMS,
  parseFleetSearch,
  runFleetSearch,
  type SearchRow,
} from './fleetSearch';

function ship(
  id: string,
  name: string,
  code: string,
  hull = '',
  port = '',
  status = '',
): SearchRow {
  return Object.freeze({ id, name, code, hull, port, status });
}

const ROSTER: readonly SearchRow[] = Object.freeze([
  ship('3f2a9c01', 'Le Redoutable', '7F3A', 'Sous-marin', 'Brest', 'À quai'),
  ship('b81d77e0', 'Aurore', 'A0', 'Croiseur', 'Saint-Malo', 'En patrouille'),
  ship('c4e09a12', 'Grande Aurore', 'A0F1', 'Cargo', 'Brest', 'Docked'),
  ship('d9005b3c', 'L\u2019Étoile du Nord', '007F', 'Frégate', 'Nouméa', 'En réparation'),
  ship('e1c2d3f4', 'Iron Duchess', '1B-7F', 'Destroyer', 'Port Royal', 'On patrol'),
  ship('f00dbabe', 'Cœur-de-Lion', 'C3', 'Frigate', 'Quai 7', 'Docked'),
]);

const ALL = ROSTER.map((row) => row.code);

function codes(query: string, rows: readonly SearchRow[] = ROSTER): string[] {
  return runFleetSearch(rows, query).map((row) => row.code);
}

describe('parseFleetSearch', () => {
  it('describes each term', () => {
    expect(parseFleetSearch('-quai:"Port Royal" #7F')).toEqual({
      terms: [
        {
          field: 'port',
          text: 'Port Royal',
          needle: 'port royal',
          negated: true,
          quoted: true,
          callsignOnly: false,
        },
        {
          field: 'any',
          text: '#7F',
          needle: '7f',
          negated: false,
          quoted: false,
          callsignOnly: true,
        },
      ],
      incomplete: false,
      truncated: false,
    });
  });

  it.each([
    ['port:x', 'port'],
    ['quai:x', 'port'],
    ['name:x', 'name'],
    ['nom:x', 'name'],
    ['id:x', 'code'],
    ['code:x', 'code'],
    ['hull:x', 'hull'],
    ['coque:x', 'hull'],
    ['status:x', 'status'],
    ['etat:x', 'status'],
    ['état:x', 'status'],
    ['E\u0301TAT:x', 'status'],
    ['PORT:x', 'port'],
  ])('recognises the field in %s', (query, field) => {
    expect(parseFleetSearch(query).terms).toMatchObject([{ field, needle: 'x' }]);
  });

  it.each([
    ['cargo:ice', 'cargo ice'],
    ['cargo:"deep ice"', 'cargo deep ice'],
    ['a:b:"c d"', 'a b c d'],
    [':brest', 'brest'],
    ['constructor:x', 'constructor x'],
    ['__proto__:x', 'proto x'],
  ])('keeps the unknown field in %s as one plain atom', (query, needle) => {
    expect(parseFleetSearch(query).terms).toMatchObject([{ field: 'any', needle }]);
  });

  it('treats a colon or a dash inside quotes as text', () => {
    expect(parseFleetSearch('"port:brest" "-7"').terms).toMatchObject([
      { field: 'any', needle: 'port brest', negated: false },
      { field: 'any', needle: '7', negated: false },
    ]);
  });

  it('keeps later colons in a known field value', () => {
    expect(parseFleetSearch('port:quai:"7 bis"').terms).toMatchObject([
      { field: 'port', needle: 'quai 7 bis' },
    ]);
  });

  it.each(['-', '--', 'port:', '-port:', '"', '""', 'port:"', '#', '0x', 'code:#'])(
    'reports %s as incomplete, with no term',
    (query) => {
      expect(parseFleetSearch(query)).toEqual({ terms: [], incomplete: true, truncated: false });
    },
  );

  it('uses the text of an open quote straight away', () => {
    const parsed = parseFleetSearch('"le redou');
    expect(parsed.incomplete).toBe(true);
    expect(parsed.terms).toMatchObject([{ needle: 'le redou', quoted: true }]);
  });

  it('does not call stray punctuation incomplete', () => {
    expect(parseFleetSearch('terre & mer')).toMatchObject({
      incomplete: false,
      terms: [{ needle: 'terre' }, { needle: 'mer' }],
    });
  });
});

describe('plain and field terms', () => {
  it.each<[string, string[]]>([
    // French, with and without accents, ligatures and hyphens
    ['étoile', ['007F']],
    ['etoile', ['007F']],
    ['ÉTOILE', ['007F']],
    ['e\u0301toile', ['007F']],
    ["l'étoile", ['007F']],
    ['l\u2019etoile', ['007F']],
    ['letoile', ['007F']],
    ['cœur', ['C3']],
    ['coeur-de-lion', ['C3']],
    ['COEUR LION', ['C3']],
    ['saint-malo', ['A0']],
    ['saint malo', ['A0']],
    ['saintmalo', ['A0']],
    ['noumea', ['007F']],
    ['frégate', ['007F']],
    ['coque:sous-marin', ['7F3A']],
    ['quai:brest', ['7F3A', 'A0F1']],
    ['état:réparation', ['007F']],
    ['etat:patrouille', ['A0']],
    ['nom:duchess', ['1B-7F']],
    ['quai:« Port Royal »', ['1B-7F']],
    ['quai:«\u00A0Port Royal\u202F»', ['1B-7F']],
    // English
    ['iron', ['1B-7F']],
    ['duchess iron', ['1B-7F']],
    ['frigate', ['C3']],
    ['port:brest', ['7F3A', 'A0F1']],
    ['port:"port royal"', ['1B-7F']],
    ['status:docked', ['A0F1', 'C3']],
    ['hull:destroyer', ['1B-7F']],
    ['port:brest status:docked', ['A0F1']],
    ['\u201Ciron duchess\u201D', ['1B-7F']],
    // Every term must match, and a quoted phrase must be contiguous
    ['iron brest', []],
    ['"duchess iron"', []],
    ['"port:brest"', []],
  ])('%s', (query, expected) => {
    expect(codes(query)).toEqual(expected);
  });

  it('finds an unknown colon as ordinary text', () => {
    const rows = [
      ship('1', 'Cargo: Deep Ice', 'AA'),
      ship('2', 'Deep Cargo', 'BB'),
      ship('3', 'Ice', 'CC'),
    ];
    expect(codes('cargo:"deep ice"', rows)).toEqual(['AA']);
    expect(codes('-cargo:"deep ice"', rows)).toEqual(['BB', 'CC']);
  });
});

describe('negative terms', () => {
  it.each<[string, string[]]>([
    ['aurore -grande', ['A0']],
    ['port:brest -status:docked', ['7F3A']],
    ['quai:brest -état:"à quai"', ['A0F1']],
    ['-brest -docked -saint-malo', ['007F', '1B-7F']],
    ['aurore \u2013grande', ['A0']],
    ['aurore \u2212grande', ['A0']],
    ['aurore --grande', ['A0']],
    ['-#7f', ['A0', 'A0F1', 'C3']],
  ])('%s', (query, expected) => {
    expect(codes(query)).toEqual(expected);
  });

  it.each(['aur', '7f', '#a0', 'port:brest', 'code:c', 'etat:"en "', '"le redou"', 'zzz'])(
    '%s and its negation split the roster exactly',
    (query) => {
      const kept = codes(query);
      const rest = codes(`-${query}`);
      expect([...kept, ...rest].sort()).toEqual([...ALL].sort());
    },
  );
});

describe('callsign lookup', () => {
  it.each<[string, string[]]>([
    ['7f3a', ['7F3A']],
    ['7f', ['7F3A', '007F', '1B-7F']],
    ['#7f', ['007F', '7F3A', '1B-7F']],
    ['0x7F', ['007F', '7F3A', '1B-7F']],
    ['code:#7f', ['007F', '7F3A', '1B-7F']],
    ['a0', ['A0', 'A0F1']],
    ['1b7f', ['1B-7F']],
    ['1b-7f', ['1B-7F']],
    ['0x1b7f', ['1B-7F']],
    ['c3', ['C3']],
  ])('%s', (query, expected) => {
    expect(codes(query)).toEqual(expected);
  });

  it('matches ids like short hashes without flooding plain searches', () => {
    expect(codes('3f2a')).toEqual(['7F3A']);
    expect(codes('3f2')).toEqual([]);
    expect(codes('id:3f2')).toEqual(['7F3A']);
    expect(codes('#3f2')).toEqual(['7F3A']);
    expect(codes('9c01')).toEqual([]);
    expect(codes('id:9c01')).toEqual(['7F3A']);
  });

  it('does not match a shared textual id prefix', () => {
    const rows = [ship('ship-1', 'Vega', 'AA'), ship('ship-2', 'Shipwright', 'BB')];
    expect(codes('ship', rows)).toEqual(['BB']);
    expect(codes('id:ship', rows)).toEqual(['AA', 'BB']);
  });

  it('looks only at callsigns when marked, and everywhere when quoted', () => {
    const rows = [ship('x1', 'Cafe', 'B1'), ship('x2', 'Vega', 'CAFE')];
    expect(codes('#cafe', rows)).toEqual(['CAFE']);
    expect(codes('"#cafe"', rows)).toEqual(['CAFE', 'B1']);
  });

  it('reads a marker without hexadecimal digits as text', () => {
    expect(codes('#aurore')).toEqual(['A0', 'A0F1']);
    expect(codes('quai:#7')).toEqual(['C3']);
  });
});

describe('ordering', () => {
  const rows = [
    ship('1', 'Grand Beef', '11'),
    ship('2', 'Beefeater', '22'),
    ship('3', 'Beef', '33'),
    ship('4', 'Vega', 'BEEF'),
    ship('5', 'Altair', 'BEEF9'),
    ship('6', 'Old Beef', '66'),
  ];

  it('puts exact callsign, exact name, prefixes, then partial matches', () => {
    expect(codes('beef', rows)).toEqual(['BEEF', '33', '22', 'BEEF9', '11', '66']);
  });

  it('keeps input order inside each group', () => {
    expect(codes('beef', [...rows].reverse())).toEqual(['BEEF', '33', 'BEEF9', '22', '66', '11']);
  });

  it('ranks unquoted words as a whole name', () => {
    const boras = [ship('1', 'Bora Bora Star', 'X1'), ship('2', 'Bora-Bora', 'X2')];
    expect(codes('bora bora', boras)).toEqual(['X2', 'X1']);
    expect(codes('"bora bora"', boras)).toEqual(['X2', 'X1']);
  });

  it.each(['aur brest', 'aur port:brest', 'aur port:est'])(
    'orders %s by ship rather than by port',
    (query) => {
      const docked = [
        ship('1', 'Grande Aurore', 'X1', '', 'Brest'),
        ship('2', 'Aurore', 'X2', '', 'Brest'),
      ];
      expect(codes(query, docked)).toEqual(['X2', 'X1']);
    },
  );

  it('orders by field prefix when only a filter is given', () => {
    const docked = [ship('1', 'A', 'X1', '', 'Ombre'), ship('2', 'B', 'X2', '', 'Brest')];
    expect(codes('port:bre', docked)).toEqual(['X2', 'X1']);
  });

  it('returns each id once, from its first row', () => {
    const first = ship('1', 'Vega', 'AA');
    const other = ship('1', 'Altair', 'BB');
    expect(runFleetSearch([first, first, other], '')).toEqual([first]);
    expect(runFleetSearch([first, first, other], 'vega vega')).toEqual([first]);
    expect(runFleetSearch([first, other], 'altair')).toEqual([]);
  });

  it('returns the original row objects and sees edits made in place', () => {
    const row = { id: '1', name: 'Vega', code: 'AA', hull: '', port: '', status: '' };
    expect(runFleetSearch([row], 'vega')[0]).toBe(row);
    row.name = 'Altair';
    expect(runFleetSearch([row], 'vega')).toEqual([]);
    expect(runFleetSearch([row], 'altair')).toEqual([row]);
  });
});

describe('typing in progress', () => {
  it.each(['', '   ', '-', 'port:', '-port:', '"', '""', '-"', 'quai:«', '#', '0x', 'port:#'])(
    'shows the whole roster for "%s"',
    (query) => {
      expect(codes(query)).toEqual(ALL);
    },
  );

  it.each(['aurore -', 'aurore port:', 'aurore "', 'aurore -etat:"'])(
    'keeps the current results for %s',
    (query) => {
      expect(codes(query)).toEqual(['A0', 'A0F1']);
    },
  );

  it.each([
    'aurore -port:"saint-malo" status:docked',
    'quai:« Port Royal » -état:réparation #7f',
    '"l\u2019étoile du nord" code:0x007F',
  ])('accepts every intermediate state of %s', (query) => {
    for (let length = 0; length <= query.length; length += 1) {
      const found = runFleetSearch(ROSTER, query.slice(0, length));
      expect(new Set(found).size).toBe(found.length);
      expect(found.every((row) => ROSTER.includes(row))).toBe(true);
    }
  });
});

describe('rare punctuation', () => {
  it.each(['.*', '[', '\\', '(?:', '$^', '\u{1F680}', '\uD83D', '\u200B', '…'])(
    'ignores %j, which holds no letter or digit',
    (query) => {
      expect(codes(query)).toEqual(ALL);
    },
  );

  it('never treats input as a pattern', () => {
    expect(codes('aur.re')).toEqual([]);
    expect(codes('aurore|iron')).toEqual([]);
  });

  it.each([
    ['saint\u2011malo', 'A0'],
    ['noum\u00ADéa', '007F'],
    ['\u200Eport:noum\u200Béa', '007F'],
    ['\uFF29\uFF52\uFF4F\uFF4E', '1B-7F'],
    ['iron\u00A0duchess', '1B-7F'],
    ['iron\tduchess\n', '1B-7F'],
  ])('reads %j', (query, expected) => {
    expect(codes(query)).toEqual([expected]);
  });

  it('ignores decoration in ship names', () => {
    const rows = [
      ship('1', '\u2605 Vega \u2605', 'AA'),
      ship('2', 'Vega \u2163', 'BB'),
      ship('3', 'Straße', 'CC'),
    ];
    expect(codes('vega', rows)).toEqual(['AA', 'BB']);
    expect(codes('iv', rows)).toEqual(['BB']);
    expect(codes('strasse', rows)).toEqual(['CC']);
  });
});

describe('limits', () => {
  it('caps the number of terms', () => {
    const parsed = parseFleetSearch('a '.repeat(50_000));
    expect(parsed.terms).toHaveLength(MAX_QUERY_TERMS);
    expect(parsed.truncated).toBe(true);
  });

  it('caps one enormous word but still filters with it', () => {
    const query = 'x'.repeat(1_000_000);
    const parsed = parseFleetSearch(query);
    expect(parsed.terms).toHaveLength(1);
    expect(parsed.terms[0]?.needle).toHaveLength(MAX_QUERY_LENGTH);
    expect(parsed.truncated).toBe(true);
    expect(codes(query)).toEqual([]);
  });

  it('drops a term cut in half instead of changing its meaning', () => {
    const query = `${'aurore'.padEnd(MAX_QUERY_LENGTH - 2)}-aurore`;
    expect(parseFleetSearch(query)).toMatchObject({
      terms: [{ needle: 'aurore', negated: false }],
      truncated: true,
    });
    expect(codes(query)).toEqual(['A0', 'A0F1']);
  });

  it('keeps a word that ends exactly at the limit', () => {
    const query = `${'aurore'.padEnd(MAX_QUERY_LENGTH - 6)}grande ignored`;
    expect(parseFleetSearch(query).terms).toMatchObject([
      { needle: 'aurore' },
      { needle: 'grande' },
    ]);
  });

  it('does not count surrounding spaces', () => {
    const padding = ' '.repeat(10_000);
    expect(parseFleetSearch(`${padding}aurore${padding}`)).toMatchObject({
      terms: [{ needle: 'aurore' }],
      truncated: false,
    });
  });

  it('survives repetitive text on a large roster, with stable results', { timeout: 10_000 }, () => {
    const rows = Array.from({ length: 2_000 }, (_, index) =>
      ship(`id-${index}`, 'a'.repeat(500), String(index), 'a '.repeat(250)),
    );
    const hostile = [
      `b${'a'.repeat(200)}`,
      `${'a'.repeat(200)}b`,
      '"'.repeat(5_000),
      '-'.repeat(5_000),
      'port:'.repeat(5_000),
      `(${'a+'.repeat(100)})+$`,
    ];
    for (const query of hostile) {
      expect(runFleetSearch(rows, query)).toEqual(runFleetSearch(rows, query));
    }
    expect(runFleetSearch(rows, 'a'.repeat(200))).toHaveLength(rows.length);
  });
});
