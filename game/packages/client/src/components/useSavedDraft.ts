/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @spec docs/BACKLOG.md#O6-30 | docs/MVP.md §7/8 | docs/GAME_BOOK.md §9/§10 | docs/DESIGN_GUIDE.md §3.2-v2 g | docs/DESIGN_SYSTEM_APP.md §14.6–§14.8 | docs/MANUAL_PLAN.md §10.4 */
import { useState } from 'react';

/** A setting nobody touched follows the world. An edited one waits for Apply. */
export function followSaved<T>(draft: T, before: T, now: T): T {
  return Object.is(draft, before) ? now : draft;
}

/**
 * Local value of a form field whose saved value can move while the form is
 * open: a daily count can take workers from the building being tuned.
 */
export function useSavedDraft<T>(saved: T): [T, (value: T) => void] {
  const [draft, setDraft] = useState(saved);
  const [seen, setSeen] = useState(saved);
  if (Object.is(seen, saved)) return [draft, setDraft];
  const value = followSaved(draft, seen, saved);
  setSeen(saved);
  setDraft(value);
  return [value, setDraft];
}

type Shift = { workforce: number; runPct: number };

export function shiftCommand(before: Shift, after: Shift): Partial<Shift> {
  return {
    ...(before.workforce === after.workforce ? {} : { workforce: after.workforce }),
    ...(before.runPct === after.runPct ? {} : { runPct: after.runPct }),
  };
}
