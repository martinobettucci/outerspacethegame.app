/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29.1 | docs/DAT.md §14.141
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29.1–2 | docs/DESIGN_GUIDE.md §§3.2, 4.4 */
import { expect, it } from 'vitest';
import { crewNeeds, crewSize } from './crewSupplies.js';
import { HABITAT } from './orbitals.js';
import { residentsOf, residentTotals } from './residents.js';
import { tradeCounts } from './trades.js';
import {
  combineParties, crossWithParty, embarkParty, groundDepartureLimit, joinColony, landingCapacity, musterDefence,
  partyLosses, partySize, type GroundColony,
} from './groundParty.js';

const world: GroundColony = {
  residents: residentsOf({ children: 45, actives: 420, seniors: 30 }, {
    forged: { actives: 105 }, vess: { actives: 105, seniors: 8 },
  }),
  trades: { active: { soldier: 125, medic: 35, engineer: 15 }, senior: { soldier: 21 },
    training: { medic: 9 } },
};
const order = tradeCounts({ soldier: 95, engineer: 12, medic: 10 }, 120);

it('shows only whole adult seats left after keeping the colony and its last worker', () => {
  const port = (actives: number, children: number, others = {}) =>
    groundDepartureLimit(residentsOf({ actives, children, seniors: 0 }, others));
  expect(groundDepartureLimit(world.residents)).toBe(495 - HABITAT.leaveAtHome);
  expect(port(1, HABITAT.leaveAtHome)).toBe(0);
  expect(port(11, HABITAT.leaveAtHome)).toBe(10);
  expect(port(80, HABITAT.leaveAtHome - 80.1)).toBe(0);
  expect(port(25.8, HABITAT.leaveAtHome, { forged:{actives:8.9}, vess:{actives:8.95} })).toBe(23);
  expect(port(32, HABITAT.leaveAtHome - 7)).toBe(25);
});

it('fits S/M/L containers alongside actual cargo, items, weighted vehicles and other passengers', () => {
  expect(landingCapacity({ hull: 'civil_s' })).toBe(25);
  expect(landingCapacity({ hull: 'civil_m', cargo: { ore: 0.01 } })).toBe(60);
  expect(landingCapacity({ hull: 'civil_l', items: ['kit'], vehicles: ['m'] })).toBe(150);
  expect(landingCapacity({ hull: 'civil_m', vehicles: ['l'] })).toBe(0);
  expect(landingCapacity({ hull: 'civil_s', accessories: ['cargo_netting'] })).toBe(50);
  expect(landingCapacity({ hull: 'civil_s', passengers: 196 })).toBe(4);
  expect(landingCapacity({ hull: 'civil_s', passengers: 196, accessories: ['berth_module'] })).toBe(25);
  expect(landingCapacity({ hull: 'combat_m' })).toBe(0);
  expect(landingCapacity({ hull: 'cargo_l' })).toBe(0);
});

it('takes the requested trades, apportions peoples independently, feeds passengers and restores both rolls', () => {
  const snapshot = structuredClone(world);
  const { home, party, containers, needs } = embarkParty(world, order, { hull: 'civil_m' });
  expect(party.trades).toEqual(order);
  expect(containers).toBe(2);
  expect(party.people).toEqual({ human: 60, forged: 30, vess: 30 });
  expect(needs).toEqual(crewNeeds(party.people));
  expect(crewSize(party.people)).toBe(partySize(party));
  expect(home.trades).toEqual({ ...world.trades, active: { soldier: 30, engineer: 3, medic: 25 } });
  expect(residentTotals(home.residents)).toEqual({ children: 45, actives: 300, seniors: 30 });
  expect(joinColony(home, party)).toEqual(snapshot);
  expect(world).toEqual(snapshot);
});

it('refuses partial debits, nonexistent specialists, fractions, negatives, forged manifests and empty departures', () => {
  const fit = { hull: 'civil_m' as const };
  for (const bad of [tradeCounts({}, 0), tradeCounts({}, 121), { ...order, soldier: 95.1 },
    { ...order, medic: -1 }, { ...order, hero: 1 }, { ...order, civilian: NaN }, { ...order, official: 1 }]) {
    expect(() => embarkParty(world, bad, fit)).toThrow(RangeError);
  }
  expect(() => embarkParty(world, order, { ...fit, cargo: { water: 0.001 } })).toThrow(RangeError);
  expect(() => embarkParty(world, order, { ...fit, passengers: -1 })).toThrow(RangeError);
  const { party } = embarkParty(world, order, fit);
  expect(() => joinColony(world, { ...party, trades: { ...order, soldier: 10 } })).toThrow(RangeError);
});

