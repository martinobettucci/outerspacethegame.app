/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/**
 * Interactive search over the fleet roster.
 *
 * A query is a list of space-separated terms that must all match. Terms may be
 * quoted, restricted to a field (`port:`, `nom:`…) or negated with a leading
 * dash. Every string is a valid query: whatever is still being typed and has no
 * value yet is ignored, so the list never empties because of a lone `-`.
 *
 * Player text is only ever compared as a string, never compiled to a RegExp.
 */

export interface SearchRow {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly hull: string;
  readonly port: string;
  readonly status: string;
}

/** `any` is a plain term; `code` covers both the callsign and the id. */
export type FleetSearchField = 'any' | 'name' | 'code' | 'hull' | 'port' | 'status';

export interface FleetSearchTerm {
  readonly field: FleetSearchField;
  /** The value as typed, without its dash, known field name or quotes. */
  readonly text: string;
  /** The folded value that is compared with the rows. Never empty. */
  readonly needle: string;
  readonly negated: boolean;
  readonly quoted: boolean;
  /** Written `#7F` or `0x7F`: looks at callsigns and ids only. */
  readonly callsignOnly: boolean;
}

export interface FleetSearch {
  readonly terms: readonly FleetSearchTerm[];
  /** A quote is still open, or a dash, field or hex marker has no value yet. */
  readonly incomplete: boolean;
  /** The query exceeded a limit, so its end was ignored. */
  readonly truncated: boolean;
}

export const MAX_QUERY_LENGTH = 256;
export const MAX_QUERY_TERMS = 16;
/** Characters of each row value that are searched. */
export const MAX_VALUE_LENGTH = 512;

/**
 * Plain hexadecimal terms match the start of an id only from this length.
 * Otherwise a short word such as `de` would surface unrelated ids.
 */
const MIN_PLAIN_ID_PREFIX = 4;

const FIELDS: ReadonlyMap<string, FleetSearchField> = new Map([
  ['port', 'port'],
  ['quai', 'port'],
  ['name', 'name'],
  ['nom', 'name'],
  ['id', 'code'],
  ['code', 'code'],
  ['hull', 'hull'],
  ['coque', 'hull'],
  ['status', 'status'],
  ['etat', 'status'],
]);

/** Opening quote to the characters that close it. Apostrophes are not quotes. */
const QUOTES: ReadonlyMap<string, string> = new Map([
  ['"', '"'],
  ['\u201C', '\u201D'],
  ['\u201E', '\u201C\u201D'],
  ['\u00AB', '\u00BB'],
]);

/** Hyphen-minus and the dashes that keyboards and autocorrect substitute. */
const DASHES = '-\u2010\u2011\u2012\u2013\u2014\u2212';

/** Letters that Unicode decomposition leaves whole. */
const LETTERS: ReadonlyMap<string, string> = new Map([
  ['œ', 'oe'],
  ['æ', 'ae'],
  ['ß', 'ss'],
  ['ø', 'o'],
  ['ł', 'l'],
  ['đ', 'd'],
  ['ς', 'σ'],
]);

// Text folding

/** Drops case, accents, ligatures and invisible characters. */
function foldLetters(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .replace(/[œæßøłđς]/g, (letter) => LETTERS.get(letter) ?? letter);
}

