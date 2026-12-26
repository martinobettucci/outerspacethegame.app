/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §§14.77, 14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { roomCapacity, type FreightVehicle } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { colonyCraft } from '../scenes/colonyCraft';
import { berthSpots } from '../scenes/three/berths';
import { contentSignature } from '../scenes/three/interiors/runtime';
import { onRound } from '../scenes/three/interiors/crew';
import {
  HALF, MAX_CREW, PORT_SCALE, bayPlace, crewCount, hasInterior, roomPlan, shelfLoad, type RoomObject, type RoomState,
} from './roomPlan';
import { objectName, roomLine, settleSigns, signText } from './signs';

const site = (key: string, over: object = {}) => ({
  id: 'b', key, level: 3, status: 'active', upgradeTo: null, workforce: 100, workforceOptimal: 100, tileIndex: 0, ...over,
}) as unknown as RoomState['building'];
const ship = (id: string, hullSize: string, status = 'docked') =>
  ({ id, name: 'Hull ' + id, status, hullCategory: 'cargo', hullSize, dockedBodyId: 'w', hoverBodyId: null, followShipId: null }) as ShipView;
const world = (buildings: RoomState['building'][], over: object = {}) => ({ id: 'w', buildings, docks: null, vehicles: null, ...over }) as never;
const unit = (id: string, over: object = {}) =>
  ({ kind: 'unit', id, key: 'turret_light', level: 1, escrow: false, size: 's', hp: 1, carrierId: null, blocked: null, ...over }) as FreightVehicle;
const only = <K extends RoomObject['kind']>(objects: RoomObject[], kind: K) =>
  objects.filter((o): o is Extract<RoomObject, { kind: K }> => o.kind === kind);

function port(ships: ShipView[], over: object = {}, docks: object | null = null) {
  const building = site('spaceport', over), planet = world([building], { docks });
  const craft = colonyCraft(planet, ships);
  return { craft, plan: roomPlan({ building, planet, craft, gear: null, vehicles: null }) };
}
function store(state: Partial<RoomState> = {}, stored = { s: 0, m: 0, l: 0 }, over: object = {}, extra: RoomState['building'][] = []) {
  const building = site('warehouse', over);
  const planet = world([building, ...extra], { vehicles: { stored, capacity: { s: 20, m: 14, l: 6 } } });
  return roomPlan({ building, planet, craft: null, gear: { items: [], capacity: 160, fabricating: [] }, vehicles: [], ...state });
}

describe('the way in', () => {
  it('opens a standing port or warehouse, and nothing else', () => {
    expect(hasInterior(site('spaceport'))).toBe(true);
    expect(hasInterior(site('warehouse', { status: 'constructing', upgradeTo: 3 }))).toBe(true);
    expect(hasInterior(site('warehouse', { status: 'constructing' }))).toBe(false);
    expect(hasInterior(site('depot'))).toBe(false);
  });
});

describe('the port', () => {
  it('puts each hull on the berth that the surface shows', () => {
    const { craft, plan } = port([ship('a', 's'), ship('b', 'l'), ship('c', 'm')]);
    const berths = only(plan.objects, 'berth'), spots = berthSpots(3);
    expect(berths).toHaveLength(spots.length);
    for (const [i, berth] of berths.entries()) {
      expect(berth.hull?.ship?.id).toBe(craft.plan.berths[i]!.guest?.id);
      expect(berth.at.x).toBeCloseTo(spots[i]!.x * PORT_SCALE);
      expect(berth.at.z).toBeCloseTo(spots[i]!.z * PORT_SCALE);
      expect(berth.yaw).toBe(spots[i]!.yaw);
      expect(Math.max(Math.abs(berth.at.x), Math.abs(berth.at.z)) + berth.radius).toBeLessThan(HALF);
    }
  });
  it('commands an own hull and leads every other berth to the landing rules', () => {
    const docks = { total: { s: 2, m: 2, l: 2 }, occupied: { s: 2, m: 0, l: 0 }, visitors: 1, reservedForSelf: 0, dwellHours: 1 };
    const { plan } = port([ship('a', 's')], {}, docks);
    const [own, visitor, free] = only(plan.objects, 'berth');
    expect(own!.action).toMatchObject({ open: 'ship', ship: { id: 'a' } });
    expect(visitor!.hull).toEqual({ size: 's', ship: null });
    expect(visitor!.action).toEqual({ open: 'desk', desk: 'landing' });
    expect(objectName(visitor!, 'en')).toContain('visiting hull S');
    expect(free!.hull).toBeNull();
    expect(roomLine(plan, 'fr')).toBe('2 quais occupés sur 6');
  });
  it('tells the hulls without a berth in words, with their names', () => {
    const { plan } = port([ship('a', 's'), ship('b', 's'), ship('c', 's')], { level: 1 });
    expect(only(plan.objects, 'berth')).toHaveLength(2);
    expect(plan.notes).toEqual([{ say: 'overflow', hulls: [expect.objectContaining({ id: 'c' })], visitors: 0 }]);
  });
  it('keeps its hulls and its rules when closed, without crew, press or duty board', () => {
    const { plan } = port([ship('a', 's')], { status: 'constructing', upgradeTo: 3 });
    expect(plan.crew).toBe(0);
    expect(only(plan.objects, 'berth')[0]!.hull?.ship?.id).toBe('a');
    expect(only(plan.objects, 'desk').map((d) => d.desk)).toEqual(['landing']);
    expect(plan.notes).toContainEqual({ say: 'closed' });
  });
});

