/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import { visibleArchive } from './visibleArchive';
describe('retain older receipts on refresh', () => {
  const read = async (before?: string) => {
    const start = before ? Number(before) - 1 : 73;
    const history = Array.from({ length: Math.min(start, 24) }, (_, i) => ({
      id: String(start - i),
      valid: true,
    }));
    return { history, more: start > 24 ? history.at(-1)!.id : null };
  };
  it('handles a fresh first page even when another filing pushes the target beyond the previous number of pages', async () => {
    const old = await visibleArchive(read, '25');
    expect(old.history).toHaveLength(72);
    expect(old.history[48]).toEqual({ id: '25', valid: true });
    expect(old.more).toBe('2');
    expect((await visibleArchive(read, undefined, old.more!)).history).toEqual([{ id: '1', valid: true }]);
  });
  it('keeps short first pages and never queries a cyclic cursor indefinitely', async () => {
    expect((await visibleArchive(read)).history).toHaveLength(24);
    expect((await visibleArchive(read, '0')).more).toBeNull();
    await expect(visibleArchive(async () => ({ more: 'same', history: [] }), '1')).rejects.toThrow(
      'Repeated',
    );
  });
});
