/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/**
 * Watch journal for the optional training channel.
 *
 * The journal records which chapters a pilot has observed and how the compact
 * hint should be displayed. It holds no game state and grants no game access.
 * Storage is injected by the host and every storage failure falls back to memory.
 */

export const CHAPTERS = ['home', 'scope', 'probe', 'mine', 'farm', 'crew', 'signal'] as const;
export const SIDES = ['left', 'right'] as const;
export const LOCALES = ['en', 'fr'] as const;

export type Chapter = (typeof CHAPTERS)[number];
export type Side = (typeof SIDES)[number];
export type Locale = (typeof LOCALES)[number];

/** Schema written by this module. Schema 1 used a flat layout without an epoch. */
export const JOURNAL_SCHEMA = 2;

/** Longest stored text accepted by the parser, in UTF-16 code units. */
export const MAX_ENCODED_LENGTH = 65_536;

/** Longest accepted pilot or universe identifier, in UTF-16 code units. */
export const MAX_IDENTIFIER_LENGTH = 256;

/** Synchronous key-value storage supplied by the host. Any method may throw. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Opaque stable identifiers. Hosts should pass account ids and avoid display names. */
export interface JournalIdentity {
  readonly universeId: string;
  readonly pilotId: string;
}

export interface JournalPreferences {
  /** True when the pilot has dismissed the training channel. */
  readonly hidden: boolean;
  /** Chapter currently shown. Any chapter may be selected at any time. */
  readonly chapter: Chapter;
  /** Screen side used by the compact hint. */
  readonly side: Side;
  readonly locale: Locale;
  /** True when chapters already earned should be offered again. */
  readonly replay: boolean;
}

export interface JournalRecord {
  /** Erase counter. A higher epoch replaces every record from a lower one. */
  readonly epoch: number;
  /** Preference counter. The highest revision within an epoch wins. */
  readonly revision: number;
  /** Observed chapters in canonical order. Grows within an epoch. */
  readonly earned: readonly Chapter[];
  readonly preferences: JournalPreferences;
}

/**
 * Outcome of parsing stored text.
 *
 * - `empty` means that no record exists
 * - `current` means that the text is canonical for this schema
 * - `migrated` means that an older schema was converted
 * - `repaired` means that the text deviated from canonical form and was normalised
 * - `corrupt` means that nothing could be recovered
 * - `future` means that a newer schema wrote the record
 */
export type ParseStatus = 'empty' | 'current' | 'migrated' | 'repaired' | 'corrupt' | 'future';

export interface ParseResult {
  readonly status: ParseStatus;
  readonly record: JournalRecord;
}

/** Latest known storage state. `unavailable` means that the last read failed. */
export type JournalSource = ParseStatus | 'unavailable';

export interface JournalSnapshot {
  readonly record: JournalRecord;
  /** Session state of the hint. Starts false and is never stored. */
  readonly expanded: boolean;
  /** True when memory holds a change that storage has not accepted. */
  readonly pending: boolean;
  readonly source: JournalSource;
}

export interface WatchJournal {
  /** Returns the state in memory without touching storage. */
  snapshot(): JournalSnapshot;
  /** Reads storage and merges it into memory. Never writes. */
  refresh(): JournalSnapshot;
  /** Adds an earned observation. Repeated observations are harmless. */
  observe(chapter: Chapter): JournalSnapshot;
  /** Applies valid fields of a preference patch and ignores the rest. */
  updatePreferences(patch: Partial<JournalPreferences>): JournalSnapshot;
  /** Restores default preferences and keeps earned observations. */
  clearPreferences(): JournalSnapshot;
  /** Erases preferences and observations for this pilot in this universe. */
  erase(): JournalSnapshot;
  /** Expands or collapses the hint for this session. */
  setExpanded(expanded: boolean): JournalSnapshot;
}

export interface WatchJournalFactory {
  /**
   * Opens the journal of one pilot in one universe. The same identity yields
   * the same journal for the life of the factory, which preserves memory-only
   * progress when pilots switch back and forth.
   */
  open(identity: JournalIdentity): WatchJournal;
}

