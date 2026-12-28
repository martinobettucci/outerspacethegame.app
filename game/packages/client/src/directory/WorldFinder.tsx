/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O1-31 | docs/GAME_BOOK.md §3/17 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14.40 | docs/MANUAL_PLAN.md §10.19 */
import { GENERIC_MINE, type StoppedIndustry } from '@atg/shared';
import { mineWords } from '../i18n/genericMine';
import { term } from '../i18n/catalogue';
import { noTeam } from '../i18n/noTeam';
import { Flag, Hourglass, Orbit, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import './worldFinder.css';

export type FinderLanguage = 'en' | 'fr';
export type WorldState = 'colony' | 'awaiting' | 'orbital';
export type WorldFilter = 'all' | WorldState;

export interface FinderWorld {
  id: string;
  name: string;
  orbital?: boolean;
  awaitingFounders?: boolean;
  uncrewedIndustries?: readonly StoppedIndustry[];
}

export interface WorldFinderProps {
  worlds: readonly FinderWorld[];
  language: FinderLanguage;
  /** The world currently open in the game, as opposed to the highlighted row. */
  activeId?: string;
  onSelect: (id: string) => void;
  onPreview?: (id: string | undefined) => void;
}

export interface FinderRow {
  world: FinderWorld;
  state: WorldState;
  /** True for the first entry of the unfiltered list. */
  primary: boolean;
}

export interface KeyPress {
  key: string;
  repeat: boolean;
  /** Alt, Ctrl, Meta or Shift is held. */
  modified: boolean;
  /** An input method editor is composing text. */
  composing: boolean;
}

export type KeyZone = 'search' | 'list';
export type KeyAction = { type: 'move'; id: string } | { type: 'open'; id: string } | { type: 'block' };

interface FinderCopy {
  search: string;
  status: string;
  list: string;
  filters: Record<WorldFilter, string>;
  states: Record<WorldState, string>;
  primary: string;
  current: string;
  noWorlds: string;
  noMatch: string;
  reset: string;
  hint: string;
  count: (shown: number, total: number) => string;
  position: (position: number, total: number) => string;
}

const FILTERS: readonly WorldFilter[] = ['all', 'colony', 'awaiting', 'orbital'];

const STATE_ICONS: Record<WorldState, LucideIcon> = {
  colony: Flag,
  awaiting: Hourglass,
  orbital: Orbit,
};

const COPY: Record<FinderLanguage, FinderCopy> = {
  en: {
    search: 'Search worlds',
    status: 'World status',
    list: 'Worlds',
    filters: {
      all: 'All worlds',
      colony: 'Colonies',
      awaiting: 'Awaiting settlers',
      orbital: 'Orbital sites',
    },
    states: { colony: 'Colony', awaiting: 'Awaiting settlers', orbital: 'Orbital site' },
    primary: 'Primary',
    current: 'Current',
    noWorlds: 'No worlds on record.',
    noMatch: 'No world matches these filters.',
    reset: 'Clear filters',
    hint: '↑ ↓ Highlight · Enter Open',
    count: (shown, total) => `${shown} of ${total} ${total === 1 ? 'world' : 'worlds'}`,
    position: (position, total) => `${position} of ${total}`,
  },
  fr: {
    search: 'Rechercher un monde',
    status: 'Statut du monde',
    list: 'Mondes',
    filters: {
      all: 'Tous les mondes',
      colony: 'Colonies',
      awaiting: 'En attente de colons',
      orbital: 'Sites orbitaux',
    },
    states: { colony: 'Colonie', awaiting: 'En attente de colons', orbital: 'Site orbital' },
    primary: 'Principal',
    current: 'Actuel',
    noWorlds: 'Aucun monde enregistré.',
    noMatch: 'Aucun monde ne correspond à ces filtres.',
    reset: 'Effacer les filtres',
    hint: '↑ ↓ Parcourir · Entrée Ouvrir',
    count: (shown, total) => `${shown} sur ${total} ${total < 2 ? 'monde' : 'mondes'}`,
    position: (position, total) => `${position} sur ${total}`,
  },
};

/** An orbital site stays orbital even while it awaits its founders. */
export function worldState(world: FinderWorld): WorldState {
  if (world.orbital) return 'orbital';
  return world.awaitingFounders ? 'awaiting' : 'colony';
}

/** Folds case, accents, French ligatures, curly apostrophes and extra spaces. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[’ʼ]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Keeps the original order; "primary" is decided before any filtering. */
export function selectRows(
  worlds: readonly FinderWorld[],
  query: string,
  filter: WorldFilter,
): FinderRow[] {
  const needle = normalizeSearch(query);
  return worlds
    .map((world, index) => ({ world, state: worldState(world), primary: index === 0 }))
    .filter(
      (row) =>
        (filter === 'all' || row.state === filter) && normalizeSearch(row.world.name).includes(needle),
    );
}

function hasRow(rows: readonly FinderRow[], id: string | null | undefined): id is string {
  return rows.some((row) => row.world.id === id);
}

/** The requested row if visible, then the preferred one, then the first. */
export function resolveHighlight(
  rows: readonly FinderRow[],
  requestedId: string | null,
  preferredId?: string,
): string | null {
  if (hasRow(rows, requestedId)) return requestedId;
  if (hasRow(rows, preferredId)) return preferredId;
  return rows[0]?.world.id ?? null;
}

/** Maps a key press to an action; null leaves the browser's own behaviour alone. */
export function resolveKey(
  press: KeyPress,
  zone: KeyZone,
  rows: readonly FinderRow[],
  highlightedId: string | null,
): KeyAction | null {
  if (press.composing || press.modified) return null;

  if (press.key === 'Enter') {
    // The Enter that opened the modal may still be held down: never act on repeats.
    return !press.repeat && hasRow(rows, highlightedId)
      ? { type: 'open', id: highlightedId }
      : { type: 'block' };
  }

  const index = rows.findIndex((row) => row.world.id === highlightedId);
  const last = rows.length - 1;
  let target: number;
  switch (press.key) {
    case 'ArrowDown':
      target = Math.min(index + 1, last);
      break;
    case 'ArrowUp':
      target = Math.max(index - 1, 0);
      break;
    case 'Home':
    case 'End':
      // In the search field these keys belong to the text caret.
      if (zone === 'search') return null;
      target = press.key === 'Home' ? 0 : last;
      break;
    default:
      return null;
  }
  const row = rows[target];
  return row ? { type: 'move', id: row.world.id } : null;
}

export function WorldFinder({ worlds, language, activeId, onSelect, onPreview }: WorldFinderProps) {
  const copy = COPY[language];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<WorldFilter>('all');
  const [requestedId, setRequestedId] = useState<string | null>(null);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const rows = useMemo(() => selectRows(worlds, query, filter), [worlds, query, filter]);

  // Forget a row that left the list, so it cannot regain the highlight if it returns.
  if (requestedId !== null && !hasRow(rows, requestedId)) setRequestedId(null);

  // While searching, the best default is the first match rather than the current world.
  const searching = normalizeSearch(query) !== '';
  const highlightedId = resolveHighlight(rows, requestedId, searching ? undefined : activeId);
  useEffect(() => onPreview?.(highlightedId ?? undefined), [onPreview, highlightedId]);
  const highlightedIndex = rows.findIndex((row) => row.world.id === highlightedId);
  const highlightedRow = rows[highlightedIndex];

  // Runs on mount and on filtering only: live updates to `worlds` must not move the
  // scroll position, and neither must a pointer press on a partly visible row.
  useEffect(() => {
    listRef.current
      ?.querySelector('.wf-row[data-highlighted="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [query, filter]);

  // Removing the focused row would drop focus out of the modal; return it to the search.
  const focusLost = focusedRowId !== null && !hasRow(rows, focusedRowId);
  useEffect(() => {
    if (focusLost) searchRef.current?.focus();
  }, [focusLost]);

  function applyFilters(nextQuery: string, nextFilter: WorldFilter) {
    setQuery(nextQuery);
    setFilter(nextFilter);
    setRequestedId(null);
  }

  function open(id: string) {
    setRequestedId(id);
    onSelect(id);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>, zone: KeyZone) {
    const press: KeyPress = {
      key: event.key,
      repeat: event.repeat,
      modified: event.altKey || event.ctrlKey || event.metaKey || event.shiftKey,
      composing: event.nativeEvent.isComposing,
    };
    const action = resolveKey(press, zone, rows, highlightedId);
    if (action === null) return;
    event.preventDefault();

    if (action.type === 'open') {
      open(action.id);
    } else if (action.type === 'move') {
      setRequestedId(action.id);
      const index = rows.findIndex((row) => row.world.id === action.id);
      const button = listRef.current?.querySelectorAll<HTMLButtonElement>('.wf-row')[index];
      if (zone === 'list') button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'nearest' });
    }
  }

  const warning = (world: FinderWorld) => {
    const kinds = world.uncrewedIndustries;
    const words = noTeam[language];
    const name = (key: StoppedIndustry) => key === GENERIC_MINE.recipe ? mineWords[language].name : term(language, key);
    return kinds?.length ? kinds.map(name).join(', ') + ' · ' + words.stop + '. ' + words.index : '';
  };
  const emptyMessage = worlds.length === 0 ? copy.noWorlds : copy.noMatch;

  // A focused row is already read by assistive technology, so the live region stays silent.
  let announcement = '';
  if (highlightedRow === undefined) {
    announcement = emptyMessage;
  } else if (focusedRowId === null) {
    announcement = [
      highlightedRow.world.name,
      copy.states[highlightedRow.state],
      ...[warning(highlightedRow.world)].filter(Boolean),
      ...(highlightedRow.world.id === activeId ? [copy.current] : []),
      copy.position(highlightedIndex + 1, rows.length),
    ].join(', ');
  }

  return (
    <div className="wf" lang={language}>
      <div className="wf-toolbar">
        <input
          ref={searchRef}
          className="wf-control wf-search"
          type="search"
          aria-label={copy.search}
          placeholder={copy.search}
          value={query}
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          onChange={(event) => applyFilters(event.target.value, filter)}
          onFocus={() => setFocusedRowId(null)}
          onKeyDown={(event) => handleKeyDown(event, 'search')}
        />
        <select
          className="wf-control wf-select"
          aria-label={copy.status}
          value={filter}
          onChange={(event) => {
            const next = FILTERS.find((option) => option === event.target.value);
            if (next) applyFilters(query, next);
          }}
        >
          {FILTERS.map((option) => (
            <option key={option} value={option}>
              {copy.filters[option]}
            </option>
          ))}
        </select>
      </div>

      {rows.length > 0 ? (
        <ul ref={listRef} className="wf-list" aria-label={copy.list}>
          {rows.map(({ world, state, primary }) => {
            const StateIcon = STATE_ICONS[state];
            const current = world.id === activeId;
            const notice = warning(world);
            // The {' '} separators keep words apart in the button's accessible name.
            return (
              <li key={world.id}>
                <button
                  type="button"
                  className="wf-row"
                  data-state={state}
                  data-highlighted={world.id === highlightedId}
                  aria-current={current ? 'true' : undefined}
                  onClick={() => open(world.id)}
                  onFocus={() => {
                    setFocusedRowId(world.id);
                    setRequestedId(world.id);
                  }}
                  onBlur={() => setFocusedRowId(null)}
                  onKeyDown={(event) => handleKeyDown(event, 'list')}
                >
                  <span className="wf-led" aria-hidden="true" />
                  <span className="wf-name">{world.name}</span>{' '}
                  {primary && <span className="wf-tag">{copy.primary}</span>}{' '}
                  {current && <span className="wf-tag wf-tag-current">{copy.current}</span>}{' '}
                  <span className="wf-state">
                    <StateIcon size={15} strokeWidth={2} aria-hidden="true" />
                    {copy.states[state]}
                  </span>
                  {notice && <span className="wf-team">{notice}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="wf-empty">
          <p>{emptyMessage}</p>
          {worlds.length > 0 && (
            <button
              type="button"
              className="wf-control wf-reset"
              onClick={() => {
                applyFilters('', 'all');
                searchRef.current?.focus();
              }}
            >
              {copy.reset}
            </button>
          )}
        </div>
      )}

      <div className="wf-footer">
        <span className="wf-count">{copy.count(rows.length, worlds.length)}</span>
        <span>{copy.hint}</span>
      </div>
      <p className="wf-sr" role="status">
        {announcement}
      </p>
    </div>
  );
}
