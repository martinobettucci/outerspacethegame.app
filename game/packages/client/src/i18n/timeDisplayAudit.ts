/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/**
 * TimeLeakGuard: a read-only check that a page never shows the pace of the
 * world clock to a player.
 *
 * `findTimeLeak` is a pure classifier over text. `assertPublicTime` feeds it what
 * a player can perceive under a Playwright locator: rendered text, plus the
 * `title` and `aria-label` of visible elements. It only observes the page.
 *
 * Phrases are always searched in English and in French, because an untranslated
 * leak is still a leak. `lang` decides how numbers are read: "×3,600" is 3600 in
 * English and 3.6 in French.
 */
/** Observation only. Playwright supplies a Locator at the boundary. */
export interface Locator {
  all():Promise<Locator[]>;
  locator(selector:string):Locator;
  count():Promise<number>;
  isVisible():Promise<boolean>;
  getAttribute(name:string, options?: {timeout:number}):Promise<string|null>;
  innerText():Promise<string>;
}

export type GuardLanguage = 'en' | 'fr';

export interface PublicTimeOptions {
  /** Language used to read numbers. When omitted, either reading counts. */
  lang?: GuardLanguage;
  /**
   * Clock rate of the world under test. A multiplier standing alone is reported
   * only when it equals this rate. At 1 or below, only multipliers tied to the
   * clock by their wording are reported. Defaults to `DEFAULT_FORBIDDEN_RATE`.
   */
  forbiddenRate?: number;
}

export type TimeLeakReason =
  /** Wording that exposes a clock setting, with or without a number. */
  | 'clock-setting'
  /** A multiplier whose wording ties it to the clock. */
  | 'clock-rate'
  /** A lone multiplier equal to the forbidden rate. */
  | 'bare-rate';

export interface TimeLeak {
  reason: TimeLeakReason;
  /** The offending words only, never the surrounding text. */
  excerpt: string;
}

export const DEFAULT_FORBIDDEN_RATE = 3600;

const MAX_EXCERPT = 80;
const ATTRIBUTES = ['title', 'aria-label'] as const;
const READ_BATCH = 32;
const READ_TIMEOUT_MS = 1_000;
const MAX_PASSES = 3;

// ---------------------------------------------------------------------------
// Vocabulary. Patterns run on folded text: lower case, no accents, plain spaces.
// ---------------------------------------------------------------------------

const NUMBER = String.raw`(?:\d{1,3}(?:[ ,.']\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?: ?k\b)?`;

const RATE =
  String.raw`(?:(?:× ?|x)${NUMBER}(?!\d)` +
  String.raw`|${NUMBER} ?(?:×(?! ?\d)|x\b)` +
  String.raw`|${NUMBER} (?:times|fois) (?:faster|quicker|as fast|real|plus (?:vite|rapide)))`;

/** What may stand between a clock subject and its multiplier. */
const GAP =
  String.raw`(?:[ :=(\[-]|\b(?:at|is|of|to|by|runs|running|set|currently|accelerated` +
  String.raw`|a|est|de|sur|tourne|regle|reglee|fixe|fixee|actuellement|accelere|acceleree)\b){0,12}`;

/**
 * Rejects a subject qualified by any other word: "atomic clock" is cargo and
 * "build time multiplier" is an upgrade, whereas "the clock" is the clock.
 */
const UNQUALIFIED =
  String.raw`(?<!\b(?!(?:the|a|an|this|that|any|our|your|current|at|of|in|on|with|for|and|or|to` +
  String.raw`|game|world|server|universe|real|simulation|simulated|global|public|master|main` +
  String.raw`|requested|applied|effective|set|reset|change|adjust|accelerated|development|dev)\b)[a-z]+[- ])`;

/** "temps de construction" is a gameplay duration; "temps de jeu" is the clock. */
const FRENCH_WORLD_TIME =
  String.raw`temps(?! (?:de |du |des |d')(?!(?:la |l')?(?:jeu|monde|simulation|partie|serveur|horloge)\b))`;

const CLOCK_SUBJECT =
  '(?:' +
  [
    String.raw`(?:real|game|world|server|universe|simulated|simulation)[- ]time`,
    String.raw`${UNQUALIFIED}time[- ]?(?:scale|rate|speed|warp|compression|factor|lapse)`,
    String.raw`${UNQUALIFIED}clock`,
    String.raw`temps (?:reel|simule|(?:de|du) (?:jeu|monde|serveur))`,
    String.raw`horloge(?: (?:du|de la) (?:jeu|monde|serveur|partie))?`,
    String.raw`(?:echelle|facteur|compression) (?:de|du) ${FRENCH_WORLD_TIME}`,
  ].join('|') +
  ')';

