/** @verifies docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { fleetIndex, isDrawing, jointFlight } from './fleetIndex';
const record = (code: string, port: string, status = 'docked', rate = 0) => ({
  code,
  port,
  hull: 'Cargo S',
  minimum: 1,
  ship: {
    id: code + '-00',
    name: 'First hauler',
    hull: { hp: 80, maxHp: 80, wearPerDay: 0 },
    crewCount: 1,
    survival: { food: 1, water: 1, oxygen: 1, ratePerDay: rate },
    tankU: 60,
    fuel: { hot: 18 },
    status,
  } as unknown as ShipView,
});
describe('Roster receiving a signed fleet reading', () => {
  it.each([
    [-0.01, true],
    [0, false],
    [0.03, false],
    [NaN, false],
  ] as const)('shows draw only for a negative stock rate of %s', (ratePerDay, state) => {
    expect(isDrawing({ ratePerDay })).toBe(state);
  });
  it('separates depletion aboard and empty stores at rest', () => {
    const flight = record('F21C90', 'Ornev', 'transit', -0.01);
    const docked = record('CD8920', 'Velix', 'docked', 0);
    flight.ship.survival.food = 0;
    docked.ship.survival.food = 0;
    const result = fleetIndex([docked, flight], '', 'alerts', 12, 'en');
    expect(result.counts).toEqual({ all: 2, away: 1, alerts: 1, stored: 0 });
    expect(result.hits).toEqual([flight.ship]);
    expect(result.detail.get(flight.ship.id)?.urgent).toBe(true);
  });
  it('matches codes and French status and ports, returning the original ship or nothing', () => {
    const a = record('F21C90', 'Éridan', 'docked');
    const b = record('CD8920', 'Velix', 'warehoused');
    const active = [a, b];
    expect(fleetIndex(active, 'quai:eridan etat:quai', 'all', 0, 'fr').hits[0]).toBe(a.ship);
    expect(fleetIndex(active, 'code:cd8920', 'stored', 0, 'fr').hits).toEqual([b.ship]);
    expect(fleetIndex([a], 'code:cd8920', 'all', 0, 'fr').hits).toEqual([]);
  });
});

it('offers a formation departure only for a group of more than one', () => {
  const formation = { id: 'a', name: 'Carina', size: 2 };
  expect(jointFlight({})).toBeUndefined();
  expect(jointFlight({ formation: { ...formation, size: 1 } })).toBeUndefined();
  expect(jointFlight({ formation })).toEqual(formation);
});
