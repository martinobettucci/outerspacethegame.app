/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { humanTime, wallDeadline, wallDelay } from '../hooks/devClock';
import { pauseWords } from '../i18n/devClock';
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { formatWatch } from '../i18n/displayUnits';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import './lockedInventory.css';

export type LockedInventoryLanguage = 'en' | 'fr';
export type LockedInventoryKind = 'ship' | 'unit' | 'npc' | 'article' | 'card' | 'world';
export type LockedInventoryPhase = 'packing' | 'sealed';

export interface LockedInventoryItem {
  /** Unique across both phases: it carries the selection from one refresh to the next. */
  id: string;
  kind: LockedInventoryKind;
  label: string;
  image?: string;
  phase: LockedInventoryPhase;
  /** Epoch milliseconds at which packing is due to end in a seal. */
  dueMs: number;
  /** Epoch milliseconds at which a sealed object unlocks, or null when none is set. */
  unlockMs: number | null;
}

export interface LockedInventoryProps {
  language: LockedInventoryLanguage;
  items: readonly LockedInventoryItem[];
  nowMs: number;
  open: (id: string) => void;
}

/* ------------------------------------------------------------------ */
/* Selection                                                           */
/* ------------------------------------------------------------------ */

export type LaneMove = 'previous' | 'next' | 'first' | 'last';

export interface LaneSelection {
  phase: LockedInventoryPhase;
  id: string | null;
  /** Position in the lane; designates the neighbour to pick when the object leaves. */
  slot: number;
  /** Last object chosen in each lane, restored when the filter comes back to it. */
  remembered: Readonly<Record<LockedInventoryPhase, string | null>>;
  /** Whether the live region should speak. The listbox already voices its own moves. */
  announce: boolean;
}

export const INITIAL_SELECTION: LaneSelection = {
  phase: 'packing',
  id: null,
  slot: 0,
  remembered: { packing: null, sealed: null },
  announce: false,
};

function isInstant(ms: number): boolean {
  return !Number.isNaN(new Date(ms).getTime());
}

function relevantInstant(item: LockedInventoryItem): number | null {
  return item.phase === 'packing' ? item.dueMs : item.unlockMs;
}

function sortKey(item: LockedInventoryItem): number {
  const instant = relevantInstant(item);
  return instant !== null && isInstant(instant) ? instant : Number.POSITIVE_INFINITY;
}

/** Objects of one phase, nearest deadline first. Independent of the fetch order. */
export function laneItems(
  items: readonly LockedInventoryItem[],
  phase: LockedInventoryPhase,
): LockedInventoryItem[] {
  return items
    .filter((item) => item.phase === phase)
    .sort((a, b) => {
      const keyA = sortKey(a);
      const keyB = sortKey(b);
      if (keyA !== keyB) return keyA < keyB ? -1 : 1;
      if (a.id === b.id) return 0;
      return a.id < b.id ? -1 : 1;
    });
}

/** Returns the same reference when nothing moves, so it is safe to call while rendering. */
function selectSlot(
  state: LaneSelection,
  lane: readonly LockedInventoryItem[],
  slot: number,
  announce: boolean,
): LaneSelection {
  const item = lane[slot];
  if (!item) return state;

  const sameObject = state.id === item.id && state.phase === item.phase;
  if (sameObject && state.slot === slot) return state;

  return {
    phase: item.phase,
    id: item.id,
    slot,
    remembered: { ...state.remembered, [item.phase]: item.id },
    announce: sameObject ? state.announce : announce,
  };
}

/**
 * Aligns the selection with freshly fetched items. The selected object is followed
 * into its new lane when its phase changes. If it has left, the object now in its
 * place is chosen. An empty fetch leaves the selection untouched.
 */