const REQUESTED_SCALE =
  String.raw`(?:(?:requested|applied|effective) (?:time[- ]?)?scale` +
  String.raw`|echelle (?:de temps )?(?:demandee|appliquee|effective))`;

const SETTING = new RegExp(
  String.raw`\b(?:` +
    [
      // English
      String.raw`(?:simulation|simulated|sim) (?:clock|speed|rate|scale|multiplier|factor|tempo)`,
      String.raw`game[- ]speed`,
      String.raw`speed of (?:the |this )?(?:game|simulation|clock|world clock)`,
      String.raw`${UNQUALIFIED}clock (?:speed|rate|multiplier|scale|factor|acceleration|setting)s?`,
      String.raw`${UNQUALIFIED}time[- ](?:multiplier|acceleration)`,
      String.raw`accelerated (?:clock|time)`,
      String.raw`(?:faster|quicker|slower) than real[- ]time`,
      String.raw`(?:development|dev) (?:clock|time[- ]?scale)`,
      // French
      String.raw`horloge (?:(?:de(?: la)? )?simulation|simulee|acceleree|de developpement)`,
      String.raw`vitesse (?:(?:de(?: la)?|du) (?:jeu|simulation|partie)|(?:de l'|d')horloge|du temps|d'ecoulement du temps)`,
      String.raw`(?:multiplicateur|cadence|rythme|acceleration|facteur|echelle) (?:de l'|d')horloge`,
      String.raw`(?:multiplicateur|cadence|rythme|acceleration|facteur|echelle) de (?:la )?simulation`,
      String.raw`(?:multiplicateur|acceleration) (?:de|du) ${FRENCH_WORLD_TIME}`,
      String.raw`temps accelere`,
      String.raw`plus (?:vite|rapide|rapidement|lent|lentement) que le temps reel`,
    ].join('|') +
    String.raw`)\b`,
);

/** Durations tied to the current pace of the world, explicitly in real time. */
const REAL_SECONDS_AT_SPEED =
  /\b(?:real seconds|real(?:[- ]time)?|temps reel|reelles?) (?:at (?:this|that|the current|any) speed|a (?:cette vitesse|la vitesse actuelle))\b/;
/** Same wording without "real": a named craft makes it that craft's own speed. */
const SECONDS_AT_SPEED =
  /\bsecond(?:s at (?:this|that|the current|any) speed|es a (?:cette vitesse|la vitesse actuelle))\b/;
const CRAFT =
  /\b(?:ships?|vessels?|fleets?|convoys?|engines?|cruise|cruising|vaisseaux?|flottes?|convois?|moteurs?|croisiere|propulsion)\b/;

const RATE_AFTER_SUBJECT = new RegExp(String.raw`\b${CLOCK_SUBJECT}\b${GAP}${RATE}`);
const RATE_BEFORE_SUBJECT = new RegExp(
  String.raw`(?<![a-z\d]|\bg )${RATE} (?:of |the |de |le |la |l')?` +
    String.raw`(?:${CLOCK_SUBJECT}|simulation)\b(?! ?:? ?\d)`,
);
/** For these two labels the sign alone is enough: "Development ×". */
const DEVELOPMENT_RATE = new RegExp(
  String.raw`(?<=^|[:(\[] ?|\b(?:in|en) )(?:mode (?:de )?)?` +
    String.raw`(?:development|developpement|dev|simulation|sim)(?: (?:mode|build|server|world|scale))?\b` +
    String.raw`${GAP}(?:${RATE}|×)`,
);
const REQUESTED_RATE = new RegExp(String.raw`\b${REQUESTED_SCALE}\b${GAP}(?:${RATE}|×)`);
const MAP_SCALE = /\b(?:zoom|map|carte)\b/;

const CLOCK_LABEL = new RegExp(
  String.raw`^(?:the |le |la |l')?(?:${CLOCK_SUBJECT}|${REQUESTED_SCALE}) ?:?$`,
);

/** A clock reading or a generic time word that may precede a lone multiplier. */
const READING =
  String.raw`(?:[ ,:]|\b(?:day|jour|year|annee|an|cycle|d|j|t) ?\+?\d+\b` +
  String.raw`|\b\d{1,2}[:h]\d{2}(?::\d{2})?\b` +
  String.raw`|\b(?:time|temps|scale|echelle|cadence|at|a|accelerated|accelere|acceleree)\b){0,12}`;

const LONE_RATE = new RegExp(
  String.raw`^${READING}[(\[]?(?:(?:× ?|x)(${NUMBER})|(${NUMBER}) ?[×x])[)\]]?\.?$`,
);

