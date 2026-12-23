/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
/**
 * Short, mutually distinct captions for the planetary command rail.
 *
 * Captions are a visual aid only: expose the full world name to assistive
 * technology, and render each caption in its own bidi isolate (`<bdi>`).
 */

interface RailWorld {
  readonly id: string;
  readonly name: string;
}

interface Entry {
  readonly id: string;
  /** Cleaned name, natural case. */
  readonly name: string;
  /** What a folded, upper-case screen can actually tell apart. */
  readonly key: string;
  /** Visible glyphs, each one cell wide once upper-cased. */
  readonly glyphs: readonly string[];
  readonly glyphKeys: readonly string[];
}

type Split = (text: string) => string[];

const UNNAMED = '?';
const NUMBER_MARK = '~';

/** Invisible or direction-changing characters; real whitespace and joiners are handled apart. */
const HIDDEN = /(?![\t-\r\u200C\u200D])[\p{Cc}\p{Cf}\p{Cs}]/gu;
/** Joiners shape Arabic, Indic and emoji text; next to Latin or a space they only hide. */
const JOINER_AFTER_PLAIN = /(^|[^\u0370-\u{10FFFF}])[\u200C\u200D]+/gu;
const JOINER_BEFORE_PLAIN = /[\u200C\u200D]+(?=[^\u0370-\u{10FFFF}]|$)/gu;
/** Whitespace, plus the letters and symbols that render as nothing. */
const BLANKS = /[\s\u115F\u1160\u2800\u3164\uFFA0]+/gu;

/** Base letter with its marks, emoji sequence, or flag: used without Intl.Segmenter. */
const ROUGH_GLYPH =
  /\p{Regional_Indicator}{2}|\P{M}(?:[\p{M}\p{Emoji_Modifier}\u200C]|\u200D\p{Extended_Pictographic}?)*|\p{M}+/gu;

/** Barred letters have no Unicode decomposition, yet lose their bar on a coarse screen. */
const BARRED: Readonly<Record<string, string>> = { Ø: 'O', Ł: 'L', Đ: 'D', Ð: 'D', Ħ: 'H', Ŧ: 'T' };

function createSplit(): Split {
  if (typeof Intl.Segmenter !== 'function') return (text) => text.match(ROUGH_GLYPH) ?? [];
  const segmenter = new Intl.Segmenter('und', { granularity: 'grapheme' });
  return (text) => Array.from(segmenter.segment(text), ({ segment }) => segment);
}

function clean(name: string): string {
  return name
    .replace(HIDDEN, '')
    .replace(JOINER_AFTER_PLAIN, '$1')
    .replace(JOINER_BEFORE_PLAIN, '')
    .replace(BLANKS, ' ')
    .trim()
    .normalize('NFC');
}

function screenKey(text: string): string {
  return text
    .toUpperCase()
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toUpperCase() // Compatibility forms such as "ª" only become letters above.
    .replace(/[ØŁĐÐĦŦ]/gu, (letter) => BARRED[letter] ?? letter)
    .trim();
}

/** Splits glyphs that widen in upper case, so that "ß" is budgeted as "SS". */
function toCells(text: string, split: Split): string[] {
  return split(text).flatMap((glyph) => {
    const upper = split(glyph.toUpperCase());
    return upper.length > 1 ? upper.map((part) => part.toLowerCase()) : [glyph];
  });
}

function readWorld({ id, name }: RailWorld, split: Split): Entry {
  const cleaned = clean(name);
  const visible = screenKey(cleaned) === '' ? UNNAMED : cleaned;
  const glyphs = toCells(visible, split);
  return { id, name: visible, key: screenKey(visible), glyphs, glyphKeys: glyphs.map(screenKey) };
}

/** Code-unit order: unlike localeCompare, identical on every machine. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareEntries(a: Entry, b: Entry): number {
  return compareText(a.key, b.key) || compareText(a.name, b.name) || compareText(a.id, b.id);
}

function sharedPrefix(a: Entry, b: Entry | undefined): number {
  if (!b) return 0;
  const end = Math.min(a.glyphKeys.length, b.glyphKeys.length);
  let length = 0;
  while (length < end && a.glyphKeys[length] === b.glyphKeys[length]) length++;
  return length;
}

/** Joins glyphs without doubled spaces or a dangling separator. */
function join(...parts: readonly (readonly string[])[]): string {
  return parts
    .flat()
    .join('')
    .replace(/\s+/gu, ' ')
    .replace(/[\s\p{Pd}_]+$/u, '')
    .trimStart();
}

