/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/DESIGN_GUIDE.md §6 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, resolveCost, type Climate } from '@atg/shared';
import { demolitionAccount } from '../../src/services/demolitionAccount.js';

const climate: Climate = 'temperate';
const bill = (cost: object) => resolveCost(cost, climate) as Record<string, number>;
const sum = (...bundles: Record<string, number>[]) => bundles.reduce((out, b) => {
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v;
  return out;
}, {} as Record<string, number>);
const half = (b: Record<string, number>) =>
  Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.floor(v * 50) / 100]));

describe('what a demolition gives back', () => {
  const mine = BUILDINGS.mine;

  it('level 1: half of the placement that was paid', () => {
    const paid = bill(mine.placementCost);
    expect(demolitionAccount(climate, 'mine', 1, { investedPaid: paid }))
      .toEqual({ paid, returns: half(paid) });
  });

  it('level 3: placement and both levels', () => {
    const paid = sum(bill(mine.placementCost), bill(mine.levelUpCost[0]!), bill(mine.levelUpCost[1]!));
    const account = demolitionAccount(climate, 'mine', 3, { investedPaid: paid });
    expect(account.paid).toEqual(paid);
    expect(account.returns).toEqual(half(paid));
  });

  it('works half paid: only the instalments already taken count', () => {
    const [good, total] = Object.entries(bill(mine.placementCost))[0]!;
    const paid = { [good]: (total / 20) * 7 };
    const account = demolitionAccount(climate, 'mine', 1, { investedPaid: paid });
    expect(account.paid[good as 'ore']).toBeCloseTo((total * 7) / 20, 2);
    expect(account.returns[good as 'ore']).toBeCloseTo((total * 7) / 40, 1);
    expect(Object.keys(account.returns)).toEqual([good]);
  });

  it('a ruin or a colony kit: nobody paid, nothing comes back', () => {
    expect(demolitionAccount(climate, 'warehouse', 2, { investedPaid: {} }))
      .toEqual({ paid: {}, returns: {} });
  });

  it('a building older than the record of payments is taken at its catalogue price', () => {
    const list = sum(bill(mine.placementCost), bill(mine.levelUpCost[0]!));
    expect(demolitionAccount(climate, 'mine', 2, {})).toEqual({ paid: list, returns: half(list) });
    expect(demolitionAccount(climate, 'mine', 2, null)).toEqual({ paid: list, returns: half(list) });
  });

  it('never announces a fraction of a hundredth of a tonne', () => {
    const account = demolitionAccount(climate, 'mine', 1, { investedPaid: { ore: 0.01, steel_l: 1.005 } });
    expect(account.returns).toEqual({ steel_l: 0.5 });
  });
});