export const DEFAULT_PREFERENCES: JournalPreferences = Object.freeze({
  hidden: false,
  chapter: 'home',
  side: 'right',
  locale: 'en',
  replay: false,
});

export const BLANK_RECORD: JournalRecord = Object.freeze({
  epoch: 0,
  revision: 0,
  earned: Object.freeze([]),
  preferences: DEFAULT_PREFERENCES,
});

type Fields = Readonly<Record<string, unknown>>;

const NO_FIELDS: Fields = Object.freeze({});

function asFields(value: unknown): Fields | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : null;
}

function own(fields: Fields, name: string): unknown {
  return Object.hasOwn(fields, name) ? fields[name] : undefined;
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readCounter(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

function advance(counter: number): number {
  return Math.min(counter + 1, Number.MAX_SAFE_INTEGER);
}

function readChapters(value: unknown): readonly Chapter[] {
  if (!Array.isArray(value)) return [];
  const candidates: readonly unknown[] = value;
  return CHAPTERS.filter((chapter) => candidates.includes(chapter));
}

function readPreferences(fields: Fields, base: JournalPreferences): JournalPreferences {
  return Object.freeze({
    hidden: booleanOr(own(fields, 'hidden'), base.hidden),
    chapter: oneOf(CHAPTERS, own(fields, 'chapter'), base.chapter),
    side: oneOf(SIDES, own(fields, 'side'), base.side),
    locale: oneOf(LOCALES, own(fields, 'locale'), base.locale),
    replay: booleanOr(own(fields, 'replay'), base.replay),
  });
}

/** Stable text used for equality and for breaking revision ties. */
function preferenceRank(preferences: JournalPreferences): string {
  return [
    preferences.hidden,
    preferences.chapter,
    preferences.side,
    preferences.locale,
    preferences.replay,
  ].join('|');
}

function samePreferences(left: JournalPreferences, right: JournalPreferences): boolean {
  return preferenceRank(left) === preferenceRank(right);
}

/**
 * Builds a canonical frozen record from untrusted parts. Customised preferences
 * always carry a revision of at least one so that they outrank the defaults.
 */
function buildRecord(
  epoch: unknown,
  revision: unknown,
  earned: unknown,
  preferences: JournalPreferences,
): JournalRecord {
  const counter = readCounter(revision);
  const customised = !samePreferences(preferences, DEFAULT_PREFERENCES);
  return Object.freeze({
    epoch: readCounter(epoch),
    revision: customised ? Math.max(counter, 1) : counter,
    earned: Object.freeze(readChapters(earned)),
    preferences,
  });
}

function hasContent(record: JournalRecord): boolean {
  return record.earned.length > 0 || !samePreferences(record.preferences, DEFAULT_PREFERENCES);
}

/** Encodes a record as canonical text. Unknown fields are dropped. */
export function encodeRecord(record: JournalRecord): string {
  const clean = buildRecord(
    record.epoch,
    record.revision,
    record.earned,
    readPreferences(asFields(record.preferences) ?? NO_FIELDS, DEFAULT_PREFERENCES),
  );
  return JSON.stringify({
    schema: JOURNAL_SCHEMA,
    epoch: clean.epoch,
    revision: clean.revision,
    earned: clean.earned,
    preferences: clean.preferences,
  });
}

function blankResult(status: ParseStatus): ParseResult {
  return Object.freeze({ status, record: BLANK_RECORD });
}

/** Parses untrusted storage content. Never throws. */
export function parseRecord(raw: unknown): ParseResult {
  if (raw === null || raw === undefined) return blankResult('empty');
  if (typeof raw !== 'string' || raw.length > MAX_ENCODED_LENGTH) return blankResult('corrupt');

  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return blankResult('corrupt');
  }

  const fields = asFields(decoded);
  if (fields === null) return blankResult('corrupt');

  const schema = own(fields, 'schema');
  if (typeof schema !== 'number' || !Number.isSafeInteger(schema) || schema < 1) {
    return blankResult('corrupt');
  }
  if (schema > JOURNAL_SCHEMA) return blankResult('future');

  if (schema === 1) {
    const migrated = buildRecord(
      0,
      own(fields, 'revision'),
      own(fields, 'earned'),
      readPreferences(fields, DEFAULT_PREFERENCES),
    );
    return Object.freeze({ status: 'migrated', record: migrated });
  }

  const record = buildRecord(
    own(fields, 'epoch'),
    own(fields, 'revision'),
    own(fields, 'earned'),
    readPreferences(asFields(own(fields, 'preferences')) ?? NO_FIELDS, DEFAULT_PREFERENCES),
  );
  const status = encodeRecord(record) === raw ? 'current' : 'repaired';
  return Object.freeze({ status, record });
}

/**
 * Merges two records. The operation is commutative, associative and idempotent,
 * so tabs converge regardless of the order in which they synchronise.
 */
export function mergeRecords(left: JournalRecord, right: JournalRecord): JournalRecord {
  if (left.epoch !== right.epoch) return left.epoch > right.epoch ? left : right;

  const rightLeads =
    left.revision === right.revision
      ? preferenceRank(right.preferences) > preferenceRank(left.preferences)
      : right.revision > left.revision;
  const lead = rightLeads ? right : left;

  return buildRecord(left.epoch, lead.revision, [...left.earned, ...right.earned], lead.preferences);
}

/** Adds an observation. Returns the same record when nothing changes. */
export function addObservation(record: JournalRecord, chapter: Chapter): JournalRecord {
  if (!CHAPTERS.includes(chapter) || record.earned.includes(chapter)) return record;
  return buildRecord(record.epoch, record.revision, [...record.earned, chapter], record.preferences);
}

/** Applies valid patch fields. Returns the same record when nothing changes. */
export function editPreferences(record: JournalRecord, patch: Partial<JournalPreferences>): JournalRecord {
  const preferences = readPreferences(asFields(patch) ?? NO_FIELDS, record.preferences);
  if (samePreferences(preferences, record.preferences)) return record;
  return buildRecord(record.epoch, advance(record.revision), record.earned, preferences);
}

/** Produces an empty record that outranks everything in the current epoch. */
export function eraseRecord(record: JournalRecord): JournalRecord {
  return buildRecord(advance(record.epoch), 0, [], DEFAULT_PREFERENCES);
}

const FNV_OFFSET_128 = 0x6c62272e07bb014262b821756295c58dn;
const FNV_PRIME_128 = 0x0000000001000000000000000000013bn;
const MASK_128 = (1n << 128n) - 1n;

/** FNV-1a over UTF-16 code units, low byte first. Provides spread, not secrecy. */
function digest(text: string): string {
  let hash = FNV_OFFSET_128;
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    hash = ((hash ^ BigInt(unit & 0xff)) * FNV_PRIME_128) & MASK_128;
    hash = ((hash ^ BigInt(unit >>> 8)) * FNV_PRIME_128) & MASK_128;
  }
  return hash.toString(16).padStart(32, '0');
}

