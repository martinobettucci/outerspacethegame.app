/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BLANK_RECORD,
  CHAPTERS,
  DEFAULT_PREFERENCES,
  JOURNAL_SCHEMA,
  MAX_ENCODED_LENGTH,
  MAX_IDENTIFIER_LENGTH,
  addObservation,
  createWatchJournalFactory,
  editPreferences,
  encodeRecord,
  eraseRecord,
  journalKey,
  mergeRecords,
  parseRecord,
} from './watchJournal';
import type {
  Chapter,
  JournalIdentity,
  JournalPreferences,
  JournalRecord,
  KeyValueStore,
  WatchJournal,
} from './watchJournal';

class FakeStore implements KeyValueStore {
  readonly entries = new Map<string, string>();
  failReads = false;
  failWrites = false;
  failRemovals = false;
  writes = 0;
  removals = 0;

  getItem(key: string): string | null {
    if (this.failReads) throw new Error('read refused');
    return this.entries.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('quota exceeded');
    this.writes += 1;
    this.entries.set(key, value);
  }

  removeItem(key: string): void {
    if (this.failRemovals) throw new Error('removal refused');
    this.removals += 1;
    this.entries.delete(key);
  }

  failAll(fail: boolean): void {
    this.failReads = fail;
    this.failWrites = fail;
    this.failRemovals = fail;
  }
}

interface RecordParts {
  readonly epoch?: number;
  readonly revision?: number;
  readonly earned?: readonly Chapter[];
  readonly preferences?: Partial<JournalPreferences>;
}

function makeRecord(parts: RecordParts = {}): JournalRecord {
  return {
    epoch: parts.epoch ?? 0,
    revision: parts.revision ?? 0,
    earned: parts.earned ?? [],
    preferences: { ...DEFAULT_PREFERENCES, ...parts.preferences },
  };
}

/** Passes deliberately mistyped values through typed interfaces. */
function hostile<T>(value: unknown): T {
  return value as T;
}

function keyOf(identity: JournalIdentity): string {
  const key = journalKey(identity);
  if (key === null) throw new Error('expected a usable identity');
  return key;
}

const PILOT_A: JournalIdentity = { universeId: 'universe-one', pilotId: 'pilot-alpha' };
const PILOT_B: JournalIdentity = { universeId: 'universe-one', pilotId: 'pilot-beta' };
const PILOT_A_ELSEWHERE: JournalIdentity = { universeId: 'universe-two', pilotId: 'pilot-alpha' };

let store: FakeStore;

/** Each factory stands for one browser tab over the shared store. */
function openTab(identity: JournalIdentity = PILOT_A): WatchJournal {
  return createWatchJournalFactory(store).open(identity);
}

function storedRecord(identity: JournalIdentity = PILOT_A): JournalRecord {
  return parseRecord(store.entries.get(keyOf(identity))).record;
}

beforeEach(() => {
  store = new FakeStore();
});

describe('defaults', () => {
  it('starts with a visible hint on the home chapter', () => {
    expect(DEFAULT_PREFERENCES).toEqual({
      hidden: false,
      chapter: 'home',
      side: 'right',
      locale: 'en',
      replay: false,
    });
    expect(BLANK_RECORD.earned).toEqual([]);
  });

  it('lists the seven chapters in canonical order', () => {
    expect(CHAPTERS).toEqual(['home', 'scope', 'probe', 'mine', 'farm', 'crew', 'signal']);
  });
});

