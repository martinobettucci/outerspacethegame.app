/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/**
 * Build-time proof that French captions were actually translated.
 *
 * The input is two lists of captions collected from the same screens, one per
 * language. Captions are paired by `kind` and `key`, never by position, and each
 * pair is reduced to its words: numbers, dates, durations, symbols and technical
 * identifiers are set aside as values that may legitimately differ or coincide.
 *
 * Everything here is pure and runs in time proportional to the text length. The
 * text is scanned by hand; regular expressions only classify single characters or
 * split on whitespace, so there is nothing to backtrack over.
 */

export type CaptionKind = 'visible' | 'title' | 'aria-label' | 'placeholder' | 'alt';

export interface Caption {
  /** Stable path to a control or text node, independent of its position. */
  readonly key: string;
  readonly kind: CaptionKind;
  readonly text: string;
  /** Marks code, user names and other content that is never translated. */
  readonly ignore?: boolean;
}

export type FindingReason =
  /** Same words and same values. */
  | 'unchanged'
  /** Same words; only numbers, dates, durations or symbols differ. */
  | 'only-values-differ'
  /** Partly translated, but a long English passage remains. */
  | 'shared-english-sentence';

export interface Finding {
  readonly key: string;
  readonly kind: CaptionKind;
  readonly original: string;
  readonly translated: string;
  readonly reason: FindingReason;
}

export interface UntranslatedPairsOptions {
  /**
   * Names of characters, places or works that stay identical in both languages.
   * Matched on whole words, respecting case and accents; the all-capitals form is
   * accepted too, since styled text may be captured that way.
   */
  readonly allow?: readonly string[];
}

/** Length, in words, from which a shared passage counts as long. */
const PASSAGE_WORDS = 5;
/** A shorter passage counts only when it is a complete sentence on both sides. */
const COMPLETE_SENTENCE_WORDS = 4;
/** Words in a passage that must be neither names nor shared vocabulary. */
const PASSAGE_EVIDENCE = 3;
/** Longest letter prefix read as an identifier when digits follow: CO2, NGC224. */
const CODE_PREFIX_LETTERS = 3;

const wordSet = (words: string): ReadonlySet<string> =>
  new Set(words.split(' ').filter((word) => word !== ''));

/**
 * Words spelled identically, accents included, with the same meaning in both
 * languages. Lower case, singular; a plain plural in "s" is accepted as well.
 * Words whose meaning or usual interface translation differs are left out.
 */
const SHARED_WORDS: ReadonlySet<string> = new Set([
  // Spaceflight and science
  ...wordSet('navigation station mission exploration propulsion rotation radiation gravitation'),
  ...wordSet('attraction collision explosion interception invasion transmission communication'),
  ...wordSet('altitude latitude longitude magnitude amplitude distance surface atmosphère'),
  ...wordSet('satellite capsule module cargo radar laser plasma robot drone fusion fission fuselage'),
  ...wordSet('nova supernova quasar pulsar cosmos ion photon proton neutron'),
  ...wordSet('uranium lithium iridium cobalt nickel argon mars jupiter uranus neptune titan'),
  ...wordSet('alpha beta gamma delta epsilon sigma'),
  // Administration and society
  ...wordSet('administration section service agent client document signature inspection audit'),
  ...wordSet('commission constitution justice police nation province village alliance empire'),
  ...wordSet('population pollution innovation production construction extraction expansion'),
  ...wordSet('transport destination direction position zone base port site plan protection'),
  ...wordSet('destruction occupation combat force danger impact attention urgent'),
  // Economy
  ...wordSet('transaction option volume capital budget finance inflation liquidation acquisition'),
  ...wordSet('compensation allocation participation variation fluctuation expiration'),
  ...wordSet('euro dollar million taxes'),
  // Interface
  ...wordSet('menu page image message code date type format mode version description introduction'),
  ...wordSet('conclusion configuration application installation simulation session permission'),
  ...wordSet('notification information conversation discussion invitation condition question'),
  ...wordSet('solution action contact guide note article journal archive avatar album radio audio'),
  ...wordSet('microphone internet zoom pause test source structure machine science culture nature'),
  ...wordSet('score bonus secret silence absence total maximum minimum standard normal simple'),
  ...wordSet('double triple rare unique stable visible minute info max min vs etc'),
  // Plurals whose singulars differ
  ...wordSet('galaxies colonies technologies industries batteries anomalies'),
  // Abbreviations used as such in both languages
  ...wordSet('ok id gps xp mk pdf csv url html json api'),
]);

