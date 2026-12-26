/** @spec docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import {
  GEAR,
  WAREHOUSE_L1_CAPACITY,
  roomCapacity,
  type FreightVehicle,
  type HullSize,
  type ItemSlot,
  type ItemTicket,
  type UnitKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../api';
import { isStanding } from '../scenes/berthPlan';
import type { ColonyCraft } from '../scenes/colonyCraft';
import { berthSpots } from '../scenes/three/berths';

/** One room is a square of 14 units. The two far walls are x = -7 and z = -7.
 * The camera looks at the corner between them. */
export const HALF = 7;
/** The port model of the surface covers one unit. The room enlarges it. */
export const PORT_SCALE = HALF * 2;

export type RoomKey = 'spaceport' | 'warehouse';
const roomKeys: readonly string[] = ['spaceport', 'warehouse'] satisfies RoomKey[];
type Site = Pick<PlanetBuilding, 'id' | 'key' | 'level' | 'status' | 'upgradeTo' | 'workforce' | 'workforceOptimal'>;
/** A first construction site has no inside yet. */
export const hasInterior = (b: Pick<Site, 'key' | 'status' | 'upgradeTo'>) =>
  roomKeys.includes(b.key) && isStanding(b);

export type Desk = 'landing' | 'press' | 'shift' | 'store';
/** What the selection of an object opens. Every one of these already exists. */
export type Action =
  | { open: 'ship'; ship: ShipView }
  | { open: 'desk'; desk: Desk; item?: string; vehicle?: string };

export interface Place {
  x: number;
  y: number;
  z: number;
}
export type Content =
  | { kind: 'berth'; n: number; size: HullSize; radius: number; yaw: number; hull: null | { size: HullSize; ship: ShipView | null } }
  | { kind: 'desk'; desk: Desk }
  | { kind: 'bank'; size: HullSize | 'items'; stored: number; capacity: number }
  | { kind: 'vehicle'; size: HullSize; tier: number; ship?: ShipView; unit?: { key: UnitKey; level: number; id: string }; covered?: true }
  | { kind: 'rack'; family: ItemSlot; total: number; items: { itemKey: string; count: number }[] }
  | { kind: 'item'; itemKey: string; count: number }
  | { kind: 'arrivals'; waiting: string[] };
export type RoomObject = Content & { id: string; at: Place; action: Action };

/** Facts that the picture cannot hold. They are always said in words. */
export type RoomNote =
  | { say: 'overflow'; hulls: ShipView[]; visitors: number }
  | { say: 'closed' }
  /** The list of ground units did not arrive. The counts are still right. */
  | { say: 'unread' }
  | { say: 'shared' }
  | { say: 'sale'; count: number };
export interface RoomPlan {
  key: RoomKey;
  level: number;
  active: boolean;
  /** People at work in the picture. Zero when nobody serves the building. */
  crew: number;
  objects: RoomObject[];
  notes: RoomNote[];
}
export interface RoomState {
  building: Site;
  planet: Pick<PlanetDetail, 'buildings' | 'vehicles'>;
  craft: ColonyCraft | null;
  gear: { items: { itemKey: string; count: number }[]; capacity: number; fabricating: ItemTicket[] } | null;
  /** Vehicles of the reserve. Null until the first reading. */
  vehicles: readonly FreightVehicle[] | null;
  /** The last reading of the vehicles failed. */
  unread?: boolean;
}

export const MAX_CREW = 6;
/** One figure for each sixth of the full shift, at least one when served. */
export function crewCount({ workforce, workforceOptimal, status }: Pick<Site, 'workforce' | 'workforceOptimal' | 'status'>) {
  if (status !== 'active' || workforce <= 0) return 0;
  return Math.min(MAX_CREW, Math.max(1, Math.round((MAX_CREW * workforce) / Math.max(1, workforceOptimal))));
}

export const PAD_DECK = 0.24;
export const deskPlace: Record<RoomKey, Partial<Record<Desk, Place>>> = {
  spaceport: {
    landing: { x: -2.3, y: 1.3, z: -2.3 },
    press: { x: 1.7, y: 1.5, z: -5.4 },
    shift: { x: -5.7, y: 1.5, z: 1.4 },
  },
  warehouse: { store: { x: 0.4, y: 1.3, z: 0.4 }, shift: { x: 5.6, y: 1.4, z: 5.2 } },
};
/** Printing and staffing stop with the service, like their sections of the panel. */
const deskObjects = (key: RoomKey, active: boolean): RoomObject[] =>
  (Object.entries(deskPlace[key]) as [Desk, Place][])
    .filter(([desk]) => active || desk === 'landing' || desk === 'store')
    .map(([desk, at]) => ({
    id: 'desk-' + desk, kind: 'desk', desk, at, action: { open: 'desk', desk },
  }));