function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= MAX_IDENTIFIER_LENGTH;
}

/**
 * Derives the storage key for one pilot in one universe. The key contains a
 * digest and never the identifiers themselves. Returns null when an identifier
 * is unusable, which prevents anonymous pilots from sharing a record.
 */
export function journalKey(identity: JournalIdentity): string | null {
  const { universeId, pilotId } = identity;
  if (!isIdentifier(universeId) || !isIdentifier(pilotId)) return null;
  return `watch-journal.${digest(`${universeId.length}.${universeId}${pilotId}`)}`;
}

type ReadOutcome = { readonly ok: true; readonly raw: unknown } | { readonly ok: false };

/** One storage entry with exceptions converted to results. */
interface Slot {
  readonly read: () => ReadOutcome;
  readonly write: (text: string) => boolean;
  readonly remove: () => boolean;
}

const DETACHED_SLOT: Slot = Object.freeze({
  read: (): ReadOutcome => ({ ok: false }),
  write: () => false,
  remove: () => false,
});

function openSlot(store: KeyValueStore | null, key: string | null): Slot {
  if (store === null || key === null) return DETACHED_SLOT;
  return {
    read: () => {
      try {
        return { ok: true, raw: store.getItem(key) };
      } catch {
        return { ok: false };
      }
    },
    write: (text) => {
      try {
        store.setItem(key, text);
        return true;
      } catch {
        return false;
      }
    },
    remove: () => {
      try {
        store.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}

function createJournal(slot: Slot): WatchJournal {
  let record = BLANK_RECORD;
  let source: JournalSource = 'empty';
  let pending = false;
  let expanded = false;
  /** True once this journal has shared a readable record with storage. */
  let linked = false;

  const snapshot = (): JournalSnapshot => Object.freeze({ record, expanded, pending, source });

  /** Merges storage into memory and reports whether a write is safe. */
  const pull = (): boolean => {
    const outcome = slot.read();
    if (!outcome.ok) {
      source = 'unavailable';
      return false;
    }

    const parsed = parseRecord(outcome.raw);
    source = parsed.status;

    switch (parsed.status) {
      case 'empty':
        // A shared record that disappears was erased elsewhere.
        if (linked) {
          record = eraseRecord(record);
          linked = false;
        }
        pending = hasContent(record);
        return true;
      case 'corrupt':
        pending = hasContent(record);
        return true;
      case 'future':
        pending = hasContent(record);
        return false;
      default:
        record = mergeRecords(record, parsed.record);
        linked = true;
        pending = encodeRecord(record) !== encodeRecord(parsed.record);
        return true;
    }
  };

  const push = (): boolean => {
    if (!slot.write(encodeRecord(record))) return false;
    source = 'current';
    linked = true;
    pending = false;
    return true;
  };

  /** Applies one explicit change and saves any outstanding work with it. */
  const commit = (change: (current: JournalRecord) => JournalRecord): JournalSnapshot => {
    const writable = pull();
    const next = change(record);
    if (next !== record) {
      record = next;
      pending = true;
    }
    if (writable && pending) push();
    return snapshot();
  };

  const erase = (): JournalSnapshot => {
    const writable = pull();
    record = eraseRecord(record);
    expanded = false;

    if (source === 'empty') {
      pending = false;
      return snapshot();
    }

    // An empty record with a higher epoch stops other tabs from restoring data.
    // Removal covers full storage, unreadable entries and future schemas.
    pending = true;
    const marked = writable && push();
    if (!marked && slot.remove()) {
      source = 'empty';
      linked = false;
      pending = false;
    }
    return snapshot();
  };

  pull();

  return Object.freeze({
    snapshot,
    refresh: () => {
      pull();
      return snapshot();
    },
    observe: (chapter: Chapter) => commit((current) => addObservation(current, chapter)),
    updatePreferences: (patch: Partial<JournalPreferences>) =>
      commit((current) => editPreferences(current, patch)),
    clearPreferences: () => commit((current) => editPreferences(current, DEFAULT_PREFERENCES)),
    erase,
    setExpanded: (value: boolean) => {
      expanded = value === true;
      return snapshot();
    },
  });
}

/**
 * Creates an isolated factory around injected storage. Pass null when the host
 * has no storage, in which case every journal lives in memory. Factories share
 * no state with each other except through the injected store.
 */
export function createWatchJournalFactory(store: KeyValueStore | null): WatchJournalFactory {
  const journals = new Map<string, WatchJournal>();

  return Object.freeze({
    open: (identity: JournalIdentity): WatchJournal => {
      const key = journalKey(identity);
      if (key === null) return createJournal(DETACHED_SLOT);

      const existing = journals.get(key);
      if (existing !== undefined) {
        existing.refresh();
        return existing;
      }

      const journal = createJournal(openSlot(store, key));
      journals.set(key, journal);
      return journal;
    },
  });
}
