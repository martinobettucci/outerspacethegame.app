/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/**
 * Pure logic behind the BridgeCommands panel: text folding, search ranking,
 * cursor movement and keystroke interpretation. No React and no DOM here, so
 * every rule can be tested without a browser.
 */

export type CommandLang = 'en' | 'fr';

export interface CommandItem {
  readonly id: string;
  /** Shortcut as shown on the keycaps, e.g. `M`, `Ctrl+K`, `↑`. */
  readonly key: string;
  readonly title: string;
  readonly hint: string;
  readonly disabled?: boolean;
}

export interface CommandEntry {
  readonly item: CommandItem;
  /** Rank in the host's array. */
  readonly position: number;
  /** 0 for the first item carrying this id, 1 for the second, and so on. */
  readonly occurrence: number;
  /** Unique even when the host supplies the same id twice. */
  readonly uid: string;
  /** Keycap labels, as displayed. */
  readonly caps: readonly string[];
  /** Folded text, compared with folded queries only. */
  readonly search: {
    readonly caps: readonly string[];
    readonly chord: string;
    readonly names: string;
    readonly title: string;
    readonly titleWords: string;
    readonly hint: string;
  };
}

// ---------------------------------------------------------------------------
// Text folding
// ---------------------------------------------------------------------------

/**
 * Latin, Greek and Cyrillic diacritics, plus emoji/text variation selectors.
 * Kana voicing marks and Indic vowel signs are left alone: they are letters,
 * not accents.
 */
const IGNORED_MARKS = /[\u0300-\u036f\ufe0e\ufe0f]/gu;

/** Letters that Unicode does not decompose but that people type otherwise. */
const SUBSTITUTES: ReadonlyMap<string, string> = new Map([
  ['œ', 'oe'],
  ['æ', 'ae'],
  ['ß', 'ss'],
  ['ø', 'o'],
  ['ł', 'l'],
  ['đ', 'd'],
  ['ı', 'i'],
  ['ς', 'σ'],
  ['‘', "'"],
  ['’', "'"],
  ['ʼ', "'"],
]);
const SUBSTITUTED = /[œæßøłđıς‘’ʼ]/gu;