describe('journalKey', () => {
  it('is deterministic and contains only a prefix and a digest', () => {
    const key = keyOf(PILOT_A);
    expect(key).toBe(keyOf({ ...PILOT_A }));
    expect(key).toMatch(/^watch-journal\.[0-9a-f]{32}$/);
    expect(key).not.toContain(PILOT_A.pilotId);
    expect(key).not.toContain(PILOT_A.universeId);
  });

  it('separates pilots and universes', () => {
    const keys = [PILOT_A, PILOT_B, PILOT_A_ELSEWHERE].map(keyOf);
    expect(new Set(keys).size).toBe(3);
  });

  it('separates identities whose joined text would match', () => {
    const pairs: readonly JournalIdentity[] = [
      { universeId: 'ab', pilotId: 'c' },
      { universeId: 'a', pilotId: 'bc' },
      { universeId: 'c', pilotId: 'ab' },
      { universeId: 'bc', pilotId: 'a' },
    ];
    expect(new Set(pairs.map(keyOf)).size).toBe(pairs.length);
  });

  it('keeps a grid of similar identities distinct', () => {
    const keys = new Set<string>();
    for (let universe = 0; universe < 30; universe += 1) {
      for (let pilot = 0; pilot < 30; pilot += 1) {
        keys.add(keyOf({ universeId: `${universe}`, pilotId: `${pilot}` }));
      }
    }
    expect(keys.size).toBe(900);
  });

  it('accepts unusual text without exposing it', () => {
    const key = keyOf({ universeId: '../__proto__', pilotId: 'é\u0000\ud800' });
    expect(key).toMatch(/^watch-journal\.[0-9a-f]{32}$/);
  });

  it('rejects unusable identifiers', () => {
    const unusable: readonly unknown[] = [
      '',
      '   ',
      'x'.repeat(MAX_IDENTIFIER_LENGTH + 1),
      null,
      undefined,
      7,
      {},
    ];
    for (const value of unusable) {
      expect(journalKey({ universeId: 'u', pilotId: hostile<string>(value) })).toBeNull();
      expect(journalKey({ universeId: hostile<string>(value), pilotId: 'p' })).toBeNull();
    }
  });
});

describe('parseRecord and encodeRecord', () => {
  it('round trips a complete record', () => {
    const record = makeRecord({
      epoch: 2,
      revision: 9,
      earned: ['home', 'mine', 'signal'],
      preferences: { hidden: true, chapter: 'mine', side: 'left', locale: 'fr', replay: true },
    });
    expect(parseRecord(encodeRecord(record))).toEqual({ status: 'current', record });
  });

  it('reports missing content as empty', () => {
    expect(parseRecord(null)).toEqual({ status: 'empty', record: BLANK_RECORD });
    expect(parseRecord(undefined)).toEqual({ status: 'empty', record: BLANK_RECORD });
  });

  it('returns a blank record for corrupt content', () => {
    const samples: readonly unknown[] = [
      '',
      '{',
      'null',
      '[]',
      '42',
      '"text"',
      '{}',
      '{"schema":0}',
      '{"schema":-1}',
      '{"schema":"2"}',
      '{"schema":1.5}',
      '{"schema":1e999}',
      '{"schema":null}',
      '['.repeat(20_000),
      ' '.repeat(MAX_ENCODED_LENGTH + 1),
      17,
      true,
      { schema: JOURNAL_SCHEMA },
    ];
    for (const sample of samples) {
      expect(parseRecord(sample)).toEqual({ status: 'corrupt', record: BLANK_RECORD });
    }
  });

  it('recognises a future schema without interpreting it', () => {
    const raw = JSON.stringify({ schema: JOURNAL_SCHEMA + 1, earned: ['home'] });
    expect(parseRecord(raw)).toEqual({ status: 'future', record: BLANK_RECORD });
  });

  it('fills missing fields with defaults', () => {
    const raw = JSON.stringify({ schema: JOURNAL_SCHEMA, earned: ['probe'] });
    expect(parseRecord(raw)).toEqual({
      status: 'repaired',
      record: makeRecord({ earned: ['probe'] }),
    });
  });

  it('keeps valid fields and discards hostile neighbours', () => {
    const raw = JSON.stringify({
      schema: JOURNAL_SCHEMA,
      epoch: -4,
      revision: '9',
      earned: ['mine', 'home', 'home', '__proto__', 'bridge', 4, null, ['scope']],
      preferences: { hidden: 'yes', chapter: 'constructor', side: 'left', locale: 'de', replay: 1 },
    });
    expect(parseRecord(raw)).toEqual({
      status: 'repaired',
      record: makeRecord({ revision: 1, earned: ['home', 'mine'], preferences: { side: 'left' } }),
    });
  });

  it('replaces fields of the wrong container type', () => {
    const raw = JSON.stringify({
      schema: JOURNAL_SCHEMA,
      earned: { 0: 'home', length: 1 },
      preferences: ['fr'],
    });
    expect(parseRecord(raw)).toEqual({ status: 'repaired', record: BLANK_RECORD });
  });

  it('ignores prototype fields in stored text', () => {
    const raw = '{"schema":2,"__proto__":{"earned":["home"]},"preferences":{"__proto__":{"hidden":true}}}';
    expect(parseRecord(raw).record).toEqual(BLANK_RECORD);
    expect(Object.hasOwn(Object.prototype, 'earned')).toBe(false);
    expect(Object.hasOwn(Object.prototype, 'hidden')).toBe(false);
  });

  it('drops unknown fields when encoding', () => {
    const record = hostile<JournalRecord>({
      ...makeRecord({ earned: ['home'] }),
      pilotName: 'Someone',
      coordinates: [1, 2, 3],
    });
    const text = encodeRecord(record);
    expect(text).toBe(encodeRecord(makeRecord({ earned: ['home'] })));
    expect(text).not.toContain('Someone');
    expect(text).not.toContain('coordinates');
  });

  it('migrates a complete flat record from schema 1', () => {
    const raw = JSON.stringify({
      schema: 1,
      revision: 4,
      earned: ['scope', 'home'],
      hidden: true,
      chapter: 'scope',
      side: 'left',
      locale: 'fr',
      replay: true,
    });
    expect(parseRecord(raw)).toEqual({
      status: 'migrated',
      record: makeRecord({
        revision: 4,
        earned: ['home', 'scope'],
        preferences: { hidden: true, chapter: 'scope', side: 'left', locale: 'fr', replay: true },
      }),
    });
  });

  it('migrates a partial record from schema 1', () => {
    const raw = JSON.stringify({ schema: 1, locale: 'fr', side: 'top' });
    expect(parseRecord(raw)).toEqual({
      status: 'migrated',
      record: makeRecord({ revision: 1, preferences: { locale: 'fr' } }),
    });
  });

  it('returns frozen data', () => {
    const { record } = parseRecord(encodeRecord(makeRecord({ earned: ['home'] })));
    expect(Object.isFrozen(record)).toBe(true);
    expect(Object.isFrozen(record.earned)).toBe(true);
    expect(Object.isFrozen(record.preferences)).toBe(true);
  });
});