export function reconcileSelection(
  state: LaneSelection,
  items: readonly LockedInventoryItem[],
): LaneSelection {
  const current = items.find((item) => item.id === state.id);
  if (current) {
    const lane = laneItems(items, current.phase);
    return selectSlot(state, lane, lane.indexOf(current), true);
  }

  const wasSelecting = state.id !== null;
  const sameLane = laneItems(items, state.phase);
  if (sameLane.length > 0) {
    return selectSlot(state, sameLane, Math.min(state.slot, sameLane.length - 1), wasSelecting);
  }
  const otherPhase = state.phase === 'packing' ? 'sealed' : 'packing';
  return selectSlot(state, laneItems(items, otherPhase), 0, wasSelecting);
}

/** Moves along the lane and stops at both ends. */
export function moveSelection(
  state: LaneSelection,
  items: readonly LockedInventoryItem[],
  move: LaneMove,
  announce: boolean,
): LaneSelection {
  const lane = laneItems(items, state.phase);
  const last = lane.length - 1;
  const target: Record<LaneMove, number> = {
    previous: Math.max(0, state.slot - 1),
    next: Math.min(last, state.slot + 1),
    first: 0,
    last,
  };
  return selectSlot(state, lane, target[move], announce);
}

export function chooseObject(
  state: LaneSelection,
  items: readonly LockedInventoryItem[],
  id: string,
): LaneSelection {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) return state;
  const lane = laneItems(items, item.phase);
  return selectSlot(state, lane, lane.indexOf(item), false);
}

/** Changes lane, returning to the object last chosen there. An empty lane is refused. */
export function choosePhase(
  state: LaneSelection,
  items: readonly LockedInventoryItem[],
  phase: LockedInventoryPhase,
): LaneSelection {
  const lane = laneItems(items, phase);
  const remembered = lane.findIndex((item) => item.id === state.remembered[phase]);
  return selectSlot(state, lane, Math.max(0, remembered), true);
}

