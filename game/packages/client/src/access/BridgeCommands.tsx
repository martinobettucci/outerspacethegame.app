/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  indexCommands,
  isCurrent,
  moveCursor,
  readKey,
  resolveCursor,
  searchCommands,
  speakChord,
} from './commandIndex';
import type { CommandEntry, CommandItem, CommandLang } from './commandIndex';
import './BridgeCommands.css';

export interface BridgeCommandsProps {
  readonly items: readonly CommandItem[];
  readonly lang: CommandLang;
  /** Id of the current command, or null. */
  readonly activeId: string | null;
  /** Called with the id of an enabled command, on Enter or on click. */
  readonly onPick: (id: string) => void;
}

interface Copy {
  readonly heading: string;
  readonly subheading: string;
  readonly searchLabel: string;
  readonly placeholder: string;
  readonly clear: string;
  readonly current: string;
  readonly unavailable: string;
  readonly nothingRegistered: string;
  readonly help: string;
  readonly noMatch: (query: string) => string;
  readonly count: (total: number) => string;
  readonly refused: (title: string) => string;
}

const COPY: Readonly<Record<CommandLang, Copy>> = {
  en: {
    heading: 'Bridge commands',
    subheading: 'Keyboard quick reference',
    searchLabel: 'Search for a command or a key',
    placeholder: 'e.g. Fleet, F, Market',
    clear: 'Clear search',
    current: 'Current',
    unavailable: 'Unavailable',
    nothingRegistered: 'No commands on this channel.',
    help: '↑ ↓ browse · Enter select · Esc clear',
    noMatch: (query) => `No command matches “${query}”.`,
    count: (total) => (total === 0 ? 'No commands' : total === 1 ? '1 command' : `${total} commands`),
    refused: (title) => `“${title}” is unavailable.`,
  },
  fr: {
    heading: 'Commandes de passerelle',
    subheading: 'Aide-mémoire du clavier',
    searchLabel: 'Rechercher une commande ou une touche',
    placeholder: 'ex. Flotte, F, Marché',
    clear: 'Effacer la recherche',
    current: 'Actuelle',
    unavailable: 'Indisponible',
    nothingRegistered: 'Aucune commande sur ce canal.',
    help: '↑ ↓ parcourir · Entrée choisir · Échap effacer',
    noMatch: (query) => `Aucune commande ne correspond à «\u00a0${query}\u00a0».`,
    count: (total) =>
      total === 0 ? 'Aucune commande' : total === 1 ? '1 commande' : `${total} commandes`,
    refused: (title) => `«\u00a0${title}\u00a0» est indisponible.`,
  },
};

/** Scrolls the list alone; scrollIntoView could also move the host's page. */
function revealInList(list: HTMLElement, option: HTMLElement): void {
  const listBox = list.getBoundingClientRect();
  const optionBox = option.getBoundingClientRect();
  if (optionBox.top < listBox.top) {
    list.scrollTop -= listBox.top - optionBox.top;
  } else if (optionBox.bottom > listBox.bottom) {
    list.scrollTop += optionBox.bottom - listBox.bottom;
  }
}

/**
 * Searchable keyboard reference. Focus stays in the search field, which drives
 * the listbox through aria-activedescendant. Nothing is listened to outside
 * that field, so application shortcuts keep working.
 */
