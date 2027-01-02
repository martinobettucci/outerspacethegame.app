/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
/**
 * Accessible two-line captions for an in-game TV receiver. Pure: no DOM, timers or mutable module state.
 * Compile once with captions(), then call captionAt() with the game clock each frame.
 *
 * TEXT     Breakable whitespace runs become one space; every other character, controls included, is kept
 *          verbatim. Lines are plain text: draw them as text, never as markup.
 * WRAPS    A wrap replaces one space, or nothing when an oversized word is split. No hyphen is ever added.
 * WIDTHS   Every candidate line is measured as a complete string, so kerning and shaping are respected.
 *          - width NaN, zero or negative: RangeError. Infinity is valid; the 42-grapheme limit still applies.
 *          - measure() returning NaN or a negative number: RangeError. It must be deterministic.
 *          - A phrase such as "3 1/2 km" wider than the line splits at its spaces.
 *          - A word wider than the line splits after a hyphen, dash or slash, then between graphemes.
 *          - One grapheme wider than the line gets its own line and OVERFLOWS: the only possible overflow.
 *            Callers wanting to avoid it must supply a width at least as wide as their widest glyph.
 * TIME     Cues are contiguous, half-open [start, end) intervals covering exactly [0, duration).
 *          A duration that is NaN, infinite, zero or negative raises RangeError.
 */
export type Cue = { start: number; end: number; lines: readonly string[] };

type Stop = 0 | 1 | 2 | 3 | 4;
type Fits = (text: string) => boolean;
type Piece = {
  readonly text: string;
  readonly gap: '' | ' ';
  readonly size: number;
  readonly weight: number;
  readonly stop: Stop;
  readonly breakCost: number;
};
type Row = {
  readonly end: number;
  readonly text: string;
  readonly size: number;
  readonly weight: number;
  readonly inner: number;
  readonly last: Piece;
};
type Plan = {
  readonly cost: number;
  readonly lines: readonly string[];
  readonly weight: number;
  readonly next: Plan | undefined;
};

const INSIDE = 0,
  WORD = 1,
  COMMA = 2,
  CLAUSE = 3,
  SENTENCE = 4;
/** Indexed by Stop. Pauses are in spoken-letter units; break costs are relative layout penalties. */
const PAUSE = [0, 1, 4, 6, 10] as const;
const BREAK = [90, 40, 14, 6, 0] as const;
const LINE_LIMIT = 42;
const CUE_COST = 30;
const SENTENCE_IN_LINE = 45;
const SENTENCE_AT_TURN = 35;
const DANGLING_COST = 25;
const SKEW_COST = 20;
const MIN_SECONDS = 1.2;
const FLASH_COST = 60;