describe('mergeRecords', () => {
  const samples: readonly JournalRecord[] = [
    makeRecord(),
    makeRecord({ earned: ['home', 'crew'] }),
    makeRecord({ revision: 2, earned: ['scope'], preferences: { side: 'left' } }),
    makeRecord({ revision: 2, earned: ['farm'], preferences: { locale: 'fr' } }),
    makeRecord({ revision: 5, preferences: { hidden: true } }),
    makeRecord({ epoch: 1 }),
    makeRecord({ epoch: 1, revision: 1, earned: ['signal'], preferences: { replay: true } }),
  ];

  it('is idempotent', () => {
    for (const sample of samples) expect(mergeRecords(sample, sample)).toEqual(sample);
  });

  it('is commutative', () => {
    for (const left of samples) {
      for (const right of samples) {
        expect(mergeRecords(left, right)).toEqual(mergeRecords(right, left));
      }
    }
  });

  it('is associative', () => {
    for (const first of samples) {
      for (const second of samples) {
        for (const third of samples) {
          expect(mergeRecords(mergeRecords(first, second), third)).toEqual(
            mergeRecords(first, mergeRecords(second, third)),
          );
        }
      }
    }
  });

  it('unites observations and keeps the newest preferences', () => {
    const older = makeRecord({ revision: 3, earned: ['signal'], preferences: { locale: 'fr' } });
    const newer = makeRecord({ revision: 4, earned: ['home'], preferences: { side: 'left' } });
    expect(mergeRecords(older, newer)).toEqual(
      makeRecord({ revision: 4, earned: ['home', 'signal'], preferences: { side: 'left' } }),
    );
  });

  it('lets a higher epoch replace earlier content', () => {
    const before = makeRecord({ revision: 40, earned: [...CHAPTERS] });
    const after = makeRecord({ epoch: 1 });
    expect(mergeRecords(before, after)).toEqual(after);
  });

  it('leaves its inputs unchanged', () => {
    const left = makeRecord({ earned: ['home'] });
    const right = makeRecord({ earned: ['scope'] });
    mergeRecords(left, right);
    expect(left).toEqual(makeRecord({ earned: ['home'] }));
    expect(right).toEqual(makeRecord({ earned: ['scope'] }));
  });
});