export function BridgeCommands({ items, lang, activeId, onPick }: BridgeCommandsProps) {
  const baseId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [cursorUid, setCursorUid] = useState<string | null>(null);
  const [refusedUid, setRefusedUid] = useState<string | null>(null);

  const copy = COPY[lang];
  const entries = useMemo(() => indexCommands(items), [items]);
  const results = useMemo(() => searchCommands(entries, query), [entries, query]);
  const cursor = resolveCursor(results, cursorUid, query);
  const cursorEntry = results[cursor];
  const refused = results.find((entry) => entry.uid === refusedUid && entry.item.disabled === true);

  const headingId = `${baseId}-heading`;
  const inputId = `${baseId}-search`;
  const listId = `${baseId}-list`;
  const helpId = `${baseId}-help`;
  // Positions rather than host ids, which may contain spaces or be duplicated.
  const optionId = (entry: CommandEntry): string => `${baseId}-option-${entry.position}`;
  const cursorId = cursorEntry === undefined ? undefined : optionId(cursorEntry);

  // Not keyed on `results`: a host passing a new array on each render would
  // otherwise pull the list back while the player scrolls it.
  useEffect(() => {
    const list = listRef.current;
    if (list === null || cursorId === undefined) return;
    const option = document.getElementById(cursorId);
    if (option !== null) revealInList(list, option);
  }, [cursorId, query]);

  const search = (next: string): void => {
    setQuery(next);
    setCursorUid(null);
    setRefusedUid(null);
  };

  const pick = (entry: CommandEntry): void => {
    setCursorUid(entry.uid);
    if (entry.item.disabled === true) {
      setRefusedUid(entry.uid);
      return;
    }
    setRefusedUid(null);
    onPick(entry.item.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    const field = event.currentTarget;
    const intent = readKey(
      {
        key: event.key,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        // Safari ends the composition before the Enter that confirms it;
        // only the legacy code 229 still identifies that keystroke.
        composing: event.nativeEvent.isComposing || event.keyCode === 229,
        defaultPrevented: event.defaultPrevented,
      },
      {
        length: field.value.length,
        selectionStart: field.selectionStart,
        selectionEnd: field.selectionEnd,
        resultCount: results.length,
      },
    );
    if (intent === null) return;

    event.preventDefault();
    if (intent === 'clear') {
      search('');
    } else if (intent === 'pick') {
      // Holding Enter down must not pick over and over.
      if (!event.repeat && cursorEntry !== undefined) pick(cursorEntry);
    } else {
      const anchor = results.findIndex((entry) => isCurrent(entry, activeId));
      const target = results[moveCursor(results.length, cursor, intent, anchor)];
      setCursorUid(target?.uid ?? null);
      setRefusedUid(null);
    }
  };

  return (
    <section className="cmd-band" lang={lang} aria-labelledby={headingId}>
      <header className="cmd-band__head">
        <span className="cmd-band__lamp" aria-hidden="true" />
        <div>
          <h2 className="cmd-band__heading" id={headingId}>
            {copy.heading}
          </h2>
          <p className="cmd-band__subheading">{copy.subheading}</p>
        </div>
      </header>

      <div className="cmd-band__search">
        <label className="cmd-band__label" htmlFor={inputId}>
          {copy.searchLabel}
        </label>
        <div className="cmd-band__field">
          <input
            ref={inputRef}
            id={inputId}
            className="cmd-band__input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls={results.length > 0 ? listId : undefined}
            aria-activedescendant={cursorId}
            aria-describedby={helpId}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={copy.placeholder}
            value={query}
            onChange={(event) => search(event.currentTarget.value)}
            onKeyDown={handleKeyDown}
          />
          {query !== '' && (
            <button
              type="button"
              className="cmd-band__clear"
              aria-label={copy.clear}
              title={copy.clear}
              onClick={() => {
                search('');
                // The button is about to disappear: do not lose the focus.
                inputRef.current?.focus();
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      </div>

      {results.length > 0 ? (
        <ul
          ref={listRef}
          id={listId}
          className="cmd-band__list"
          role="listbox"
          aria-labelledby={headingId}
          // Browsers make bare scroll areas tabbable; the field already drives this one.
          tabIndex={-1}
        >
          {results.map((entry) => {
            const { item, uid, caps } = entry;
            const current = isCurrent(entry, activeId);
            const disabled = item.disabled === true;
            const label = [item.title, speakChord(caps, lang), item.hint]
              .filter((part) => part.trim() !== '')
              .join(', ');
            return (
              <li
                key={uid}
                id={optionId(entry)}
                className="cmd-band__option"
                role="option"
                aria-label={label}
                aria-selected={current}
                aria-disabled={disabled ? true : undefined}
                data-cursor={entry === cursorEntry ? '' : undefined}
                // Keeps the focus, and the player's typing, in the field.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(entry)}
              >
                <span className="cmd-band__caps">
                  {caps.map((cap, index) => (
                    <kbd className="cmd-band__cap" key={index}>
                      {cap}
                    </kbd>
                  ))}
                </span>
                <span className="cmd-band__text">
                  <span className="cmd-band__title">{item.title}</span>
                  {item.hint !== '' && <span className="cmd-band__hint">{item.hint}</span>}
                  {(current || disabled) && (
                    <span className="cmd-band__tags">
                      {current && (
                        <span className="cmd-band__tag cmd-band__tag--current">{copy.current}</span>
                      )}
                      {disabled && <span className="cmd-band__tag">{copy.unavailable}</span>}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="cmd-band__empty">
          {entries.length === 0 ? copy.nothingRegistered : copy.noMatch(query.trim())}
        </p>
      )}

      <footer className="cmd-band__foot">
        <p className="cmd-band__status" role="status">
          {refused === undefined ? copy.count(results.length) : copy.refused(refused.item.title)}
        </p>
        <p className="cmd-band__help" id={helpId}>
          {copy.help}
        </p>
      </footer>
    </section>
  );
}
