/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { describe, expect, it } from 'vitest';
import {
  fold,
  indexCommands,
  isCurrent,
  moveCursor,
  readKey,
  resolveCursor,
  searchCommands,
  speakChord,
  splitChord,
} from './commandIndex';
import type { CommandItem, FieldState, KeyStroke } from './commandIndex';

const ITEMS: readonly CommandItem[] = [
  { id: 'map', key: 'M', title: 'Carte stellaire', hint: 'Ouvrir la carte' },
  { id: 'fleet', key: 'Ctrl+F', title: 'Flotte', hint: 'Équipages et vaisseaux' },
  {
    id: 'core',
    key: 'Esc',
    title: 'Cœur du réacteur',
    hint: 'Température',
    disabled: true,
  },
  { id: 'zoom', key: '↑', title: 'Zoom avant', hint: 'Rapprocher la caméra' },
];

const ENTRIES = indexCommands(ITEMS);
const find = (query: string): string[] => searchCommands(ENTRIES, query).map((entry) => entry.item.id);

describe('fold', () => {
  it('ignores case and accents, composed or not', () => {
    expect(fold('ÉLÉVATION')).toBe('elevation');
    expect(fold('é'.normalize('NFD'))).toBe(fold('é'.normalize('NFC')));
  });

  it('expands ligatures and unifies apostrophes, spaces and widths', () => {
    expect(fold('Œuvre')).toBe('oeuvre');
    expect(fold('Straße')).toBe('strasse');
    expect(fold('  L’écran\u00a0! ')).toBe("l'ecran !");
    expect(fold('ＭＡＰ')).toBe('map');
  });

  it('treats both lowercase sigmas alike', () => {
    expect(fold('ΟΔΟΣ')).toBe(fold('οδοσ'));
  });

  it('keeps marks that distinguish letters', () => {
    expect(fold('が')).not.toBe(fold('か'));
  });

  it('keeps a standalone accent key', () => {
    expect(fold('¨')).toBe('¨');
    expect(fold('   ')).toBe('');
  });
});

describe('splitChord', () => {
  it.each([
    ['M', ['M']],
    ['Ctrl+K', ['Ctrl', 'K']],
    ['Ctrl + Shift + K', ['Ctrl', 'Shift', 'K']],
    ['+', ['+']],
    ['Ctrl++', ['Ctrl', '+']],
    ['Ctrl + +', ['Ctrl', '+']],
    ['Num+', ['Num', '+']],
    [' ', ['␣']],
    ['', []],
  ])('splits %j', (key, caps) => {
    expect(splitChord(key)).toEqual(caps);
  });
});

describe('speakChord', () => {
  it('names symbols in the requested language', () => {
    expect(speakChord(['Ctrl', '↑'], 'en')).toBe('control up arrow');
    expect(speakChord(['Ctrl', '↑'], 'fr')).toBe('contrôle flèche haut');
  });

  it('names symbols sharing one cap and leaves other labels alone', () => {
    expect(speakChord(['↑/↓'], 'en')).toBe('up arrow/down arrow');
    expect(speakChord(['F12'], 'fr')).toBe('F12');
    expect(speakChord(['constructor'], 'en')).toBe('constructor');
  });
});

describe('searchCommands', () => {
  it('returns everything in order for a blank query', () => {
    expect(find('')).toEqual(['map', 'fleet', 'core', 'zoom']);
    expect(find('  \u00a0 ')).toEqual(['map', 'fleet', 'core', 'zoom']);
  });

  it('finds accented text from plain letters, and the reverse', () => {
    expect(find('equipages')).toEqual(['fleet']);
    expect(find('COEUR')).toEqual(['core']);
    expect(find('càrte')).toEqual(['map']);
    expect(find('réacteur'.normalize('NFD'))).toEqual(['core']);
  });

  it('finds keys by name in both languages', () => {
    expect(find('fleche')).toEqual(['zoom']);
    expect(find('arrow')).toEqual(['zoom']);
    expect(find('échap')).toEqual(['core']);
  });

  it('finds chords however they are spaced', () => {
    expect(find('ctrl+f')).toEqual(['fleet']);
    expect(find('Ctrl + F')).toEqual(['fleet']);
    expect(find('ctrl f')).toEqual(['fleet']);
  });

  it('requires every word, across all fields', () => {
    expect(find('ouvrir stellaire')).toEqual(['map']);
    expect(find('ouvrir flotte')).toEqual([]);
  });

  it('puts an exact key before a match in the text', () => {
    const entries = indexCommands([
      { id: 'text', key: 'X', title: 'Kilometres', hint: '' },
      { id: 'key', key: 'K', title: 'Radar', hint: '' },
    ]);
    expect(searchCommands(entries, 'k').map((entry) => entry.item.id)).toEqual(['key', 'text']);
  });

  it('takes regular expression characters literally', () => {
    expect(find('.*')).toEqual([]);
    expect(find('(')).toEqual([]);
  });
});