/** Frequent English words that are not French, required to call a passage English. */
const ENGLISH_MARKERS = wordSet(
  'the of and is are was were be been has have had will would can cannot could should must ' +
    'your you our their we they my this that these those with without from for to by at into ' +
    'until when while if it its not any before after than then there which who what how',
);

/** Case-sensitive symbols that carry no language, wherever they appear. */
const SYMBOLS = wordSet(
  // Units
  'mm cm km kg kW MW GW TW kWh MWh GWh kPa MPa Hz kHz MHz GHz eV keV MeV GeV TeV dB kN kpc Mpc Δv ' +
    // Chemical elements, minus those that are ordinary English words
    'He Li Ne Na Mg Al Si Cl Ar Ca Ti Fe Co Ni Cu Zn Kr Ag Xe Pt Au Pu Th CO ' +
    // Currencies and time zones
    'EUR USD GBP JPY CHF CAD AUD CNY BTC ETH UTC GMT',
);

/** Case-sensitive symbols recognised only right after a number, as in "5 Go". */
const QUANTITY_SYMBOLS = wordSet(
  'AU UA ly al pc Pa mol rad kt Mt Gt kT MT GT MN kB MB GB TB ko Mo Go To pts pt cr Cr CR bn Bn Md Mrd mph fps',
);

/** Units of time in either language, recognised only right after a number. */
const DURATION_WORDS = wordSet(
  'ms sec secs second seconds seconde secondes min mins minute minutes hr hrs hour hours heure ' +
    'heures day days jour jours wk wks week weeks sem semaine semaines mo month months mois yr yrs ' +
    'year years an ans année années am pm',
);

/** Units of time that are still untranslated when the French text repeats them. */
const ENGLISH_DURATION_WORDS = wordSet(
  'secs second seconds mins hr hrs hour hours day days wk wks week weeks month months yr yrs year years',
);

const ORDINAL_SUFFIXES = wordSet('st nd rd th er re nde ème eme');

const ROMAN_NUMERALS = wordSet('II III IV VI VII VIII IX XI XII XIII XIV XV XVI');

/** Months and full weekday names: next to a number, they make it a date. */
const CALENDAR_WORDS = wordSet(
  'january jan february feb march mar april apr may june jun july jul august aug september sep ' +
    'sept october oct november nov december dec ' +
    'janvier janv février févr fév mars avril avr mai juin juillet juil août septembre octobre ' +
    'novembre décembre déc ' +
    'monday tuesday wednesday thursday friday saturday sunday ' +
    'lundi mardi mercredi jeudi vendredi samedi dimanche',
);

/** English months that are also common words, so they need their capital. */
const CAPITALISED_MONTHS = wordSet('march may');

/** Too ambiguous to signal a date ("Sun 5"), but accepted inside one. */
const WEEKDAY_ABBREVIATIONS = wordSet(
  'mon tue tues wed thu thur thurs fri sat sun lun mer jeu ven sam dim',
);

const LETTER = /^[\p{L}\p{M}]$/u;
const LOWERCASE = /^\p{Ll}$/u;
const DIGIT = /^\p{N}$/u;
const WHITESPACE = /\s+/u;
const INVISIBLE = /[\u00AD\u200B-\u200D\u2060\uFEFF]/gu;

const SENTENCE_BREAKS: ReadonlySet<string> = new Set('.!?…;:•·|—–');
const NUMBER_SEPARATORS: ReadonlySet<string> = new Set(".,:/-'’");
const OPENING_PUNCTUATION: ReadonlySet<string> = new Set('([{<"\'«“‘');

interface Lexeme {
  readonly kind: 'word' | 'number' | 'code' | 'break';
  readonly raw: string;
  /** True for a word attached to the number before it, as in "3rd" or "5s". */
  readonly glued: boolean;
}

interface Word {
  readonly text: string;
  /** False for names and shared vocabulary, which prove nothing when repeated. */
  readonly evidence: boolean;
}

interface Analysis {
  readonly sentences: readonly (readonly Word[])[];
  readonly words: readonly Word[];
  readonly values: readonly string[];
  readonly englishDurations: ReadonlySet<string>;
}

