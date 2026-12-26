/** @spec docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-15 | docs/DAT.md §14.55 | docs/DESIGN_SYSTEM_APP.md §14.75 */
import { describe, expect, it } from 'vitest';
import { boardPlan } from './parcelLayout';
import { occupiedLots } from '../lots';

const at = (id: string, tileIndex: number | null) => ({ id, tileIndex });
const places = (plan: Map<number, { id: string }>) => [...plan].map(([slot, b]) => [slot, b.id]);

describe('boardPlan', () => {
  it('seats each building on its lot and the others on the service piers', () => {
    const { plan, piers } = boardPlan([at('pad', null), at('first', 0), at('last', 10)], 11);
    expect(places(plan)).toEqual([[0, 'first'], [10, 'last'], [11, 'pad']]);
    expect(piers).toBe(1);
  });

  it('leaves out a record off the grid, without taking a pier from anyone', () => {
    const { plan, piers } = boardPlan([at('before', -1), at('past', 11), at('far', 51), at('pad', null), at('mine', 3)], 11);
    expect(places(plan)).toEqual([[3, 'mine'], [11, 'pad']]);
    expect(piers).toBe(1);
  });

  it('counts no lot for a record off the grid, and one for two records of one lot', () => {
    expect([...occupiedLots([at('before', -1), at('past', 11), at('pad', null), at('mine', 3), at('again', 3)], 11)]).toEqual([3]);
  });
});
