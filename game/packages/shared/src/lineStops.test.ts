/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/BALANCE_LOG.md Rounds 74–76 */
import { describe, expect, it } from 'vitest';
import { returnPassage } from './flight.js';
import { lineMeetings, lineReserves, lineStoresClosed, LINE_STOP_DAYS } from './lineStops.js';

const start = { x: 0, y: 0 };
const end = { x: 100, y: 0 };
const one = { id: 'one', x: 20, y: -1 };
const two = { id: 'two', x: 30, y: 0 };
const far = { id: 'far', x: 90, y: 1.00001 };

describe('the worlds of one straight leg', () => {
  it('passes both ends and misses a world just outside the belt', () => {
    expect(lineMeetings(start, end, [{ id: 'a', ...start }, { id: 'b', ...end }, far])).toEqual([]);
  });
  it('meets the rim once and gives the nearest point on the course', () => {
    expect(lineMeetings(start, end, [one, one])).toEqual([{ world: one, share: 0.2 }]);
  });
  it('orders distinct worlds even abreast and excludes ones already served on the same leg', () => {
    const peer = { ...one, id: 'peer', y: 1 };
    const seen = lineMeetings(start, end, [two, one, peer, far]);
    expect(seen.map(m => m.world.id)).toEqual(['one', 'peer', 'two']);
    expect(lineMeetings(start, end, [two, one, peer], ['one', 'two'])).toEqual([{ world: peer, share: 0.2 }]);
    expect(lineMeetings(end, start, [two, one]).map(m => m.world.id)).toEqual(['two', 'one']);
  });
  it('keeps one spare day and counts only the worlds on the chart', () => {
    expect(lineReserves(4, 0, 0.2)).toEqual({ days: 0, hover: 0, spareHover: 0.2, packDays: 5 });
    expect(lineReserves(4, 2, 0.2)).toEqual({ days: 2, hover: 0.4, spareHover: 0.2, packDays: 7 });
  });
  it('adds known days and hover fuel both ways without treating the spare as a cost', () => {
    const fit = { paces: [{ speed: 5, days: null }], ordinarySpeed: 5, usable: 21, burnPerPc: 1, crewDays: 8 };
    const plan = returnPassage(10, fit, { shares: [0.2, 0.6], hoverPerDay: 0.2 });
    expect(plan.outboundDays).toBe(4);
    expect(plan.homeDays).toBe(4);
    expect(plan.burn).toBeCloseTo(10.4);
    expect(plan.fuelMargin).toBeCloseTo(0.2);
    expect(plan.crewMargin).toBe(0);
    expect(plan.returnReady).toBe(false);
  });
  it('spends the remaining boost during the stop and keeps the normal return pace', () => {
    const fit = { paces: [{ speed: 20, days: 1 }, { speed: 10, days: null }],
      ordinarySpeed: 10, usable: 60, burnPerPc: 0.3, crewDays: 12 };
    const plan = returnPassage(30, fit, { shares: [1 / 3], hoverPerDay: 0.2 });
    expect(plan.outboundDays).toBeCloseTo(0.5 + 1 + 2);
    expect(plan.homeDays).toBe(4);
    expect(plan.reserve.packDays).toBeCloseTo(4.5);
  });
  it('protects just the compulsory day of a surprise, including a second surprise', () => {
    expect(LINE_STOP_DAYS).toBe(1);
    const first = { surprise: true, until: 1000 };
    expect(lineStoresClosed(undefined, 0)).toBe(false);
    expect(lineStoresClosed({ ...first, surprise: false }, 0)).toBe(false);
    expect(lineStoresClosed(first, 999)).toBe(true);
    expect(lineStoresClosed(first, 1000)).toBe(false);
    expect(lineStoresClosed({ ...first, until: 2500 }, 1700)).toBe(true);
  });
});
