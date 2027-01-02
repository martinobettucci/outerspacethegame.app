/** @verifies docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  HandbookMatches,
  MAX_ROWS,
  currentIndex,
  domKey,
  enterList,
  indexLetter,
  initialCursor,
  keyTarget,
  leaveList,
  markText,
  moveTo,
  receiveRows,
} from './HandbookMatches';
import type { HandbookLang, HandbookMatchRow, HandbookSpan, MatchCursor } from './HandbookMatches';

const row = (id: string, extra: Partial<HandbookMatchRow> = {}): HandbookMatchRow => ({
  id,
  title: `Page ${id}`,
  text: `Text of ${id}`,
  spans: [],
  ...extra,
});

const rowsOf = (ids: string): readonly HandbookMatchRow[] => [...ids].map((id) => row(id));

const render = (rows: readonly HandbookMatchRow[], lang: HandbookLang = 'en'): string =>
  renderToStaticMarkup(<HandbookMatches rows={rows} lang={lang} onOpen={() => undefined} />);

const count = (html: string, pattern: RegExp): number => [...html.matchAll(pattern)].length;

const marked = (text: string, spans: readonly HandbookSpan[]): readonly string[] =>
  markText(text, spans)
    .filter((piece) => piece.marked)
    .map((piece) => piece.text);

const joined = (text: string, spans: readonly HandbookSpan[]): string =>
  markText(text, spans)
    .map((piece) => piece.text)
    .join('');

describe('markText', () => {
  it('drops invalid spans, clamps, sorts and merges the others', () => {
    const text = 'Hull pressure';
    const spans: readonly HandbookSpan[] = Object.freeze([
      { start: 5, end: 13 },
      { start: 0, end: 2 },
      { start: 1, end: 4 },
      { start: 4, end: 4 },
      { start: 9, end: 3 },
      { start: Number.NaN, end: 5 },
      { start: 3.5, end: 5 },
      { start: 0, end: Number.POSITIVE_INFINITY },
      { start: -5, end: 1 },
      { start: 12, end: 99 },
      { start: 40, end: 50 },
    ]);
    expect(markText(text, spans)).toEqual([
      { start: 0, text: 'Hull', marked: true },
      { start: 4, text: ' ', marked: false },
      { start: 5, text: 'pressure', marked: true },
    ]);
  });

  it('merges touching spans into one highlight', () => {
    expect(
      marked('airlock', [
        { start: 0, end: 3 },
        { start: 3, end: 7 },
      ]),
    ).toEqual(['airlock']);
  });

  it('handles empty text and no spans', () => {
    expect(markText('', [{ start: 0, end: 4 }])).toEqual([]);
    expect(markText('Dock', [])).toEqual([{ start: 0, text: 'Dock', marked: false }]);
  });

  it('keeps a combining accent with its letter, from either side', () => {
    const text = 'cafe\u0301 chaud';
    expect(marked(text, [{ start: 0, end: 4 }])).toEqual(['cafe\u0301']);
    expect(marked(text, [{ start: 4, end: 5 }])).toEqual(['e\u0301']);
    expect(joined(text, [{ start: 4, end: 5 }])).toBe(text);
  });

  it('never cuts a surrogate pair or a joined emoji', () => {
    const astronaut = '\u{1F469}\u200D\u{1F680}';
    const text = `${astronaut} pilot`;
    expect(marked(text, [{ start: 0, end: 1 }])).toEqual([astronaut]);
    expect(marked(text, [{ start: 3, end: 4 }])).toEqual([astronaut]);
    expect(joined(text, [{ start: 3, end: 4 }])).toBe(text);
  });
});

describe('index letters and DOM ids', () => {
  it('takes the first letter or digit, accents included', () => {
    expect(indexLetter('  «écoutille»')).toBe('É');
    expect(indexLetter('e\u0301nergie')).toBe('É');
    expect(indexLetter('3 moteurs')).toBe('3');
    expect(indexLetter('…')).toBe('•');
  });

  it('encodes ids without whitespace or collisions', () => {
    expect(domKey('hull-1')).toBe('hull-1');
    expect(domKey('a b')).toBe('a_20_b');
    expect(domKey('a_20_b')).not.toBe(domKey('a b'));
    expect(domKey('\ud800')).toBe('_d800_');
  });
});

describe('keyboard plan', () => {
  it.each([
    ['ArrowDown', 3, 4],
    ['ArrowDown', 11, 11],
    ['ArrowUp', 3, 2],
    ['ArrowUp', 0, 0],
    ['PageDown', 3, 8],
    ['PageDown', 9, 11],
    ['PageUp', 8, 3],
    ['PageUp', 2, 0],
    ['Home', 7, 0],
    ['End', 2, 11],
  ] as const)('%s from row %i leads to row %i', (key, from, to) => {
    expect(keyTarget(key, from, 12)).toBe(to);
  });

  it.each(['Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'a', ' '])(
    'leaves %j to the browser and the host',
    (key) => {
      expect(keyTarget(key, 3, 12)).toBeNull();
    },
  );

  it('does nothing in an empty list', () => {
    expect(keyTarget('ArrowDown', -1, 0)).toBeNull();
  });
});

describe('cursor through asynchronous filtering', () => {
  const readingB = (): MatchCursor =>
    moveTo(enterList(initialCursor(rowsOf('abcd')), false), 'b', true);

  it('follows the first row until the list is visited', () => {
    const next = receiveRows(initialCursor(rowsOf('abcd')), rowsOf('dcba'));
    expect(next.currentId).toBeNull();
    expect(currentIndex(next)).toBe(0);
    expect(enterList(next, false).currentId).toBe('d');
  });

  it('keeps the current row wherever it moves', () => {
    const before = readingB();
    const next = receiveRows(before, rowsOf('dcab'));
    expect(next.currentId).toBe('b');
    expect(currentIndex(next)).toBe(3);
    expect(next.departed).toBeNull();
    expect(next.reveal).toBe(before.reveal + 1);
  });

  it('does not scroll when an equal result set arrives', () => {
    const before = readingB();
    expect(receiveRows(before, rowsOf('abcd')).reveal).toBe(before.reveal);
  });

  it.each([
    ['the next survivor', 'acd', 'c'],
    ['a further survivor', 'ad', 'd'],
    ['the previous survivor', 'a', 'a'],
    ['the first new row', 'xy', 'x'],
  ])('replaces a vanished row by %s', (_name, ids, expected) => {
    const next = receiveRows(readingB(), rowsOf(ids));
    expect(next.currentId).toBe(expected);
    expect(next.departed).toEqual({ id: 'b', title: 'Page b' });
    expect(next.focused).toBe(true);
  });

  it('returns to the lost row after a transient empty result', () => {
    const emptied = receiveRows(readingB(), []);
    expect(emptied.currentId).toBeNull();
    expect(emptied.focused).toBe(true);
    expect(currentIndex(emptied)).toBe(-1);

    const restored = receiveRows(emptied, rowsOf('ab'));
    expect(restored.currentId).toBe('b');
    expect(restored.departed).toBeNull();

    const other = receiveRows(emptied, rowsOf('cd'));
    expect(other.currentId).toBe('c');
    expect(other.departed?.id).toBe('b');
  });

  it('restarts silently from the top when nobody is in the list', () => {
    const next = receiveRows(leaveList(readingB()), rowsOf('cd'));
    expect(next.currentId).toBeNull();
    expect(next.departed).toBeNull();
    expect(next.focused).toBe(false);
  });

  it('does not scroll on pointer focus or on a pointer choice', () => {
    const start = initialCursor(rowsOf('abcd'));
    const focused = enterList(start, true);
    expect(focused.reveal).toBe(start.reveal);
    expect(moveTo(focused, 'd', false).reveal).toBe(start.reveal);
  });

  it('lists each id once and at most MAX_ROWS rows', () => {
    const many = Array.from({ length: MAX_ROWS + 3 }, (_, i) => row(`p${i}`));
    const cursor = initialCursor([row('p0', { title: 'First' }), ...many]);
    expect(cursor.entries).toHaveLength(MAX_ROWS);
    expect(cursor.entries[0]?.title).toBe('First');
    expect(cursor.omitted).toBe(3);
  });
});

describe('server markup', () => {
  it('is deterministic and does not open anything', () => {
    const onOpen = vi.fn();
    const rows = rowsOf('abc');
    const once = renderToStaticMarkup(<HandbookMatches rows={rows} lang="en" onOpen={onOpen} />);
    const twice = renderToStaticMarkup(<HandbookMatches rows={rows} lang="en" onOpen={onOpen} />);
    expect(once).toBe(twice);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('exposes one tab stop, one selected option and one marker', () => {
    const html = render(rowsOf('abc'));
    expect(count(html, /role="listbox"/g)).toBe(1);
    expect(count(html, /role="option"/g)).toBe(3);
    expect(count(html, /tabindex="0"/gi)).toBe(1);
    expect(count(html, /aria-selected="true"/g)).toBe(1);
    expect(count(html, /class="hbm-marker"/g)).toBe(1);
    expect(html).not.toMatch(/autofocus/i);

    const active = /aria-activedescendant="([^"]+)"/.exec(html)?.[1];
    expect(active).toBeDefined();
    expect(html).toContain(`id="${active}"`);
  });

  it('escapes hostile titles, texts and ids', () => {
    const html = render([
      row('"><script>alert(0)</script> x', {
        title: '<img src=x onerror=alert(1)>',
        text: '<script>alert(2)</script> & "quoted"',
        spans: [{ start: 0, end: 8 }],
      }),
    ]);
    expect(html).not.toMatch(/<script|<img/i);
    expect(html).toContain('<mark class="hbm__mark">&lt;script&gt;</mark>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    for (const [, id] of html.matchAll(/ id="([^"]*)"/g)) expect(id).toMatch(/^\S+$/);
  });

  it('drops the listbox role and the tab stop when nothing matches', () => {
    const html = render([]);
    expect(html).toContain('role="group"');
    expect(html).toMatch(/tabindex="-1"/i);
    expect(html).not.toMatch(/role="listbox"|aria-activedescendant/);
    expect(html).toContain('No matching page');
  });

  it('speaks both languages', () => {
    const en = render(rowsOf('a'), 'en');
    expect(en).toContain('Pages found');
    expect(en).toContain('Enter to open it');
    const fr = render(rowsOf('a'), 'fr');
    expect(fr).toContain('Pages trouvées');
    expect(fr).toContain('Tab pour quitter la liste');
    expect(render([], 'fr')).toContain('Aucune page correspondante');
  });

  it('labels a fallback page and declares the language of its content', () => {
    const rows = [row('a', { fallback: true })];
    const fr = render(rows, 'fr');
    expect(fr).toContain('En anglais');
    expect(count(fr, /lang="en"/g)).toBe(2);
    const en = render(rows, 'en');
    expect(en).toContain('In French');
    expect(count(en, /lang="fr"/g)).toBe(2);
    expect(render(rowsOf('a'), 'fr')).not.toContain('lang="en"');
  });

  it('says how many pages are left out', () => {
    const rows = Array.from({ length: MAX_ROWS + 1 }, (_, i) => row(`p${i}`));
    const html = render(rows);
    expect(count(html, /role="option"/g)).toBe(MAX_ROWS);
    expect(html).toContain('1 more page is not shown.');
    expect(render([...rows, row('extra')], 'fr')).toContain('2 autres pages ne sont pas affichées.');
  });
});
