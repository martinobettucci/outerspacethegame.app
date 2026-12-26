/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 */
import { describe, expect, it } from 'vitest';
import type { Shuttle } from '@atg/shared';
import { predictSupply, type WorldSnapshot } from './logbook';

const world = (ore: number, usedT: number) =>
  ({ stock: { ore: { amount: ore } }, storageCapT: 100, storageUsedT: usedT }) as unknown as WorldSnapshot;

describe('the forecast of a supply shuttle', () => {
  it('never stops on a full destination: a delivery may overfill', () => {
    const route = { kind: 'shuttle', out: { resource: 'ore', tons: 1, floor: 0 }, back: null } as unknown as Shuttle;
    const result = predictSupply(route, 4, world(20, 20), world(0, 100));
    expect(result.impediment).toBeNull();
    expect(result.completedTrips).toBe(result.requestedTrips);
  });
});
