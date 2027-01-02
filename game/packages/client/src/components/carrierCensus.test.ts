/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { expect, it } from 'vitest';
import { countResidents } from './carrierCensus';
it('reports whole residents whose age groups add up even on a day with fractional migration balances', () => {
  expect(countResidents({ children: 234.6961, actives: 147.000709, seniors: 43.031407 })).toEqual({
    children: 234,
    actives: 147,
    seniors: 43,
    total: 424,
  });
  expect(countResidents({ children: 26.41, actives: 32.81, seniors: 47.91 })).toEqual({
    children: 26,
    actives: 33,
    seniors: 48,
    total: 107,
  });
});