describe('pure edits', () => {
  it('adds observations in canonical order', () => {
    const record = addObservation(addObservation(BLANK_RECORD, 'signal'), 'home');
    expect(record.earned).toEqual(['home', 'signal']);
    expect(record.revision).toBe(0);
  });

  it('returns the same record for repeated or unknown observations', () => {
    const record = addObservation(BLANK_RECORD, 'home');
    expect(addObservation(record, 'home')).toBe(record);
    expect(addObservation(record, hostile<Chapter>('bridge'))).toBe(record);
  });

  it('raises the revision once per effective preference edit', () => {
    const record = editPreferences(BLANK_RECORD, { locale: 'fr', side: 'left' });
    expect(record.revision).toBe(1);
    expect(record.preferences).toEqual({ ...DEFAULT_PREFERENCES, locale: 'fr', side: 'left' });
    expect(editPreferences(record, { locale: 'fr' })).toBe(record);
    expect(editPreferences(record, {})).toBe(record);
  });

  it('ignores invalid patches', () => {
    const patches: readonly unknown[] = [
      null,
      'fr',
      [],
      { locale: 'de' },
      { hidden: 1 },
      { chapter: 'toString' },
      { side: undefined },
    ];
    for (const patch of patches) {
      expect(editPreferences(BLANK_RECORD, hostile<Partial<JournalPreferences>>(patch))).toBe(
        BLANK_RECORD,
      );
    }
  });

  it('keeps counters within the safe integer range', () => {
    const limit = Number.MAX_SAFE_INTEGER;
    const record = makeRecord({ epoch: limit, revision: limit });
    expect(editPreferences(record, { replay: true }).revision).toBe(limit);
    expect(eraseRecord(record).epoch).toBe(limit);
  });

  it('erases content and advances the epoch', () => {
    const record = makeRecord({ epoch: 3, revision: 8, earned: ['home'] });
    expect(eraseRecord(record)).toEqual(makeRecord({ epoch: 4 }));
  });
});

describe('journal basics', () => {
  it('opens compact and performs no write', () => {
    const journal = openTab();
    expect(journal.snapshot()).toEqual({
      record: BLANK_RECORD,
      expanded: false,
      pending: false,
      source: 'empty',
    });
    journal.refresh();
    expect(store.writes).toBe(0);
    expect(store.removals).toBe(0);
  });

  it('exposes training state only', () => {
    expect(Object.keys(openTab().snapshot()).sort()).toEqual(['expanded', 'pending', 'record', 'source']);
  });

  it('stores observations and preferences for the next session', () => {
    const journal = openTab();
    journal.observe('home');
    journal.updatePreferences({ locale: 'fr', chapter: 'scope', replay: true });

    const { record, source, pending } = openTab().snapshot();
    expect(record.earned).toEqual(['home']);
    expect(record.preferences).toEqual({
      ...DEFAULT_PREFERENCES,
      locale: 'fr',
      chapter: 'scope',
      replay: true,
    });
    expect(source).toBe('current');
    expect(pending).toBe(false);
  });

  it('allows any chapter to be selected without earning it', () => {
    const { record } = openTab().updatePreferences({ chapter: 'signal' });
    expect(record.preferences.chapter).toBe('signal');
    expect(record.earned).toEqual([]);
  });

  it('skips writes when an action changes nothing', () => {
    const journal = openTab();
    journal.observe('home');
    journal.observe('home');
    journal.updatePreferences({ locale: 'en' });
    journal.clearPreferences();
    journal.observe(hostile<Chapter>('bridge'));
    expect(store.writes).toBe(1);
  });

  it('keeps expansion in session memory', () => {
    const journal = openTab();
    expect(journal.setExpanded(true).expanded).toBe(true);
    expect(store.writes).toBe(0);
    expect(openTab().snapshot().expanded).toBe(false);
    expect(journal.setExpanded(hostile<boolean>('yes')).expanded).toBe(false);
  });

  it('stores no identifier in keys or values', () => {
    openTab().observe('home');
    const content = [...store.entries].flat().join('\n');
    expect(content).not.toContain(PILOT_A.pilotId);
    expect(content).not.toContain(PILOT_A.universeId);
  });

  it('returns frozen snapshots that later actions leave intact', () => {
    const journal = openTab();
    const before = journal.observe('home');
    journal.observe('scope');
    expect(Object.isFrozen(before)).toBe(true);
    expect(before.record.earned).toEqual(['home']);
  });

  it('never loses observations through preference actions', () => {
    const journal = openTab();
    let count = 0;
    for (const chapter of CHAPTERS) {
      journal.observe(chapter);
      journal.updatePreferences({ chapter, hidden: true });
      const { earned } = journal.clearPreferences().record;
      expect(earned.length).toBeGreaterThan(count);
      count = earned.length;
    }
    expect(storedRecord().earned).toEqual([...CHAPTERS]);
  });
});

