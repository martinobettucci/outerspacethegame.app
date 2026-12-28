/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 */
import { ALL_RESOURCE_IDS, ALL_GEAR_KEYS, WAREHOUSE_L1_CAPACITY, type FreightVehicle, type HullSize, type UnitKey } from '@atg/shared';
import type { ShipView } from '../../../api';
import { roomPlan, type RoomKey, type RoomPlan, type RoomState } from '../../../interior/roomPlan';
import { portBerths } from '../../berthPlan';

const ship = (id: string, hullCategory: string, hullSize: HullSize, upgrades = {}) =>
  ({ id, hullCategory, hullSize, name: id, upgrades, accessories: [], engineType: 'cold', probeLevel: 0, status: 'docked' }) as unknown as ShipView;
const units: Record<HullSize, UnitKey[]> = { s: ['turret_light'], m: ['tank_ground', 'tank_antiair', 'tank_ground'], l: ['turret_heavy', 'tank_combined', 'cannon'] };
const trades = ['cargo', 'civil', 'combat'] as const;

/** Readings made up for a check, passed through the real plan of the room. `fill` goes from
 * 0 to 1, `turn` changes which hull stands at which berth. */
export function sampleRoom(key: RoomKey, level: number, fill: number, { id = 'a', active = true, turn = 0, workforce = 100 } = {}): RoomPlan {
  const cap = (s: HullSize) => WAREHOUSE_L1_CAPACITY[s] * level, n = (s: HullSize) => Math.round(cap(s) * fill);
  const building = { id, key, level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100 } as RoomState['building'];
  if (key === 'depot') {
    const cap = 1000 * level, used = cap * fill, pooled = used * 0.1;
    const weights = ALL_RESOURCE_IDS.map((_, i) => 1 + (i * 13) % 17);
    const total = weights.reduce((n, w) => n + w, 0);
    const stock = Object.fromEntries(ALL_RESOURCE_IDS.map((r, i) => [r, { amount: (used - pooled) * weights[i]! / total, ratePerDay: 0 }]));
    const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
    const planet = {
      buildings: [building], stock, storageCapT: cap, storageUsedT: used, storagePooledT: pooled,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } },
    } as unknown as RoomState['planet'];
    return roomPlan({ building, planet, craft: null, gear: null, vehicles: null });
  }
  const vehicles: FreightVehicle[] = [], stored: ShipView[] = [];
  for (const s of ['s', 'm', 'l'] as const) for (let i = 0; i < n(s); i++) {
    if (s === 's' && i % 6 === 3) stored.push(ship('st-' + i, 'combat', 's'));
    else if (s === 'm' && i % 8 === 6) stored.push(ship('mt-' + i, 'cargo', 'm'));
    else vehicles.push({ kind: 'unit', id: s + i, key: units[s][i % units[s].length]!, level: 1 + (i % 2), size: s, carrierId: null, escrow: false } as unknown as FreightVehicle);
  }
  const keys = ALL_GEAR_KEYS.filter((k) => !k.startsWith('plan_') && !k.endsWith('_enhanced')), kinds = keys.filter((_, i) => i % Math.ceil(keys.length / (7 + level * 5)) === 0);
  const items: { itemKey: string; count: number }[] = [];
  for (let left = Math.round(WAREHOUSE_L1_CAPACITY.items * level * fill), i = 0; left > 0; i++) {
    const k = kinds[i % kinds.length]!, c = Math.min(left, 1 + ((i * 5) % 4)), own = items.find((x) => x.itemKey === k);
    if (own) own.count += c; else items.push({ itemKey: k, count: c });
    left -= c;
  }
  const berths = portBerths(level), docked: ShipView[] = [];
  const plan = berths.map((size, index) => {
    if ((index + 1) / berths.length > fill + 1e-6) return { portId: id, index, size, guest: null };
    const visitor = (index + turn) % 4 === 2, s = ship('d' + index, trades[(index + turn) % 3]!, size, { engine: 2 });
    if (!visitor) docked.push(s);
    return { portId: id, index, size, guest: { id: s.id, size, visitor } };
  });
  return roomPlan({
    building, planet: { buildings: [building], vehicles: { stored: { s: n('s'), m: n('m'), l: n('l') }, capacity: { s: cap('s'), m: cap('m'), l: cap('l') } } } as unknown as RoomState['planet'],
    craft: { docked, stored, ports: [{ id, level, open: active }], plan: { berths: plan, overflow: [] } } as unknown as RoomState['craft'],
    gear: { items, capacity: WAREHOUSE_L1_CAPACITY.items * level, fabricating: [] }, vehicles,
  });
}
