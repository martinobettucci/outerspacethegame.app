/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29.1 | docs/DAT.md §14.166 */
import { expect, it } from 'vitest';
import { emptyParty, partySize, residentTotals, residentsOf, tradeCounts, type GroundManifest } from '@atg/shared';
import { crossPassengers, otherPassengers, withPassengers, loadGroup } from '../../src/services/groundTravel.js';
import { shipRation } from '../../src/sim/shipDrain.js';

it('charges a mixed flight once, never puts a passenger on watch and takes just the marked rolls ashore', () => {
  const ordinary = { residents: residentsOf({children: 7, actives: 10, seniors: 3}, {vess: {children: 7, actives: 10, seniors: 3}}),
    trades: { active: {medic: 10}, senior: {medic: 3} } };
  const party: GroundManifest = { id: 'm', origin: 'o', containers: 1, lost: emptyParty(),
    aboard: { people: { human: 30, forged: 10, vess: 0 }, trades: tradeCounts({ soldier: 40 }, 40) } };
  const ship = { ...withPassengers(ordinary, party), hull_category: 'civil', status: 'transit', hull_size: 'm' };
  const officers = { human: 0, forged: 0, vess: 2 };
  expect(shipRation(ship, officers, 0)).toEqual({ human: 30, forged: 10, vess: 2 });
  expect(officers.vess).toBe(2);
  expect(otherPassengers(ship)).toEqual(ordinary);
  const trip = crossPassengers(ship, [], 0.4, 1);
  expect(trip.carry).toBeCloseTo(0.4);
  expect(trip.passengers.settlers).toBe(57);
  expect(partySize(trip.passengers.ground_party!.aboard)).toBe(38);
  expect(partySize(trip.passengers.ground_party!.lost)).toBe(2);
  const rest = otherPassengers(trip.passengers);
  expect(residentTotals(rest.residents).actives).toBe(9);
  expect(rest.trades.active).toEqual({medic:9});
  expect(rest.trades.senior).toEqual({medic:3});
  expect(withPassengers(rest, null).settlers).toBe(19);
});

it('preserves the ordinary all-adult manifest reading without a group', () => {
  const ordinary = { settlers:30, settlers_trades:{active:{engineer:30}} };
  const trip = crossPassengers(ordinary,[],0,1);
  expect(trip.passengers.settlers).toBe(29);
  expect(trip.passengers.settlers_trades.active).toEqual({engineer:29});
  expect(trip.passengers.ground_party).toBeNull();
  expect(trip.carry).toBeCloseTo(0.5);
});

it('treats a pupil as a civilian only after the others and refuses a second first wave below 25', () => {
  const colony = { residents: residentsOf({children: 20, actives: 300, seniors: 3}, {}),
    trades: { active: { soldier: 260 }, training: { medic: 12 } } };
  const fit = { hull_category: 'civil', hull_size: 'm', settlers: 0 };
  const draft = { kind: 'load' as const, bodyId:'b', shipId:'s', trades:tradeCounts({}, 30) };
  expect(loadGroup(colony, draft, fit).home.trades.training).toEqual({ medic:10 });
  expect(() => loadGroup(colony, {...draft, trades: tradeCounts({}, 24)}, fit)).toThrow();
  expect(() => loadGroup(colony, draft, {...fit, vehicle_containers:2})).toThrow();
  expect(loadGroup(colony, {...draft, trades: tradeCounts({}, 24), operationId:'op'}, fit).containers).toBe(1);
  expect(colony.trades.training).toEqual({ medic:12 });
});