/** Allowed names as sequences of raw lexemes, indexed by the first, longest first. */
type NameIndex = ReadonlyMap<string, readonly (readonly string[])[]>;

const charAt = (chars: readonly string[], index: number): string => chars[index] ?? '';
const isLetter = (char: string): boolean => LETTER.test(char);
const isDigit = (char: string): boolean => DIGIT.test(char);
const isAlphanumeric = (char: string): boolean => isLetter(char) || isDigit(char);

/** Recognises URLs, addresses, handles, file paths and dotted or snake_case names. */
function isTechnical(chars: readonly string[]): boolean {
  let start = 0;
  while (OPENING_PUNCTUATION.has(charAt(chars, start))) start += 1;
  const core = chars.slice(start).join('');

  if (core.includes('://') || core.includes('\\')) return true;
  if (core.length > 1 && core.includes('@')) return true;
  if (core.startsWith('./') || core.startsWith('../') || core.startsWith('~/')) return true;
  // A single leading slash is not enough: "/day" is a rate, not a path.
  if (core.startsWith('/') && core.indexOf('/', 1) > 1) return true;

  return chars.some((char, index) => {
    const before = charAt(chars, index - 1);
    const after = charAt(chars, index + 1);
    if (char === '_') return isAlphanumeric(before) && isAlphanumeric(after);
    // "market.json" and "e.g." qualify; "Saved.Your" is a missing space.
    return char === '.' && isAlphanumeric(before) && LOWERCASE.test(after);
  });
}

function isSentenceBreak(chars: readonly string[], index: number): boolean {
  const char = charAt(chars, index);
  if (char === '-') return chars.length === 1;
  if (!SENTENCE_BREAKS.has(char)) return false;
  return !(isDigit(charAt(chars, index + 1)) && isAlphanumeric(charAt(chars, index - 1)));
}

function scanChunk(chunk: string, lexemes: Lexeme[]): void {
  const chars = Array.from(chunk);

  if (isTechnical(chars)) {
    lexemes.push({ kind: 'code', raw: chunk, glued: false });
    const last = charAt(chars, chars.length - 1);
    if (SENTENCE_BREAKS.has(last)) lexemes.push({ kind: 'break', raw: last, glued: false });
    return;
  }

  let index = 0;
  while (index < chars.length) {
    const char = charAt(chars, index);
    let end = index + 1;

    if (isLetter(char)) {
      while (isLetter(charAt(chars, end))) end += 1;
      const isCode = isDigit(charAt(chars, end)) && end - index <= CODE_PREFIX_LETTERS;
      if (isCode) while (isAlphanumeric(charAt(chars, end))) end += 1;
      lexemes.push({
        kind: isCode ? 'code' : 'word',
        raw: chars.slice(index, end).join(''),
        glued: isDigit(charAt(chars, index - 1)),
      });
    } else if (isDigit(char)) {
      while (
        isDigit(charAt(chars, end)) ||
        (NUMBER_SEPARATORS.has(charAt(chars, end)) && isDigit(charAt(chars, end + 1)))
      ) {
        end += 1;
      }
      lexemes.push({ kind: 'number', raw: chars.slice(index, end).join(''), glued: false });
    } else if (isSentenceBreak(chars, index)) {
      lexemes.push({ kind: 'break', raw: char, glued: false });
    }

    index = end;
  }
}

function scan(text: string): Lexeme[] {
  const lexemes: Lexeme[] = [];
  for (const line of text.normalize('NFC').replace(INVISIBLE, '').split('\n')) {
    // A blank line separates paragraphs; a single newline is only source wrapping.
    if (line.trim() === '') lexemes.push({ kind: 'break', raw: '\n', glued: false });
    for (const chunk of line.split(WHITESPACE)) {
      if (chunk !== '') scanChunk(chunk, lexemes);
    }
  }
  return lexemes;
}

function indexNames(allow: readonly string[]): NameIndex {
  const index = new Map<string, string[][]>();
  for (const name of new Set(allow.flatMap((entry) => [entry, entry.toUpperCase()]))) {
    const lexemes = scan(name);
    while (lexemes[0]?.kind === 'break') lexemes.shift();
    while (lexemes[lexemes.length - 1]?.kind === 'break') lexemes.pop();

    const sequence = lexemes.map((lexeme) => lexeme.raw);
    const [first] = sequence;
    if (first === undefined) continue;
    const sequences = index.get(first);
    if (sequences) sequences.push(sequence);
    else index.set(first, [sequence]);
  }
  for (const sequences of index.values()) sequences.sort((a, b) => b.length - a.length);
  return index;
}