describe('duplicates', () => {
  const twins = indexCommands([
    { id: 'scan', key: 'S', title: 'Scan', hint: 'Short' },
    { id: 'scan', key: 'S', title: 'Scan', hint: 'Long' },
  ]);

  it('gives each item its own uid and keeps ties in order', () => {
    expect(new Set(twins.map((entry) => entry.uid)).size).toBe(2);
    expect(searchCommands(twins, 'scan').map((entry) => entry.item.hint)).toEqual(['Short', 'Long']);
  });

  it('marks only the first as current', () => {
    expect(twins.map((entry) => isCurrent(entry, 'scan'))).toEqual([true, false]);
    expect(twins.map((entry) => isCurrent(entry, null))).toEqual([false, false]);
  });

  it('lets the cursor reach the second one', () => {
    expect(resolveCursor(twins, twins[1]?.uid ?? null, '')).toBe(1);
  });
});

describe('moveCursor', () => {
  it('moves by one and wraps at both ends', () => {
    expect(moveCursor(3, 0, 'next')).toBe(1);
    expect(moveCursor(3, 2, 'next')).toBe(0);
    expect(moveCursor(3, 1, 'previous')).toBe(0);
    expect(moveCursor(3, 0, 'previous')).toBe(2);
    expect(moveCursor(1, 0, 'next')).toBe(0);
  });

  it('jumps to the edges', () => {
    expect(moveCursor(3, 1, 'first')).toBe(0);
    expect(moveCursor(3, 1, 'last')).toBe(2);
  });

  it('enters the list at the anchor, or else at the nearest edge', () => {
    expect(moveCursor(3, -1, 'next', 1)).toBe(1);
    expect(moveCursor(3, -1, 'previous', 1)).toBe(1);
    expect(moveCursor(3, -1, 'next')).toBe(0);
    expect(moveCursor(3, -1, 'previous')).toBe(2);
    expect(moveCursor(3, 9, 'next', 9)).toBe(0);
  });

  it('has nowhere to go in an empty list', () => {
    expect(moveCursor(0, -1, 'next')).toBe(-1);
    expect(moveCursor(0, 0, 'last')).toBe(-1);
  });

  it('visits disabled rows', () => {
    const index = moveCursor(ENTRIES.length, 1, 'next');
    expect(ENTRIES[index]?.item.disabled).toBe(true);
  });
});

describe('resolveCursor', () => {
  it('points at nothing until the player searches or moves', () => {
    expect(resolveCursor(ENTRIES, null, '')).toBe(-1);
    expect(resolveCursor(ENTRIES, null, '  ')).toBe(-1);
    expect(resolveCursor([], null, 'x')).toBe(-1);
  });

  it('prefers the first enabled result, but accepts a disabled one', () => {
    expect(resolveCursor(ENTRIES.slice(2), null, 'a')).toBe(1);
    expect(resolveCursor(ENTRIES.slice(2, 3), null, 'a')).toBe(0);
  });

  it('follows its row when the list is reordered, and lets go when it leaves', () => {
    const uid = ENTRIES[0]?.uid ?? null;
    expect(resolveCursor([...ENTRIES].reverse(), uid, '')).toBe(3);
    expect(resolveCursor(ENTRIES.slice(1), uid, '')).toBe(-1);
  });
});

describe('readKey', () => {
  const stroke = (key: string, extra: Partial<KeyStroke> = {}): KeyStroke => ({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    composing: false,
    defaultPrevented: false,
    ...extra,
  });
  const field = (length: number, start = length, end = start, resultCount = 4): FieldState => ({
    length,
    selectionStart: start,
    selectionEnd: end,
    resultCount,
  });

  it('reads navigation keys in an empty field', () => {
    expect(readKey(stroke('ArrowDown'), field(0))).toBe('next');
    expect(readKey(stroke('ArrowUp'), field(0))).toBe('previous');
    expect(readKey(stroke('Home'), field(0))).toBe('first');
    expect(readKey(stroke('End'), field(0))).toBe('last');
    expect(readKey(stroke('Enter'), field(0))).toBe('pick');
  });

  it('serves the text caret before the list with Home and End', () => {
    expect(readKey(stroke('Home'), field(5, 5))).toBeNull();
    expect(readKey(stroke('Home'), field(5, 0))).toBe('first');
    expect(readKey(stroke('End'), field(5, 2))).toBeNull();
    expect(readKey(stroke('End'), field(5, 5))).toBe('last');
    expect(readKey(stroke('Home'), field(5, 0, 5))).toBeNull();
  });

  it('claims Escape only when there is text to clear', () => {
    expect(readKey(stroke('Escape'), field(3))).toBe('clear');
    expect(readKey(stroke('Escape'), field(0))).toBeNull();
  });

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
    'leaves combinations with %s to others',
    (modifier) => {
      for (const key of ['ArrowDown', 'Home', 'Enter', 'Escape']) {
        expect(readKey(stroke(key, { [modifier]: true }), field(0))).toBeNull();
      }
    },
  );

  it('stays out of input methods and of handled events', () => {
    for (const key of ['ArrowDown', 'Enter', 'Escape']) {
      expect(readKey(stroke(key, { composing: true }), field(3))).toBeNull();
      expect(readKey(stroke(key, { defaultPrevented: true }), field(3))).toBeNull();
    }
  });

  it('ignores text, Tab, and movement without results', () => {
    expect(readKey(stroke('a'), field(0))).toBeNull();
    expect(readKey(stroke('Tab'), field(0))).toBeNull();
    expect(readKey(stroke('ArrowDown'), field(3, 3, 3, 0))).toBeNull();
    expect(readKey(stroke('End'), field(3, 3, 3, 0))).toBeNull();
  });
});
