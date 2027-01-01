/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §§14.77, 14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
import { MAX_ROOM_CREW, roomCapacity, type FreightVehicle } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { ShipView } from '../api';
import { colonyCraft } from '../scenes/colonyCraft';
import { portBerths } from '../scenes/berthPlan';
import { contentSignature } from '../scenes/three/sideview/stage';
import {
  crewCount, crewShown, folkOf, hasInterior, roomPlan, type RoomObject, type RoomState,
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
  it('enters the solar field from the first trench through its standing levels and upgrades', () => {
    expect(hasInterior(site('solar_field', { level: 1, status: 'constructing' }))).toBe(true);
    for (const level of [1, 2, 3]) {
      expect(hasInterior(site('solar_field', { level }))).toBe(true);
      if (level < 3) expect(hasInterior(site('solar_field', {
        level, status: 'constructing', upgradeTo: level + 1,
      }))).toBe(true);
    }
  });

  it('opens the standing port, warehouse, depot, water plant, homes, mine, farm, refinery, smelter, crystal extractor, fuel cell plant and market, during an upgrade and from the first works on', () => {
    expect(hasInterior(site('spaceport'))).toBe(true);
    expect(hasInterior(site('warehouse', { status: 'constructing', upgradeTo: 3 }))).toBe(true);
    expect(hasInterior(site('warehouse', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('depot'))).toBe(true);
    expect(hasInterior(site('depot', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('depot', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('waterworks', { status: 'retooling' }))).toBe(true);
    expect(hasInterior(site('waterworks', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('residential', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('residential', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('mine', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('mine', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('farm', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('farm', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('smelter', { status: 'retooling' }))).toBe(true);
    expect(hasInterior(site('smelter', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('refinery', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('refinery', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('fuelcell_plant', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('fuelcell_plant', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('market', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('market', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('obs_station', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('obs_station', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('probe_pad', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('probe_pad', { status: 'constructing' }))).toBe(true);
    expect(hasInterior(site('casino'))).toBe(false);
    expect(hasInterior(site('crystal_extractor', { status: 'constructing', upgradeTo: 2 }))).toBe(true);
    expect(hasInterior(site('crystal_extractor', { status: 'constructing' }))).toBe(true);
  });
});

describe('the port', () => {
  it('puts each hull on the berth that the surface shows', () => {
    const { craft, plan } = port([ship('a', 's'), ship('b', 'l'), ship('c', 'm')]);
    const berths = only(plan.objects, 'berth');
    expect(berths.map((b) => b.size)).toEqual(portBerths(3));
    for (const [i, berth] of berths.entries()) expect(berth.hull?.ship?.id).toBe(craft.plan.berths[i]!.guest?.id);
    expect(berths.flatMap((b) => b.hull?.ship?.id ?? []).sort()).toEqual(['a', 'b', 'c']);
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
  it('shows an empty room with its bays, its shelves and its desk', () => {
    const plan = store();
    expect(only(plan.objects, 'vehicle')).toHaveLength(0);
    expect(only(plan.objects, 'item')).toHaveLength(0);
    expect(only(plan.objects, 'bank').map((b) => b.size)).toEqual(['s', 'm', 'l', 'items']);
    expect(signText(only(plan.objects, 'bank')[3]!, 'fr')).toBe('Articles 0/160');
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
    expect(plan.notes).toContainEqual({ say: 'beyond', vehicles: 20 - roomCapacity('s', 1), articles: 0 });
  });
  it('says how many articles have no place in the picture', () => {
    const many = roomCapacity('items', 1) + 7;
    const plan = store({ gear: { capacity: 160, items: [{ itemKey: 'fuel_l2', count: many }], fabricating: [] } }, undefined, { level: 1 });
    expect(plan.notes).toContainEqual({ say: 'beyond', vehicles: 0, articles: 7 });
    expect(only(plan.objects, 'item')[0]!.count).toBe(many);
  });
  it('sorts the articles by family and opens the reserve on the chosen one', () => {
    const plan = store({ gear: { capacity: 160, items: [{ itemKey: 'fuel_l2', count: 1 }, { itemKey: 'engine_l2', count: 3 }, { itemKey: 'engine_l3', count: 0 }],
      fabricating: [{ id: 't', itemKey: 'engine_l3', waitingForStorage: true }, { id: 'u', itemKey: 'engine_l3' }] as never } });
    expect(only(plan.objects, 'item').map((i) => [i.family, i.itemKey, i.count])).toEqual([['engine', 'engine_l2', 3], ['fuel', 'fuel_l2', 1]]);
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
    expect([at(0), at(1), at(50), at(100), at(400), at(100, 'constructing')]).toEqual([0, 1, 3, 6, 6, 0]);
    expect([crewShown(0, 3), crewShown(1, 1), crewShown(6, 1), crewShown(6, 3)]).toEqual([0, 2, 12, MAX_ROOM_CREW]);
  });
  it('hires the peoples of the world, to the nearest eighth', () => {
    const adults = (n: number) => ({ children: 0, actives: n, seniors: 0 });
    expect(folkOf(undefined)).toEqual([8, 0, 0]);
    expect(folkOf({ human: adults(50), forged: adults(0), vess: adults(50) } as never)).toEqual([4, 0, 4]);
    // One birth or one arrival among thousands changes no face.
    const at = (n: number) => folkOf({ human: adults(5000 + n), forged: adults(3000), vess: adults(200) } as never);
    expect(at(0)).toEqual(at(1));
    expect(at(0).reduce((a, b) => a + b, 0)).toBe(8);
  });
  it('rebuilds no model for a reading that changes nothing visible', () => {
    const one = port([ship('a', 's')]).plan, same = port([{ ...ship('a', 's'), fuel: 3 } as never]).plan;
    expect(contentSignature(one)).toBe(contentSignature(same));
    expect(contentSignature(one)).not.toBe(contentSignature(port([]).plan));
    expect(contentSignature(one)).not.toBe(contentSignature(port([ship('a', 's')], { workforce: 0 }).plan));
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
