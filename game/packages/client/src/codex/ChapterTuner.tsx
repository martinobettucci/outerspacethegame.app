/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
import { useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import './ChapterTuner.css';

export type TunerLang = 'fr' | 'en';

export interface ChapterTunerProps {
  value: string;
  onValue: (v: string) => void;
  lang: TunerLang;
  /** Number of chapters currently listed for `value`. */
  total: number;
  /** Move focus into the results. */
  onBrowse: () => void;
  /** Open the first result. */
  onFirst: () => void;
  /** Id of the results element, which the parent keeps mounted. */
  resultsId: string;
}

/** The part of a native KeyboardEvent the tuner looks at. */
export type TunerKey = Pick<KeyboardEvent, 'key'> &
  Partial<
    Pick<
      KeyboardEvent,
      'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat' | 'isComposing' | 'keyCode'
    >
  >;

export interface TunerDecision {
  readonly action: 'none' | 'clear' | 'browse' | 'first';
  /** Hide the event from the surrounding manual and global shortcuts. */
  readonly stop: boolean;
  /** Cancel the browser's own behaviour. */
  readonly prevent: boolean;
}

const PASS: TunerDecision = { action: 'none', stop: false, prevent: false };
const TYPING: TunerDecision = { action: 'none', stop: true, prevent: false };
const claim = (action: TunerDecision['action']): TunerDecision => ({
  action,
  stop: true,
  prevent: true,
});

/** Pure keyboard contract of the search field; see Keys.md. */
export function decideTunerKey(key: TunerKey, query: string, total: number): TunerDecision {
  // 229 covers Safari, which ends the composition before its last keydown.
  if (key.isComposing || key.keyCode === 229) return TYPING;
  // Tab must reach a surrounding focus trap.
  if (key.key === 'Tab') return PASS;
  if (key.key === 'Escape') {
    // A held Escape clears once; its repeats must not then close the manual.
    if (key.repeat) return claim('none');
    return query === '' ? PASS : claim('clear');
  }
  if (key.altKey || key.ctrlKey || key.metaKey || key.shiftKey) return TYPING;
  if (key.key === 'ArrowDown') return claim(total > 0 ? 'browse' : 'none');
  if (key.key === 'Enter') {
    return claim(query.trim() !== '' && total > 0 && !key.repeat ? 'first' : 'none');
  }
  return TYPING;
}

export function normalizeCount(total: number): number {
  return Number.isFinite(total) ? Math.max(0, Math.trunc(total)) : 0;
}

/** Text of the luminous window. */
export function countReading(count: number): string {
  return count > 999 ? '999+' : String(count);
}

/** Scale travel in px: one 6 px graduation per character, up to 24. */
export function scaleTravel(query: string): number {
  return Math.min(Array.from(query).length, 24) * 6;
}

interface TunerCopy {
  label: string;
  placeholder: string;
  hint: string;
  reset: string;
  count: (n: number, searching: boolean) => string;
}

const COPY: Record<TunerLang, TunerCopy> = {
  fr: {
    label: 'Trouver un chapitre',
    placeholder: 'Titre ou mot-clé',
    hint: 'Flèche bas : parcourir les résultats. Entrée : ouvrir le premier. Échap : effacer.',
    reset: 'Effacer la recherche',
    count: (n, searching) => {
      const plural = n > 1 ? 's' : '';
      return `${n === 0 ? 'Aucun' : n} chapitre${plural}${searching ? ` trouvé${plural}` : ''}`;
    },
  },
  en: {
    label: 'Find a chapter',
    placeholder: 'Title or keyword',
    hint: 'Down arrow: browse the results. Enter: open the first one. Escape: clear.',
    reset: 'Clear search',
    count: (n, searching) =>
      `${n === 0 ? 'No' : n} chapter${n === 1 ? '' : 's'}${searching ? ' found' : ''}`,
  },
};

export function ChapterTuner({
  value,
  onValue,
  lang,
  total,
  onBrowse,
  onFirst,
  resultsId,
}: ChapterTunerProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // Physical keys whose keydown was kept here: their keyup is kept too.
  const held = useRef(new Set<string>());
  const copy = COPY[lang];
  const count = normalizeCount(total);
  const reading = countReading(count);

  const clear = () => {
    // Focus first: the reset key is disabled as soon as the query is empty.
    input.current?.focus();
    onValue('');
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const key = event.nativeEvent;
    const pressesReset =
      event.currentTarget !== input.current && (key.key === ' ' || key.key === 'Enter');
    const decision = pressesReset ? TYPING : decideTunerKey(key, value, count);

    if (decision.prevent) event.preventDefault();
    if (!decision.stop) {
      held.current.delete(key.code);
      return;
    }
    event.stopPropagation();
    held.current.add(key.code);

    if (decision.action === 'clear') clear();
    else if (decision.action === 'browse') onBrowse();
    else if (decision.action === 'first') onFirst();
  };

  const onKeyUp = (event: ReactKeyboardEvent<HTMLElement>) => {
    const { code, key } = event.nativeEvent;
    // A key pressed elsewhere still reports its release, except Space.
    if (held.current.delete(code) || key === ' ') event.stopPropagation();
  };

  const keys = {
    onKeyDown,
    onKeyUp,
    // Legacy keypress shortcuts must not hear the field either.
    onKeyPress: (event: ReactKeyboardEvent<HTMLElement>) => event.stopPropagation(),
  };

  return (
    <div
      className="chtuner"
      role="search"
      lang={lang}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) held.current.clear();
      }}
    >
      <label className="chtuner-label" htmlFor={`${id}-input`}>
        {copy.label}
      </label>
      <div className="chtuner-glass">
        <span className="chtuner-scale" aria-hidden="true">
          <span
            className="chtuner-tape"
            style={{ transform: `translateX(${-scaleTravel(value)}px)` }}
          />
        </span>
        <input
          {...keys}
          ref={input}
          id={`${id}-input`}
          className="chtuner-input"
          type="search"
          value={value}
          onChange={(event) => onValue(event.currentTarget.value)}
          placeholder={copy.placeholder}
          title={copy.hint}
          aria-describedby={`${id}-hint`}
          aria-controls={resultsId}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
        />
      </div>
      <span id={`${id}-hint`} className="chtuner-sr">
        {copy.hint}
      </span>
      <span className="chtuner-window" aria-hidden="true">
        <span key={reading} className="chtuner-digits">
          {reading}
        </span>
      </span>
      <span role="status" className="chtuner-sr">
        {copy.count(count, value.trim() !== '')}
      </span>
      <button
        {...keys}
        type="button"
        className="chtuner-reset"
        aria-label={copy.reset}
        title={copy.reset}
        disabled={value === ''}
        onClick={clear}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