it('keeps the home reserve and at least one adult even on consecutive loads', () => {
  const fit = { hull: 'civil_l' as const };
  const full = { ...world, trades: {} };
  const count = 495 - HABITAT.leaveAtHome;
  const { home } = embarkParty(full, tradeCounts({}, count), fit);
  expect(() => embarkParty(home, tradeCounts({}, 1), fit, 'relief')).toThrow(RangeError);
  const frail = { residents: residentsOf({ children: 300, actives: 4, seniors: 10 }, null), trades: {} };
  expect(() => embarkParty(frail, tradeCounts({}, 4), fit, 'relief')).toThrow(RangeError);
});

it('keeps fractional cells at home, reconciles an oversized standing order and counts pupils as civilian', () => {
  const census = { residents: residentsOf({ children: 200, actives: 10.8, seniors: 0 },
    { vess: { actives: 0.4 }, forged: { actives: 0.4 } }),
    trades: { active: { soldier: 7 }, training: { medic: 4 } } };
  // All eleven rounded seats compete for ten whole adults. Largest remainder leaves one soldier.
  const all = musterDefence(census, tradeCounts({ soldier: 20 }, 40));
  expect(all.party.trades).toEqual(tradeCounts({ soldier: 6 }, 10));
  expect(all.home.trades.active).toEqual({ soldier: 1 });
  expect(all.home.trades.training).toEqual({});
  // An order calling at most three civilians keeps one pupil instead.
  const { party, home } = musterDefence(census, tradeCounts({ soldier: 20 }, 23));
  expect(party.people).toEqual({ human: 10, vess: 0, forged: 0 });
  expect(party.trades).toEqual(tradeCounts({ soldier: 7 }, 10));
  expect(home.trades.training).toEqual({ medic: 1 });
  expect(home.residents.vess.actives).toBe(0.4);
  expect(home.residents.forged.actives).toBe(0.4);
  expect(joinColony(home, party).residents).toEqual(census.residents);
});

it('keeps whole losses and the fractional toll across a series of small loads', () => {
  const { party } = embarkParty(world, tradeCounts({ soldier: 1 }, 1), { hull: 'civil_s' }, 'relief');
  let carry = 0, dead = 0;
  for (let i = 0; i < 40; i++) {
    const trip = crossWithParty(party, [], carry);
    carry = trip.carry;
    dead += partySize(trip.dead);
    expect(combineParties(trip.dead, trip.alive)).toEqual(party);
  }
  expect([dead, carry]).toEqual([2, 0]);
  const mixed = embarkParty(world, order, { hull: 'civil_m' }).party;
  const trip = crossWithParty(mixed, [], 0);
  expect(partySize(trip.dead)).toBe(6);
  expect(combineParties(trip.alive, trip.dead)).toEqual(mixed);
});

it('requires a small container on the first commitment, regardless of hull, and lets relief travel light', () => {
  for (const hull of ['civil_s', 'civil_m', 'civil_l'] as const) {
    expect(() => embarkParty(world, tradeCounts({ soldier: 24 }, 24), { hull })).toThrow(RangeError);
    expect(partySize(embarkParty(world, tradeCounts({ soldier: 25 }, 25), { hull }).party)).toBe(25);
    expect(partySize(embarkParty(world, tradeCounts({ soldier: 1 }, 1), { hull }, 'relief').party)).toBe(1);
  }
});

it('rejects invalid losses, unrecognised peoples and an invalid route fraction before debiting', () => {
  const { party } = embarkParty(world, order, { hull: 'civil_m' });
  const falseRoll = { ...party, people: { ...party.people, forged: 0 } };
  expect(() => partyLosses(falseRoll, tradeCounts({}, 1))).toThrow(RangeError);
  const extra = { ...party.people, stranger: 2 };
  expect(() => partySize({ ...party, people: extra })).toThrow(RangeError);
  for (const carry of [-1, 1, NaN, Infinity]) expect(() => crossWithParty(party, [], carry)).toThrow(RangeError);
  expect(() => partyLosses(party, tradeCounts({ soldier: 96 }, 96))).toThrow(RangeError);
});

it('respects the weighted freight already recorded on a served Civil and the two local shields on travel', () => {
  expect(landingCapacity({ hull: 'civil_m', vehicleContainers: 1 })).toBe(60);
  const loaded = { people: { human: 100, forged: 0, vess: 0 },
    trades: { soldier: 100, medic: 0, engineer: 0, official: 0, civilian: 0 } };
  const trip = crossWithParty(loaded, [], 0.1, 0.5);
  expect(trip.dead.people.human).toBe(2);
  expect(trip.carry).toBeCloseTo(0.6);
});
