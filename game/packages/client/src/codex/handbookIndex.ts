/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/**
 * Pure English/French search over handbook entries.
 *
 * Every string returned is either an entry id, a supplied title or term, or an
 * exact slice of a supplied body. Offsets are UTF-16 indices, as used by
 * `String.prototype.slice`, and always fall on grapheme boundaries.
 */

export type HandbookLanguage = 'en' | 'fr';

export interface HandbookText {
  readonly title: string;
  readonly body: string;
  readonly terms?: readonly string[];
}

export interface HandbookEntry {
  readonly id: string;
  readonly en: HandbookText;
  readonly fr?: HandbookText;
}

/** Half-open range: `text.slice(start, end)`. */
export interface TextSpan {
  readonly start: number;
  readonly end: number;
}

export interface HighlightedText {
  readonly text: string;
  /** Sorted, non-overlapping spans relative to `text`. */
  readonly highlights: readonly TextSpan[];
}

export interface HandbookExcerpt extends HighlightedText {
  /** Position of `text` in the body: `body.slice(sourceStart, sourceEnd) === text`. */
  readonly sourceStart: number;
  readonly sourceEnd: number;
  /** Whether visible body text was left out before or after the excerpt. */
  readonly truncatedStart: boolean;
  readonly truncatedEnd: boolean;
}

/** Ranking tiers, strongest first. */
export type HandbookMatchKind = 'title' | 'term' | 'prefix' | 'content';

export interface HandbookResult {
  readonly id: string;
  /** Language of the returned text; use it for the `lang` attribute. */
  readonly language: HandbookLanguage;
  /** True when French was requested but only English is available. */
  readonly fallback: boolean;
  readonly match: HandbookMatchKind;
  readonly title: HighlightedText;
  readonly excerpt: HandbookExcerpt;
  /** Supplied terms that contributed to the match, in their supplied order. */
  readonly matchedTerms: readonly HighlightedText[];
}

/** Longer queries return no result, since truncating them would drop required terms. */
export const MAX_QUERY_LENGTH = 256;
/** Upper bound of an excerpt, in UTF-16 units. */
export const MAX_EXCERPT_LENGTH = 160;

const CONTEXT_LENGTH = 40;
/** Shorter words match body text only as whole words: "la" must not find "laser". */
const MIN_BODY_PREFIX_LENGTH = 3;

const TIER: Readonly<Record<HandbookMatchKind, number>> = {
  title: 0,
  term: 1,
  prefix: 2,
  content: 3,
};

/** French clitics which, before an apostrophe, are not search terms. */
const ELISIONS: ReadonlySet<string> = new Set([
  'c', 'd', 'j', 'l', 'm', 'n', 's', 't', 'qu', 'jusqu', 'lorsqu', 'puisqu', 'quoiqu',
]);

