/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import { describe, it, expect } from 'vitest';
import { announcementAmount, announcementLine } from './vocabulary/announcements.js';
import { EXCHANGE_MAX_T, EXCHANGE_MIN_T } from './exchange.js';
import { ALL_GEAR_KEYS } from './items.js';
import { ALL_RESOURCE_IDS } from './resources.js';
import { ALL_UNIT_KEYS, UNITS } from './units.js';
import { UNIVERSE_SIZE_PC } from './constants.js';
import { MIN_FLIGHT_PC } from './courseLeg.js';
import { distancePc } from './orbitals.js';
import {
  ANNOUNCEMENT_DAYS, ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_GOODS, announcementGood,
  validAnnouncementAmount,
} from './announcements.js';
import { canReachEachOther, type ReachCaptain, type ReachShip } from './announcementReach.js';

describe('public terms', () => {
  it('uses the whole freight catalogue and only the real grades', () => {
    const keys = ANNOUNCEMENT_GOODS.map(g => g.key);
    const packed = ALL_UNIT_KEYS.flatMap(key => Array.from({ length: UNITS[key].levels }, (_, i) => key + ':' + (i + 1)));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual([...ALL_RESOURCE_IDS, ...ALL_GEAR_KEYS, ...packed].sort());
    expect(announcementGood('fuel_cells')?.family).toBe('resource');
    expect(announcementGood('colonizer')?.family).toBe('item');
    expect(announcementGood('signal_mirror_enhanced')?.family).toBe('accessory');
    expect(announcementGood('armor_l2')?.family).toBe('part');
    expect(announcementGood('plan_telescope')?.family).toBe('schema');
    expect(announcementGood('tank_ground:3')).toMatchObject({ family: 'vehicle', level: 3, unit: 'tank_ground' });
    for (const key of ['turret_light:3', 'cargo_s', 'ore:1', 'constructor', '__proto__', 'plan_fake']) {
      expect(announcementGood(key)).toBeUndefined();
      expect(validAnnouncementAmount(key, 1)).toBe(false);
    }
  });
  it('accepts exchange mass, keeps articles whole and has no implicit lifetime', () => {
    expect(ANNOUNCEMENT_LIMIT).toBe(5);
    expect(ANNOUNCEMENT_DAYS).toEqual([1, 3, 7]);
    expect(validAnnouncementAmount('ore', EXCHANGE_MIN_T)).toBe(true);
    expect(validAnnouncementAmount('ore', EXCHANGE_MAX_T)).toBe(true);
    expect(validAnnouncementAmount('colonizer', 2)).toBe(true);
    for (const n of [0, -1, NaN, Infinity, EXCHANGE_MAX_T + 1]) expect(validAnnouncementAmount('ore', n)).toBe(false);
    for (const key of ['tank_ground:1', 'plan_farm', 'engine_l3', 'colonizer', 'heat_recycler'])
      expect(validAnnouncementAmount(key, 0.5)).toBe(false);
  });
});

const leg = (usable = 20, crewDays: number | null = null, speed = 10): ReachShip => ({
  burnPerPc: 1, usable, crewDays, ordinarySpeed: speed, paces: [{ speed, days: null }],
});
const captain = (x: number, ships = [leg()], y = 100): ReachCaptain => ({
  fleets: [{ x, y, ships }], radar: [{ x, y, radius: 20 }],
});
const left = captain(100);
const right = captain(120);
const blind = (c: ReachCaptain) => ({ ...c, radar: [] });

