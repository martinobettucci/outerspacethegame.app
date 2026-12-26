/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import { spaceportDocks, fitsInDocks, type HullSize } from '@atg/shared';
import { dockForecast } from './dockForecast';
const craft = { hullCategory: 'civil', hullSize: 'm', crusader: null };
const bay = (level: number, s = 0, m = 0, l = 0) => ({
  total: spaceportDocks(level),
  occupied: { s, m, l },
  reservedForSelf: 0,
  visitors: 0,
  dwellHours: 24,
});
describe('home berth is distinct from fuel range', () => {
  it('can warn about a port installed after a medium vessel landed', () => {
    expect(dockForecast(craft, bay(1, 1, 1), 'departure')).toMatchObject({
      state: 'too-small',
      minLevel: 2,
    });
    expect(dockForecast(craft, bay(1, 1), 'arrival')).toMatchObject({ state: 'too-small', minLevel: 2 });
    expect(dockForecast(craft, bay(2, 1, 1), 'departure')).toMatchObject({ state: 'ok', minLevel: 2 });
  });
  it('keeps the berth already counted when returning to the departure port', () => {
    const full = bay(2, 2, 2);
    expect(dockForecast(craft, full, 'departure')?.state).toBe('ok');
    expect(dockForecast(craft, full, 'arrival')?.state).toBe('full');
    expect(full.occupied).toEqual({ s: 2, m: 2, l: 0 });
  });
  it('skips empty sites and exempt classes', () => {
    expect(dockForecast(craft, null, 'arrival')).toBeNull();
    for (const hullCategory of ['probe', 'combat', 'personal'])
      expect(dockForecast({ ...craft, hullCategory, hullSize: 's' }, bay(1, 1), 'arrival')).toBeNull();
    expect(dockForecast(craft, bay(1, NaN), 'arrival')).toBeNull();
    expect(dockForecast(craft, bay(2, -1), 'arrival')).toBeNull();
  });
  it('agrees with dock placement including small hulls consuming large bays', () => {
    for (const size of ['s', 'm', 'l'] as const)
      for (const level of [1, 2, 3])
        for (let s = 0; s < 6; s++)
          for (let m = 0; m < 4; m++)
            for (let l = 0; l < 3; l++) {
              const docks = spaceportDocks(level);
              // Medium hulls beyond their docks wait on their deployment berths.
              const berthed = size === 's' ? Math.min(m, Math.max(0, docks.m + docks.l - l)) : m;
              const group: HullSize[] = [
                ...Array(s).fill('s'),
                ...Array(berthed).fill('m'),
                ...Array(l).fill('l'),
                size,
              ];
              expect(
                dockForecast({ ...craft, hullSize: size }, bay(level, s, m, l), 'arrival')?.state === 'ok',
              ).toBe(fitsInDocks(group, docks));
            }
  });
});
