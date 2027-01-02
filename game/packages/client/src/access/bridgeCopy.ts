/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/**
 * Bilingual copy for the bridge: typed messages, catalogue validation and the
 * few locale-sensitive displays shared by vessels and settlements.
 *
 * Everything here returns plain text. Render it as text, never as HTML.
 */

export type Lang = 'en' | 'fr';

/** BCP 47 locale used for every number and date shown in a language. */
export const LOCALES: Readonly<Record<Lang, string>> = { en: 'en-GB', fr: 'fr-FR' };

/** Narrows an untrusted value, such as a stored preference, to a language. */
export function isLang(value: unknown): value is Lang {
  return value === 'en' || value === 'fr';
}

function requireLang(lang: Lang): Lang {
  if (!isLang(lang)) throw new RangeError(`Unsupported language: ${String(lang)}.`);
  return lang;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Numbers are written in the message's language; pass identifiers as strings. */
export type CopyValue = string | number;

type LocalizedText = { readonly en: string; readonly fr: string };

/** Union of the `{named}` placeholders found in a literal string type. */
export type PlaceholderNames<S extends string> = string extends S
  ? string
  : S extends `${string}{${infer Name}}${infer Rest}`
    ? Name | PlaceholderNames<Rest>
    : never;

type CopyArgs<Entry extends LocalizedText> = [PlaceholderNames<Entry['en'] | Entry['fr']>] extends [never]
  ? [params?: Readonly<Record<string, never>>]
  : [params: Readonly<Record<PlaceholderNames<Entry['en'] | Entry['fr']>, CopyValue>>];

export type Copy<T extends Record<string, { en: string; fr: string }>> = <K extends keyof T & string>(
  lang: Lang,
  key: K,
  ...args: CopyArgs<T[K]>
) => string;

/** One message in the flat, serializable form exchanged with translators. */
export interface LabelRow {
  readonly key: string;
  readonly en: string;
  readonly fr: string;
}

export type LabelIssueCode =
  | 'invalid-key'
  | 'duplicate-key'
  | 'missing-text'
  | 'invalid-placeholder'
  | 'markup'
  | 'placeholder-mismatch';

/** A problem found in a label. Contains only JSON-safe values. */
export interface LabelIssue {
  readonly code: LabelIssueCode;
  readonly index: number;
  /** Empty when the row has no usable key. */
  readonly key: string;
  /** Null when the problem concerns the whole row. */
  readonly lang: Lang | null;
  readonly detail: string;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9_]*)\}/u;
const MARKUP = /<\/?[a-z!]|&(?:#\d+|#x[\da-f]+|[a-z][\da-z]*);/iu;

/**
 * Splits a message into alternating parts: even indexes hold literal text, odd
 * indexes hold placeholder names (`split` keeps the captured group).
 */
function splitTemplate(text: string): readonly string[] {
  return text.split(PLACEHOLDER);
}

/** Reads an own property only, so inherited members never count as data. */
function ownValue(record: unknown, field: string): unknown {
  if (typeof record !== 'object' || record === null) return undefined;
  return Object.hasOwn(record, field) ? Reflect.get(record, field) : undefined;
}

type Report = (code: LabelIssueCode, detail: string, lang?: Lang) => void;

/** Returns the placeholder set, or undefined when it cannot be trusted. */
function inspectText(row: unknown, lang: Lang, report: Report): ReadonlySet<string> | undefined {
  const text = ownValue(row, lang);
  if (typeof text !== 'string' || text.trim() === '') {
    report('missing-text', 'Text is missing or blank.', lang);
    return undefined;
  }
  if (MARKUP.test(text)) {
    report('markup', 'Use plain text: HTML tags and entities are not allowed.', lang);
  }
  const parts = splitTemplate(text);
  if (parts.some((part, index) => index % 2 === 0 && /[{}]/u.test(part))) {
    report('invalid-placeholder', 'Braces must enclose a name such as {vessel}.', lang);
    return undefined;
  }
  return new Set(parts.filter((_, index) => index % 2 === 1));
}

function listMissing(from: ReadonlySet<string>, other: ReadonlySet<string>): string {
  return [...from]
    .filter((name) => !other.has(name))
    .map((name) => `{${name}}`)
    .join(', ');
}

/**
 * Checks labels and returns every issue found; an empty array means valid.
 *
 * Placeholders are compared as sets, so a language may reorder or repeat them.
 * Malformed rows from parsed JSON are reported rather than thrown.
 */
export function validateLabels(labels: readonly LabelRow[]): LabelIssue[] {
  const issues: LabelIssue[] = [];
  const firstIndexByKey = new Map<string, number>();

  for (const [index, row] of labels.entries()) {
    const rawKey = ownValue(row, 'key');
    const key = typeof rawKey === 'string' ? rawKey : '';
    const report: Report = (code, detail, lang) => {
      issues.push({ code, index, key, lang: lang ?? null, detail });
    };

    if (key === '' || key !== key.trim()) {
      report('invalid-key', 'Key must be non-empty text without surrounding spaces.');
    } else {
      const firstIndex = firstIndexByKey.get(key);
      if (firstIndex === undefined) firstIndexByKey.set(key, index);
      else report('duplicate-key', `Key is already defined at index ${firstIndex}.`);
    }

    const en = inspectText(row, 'en', report);
    const fr = inspectText(row, 'fr', report);
    if (en === undefined || fr === undefined) continue;

    const onlyEn = listMissing(en, fr);
    const onlyFr = listMissing(fr, en);
    if (onlyEn !== '' || onlyFr !== '') {
      report('placeholder-mismatch', `Only in en: ${onlyEn || 'none'}. Only in fr: ${onlyFr || 'none'}.`);
    }
  }

  return issues;
}

/** Thrown by `defineCopy`; lists every invalid message at once. */
export class CopyDefinitionError extends Error {
  readonly issues: readonly LabelIssue[];

  constructor(issues: readonly LabelIssue[]) {
    const lines = issues.map(
      ({ key, lang, code, detail }) =>
        `- ${JSON.stringify(key)}${lang === null ? '' : ` [${lang}]`} ${code}: ${detail}`,
    );
    super(`Invalid copy catalogue:\n${lines.join('\n')}`);
    this.name = 'CopyDefinitionError';
    this.issues = issues;
  }
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

function displayParam(lang: Lang, key: string, name: string, params: unknown): string {
  const value = ownValue(params, name);
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatDecimal(lang, value);
  throw new TypeError(`Copy "${key}" needs a string or number for {${name}}.`);
}

/**
 * Validates a catalogue and returns its typed message function.
 *
 * Call it at module scope so that an invalid catalogue fails on load. Messages
 * are split once here and joined on use: values are never scanned again, so
 * `$&` or `{name}` inside a value stays as written.
 *
 * @throws {CopyDefinitionError} when any message is invalid.
 */
export function defineCopy<const T extends Record<string, { en: string; fr: string }>>(
  source: T,
): Copy<T> {
  const entries: Readonly<Record<string, LocalizedText>> = source;
  const rows: LabelRow[] = Object.entries(entries).map(([key, entry]) => ({ ...entry, key }));

  const issues = validateLabels(rows);
  if (issues.length > 0) throw new CopyDefinitionError(issues);

  const catalogue = new Map<string, Readonly<Record<Lang, readonly string[]>>>();
  for (const { key, en, fr } of rows) {
    catalogue.set(key, { en: splitTemplate(en), fr: splitTemplate(fr) });
  }

  return <K extends keyof T & string>(lang: Lang, key: K, ...args: CopyArgs<T[K]>): string => {
    const templates = catalogue.get(key);
    if (templates === undefined) throw new RangeError(`Unknown copy key: "${key}".`);

    const supplied: readonly unknown[] = args;
    return templates[requireLang(lang)]
      .map((part, index) => (index % 2 === 0 ? part : displayParam(lang, key, part, supplied[0])))
      .join('');
  };
}

// ---------------------------------------------------------------------------
// Vessel and settlement displays
// ---------------------------------------------------------------------------

const NBSP = '\u00A0';
/** Three decimals of a tonne: one kilogram. */
const DECIMAL_DIGITS = 3;
const COORDINATE_DIGITS = 2;

function perLang<V>(build: (locale: string) => V): Readonly<Record<Lang, V>> {
  return { en: build(LOCALES.en), fr: build(LOCALES.fr) };
}

const decimalFormats = perLang(
  (locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: DECIMAL_DIGITS }),
);

const decimalPlurals = perLang(
  (locale) => new Intl.PluralRules(locale, { maximumFractionDigits: DECIMAL_DIGITS }),
);

const coordinateFormats = perLang(
  (locale) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: COORDINATE_DIGITS,
      maximumFractionDigits: COORDINATE_DIGITS,
      useGrouping: false,
    }),
);