describe('pilot isolation', () => {
  it('separates pilots and universes in storage', () => {
    const factory = createWatchJournalFactory(store);
    factory.open(PILOT_A).observe('home');
    factory.open(PILOT_B).observe('mine');
    factory.open(PILOT_A_ELSEWHERE).observe('crew');

    expect(store.entries.size).toBe(3);
    expect(storedRecord(PILOT_A).earned).toEqual(['home']);
    expect(storedRecord(PILOT_B).earned).toEqual(['mine']);
    expect(storedRecord(PILOT_A_ELSEWHERE).earned).toEqual(['crew']);
  });

  it('clears preferences for one pilot and keeps earned observations', () => {
    const factory = createWatchJournalFactory(store);
    const custom: JournalPreferences = {
      hidden: true,
      chapter: 'farm',
      side: 'left',
      locale: 'fr',
      replay: true,
    };
    for (const identity of [PILOT_A, PILOT_B]) {
      factory.open(identity).observe('farm');
      factory.open(identity).updatePreferences(custom);
    }

    factory.open(PILOT_A).clearPreferences();

    expect(storedRecord(PILOT_A).preferences).toEqual(DEFAULT_PREFERENCES);
    expect(storedRecord(PILOT_A).earned).toEqual(['farm']);
    expect(storedRecord(PILOT_B).preferences).toEqual(custom);
  });

  it('erases one pilot and leaves the others untouched', () => {
    const factory = createWatchJournalFactory(store);
    factory.open(PILOT_A).observe('home');
    factory.open(PILOT_B).observe('home');
    factory.open(PILOT_A_ELSEWHERE).observe('home');
    const others = [PILOT_B, PILOT_A_ELSEWHERE].map((id) => store.entries.get(keyOf(id)));

    factory.open(PILOT_A).erase();

    expect(storedRecord(PILOT_A).earned).toEqual([]);
    expect([PILOT_B, PILOT_A_ELSEWHERE].map((id) => store.entries.get(keyOf(id)))).toEqual(others);
  });

  it('keeps memory progress when pilots switch without working storage', () => {
    store.failAll(true);
    const factory = createWatchJournalFactory(store);
    factory.open(PILOT_A).observe('home');
    expect(factory.open(PILOT_B).snapshot().record).toEqual(BLANK_RECORD);
    factory.open(PILOT_B).observe('mine');
    expect(factory.open(PILOT_A).snapshot().record.earned).toEqual(['home']);
    expect(factory.open(PILOT_B).snapshot().record.earned).toEqual(['mine']);
  });

  it('shares no memory between factories', () => {
    const first = createWatchJournalFactory(null).open(PILOT_A);
    first.observe('home');
    expect(createWatchJournalFactory(null).open(PILOT_A).snapshot().record).toEqual(BLANK_RECORD);
  });

  it('gives each unusable identity a separate memory journal', () => {
    const factory = createWatchJournalFactory(store);
    const anonymous: JournalIdentity = { universeId: 'universe-one', pilotId: '' };
    const first = factory.open(anonymous);
    expect(first.observe('home').record.earned).toEqual(['home']);
    expect(factory.open(anonymous).snapshot().record).toEqual(BLANK_RECORD);
    expect(store.entries.size).toBe(0);
  });
});

