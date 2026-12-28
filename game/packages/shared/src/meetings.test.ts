/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 */
import { describe, expect, it } from 'vitest';
import { GAME_DAY_SECONDS, UNIVERSE_SIZE_PC } from './constants.js';
import { MIN_FLIGHT_PC } from './courseLeg.js';
import { meetingBerths, meetingPoint, meetingTrip, meetingWindow } from './meetings.js';

const at = 1_800_000_000_000;
const origin = { x: 0, y: 0 };
const leg = {
  id: 'escort', paces: [{ speed: 10, days: null }], ordinarySpeed: 10,
  usable: 24, burnPerPc: 1, crewDays: 6, hoverPerDay: 1,
};
const command = {
  ...leg, id: 'command', paces: [{ speed: 20, days: null }], ordinarySpeed: 20,
  usable: 0, burnPerPc: 0, crewDays: null, hoverPerDay: 0,
};

describe('O3.15 · join the two fleets on the saved calendar', () => {
  it('checks bounds, sight and a real circle of clearance, including the two rims', () => {
    const sight = [{ ...origin, radius: MIN_FLIGHT_PC }];
    const point = { x: MIN_FLIGHT_PC, y: 0 };
    expect(meetingPoint(point, sight, [origin])).toBe(true);
    expect(meetingPoint({ ...point, x: point.x - 1e-6 }, sight, [origin])).toBe(false);
    expect(meetingPoint({ ...point, x: point.x + 1e-6 }, sight, [])).toBe(false);
    expect(meetingPoint(point, [], [])).toBe(false);
    for (const x of [NaN, Infinity, -0.01, UNIVERSE_SIZE_PC]) {
      expect(meetingPoint({ x, y: 0 }, [{ ...origin, radius: Infinity }], [])).toBe(false);
      expect(meetingPoint({ x: 0, y: x }, [{ ...origin, radius: Infinity }], [])).toBe(false);
    }
  });

  it.each([1, 3600])('opens for two game days and honours the slowest hull at ×%i', scale => {
    const day = GAME_DAY_SECONDS * 1000 / scale;
    const window = meetingWindow(at + 3 * day, scale);
    expect(window).toEqual({ opens: at + 2 * day, closes: at + 4 * day });
    const trip = meetingTrip(10, [command, leg], [], at, window.closes, scale);
    expect(trip.arrival).toBe(at + day);
    expect(trip.bills[1]).toMatchObject({ fuelShort: false, storesShort: false, waiting: false, fuel: 23 });
    expect(trip.bills[0]).toMatchObject({ fuel: 0, waiting: false });
    const via = meetingTrip(10, [command, leg], [0.5], at, window.closes, scale);
    expect(via.arrival).toBe(at + 2 * day);
    expect(via.bills[1]?.storesShort).toBe(true); // no time to spare after the return stop
    const boost = { ...leg, paces: [{ speed: 30, days: 0.25 }, ...leg.paces] };
    expect(meetingTrip(10, [boost, command], [], at, window.closes, scale).arrival).toBe(at + day * 0.75);
  });

  it('issues a warning for a short return and waits only for a physically impossible departure', () => {
    const check = (usable: number, crewDays = 6) =>
      meetingTrip(10, [{ ...leg, usable, crewDays }], [], at, at + 86_400_000, 1).bills[0];
    expect(check(19)).toMatchObject({ fuelShort: true, waiting: false });
    expect(check(10, 1.5)).toMatchObject({ storesShort: true, waiting: false });
    expect(check(9)).toMatchObject({ fuelShort: true, waiting: true });
    expect(check(25, 0)).toMatchObject({ storesShort: true, waiting: true });
  });

  it('prices the flight home alone for a fleet already at the point', () => {
    const home = (usable: number, crewDays: number | null = 6, asleep = false) =>
      meetingTrip(10, [{ ...leg, usable, crewDays, asleep }], [], at, at + 86_400_000, 1);
    expect(home(24).home).toBe(1);
    expect(home(10).wayHome).toEqual([{ id: 'escort', fuelShort: false, storesShort: false }]);
    expect(home(9.99).wayHome[0]).toMatchObject({ fuelShort: true });
    expect(home(24, 1).wayHome[0]).toMatchObject({ storesShort: true });
    expect(home(24, 1.1).wayHome[0]).toMatchObject({ storesShort: false });
    expect(home(24, null, true).wayHome[0]).toMatchObject({ storesShort: true });
  });

  it('admits only the commander and present escorts, once each, in selection order inside the window', () => {
    const window = { opens: at, closes: at + 100 };
    const arrival = new Map([['b', at - 5], ['c', at + 10], ['a', at - 1]]);
    const dock = (now: number) => meetingBerths(['a', 'missing', 'c', 'c', 'b'], arrival, 3, window, now);
    expect(dock(at - 1)).toEqual([]);
    expect(dock(at)).toEqual([{ id: 'a', since: at }]);
    expect(dock(at + 12)).toEqual([{ id: 'a', since: at }, { id: 'c', since: at + 10 }]);
    expect(dock(at + 100)).toEqual([]);
    arrival.delete('a');
    expect(dock(at + 11)).toEqual([]);
  });
});