describe('one common round trip', () => {
  it('charges both legs to every member, allowing a last drop on return', () => {
    expect(canReachEachOther(left, right, [])).toBe(true);
    expect(canReachEachOther(captain(100, [leg(100), leg(19.99)]), right, [])).toBe(false);
    expect(canReachEachOther(captain(100, [leg(100), leg(20)]), right, [])).toBe(true);
  });
  it('keeps the crew alive beyond return, at the slowest pace of the wing', () => {
    expect(canReachEachOther(captain(100, [leg(80, 2)]), right, [])).toBe(false);
    expect(canReachEachOther(captain(100, [leg(80, 2.01)]), right, [])).toBe(true);
    expect(canReachEachOther(captain(100, [leg(80, 3), leg(80, null, 5)]), right, [])).toBe(false);
    const boosted = { ...leg(80, 1.6), paces: [{ speed: 20, days: 0.5 }, { speed: 10, days: null }] };
    expect(canReachEachOther(captain(100, [boosted]), right, [])).toBe(true);
    expect(canReachEachOther(captain(100, [{ ...boosted, crewDays: 1.49 }]), right, [])).toBe(false);
  });
  it('needs a wing on each side, a legal departure and at least one instrument', () => {
    expect(canReachEachOther({ ...left, fleets: [] }, right, [])).toBe(false);
    expect(canReachEachOther(left, captain(120, []), [])).toBe(false);
    expect(canReachEachOther(captain(120, [leg(0.7)]), right, [])).toBe(false);
    expect(canReachEachOther(blind(left), blind(right), [])).toBe(false);
    expect(canReachEachOther(blind(left), right, [])).toBe(true);
    expect(canReachEachOther(blind(left), { ...right, radar: [{ x: 110, y: 121, radius: 20 }] }, [])).toBe(false);
  });
  it('rejects a body at the only point in radar, yet finds the narrow free arc beside it', () => {
    const occupied = [{ x: 110, y: 100 }];
    expect(canReachEachOther(left, right, occupied)).toBe(false);
    expect(canReachEachOther(captain(100, [leg(20.01)]), captain(120, [leg(20.01)]), occupied)).toBe(false);
    expect(canReachEachOther(captain(100, [leg(20.04)]), captain(120, [leg(20.04)]), occupied)).toBe(true);
    const offAxis = { ...captain(100, [leg(30)]), radar: [{ x: 103, y: 109, radius: 1 }] };
    expect(canReachEachOther(offAxis, blind(captain(120, [leg(38)])), [])).toBe(true);
  });
  it('respects the universe edge and a minimum leg even when both depart together', () => {
    const edge = captain(0, [leg(1)], 0);
    expect(canReachEachOther(edge, edge, [])).toBe(true);
    expect(canReachEachOther(edge, edge, [{ x: 0.25, y: 0.25 }])).toBe(false);
    const far = captain(UNIVERSE_SIZE_PC - 0.01, [leg(1)], UNIVERSE_SIZE_PC - 0.01);
    expect(canReachEachOther(far, far, [{ x: UNIVERSE_SIZE_PC - 0.26, y: UNIVERSE_SIZE_PC - 0.26 }])).toBe(false);
  });
  it('agrees in both directions and never misses a sampled free point on 12,000 skies', () => {
    let seed = 53879, witnesses = 0, hits = 0;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    for (let i = 0; i < 12_000; i++) {
      const offset = [0, UNIVERSE_SIZE_PC - 6, 500][i % 3]!;
      const point = () => ({ x: offset + 6 * random(), y: offset + 6 * random(), radius: 4 * random() });
      const a = point(), b = point(), radar = point(), bodies = Array.from({ length: 6 }, point);
      const first = { ...captain(a.x, [leg(2 * a.radius)], a.y), radar: [radar] };
      const second = blind(captain(b.x, [leg(2 * b.radius)], b.y));
      const match = canReachEachOther(first, second, bodies);
      expect(canReachEachOther(second, first, bodies)).toBe(match);
      if (match) hits++;
      // A sample can miss a thin lens. A point satisfying the raw
      // inequalities, however, proves that a meeting is possible.
      for (let n = 0; n < 90; n++) {
        const p = point(), da = distancePc(a, p), db = distancePc(b, p);
        if (da < MIN_FLIGHT_PC || db < MIN_FLIGHT_PC || da > a.radius || db > b.radius ||
            distancePc(p, radar) > radar.radius || bodies.some(q => distancePc(p, q) < MIN_FLIGHT_PC)) continue;
        expect(match).toBe(true);
        witnesses++;
        break;
      }
    }
    expect(witnesses).toBeGreaterThan(3000);
    expect(hits).toBeLessThan(5000);
  });
  it('uses any qualifying fleet and is symmetric even with the same signed error', () => {
    const multiple = { ...left, fleets: [...captain(500).fleets, ...left.fleets] };
    for (const scale of [0.95, 1, 1.05]) {
      const match = canReachEachOther(multiple, right, [], scale);
      expect(match).toBe(scale <= 1);
      expect(canReachEachOther(right, multiple, [], scale)).toBe(match);
    }
  });
});

it('keeps a gram visible above a tonne in both the register and the quoted reading', () => {
  const good = announcementGood('water')!;
  expect(announcementAmount('en', good, 1 + EXCHANGE_MIN_T)).toBe('1.000001\u00a0T');
  expect(announcementAmount('fr', good, 0.999999)).toBe('999,999\u00a0kg');
  const quote = { author: 'A', good: 'water', kind: 'looking', amount: 1.000001, expiresAt: '2027-01-03T00:00:00Z' } as const;
  expect(announcementLine('fr', quote)).toContain('1,000001\u00a0T');
  expect(announcementAmount('fr', announcementGood('armor_l2')!, 2)).toBe('2');
});