/** Labels that make a neighbouring lone multiplier an ordinary game figure. */
const GAME_FIGURE_LABEL =
  /\b(?:zoom|map|carte|g|gravity|gravite|cargo|freight|fret|ore|minerai|fuel|carburant|stock|qty|quantity|quantite|units?|unites?|price|prix|credits?|thrust|poussee|engines?|moteurs?|ships?|vaisseaux?|upgrades?|ameliorations?|yield|rendement)\b/;

const SEGMENT_SEPARATOR = /([\t·•|;]| [—–] )/;

// ---------------------------------------------------------------------------
// Pure classifier
// ---------------------------------------------------------------------------

interface Span {
  reason: TimeLeakReason;
  start: number;
  end: number;
}

interface Segment {
  text: string;
  start: number;
}

interface Rules {
  lang: GuardLanguage | undefined;
  forbiddenRate: number;
}

function resolveRules(options: PublicTimeOptions): Rules {
  const forbiddenRate = options.forbiddenRate ?? DEFAULT_FORBIDDEN_RATE;
  if (!Number.isFinite(forbiddenRate) || forbiddenRate <= 0) {
    throw new Error(`forbiddenRate must be a positive finite number, received ${forbiddenRate}.`);
  }
  return { lang: options.lang, forbiddenRate };
}

/** Removes invisible characters and collapses spacing, keeping lines and cells. */
function tidy(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u00ad\u200b-\u200f\u2060\u2066-\u2069\ufeff]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n\t]+/g, ' ');
}

/** Lower-cases and strips accents without changing length, so offsets still match. */
function fold(source: string): string {
  return source
    .replace(/[\u0080-\u{10ffff}]/gu, (character) => {
      const plain = character.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
      return plain.length === character.length ? plain : character;
    })
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\u2011/g, '-')
    .replace(/[\u2715\u2716\u2a2f](?= ?\d)/g, '×');
}

/** Reads a number by the conventions of one language; NaN when it breaks them. */
function readNumber(digits: string, lang: GuardLanguage): number {
  if (lang === 'fr') {
    return /^\d+(?:,\d+)?$/.test(digits) ? Number(digits.replace(',', '.')) : Number.NaN;
  }
  return /^\d+(?:,\d{3})*(?:\.\d+)?$/.test(digits)
    ? Number(digits.replaceAll(',', ''))
    : Number.NaN;
}