/** Rejects NaN and infinities, and avoids displaying "-0" after rounding. */
function displayable(value: number, fractionDigits: number): number {
  if (!Number.isFinite(value)) throw new RangeError(`Cannot display the number ${value}.`);
  return Math.abs(value) < 0.5 / 10 ** fractionDigits ? 0 : value;
}

function formatDecimal(lang: Lang, value: number): string {
  return decimalFormats[lang].format(displayable(value, DECIMAL_DIGITS));
}

/**
 * Formats a vessel's cargo or a settlement's stock, to the nearest kilogram.
 *
 * `short` gives "1.5 T"; `long` gives "1.5 tonnes" ("1,5 tonne" in French) and
 * suits accessible names. The space before the unit does not break.
 */
export function formatTonnes(lang: Lang, tonnes: number, style: 'short' | 'long' = 'short'): string {
  // Intl has no tonne unit, so the number is localized and the unit appended.
  const amount = formatDecimal(requireLang(lang), tonnes);
  if (style === 'short') return `${amount}${NBSP}T`;
  const noun = decimalPlurals[lang].select(tonnes) === 'one' ? 'tonne' : 'tonnes';
  return `${amount}${NBSP}${noun}`;
}

export interface Coordinates {
  readonly x: number;
  readonly y: number;
}

/**
 * Formats a vessel's or settlement's position with two decimals.
 *
 * French separates the axes with a semicolon because its decimal mark is a
 * comma: "12.50, -8.25" becomes "12,50 ; -8,25".
 */
export function formatCoordinates(lang: Lang, { x, y }: Coordinates): string {
  const format = coordinateFormats[requireLang(lang)];
  const separator = lang === 'fr' ? `${NBSP};${NBSP}` : `,${NBSP}`;
  return [x, y].map((value) => format.format(displayable(value, COORDINATE_DIGITS))).join(separator);
}

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * Formats an instant on a 24-hour clock in the given IANA time zone, which is
 * always named in the result.
 *
 * @throws {RangeError} when the instant or the time zone is invalid.
 */
export function formatDateTime(lang: Lang, instant: Date | number, timeZone: string): string {
  // Intl would silently use the device's zone if this were undefined.
  if (typeof timeZone !== 'string' || timeZone === '') {
    throw new RangeError('A time zone is required, for example "UTC".');
  }
  const cacheKey = `${requireLang(lang)}|${timeZone}`;
  let format = dateTimeFormats.get(cacheKey);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(LOCALES[lang], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
      timeZoneName: 'short',
    });
    dateTimeFormats.set(cacheKey, format);
  }
  return format.format(instant);
}
