/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import type { CombatBoard, CombatShip, MachiningOrder, HullSize } from '@atg/shared';
import type { ShipView } from '../api';

export const plate = { hp: 700, maxHp: 700, wearPerDay: 0 };
export function hull(id: string, patch: Partial<ShipView> = {}): ShipView {
  return {
    id, name: id, status: 'idle', hullCategory: 'cargo', hullSize: 's', x: 8, y: 3,
    engineType: 'cold', mission: null, hoverBodyId: null, dockedBodyId: null, followShipId: null,
    accessories: [], upgrades: {}, conversions: {}, shields: { hot: false, radio: false, cold: false }, hull: plate,
    fuel: { cold: 50 }, tankU: 80, fuelType: 'cold', fuelOrder: ['cold'], fuelRatePerDay: 0,
    survival: { watch: null, standby: false }, crewCount: 0, crewPeople: { human: 0, forged: 0, vess: 0 },
    containers: 4, itemCargo: [], vehicleContainers: 0, cargo: {}, settlers: 0, autoTrade: [], crusader: null,
    ...patch,
  } as ShipView;
}

export function flagship(
  inside: Partial<NonNullable<ShipView['crusader']>> = {}, patch: Partial<ShipView> = {},
): ShipView {
  return hull('Sillage', { hullCategory: 'combat', hullSize: 'l', status: 'hovering', ...patch,
    crusader: {
      docks: { s: 0, m: 0, l: 0 }, stock: {}, orders: [], items: {}, vehicles: [],
      vehiclePlaces: { s: 0, m: 0, l: 0 }, probes: { built: 0, capacity: 5, maxLevel: 3, nextAt: null },
      pop: null, peoples: null, ...inside,
    },
  });
}

export function order(kind: MachiningOrder['kind'], status: MachiningOrder['status']): MachiningOrder {
  return {
    id: 'o-' + kind, kind, status, targetId: null, factoryId: null, hostId: null, position: 1,
    name: kind === 'item' ? 'cargo_netting' : kind === 'unit' ? 'tank_ground' : 'Trident',
    ...(kind === 'ship' && { category: 'cargo', size: 's' }), ...(kind === 'unit' && { level: 2 }),
    stepsDone: 6, stepsTotal: 20, nextCost: { ore: 1 },
  };
}

export function combat(patch: Partial<CombatShip> = {}): CombatBoard {
  return { nowMs: 2000, ships: [{ id: 'Sillage', category: 'combat', size: 'l',
    stats: { canFire: true, air: 45, ground: 18, rangePc: 1.5 }, engagement: { id: 'fight', round: 7, target: 'Contact' },
    station: { fired: 6, guns: false, sensors: false, stalled: null }, ...patch,
  }], battles: [{ id: 'fight', ships: [patch.id ?? 'Sillage'], ready: patch.id ?? 'Sillage' }],
    operations: [], contacts: [] } as unknown as CombatBoard;
}

export function fullFleet() {
  const carrier = flagship({
    pop: { children: 120, actives: 750, seniors: 100 }, shift: { human: 375, forged: 250, vess: 125 },
    peoples: { human: 525, forged: 310, vess: 135 }, docks: { s: 6, m: 6, l: 6 },
    stock: { ore: 200, steel_l: 120, fuel_cold: 40, oxygen: 140, water: 200, food_1: 100 },
    items: { cargo_netting: 104, solar_sails: 3 },
    vehiclePlaces: { s: 54, m: 36, l: 18 },
    vehicles: [{ key: 'tank_antiair', level: 3, count: 18 }, { key: 'tank_ground', level: 2, count: 9 }],
    orders: [order('ship', 'running'), order('unit', 'queued'), order('item', 'starved')],
  }, {
    hull: { ...plate, hp: 313 }, shields: { cold: true, radio: true, hot: true },
    accessories: ['probe_cradle_enhanced', 'solar_sails', 'junk_collector', 'cargo_netting', 'metamorphic_hull'],
    upgrades: { armor: 3, weapon: 3, fuel: 2, obs: 3, engine: 2 },
    cradledProbes: [1, 3].map((level) => ({ id: 'rack-' + level, level, hp: 8, fuelUnits: 11, name: 'Eye ' + level })),
  });
  const guest = (hullSize: HullSize, i: number, status: string) => hull(status + hullSize + i, {
    hullCategory: i % 2 && hullSize !== 'l' ? 'combat' : 'cargo', hullSize,
    status, followShipId: carrier.id, accessories: ['cargo_netting'], upgrades: { armor: 2 },
  });
  return [
    carrier,
    ...(['l', 'm', 's'] as const).flatMap((size) => Array.from({ length: 6 }, (_, i) => guest(size, i, 'docked'))),
    ...Array.from({ length: 5 }, (_, i) => guest('m', i, 'hovering')),
    ...Array.from({ length: 5 }, (_, i) => hull('scout-' + i, { hullCategory: 'probe', hullSize: null, probeLevel: 1 + i % 3 })),
  ];
}

export function nearby(id: string, patch: Partial<import('../api').GalaxyBody> = {}): import('../api').GalaxyBody {
  return {
    id, name: id, bodyType: 'planet', x: 8, y: 3, size: 'l', climate: 'mild', quality: null, ownerId: null,
    ownerName: null, isStarter: false, starClass: null, starFuelType: null, flaring: false,
    annihilated: false, starFieldPc: null, owned: false, ...patch,
  };
}
