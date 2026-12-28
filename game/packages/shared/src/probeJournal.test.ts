/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import { expect, it } from 'vitest';
import { JOURNAL_OPACITY, journalMarks, type ProbeEntry } from './probeJournal.js';

const memory = (id: string, inSight: boolean): ProbeEntry => ({
  kind: 'debris', id, x: 7, y: 1, name: null, amountT: 10, firstSeenMs: 1, lastSeenMs: 2, inSight,
});

it('keeps the dated text intact when another instrument or a newer chart already shows a mark', () => {
  const entries = [memory('live', true), memory('recent', false), memory('lost', false)];
  expect(journalMarks(entries, new Set(['recent']))).toEqual([entries[2]]);
  expect(entries).toHaveLength(3);
  expect(JOURNAL_OPACITY).toBe(0.25);
});
