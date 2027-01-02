/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { expect, it } from 'vitest';
import {
  BASE_SKY_PC, ENGINE_TYPES, GAME_DAY_SECONDS, HULLS, SeededStream, distancePc, flightDrive,
  lineHoverFuel, lineMeetings, meetingPoint, meetingTrip, STARTER_ALLOWANCE_DAYS, type Plot,
  containersUsed, GEAR, isExchangeResource, UNITS, VEHICLE_CARGO_CONTAINERS,
} from '@atg/shared';
import { choosePocketCenter, POCKET_MIN_ISOLATION_PC } from '../../src/gen/spawn.js';
import { meetingFix, nearbyMeridian, TABLE_LOTS } from '../../src/db/meetingPair.js';

const home = { x: 500_000, y: 500_000 };
const worlds = [home, { ...home, x: home.x + 168 }, { ...home, y: home.y + 159 }];
const hulls = [{ ...home, x: home.x - 20 }];
const stars = [{ ...home, x: home.x + 30, r_nova: 19 }];
const day = GAME_DAY_SECONDS * 1000;

it.each(['west', 'east', 'middle'])('picks a real pocket for the two loaded haulers, including the wait, %s', async seed => {
  const guest = await nearbyMeridian(seed, home, worlds, hulls, stars);
  expect(guest.email).toMatch(/^meridian-[0-9]+@atg\.local$/);
  expect(guest.displayName).toBe('Meridian ' + guest.email.split(/[-@]/)[1]);
  const point = await choosePocketCenter(new SeededStream(seed, 'pocket:' + guest.email), worlds, hulls,
    async (x,y) => stars.some(s => distancePc({ x, y }, s) < s.r_nova));
  expect(distancePc(point, home)).toBeGreaterThanOrEqual(POCKET_MIN_ISOLATION_PC);
  const first = meetingFix(home, point, stars);
  const bodies: Plot[] = [...worlds, ...stars, first];
  const fix = meetingFix(home, point, bodies);
  expect(fix).not.toEqual(first);
  expect(meetingPoint(fix, [{ ...home, radius: BASE_SKY_PC }], bodies)).toBe(true);
  for (const from of [home, point]) for (const engineType of ENGINE_TYPES) {
    const fit = {
      hullCategory: 'cargo', hullSize: 's', engineType, containers: HULLS.cargo_s.containers, used: 0,
      accessories: ['metamorphic_hull'], upgrades: {}, conversions: {},
    };
    const { paces, burnPerPc, ordinarySpeed, tank } = flightDrive(fit, 0, false, day)!;
    for (const scale of [1, 3600]) {
      const { arrival, bills } = meetingTrip(distancePc(from, fix), [{
        id: 'cargo', paces, ordinarySpeed, burnPerPc,
        usable: tank, crewDays: STARTER_ALLOWANCE_DAYS, hoverPerDay: lineHoverFuel(fit),
      }], [], 0, 9 * day / scale, scale);
      expect(arrival).toBeLessThan(8 * day / scale);
      expect(bills[0]).toMatchObject({ waiting: false, fuelShort: false, storesShort: false });
    }
  }
});

it('prefers a clear route for both haulers even beyond the proposer’s sight', () => {
  const guest = { ...home, x: home.x + 161 };
  const stops = [23, 100].map((x, i) => ({ id: String(i), x: home.x + x, y: home.y }));
  const fix = meetingFix(home, guest, stops);
  expect(distancePc(guest, fix)).toBeLessThanOrEqual(110);
  for (const end of [home, guest]) expect(lineMeetings(end, fix, stops)).toEqual([]);
});

it('brings two full holds of different goods, passengers with free seats opposite and food for them', () => {
  const load = ({ cargo, items, unit }: (typeof TABLE_LOTS)['host']) =>
    containersUsed(cargo) + items.length + (unit ? VEHICLE_CARGO_CONTAINERS[UNITS[unit].size] : 0);
  const { host, guest } = TABLE_LOTS;
  for (const lot of [host, guest]) {
    expect(Object.keys(lot.cargo).every(isExchangeResource) && lot.items.every(key => key in GEAR)).toBe(true);
    expect(load(lot)).toBeLessThanOrEqual(HULLS.cargo_m.containers);
  }
  // One place left on each side of the guest: the host's whole hold does not fit.
  expect(load(host)).toBeGreaterThan(HULLS.cargo_m.containers - load(guest) + HULLS.civil_s.containers);
  expect(Object.keys(host.cargo).filter(key => key in guest.cargo)).toEqual([]);
  expect(Object.values(host.travellers!).reduce((a, b) => a + b)).toBeLessThan(HULLS.civil_s.pax!);
  expect(guest.travellers).toBeUndefined();
  for (const need of ['water', 'food_1', 'oxygen']) expect(guest.cargo[need]).toBeGreaterThan(0);
});

it('gives each captain one escort, under a name of its own', () => {
  const names = Object.values(TABLE_LOTS).flatMap(lot => [lot.freighter, lot.ferry, lot.escort]);
  expect(new Set(names).size).toBe(6);
  expect(TABLE_LOTS.host.escort).not.toBe(TABLE_LOTS.guest.escort);
});