const IGNORABLE = /[\p{M}\p{Default_Ignorable_Code_Point}]/gu;
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/gu;
const APOSTROPHE = /^['\u2018\u2019\u201B\u2032\u02BC\u00B4\u0060\uFF07]$/u;
const HYPHEN = /^[-\u2010-\u2013\u2212\uFE63\uFF0D]$/u;
const ALPHANUMERIC = /^[\p{L}\p{N}]+$/u;
const ALPHANUMERIC_RUNS = /[\p{L}\p{N}]+/gu;
const SINGLE_LETTER = /^\p{L}$/u;
const DIGIT = /\p{N}/u;
/** Whitespace where text may be cut; French no-break spaces are excluded. */
const BREAKING_SPACE = /^[^\S\u00A0\u2007\u202F\uFEFF]+$/u;

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

// --- Text analysis ----------------------------------------------------------

interface Word {
  /** Case, accent and ligature insensitive form. */
  key: string;
  /** Same form with accents kept, used only to break ties. */
  precise: string;
  /** Source grapheme range of each UTF-16 unit of `key`. */
  readonly starts: number[];
  readonly ends: number[];
}

type Link = 'none' | 'apostrophe' | 'hyphen' | 'dot';

interface Token {
  readonly word: Word;
  /** The single punctuation mark, if any, attaching this word to the previous one. */
  readonly link: Link;
}

/** A word, or several words attached by hyphens or apostrophes. */
interface Unit {
  readonly parts: readonly Word[];
  /** Solid spelling of a compound, e.g. "reentry" for "re-entry". */
  readonly joined: Word | undefined;
}

interface IndexedField {
  readonly source: string;
  /** Start of every grapheme, followed by `source.length`. */
  readonly boundaries: readonly number[];
  readonly words: readonly Word[];
  readonly key: string;
}

interface IndexedText {
  readonly title: IndexedField;
  readonly body: IndexedField;
  readonly terms: readonly IndexedField[];
}

function expandLigatures(text: string): string {
  return text.replaceAll('œ', 'oe').replaceAll('æ', 'ae').replaceAll('ß', 'ss');
}

function foldGrapheme(grapheme: string): { key: string; precise: string } {
  const visible = grapheme.replace(IGNORABLE, '');
  if (APOSTROPHE.test(visible)) return { key: "'", precise: "'" };
  if (HYPHEN.test(visible)) return { key: '-', precise: '-' };
  return {
    key: expandLigatures(grapheme.normalize('NFKD').toLowerCase().replace(IGNORABLE, '')),
    precise: expandLigatures(grapheme.normalize('NFKC').toLowerCase().replace(INVISIBLE, '')),
  };
}

function linkOf(key: string): Link {
  if (key === "'") return 'apostrophe';
  if (key === '-') return 'hyphen';
  if (key === '.') return 'dot';
  return 'none';
}

function createWord(): Word {
  return { key: '', precise: '', starts: [], ends: [] };
}

function extendWord(word: Word, key: string, precise: string, start: number, end: number): void {
  word.key += key;
  word.precise += precise;
  for (let unit = 0; unit < key.length; unit += 1) {
    word.starts.push(start);
    word.ends.push(end);
  }
}

function concatenate(words: readonly Word[]): Word {
  return {
    key: words.map((word) => word.key).join(''),
    precise: words.map((word) => word.precise).join(''),
    starts: words.flatMap((word) => word.starts),
    ends: words.flatMap((word) => word.ends),
  };
}

function tokenize(source: string): { tokens: Token[]; boundaries: number[] } {
  const tokens: Token[] = [];
  const boundaries: number[] = [];
  let word: Word | undefined;
  let link: Link = 'none';

  for (const { segment, index } of graphemes.segment(source)) {
    boundaries.push(index);
    const end = index + segment.length;
    const { key, precise } = foldGrapheme(segment);
    // Soft hyphens and zero-width characters do not interrupt a word.
    if (key === '') continue;

    if (ALPHANUMERIC.test(key)) {
      if (word === undefined) {
        word = createWord();
        tokens.push({ word, link });
      }
      extendWord(word, key, precise, index, end);
      continue;
    }

    link = word === undefined ? 'none' : linkOf(key);
    word = undefined;
    // A single grapheme may hold isolated words: "½" is 1 and 2, never 12.
    for (const run of key.match(ALPHANUMERIC_RUNS) ?? []) {
      const isolated = createWord();
      extendWord(isolated, run, run, index, end);
      tokens.push({ word: isolated, link: 'none' });
    }
  }

  boundaries.push(source.length);
  return { tokens, boundaries };
}

/** Turns the dotted initials of "E.V.A." into the single word "eva". */
function mergeAcronyms(tokens: readonly Token[]): Token[] {
  const merged: Token[] = [];
  let run: Token[] = [];

  const flush = (): void => {
    const first = run[0];
    if (first !== undefined) {
      merged.push({ word: concatenate(run.map((token) => token.word)), link: first.link });
    }
    run = [];
  };

  for (const token of tokens) {
    const initial = SINGLE_LETTER.test(token.word.key);
    if (!initial || token.link !== 'dot') flush();
    if (initial) run.push(token);
    else merged.push(token);
  }
  flush();
  return merged;
}

function buildUnit(chain: readonly Token[]): Unit {
  const isClitic = (token: Token, position: number): boolean => {
    const elided = ELISIONS.has(token.word.key) && chain[position + 1]?.link === 'apostrophe';
    const possessive = token.word.key === 's' && token.link === 'apostrophe';
    return elided || possessive;
  };

  const significant = chain.filter((token, position) => !isClitic(token, position));
  const kept = significant.length > 0 ? significant : chain;
  const parts = kept.map((token) => token.word);

  // Leading articles are left out of the solid form; inner ones belong to it.
  const first = kept[0];
  const solid = first === undefined ? [] : chain.slice(chain.indexOf(first));
  // Joining several numbers would invent names: "1-2" is not 12, "H₂-O₂" is not H₂O₂.
  const numbered = solid.filter((token) => DIGIT.test(token.word.key)).length;
  const joined =
    solid.length > 1 && numbered <= 1 ? concatenate(solid.map((token) => token.word)) : undefined;

  return { parts, joined };
}

function buildUnits(tokens: readonly Token[]): Unit[] {
  const units: Unit[] = [];
  let chain: Token[] = [];
  for (const token of mergeAcronyms(tokens)) {
    const attached = token.link === 'apostrophe' || token.link === 'hyphen';
    if (!attached && chain.length > 0) {
      units.push(buildUnit(chain));
      chain = [];
    }
    chain.push(token);
  }
  if (chain.length > 0) units.push(buildUnit(chain));
  return units;
}

/** Spacing-insensitive identity that still keeps neighbouring numbers apart. */
function sequenceKey(units: readonly Unit[]): string {
  let key = '';
  let afterNumber = false;
  for (const part of units.flatMap((unit) => unit.parts)) {
    const numbered = DIGIT.test(part.key);
    key += numbered && afterNumber ? ` ${part.key}` : part.key;
    afterNumber = numbered;
  }
  return key;
}

function indexField(source: string): IndexedField {
  const { tokens, boundaries } = tokenize(source);
  const units = buildUnits(tokens);
  const words = units.flatMap((unit) =>
    unit.joined === undefined ? unit.parts : [...unit.parts, unit.joined],
  );
  return { source, boundaries, words, key: sequenceKey(units) };
}

const indexCache = new WeakMap<HandbookText, IndexedText>();

/** Reuses an analysis between keystrokes, unless the caller changed the text. */
function indexText(text: HandbookText): IndexedText {
  const terms = text.terms ?? [];
  const cached = indexCache.get(text);
  if (
    cached !== undefined &&
    cached.title.source === text.title &&
    cached.body.source === text.body &&
    cached.terms.length === terms.length &&
    cached.terms.every((term, position) => term.source === terms[position])
  ) {
    return cached;
  }
  const indexed: IndexedText = {
    title: indexField(text.title),
    body: indexField(text.body),
    terms: terms.map(indexField),
  };
  indexCache.set(text, indexed);
  return indexed;
}

// --- Matching ---------------------------------------------------------------

interface Needle {
  readonly key: string;
  readonly precise: string;
  readonly allowsPrefix: boolean;
}

interface QueryUnit {
  readonly key: string;
  readonly parts: readonly Needle[];
  readonly joined: Needle | undefined;
}

interface Query {
  readonly key: string;
  readonly units: readonly QueryUnit[];
}

interface Match extends TextSpan {
  readonly needle: Needle;
  readonly exact: boolean;
  readonly precise: boolean;
}

interface Hit {
  readonly title: readonly Match[];
  readonly terms: readonly (readonly Match[])[];
  readonly body: readonly Match[];
}

interface Evaluation {
  readonly match: HandbookMatchKind;
  /** Compared left to right; lower is better. */
  readonly rank: readonly number[];
  readonly hits: readonly Hit[];
}

function toNeedle(word: Word, mayBeIncomplete: boolean): Needle {
  return {
    key: word.key,
    precise: word.precise,
    // Names and numbers with digits are whole: H2 is not the start of H2O.
    allowsPrefix: mayBeIncomplete && !DIGIT.test(word.key),
  };
}

function parseQuery(text: string): Query | undefined {
  const trimmed = text.trim();
  if (trimmed === '' || trimmed.length > MAX_QUERY_LENGTH) return undefined;

  const units = buildUnits(tokenize(trimmed).tokens);
  const distinct = new Map<string, QueryUnit>();
  for (const unit of units) {
    const key = sequenceKey([unit]);
    if (distinct.has(key)) continue;
    distinct.set(key, {
      key,
      // Inside a compound, only the last part may still be being typed.
      parts: unit.parts.map((part, position) => toNeedle(part, position === unit.parts.length - 1)),
      joined: unit.joined === undefined ? undefined : toNeedle(unit.joined, true),
    });
  }
  if (distinct.size === 0) return undefined;
  return { key: sequenceKey(units), units: [...distinct.values()] };
}

function findMatches(needle: Needle, field: IndexedField, minPrefixLength: number): Match[] {
  const prefixAllowed = needle.allowsPrefix && needle.key.length >= minPrefixLength;
  const matches: Match[] = [];
  for (const word of field.words) {
    const exact = word.key === needle.key;
    if (!exact && !(prefixAllowed && word.key.startsWith(needle.key))) continue;
    const start = word.starts[0];
    const end = word.ends[needle.key.length - 1];
    if (start === undefined || end === undefined) continue;
    const precise = exact
      ? word.precise === needle.precise
      : word.precise.startsWith(needle.precise);
    matches.push({ start, end, needle, exact, precise });
  }
  return matches;
}

function locate(needle: Needle, text: IndexedText): Hit | undefined {
  const title = findMatches(needle, text.title, 1);
  const terms = text.terms.map((term) => findMatches(needle, term, 1));
  const body = findMatches(needle, text.body, MIN_BODY_PREFIX_LENGTH);
  const found = title.length > 0 || body.length > 0 || terms.some((term) => term.length > 0);
  return found ? { title, terms, body } : undefined;
}

function unitOccursIn(unit: QueryUnit, field: IndexedField): boolean {
  const occurs = (needle: Needle): boolean => findMatches(needle, field, 1).length > 0;
  return (unit.joined !== undefined && occurs(unit.joined)) || unit.parts.every(occurs);
}

function evaluate(query: Query, text: IndexedText): Evaluation | undefined {
  const hits: Hit[] = [];
  let looseness = 0;

  for (const unit of query.units) {
    const solid = unit.joined === undefined ? undefined : locate(unit.joined, text);
    if (solid !== undefined) {
      hits.push(solid);
      continue;
    }
    if (unit.joined !== undefined) looseness += 1;
    for (const part of unit.parts) {
      const hit = locate(part, text);
      if (hit === undefined) return undefined;
      hits.push(hit);
    }
  }

  let accentMisses = 0;
  let bodyOnly = 0;
  for (const hit of hits) {
    const all = [...hit.title, ...hit.terms.flat(), ...hit.body];
    const needle = all[0]?.needle;
    if (!all.some((match) => match.exact)) looseness += 1;
    const accented = needle !== undefined && needle.precise !== needle.key;
    if (accented && !all.some((match) => match.precise)) accentMisses += 1;
    if (hit.title.length === 0 && hit.terms.every((term) => term.length === 0)) bodyOnly += 1;
  }

  const equals = (field: IndexedField): boolean =>
    field.key === query.key && query.units.every((unit) => unitOccursIn(unit, field));
  const isWholeTerm = (unit: QueryUnit): boolean =>
    text.terms.some((term) => term.key === unit.key && unitOccursIn(unit, term));

  let match: HandbookMatchKind;
  let placement = 0;
  if (equals(text.title)) {
    match = 'title';
  } else if (text.terms.some(equals) || query.units.every(isWholeTerm)) {
    match = 'term';
  } else if (bodyOnly === 0) {
    match = 'prefix';
    placement = titlePlacement(hits, text.title);
  } else {
    match = 'content';
    placement = bodyOnly;
  }

  return { match, rank: [TIER[match], placement, looseness, accentMisses], hits };
}

/** 0 when the title starts with a match, 1 when it holds them all, otherwise 2. */
function titlePlacement(hits: readonly Hit[], title: IndexedField): number {
  if (hits.some((hit) => hit.title.length === 0)) return 2;
  const opening = title.words[0]?.starts[0];
  return hits.some((hit) => hit.title.some((match) => match.start === opening)) ? 0 : 1;
}

function compareRanks(left: readonly number[], right: readonly number[]): number {
  for (const [position, value] of left.entries()) {
    const difference = value - (right[position] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

// --- Presentation -----------------------------------------------------------

function mergeSpans(spans: readonly TextSpan[]): TextSpan[] {
  const merged: { start: number; end: number }[] = [];
  for (const { start, end } of [...spans].sort((a, b) => a.start - b.start || a.end - b.end)) {
    const previous = merged[merged.length - 1];
    if (previous !== undefined && start <= previous.end) previous.end = Math.max(previous.end, end);
    else merged.push({ start, end });
  }
  return merged;
}

/** Earliest stretch of body text showing the greatest number of query words. */
function densestSpan(matches: readonly Match[]): TextSpan {
  const sorted = [...matches].sort((a, b) => a.start - b.start || a.end - b.end);
  let best: TextSpan = { start: 0, end: 0 };
  let bestCount = 0;
  for (const [position, first] of sorted.entries()) {
    const limit = first.start + MAX_EXCERPT_LENGTH - CONTEXT_LENGTH;
    const seen = new Set<Needle>([first.needle]);
    let end = first.end;
    for (let next = position + 1; next < sorted.length; next += 1) {
      const candidate = sorted[next];
      if (candidate === undefined || candidate.start >= limit) break;
      if (candidate.end > limit) continue;
      seen.add(candidate.needle);
      end = Math.max(end, candidate.end);
    }
    if (seen.size > bestCount) {
      best = { start: first.start, end };
      bestCount = seen.size;
    }
  }
  return best;
}

/** Index of the first boundary at or after `offset`. */
function boundaryIndex(boundaries: readonly number[], offset: number): number {
  let low = 0;
  let high = boundaries.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((boundaries[middle] ?? Infinity) < offset) low = middle + 1;
    else high = middle;
  }
  return low;
}

function buildExcerpt(body: IndexedField, matches: readonly Match[]): HandbookExcerpt {
  const { source, boundaries } = body;
  const at = (position: number): number => boundaries[position] ?? source.length;
  const isBreak = (position: number): boolean =>
    BREAKING_SPACE.test(source.slice(at(position), at(position + 1)));
  const count = boundaries.length - 1;
  const anchor = densestSpan(matches);

  // Open at a word start when the context has one, else at a grapheme.
  let first = boundaryIndex(boundaries, Math.max(0, anchor.start - CONTEXT_LENGTH));
  if (first > 0 && !isBreak(first - 1)) {
    const anchorIndex = boundaryIndex(boundaries, anchor.start);
    let candidate = first;
    while (candidate < anchorIndex && !isBreak(candidate)) candidate += 1;
    if (candidate < anchorIndex) first = candidate;
  }
  while (first < count && isBreak(first)) first += 1;

  // Close the same way, never cutting back into the matched stretch.
  const limit = Math.min(source.length, at(first) + MAX_EXCERPT_LENGTH);
  let last = boundaryIndex(boundaries, limit);
  if (at(last) > limit) last -= 1;
  if (last < count && !isBreak(last)) {
    const floor = Math.max(first, boundaryIndex(boundaries, anchor.end));
    let candidate = last;
    while (candidate > floor && !isBreak(candidate - 1)) candidate -= 1;
    if (candidate > floor) last = candidate;
  }
  while (last > first && isBreak(last - 1)) last -= 1;

  const sourceStart = at(first);
  const sourceEnd = at(last);
  const highlights = mergeSpans(matches)
    .filter((span) => span.start < sourceEnd && span.end > sourceStart)
    .map((span) => ({
      start: Math.max(span.start, sourceStart) - sourceStart,
      end: Math.min(span.end, sourceEnd) - sourceStart,
    }));

  return {
    text: source.slice(sourceStart, sourceEnd),
    highlights,
    sourceStart,
    sourceEnd,
    truncatedStart: source.slice(0, sourceStart).trim() !== '',
    truncatedEnd: source.slice(sourceEnd).trim() !== '',
  };
}

function selectText(
  entry: HandbookEntry,
  lang: HandbookLanguage,
): { text: HandbookText; language: HandbookLanguage; fallback: boolean } {
  if (lang !== 'fr') return { text: entry.en, language: 'en', fallback: false };
  // A result without a title could not be announced or read.
  if (entry.fr !== undefined && entry.fr.title.trim() !== '') {
    return { text: entry.fr, language: 'fr', fallback: false };
  }
  return { text: entry.en, language: 'en', fallback: true };
}

/**
 * Returns the entries matching every term of `query`, best first.
 *
 * Order: whole title, whole supplied term, word prefixes in the title or terms,
 * then body text. Equal ranks favour translated entries, then the input order.
 * Blank, punctuation-only and overlong queries return an empty array.
 */
export function rankEntries(
  entries: readonly HandbookEntry[],
  query: string,
  lang: HandbookLanguage,
): HandbookResult[] {
  const parsed = parseQuery(query);
  if (parsed === undefined) return [];

  const ranked: { result: HandbookResult; rank: readonly number[] }[] = [];
  for (const entry of entries) {
    const { text, language, fallback } = selectText(entry, lang);
    const indexed = indexText(text);
    const evaluation = evaluate(parsed, indexed);
    if (evaluation === undefined) continue;

    const { hits, match, rank } = evaluation;
    const matchedTerms = indexed.terms
      .map((term, position) => ({
        text: term.source,
        highlights: mergeSpans(hits.flatMap((hit) => hit.terms[position] ?? [])),
      }))
      .filter((term) => term.highlights.length > 0);

    ranked.push({
      rank: [...rank, fallback ? 1 : 0],
      result: {
        id: entry.id,
        language,
        fallback,
        match,
        title: {
          text: indexed.title.source,
          highlights: mergeSpans(hits.flatMap((hit) => hit.title)),
        },
        excerpt: buildExcerpt(
          indexed.body,
          hits.flatMap((hit) => hit.body),
        ),
        matchedTerms,
      },
    });
  }

  // Array.prototype.sort is stable, which preserves the input order of ties.
  return ranked.sort((a, b) => compareRanks(a.rank, b.rank)).map(({ result }) => result);
}
