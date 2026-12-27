/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { fleetIndex, isDrawing, jointFlight } from './fleetIndex';
const record = (code: string, port: string, status = 'docked', drawing = false) => ({
  code,
  port,
  hull: 'Cargo S',
  minimum: 1,
  ship: {
    id: code + '-00',
    name: 'First hauler',
    hull: { hp: 80, maxHp: 80, wearPerDay: 0 },
    crewCount: 1,
    crewPeople: { human: 1, forged: 0, vess: 0 },
    accessories: [],
    survival: { food_1: 0, food_2: 1, food_3: 0, water: 1, oxygen: 1, cells: 0, standby: false,
      watch: drawing ? { human: 1, forged: 0, vess: 0 } : null },
    tankU: 60,
    fuel: { hot: 18 },
    status,
  } as unknown as ShipView,
});
describe('Roster receiving a signed fleet reading', () => {
  it('shows draw only when the service names people living on the ship', () => {
    expect(isDrawing({ watch: { human: 0, forged: 2, vess: 0 } })).toBe(true);
    expect(isDrawing({ watch: { human: 0, forged: 0, vess: 0 } })).toBe(false);
    expect(isDrawing({ watch: null })).toBe(false);
  });
  it('counts no Forged on standby among the crew at work', () => {
    const asleep = record('F21C90', 'Ornev', 'hovering', true);
    asleep.ship.crewPeople = { human: 0, forged: 1, vess: 0 };
    asleep.ship.survival.standby = true;
    const [flag] = [fleetIndex([asleep], '', 'alerts', 12, 'en').detail.get(asleep.ship.id)];
    expect(flag?.urgent).toBe(true);
    expect(flag?.hint).toContain('Crew below minimum');
    asleep.ship.survival = { ...asleep.ship.survival, standby: false, cells: 1 };
    expect(fleetIndex([asleep], '', 'alerts', 12, 'en').hits).toEqual([]);
  });
  it('separates depletion aboard and empty stores at rest', () => {
    const flight = record('F21C90', 'Ornev', 'transit', true);
    const docked = record('CD8920', 'Velix', 'docked');
    flight.ship.survival.food_2 = 0;
    docked.ship.survival.food_2 = 0;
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
