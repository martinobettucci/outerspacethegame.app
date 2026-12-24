/** @verifies docs/BACKLOG.md#O1-35 | docs/EXCHANGE.md §2/10.1 | docs/GAME_BOOK.md §9/13 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { expect, it, describe } from 'vitest';
import { publicDisplay } from './useVisitorStock';

const local = {
  bodyId: 'quay',
  publicWarehouse: true,
  canBrowse: true,
  canTrade: true,
  stock: { ore: 2.759, carbon: 2.12, water: 0.06 },
};
describe('Warehouse on a visitor command', () => {
  it('only projects positive tenths available on this quay', () => {
    expect(publicDisplay('quay', local)).toEqual({
      public: true,
      stock: [
        { resource: 'carbon', amountT: 2.1 },
        { resource: 'ore', amountT: 2.7 },
      ],
    });
  });
  it('does not present a stale or withdrawn reading as public inventory', () => {
    for (const entry of [
      null,
      { ...local, bodyId: 'next' },
      { ...local, publicWarehouse: false },
      { ...local, canBrowse: false },
      { ...local, canTrade: false },
    ]) {
      expect(publicDisplay('quay', entry)).toBeNull();
    }
  });
});
