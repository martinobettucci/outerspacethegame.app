/** @verifies docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** @verifies docs/BACKLOG.md#O6-30 | docs/MVP.md §5 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §6/§8 */
import { describe, expect, it } from 'vitest';
import { ownsStrayKey } from './useDialogFocus.ts';

describe('a key pressed after focus fell on the page', () => {
  it('belongs to the topmost dialog alone', () => {
    expect(ownsStrayKey(['ledger', 'confirm'], 'confirm', 'page', 'page')).toBe(true);
    expect(ownsStrayKey(['ledger', 'confirm'], 'ledger', 'page', 'page')).toBe(false);
  });
  it('stays with the control that holds focus', () => {
    expect(ownsStrayKey(['ledger'], 'ledger', 'field', 'page')).toBe(false);
  });
  it('is left alone when no dialog is open', () => {
    expect(ownsStrayKey([], 'ledger', 'page', 'page')).toBe(false);
  });
});
