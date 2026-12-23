/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Pure reading of the survey archive: validation, merging, ordering, filtering
 * and formatting. No DOM, no clock, no I/O. Rows are read as `unknown` because
 * they come from a server response that static types cannot vouch for.
 */

export type Lang = 'en' | 'fr';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type Floor = 'C' | 'D' | 'E';
export type Climate = 'temperate' | 'cold' | 'hot' | 'poison';
export type Phase = 'awarded' | 'expired' | 'cancelled';

export interface SlipItem {
  id: string;
  name: string;
  grade: Grade;
  climate: Climate;
  /** False when the title was granted earlier and has since been lost. */
  current: boolean;
}

export interface Slip {
  id: string;
  /** Epoch milliseconds. */
  opened: number;
  /** Epoch milliseconds. */
  closed: number | null;
  /** Simulated amount, in hundredths. Never real money. */
  totalCents: number;
  count: 1 | 5;
  floor: Floor | null;
  phase: Phase;
  items: readonly SlipItem[];
}

export const GRADES: readonly Grade[] = ['A', 'B', 'C', 'D', 'E', 'F'];
export const PHASES: readonly Phase[] = ['awarded', 'expired', 'cancelled'];
const FLOORS: readonly Floor[] = ['C', 'D', 'E'];
const CLIMATES: readonly Climate[] = ['temperate', 'cold', 'hot', 'poison'];
const COUNTS: readonly (1 | 5)[] = [1, 5];

/** Largest timestamp a JavaScript Date can represent. */
const MAX_EPOCH_MS = 8.64e15;

export type Fault =
  | 'opened'
  | 'closed'
  | 'order'
  | 'amount'
  | 'count'
  | 'floor'
  | 'phase'
  | 'items'
  | 'tally'
  | 'conflict';

/** In every read field below, `null` means "missing or unreadable". */
export interface RollItem {
  readonly id: string;
  readonly name: string | null;
  readonly grade: Grade | null;
  readonly climate: Climate | null;
  readonly current: boolean | null;
}

export interface RollEntry {
  readonly id: string;
  readonly opened: number | null;
  readonly closed: number | null;
  readonly totalCents: number | null;
  readonly count: 1 | 5 | null;
  /** 'none' is a valid slip without a floor, unlike `null`. */
  readonly floor: Floor | 'none' | null;
  readonly phase: Phase | null;
  readonly items: readonly RollItem[];
  readonly faults: readonly Fault[];
}

export interface Roll {
  /** Unique by id, most recently opened first. */
  readonly entries: readonly RollEntry[];
  /** Rows left out because they carry no usable id. */
  readonly unreadable: number;
  /** Extra copies merged into an entry with the same id. */
  readonly repeated: number;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function member<T extends string | number>(allowed: readonly T[], value: unknown): T | null {
  return allowed.find((candidate) => candidate === value) ?? null;
}

/** Ids are kept verbatim: the parent must get back exactly what it sent. */
function readId(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function readName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/gu, ' ').trim();
  return name === '' ? null : name;
}

/** Zero is refused: it is an unset field, not a survey opened in 1970. */
function readMoment(value: unknown): number | null {
  return typeof value === 'number' && value > 0 && value <= MAX_EPOCH_MS ? value : null;
}