describe('tabs', () => {
  it('unites observations from tabs opened together', () => {
    const first = openTab();
    const second = openTab();
    first.observe('signal');
    second.observe('home');
    expect(storedRecord().earned).toEqual(['home', 'signal']);
    expect(first.refresh().record.earned).toEqual(['home', 'signal']);
  });

  it('combines preference edits made in turn', () => {
    const first = openTab();
    const second = openTab();
    first.updatePreferences({ locale: 'fr' });
    second.updatePreferences({ side: 'left' });
    expect(first.refresh().record.preferences).toEqual({
      ...DEFAULT_PREFERENCES,
      locale: 'fr',
      side: 'left',
    });
  });

  it('propagates cleared preferences to a stale tab', () => {
    const first = openTab();
    first.updatePreferences({ hidden: true, locale: 'fr' });
    const second = openTab();
    first.clearPreferences();
    const { record } = second.observe('probe');
    expect(record.preferences).toEqual(DEFAULT_PREFERENCES);
    expect(record.earned).toEqual(['probe']);
  });

  it('prevents a stale tab from restoring erased data', () => {
    const first = openTab();
    first.observe('home');
    const second = openTab();
    first.erase();
    expect(second.observe('crew').record.earned).toEqual(['crew']);
    expect(storedRecord().earned).toEqual(['crew']);
  });

  it('honours removal of the entry by the browser', () => {
    const journal = openTab();
    journal.observe('home');
    store.entries.clear();
    const { record, pending } = journal.refresh();
    expect(record.earned).toEqual([]);
    expect(pending).toBe(false);
    expect(store.entries.size).toBe(0);
  });
});

describe('erase', () => {
  it('collapses the hint and restores defaults', () => {
    const journal = openTab();
    journal.observe('home');
    journal.updatePreferences({ hidden: true });
    journal.setExpanded(true);
    const { record, expanded, pending } = journal.erase();
    expect(record).toEqual(makeRecord({ epoch: 1 }));
    expect(expanded).toBe(false);
    expect(pending).toBe(false);
  });

  it('creates no entry when none exists', () => {
    const { pending, source } = openTab().erase();
    expect(pending).toBe(false);
    expect(source).toBe('empty');
    expect(store.entries.size).toBe(0);
  });

  it('removes the entry when storage refuses the empty record', () => {
    const first = openTab();
    first.observe('home');
    const second = openTab();
    store.failWrites = true;
    expect(first.erase().pending).toBe(false);
    expect(store.entries.size).toBe(0);
    expect(second.refresh().record.earned).toEqual([]);
  });

  it('removes the entry when it cannot be read', () => {
    const journal = openTab();
    journal.observe('home');
    store.failReads = true;
    expect(journal.erase().record.earned).toEqual([]);
    expect(store.entries.size).toBe(0);
  });

  it('keeps a failed erase pending and completes it with the next action', () => {
    const journal = openTab();
    journal.observe('home');
    store.failAll(true);
    expect(journal.erase().pending).toBe(true);

    store.failAll(false);
    const { record, pending } = journal.refresh();
    expect(record.earned).toEqual([]);
    expect(pending).toBe(true);

    journal.observe('farm');
    expect(storedRecord().earned).toEqual(['farm']);
  });
});

