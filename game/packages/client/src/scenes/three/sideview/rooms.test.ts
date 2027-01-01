/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10.15 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10.15 */
/** @spec docs/BACKLOG.md#O1-76 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10.15 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ASSET_PIPELINE.md §10.15 | docs/DAT.md §14.96 */
/** Every room of the list, full, at its lowest and highest level, built outside a browser and weighed. */
import { readFileSync, statSync } from 'node:fs';
import { ALL_GEAR_KEYS, WAREHOUSE_L1_CAPACITY, type FreightVehicle, type HullSize, type UnitKey } from '@atg/shared';
import * as T from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ShipView } from '../../../api';
import { roomPlan, type RoomKey, type RoomState } from '../../../interior/roomPlan';
import { portBerths } from '../../berthPlan';
import { budget, rooms } from './rooms';
import { HEAVIEST, sampleClinic, sampleExtractor, sampleFarm, sampleFuelcell, sampleHomes, sampleLab, sampleLots, sampleMarket, sampleMine, sampleObs, sampleRefinery, sampleRoom, sampleSmelter, sampleTelescope, sampleWater, sampleWorkshop, sampleYard, sampleResearch, sampleProbe, sampleFoundry } from './sampleRoom';
import { sampleSolar, solarRepair } from './sampleSolar';

const asked = new Set<string>();
vi.mock('../decodedPicture', () => ({
  loadPicture: (address: string) => { asked.add(address); return new Promise(() => undefined); },
  readyForCard: () => new Promise(() => undefined),
  closePicture: () => undefined,
}));
beforeAll(() => {
  vi.spyOn(T.TextureLoader.prototype, 'loadAsync').mockImplementation((address) => { asked.add(address); return new Promise(() => undefined); });
  const pen = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (s: string) => ({ width: s.length * 40 }) : () => ({ addColorStop: () => undefined })), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), createElementNS: () => ({ addEventListener: () => undefined }) });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const sizes = ['s', 'm', 'l'] as const, kinds: Record<HullSize, UnitKey> = { s: 'turret_light', m: 'tank_ground', l: 'turret_heavy' };
