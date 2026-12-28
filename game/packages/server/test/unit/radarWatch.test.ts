/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import { describe, expect, it } from 'vitest';
import { hullRadar, RADAR_QUIET_MINUTES, telescopeRangePc } from '@atg/shared';
import { coveredBefore, entryTimes, groupWarnings, warningRange, type Arrival } from '../../src/sim/radarWatch.js';
import type { Track } from '../../src/sim/probePassages.js';

const at = 1_800_000_000_000;
const fixed = { x: 0, y: 0 };
function leg(x: number, to: number, y = 0, duration = 100): Track {
  return { x, y, flight: { to: { x: to, y }, departMs: at, arriveMs: at + duration, bends: [] } };
}

describe('the first crossing into the union of armed circles', () => {
  it('dates the whole pass between two wakes, even at a fraction of a millisecond', () => {
    const fast = leg(-1000, 1000);
    expect(entryTimes(fixed, fast, 5, at, null)).toEqual([at + 49.75]);
    expect(entryTimes(fixed, fast, 5, at, at + 49)).toEqual([]);
  });

  it('uses the relative course, including a moving instrument and a speed change', () => {
    expect(entryTimes(leg(50, -50), leg(-50, 50), 10, at, null)).toEqual([at + 45]);
    expect(entryTimes(leg(0, 100), leg(-50, 50), 10, at, null)).toEqual([]);
    const bent = leg(-100, 100);
    bent.flight!.bends = [{ atMs: at + 80, share: 0.4 }];
    expect(entryTimes(fixed, bent, 20, at, null)).toEqual([at + 80]);
  });

  it('counts a tangent once and distinguishes a near miss', () => {
    expect(entryTimes(fixed, leg(-50, 50, 20), 20, at, null)).toEqual([at + 50]);
    expect(entryTimes(fixed, leg(-50, 50, 20.001), 20, at, null)).toEqual([]);
  });

  it('starts silently inside, including an enabled switch, and keeps the true entry on stopping', () => {
    expect(entryTimes(fixed, fixed, 20, at, null)).toEqual([]);
    expect(entryTimes(fixed, leg(-50, 50), 20, at + 40, null)).toEqual([]);
    expect(entryTimes(fixed, leg(-50, 0), 20, at, at + 100)).toEqual([at + 60]);
    expect(entryTimes(fixed, leg(-50, -20), 20, at, at + 100)).toEqual([at + 100]);
    expect(entryTimes(fixed, { x: -20, y: 0 }, 20, at + 100, null)).toEqual([]);
  });

  it('rejects a second circle at a touching rim as well as an overlap, without sampling a tick', () => {
    const passing = leg(-50, 50);
    expect(coveredBefore(fixed, passing, 20, at, at + 30)).toBe(false);
    expect(coveredBefore(fixed, passing, 20, at, at + 50)).toBe(true);
    expect(coveredBefore(fixed, passing, 20, at, at + 70)).toBe(true);
    expect(coveredBefore(fixed, passing, 20, at, at + 70.001)).toBe(false);
    expect(coveredBefore(fixed, passing, 20, at + 50, at + 50)).toBe(false);
    expect(coveredBefore(fixed, leg(-50, 50, 20), 20, at, at + 50)).toBe(false);
  });

  it('uses the same crew, officer and equipment as live sight', () => {
    expect(warningRange({ telescope: 2, rates: { telescope: 0.5, posts: { sight: 0.1 } } }))
      .toBe(telescopeRangePc(2, 0.55));
    for (const hull of [{ hullCategory: 'probe', probeLevel: 2 }, { hullCategory: 'cargo' }]) {
      expect(warningRange(hull)).toBe(hullRadar(hull).radiusPc);
    }
  });
});

const arrival: Arrival = {
  viewer: 'me', ship: '1', owner: 'other', formation: 'wing', crossing: at,
  instrument: 'Earth', name: 'Swan', captain: 'Ada', x: 4, y: 2, last: null,
};
it.each([1, 3600])('groups arrivals, suppresses edge jitter and keeps separate captains at ×%i', scale => {
  const wait = RADAR_QUIET_MINUTES * 60_000 / scale;
  const lines = groupWarnings([
    arrival, { ...arrival, instrument: 'Moon' }, { ...arrival, ship: '2' },
    { ...arrival, ship: '3', formation: null }, { ...arrival, viewer: 'a' },
    { ...arrival, crossing: at + wait / 2 },
    { ...arrival, crossing: at + Math.ceil(wait) },
    { ...arrival, ship: '4', last: at + 1, crossing: at + Math.ceil(wait) },
  ], scale);
  expect(lines.map(line => line.ships)).toEqual([['1', '2'], ['3'], ['1'], ['1']]);
  expect(lines[0]!.first).toEqual(arrival);
});