describe('the warehouse', () => {
  it('shows an empty room with its bays, racks and desk', () => {
    const plan = store();
    expect(only(plan.objects, 'vehicle')).toHaveLength(0);
    expect(only(plan.objects, 'item')).toHaveLength(0);
    expect(only(plan.objects, 'rack')).toHaveLength(7);
    expect(roomLine(plan, 'en')).toBe('0 vehicles · 0 articles');
  });
  it('draws one model per vehicle and covers the places it cannot identify', () => {
    const craft = colonyCraft(world([site('warehouse')]), [ship('a', 's', 'stored')]);
    const plan = store({ craft: { ...craft, stored: [ship('a', 's')] }, vehicles: [unit('u'), unit('gone', { carrierId: 'x' }), unit('sold', { escrow: true })] }, { s: 3, m: 0, l: 0 });
    const held = only(plan.objects, 'vehicle');
    expect(held.map((v) => v.ship?.id ?? v.unit?.id ?? 'covered')).toEqual(['a', 'u', 'covered']);
    expect(held[0]!.action.open).toBe('ship');
    expect(held[1]!.action).toEqual({ open: 'desk', desk: 'store', vehicle: 'unit:u:stored' });
    expect(plan.notes).toContainEqual({ say: 'sale', count: 1 });
  });
  it('calls no place reserved before the list of vehicles arrives', () => {
    expect(only(store({ vehicles: null }, { s: 3, m: 0, l: 0 }).objects, 'vehicle')).toHaveLength(0);
    expect(store({ vehicles: null, unread: true }).notes).toContainEqual({ say: 'unread' });
  });
  it('fills no more bays than the level has, and still counts the rest', () => {
    const plan = store({}, { s: 20, m: 0, l: 0 }, { level: 1 });
    expect(only(plan.objects, 'vehicle')).toHaveLength(roomCapacity('s', 1));
    expect(signText(only(plan.objects, 'bank')[0]!, 'en')).toBe('S 20/20');
  });
  it('gives every bay its own place inside the walls', () => {
    const places = (['s', 'm', 'l'] as const).flatMap((size) =>
      Array.from({ length: roomCapacity(size, 3) }, (_, i) => bayPlace(size, i)));
    expect(new Set(places.map(({ x, y, z }) => [x, y, z].join())).size).toBe(places.length);
    for (const { x, z } of places) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(HALF);
  });
  it('sorts the articles by family and opens the reserve on the chosen one', () => {
    const plan = store({ gear: { capacity: 160, items: [{ itemKey: 'engine_l2', count: 3 }, { itemKey: 'fuel_l2', count: 1 }],
      fabricating: [{ id: 't', itemKey: 'engine_l3', waitingForStorage: true }, { id: 'u', itemKey: 'engine_l3' }] as never } });
    const engines = only(plan.objects, 'rack').find((r) => r.family === 'engine')!;
    expect(engines.total).toBe(3);
    expect(only(plan.objects, 'item')[0]!.action).toEqual({ open: 'desk', desk: 'store', item: 'engine_l2' });
    expect(only(plan.objects, 'arrivals')[0]!.waiting).toEqual(['engine_l3']);
  });
  it('says that several warehouses share one reserve', () => {
    expect(store({}, undefined, {}, [{ ...site('warehouse'), id: 'c' }]).notes).toContainEqual({ say: 'shared' });
    expect(store().notes).toEqual([]);
  });
});

describe('shared parts of a room', () => {
  it('shows people in proportion to the crew, none without service', () => {
    const at = (workforce: number, status = 'active') => crewCount(site('spaceport', { workforce, status }));
    expect([at(0), at(1), at(50), at(100), at(400), at(100, 'constructing')]).toEqual([0, 1, 3, MAX_CREW, MAX_CREW, 0]);
  });
  it('fills a rack with every article first, then with closed cases', () => {
    expect(shelfLoad([{ itemKey: 'a', count: 9 }, { itemKey: 'b', count: 1 }])).toEqual({ shown: ['a', 'b'], cases: 4 });
    expect(shelfLoad([])).toEqual({ shown: [], cases: 0 });
  });
  it('rebuilds no model for a reading that changes nothing visible', () => {
    const one = port([ship('a', 's')]).plan, same = port([{ ...ship('a', 's'), fuel: 3 } as never]).plan;
    expect(contentSignature(one)).toBe(contentSignature(same));
    expect(contentSignature(one)).not.toBe(contentSignature(port([]).plan));
  });
  it('keeps a person on the round, working at a stop and walking between two', () => {
    const round = [{ x: 0, z: 0, face: 1 }, { x: 2, z: 0 }];
    expect(onRound(round, 0)).toEqual({ x: 0, z: 0, yaw: 1, working: true });
    const walking = onRound(round, 6);
    expect(walking.working).toBe(false);
    expect(walking.x).toBeGreaterThan(0);
    expect(walking.x).toBeLessThan(2);
  });
  it('separates signs that meet, and keeps them under the plate', () => {
    const at = settleSigns([{ id: 'a', x: 100, y: 200, width: 60 }, { id: 'b', x: 110, y: 195, width: 60 }, { id: 'c', x: 2, y: 10, width: 60 }], 24, 74, 800);
    expect(at.get('a')!.y - at.get('b')!.y).toBeGreaterThanOrEqual(24);
    expect(at.get('c')).toEqual({ x: 34, y: 74 });
    // Neighbours that nearly fit side by side stay on one line, each over its own object.
    const pair = settleSigns([{ id: 'a', x: 300, y: 200, width: 60 }, { id: 'b', x: 260, y: 198, width: 60 }], 24, 74, 800);
    expect(pair.get('b')).toEqual({ x: 236, y: 198 });
  });
});