function port({ building, craft }: RoomState): Pick<RoomPlan, 'objects' | 'notes'> {
  const own = new Map((craft?.docked ?? []).map((s) => [s.id, s]));
  const plan = craft?.plan;
  const objects: RoomObject[] = berthSpots(building.level).map((spot) => {
    const guest = plan?.berths.find((b) => b.portId === building.id && b.index === spot.index)?.guest;
    const ship = (guest && !guest.visitor && own.get(guest.id)) || null;
    return {
      id: 'berth-' + spot.index,
      kind: 'berth',
      n: spot.index + 1,
      size: spot.size,
      radius: spot.radius * PORT_SCALE,
      yaw: spot.yaw,
      hull: guest ? { size: guest.size, ship } : null,
      at: { x: spot.x * PORT_SCALE, y: PAD_DECK, z: spot.z * PORT_SCALE },
      // Without an own hull, the place itself is governed by the landing rules.
      action: ship ? { open: 'ship', ship } : { open: 'desk', desk: 'landing' },
    };
  });
  const notes: RoomNote[] = [];
  // Hulls without a berth belong to the world and are told once, like the sign.
  if (craft?.ports[0]?.id === building.id && plan?.overflow.length)
    notes.push({
      say: 'overflow',
      hulls: plan.overflow.flatMap((g) => own.get(g.id) ?? []),
      visitors: plan.overflow.filter((g) => g.visitor).length,
    });
  if (building.status !== 'active') notes.push({ say: 'closed' });
  return { objects: [...objects, ...deskObjects('spaceport', building.status === 'active')], notes };
}

export const TIER = 1.35;
export const SHELF = { first: 0.2, step: 0.72, slots: 6 };
/** Bays of one tier. Each level of the building adds one tier. */
export const bay = {
  s: { x: (i: number) => -3.7 + i * 1.02, z: -5.75, pitch: 1.02, depth: 1.9 },
  m: { x: (i: number) => 2.55 + i * 1.24, z: -5.65, pitch: 1.24, depth: 2.1 },
  l: { x: -5.4, z: (i: number) => -2.95 + i * 2.2, pitch: 2.2, depth: 2.9 },
};
export function bayPlace(size: HullSize, index: number): Place & { tier: number; yaw: number } {
  const row = WAREHOUSE_L1_CAPACITY[size];
  const tier = Math.floor(index / row),
    i = index % row,
    y = 0.16 + tier * TIER;
  // A hull model points along +x. The bow faces the aisle.
  return size === 'l'
    ? { x: bay.l.x, y, z: bay.l.z(i), tier, yaw: 0 }
    : { x: bay[size].x(i), y, z: bay[size].z, tier, yaw: -Math.PI / 2 };
}
export const families: readonly ItemSlot[] = ['engine', 'armor', 'fuel', 'obs', 'weapon', 'cargo', 'accessory'];
export const rack = { x: -6.25, z: (i: number) => 1.12 + i * 0.86, pitch: 0.86, depth: 1 };
/** Six places on three shelves. */
export const shelfPlace = (family: number, slot: number): Place => ({
  x: rack.x + 0.12,
  y: SHELF.first + Math.floor(slot / 2) * SHELF.step,
  z: rack.z(family) + (slot % 2 ? 0.2 : -0.2),
});
export const arrivals = { x: 3.2, z: 2.6, places: 9 };