/** Case-, accent- and width-insensitive form of a text. */
export function fold(text: string): string {
  const folded = text
    .normalize('NFKD')
    .replace(IGNORED_MARKS, '')
    .toLowerCase()
    .replace(SUBSTITUTED, (char) => SUBSTITUTES.get(char) ?? char)
    .replace(/\s+/gu, ' ')
    .trim();
  // A standalone accent key such as "¨" folds to nothing; keep it searchable.
  return folded !== '' ? folded : text.trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Keycaps
// ---------------------------------------------------------------------------

type KeyName = Readonly<Record<CommandLang, string>>;

/** Folded labels sharing a name, then the name in each language. */
const KEY_NAMES_SOURCE: readonly (readonly [readonly string[], string, string])[] = [
  [['↑', 'arrowup'], 'up arrow', 'flèche haut'],
  [['↓', 'arrowdown'], 'down arrow', 'flèche bas'],
  [['←', 'arrowleft'], 'left arrow', 'flèche gauche'],
  [['→', 'arrowright'], 'right arrow', 'flèche droite'],
  [['⏎', '↵', 'enter', 'return', 'entree'], 'enter', 'entrée'],
  [['esc', 'escape', 'echap'], 'escape', 'échap'],
  [['␣', 'space', 'espace'], 'space', 'espace'],
  [['⇥', 'tab'], 'tab', 'tabulation'],
  [['⇧', 'shift', 'maj'], 'shift', 'majuscule'],
  [['⌃', 'ctrl', 'control'], 'control', 'contrôle'],
  [['⌥', 'option'], 'option', 'option'],
  [['⌘', 'cmd', 'command'], 'command', 'commande'],
  [['⌫', 'backspace'], 'backspace', 'retour arrière'],
  [['⌦', 'del', 'delete', 'suppr'], 'delete', 'suppression'],
  [['⇞', 'pgup', 'pageup'], 'page up', 'page précédente'],
  [['⇟', 'pgdn', 'pagedown'], 'page down', 'page suivante'],
  [['home', 'debut'], 'home', 'début'],
  [['end', 'fin'], 'end', 'fin'],
  [['/'], 'slash', 'barre oblique'],
  [['?'], 'question mark', 'point d’interrogation'],
  [['.'], 'period', 'point'],
  [[','], 'comma', 'virgule'],
  [['+'], 'plus', 'plus'],
  [['-'], 'minus', 'moins'],
];

const KEY_NAMES: ReadonlyMap<string, KeyName> = new Map(
  KEY_NAMES_SOURCE.flatMap(([labels, en, fr]) =>
    labels.map((label): [string, KeyName] => [label, { en, fr }]),
  ),
);

/**
 * Splits a shortcut into keycaps. A `+` separates caps unless it stands where
 * a key is expected: `Ctrl++` gives `Ctrl` and `+`.
 */
export function splitChord(key: string): readonly string[] {
  const label = key.trim();
  // `KeyboardEvent.key` reports the space bar as a literal space.
  if (label === '') return key === '' ? [] : ['␣'];

  const caps: string[] = [];
  let current = '';
  for (const char of label) {
    if (char === '+' && current.trim() !== '') {
      caps.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  // Nothing after the last separator: that `+` was the key itself.
  caps.push(current.trim() === '' ? '+' : current.trim());
  return caps;
}

/** Readable name of a shortcut, for assistive technology. */
export function speakChord(caps: readonly string[], lang: CommandLang): string {
  return caps
    .map(
      (cap) =>
        KEY_NAMES.get(fold(cap))?.[lang] ??
        cap.replace(/[^\s/]+/gu, (part) => KEY_NAMES.get(fold(part))?.[lang] ?? part),
    )
    .join(' ');
}

// ---------------------------------------------------------------------------
// Index and search
// ---------------------------------------------------------------------------

function toWords(folded: string): string {
  return folded.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function indexCommands(items: readonly CommandItem[]): readonly CommandEntry[] {
  const seen = new Map<string, number>();
  return items.map((item, position) => {
    const occurrence = seen.get(item.id) ?? 0;
    seen.set(item.id, occurrence + 1);

    const caps = splitChord(item.key);
    const foldedCaps = caps.map(fold);
    const title = fold(item.title);
    return {
      item,
      position,
      occurrence,
      uid: `${occurrence}:${item.id}`,
      caps,
      search: {
        caps: foldedCaps,
        chord: foldedCaps.join('+'),
        // Both languages: a French player may well type "escape".
        names: fold(`${speakChord(caps, 'en')} ${speakChord(caps, 'fr')}`),
        title,
        titleWords: toWords(title),
        hint: fold(item.hint),
      },
    };
  });
}

function startsWord(words: string, token: string): boolean {
  return ` ${words}`.includes(` ${token}`);
}

/** Lower is better; null means the token is absent from the entry. */
function rankToken({ search }: CommandEntry, token: string): number | null {
  if (search.chord === token || search.caps.includes(token)) return 0;
  if (search.title.startsWith(token)) return 1;
  if (startsWord(search.titleWords, token) || startsWord(search.names, token)) return 2;
  if ([search.title, search.chord, search.names].some((text) => text.includes(token))) return 3;
  if (search.hint.includes(token)) return 4;
  return null;
}

/**
 * Entries containing every word of the query, in any field. The best match
 * comes first; ties, and blank queries, keep the host's order.
 */
export function searchCommands(entries: readonly CommandEntry[], query: string): readonly CommandEntry[] {
  // Split before folding, so a lone accent key survives next to other words.
  const tokens = query
    .split(/\s+/u)
    .map(fold)
    .filter((token) => token !== '');
  if (tokens.length === 0) return entries;

  const chord = fold(query).replace(/\s*\+\s*/gu, '+');
  const ranked: { readonly entry: CommandEntry; readonly score: number }[] = [];
  for (const entry of entries) {
    if (entry.search.chord === chord) {
      ranked.push({ entry, score: -1 });
      continue;
    }
    let score = 0;
    let matches = true;
    for (const token of tokens) {
      const rank = rankToken(entry, token);
      if (rank === null) {
        matches = false;
        break;
      }
      score += rank;
    }
    if (matches) ranked.push({ entry, score });
  }
  // Array.prototype.sort is stable since ES2019.
  return ranked.sort((a, b) => a.score - b.score).map(({ entry }) => entry);
}

/** With duplicate ids, only the first item is current: the list is single-select. */
export function isCurrent(entry: CommandEntry, activeId: string | null): boolean {
  return entry.occurrence === 0 && entry.item.id === activeId;
}

// ---------------------------------------------------------------------------
// Cursor
// ---------------------------------------------------------------------------

export type Motion = 'next' | 'previous' | 'first' | 'last';

/**
 * Index after a movement, wrapping at both ends; -1 when the list is empty.
 * Disabled rows are deliberately not skipped: this is a reference, and
 * keyboard users must be able to read them too.
 *
 * `anchor` is where an arrow lands when there is no cursor yet.
 */
export function moveCursor(count: number, current: number, motion: Motion, anchor = -1): number {
  if (count <= 0) return -1;
  if (motion === 'first') return 0;
  if (motion === 'last') return count - 1;
  if (current < 0 || current >= count) {
    if (anchor >= 0 && anchor < count) return anchor;
    return motion === 'next' ? 0 : count - 1;
  }
  return (current + (motion === 'next' ? 1 : -1) + count) % count;
}

/**
 * Index of the cursor among the results. Without an explicit cursor, a search
 * points at its best available match, while a blank search points at nothing
 * so that a stray Enter does nothing.
 */
export function resolveCursor(
  results: readonly CommandEntry[],
  cursorUid: string | null,
  query: string,
): number {
  if (cursorUid !== null) {
    const kept = results.findIndex((entry) => entry.uid === cursorUid);
    if (kept !== -1) return kept;
  }
  if (query.trim() === '' || results.length === 0) return -1;
  return Math.max(
    0,
    results.findIndex((entry) => entry.item.disabled !== true),
  );
}

// ---------------------------------------------------------------------------
// Keystrokes
// ---------------------------------------------------------------------------

export interface KeyStroke {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  /** An input method is composing text. */
  readonly composing: boolean;
  /** Another handler already called preventDefault. */
  readonly defaultPrevented: boolean;
}

export interface FieldState {
  readonly length: number;
  readonly selectionStart: number | null;
  readonly selectionEnd: number | null;
  readonly resultCount: number;
}

export type KeyIntent = Motion | 'pick' | 'clear';

/**
 * What a keystroke in the search field means to the panel, or null when it
 * must be left to the browser, the input method or the application.
 *
 * Home and End first serve the text caret. They move the list once the caret
 * already stands at that edge, which is always true of an empty field.
 */
export function readKey(stroke: KeyStroke, field: FieldState): KeyIntent | null {
  if (stroke.composing || stroke.defaultPrevented) return null;
  if (stroke.altKey || stroke.ctrlKey || stroke.metaKey || stroke.shiftKey) return null;

  const hasResults = field.resultCount > 0;
  const caretAt = (offset: number): boolean =>
    field.selectionStart === offset && field.selectionEnd === offset;

  switch (stroke.key) {
    case 'ArrowDown':
      return hasResults ? 'next' : null;
    case 'ArrowUp':
      return hasResults ? 'previous' : null;
    case 'Home':
      return hasResults && caretAt(0) ? 'first' : null;
    case 'End':
      return hasResults && caretAt(field.length) ? 'last' : null;
    case 'Enter':
      return 'pick';
    case 'Escape':
      return field.length > 0 ? 'clear' : null;
    default:
      return null;
  }
}