/** The heaviest reading: every place taken, and as many different articles as the shelves can hold. */
function full(key: RoomKey, level: number) {
  if (key === 'solar_field') return sampleSolar(level, { ...solarRepair(level), weather: 'thunderstorm' });
  if (key === 'depot') return sampleRoom(key, level, 1);
  // The table is laid, every shelf is full, somebody repairs and the third panel is down.
  if (key === 'residential') return sampleHomes(level, 'evening', { births: 9, patch: { condition: { hp: 50, maxHp: 100 } } });
  // Heavy water has one more machine, and a leak its barrier. The heaviest rain falls on it.
  if (key === 'waterworks') return sampleWater(level, 1, { recipe: 'heavy_water', outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // The rarest crystal, a full store, and a broken guard its barrier.
  if (key === 'crystal_extractor') return sampleExtractor(level, 1, { crystal: 'crystal_nox', left: 1, stock: 900, patch: { condition: { hp: 50, maxHp: 100 } } });
  // The generic mine has every seam, twelve stores and its gas lines, and a broken prop its barrier.
  if (key === 'mine') return sampleMine(level, 1, { recipe: level > 2 ? 'generic_mine' : 'extract:uranium', left: 1, patch: { condition: { hp: 50, maxHp: 100 } } });
  // Three foods at once, each with its machine, rain over the glass by night, and a split pipe its barrier.
  if (key === 'farm') return sampleFarm(level, 1, { foods: ['food_1', 'food_2', 'food_3'].slice(0, level) as ('food_1' | 'food_2' | 'food_3')[], outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // Every seat and bed taken, every shelf full, and a split pipe its barrier.
  if (key === 'clinic') return sampleClinic(level, 1, { days: [9, 9, 9], outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // Every instrument, an accessory on the bench, a storm outside, and a broken pane its barrier.
  if (key === 'research_center') return sampleResearch(level, { item: 'survey_suite_enhanced', sky: { hour: 1, height: -0.6, parts: [{ weather: 'thunderstorm', strength: 1 }] }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // A battle seen by a full table, an accessory on the bench, and a broken petal its barrier.
  if (key === 'obs_station') return sampleObs(level, { hostile: [1.5, 1], battle: true, item: 'flare_dampers_enhanced', garrison: ['turret_light', 'turret_heavy', 'tank_antiair', 'tank_ground', 'turret_light', 'turret_heavy'], ships: 9, patch: { condition: { hp: 50, maxHp: 100 } } });
  // A tanker in the cradle, a full rack of tankers, the heavier accessory, and a broken arm its barrier.
  if (key === 'probe_pad') return sampleProbe(level, { ships: [3, 3, 3, 3], item: 'probe_cradle_enhanced', patch: { condition: { hp: 50, maxHp: 100 } } });
  // A Forged on each couch, the heaviest articles on the benches, every rack full, and a split pipe its barrier.
  if (key === 'workshop') return sampleWorkshop(level, 1, { items: ['salvage_grapnel_enhanced', 'hull_patch_kit_enhanced', 'electrolysis_vat_enhanced'], patch: { condition: { hp: 50, maxHp: 100 } }, stock: { steel_l: 1e4, silicon: 1e4, fuel_cells: 1e4 } });
  // Three screws in each glass, the heaviest article on the bench, full racks, and a split pipe its barrier.
  if (key === 'lab') return sampleLab(level, 1, { recipe: 'med_3', item: 'cryo_stasis_pod_enhanced', done: 1, patch: { condition: { hp: 50, maxHp: 100 } }, stock: { water: 1e4, phosphor: 1e4, med_3: 1e6 } });
  // Four cells on each tray, an article on the bench, and a split pipe its barrier.
  if (key === 'refinery') return sampleRefinery(level, 1, { recipe: 'cells_from_nox', item: 'heat_recycler_enhanced', outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } }, stock: { crystal_nox: 1e4, silicon: 1e4, fuel_cells: 1e6 } });
  // The same for a fuel cell plant, with a broken insulator.
  if (key === 'fuelcell_plant') return sampleFuelcell(level, 1, { recipe: 'cells_from_nox', item: 'solar_sails_enhanced', outside: { daylight: 0.05, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } }, stock: { crystal_nox: 1e4, silicon: 1e4, fuel_cells: 1e6 } });
  // The heavier steel has its shield, every rack is full, and a leak its barrier.
  if (key === 'smelter') return sampleSmelter(level, 1, { job: level > 1 ? 'steel_h' : 'steel_l', stock: { steel_l: 900, steel_h: 900 }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // Every kind of counter, customers in every place, and the heaviest lot under the great bell.
  if (key === 'market') return sampleMarket(level, level > 1 ? [{ give: 'lithium', get: 'silicon', dailyT: 60 }, { lot: sampleLots.ship, endsAt: '2030-01-01T00:00:00Z' }, { x: 'hydrogen', y: 'crystal_hot', rx: 90, ry: 60, dailyT: 40 }] : [{ give: 'food_2', get: 'crystal_hot', dailyT: 60 }], { hulls: ['l', 'l', 'm', 'm', 's'], patch: { condition: { hp: 50, maxHp: 100 } }, outside: { daylight: 0.1, fall: { kind: 'rain', strength: 1 } } });
  // The heavy barrel, damaged cladding, a queue, full racks and rain at night.
  if (key === 'weapon_foundry') return sampleFoundry(level, {
    queue: true, full: true, outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } },
    patch: { condition: { hp: 87, maxHp: 100 } }, stock: { steel_l: 1e4, steel_h: 1e4, fuel_cells: 1e4, silicon: 1e4 },
  });
  // The heaviest hull of the level about to be closed, the heaviest article, full bays, and a fallen girder its barrier.
  if (key === 'shipyard') return sampleYard(level, { hull: HEAVIEST[level - 1]!, done: 0.89, item: 'gravity_sling_enhanced', stock: { steel_l: 1e4, steel_h: 1e4, fuel_cells: 1e4 }, patch: { condition: { hp: 50, maxHp: 100 } } });
  // The heaviest article on the bench, the widest sky, rain, and a fallen petal its barrier.
  if (key === 'telescope') return sampleTelescope(level, { item: 'signal_mirror_enhanced', outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } }, patch: { condition: { hp: 50, maxHp: 100 } } });
  const hull = (id: string, hullSize: HullSize, i: number) => ({ id, name: id, hullCategory: (['cargo', 'civil', 'combat'] as const)[i % 3], hullSize, upgrades: { engine: 2 }, accessories: [], engineType: 'cold', probeLevel: 0, status: 'docked' }) as unknown as ShipView;
  const building = { id: 'a', key, level, status: 'active', upgradeTo: null, workforce: 100, workforceOptimal: 100 } as RoomState['building'];
  const capacity = { s: WAREHOUSE_L1_CAPACITY.s * level, m: WAREHOUSE_L1_CAPACITY.m * level, l: WAREHOUSE_L1_CAPACITY.l * level };
  const vehicles = sizes.flatMap((size) => Array.from({ length: capacity[size] }, (_, i) => ({ kind: 'unit', id: size + i, key: kinds[size], level: 1 + (i % 2), size, carrierId: null, escrow: false }) as unknown as FreightVehicle));
  const docked: ShipView[] = [], berths = portBerths(level).map((size, index) => {
    const ship = hull('d' + index, size, index);
    docked.push(ship);
    return { portId: 'a', index, size, guest: { id: ship.id, size, visitor: index % 3 === 2 } };
  });
  const items = ALL_GEAR_KEYS.slice(0, WAREHOUSE_L1_CAPACITY.items * level).map((itemKey) => ({ itemKey, count: 1 }));
  return roomPlan({
    building, planet: { buildings: [building], vehicles: { stored: capacity, capacity } } as unknown as RoomState['planet'],
    craft: { docked, stored: [], ports: [{ id: 'a', level, open: true }], plan: { berths, overflow: [] } } as unknown as RoomState['craft'],
    gear: { items, capacity: WAREHOUSE_L1_CAPACITY.items * level, fabricating: [] }, vehicles,
  });
}
/** Longest side of a WebP picture, read from its header. */
function side(file: URL) {
  const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return 1 + Math.max(b.readUIntLE(24, 3), b.readUIntLE(27, 3));
  if (kind === 'VP8L') { const bits = b.readUInt32LE(21); return 1 + Math.max(bits & 0x3fff, (bits >> 14) & 0x3fff); }
  return Math.max(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
}
async function weigh(key: RoomKey, level: number) {
  // The game shares its plates between views. Here each room pays for all of its own.
  vi.resetModules();
  const [{ SurfaceLibrary }, { Matter }, { whole }, { Wardrobe }, { rooms }] = await Promise.all([import('../surfaces'), import('./matter'), import('./pace'), import('./people'), import('./rooms')]);
  asked.clear();
  // The three peoples together ask for the most pictures.
  const scene = new T.Scene(), root = new T.Group(), matter = new Matter(), plan = { ...full(key, level), folk: [3, 3, 2] as [number, number, number] };
  const library = new SurfaceLibrary(scene, () => undefined), wardrobe = new Wardrobe(matter);
  whole(rooms[key].build({ matter, library, wardrobe, climate: plan.climate, evening: false }, plan, root));
  library.finish(root);
  let draws = 0, triangles = 0;
  const shapes = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry as T.BufferGeometry, corners = (g.index ?? g.getAttribute('position')).count;
    shapes.add(g);
    draws += Array.isArray(o.material) ? Math.max(1, g.groups.length) : 1;
    triangles += (corners / 3) * (o instanceof T.InstancedMesh ? o.count : 1);
  });
  const buffers = [...shapes].flatMap((g) => [...Object.values(g.attributes), ...(g.index ? [g.index] : [])] as T.BufferAttribute[]);
  const files = [...asked].map((f) => { const file = new URL('../../../../public' + f, import.meta.url), own = f.includes('/interiors/'), sky = f.includes('/sky-'); return { own, sky, size: statSync(file).size, side: own ? side(file) : 0 }; });
  const bytes = (of: typeof files) => of.reduce((n, f) => n + f.size, 0), own = files.filter((f) => f.own);
  const longest = (sky: boolean) => Math.max(0, ...own.filter((f) => f.sky === sky).map((f) => f.side));
  return { own: own.length, ownBytes: bytes(own), side: longest(false), sky: longest(true), pictures: files.length, bytes: bytes(files), shapes: buffers.reduce((n, a) => n + a.array.byteLength, 0), parts: draws, triangles: Math.round(triangles) };
}

describe('weight of a room', () => {
  it.each((Object.keys(rooms) as RoomKey[]).flatMap(key =>
    (key === 'solar_field' ? [1, 2, 3] : [1, 3]).map(level => [key, level] as const)))('%s, level %i, stays within the budget', async (key, level) => {
    const weight = await weigh(key, level);
    for (const [name, value] of Object.entries(weight)) {
      if (name !== 'sky') expect(value, name).toBeGreaterThan(0);
      expect(value, name).toBeLessThanOrEqual(budget[name as keyof typeof weight]);
    }
  }, 60_000);
});