const SEGMENTER = new Intl.Segmenter('und', { granularity: 'grapheme' });
const NO_BREAK = /^[\u00A0\u2007\u202F\uFEFF]+$/u;
const SOFT_BREAK = /^[-‐–—/。！？、，\u00A0\u2007\u202F]$/u;
const CJK_STOP = /[。！？、，]$/u;
const TRAILING = /[—…。！？、，\p{Pe}\p{Pf}"']+$/u;
const TITLE = /^[^\p{L}\p{N}]*(?:Dr|Mr|Mrs|Ms|Prof|Capt|Cmdr|Lt|Sgt|Gen|Col)\.$/u;
const INITIALS = /^[^\p{L}\p{N}]*(?!I\.$)(?:\p{Lu}\.)+$/u;
const ABBREVIATION = /(?:^|[^\p{L}])(?:e\.g|i\.e|etc|approx|vs|est)\.$/iu;
const DANGLING =
  /^(?:an?|the|of|to|in|on|at|by|for|from|with|into|and|or|but|nor|as|if|than|is|are|was|were|my|your|his|her|its|our|their|this|that)$/iu;
const NUMBER = /^[^\p{L}\p{N}]*\p{N}(?:[\p{N}.,:/⁄'’×–-]*\p{N})?$/u;
const STARTS_NUMBER = /^[^\p{L}\p{N}]*\p{N}/u;
const CURRENCY = /^[^\p{L}\p{N}]*(?:\p{Sc}|USD|EUR|GBP|JPY|CR)$/u;
const MAGNITUDE = /^(?:hundred|thousand|million|billion|trillion)$/iu;
const NUMBER_TAIL = /^(?:\d{3}(?!\d)|\d+[/⁄]\d+|[¼-¾⅐-⅞])/u;
const UNIT = new RegExp(
  '^(?:%|‰|\\p{Sc}|°[CFK]?|[kcmnµ]?m|[kmµ]?g|[km]?l|ft|mi|mph|kph|ly|au|pc|[mµn]?s|secs?|seconds?' +
    '|mins?|minutes?|h|hrs?|hours?|days?|weeks?|years?|[kmg]?hz|[kmgt]?w|[kmg]?wh|[kmgt]?b|k?v|k' +
    '|am|pm|a\\.m|p\\.m|credits?|cr|coins?|gold|dollars?|euros?|pounds?|cents?|usd|eur|gbp|jpy' +
    '|percent|degrees?|light-(?:years?|minutes?|seconds?)|(?:kilo)?met(?:er|re)s?|miles?|tons?|tonnes?' +
    '|hundred|thousand|million|billion|trillion)' +
    '(?:/(?:k?m|s|sec|min|h|hr|day|kg|l))?[²³]?[^\\p{L}\\p{N}]*$',
  'iu',
);

const graphemes = (text: string): string[] => Array.from(SEGMENTER.segment(text), (part) => part.segment);

/** Splits only at spaces that are whole graphemes, so a combining mark never loses its base. */
function splitWords(text: string): string[] {
  const clean = text.trim().replace(/\s+/gu, (run) => (NO_BREAK.test(run) ? run : ' '));
  const words: string[] = [];
  let word = '';
  for (const g of graphemes(clean)) {
    if (g !== ' ') word += g;
    else {
      words.push(word);
      word = '';
    }
  }
  if (word !== '') words.push(word);
  return words;
}

/** True when the space between two words should survive: prices, quantities, titles and initials. */
function glued(a: string, b: string): boolean {
  if (TITLE.test(a) || INITIALS.test(a)) return true;
  if (CURRENCY.test(a) || /^nos?\.$/iu.test(a)) return STARTS_NUMBER.test(b);
  if (NUMBER.test(a)) return UNIT.test(b) || NUMBER_TAIL.test(b);
  return MAGNITUDE.test(a) && UNIT.test(b);
}

function boundary(word: string, next: string): Stop {
  const lower = /^\p{Ll}/u.test(next);
  if (/[.!?…。！？][\p{Pe}\p{Pf}"']*$/u.test(word)) {
    if (lower && ABBREVIATION.test(word)) return WORD;
    return lower && /(?:\.\.|[…!?])[\p{Pe}\p{Pf}"']*$/u.test(word) ? CLAUSE : SENTENCE;
  }
  if (/(?:[;:—–]|^-)[\p{Pe}\p{Pf}"']*$/u.test(word)) return CLAUSE;
  return /[,、，][\p{Pe}\p{Pf}"']*$/u.test(word) ? COMMA : WORD;
}

/** Approximate speaking length in letters. Digits, symbols and emoji take longer to say than to print. */
function voice(text: string): number {
  let units = 0;
  for (const g of graphemes(text.replace(TRAILING, ''))) {
    if (/^\p{N}/u.test(g)) units += 4;
    else if (/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(g))
      units += 2.5;
    else if (/^\p{L}/u.test(g)) units += 1;
    else if (/^[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(g)) units += 6;
    else if (/^[\p{Sc}%‰°—…。！？、，]/u.test(g)) units += 5;
  }
  return Math.max(1, units);
}

/** Splits an oversized word after hyphens first, then between graphemes. */
function shatter(word: string, fits: Fits): string[] {
  const out: string[] = [];
  let unit: string[] = [];
  const flush = (): void => {
    let run = '';
    const whole = unit.join('');
    if (fits(whole)) run = whole;
    else
      for (const g of unit) {
        if (run !== '' && !fits(run + g)) {
          out.push(run);
          run = '';
        }
        run += g;
      }
    if (run !== '') out.push(run);
    unit = [];
  };
  for (const g of graphemes(word)) {
    unit.push(g);
    if (unit.length > 1 && SOFT_BREAK.test(g)) flush();
  }
  flush();
  return out;
}

function compile(words: readonly string[], fits: Fits): Piece[] {
  const pieces: Piece[] = [];
  for (let from = 0, to = 0; from < words.length; from = to) {
    to = from + 1;
    while (to < words.length && glued(words[to - 1] ?? '', words[to] ?? '')) to++;
    const group = words.slice(from, to);
    const phrase = group.join(' ');
    const parts = fits(phrase) && graphemes(phrase).length <= LINE_LIMIT ? [phrase] : group;
    parts.forEach((part, p) => {
      const final = p === parts.length - 1 ? boundary(part, words[to] ?? '') : INSIDE;
      const bits = fits(part) ? [part] : shatter(part, fits);
      bits.forEach((text, b) => {
        const stop: Stop =
          b === bits.length - 1 ? final : CJK_STOP.test(text) ? boundary(text, '') : INSIDE;
        pieces.push({
          text,
          gap: b === 0 && pieces.length > 0 ? ' ' : '',
          size: graphemes(text).length,
          weight: voice(text) + PAUSE[stop],
          stop,
          breakCost: BREAK[stop] + (stop === WORD && DANGLING.test(text) ? DANGLING_COST : 0),
        });
      });
    });
  }
  return pieces;
}

/** Every permitted line starting at `from`. A lone piece is always allowed, so a layout always exists. */
function rowsFrom(pieces: readonly Piece[], from: number, fits: Fits): Row[] {
  const rows: Row[] = [];
  let text = '',
    size = 0,
    weight = 0,
    inner = 0;
  for (const [offset, last] of pieces.slice(from, from + LINE_LIMIT).entries()) {
    const gap = offset === 0 ? '' : last.gap;
    text += gap + last.text;
    size += gap.length + last.size;
    weight += last.weight;
    if (offset > 0 && (size > LINE_LIMIT || !fits(text))) break;
    rows.push({ end: from + offset + 1, text, size, weight, inner, last });
    if (last.stop === SENTENCE) inner += SENTENCE_IN_LINE;
  }
  return rows;
}

/** Compiles deeply frozen cues. Blank text yields no cues. Text over 450 characters is never truncated. */
export function captions(
  text: string,
  duration: number,
  width: number,
  measure: (s: string) => number,
): readonly Cue[] {
  if (!(duration > 0 && duration < Infinity)) throw new RangeError('duration must be positive and finite');
  if (!(width > 0)) throw new RangeError('width must be greater than zero');
  const known = new Map<string, number>();
  const fits: Fits = (s) => {
    const size = known.get(s) ?? measure(s);
    if (!(size >= 0)) throw new RangeError('measure must return a non-negative number');
    known.set(s, size);
    return size <= width;
  };
  const pieces = compile(splitWords(text), fits);
  const total = pieces.reduce((sum, piece) => sum + piece.weight, 0);
  const rows = pieces.map((_, i) => rowsFrom(pieces, i, fits));
  const plans: (Plan | undefined)[] = pieces.map(() => undefined);
  for (let i = pieces.length - 1; i >= 0; i--) {
    const offer = (row: Row, lines: readonly string[], weight: number, layout: number): void => {
      const next = plans[row.end];
      const flash = Math.max(0, MIN_SECONDS - (weight / total) * duration) * FLASH_COST;
      const cost = CUE_COST + layout + flash + (next ? row.last.breakCost + next.cost : 0);
      const best = plans[i];
      if (!best || cost < best.cost) plans[i] = { cost, lines, weight, next };
    };
    for (const a of rows[i] ?? []) {
      offer(a, [a.text], a.weight, a.inner);
      const turn = a.last.stop === SENTENCE ? SENTENCE_AT_TURN : a.last.breakCost / 2;
      for (const b of rows[a.end] ?? []) {
        const skew = (a.size - b.size) / (a.size + b.size);
        offer(
          b,
          [a.text, b.text],
          a.weight + b.weight,
          a.inner + b.inner + turn + skew * skew * SKEW_COST,
        );
      }
    }
  }
  const cues: Cue[] = [];
  let spoken = 0,
    start = 0;
  for (let plan: Plan | undefined = plans[0]; plan; plan = plan.next) {
    spoken += plan.weight;
    const end = plan.next ? duration * (spoken / total) : duration;
    cues.push(Object.freeze({ start, end, lines: Object.freeze(plan.lines) }));
    start = end;
  }
  return Object.freeze(cues);
}

/** Index of the cue active at `elapsed` seconds, or -1 before, after, in a gap, or for NaN. O(log n). */
export function captionAt(cues: readonly Cue[], elapsed: number): number {
  let low = 0,
    high = cues.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const cue = cues[middle];
    if (cue && cue.start <= elapsed) low = middle + 1;
    else high = middle;
  }
  const active = cues[low - 1];
  return active && elapsed < active.end ? low - 1 : -1;
}