function warehouse({ building, planet, craft, gear, vehicles, unread }: RoomState): Pick<RoomPlan, 'objects' | 'notes'> {
  const objects: RoomObject[] = [];
  const units = (vehicles ?? []).flatMap((v) => (v.kind === 'unit' && !v.carrierId && !v.escrow ? [v] : []));
  for (const size of ['s', 'm', 'l'] as const) {
    const stored = planet.vehicles?.stored[size] ?? 0;
    const capacity = planet.vehicles?.capacity[size] ?? roomCapacity(size, building.level);
    const held: { id: string; content: Partial<Extract<Content, { kind: 'vehicle' }>>; action: Action }[] = [];
    for (const ship of craft?.stored ?? [])
      if (ship.hullSize === size) held.push({ id: 'hull-' + ship.id, content: { ship }, action: { open: 'ship', ship } });
    for (const v of units)
      if (v.size === size)
        held.push({
          id: 'unit-' + v.id,
          content: { unit: { key: v.key, level: v.level, id: v.id } },
          action: { open: 'desk', desk: 'store', vehicle: ['unit', v.id, 'stored'].join(':') },
        });
    // A place promised to a deployment or a guest is counted, never identified.
    if (vehicles)
      for (let i = held.length; i < stored; i++)
        held.push({ id: `held-${size}-${i}`, content: { covered: true }, action: { open: 'desk', desk: 'store' } });
    objects.push({
      id: 'bank-' + size, kind: 'bank', size, stored, capacity,
      at: { ...(size === 'l' ? { x: -4.1, z: -1.85 } : { x: size === 's' ? -1.15 : 4.4, z: -4.6 }), y: levelTop(building.level) },
      action: { open: 'desk', desk: 'store' },
    });
    held.slice(0, roomCapacity(size, building.level)).forEach(({ id, content, action }, i) => {
      const { tier, x, y, z } = bayPlace(size, i);
      objects.push({ kind: 'vehicle', size, tier, ...content, id, at: { x, y, z }, action });
    });
  }
  const items = (gear?.items ?? []).filter((i) => i.count > 0);
  objects.push({
    id: 'bank-items', kind: 'bank', size: 'items', capacity: gear?.capacity ?? 0,
    stored: items.reduce((n, i) => n + i.count, 0),
    at: { x: rack.x + 0.5, y: 2.4, z: rack.z(3) },
    action: { open: 'desk', desk: 'store' },
  });
  families.forEach((family, f) => {
    const own = items.filter((i) => (GEAR[i.itemKey]?.slot ?? 'accessory') === family);
    objects.push({
      id: 'rack-' + family, kind: 'rack', family, items: own,
      total: own.reduce((n, i) => n + i.count, 0),
      at: { x: rack.x + 0.5, y: 2.35, z: rack.z(f) },
      action: { open: 'desk', desk: 'store', item: own[0]?.itemKey },
    });
    own.slice(0, SHELF.slots).forEach((item, i) =>
      objects.push({
        id: 'item-' + item.itemKey, kind: 'item', ...item, at: shelfPlace(f, i),
        action: { open: 'desk', desk: 'store', item: item.itemKey },
      }),
    );
  });
  objects.push({
    id: 'arrivals', kind: 'arrivals',
    waiting: (gear?.fabricating ?? []).filter((t) => t.waitingForStorage).map((t) => t.itemKey),
    at: { x: arrivals.x, y: 0.9, z: arrivals.z },
    action: { open: 'desk', desk: 'store' },
  });
  const notes: RoomNote[] = [];
  if (planet.buildings.filter((b) => b.key === 'warehouse' && isStanding(b)).length > 1) notes.push({ say: 'shared' });
  const sale = (vehicles ?? []).filter((v) => v.kind === 'unit' && !v.carrierId && v.escrow).length;
  if (unread && !vehicles) notes.push({ say: 'unread' });
  if (sale) notes.push({ say: 'sale', count: sale });
  if (building.status !== 'active') notes.push({ say: 'closed' });
  return { objects: [...objects, ...deskObjects('warehouse', building.status === 'active')], notes };
}
export const levelTop = (level: number) => 0.35 + TIER * Math.min(3, Math.max(1, level));

/** One reading per building key. O1.59 adds a line here and a room beside it. */
const readings: Record<RoomKey, (state: RoomState) => Pick<RoomPlan, 'objects' | 'notes'>> = { spaceport: port, warehouse };
export function roomPlan(state: RoomState): RoomPlan {
  const { building } = state,
    key = building.key as RoomKey;
  return {
    key,
    level: building.level,
    active: building.status === 'active',
    crew: crewCount(building),
    ...readings[key](state),
  };
}

/** How many copies of each stored item fill the six places of a rack: every
 * article first, then further copies in closed cases. */
export function shelfLoad(items: readonly { itemKey: string; count: number }[]) {
  const shown = items.slice(0, SHELF.slots).map((i) => i.itemKey);
  const more = items.slice(0, SHELF.slots).reduce((n, i) => n + i.count - 1, 0);
  return { shown, cases: Math.min(SHELF.slots - shown.length, more) };
}