export function moveForKey(key: string): LaneMove | null {
  switch (key) {
    case 'ArrowLeft':
      return 'previous';
    case 'ArrowRight':
      return 'next';
    case 'Home':
      return 'first';
    case 'End':
      return 'last';
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Wording and deadlines                                               */
/* ------------------------------------------------------------------ */

interface Copy {
  title: string;
  filter: string;
  lanes: Record<LockedInventoryPhase, string>;
  /** Invariable wording: French phases must agree with objects of either gender. */
  phases: Record<LockedInventoryPhase, string>;
  kinds: Record<LockedInventoryKind, string>;
  previous: string;
  next: string;
  inspect: string;
  position: (index: number, count: number) => string;
  underMinute: string;
  remaining: Record<LockedInventoryPhase, (duration: string) => string>;
  reached: Record<LockedInventoryPhase, string>;
  scheduled: Record<LockedInventoryPhase, string>;
  noUnlock: string;
  unknown: string;
}

const COPY: Record<LockedInventoryLanguage, Copy> = {
  en: {
    title: 'Locked storage',
    filter: 'Show objects',
    lanes: { packing: 'Packing', sealed: 'Sealed' },
    phases: { packing: 'packing in progress', sealed: 'sealed' },
    kinds: {
      ship: 'Ship',
      unit: 'Unit',
      npc: 'Character',
      article: 'Article',
      card: 'Card',
      world: 'World',
    },
    previous: 'Previous object',
    next: 'Next object',
    inspect: 'Inspect',
    position: (index, count) => `${index} of ${count}`,
    underMinute: 'under a minute',
    remaining: {
      packing: (duration) => `Seal due in ${duration}`,
      sealed: (duration) => `Other recipients in ${duration}`,
    },
    reached: {
      packing: 'Seal due, awaiting confirmation',
      sealed: 'Other recipients allowed',
    },
    scheduled: { packing: 'Seal due', sealed: 'Other recipients' },
    noUnlock: 'No unlock date set',
    unknown: 'Deadline unavailable',
  },
  fr: {
    title: 'Stockage verrouillé',
    filter: 'Afficher les objets',
    lanes: { packing: 'Emballage', sealed: 'Scellés' },
    phases: { packing: 'emballage en cours', sealed: 'sous scellés' },
    kinds: {
      ship: 'Vaisseau',
      unit: 'Unité',
      npc: 'Personnage',
      article: 'Article',
      card: 'Carte',
      world: 'Monde',
    },
    previous: 'Objet précédent',
    next: 'Objet suivant',
    inspect: 'Inspecter',
    position: (index, count) => `${index} sur ${count}`,
    underMinute: 'moins d’une minute',
    remaining: {
      packing: (duration) => `Scellage prévu dans ${duration}`,
      sealed: (duration) => `Autres destinataires dans ${duration}`,
    },
    reached: {
      packing: 'Scellage attendu, en attente de confirmation',
      sealed: 'Autres destinataires autorisés',
    },
    scheduled: { packing: 'Scellage prévu', sealed: 'Autres destinataires' },
    noUnlock: 'Aucune date de déverrouillage',
    unknown: 'Échéance indisponible',
  },
};

function createFormats(language: LockedInventoryLanguage) {
  const unit = (name: 'day' | 'hour' | 'minute') =>
    new Intl.NumberFormat(language, { style: 'unit', unit: name, unitDisplay: 'short' });
  return {
    day: unit('day'),
    hour: unit('hour'),
    minute: unit('minute'),
  };
}

// Built once: the parent clock may re-render this component every second.
const FORMATS = { en: createFormats('en'), fr: createFormats('fr') };

const MINUTE_MS = 60_000;

/** The two most significant units, rounded up to the minute so it never reads zero. */
export function formatDuration(ms: number, language: LockedInventoryLanguage): string {
  if (ms < MINUTE_MS) return COPY[language].underMinute;

  const formats = FORMATS[language];
  const totalMinutes = Math.ceil(ms / MINUTE_MS);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(formats.day.format(days));
  if (hours > 0) parts.push(formats.hour.format(hours));
  if (days === 0 && minutes > 0) parts.push(formats.minute.format(minutes));
  return parts.join(' ');
}

export interface DeadlineDescription {
  text: string;
  /** Absolute date, absent when there is no usable instant. */
  date: { label: string; iso: string } | null;
}

export function describeDeadline(
  item: LockedInventoryItem,
  nowMs: number,
  language: LockedInventoryLanguage,
): DeadlineDescription {
  const copy = COPY[language];
  const instant = relevantInstant(item);
  if (instant === null) return { text: copy.noUnlock, date: null };
  if (!isInstant(instant)) return { text: copy.unknown, date: null };

  const physical = item.phase === 'packing' ? wallDeadline(instant) : instant;
  const date = physical == null ? null : {
    label: formatWatch(language, physical, false),
    iso: new Date(physical).toISOString(),
  };
  if (!isInstant(nowMs)) return { text: copy.scheduled[item.phase], date };

  const remaining = item.phase === 'packing' ? wallDelay(instant - nowMs) : instant - humanTime(nowMs);
  if (remaining === null) return { text: pauseWords[language], date: null };
  // A passed deadline never changes the phase: only the parent's data can do that.
  if (remaining <= 0) return { text: copy.reached[item.phase], date };
  return { text: copy.remaining[item.phase](formatDuration(remaining, language)), date };
}

/* ------------------------------------------------------------------ */
/* Objects                                                             */
/* ------------------------------------------------------------------ */

const HULL = 'locked-inventory__hull';
const SHADE = 'locked-inventory__shade';
const TRIM = 'locked-inventory__trim';

const MODELS: Readonly<Record<LockedInventoryKind, ReactNode>> = {
  ship: (
    <>
      <path className={HULL} d="M32 5 40 24 56 44v6l-16-4-2 8H26l-2-8-16 4v-6l16-20Z" />
      <path className={SHADE} d="M32 5 40 24 56 44v6l-16-4-2 8h-6Z" />
      <path className={TRIM} d="m32 15 4 10-4 6-4-6ZM27 54h4v5h-4ZM33 54h4v5h-4Z" />
    </>
  ),
  unit: (
    <>
      <path className={SHADE} d="M40 19h18v4H40Z" />
      <path className={HULL} d="M22 14h16l4 12h2l8 13H10l8-13Z" />
      <rect className={SHADE} x="7" y="37" width="50" height="18" rx="9" />
      <circle className={TRIM} cx="17" cy="46" r="5" />
      <circle className={TRIM} cx="32" cy="46" r="5" />
      <circle className={TRIM} cx="47" cy="46" r="5" />
    </>
  ),
  npc: (
    <>
      <rect className={HULL} x="17" y="4" width="30" height="55" rx="14" />
      <rect className={SHADE} x="21" y="9" width="22" height="39" rx="10" />
      <circle className={TRIM} cx="32" cy="20" r="5" />
      <path className={TRIM} d="M24 44c0-10 2-16 8-16s8 6 8 16Z" />
      <path className={SHADE} d="M25 52h14v3H25Z" />
    </>
  ),
  article: (
    <>
      <path className={HULL} d="m32 7 24 12v27L32 58 8 46V19Z" />
      <path className={SHADE} d="M56 19 32 31v27l24-12Z" />
      <path className={TRIM} d="m17 14.500 5-2.500 24 12v10l-5 2.500v-10Z" />
      <path className={SHADE} d="m12 36 8 4v3l-8-4Z" />
    </>
  ),
  card: (
    <>
      <rect className={HULL} x="13" y="4" width="38" height="55" rx="4" />
      <rect className={SHADE} x="18" y="9" width="28" height="27" rx="2" />
      <path className={TRIM} d="m32 12 8 10.500L32 33l-8-10.500Z" />
      <path className={SHADE} d="M18 42h28v3H18ZM18 49h17v3H18Z" />
    </>
  ),
  world: (
    <>
      <path className={SHADE} d="M18 47h28l7 12H11Z" />
      <circle className={HULL} cx="32" cy="28" r="22" />
      <path
        className={TRIM}
        d="M16 22c5-8 12-7 15-3s-2 7-6 7-9 3-9-4ZM30 36c4-4 11-3 12 1s-5 8-9 6-6-4-3-7Z"
      />
      <path className={SHADE} d="M32 6a22 22 0 0 1 0 44 29 29 0 0 0 0-44Z" />
    </>
  ),
};

function StoredObject({ kind, image }: Pick<LockedInventoryItem, 'kind' | 'image'>) {
  // Storing the failed address, not a flag, gives a replacement image its own chance.
  const [failedImage, setFailedImage] = useState<string | null>(null);

  if (image && image !== failedImage) {
    return (
      <img
        className="locked-inventory__image"
        src={image}
        alt=""
        decoding="async"
        draggable={false}
        onError={() => setFailedImage(image)}
      />
    );
  }
  return (
    <svg className="locked-inventory__model" viewBox="0 0 64 64" focusable="false">
      {MODELS[kind]}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Display                                                             */
/* ------------------------------------------------------------------ */

const PHASES: readonly LockedInventoryPhase[] = ['packing', 'sealed'];

export function LockedInventory({ language, items, nowMs, open }: LockedInventoryProps) {
  const baseId = useId();
  const beltRef = useRef<HTMLUListElement>(null);
  const [stored, setStored] = useState(INITIAL_SELECTION);

  // Adjusted while rendering so that no frame shows an object that has left.
  const selection = reconcileSelection(stored, items);
  if (selection !== stored) setStored(selection);

  const { id: selectedId, phase, slot } = selection;
  const stocked = items.length > 0;

  // Scrolls the belt alone; scrollIntoView would also move the surrounding page.
  useEffect(() => {
    const belt = beltRef.current;
    const bay = belt?.children.item(slot) as HTMLElement | null | undefined;
    if (!belt || !bay) return;
    belt.scrollLeft = bay.offsetLeft - (belt.clientWidth - bay.offsetWidth) / 2;
  }, [selectedId, phase, slot, stocked]);

  const lane = laneItems(items, phase);
  const selected = lane[slot];
  if (!selected) return null;

  const copy = COPY[language];
  const deadline = describeDeadline(selected, nowMs, language);
  const titleId = `${baseId}-title`;
  const beltId = `${baseId}-belt`;
  const bayId = (id: string) => `${baseId}-bay-${encodeURIComponent(id)}`;

  const step = (move: LaneMove, announce: boolean) =>
    setStored((current) => moveSelection(current, items, move, announce));

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const move = moveForKey(event.key);
    if (!move) return;
    event.preventDefault();
    step(move, false);
  };

  return (
    <section className="locked-inventory" lang={language} aria-labelledby={titleId} data-phase={phase}>
      <header className="locked-inventory__header">
        <h3 className="locked-inventory__title" id={titleId}>
          {copy.title}
        </h3>
        <div className="locked-inventory__filter" role="group" aria-label={copy.filter}>
          {PHASES.map((option) => {
            const count = items.filter((item) => item.phase === option).length;
            return (
              // aria-disabled keeps the focus in place when a refresh empties a lane.
              <button
                key={option}
                type="button"
                className="locked-inventory__filter-button"
                aria-pressed={option === phase}
                aria-disabled={count === 0}
                onClick={() => setStored((current) => choosePhase(current, items, option))}
              >
                {copy.lanes[option]} <span className="locked-inventory__count">{count}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="locked-inventory__lane">
        <button
          type="button"
          className="locked-inventory__step"
          aria-label={copy.previous}
          aria-controls={beltId}
          aria-disabled={slot === 0}
          onClick={() => step('previous', true)}
        >
          <svg viewBox="0 0 12 20" aria-hidden="true" focusable="false">
            <path d="M9 3 3 10l6 7" />
          </svg>
        </button>

        {/* The focus stays on the list itself, so it survives an object being removed. */}
        <ul
          ref={beltRef}
          id={beltId}
          className="locked-inventory__belt"
          role="listbox"
          tabIndex={0}
          aria-label={`${copy.title}, ${copy.phases[phase]}`}
          aria-orientation="horizontal"
          aria-activedescendant={bayId(selected.id)}
          onKeyDown={handleKeyDown}
        >
          {lane.map((item) => (
            <li
              key={item.id}
              id={bayId(item.id)}
              className="locked-inventory__bay"
              role="option"
              aria-selected={item.id === selected.id}
              aria-label={`${item.label}, ${copy.kinds[item.kind]}, ${copy.phases[item.phase]}`}
              data-kind={item.kind}
              data-phase={item.phase}
              onClick={() => setStored((current) => chooseObject(current, items, item.id))}
            >
              <span className="locked-inventory__stage" aria-hidden="true">
                <span className="locked-inventory__rail locked-inventory__rail--left" />
                <span className="locked-inventory__rail locked-inventory__rail--right" />
                <StoredObject kind={item.kind} image={item.image} />
                <span className="locked-inventory__clamp locked-inventory__clamp--left" />
                <span className="locked-inventory__clamp locked-inventory__clamp--right" />
                <span className="locked-inventory__light" />
              </span>
              <span className="locked-inventory__caption" aria-hidden="true">
                {item.label}
              </span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="locked-inventory__step"
          aria-label={copy.next}
          aria-controls={beltId}
          aria-disabled={slot === lane.length - 1}
          onClick={() => step('next', true)}
        >
          <svg viewBox="0 0 12 20" aria-hidden="true" focusable="false">
            <path d="m3 3 6 7-6 7" />
          </svg>
        </button>
      </div>

      <div className="locked-inventory__readout">
        <div className="locked-inventory__details">
          <p className="locked-inventory__name">{selected.label}</p>
          <p className="locked-inventory__state">
            {`${copy.kinds[selected.kind]}, ${copy.phases[selected.phase]}`}
          </p>
          <p className="locked-inventory__deadline">
            <span>{deadline.text}</span>
            {deadline.date && (
              <>
                {' '}
                <time dateTime={deadline.date.iso}>{deadline.date.label}</time>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          className="locked-inventory__open"
          aria-label={`${copy.inspect} ${selected.label}`}
          onClick={() => open(selected.id)}
        >
          {copy.inspect}
        </button>
      </div>

      {/* The countdown is left out: it would be read again at every tick. */}
      <p className="locked-inventory__status" role="status">
        {selection.announce
          ? `${selected.label}, ${copy.phases[selected.phase]}, ${copy.position(slot + 1, lane.length)}`
          : ''}
      </p>
    </section>
  );
}