function equalsForbiddenRate(raw: string, { lang, forbiddenRate }: Rules): boolean {
  const unit = raw.endsWith('k') ? 1_000 : 1;
  const digits = raw.replace(/[ 'k]/g, '');
  const languages: readonly GuardLanguage[] = lang === undefined ? ['en', 'fr'] : [lang];
  return languages.some(
    (language) =>
      Math.abs(readNumber(digits, language) * unit - forbiddenRate) <= forbiddenRate * 1e-9,
  );
}

function segmentsOf(line: string): Segment[] {
  const segments: Segment[] = [];
  let offset = 0;
  // The capturing group makes odd entries separators.
  line.split(SEGMENT_SEPARATOR).forEach((piece, index) => {
    const text = piece.trim();
    if (index % 2 === 0 && text !== '') {
      segments.push({ text, start: offset + piece.length - piece.trimStart().length });
    }
    offset += piece.length;
  });
  return segments;
}

function spanOf(
  pattern: RegExp,
  text: string,
  offset: number,
  reason: TimeLeakReason,
): Span | null {
  const match = pattern.exec(text);
  if (match === null) return null;
  const start = offset + match.index;
  return { reason, start, end: start + match[0].length };
}

function findSecondsAtSpeed(line: string): Span | null {
  let offset = 0;
  for (const sentence of line.split(/(?<=[.!?]) /)) {
    const span =
      spanOf(REAL_SECONDS_AT_SPEED, sentence, offset, 'clock-setting') ??
      (CRAFT.test(sentence) ? null : spanOf(SECONDS_AT_SPEED, sentence, offset, 'clock-setting'));
    if (span !== null) return span;
    offset += sentence.length + 1;
  }
  return null;
}

function findRateInSegment({ text, start }: Segment, line: string): Span | null {
  return (
    spanOf(RATE_AFTER_SUBJECT, text, start, 'clock-rate') ??
    spanOf(RATE_BEFORE_SUBJECT, text, start, 'clock-rate') ??
    spanOf(DEVELOPMENT_RATE, text, start, 'clock-rate') ??
    (MAP_SCALE.test(line) ? null : spanOf(REQUESTED_RATE, text, start, 'clock-rate'))
  );
}

function findLoneRate(
  segment: Segment,
  previous: string,
  previousOnSameLine: boolean,
  rules: Rules,
): Span | null {
  const match = LONE_RATE.exec(segment.text);
  const raw = match?.[1] ?? match?.[2];
  if (raw === undefined) return null;
  const span = { start: segment.start, end: segment.start + segment.text.length };

  // A label and its value usually render as neighbouring cells or lines.
  if (CLOCK_LABEL.test(previous)) return { reason: 'clock-rate', ...span };

  if (rules.forbiddenRate <= 1 || !equalsForbiddenRate(raw, rules)) return null;
  const labelledAsGameFigure =
    previousOnSameLine && !/\d/.test(previous) && GAME_FIGURE_LABEL.test(previous);
  return labelledAsGameFigure ? null : { reason: 'bare-rate', ...span };
}

function excerptOf(source: string, { start, end }: Span): string {
  const characters = [...source.slice(start, end).trim()];
  return characters.length <= MAX_EXCERPT
    ? characters.join('')
    : `${characters.slice(0, MAX_EXCERPT - 1).join('')}…`;
}

function classify(text: string, rules: Rules): TimeLeak | null {
  const source = tidy(text);
  let lineStart = 0;
  let previous = '';

  for (const line of fold(source).split('\n')) {
    let span = spanOf(SETTING, line, 0, 'clock-setting') ?? findSecondsAtSpeed(line);
    if (span === null) {
      let sameLine = false;
      for (const segment of segmentsOf(line)) {
        span =
          findRateInSegment(segment, line) ?? findLoneRate(segment, previous, sameLine, rules);
        if (span !== null) break;
        previous = segment.text;
        sameLine = true;
      }
    }
    if (span !== null) {
      const { reason, start, end } = span;
      return {
        reason,
        excerpt: excerptOf(source, { reason, start: lineStart + start, end: lineStart + end }),
      };
    }
    lineStart += line.length + 1;
  }
  return null;
}

/** Returns the first leak found in a text, or null when the text is public. */
export function findTimeLeak(text: string, options: PublicTimeOptions = {}): TimeLeak | null {
  return classify(text, resolveRules(options));
}

// ---------------------------------------------------------------------------
// Playwright assertion
// ---------------------------------------------------------------------------

function rejectLeak(origin: string, text: string, rules: Rules): void {
  const leak = classify(text, rules);
  if (leak !== null) {
    throw new Error(`Public time leak in ${origin} [${leak.reason}]: "${leak.excerpt}"`);
  }
}

type AttributeRead = { gone: true } | { gone: false; value: string | null };

/** Tolerates an element that left the page; any other failure is rethrown. */
async function readAttribute(element: Locator, name: string): Promise<AttributeRead> {
  try {
    return { gone: false, value: await element.getAttribute(name, { timeout: READ_TIMEOUT_MS }) };
  } catch (error) {
    if ((await element.count()) === 0) return { gone: true };
    throw error;
  }
}

/**
 * Checks one attribute on every visible descendant. Locators address elements by
 * position, so a list that changes while being read is read again, up to
 * `MAX_PASSES` times. Each distinct value is classified once.
 */
async function assertAttribute(root: Locator, name: string, rules: Rules): Promise<void> {
  const query = root.locator(`[${name}]:visible`);
  const checked = new Set<string>();

  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const elements = await query.all();
    let stable = true;

    for (let start = 0; start < elements.length; start += READ_BATCH) {
      const reads = await Promise.all(
        elements.slice(start, start + READ_BATCH).map((element) => readAttribute(element, name)),
      );
      for (const read of reads) {
        if (read.gone) {
          stable = false;
        } else if (read.value !== null && !checked.has(read.value)) {
          checked.add(read.value);
          rejectLeak(name, read.value, rules);
        }
      }
    }

    if (stable && (await query.count()) === elements.length) return;
  }
}

/**
 * Fails when the visible text, or a visible `title` or `aria-label`, under `root`
 * exposes the pace of the world clock. `root` must match exactly one element that
 * shows something, so that a wrong locator cannot pass silently.
 */
export async function assertPublicTime(
  root: Locator,
  options: PublicTimeOptions = {},
): Promise<void> {
  const rules = resolveRules(options);

  const matches = await root.count();
  if (matches !== 1) {
    throw new Error(`assertPublicTime needs exactly one root element, found ${matches}.`);
  }

  // A container of fixed or absolute children has no box but still shows content.
  const rootVisible = await root.isVisible();
  if (!rootVisible && (await root.locator('*:visible').count()) === 0) {
    throw new Error('assertPublicTime needs a visible root: nothing was checked.');
  }

  rejectLeak('visible text', await root.innerText(), rules);

  for (const name of ATTRIBUTES) {
    if (rootVisible) rejectLeak(name, (await root.getAttribute(name)) ?? '', rules);
    await assertAttribute(root, name, rules);
  }
}
