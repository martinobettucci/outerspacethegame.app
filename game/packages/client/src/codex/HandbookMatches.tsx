/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { Fragment, memo, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import './HandbookMatches.css';

export type HandbookLang = 'en' | 'fr';

/** Half-open range [start, end) in UTF-16 code units of the row's `text`. */
export interface HandbookSpan {
  readonly start: number;
  readonly end: number;
}

export interface HandbookMatchRow {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly spans: readonly HandbookSpan[];
  /** The page has no version in the interface language: title and text are in the other one. */
  readonly fallback?: boolean;
}

export interface HandbookMatchesProps {
  /** Treated as immutable: pass a new array when the results change. */
  readonly rows: readonly HandbookMatchRow[];
  readonly lang: HandbookLang;
  readonly onOpen: (id: string) => void;
}

export const MAX_ROWS = 100;
export const PAGE_STEP = 5;

/* ------------------------------------------------------------------ words */

interface Words {
  readonly label: string;
  readonly empty: string;
  readonly emptied: string;
  readonly hint: string;
  readonly choose: string;
  readonly open: string;
  readonly leave: string;
  readonly enterKey: string;
  readonly fallback: string;
  readonly replaced: (gone: string, current: string) => string;
  readonly omitted: (count: number) => string;
}

const WORDS: Readonly<Record<HandbookLang, Words>> = {
  en: {
    label: 'Pages found',
    empty: 'No matching page',
    emptied: 'No page matches any more. Focus stays on this list.',
    hint: 'Up and Down arrows to choose a page, Enter to open it, Tab to leave the list.',
    choose: 'choose',
    open: 'open',
    leave: 'leave',
    enterKey: 'Enter',
    fallback: 'In French',
    replaced: (gone, current) => `“${gone}” left the results. Now on “${current}”.`,
    omitted: (count) =>
      count === 1
        ? '1 more page is not shown. Refine the search.'
        : `${count} more pages are not shown. Refine the search.`,
  },
  fr: {
    label: 'Pages trouvées',
    empty: 'Aucune page correspondante',
    emptied: 'Plus aucune page ne correspond. Le focus reste sur cette liste.',
    hint: 'Flèches haut et bas pour choisir une page, Entrée pour l’ouvrir, Tab pour quitter la liste.',
    choose: 'choisir',
    open: 'ouvrir',
    leave: 'quitter',
    enterKey: 'Entrée',
    fallback: 'En anglais',
    replaced: (gone, current) =>
      `«\u00a0${gone}\u00a0» n’est plus dans les résultats. Page actuelle\u00a0: «\u00a0${current}\u00a0».`,
    omitted: (count) =>
      count === 1
        ? '1 autre page n’est pas affichée. Affinez la recherche.'
        : `${count} autres pages ne sont pas affichées. Affinez la recherche.`,
  },
};

/* -------------------------------------------------------------- highlights */

export interface TextPiece {
  readonly start: number;
  readonly text: string;
  readonly marked: boolean;
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * Splits `text` into plain and marked pieces whose concatenation is always `text`.
 * Non-integer, empty and reversed spans are dropped; out-of-range ones are clamped;
 * touching or overlapping ones are merged. Edges widen to whole graphemes, so an
 * accent, a surrogate pair or a joined emoji is never cut in two.
 */
export function markText(text: string, spans: readonly HandbookSpan[]): readonly TextPiece[] {
  const clusters = graphemes.segment(text);
  const usable: HandbookSpan[] = [];
  for (const span of spans) {
    if (!Number.isInteger(span.start) || !Number.isInteger(span.end)) continue;
    const start = Math.max(0, span.start);
    const end = Math.min(text.length, span.end);
    if (start >= end) continue;
    const first = clusters.containing(start);
    const last = clusters.containing(end - 1);
    usable.push({
      start: first?.index ?? start,
      end: last ? last.index + last.segment.length : end,
    });
  }
  usable.sort((a, b) => a.start - b.start || a.end - b.end);

  const merged: { start: number; end: number }[] = [];
  for (const span of usable) {
    const tail = merged.at(-1);
    if (tail && span.start <= tail.end) tail.end = Math.max(tail.end, span.end);
    else merged.push({ start: span.start, end: span.end });
  }

  const pieces: TextPiece[] = [];
  let at = 0;
  for (const { start, end } of merged) {
    if (start > at) pieces.push({ start: at, text: text.slice(at, start), marked: false });
    pieces.push({ start, text: text.slice(start, end), marked: true });
    at = end;
  }
  if (at < text.length) pieces.push({ start: at, text: text.slice(at), marked: false });
  return pieces;
}

/** First letter or digit of a title, with its accents, for the brass index. */
export function indexLetter(title: string): string {
  const found = /[\p{L}\p{N}]\p{M}*/u.exec(title.normalize('NFC'));
  return found ? found[0].toUpperCase() : '•';
}

/** Injective encoding of an arbitrary row id into a whitespace-free DOM id fragment. */
export function domKey(id: string): string {
  return id.replace(/[^A-Za-z0-9-]/g, (unit) => `_${unit.charCodeAt(0).toString(16)}_`);
}

/* ------------------------------------------------------------------ cursor */

export interface MatchCursor {
  /** The `rows` prop this cursor was last reconciled with. */
  readonly source: readonly HandbookMatchRow[];
  /** Rows actually listed: first occurrence of each id, at most MAX_ROWS. */
  readonly entries: readonly HandbookMatchRow[];
  readonly omitted: number;
  readonly focused: boolean;
  /** null until the list is visited: the first row is then current. */
  readonly currentId: string | null;
  /** The current row that vanished while the list had focus. */
  readonly departed: { readonly id: string; readonly title: string } | null;
  /** Grows each time the current row must be scrolled into the list's view. */
  readonly reveal: number;
}

function admitRows(rows: readonly HandbookMatchRow[]): Pick<MatchCursor, 'entries' | 'omitted'> {
  const seen = new Set<string>();
  const entries: HandbookMatchRow[] = [];
  let omitted = 0;
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    if (entries.length < MAX_ROWS) entries.push(row);
    else omitted += 1;
  }
  return { entries, omitted };
}

export function initialCursor(rows: readonly HandbookMatchRow[]): MatchCursor {
  return {
    source: rows,
    ...admitRows(rows),
    focused: false,
    currentId: null,
    departed: null,
    reveal: 0,
  };
}

/** Position of the current row, or -1 when nothing is listed. */
export function currentIndex(cursor: MatchCursor): number {
  if (cursor.currentId === null) return cursor.entries.length > 0 ? 0 : -1;
  return cursor.entries.findIndex((row) => row.id === cursor.currentId);
}

/** The next surviving row in the former order, else the previous one, else the new first row. */
function nearestSurvivor(
  before: readonly HandbookMatchRow[],
  index: number,
  after: readonly HandbookMatchRow[],
): string | null {
  const alive = new Set(after.map((row) => row.id));
  const neighbours = [...before.slice(index + 1), ...before.slice(0, Math.max(0, index)).reverse()];
  return neighbours.find((row) => alive.has(row.id))?.id ?? after[0]?.id ?? null;
}

/** Reconciles the cursor with new results. Never needs, nor causes, a DOM focus change. */
export function receiveRows(cursor: MatchCursor, rows: readonly HandbookMatchRow[]): MatchCursor {
  const next: MatchCursor = { ...cursor, source: rows, ...admitRows(rows) };
  const lists = (id: string): boolean => next.entries.some((row) => row.id === id);

  if (cursor.currentId !== null && lists(cursor.currentId)) {
    const moved = currentIndex(cursor) !== currentIndex(next);
    return {
      ...next,
      departed: cursor.departed && !lists(cursor.departed.id) ? cursor.departed : null,
      reveal: cursor.reveal + (cursor.focused && moved ? 1 : 0),
    };
  }

  // Nobody is reading the list: new results simply start from the top.
  if (!cursor.focused) return { ...next, currentId: null, departed: null };

  // The list had emptied under the reader: return to the lost row if it is back.
  if (cursor.currentId === null) {
    const back = cursor.departed !== null && lists(cursor.departed.id) ? cursor.departed.id : null;
    const currentId = back ?? next.entries[0]?.id ?? null;
    return {
      ...next,
      currentId,
      departed: back === null ? cursor.departed : null,
      reveal: cursor.reveal + (currentId === null ? 0 : 1),
    };
  }

  const index = currentIndex(cursor);
  const gone = cursor.entries[index];
  return {
    ...next,
    currentId: nearestSurvivor(cursor.entries, index, next.entries),
    departed: gone ? { id: gone.id, title: gone.title } : null,
    reveal: cursor.reveal + 1,
  };
}

/** Focus arrived. Pointer focus must not scroll: the pressed key would slip away. */
export function enterList(cursor: MatchCursor, byPointer: boolean): MatchCursor {
  if (cursor.focused) return cursor;
  return {
    ...cursor,
    focused: true,
    currentId: cursor.entries[currentIndex(cursor)]?.id ?? null,
    reveal: cursor.reveal + (byPointer ? 0 : 1),
  };
}

export function leaveList(cursor: MatchCursor): MatchCursor {
  return { ...cursor, focused: false, departed: null };
}

export function moveTo(cursor: MatchCursor, id: string, reveal: boolean): MatchCursor {
  return {
    ...cursor,
    currentId: id,
    departed: null,
    reveal: cursor.reveal + (reveal ? 1 : 0),
  };
}

/** Row index a navigation key leads to; null when the key is not ours. No wrap-around. */
export function keyTarget(key: string, index: number, count: number): number | null {
  if (count === 0) return null;
  const last = count - 1;
  switch (key) {
    case 'ArrowDown':
      return Math.min(last, index + 1);
    case 'ArrowUp':
      return Math.max(0, index - 1);
    case 'PageDown':
      return Math.min(last, index + PAGE_STEP);
    case 'PageUp':
      return Math.max(0, index - PAGE_STEP);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

/** Scrolls the list only; scrollIntoView would also move the surrounding page. */
function revealWithin(list: HTMLElement, option: HTMLElement): void {
  const margin = 6;
  const box = option.getBoundingClientRect();
  const top = list.getBoundingClientRect().top + list.clientTop + margin;
  const bottom = top + list.clientHeight - 2 * margin;
  if (box.top < top || box.height > bottom - top) list.scrollTop += box.top - top;
  else if (box.bottom > bottom) list.scrollTop += box.bottom - bottom;
}

/* ------------------------------------------------------------------- parts */

const MarkedText = memo(function MarkedText({
  text,
  spans,
}: Pick<HandbookMatchRow, 'text' | 'spans'>): ReactElement {
  return (
    <>
      {markText(text, spans).map((piece) =>
        piece.marked ? (
          <mark key={piece.start} className="hbm__mark">
            {piece.text}
          </mark>
        ) : (
          <Fragment key={piece.start}>{piece.text}</Fragment>
        ),
      )}
    </>
  );
});

/** A small gimbal: brass outer ring, tilted cyan ring, gold core. */
function CurrentMarker(): ReactElement {
  return (
    <svg className="hbm-marker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle className="hbm-marker__well" cx="12" cy="12" r="11" />
      <circle className="hbm-marker__ring" cx="12" cy="12" r="9" />
      <path className="hbm-marker__pins" d="M12 1v4M12 19v4M1 12h4M19 12h4" />
      <g transform="rotate(-32 12 12)">
        <ellipse className="hbm-marker__gimbal" cx="12" cy="12" rx="7.5" ry="3" />
      </g>
      <path className="hbm-marker__core" d="M12 8.2 14.6 12 12 15.8 9.4 12Z" />
    </svg>
  );
}

/* --------------------------------------------------------------- component */

export function HandbookMatches({ rows, lang, onOpen }: HandbookMatchesProps): ReactElement {
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);
  const focusByPointer = useRef(false);

  // Reconciled while rendering, so no frame ever points at a row that is gone.
  const [stored, setStored] = useState<MatchCursor>(() => initialCursor(rows));
  const cursor = stored.source === rows ? stored : receiveRows(stored, rows);
  if (cursor !== stored) setStored(cursor);

  useEffect(() => {
    if (cursor.reveal === 0) return;
    if (listRef.current && currentRef.current) revealWithin(listRef.current, currentRef.current);
  }, [cursor.reveal]);

  const words = WORDS[lang];
  const otherLang: HandbookLang = lang === 'en' ? 'fr' : 'en';
  const { entries, departed, focused, omitted } = cursor;
  const index = currentIndex(cursor);
  const current = entries[index];
  const labelId = `${baseId}-label`;
  const hintId = `${baseId}-hint`;
  const optionId = (row: HandbookMatchRow): string => `${baseId}-row-${domKey(row.id)}`;

  let notice = '';
  if (focused && !current) notice = words.emptied;
  else if (focused && current && departed) notice = words.replaced(departed.title, current.title);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !current) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      // A key still held down from the search field must not open pages in a burst.
      if (!event.repeat) onOpen(current.id);
      return;
    }
    const target = keyTarget(event.key, index, entries.length);
    const row = target === null ? undefined : entries[target];
    if (!row) return;
    event.preventDefault();
    setStored((previous) => moveTo(previous, row.id, true));
  };

  return (
    <div className="hbm" lang={lang}>
      <div className="hbm__case">
        <div className="hbm__rail">
          <span className="hbm__label" id={labelId}>
            {words.label}
          </span>
          <span className="hbm__count">
            {index + 1} / {entries.length}
          </span>
        </div>

        {/* This element holds DOM focus for all rows and stays mounted when they
            all vanish: filtering can neither lose the focus nor capture it. */}
        <div
          ref={listRef}
          className="hbm__screen"
          role={current ? 'listbox' : 'group'}
          tabIndex={current ? 0 : -1}
          aria-labelledby={labelId}
          aria-describedby={current ? hintId : undefined}
          aria-activedescendant={current ? optionId(current) : undefined}
          onKeyDown={onKeyDown}
          onMouseDown={(event) => {
            const list = event.currentTarget;
            focusByPointer.current = list.ownerDocument.activeElement !== list;
          }}
          onFocus={() => {
            const byPointer = focusByPointer.current;
            focusByPointer.current = false;
            setStored((previous) => enterList(previous, byPointer));
          }}
          onBlur={(event) => {
            // Switching windows blurs the list but leaves it the active element.
            const list = event.currentTarget;
            if (list.ownerDocument.activeElement !== list) setStored(leaveList);
          }}
        >
          {current ? (
            entries.map((row) => {
              const isCurrent = row === current;
              const contentLang = row.fallback ? otherLang : undefined;
              return (
                <div
                  key={row.id}
                  id={optionId(row)}
                  ref={isCurrent ? currentRef : null}
                  className="hbm__key"
                  role="option"
                  aria-selected={isCurrent}
                  onClick={() => {
                    setStored((previous) => moveTo(previous, row.id, false));
                    onOpen(row.id);
                  }}
                >
                  <span className="hbm__letter" aria-hidden="true">
                    {indexLetter(row.title)}
                  </span>
                  <span className="hbm__body">
                    <span className="hbm__title" lang={contentLang} dir="auto">
                      {row.title}
                    </span>
                    {row.fallback ? <span className="hbm__badge">{words.fallback}</span> : null}
                    <span className="hbm__text" lang={contentLang} dir="auto">
                      <MarkedText text={row.text} spans={row.spans} />
                    </span>
                  </span>
                  <span className="hbm__slot" aria-hidden="true">
                    {isCurrent ? <CurrentMarker /> : null}
                  </span>
                </div>
              );
            })
          ) : (
            <p className="hbm__empty">{words.empty}</p>
          )}
        </div>

        {omitted > 0 ? <p className="hbm__more">{words.omitted(omitted)}</p> : null}
        <p className="hbm__notice" role="status">
          {notice}
        </p>
        <p className="hbm__sr" id={hintId}>
          {words.hint}
        </p>
        <p className="hbm__legend" aria-hidden="true">
          <span>
            <kbd className="hbm__cap">↑</kbd> <kbd className="hbm__cap">↓</kbd> {words.choose}
          </span>
          <span>
            <kbd className="hbm__cap">{words.enterKey}</kbd> {words.open}
          </span>
          <span>
            <kbd className="hbm__cap">Tab</kbd> {words.leave}
          </span>
        </p>
      </div>
    </div>
  );
}
