import { shiftCommand } from './useSavedDraft';
/** @verifies docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @verifies docs/BACKLOG.md#O6-30 | docs/MVP.md §7/8 | docs/DESIGN_GUIDE.md §3.2-v2 g | docs/GAME_BOOK.md §9/§10 */
import { describe, expect, it } from 'vitest';
import { shiftBudget } from './ServiceShift';
import { followSaved } from './useSavedDraft';

describe('a setting whose saved value moves while its form is open', () => {
  it('follows the world when nobody touched it, so Apply stays possible after a loss', () => {
    // The rescue that failed: 31 on screen, then a daily count left 27 here and 160 adults.
    const draft = followSaved(31, 31, 27);
    expect(draft).toBe(27);
    expect(draft).toBeLessThanOrEqual(shiftBudget(27, 158, 160).limit);
  });
  it('keeps the number the player typed', () => {
    expect(followSaved(12, 31, 27)).toBe(12);
  });
  it('follows again once the typed number has been saved', () => {
    const saved = followSaved(12, 31, 12);
    expect(followSaved(saved, 12, 11)).toBe(11);
  });
});

describe('Submit only the new settings', () => {
  const old = { workforce: 31, runPct: 40 };
  it('keeps a count that moved before the order arrived', () => {
    expect(shiftCommand(old, { ...old, runPct: 100 })).toStrictEqual({ runPct: 100 });
    expect(shiftCommand(old, { ...old, workforce: 0 })).toStrictEqual({ workforce: 0 });
    expect(shiftCommand(old, old)).toStrictEqual({});
  });
});