function markNames(lexemes: readonly Lexeme[], names: NameIndex): boolean[] {
  const named = lexemes.map(() => false);
  let index = 0;
  while (index < lexemes.length) {
    const start = index;
    const match = names
      .get(lexemes[start]?.raw ?? '')
      ?.find((sequence) => sequence.every((raw, offset) => lexemes[start + offset]?.raw === raw));
    const length = match?.length ?? 0;
    named.fill(true, start, start + length);
    index += Math.max(length, 1);
  }
  return named;
}

function isCalendarWord(lexeme: Lexeme | undefined): boolean {
  if (lexeme?.kind !== 'word') return false;
  const lower = lexeme.raw.toLowerCase();
  if (CAPITALISED_MONTHS.has(lower) && lexeme.raw === lower) return false;
  return CALENDAR_WORDS.has(lower);
}

/** Accepts what may sit inside a date without being enough to make one. */
function isDateFiller(lexemes: readonly Lexeme[], index: number): boolean {
  const lexeme = lexemes[index];
  if (lexeme?.kind === 'word') {
    const lower = lexeme.raw.toLowerCase();
    return WEEKDAY_ABBREVIATIONS.has(lower) || (lexeme.glued && ORDINAL_SUFFIXES.has(lower));
  }
  // The full stop of an abbreviated month or weekday: "24 déc. 2026".
  const next = lexemes[index + 1];
  return (
    lexeme?.raw === '.' &&
    lexemes[index - 1]?.kind === 'word' &&
    (next?.kind === 'number' || isCalendarWord(next))
  );
}

function markDates(lexemes: readonly Lexeme[], named: readonly boolean[]): boolean[] {
  const dated = lexemes.map(() => false);
  let start = 0;
  while (start < lexemes.length) {
    let end = start;
    let hasNumber = false;
    let hasCalendarWord = false;
    while (end < lexemes.length && named[end] !== true) {
      const lexeme = lexemes[end];
      if (lexeme?.kind === 'number') hasNumber = true;
      else if (isCalendarWord(lexeme)) hasCalendarWord = true;
      else if ((lexeme?.kind === 'break' && end === start) || !isDateFiller(lexemes, end)) break;
      end += 1;
    }
    if (hasNumber && hasCalendarWord) dated.fill(true, start, end);
    start = Math.max(end, start + 1);
  }
  return dated;
}

/** Tells whether a word is really a symbol, a unit or part of a number. */
function isValueWord(lexeme: Lexeme, afterNumber: boolean): boolean {
  const { raw, glued } = lexeme;
  const lower = raw.toLowerCase();
  // Single letters are axes, keys, units or elided articles, never proof by themselves.
  if (raw.length === 1 || SYMBOLS.has(raw) || ROMAN_NUMERALS.has(raw)) return true;
  if (glued && ORDINAL_SUFFIXES.has(lower)) return true;
  return afterNumber && (QUANTITY_SYMBOLS.has(raw) || DURATION_WORDS.has(lower));
}

const isSharedWord = (lower: string): boolean =>
  SHARED_WORDS.has(lower) || (lower.endsWith('s') && SHARED_WORDS.has(lower.slice(0, -1)));

function analyse(text: string, names: NameIndex): Analysis {
  const lexemes = scan(text);
  const named = markNames(lexemes, names);
  const dated = markDates(lexemes, named);

  const sentences: Word[][] = [];
  const values: string[] = [];
  const englishDurations = new Set<string>();
  let sentence: Word[] = [];

  lexemes.forEach((lexeme, index) => {
    const lower = lexeme.raw.toLowerCase();
    if (named[index] === true) {
      if (lexeme.kind !== 'break') sentence.push({ text: lower, evidence: false });
    } else if (dated[index] === true) {
      values.push(lower);
    } else if (lexeme.kind === 'break') {
      if (sentence.length > 0) sentences.push(sentence);
      sentence = [];
    } else {
      const afterNumber = lexemes[index - 1]?.kind === 'number';
      if (lexeme.kind !== 'word' || isValueWord(lexeme, afterNumber)) {
        values.push(lower);
        if (afterNumber && ENGLISH_DURATION_WORDS.has(lower)) englishDurations.add(lower);
      } else {
        sentence.push({ text: lower, evidence: !isSharedWord(lower) });
      }
    }
  });
  if (sentence.length > 0) sentences.push(sentence);

  return { sentences, words: sentences.flat(), values, englishDurations };
}