function isSeparator(glyph: string | undefined): boolean {
  return glyph === undefined || !/^[\p{L}\p{N}]/u.test(glyph);
}

/**
 * Abbreviations of a name longer than `limit`, best first. `pivot` is the first
 * glyph that no other name shares after the same beginning.
 */
function* shortForms(glyphs: readonly string[], pivot: number, limit: number): Generator<string> {
  const beginning = join(glyphs.slice(0, limit));
  if (pivot < limit) yield beginning;

  // "Ormires VII" -> "Orm VII": keep the whole word that makes the difference.
  const last = glyphs.length - 1;
  const difference = Math.min(pivot, last);
  let start = difference;
  while (start < last && isSeparator(glyphs[start])) start++;
  let end = start;
  while (start > 0 && !isSeparator(glyphs[start - 1])) start--;
  while (end <= last && !isSeparator(glyphs[end])) end++;
  const room = limit - (end - start) - 1;
  if (start > 1 && end > start && room > 0) {
    const head = join(glyphs.slice(0, Math.min(room, start - 1)));
    yield join([head], glyphs.slice(start - 1, end));
  }

  // "Aldebarius" -> "Aldeius": otherwise keep the letters from the difference on.
  const detail = Math.min(glyphs.length - difference, Math.floor(limit / 2));
  yield join(
    glyphs.slice(0, Math.min(limit - detail, difference)),
    glyphs.slice(difference, difference + detail),
  );

  for (let tail = 1; tail < limit; tail++) {
    yield join(glyphs.slice(0, limit - tail), glyphs.slice(-tail));
  }
  yield beginning;
}

/**
 * Maps every world id to a caption of at most `limit` visible glyphs. Captions
 * stay distinct once upper-cased and stripped of accents, and do not depend on
 * the order of `worlds`. If an id is repeated, one of its names is kept.
 *
 * @throws RangeError if `limit` is not a positive integer, or is too small to
 * give every world its own caption.
 */
export function railTags(worlds: readonly RailWorld[], limit = 7): Map<string, string> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('railTags: limit must be a positive integer');
  }

  const split = createSplit();
  const byId = new Map<string, Entry>();
  for (const world of worlds) {
    const entry = readWorld(world, split);
    const known = byId.get(entry.id);
    if (!known || compareEntries(entry, known) < 0) byId.set(entry.id, entry);
  }

  // Once sorted, look-alikes are adjacent: the first leads, its twins get numbers.
  const sorted = [...byId.values()].sort(compareEntries);
  const leaders = sorted.filter((entry, index) => entry.key !== sorted[index - 1]?.key);
  const twins = sorted.filter((entry, index) => entry.key === sorted[index - 1]?.key);

  const tags = new Map<string, string>();
  const taken = new Set<string>();
  const nextNumbers = new Map<string, number>();

  const claim = (id: string, caption: string): boolean => {
    const key = screenKey(caption);
    if (key === '' || taken.has(key)) return false;
    taken.add(key);
    tags.set(id, caption);
    return true;
  };

  /** Each series remembers its next number, so no number is ever tried twice. */
  const claimNumbered = ({ id, glyphs }: Entry): void => {
    for (let digits = 1; digits < limit; digits++) {
      const stem = join(glyphs.slice(0, limit - 1 - digits));
      const series = `${digits}:${screenKey(stem)}`;
      const ceiling = 10 ** digits;
      let number = nextNumbers.get(series) ?? (digits === 1 ? 2 : ceiling / 10);
      let claimed = false;
      while (!claimed && number < ceiling) {
        claimed = claim(id, `${stem}${NUMBER_MARK}${number}`);
        number++;
      }
      nextNumbers.set(series, number);
      if (claimed) return;
    }
    throw new RangeError(`railTags: ${limit} glyphs cannot tell ${byId.size} worlds apart`);
  };

  // Names that already fit are served first, so no abbreviation can displace them.
  for (const { id, name, glyphs } of leaders) {
    if (glyphs.length <= limit) claim(id, name);
  }

  leaders.forEach((entry, index) => {
    if (entry.glyphs.length <= limit) return;
    const pivot = Math.max(
      sharedPrefix(entry, leaders[index - 1]),
      sharedPrefix(entry, leaders[index + 1]),
    );
    for (const form of shortForms(entry.glyphs, pivot, limit)) {
      if (claim(entry.id, form)) return;
    }
    claimNumbered(entry);
  });

  twins.forEach(claimNumbered);
  return tags;
}
