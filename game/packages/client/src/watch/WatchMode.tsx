/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { useRef, type KeyboardEvent } from "react";

import "./WatchMode.css";

/** Reading order of the 2x2 keypad: first row, then second row. */
export const WATCH_MODES = ["all", "alerts", "away", "stored"] as const;

export type Mode = (typeof WATCH_MODES)[number];
export type WatchModeLang = "fr" | "en";

export interface WatchModeProps {
  readonly lang: WatchModeLang;
  readonly value: Mode;
  readonly counts: Readonly<Record<Mode, number>>;
  readonly onChange: (mode: Mode) => void;
}

interface Copy {
  readonly group: string;
  readonly labels: Readonly<Record<Mode, string>>;
  readonly ships: (count: number) => string;
  readonly number: Intl.NumberFormat;
}

const COLUMNS = 2;
const MAX_VISIBLE_COUNT = 999;

const COPY: Readonly<Record<WatchModeLang, Copy>> = {
  fr: {
    group: "Filtrer les vaisseaux",
    labels: { all: "Tous", alerts: "Alertes", away: "Sortis", stored: "Remisés" },
    // French uses the singular for zero as well as one.
    ships: (count) => (count < 2 ? "vaisseau" : "vaisseaux"),
    number: new Intl.NumberFormat("fr-FR"),
  },
  en: {
    group: "Filter ships",
    labels: { all: "All", alerts: "Alerts", away: "Away", stored: "Stored" },
    ships: (count) => (count === 1 ? "ship" : "ships"),
    number: new Intl.NumberFormat("en-US"),
  },
};

function step(from: Mode, offset: number): Mode {
  const size = WATCH_MODES.length;
  const index = (WATCH_MODES.indexOf(from) + offset + size) % size;
  return WATCH_MODES[index] ?? from;
}

/**
 * Mode a key press selects when `from` has focus, or null if the key is not ours.
 * Left/Right follow reading order and wrap, so either one reaches every mode.
 * Up/Down stay in the same column.
 */
export function modeForKey(from: Mode, key: string): Mode | null {
  switch (key) {
    case "ArrowRight":
      return step(from, 1);
    case "ArrowLeft":
      return step(from, -1);
    case "ArrowDown":
      return step(from, COLUMNS);
    case "ArrowUp":
      return step(from, -COLUMNS);
    case "Home":
      return "all";
    case "End":
      return "stored";
    case " ":
    case "Enter":
      return from;
    default:
      return null;
  }
}

/** Whole, non-negative count. Anything that is not a finite number becomes 0. */
export function normalizeCount(count: number): number {
  return Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
}

/** Counter text short enough for the narrowest key. */
export function visibleCount(count: number): string {
  const ships = normalizeCount(count);
  return ships > MAX_VISIBLE_COUNT ? `${MAX_VISIBLE_COUNT}+` : String(ships);
}

/** Spoken name: the visible label, then the exact, uncapped count. */
export function accessibleName(lang: WatchModeLang, mode: Mode, count: number): string {
  const copy = COPY[lang];
  const ships = normalizeCount(count);
  return `${copy.labels[mode]}, ${copy.number.format(ships)} ${copy.ships(ships)}`;
}

export function WatchMode({ lang, value, counts, onChange }: WatchModeProps) {
  const keys = useRef<Partial<Record<Mode, HTMLButtonElement | null>>>({});
  const copy = COPY[lang];

  function select(mode: Mode): void {
    // Explicit focus: Safari does not focus a button when it is clicked.
    keys.current[mode]?.focus();
    // Latching keys: pressing the engaged key neither releases nor re-emits it.
    if (mode !== value) onChange(mode);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, focused: Mode): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = modeForKey(focused, event.key);
    if (next === null) return;
    // Prevents scrolling and the button's own keyboard click.
    event.preventDefault();
    select(next);
  }

  return (
    <div className="fathom-watch-mode" role="radiogroup" aria-label={copy.group} lang={lang}>
      {WATCH_MODES.map((mode) => {
        const checked = mode === value;
        const count = counts[mode];
        return (
          <button
            key={mode}
            ref={(node) => {
              keys.current[mode] = node;
            }}
            type="button"
            role="radio"
            className="fathom-watch-mode__key"
            data-mode={mode}
            data-empty={normalizeCount(count) === 0}
            aria-checked={checked}
            aria-label={accessibleName(lang, mode, count)}
            tabIndex={checked ? 0 : -1}
            onClick={() => select(mode)}
            onKeyDown={(event) => handleKeyDown(event, mode)}
          >
            <span className="fathom-watch-mode__label">{copy.labels[mode]}</span>
            <span className="fathom-watch-mode__count">{visibleCount(count)}</span>
          </button>
        );
      })}
    </div>
  );
}