function isPluralPair(first: string, second: string): boolean {
  const [short, long] = first.length <= second.length ? [first, second] : [second, first];
  return (
    long === `${short}s` ||
    long === `${short}es` ||
    (short.endsWith('y') && long === `${short.slice(0, -1)}ies`)
  );
}

function hasSameWords(english: Analysis, french: Analysis, sameValues: boolean): boolean {
  return (
    english.words.length === french.words.length &&
    english.words.every((word, index) => {
      const other = french.words[index]?.text ?? '';
      // "3 ships" and "1 ship" are the same caption captured at different times.
      return word.text === other || (!sameValues && isPluralPair(word.text, other));
    })
  );
}

function hasEvidence(english: Analysis, french: Analysis): boolean {
  return (
    english.words.some((word, index) => word.evidence && french.words[index]?.evidence === true) ||
    [...english.englishDurations].some((unit) => french.englishDurations.has(unit))
  );
}

/** Lists the recognisably English passages of a text, in a comparable form. */
function englishPassages(analysis: Analysis): Set<string> {
  const passages = new Set<string>();
  const addIfEnglish = (words: readonly Word[]): void => {
    const evidence = words.filter((word) => word.evidence);
    if (evidence.length < PASSAGE_EVIDENCE) return;
    if (!evidence.some((word) => ENGLISH_MARKERS.has(word.text))) return;
    passages.add(words.map((word) => word.text).join(' '));
  };

  for (const sentence of analysis.sentences) {
    if (sentence.length === COMPLETE_SENTENCE_WORDS) addIfEnglish(sentence);
    for (let start = 0; start + PASSAGE_WORDS <= sentence.length; start += 1) {
      addIfEnglish(sentence.slice(start, start + PASSAGE_WORDS));
    }
  }
  return passages;
}

function findReason(english: Analysis, french: Analysis): FindingReason | undefined {
  const sameValues =
    english.values.length === french.values.length &&
    english.values.every((value, index) => value === french.values[index]);

  if (hasSameWords(english, french, sameValues)) {
    if (!hasEvidence(english, french)) return undefined;
    return sameValues ? 'unchanged' : 'only-values-differ';
  }

  const remaining = englishPassages(french);
  if (remaining.size === 0) return undefined;
  const shared = [...englishPassages(english)].some((passage) => remaining.has(passage));
  return shared ? 'shared-english-sentence' : undefined;
}

/**
 * Lists the French captions that still carry their English text.
 *
 * Captions without a counterpart of the same `kind` and `key` are skipped, as are
 * pairs in which either side is marked `ignore`. When a `kind` and `key` occur more
 * than once, each English caption is compared with every French one and reported at
 * most once. Findings follow the order of `english`.
 */
export function untranslatedPairs(
  english: readonly Caption[],
  french: readonly Caption[],
  options: UntranslatedPairsOptions = {},
): Finding[] {
  const names = indexNames(options.allow ?? []);

  // Nested maps keep any character legal in a key, with no separator to collide with.
  const frenchByKind = new Map<CaptionKind, Map<string, Caption[]>>();
  for (const caption of french) {
    if (caption.ignore === true) continue;
    const byKey = frenchByKind.get(caption.kind) ?? new Map<string, Caption[]>();
    frenchByKind.set(caption.kind, byKey);
    const captions = byKey.get(caption.key);
    if (captions) captions.push(caption);
    else byKey.set(caption.key, [caption]);
  }

  const findings: Finding[] = [];
  const reported = new Set<string>();

  for (const { key, kind, text: original, ignore } of english) {
    if (ignore === true) continue;
    const candidates = frenchByKind.get(kind)?.get(key);
    if (!candidates) continue;

    const source = analyse(original, names);
    for (const { text: translated } of candidates) {
      const reason = findReason(source, analyse(translated, names));
      if (reason === undefined) continue;
      const identity = JSON.stringify([kind, key, original, translated]);
      if (!reported.has(identity)) {
        reported.add(identity);
        findings.push({ key, kind, original, translated, reason });
      }
      break;
    }
  }

  return findings;
}
