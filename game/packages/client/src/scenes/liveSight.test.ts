/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
import { expect, it } from 'vitest';
import { PROBE_SCAN_PC, telescopeRangePc } from '@atg/shared';
import { surveyObservers } from './liveSight';

const world = { x: 10, y: 30 };
const scout = { ...world, id: 'a', hullCategory: 'probe', probeLevel: 2, status: 'transit', accessories: [] };
it('refreshes the card when a flying probe enters or leaves close range, even under other cover', () => {
  const observe = (distance: number) => surveyObservers(world, [{ ...scout, x: world.x + distance }]);
  expect(observe(0)).toEqual(observe(PROBE_SCAN_PC));
  expect(observe(PROBE_SCAN_PC)).not.toEqual(observe(PROBE_SCAN_PC + 1));
  expect(observe(PROBE_SCAN_PC + 1)).toEqual(observe(telescopeRangePc(1)));
  expect(observe(telescopeRangePc(1) + 1)).toEqual(surveyObservers(world, []));
});

it('ignores stored and docked passengers and keeps a stable key between readings', () => {
  const cargo = { ...scout, hullCategory: 'cargo', id: 'b', accessories: ['signal_mirror', 'survey_suite'], x: 60 };
  expect(surveyObservers(world, [cargo, scout])).toEqual(surveyObservers(world, [scout, cargo]));
  expect(surveyObservers(world, [cargo])).not.toEqual(surveyObservers(world, []));
  for (const status of ['docked', 'warehoused', 'cargo'])
    expect(surveyObservers(world, [{ ...scout, status, followShipId: 'carrier' }])).toEqual(surveyObservers(world, []));
});
