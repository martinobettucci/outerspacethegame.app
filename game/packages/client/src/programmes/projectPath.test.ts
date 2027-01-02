/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM_APP.md §14.165 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { describe, expect, it } from 'vitest';
import { projectPath } from './projectPath';
import { measureCheck } from './measureCheck';
import type { WorldSnapshot } from './logbook';
import type { ShipView, GalaxyBody } from '../api';
import { STARGATE_EXIT_SCATTER_MAX_PC, engineTravel, type Passage, type Shuttle } from '@atg/shared';

const home = { id: 'a', x: 10, y: 15 },
  away = { id: 'b', x: 50, y: 15 };
const ship = {
  ...home,
  hullCategory: 'cargo',
  hullSize: 's',
  containers: 3,
  cargo: {},
  itemCargo: [],
  vehicleContainers: 0,
  accessories: [],
  upgrades: {},
  conversions: {},
  survival: { food_1: 0, food_2: 0.1, food_3: 0, water: 0.1, oxygen: 0.1, cells: 0 },
  fleeArmed: true,
  crewCount: 1,
  crewPeople: { human: 1, forged: 0, vess: 0 },
  tankU: 60,
  fuel: { gas: 25 },
  fuelType: 'gas',
  engineType: 'gas',
  hull: { hp: 30, maxHp: 40 },
} as unknown as ShipView;
const locations = [
  { ...home, name: 'Repeated' },
  { ...away, name: 'Repeated' },
] as GalaxyBody[];
const berth = { stock: { fuel_gas: { amount: 4 }, carbon: { amount: 2 } } } as unknown as WorldSnapshot;
const base = { start: home, period: 7, checks: [] };
const freight: Shuttle = {
  ...base,
  home,
  away,
  kind: 'shuttle',
  out: { tons: 1, resource: 'fuel_gas', floor: 2 },
  back: null,
};
const bargain: Passage = {
  ...base,
  home,
  away,
  kind: 'trade',
  out: { ...freight.out, minimum: 0.01 },
  back: { tons: 1, resource: 'steel_l', maximum: 0.05 },
  gate: { id: 'g', resource: null, tollCap: 0 },
  refillBelow: 20,
};

describe('flight review', () => {
  it('prices a known stop on each scheduled flight, never on a gate crossing', () => {
    const port = { id: 'm', x: 25, y: 16, name: 'Barca', bodyType: 'planet',
      lineToll: { resource: 'ore', tons: 1 } } as GalaxyBody;
    const empty = projectPath(freight, ship, locations, [], 'en')!;
    const seen = projectPath(freight, ship, [...locations, port], [], 'en')!;
    for (const [i, leg] of seen.legs.entries()) {
      expect(leg.stops).toMatchObject([{ name: port.name, toll: port.lineToll }]);
      expect(leg.days).toBeCloseTo(empty.legs[i]!.days + 1);
      expect(leg.burn).toBeGreaterThan(empty.legs[i]!.burn);
      expect(leg.reserve?.hover).toBeCloseTo(leg.burn - empty.legs[i]!.burn);
      expect(leg.reserve?.packDays).toBeCloseTo(leg.days + 1);
    }
    const via = projectPath(bargain, ship, [...locations, port], [], 'fr')!;
    expect(via.legs.flatMap(l => l.stops ?? [])).toEqual([]);
  });
  it('uses the post-load drive, protects the reserve, and leaves the manifest alone', () => {
    const r = projectPath(freight, ship, locations, [], 'en', berth)!;
    expect(r.launchRefill).toBe(1);
    expect(r.legs.map((l) => l.pc)).toEqual([40, 40]);
    expect(r.legs[0]!.burn).toBeGreaterThan(r.legs[1]!.burn);
    expect(r.legs[1]!.burn).toBeCloseTo(10 * engineTravel(ship.hullCategory, ship.engineType).burn, 9);
    expect(ship.cargo).toEqual({});
  });
  it('counts both scattered approaches but no gate burn, including duplicate placenames', () => {
    const r = projectPath(bargain, ship, locations, [], 'en', berth)!;
    expect(r.launchRefill).toBe(0);
    const max = STARGATE_EXIT_SCATTER_MAX_PC;
    expect(r.legs.map((l) => l.pc)).toEqual([40, max, 40, max]);
    expect(r.legs.filter((l) => l.gate).map((l) => l.burn)).toEqual([0, 0]);
    expect(r.legs[3]!.burn).toBeGreaterThan(r.legs[1]!.burn);
  });
  it('signals a lethal circuit even when the tank can cover it', () => {
    const fighter = {
      ...ship,
      hullCategory: 'combat',
      containers: 0,
      survival: { ...ship.survival, food_2: 0.002 },
    } as ShipView;
    const r = projectPath(
      { ...base, kind: 'patrol', points: [away, home], engage: 'hold' },
      fighter,
      locations,
      [],
      'en',
    )!;
    expect(r.crewDays).toBeCloseTo(2);
    expect(r.legs.reduce((s, l) => s + l.days, 0)).toBeGreaterThan(r.crewDays!);
    expect(r.legs.reduce((s, l) => s + l.burn, 0)).toBeLessThan(r.fuel);
  });
  it('leads a moving target, skips an in-range approach, and refuses a missing target', () => {
    const leader = { ...ship, x: 10.2 } as ShipView;
    const plan = { ...base, kind: 'escort' as const, leader: leader.id, retaliate: true };
    expect(projectPath(plan, ship, locations, [leader], 'fr')!.legs[0]!.pc).toBe(0);
    const moving = { ...leader, status: 'transit', mission: { destX: 50, destY: 15 } } as ShipView;
    expect(projectPath(plan, ship, locations, [moving], 'fr')!.legs[0]!.pc).toBe(40);
    expect(projectPath(plan, ship, locations, [], 'en')).toBeNull();
  });
  it('reads the meals of any diet, and passes a reserve nobody aboard uses', () => {
    const check = (minimumPercent: number) => ({ kind: 'food' as const, minimumPercent });
    const vess = { ...ship, crewPeople: { human: 0, forged: 0, vess: 1 }, survival: { ...ship.survival, food_2: 0, food_3: 0.0056 } } as ShipView;
    expect(measureCheck(check(50), vess, 'en').status).toBe('ok');
    expect(measureCheck(check(51), vess, 'en').status).toBe('blocked');
    const forged = { ...vess, crewPeople: { human: 0, forged: 1, vess: 0 } } as ShipView;
    expect(measureCheck(check(100), forged, 'en').status).toBe('ok');
  });
  it('reports the current owned gauge and keeps remote conditions unknown', () => {
    expect(measureCheck({ kind: 'fuel', minimumPercent: 42 }, ship, 'en').status).toBe('blocked');
    expect(measureCheck({ kind: 'hull', minimumPercent: 75 }, ship, 'fr').status).toBe('ok');
    const stock = { kind: 'stock' as const, port: 'home' as const, resource: 'carbon', floor: 2 };
    expect(measureCheck(stock, ship, 'en', berth).status).toBe('ok');
    expect(measureCheck({ ...stock, port: 'away' }, ship, 'en', berth).status).toBe('unknown');
    expect(measureCheck({ kind: 'rights', permission: 'trade' }, ship, 'en').status).toBe('unknown');
  });
});