describe('storage failures', () => {
  it('works in memory without a store', () => {
    const journal = createWatchJournalFactory(null).open(PILOT_A);
    const { record, source, pending } = journal.observe('home');
    expect(record.earned).toEqual(['home']);
    expect(source).toBe('unavailable');
    expect(pending).toBe(true);
  });

  it('keeps progress after a quota failure and saves it with a later action', () => {
    const journal = openTab();
    store.failWrites = true;
    expect(journal.observe('home').pending).toBe(true);
    expect(journal.updatePreferences({ locale: 'fr' }).record.preferences.locale).toBe('fr');
    expect(store.entries.size).toBe(0);

    store.failWrites = false;
    expect(journal.refresh().pending).toBe(true);
    expect(store.writes).toBe(0);

    expect(journal.observe('home').pending).toBe(false);
    expect(storedRecord().earned).toEqual(['home']);
    expect(storedRecord().preferences.locale).toBe('fr');
  });

  it('avoids writing over content that it could not read', () => {
    openTab().observe('home');
    const writesBefore = store.writes;

    store.failReads = true;
    const journal = openTab();
    const failed = journal.observe('mine');
    expect(failed.source).toBe('unavailable');
    expect(failed.pending).toBe(true);
    expect(store.writes).toBe(writesBefore);

    store.failReads = false;
    expect(journal.refresh().record.earned).toEqual(['home', 'mine']);
    journal.observe('mine');
    expect(storedRecord().earned).toEqual(['home', 'mine']);
  });

  it('survives a store that returns values of the wrong type', () => {
    const broken: KeyValueStore = {
      getItem: () => hostile<string>({ schema: JOURNAL_SCHEMA }),
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    const journal = createWatchJournalFactory(broken).open(PILOT_A);
    expect(journal.snapshot().source).toBe('corrupt');
    expect(journal.observe('home').record.earned).toEqual(['home']);
  });
});

describe('unexpected stored records', () => {
  it('leaves corrupt text alone until an explicit change', () => {
    const key = keyOf(PILOT_A);
    store.entries.set(key, '{broken');
    const journal = openTab();
    expect(journal.snapshot().source).toBe('corrupt');
    expect(store.entries.get(key)).toBe('{broken');

    journal.observe('home');
    expect(storedRecord().earned).toEqual(['home']);
  });

  it('keeps memory when stored text becomes corrupt', () => {
    const journal = openTab();
    journal.observe('home');
    store.entries.set(keyOf(PILOT_A), 'null');
    const { record, pending } = journal.refresh();
    expect(record.earned).toEqual(['home']);
    expect(pending).toBe(true);
  });

  it('preserves a future record and continues in memory', () => {
    const key = keyOf(PILOT_A);
    const future = JSON.stringify({ schema: JOURNAL_SCHEMA + 1, content: 'newer' });
    store.entries.set(key, future);

    const journal = openTab();
    journal.updatePreferences({ locale: 'fr' });
    const { record, source, pending } = journal.observe('home');
    expect(record.earned).toEqual(['home']);
    expect(record.preferences.locale).toBe('fr');
    expect(source).toBe('future');
    expect(pending).toBe(true);
    expect(store.entries.get(key)).toBe(future);
  });

  it('removes a future record when the pilot asks for erasure', () => {
    store.entries.set(keyOf(PILOT_A), JSON.stringify({ schema: JOURNAL_SCHEMA + 1 }));
    const { record, pending } = openTab().erase();
    expect(record.earned).toEqual([]);
    expect(pending).toBe(false);
    expect(store.entries.size).toBe(0);
  });

  it('upgrades an older record on the first explicit change', () => {
    const key = keyOf(PILOT_A);
    const legacy = JSON.stringify({ schema: 1, revision: 2, earned: ['home'], locale: 'fr' });
    store.entries.set(key, legacy);

    const journal = openTab();
    expect(journal.snapshot().source).toBe('migrated');
    expect(journal.snapshot().pending).toBe(false);
    expect(store.entries.get(key)).toBe(legacy);

    journal.observe('scope');
    const upgraded = parseRecord(store.entries.get(key));
    expect(upgraded.status).toBe('current');
    expect(upgraded.record).toEqual(
      makeRecord({ revision: 2, earned: ['home', 'scope'], preferences: { locale: 'fr' } }),
    );
  });
});