/** Folds letters and turns each run of punctuation or spaces into one space. */
function fold(value: string): string {
  return foldLetters(value)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function withoutSpaces(folded: string): string {
  return folded.replaceAll(' ', '');
}

function isHex(value: string): boolean {
  return /^[0-9a-f]+$/.test(value);
}

/** Makes `7F-3A`, `7f3a` and `0x7F3A` equal. */
function callsignKey(folded: string): string {
  const compact = withoutSpaces(folded);
  return compact.startsWith('0x') && isHex(compact.slice(2)) ? compact.slice(2) : compact;
}

function withoutLeadingZeros(key: string): string {
  return key.replace(/^0+(?=.)/, '');
}

// Parsing

interface Atom {
  /** Everything before the opening quote, or the whole atom without quotes. */
  readonly head: string;
  readonly quotedText: string | undefined;
  readonly openQuote: boolean;
  readonly end: number;
}

function isSpace(character: string): boolean {
  return character.trim() === '';
}

/** Reads up to a space. A quote counts only at the start or after a colon. */
function readAtom(input: string, start: number): Atom {
  let at = start;
  while (at < input.length && !isSpace(input.charAt(at))) {
    const closers = QUOTES.get(input.charAt(at));
    if (closers !== undefined && (at === start || input.charAt(at - 1) === ':')) {
      let close = at + 1;
      while (close < input.length && !closers.includes(input.charAt(close))) close += 1;
      return {
        head: input.slice(start, at),
        quotedText: input.slice(at + 1, close),
        openQuote: close >= input.length,
        end: Math.min(close + 1, input.length),
      };
    }
    at += 1;
  }
  return { head: input.slice(start, at), quotedText: undefined, openQuote: false, end: at };
}

/**
 * Returns the digits of `#7F` or `0x7F`, an empty string when only the marker
 * has been typed, and undefined when the text is not marked hexadecimal.
 */
function readMarkedHex(text: string): string | undefined {
  const folded = foldLetters(text);
  const hasHash = folded.startsWith('#');
  const body = hasHash ? folded.slice(1) : folded;
  const hasPrefix = body.startsWith('0x');
  if (!hasHash && !hasPrefix) return undefined;
  const digits = hasPrefix ? body.slice(2) : body;
  return digits === '' || isHex(digits) ? digits : undefined;
}

function toTerm(atom: Atom, negated: boolean): FleetSearchTerm {
  const { head, quotedText } = atom;
  const colon = head.indexOf(':');
  const known = colon > 0 ? FIELDS.get(foldLetters(head.slice(0, colon))) : undefined;
  const field = known ?? 'any';
  // An unknown field name is ordinary text and stays in one piece with its value.
  const text = (known === undefined ? head : head.slice(colon + 1)) + (quotedText ?? '');
  const quoted = quotedText !== undefined;
  const mayBeHex = !quoted && (field === 'any' || field === 'code');
  const hex = mayBeHex ? readMarkedHex(text) : undefined;
  return {
    field,
    text,
    needle: hex ?? fold(text),
    negated,
    quoted,
    callsignOnly: hex !== undefined,
  };
}

/** Parses any text, including half-typed queries. Never throws. */
export function parseFleetSearch(text: string): FleetSearch {
  const source = text.trim();
  const clipped = source.length > MAX_QUERY_LENGTH;
  const input = source.slice(0, MAX_QUERY_LENGTH).replace(/\p{Cf}/gu, '');
  const endsInsideWord = clipped && !isSpace(source.charAt(MAX_QUERY_LENGTH));

  const terms: FleetSearchTerm[] = [];
  let incomplete = false;
  let truncated = clipped;
  let at = 0;

  while (at < input.length) {
    if (isSpace(input.charAt(at))) {
      at += 1;
      continue;
    }
    if (terms.length >= MAX_QUERY_TERMS) {
      truncated = true;
      break;
    }

    const start = at;
    while (at < input.length && DASHES.includes(input.charAt(at))) at += 1;
    const negated = at > start;
    const atom = readAtom(input, at);
    at = atom.end;

    // A term cut by the length limit could mean something else entirely:
    // `-aurore` cut to `-a` would hide most of the fleet.
    const cut = clipped && at === input.length && (atom.openQuote || endsInsideWord);
    if (cut && (negated || terms.length > 0)) break;

    const term = toTerm(atom, negated);
    if (atom.openQuote || term.text === '' || (term.callsignOnly && term.needle === '')) {
      incomplete = true;
    }
    if (term.needle !== '') terms.push(term);
  }

  return { terms, incomplete, truncated };
}

// Matching

/** Lower is better. A row's tier decides its place in the results. */
const EXACT_CALLSIGN = 0;
const EXACT_NAME = 1;
const PREFIX = 2;
const PARTIAL = 3;
const NO_MATCH = 4;

interface FoldedText {
  readonly text: string;
  readonly compact: string;
}

interface FoldedRow {
  readonly source: SearchRow;
  readonly idKey: string;
  readonly codeKey: string;
  readonly codeDigits: string;
  readonly name: FoldedText;
  readonly hull: FoldedText;
  readonly port: FoldedText;
  readonly status: FoldedText;
}

interface Needle extends FoldedText {
  readonly key: string;
  readonly digits: string;
}

interface CompiledTerm extends Needle {
  readonly field: FleetSearchField;
  readonly negated: boolean;
  readonly callsignOnly: boolean;
  /** Whether this term influences the order as well as the filtering. */
  readonly ranks: boolean;
}

function foldValue(value: string): FoldedText {
  const text = fold(value.slice(0, MAX_VALUE_LENGTH));
  return { text, compact: withoutSpaces(text) };
}

/** Folding dominates the cost of a keystroke, so it is kept between searches. */
const foldedRows = new WeakMap<SearchRow, FoldedRow>();

function foldRow(row: SearchRow): FoldedRow {
  const { id, name, code, hull, port, status } = row;
  const cached = foldedRows.get(row);
  // Comparing the values keeps the cache right if a row is edited in place.
  if (
    cached !== undefined &&
    cached.source.id === id &&
    cached.source.name === name &&
    cached.source.code === code &&
    cached.source.hull === hull &&
    cached.source.port === port &&
    cached.source.status === status
  ) {
    return cached;
  }
  const codeKey = callsignKey(foldValue(code).text);
  const folded: FoldedRow = {
    source: { id, name, code, hull, port, status },
    idKey: callsignKey(foldValue(id).text),
    codeKey,
    codeDigits: withoutLeadingZeros(codeKey),
    name: foldValue(name),
    hull: foldValue(hull),
    port: foldValue(port),
    status: foldValue(status),
  };
  foldedRows.set(row, folded);
  return folded;
}

function toNeedle(folded: string): Needle {
  const key = callsignKey(folded);
  return {
    text: folded,
    compact: withoutSpaces(folded),
    key,
    digits: withoutLeadingZeros(key),
  };
}

function textTier(value: FoldedText, needle: Needle): number {
  if (value.text.startsWith(needle.text) || value.compact.startsWith(needle.compact)) {
    return PREFIX;
  }
  return value.text.includes(needle.text) ? PARTIAL : NO_MATCH;
}

function nameTier(row: FoldedRow, needle: Needle): number {
  return row.name.compact === needle.compact ? EXACT_NAME : textTier(row.name, needle);
}

function callsignTier(row: FoldedRow, term: CompiledTerm): number {
  const { key } = term;
  if (row.codeKey === key || row.idKey === key) return EXACT_CALLSIGN;
  // `#7F` names the number, so 007F is that callsign. A bare `7f` may be text.
  if (row.codeDigits === term.digits) return term.callsignOnly ? EXACT_CALLSIGN : PREFIX;
  if (row.codeKey.startsWith(key)) return PREFIX;

  const aimsAtId = term.callsignOnly || term.field === 'code';
  const mayStartId = aimsAtId || (key.length >= MIN_PLAIN_ID_PREFIX && isHex(key));
  if (mayStartId && row.idKey.startsWith(key)) return PREFIX;

  if (row.codeKey.includes(key)) return PARTIAL;
  return term.field === 'code' && row.idKey.includes(key) ? PARTIAL : NO_MATCH;
}

function termTier(row: FoldedRow, term: CompiledTerm): number {
  if (term.callsignOnly) return callsignTier(row, term);
  switch (term.field) {
    case 'code':
      return callsignTier(row, term);
    case 'name':
      return nameTier(row, term);
    case 'hull':
      return textTier(row.hull, term);
    case 'port':
      return textTier(row.port, term);
    case 'status':
      return textTier(row.status, term);
    case 'any':
      return Math.min(
        callsignTier(row, term),
        nameTier(row, term),
        textTier(row.hull, term),
        textTier(row.port, term),
        textTier(row.status, term),
      );
  }
}

/** Lets `le redoutable`, typed without quotes, rank as that exact name. */
function phraseTier(row: FoldedRow, phrase: Needle): number {
  if (row.codeKey === phrase.key) return EXACT_CALLSIGN;
  return nameTier(row, phrase);
}

function isIdentityTerm(term: FleetSearchTerm): boolean {
  return term.field === 'any' || term.field === 'name' || term.field === 'code';
}

function compileTerms(terms: readonly FleetSearchTerm[]): readonly CompiledTerm[] {
  // In `aur port:brest` the port only filters: the ship's name sets the order.
  const hasIdentity = terms.some((term) => !term.negated && isIdentityTerm(term));
  return terms.map((term) => ({
    ...toNeedle(term.needle),
    field: term.field,
    negated: term.negated,
    callsignOnly: term.callsignOnly,
    ranks: !term.negated && (!hasIdentity || isIdentityTerm(term)),
  }));
}

function compilePhrase(terms: readonly FleetSearchTerm[]): Needle | undefined {
  const words = terms.filter((term) => term.field === 'any' && !term.negated && !term.callsignOnly);
  return words.length > 1 ? toNeedle(words.map((term) => term.needle).join(' ')) : undefined;
}

/**
 * One exact term is enough for an exact tier. The prefix tier needs every
 * ranking term to be a prefix, or the unquoted words to start the name together.
 */
function rowTier(
  row: FoldedRow,
  terms: readonly CompiledTerm[],
  phrase: Needle | undefined,
): number {
  let best = NO_MATCH;
  let worst = PREFIX;
  for (const term of terms) {
    const tier = termTier(row, term);
    if (term.negated ? tier !== NO_MATCH : tier === NO_MATCH) return NO_MATCH;
    if (!term.ranks) continue;
    best = Math.min(best, tier);
    worst = Math.max(worst, tier);
  }
  if (phrase !== undefined) {
    const tier = phraseTier(row, phrase);
    best = Math.min(best, tier);
    if (tier <= PREFIX) worst = PREFIX;
  }
  return best <= EXACT_NAME ? best : worst;
}

/**
 * Returns the matching rows: exact callsign, then exact name, then prefixes,
 * then partial matches. Rows of equal tier keep their input order. When an id
 * is repeated, only its first row is considered. The input is not modified.
 */
export function runFleetSearch(rows: readonly SearchRow[], text: string): SearchRow[] {
  const parsed = parseFleetSearch(text);
  const terms = compileTerms(parsed.terms);
  const phrase = compilePhrase(parsed.terms);

  const seen = new Set<string>();
  const callsigns: SearchRow[] = [];
  const names: SearchRow[] = [];
  const prefixes: SearchRow[] = [];
  const partials: SearchRow[] = [];

  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const tier = terms.length === 0 ? PARTIAL : rowTier(foldRow(row), terms, phrase);
    if (tier === EXACT_CALLSIGN) callsigns.push(row);
    else if (tier === EXACT_NAME) names.push(row);
    else if (tier === PREFIX) prefixes.push(row);
    else if (tier === PARTIAL) partials.push(row);
  }

  return [...callsigns, ...names, ...prefixes, ...partials];
}