function readCents(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function readItems(value: unknown): { items: readonly RollItem[]; sound: boolean } {
  if (!Array.isArray(value)) return { items: [], sound: false };
  const source: readonly unknown[] = value;
  const byId = new Map<string, RollItem>();
  let sound = true;
  for (const raw of source) {
    const id = isRecord(raw) ? readId(raw['id']) : null;
    if (!isRecord(raw) || id === null || byId.has(id)) {
      sound = false;
      continue;
    }
    const current = raw['current'];
    const item: RollItem = {
      id,
      name: readName(raw['name']),
      grade: member(GRADES, raw['grade']),
      climate: member(CLIMATES, raw['climate']),
      current: typeof current === 'boolean' ? current : null,
    };
    if (item.name === null || item.grade === null || item.climate === null || item.current === null) {
      sound = false;
    }
    byId.set(id, item);
  }
  return { items: [...byId.values()], sound };
}

function readEntry(raw: unknown): RollEntry | null {
  if (!isRecord(raw)) return null;
  const id = readId(raw['id']);
  if (id === null) return null;

  const opened = readMoment(raw['opened']);
  const closed = readMoment(raw['closed']);
  const totalCents = readCents(raw['totalCents']);
  const count = member(COUNTS, raw['count']);
  const floor = raw['floor'] === null ? 'none' : member(FLOORS, raw['floor']);
  const phase = member(PHASES, raw['phase']);
  const { items, sound } = readItems(raw['items']);

  const faults: Fault[] = [];
  if (opened === null) faults.push('opened');
  if (closed === null) faults.push('closed');
  if (opened !== null && closed !== null && closed < opened) faults.push('order');
  if (totalCents === null) faults.push('amount');
  if (count === null) faults.push('count');
  if (floor === null) faults.push('floor');
  if (phase === null) faults.push('phase');
  if (!sound) faults.push('items');
  // Only an award promises a full set of worlds.
  if (phase === 'awarded' && count !== null && items.length !== count) faults.push('tally');

  return { id, opened, closed, totalCents, count, floor, phase, items, faults };
}

/** Both sides are built by readEntry, so their key order is identical. */
function sameEntry(a: RollEntry, b: RollEntry): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function newestFirst(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

function compareEntries(a: RollEntry, b: RollEntry): number {
  const byTime = newestFirst(a.opened, b.opened) || newestFirst(a.closed, b.closed);
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Reads the raw rows into a displayable roll. When an id appears more than
 * once, the copy with the fewest faults wins; on a tie, the last one received.
 * Copies that disagree leave a 'conflict' fault on the entry.
 */
export function buildRoll(rows: unknown): Roll {
  const source: readonly unknown[] = Array.isArray(rows) ? rows : [];
  const byId = new Map<string, RollEntry>();
  const conflicts = new Set<string>();
  let unreadable = 0;
  let repeated = 0;

  for (const raw of source) {
    const entry = readEntry(raw);
    if (entry === null) {
      unreadable += 1;
      continue;
    }
    const held = byId.get(entry.id);
    if (held === undefined) {
      byId.set(entry.id, entry);
      continue;
    }
    repeated += 1;
    if (!sameEntry(held, entry)) conflicts.add(entry.id);
    if (entry.faults.length <= held.faults.length) byId.set(entry.id, entry);
  }

  const entries = [...byId.values()]
    .map(
      (entry): RollEntry =>
        conflicts.has(entry.id) ? { ...entry, faults: [...entry.faults, 'conflict'] } : entry,
    )
    .sort(compareEntries);

  return { entries, unreadable, repeated };
}

export type TitleState = 'held' | 'lost' | 'none' | 'unknown';

/** Only an awarded slip gives title, whatever `current` claims elsewhere. */
export function titleState(phase: Phase | null, item: RollItem): TitleState {
  if (phase === null) return 'unknown';
  if (phase !== 'awarded') return 'none';
  if (item.current === null) return 'unknown';
  return item.current ? 'held' : 'lost';
}

export interface RollFilter {
  /** Words looked up in world names, world ids and slip ids. */
  readonly text: string;
  readonly phase: Phase | 'all';
  readonly grade: Grade | 'all';
}

export const EMPTY_FILTER: RollFilter = { text: '', phase: 'all', grade: 'all' };

export function toPhaseFilter(value: string): Phase | 'all' {
  return member(PHASES, value) ?? 'all';
}

export function toGradeFilter(value: string): Grade | 'all' {
  return member(GRADES, value) ?? 'all';
}

function fold(text: string): string {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function words(text: string): readonly string[] {
  return fold(text)
    .split(/\s+/u)
    .filter((word) => word !== '');
}

export function isFilterActive(filter: RollFilter): boolean {
  return filter.phase !== 'all' || filter.grade !== 'all' || words(filter.text).length > 0;
}

/**
 * Criteria combine. With a grade set, words are searched only in worlds of
 * that grade (and in the slip id), so "Vega" + A never returns a grade F Vega
 * merely because another world on the same slip is an A.
 */
export function filterRoll(entries: readonly RollEntry[], filter: RollFilter): readonly RollEntry[] {
  const wanted = words(filter.text);
  return entries.filter((entry) => {
    if (filter.phase !== 'all' && entry.phase !== filter.phase) return false;
    const items =
      filter.grade === 'all' ? entry.items : entry.items.filter((item) => item.grade === filter.grade);
    if (filter.grade !== 'all' && items.length === 0) return false;
    if (wanted.length === 0) return true;
    const haystack = fold([entry.id, ...items.flatMap((item) => [item.id, item.name ?? ''])].join('\n'));
    return wanted.every((word) => haystack.includes(word));
  });
}

export type RollSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'shown'; readonly id: string }
  /** Loaded, but hidden by the current filters. */
  | { readonly kind: 'filtered'; readonly id: string }
  /** Not among the loaded entries: stale, or on a page not loaded yet. */
  | { readonly kind: 'missing'; readonly id: string };

export function resolveSelection(
  selected: string | null,
  entries: readonly RollEntry[],
  visible: readonly RollEntry[],
): RollSelection {
  if (selected === null || selected.trim() === '') return { kind: 'none' };
  const matches = (entry: RollEntry): boolean => entry.id === selected;
  if (visible.some(matches)) return { kind: 'shown', id: selected };
  if (entries.some(matches)) return { kind: 'filtered', id: selected };
  return { kind: 'missing', id: selected };
}

const LOCALES: Readonly<Record<Lang, string>> = { en: 'en-GB', fr: 'fr-FR' };

/**
 * Exact amount, always carrying its simulation label. Units and hundredths are
 * split as integers: dividing large totals by 100 would round the last digits.
 */
export function formatSimulated(cents: number, lang: Lang): string {
  const rest = cents % 100;
  const units = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: 0 }).format(
    (cents - rest) / 100,
  );
  const separator = lang === 'fr' ? ',' : '.';
  return `${units}${separator}${String(rest).padStart(2, '0')} (simulation)`;
}

export interface MomentOptions {
  /** Adds seconds and the time zone, for the detail strip. */
  readonly precise?: boolean;
  /** Defaults to the reader's own time zone. */
  readonly timeZone?: string;
}

const momentFormats = new Map<string, Intl.DateTimeFormat>();

export function formatMoment(ms: number, lang: Lang, options: MomentOptions = {}): string {
  const precise = options.precise ?? false;
  const key = `${lang}|${String(precise)}|${options.timeZone ?? ''}`;
  let format = momentFormats.get(key);
  if (format === undefined) {
    format = new Intl.DateTimeFormat(LOCALES[lang], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      ...(precise ? { second: '2-digit', timeZoneName: 'short' } : {}),
      ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
    });
    momentFormats.set(key, format);
  }
  return format.format(ms);
}
