/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/MANUAL_PLAN.md §10.188 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
import type { SiteFacts } from './site';
import {
  isStanding,
  ALL_RESOURCE_IDS,
  BUILDINGS,
  FEED_DAYS,
  FOODS,
  GEAR,
  GENERIC_MINE,
  RECIPES,
  ROOM_CREW_STEPS,
  roomCrewSize,
  type ResourceId,
  type SkyPart,
  type ProbeLevel,
  headcount,
  roomCapacity,
  type CombatBoard,
  type FreightVehicle,
  type HullSize,
  type ItemSlot,
  type ItemTicket,
  type People,
  type Residents,
  type FoodId,
  type UnitKey,
  type BuildingKey,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../api';
import { portBerths } from '../scenes/berthPlan';
import type { ColonyCraft } from '../scenes/colonyCraft';
import { clinicFacts, type ClinicFacts } from './clinic';
import { crystalFacts, type CrystalFacts } from './crystal';
import { marketFacts, type Counter, type MarketBoard, type MarketFacts } from './market';
import { farmFacts, type FarmFacts, type FarmLineState } from './farm';
import { homesFacts, type HomeFacts, type Vital } from './homes';
import { labFacts, type LabFacts } from './lab';
import { isWell, mineFacts, type MineFacts } from './mine';
import { fuelcellFacts, type FuelcellFacts } from './fuelcell';
import { obsFacts, type ObsFacts } from './obs';
import { probeFacts, probesHere, RACK_PLACES, kindOf, type ProbeFacts } from './probe';
import { refineryFacts, type RefineryFacts } from './refinery';
import { researchFacts, type ResearchFacts } from './research';
import { smelterFacts, type SmelterFacts } from './smelter';
import { solarFacts, type SolarFacts } from './solar';
import { telescopeFacts, type ChartReading, type TelescopeFacts } from './telescope';
import { workshopFacts, type CouchJob, type WorkshopFacts } from './workshop';
import { foundryFacts, patterns, type FoundryFacts } from './foundry';
import { serviceLevel } from '../components/serviceLevel';
import { yardFacts, type YardFacts } from './yard';

const roomKeys = ['spaceport', 'warehouse', 'depot', 'waterworks', 'residential',
  'mine', 'farm',
  'refinery', 'smelter',
  'crystal_extractor',
  'fuelcell_plant',
  'workshop',
  'clinic',
  'market',
  'lab',
  'telescope',
  'obs_station',
  'research_center',
  'probe_pad',
  'shipyard', 'weapon_foundry',
  'solar_field',
] as const;
export type RoomKey = (typeof roomKeys)[number];
/** The building has a finished room. */
export const hasRoom = (key: string): key is RoomKey => roomKeys.some((k) => k === key);
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 */
/** Every first building site can be visited, and every standing building that has a room. */
export const hasInterior = (b: Pick<PlanetBuilding, 'key' | 'status' | 'upgradeTo'>) => !isStanding(b) || hasRoom(b.key);

export type Desk = 'landing' | 'press' | 'shift' | 'store' | 'scale' | 'level' | 'recipe' | 'pace'
  | 'seam' | 'well' | 'winder' | 'flow'
  | 'control' | 'line' | 'add'
  | 'column' | 'bench'
  | 'reactor'
  | 'banks'
  | 'furnace' | 'burner'
  | 'spires' | 'beams'
  | 'forged' | 'recycle'
  | 'slot' | 'pool'
  | 'probes'
  | 'engine' | 'slip'
  | 'works' | 'post' | 'garrison' | 'integrity'
  | 'power' | 'guard' | 'stand';
/** What the selection of an object opens. Every one of these already exists. */
export type Action =
  | { open: 'ship'; ship: ShipView }
  | { open: 'stock'; resource: ResourceId }
  /** The statistics of the world, on its people. */
  | { open: 'people' }
  /** The sales and auctions of this world. */
  | { open: 'sales' }
  /** The galaxy chart, centred on this world. */
  | { open: 'chart' }
  /** The defence console, on the garrisons of this world. */
  | { open: 'defense' }
  /** The technologies of this world. */
  | { open: 'tech' }
  | { open: 'desk'; desk: Desk; item?: string; vehicle?: string };

export type Content =
  | { kind: 'berth'; n: number; size: HullSize; hull: null | { size: HullSize; ship: ShipView | null } }
  | { kind: 'desk'; desk: Desk }
  | { kind: 'pattern'; item: string }
  | { kind: 'bulk'; resource: ResourceId; amount: number }
  | { kind: 'bank'; size: HullSize | 'items'; stored: number; capacity: number }
  | { kind: 'vehicle'; size: HullSize; ship?: ShipView; unit?: { key: UnitKey; level: number; id: string }; covered?: true }
  | { kind: 'item'; family: ItemSlot; itemKey: string; count: number }
  | { kind: 'arrivals'; waiting: string[] }
  /** A place of the homes, with the people of the whole world who live there. */
  | { kind: 'place'; place: HomePlace; count: number }
  /** One food of a farm, under the number of its row in the panel. */
  | { kind: 'line'; n: number; food: FoodId; state: FarmLineState }
  /** Room for another food. */
  | { kind: 'free' }
  /** The bench of a plant that also makes ship accessories, and the one ordered there. */
  | { kind: 'bench'; item: string | null; making: boolean }
  /** A couch of the Forged bay, and a bench of the same workshop. `more` articles have no bench of their own. */
  | { kind: 'couch'; n: number; job: CouchJob | null; going: boolean }
  | { kind: 'workbench'; n: number; item: string | null; going: boolean; more: number }
  /** Where the ill are looked after. Without a count: the picture shows a sample. */
  | { kind: 'care'; place: CareRoom }
  /** One slot of a market, under its number in the panel. */
  | { kind: 'counter'; n: number; of: Counter }
  /** The plotting table of a telescope. */
  | { kind: 'table' }
  /** The guidance table of a station: garrisons, ships that the captain already reads, and the hostile one that the sight follows. */
  | { kind: 'guidance'; garrisons: number; ships: number; target: string | null }
  /** The reading table of a research center. */
  | { kind: 'study' }
  /** The cradle of a probe pad, and the highest kind that can be ordered now. */
  | { kind: 'cradle'; grade: 0 | ProbeLevel }
  /** The row of ramp lamps: the starts that are left of the day. */
  | { kind: 'starts'; left: number }
  /** A probe of the captain that waits over this world. */
  | { kind: 'probe'; ship: ShipView; level: ProbeLevel }
  /** All of them, when the rack has no place for each. */
  | { kind: 'rack'; count: number }
  /** The slip of a shipyard, with the hull that it carries. */
  | { kind: 'slip'; hull: YardFacts['hull'] };
export type CareRoom = 'seats' | 'consult' | 'ward';
export type HomePlace = 'homes' | 'circle' | 'children' | 'seniors';
export type RoomObject = Content & { id: string; action: Action };

/** Facts that the picture cannot hold. They are always said in words. */
export type RoomNote =
  | { say: 'overflow'; hulls: ShipView[]; visitors: number }
  | { say: 'closed' }
  /** The list of ground units did not arrive. The counts are still right. */
  | { say: 'unread' }
  | { say: 'shared' | 'sharedDepot' | 'unstaffed' }
  /** More is stored than this building has places: the picture shows a part. */
  | { say: 'beyond'; vehicles: number; articles: number }
  | { say: 'sale'; count: number }
  | { say: 'works' | 'refit' | 'repair' | 'paused' | 'full' | 'damaged' }
  | { say: 'missing'; goods: ResourceId[] }
  | { say: 'short'; goods: Vital[] }
  | { say: 'homesWorks' | 'homesRepair' | 'homesDamaged' | 'homesUnserved' }
  | { say: 'mineWorks' | 'mineRefit' | 'mineRepair' | 'mineDamaged' | 'minePaused' | 'mineFull' | 'mineDry' }
  | { say: 'crystalWorks' | 'crystalRefit' | 'crystalRepair' | 'crystalDamaged' | 'crystalPaused' | 'crystalFull' | 'crystalDry' }
  | { say: 'farmWorks' | 'farmRefit' | 'farmRepair' | 'farmPaused' | 'farmFull' | 'farmDamaged' }
  | { say: 'farmMissing'; goods: ResourceId[] }
  | { say: 'refineryClosed' | 'refineryAbandoned' | 'refineryUpgrade' | 'refineryWorks' | 'refineryRefit' | 'refineryRepair' | 'refineryPaused' | 'refineryStorageFull' | 'refineryDamaged' | 'refineryFull' }
  | { say: 'refinerySupply' | 'refineryMissing'; goods: ResourceId[] }
  | { say: 'cellsWorks' | 'cellsUpgrade' | 'cellsDismantling' | 'cellsRefit' | 'cellsRepair' | 'cellsPaused' | 'cellsDamaged' | 'cellsClosed' | 'cellsAbandoned' | 'cellsFull' }
  | { say: 'cellsMissing'; goods: ResourceId[] }
  | { say: 'workshopWorks' | 'workshopRepair' | 'workshopDamaged' | 'workshopRoom' | 'workshopSuspended' | 'workshopQueued' | 'workshopIdle' }
  | { say: 'workshopMissing'; goods: ResourceId[] }
  | { say: 'marketWorks' | 'marketRepair' | 'marketDamaged' | 'marketLimit' | 'marketUnread' }
  | { say: 'marketBare'; goods: ResourceId[] }
  | { say: 'clinicWorks' | 'clinicRepair' | 'clinicDamaged' | 'clinicMissing' | 'clinicShort' }
  | { say: 'labWorks' | 'labRefit' | 'labRepair' | 'labPaused' | 'labFull' | 'labDamaged' }
  | { say: 'labMissing'; goods: ResourceId[] }
  | { say: 'telescopeWorks' | 'telescopeRepair' | 'telescopeDamaged' | 'telescopeShort' }
  | { say: 'obsWorks' | 'obsRepair' | 'obsDamaged' | 'obsShort' }
  | { say: 'researchWorks' | 'researchRepair' | 'researchDamaged' | 'researchShort' }
  | { say: 'probeWorks' | 'probeRepair' | 'probeDamaged' | 'probePaused' | 'probeAllowance' }
  | { say: 'probeMissing'; goods: ResourceId[] }
  | { say: 'yardWorks' | 'yardRepair' | 'yardRefit' | 'yardDamaged' | 'yardPaused' | 'yardSuspended' | 'yardQueued' | 'yardDelivery' | 'yardIdle' }
  | { say: 'yardMissing'; goods: ResourceId[] }
  | { say: 'foundryWorks' | 'foundryUpgrade' | 'foundryRepair' | 'foundryAbandoned' | 'foundryPaused' | 'foundrySuspended' | 'foundryQueued' | 'foundryDelivery' | 'foundryFull' | 'foundrySpace' | 'foundryDamaged' | 'foundryShort' }
  | { say: 'foundryMissing'; goods: ResourceId[] }
  | { say: 'smelterMissing' | 'smelterBurnMissing'; goods: ResourceId[] }
  | { say: 'siteSuspended' | 'siteQueue' | 'siteHeld' | 'siteNobody' }
  | { say: 'siteMissing'; goods: ResourceId[] }
  | { say: 'smelterWorks' | 'smelterRefit' | 'smelterRepair' | 'smelterDamaged' | 'smelterPaused' | 'smelterFull' | 'smelterHeld' };

export type WaterRecipe = 'water' | 'heavy_water';
export type WaterState = 'works' | 'refit' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'missing' | 'full' | 'running';
/** What the hall of the water plant shows, apart from its objects. */
export interface WaterFacts {
  recipe: WaterRecipe;
  state: WaterState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** In the order of the vessels. `share` is the height of the glass. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  product: { resource: ResourceId; share: number };
  /** The light of the hour and what falls, as over the colony. */
  outside: TelescopeFacts['outside'];
}
export interface RoomPlan {
  /** Identity of the building: its crew keeps the same habits. */
  id: string;
  key: BuildingKey;
  level: number;
  active: boolean;
  /** Delivered share shown in Industry. Independent of the machine load. */
  outputShare: number;
  /** People at work, before the size of the room is known. Zero when nobody serves the building. */
  crew: number;
  /** Eighths of the workers of this world: Humans, the Forged, the Vess. */
  folk: readonly [number, number, number];
  climate: PlanetDetail['climate'];
  /** The scale reads the whole world, in tonnes, including market pools. */
  storage?: { used: number; cap: number; pooled: number; free: number };
  water?: WaterFacts;
  homes?: HomeFacts;
  mine?: MineFacts;
  crystal?: CrystalFacts;
  farm?: FarmFacts;
  refinery?: RefineryFacts & { outside: TelescopeFacts['outside'] };
  /** The fuel cell plant. */
  cells?: FuelcellFacts;
  smelter?: SmelterFacts;
  workshop?: WorkshopFacts;
  clinic?: ClinicFacts;
  market?: MarketFacts;
  lab?: LabFacts;
  telescope?: TelescopeFacts;
  solar?: SolarFacts;
  obs?: ObsFacts;
  research?: ResearchFacts;
  probe?: ProbeFacts;
  /** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227. The first works of any building. */
  site?: SiteFacts;
  yard?: YardFacts;
  foundry?: FoundryFacts;
  objects: RoomObject[];
  notes: RoomNote[];
}
export interface RoomState {
  building: PlanetBuilding;
  planet: Pick<PlanetDetail, 'buildings' | 'vehicles'> & Partial<Pick<PlanetDetail,
    'governance' | 'climate' | 'peoples' | 'population' | 'tech' | 'hibernation' | 'shift' | 'stock' | 'storageUsedT' | 'storagePooledT' | 'storageCapT'
    | 'ageForecast' | 'demographics' | 'popCap' | 'survivalForecasts' | 'clockDeadlines'
    | 'deposits' | 'orders' | 'machining'
    | 'illness' | 'ledger' | 'id' | 'groundUnits' | 'probes' | 'planetEfficiency'
    | 'natalEngine' | 'planetEfficiency' | 'serverNowMs' | 'power'>>;
  craft: ColonyCraft | null;
  gear: { items: { itemKey: string; count: number }[]; capacity: number; privateFree?: number; fabricating: ItemTicket[] } | null;
  /** Vehicles of the reserve. Null until the first reading. */
  vehicles: readonly FreightVehicle[] | null;
  /** The board of this world. Null until the first reading. */
  market?: MarketBoard | null;
  /** The last reading of the vehicles, or of the board, failed. */
  unread?: boolean;
  /** How fast the building works on the surface view, from 0 to 1. */
  load?: number;
  /** Local hour of the world and height of its sun, as the colony shows them. */
  sky?: { hour: number; height: number; parts?: SkyPart[] };
  /** What the galaxy chart holds, for the table of a telescope. Null until the first reading and after a failed one. */
  chart?: ChartReading | null;
  /** The light of the hour and what falls on a place in the open. */
  outside?: TelescopeFacts['outside'];
  /** Full direction, wind and ground traces for the solar drive. */
  solarSky?: SolarFacts['sky'];
  /** The board of the defence console, for a building that watches the sky. */
  board?: CombatBoard | null;
}

export const crewShown = roomCrewSize;
/** One figure for each sixth of the full shift, at least one when served. */
export function crewCount({ workforce, workforceOptimal, status }: Pick<PlanetBuilding, 'workforce' | 'workforceOptimal' | 'status'>) {
  if (status !== 'active' || workforce <= 0) return 0;
  return Math.min(ROOM_CREW_STEPS, Math.max(1, Math.round((ROOM_CREW_STEPS * workforce) / Math.max(1, workforceOptimal))));
}

/** The crew looks like the workers of the world, to the nearest eighth: a birth
 * never changes the picture. */
export function folkOf(counts: Residents | undefined): [number, number, number] {
  const at = (['human', 'forged', 'vess'] as const satisfies readonly People[]).map((p) => (counts ? headcount(counts[p]) - counts[p].children : 0));
  return eighths(at);
}

function eighths(at: number[]): [number, number, number] {
  const all = at.reduce((n, x) => n + x, 0);
  if (!all) return [8, 0, 0];
  const share = at.map((n) => (8 * n) / all), out = share.map(Math.floor);
  const rest = share.map((n, i) => [n - out[i]!, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let left = 8 - out.reduce((n, x) => n + x, 0), i = 0; left > 0; left--, i++) out[rest[i]![1]]!++;
  return out as [number, number, number];
}

const desksOf: Record<RoomKey, readonly Desk[]> = { spaceport: ['landing', 'press', 'shift'], warehouse: ['store', 'shift'], depot: ['scale', 'shift', 'level'], waterworks: ['shift', 'recipe', 'pace', 'level'], residential: ['shift', 'level'],
  mine: ['shift', 'seam', 'well', 'winder', 'flow', 'level'],
  crystal_extractor: ['shift', 'spires', 'beams', 'level'],
  farm: ['shift', 'control', 'level'],
  refinery: ['shift', 'column', 'control', 'level'],
  fuelcell_plant: ['shift', 'banks', 'control', 'level'],
  smelter: ['shift', 'furnace', 'burner', 'control', 'level'],
  workshop: ['shift', 'level'],
  clinic: ['shift', 'level'],
  market: ['shift', 'level'],
  lab: ['shift', 'reactor', 'control', 'level'],
  telescope: ['shift', 'level'],
  obs_station: ['shift', 'level'],
  research_center: ['shift', 'level'],
  probe_pad: ['shift', 'level'],
  shipyard: ['shift', 'engine', 'level'],
  weapon_foundry: ['shift', 'post', 'works', 'garrison', 'integrity', 'level'],
  solar_field: ['power', 'guard', 'stand', 'level'],
};
/** Printing and staffing stop with the service, like their sections of the panel. */
const deskObjects = (key: RoomKey, active: boolean): RoomObject[] =>
  desksOf[key]
    .filter((desk) => active || desk === 'landing' || desk === 'store' || desk === 'scale')
    .map((desk) => ({ id: 'desk-' + desk, kind: 'desk', desk, action: { open: 'desk', desk } }));

function port({ building, craft }: RoomState): Pick<RoomPlan, 'objects' | 'notes'> {
  const own = new Map((craft?.docked ?? []).map((s) => [s.id, s]));
  const plan = craft?.plan;
  const objects: RoomObject[] = portBerths(building.level).map((size, index) => {
    const guest = plan?.berths.find((b) => b.portId === building.id && b.index === index)?.guest;
    const ship = (guest && !guest.visitor && own.get(guest.id)) || null;
    return {
      id: 'berth-' + index,
      kind: 'berth',
      n: index + 1,
      size,
      hull: guest ? { size: guest.size, ship } : null,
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

export const families: readonly ItemSlot[] = ['engine', 'armor', 'fuel', 'obs', 'weapon', 'cargo', 'accessory'];

function warehouse({ building, planet, craft, gear, vehicles, unread }: RoomState): Pick<RoomPlan, 'objects' | 'notes'> {
  const objects: RoomObject[] = [];
  let beyond = 0;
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
      action: { open: 'desk', desk: 'store' },
    });
    const places = roomCapacity(size, building.level);
    beyond += Math.max(0, held.length - places);
    for (const { id, content, action } of held.slice(0, places)) objects.push({ kind: 'vehicle', size, ...content, id, action });
  }
  const family = (itemKey: string): ItemSlot => GEAR[itemKey]?.slot ?? 'accessory';
  const items = (gear?.items ?? []).filter((i) => i.count > 0)
    .sort((a, b) => families.indexOf(family(a.itemKey)) - families.indexOf(family(b.itemKey)) || (a.itemKey < b.itemKey ? -1 : 1));
  const total = items.reduce((n, i) => n + i.count, 0);
  objects.push({ id: 'bank-items', kind: 'bank', size: 'items', capacity: gear?.capacity ?? 0, stored: total, action: { open: 'desk', desk: 'store' } });
  for (const { itemKey, count } of items)
    objects.push({ id: 'item-' + itemKey, kind: 'item', family: family(itemKey), itemKey, count, action: { open: 'desk', desk: 'store', item: itemKey } });
  objects.push({
    id: 'arrivals', kind: 'arrivals',
    waiting: (gear?.fabricating ?? []).filter((t) => t.waitingForStorage).map((t) => t.itemKey),
    action: { open: 'desk', desk: 'store' },
  });
  const notes: RoomNote[] = [];
  if (planet.buildings.filter((b) => b.key === 'warehouse' && isStanding(b)).length > 1) notes.push({ say: 'shared' });
  const sale = (vehicles ?? []).filter((v) => v.kind === 'unit' && !v.carrierId && v.escrow).length;
  const loose = Math.max(0, total - roomCapacity('items', building.level));
  if (beyond || loose) notes.push({ say: 'beyond', vehicles: beyond, articles: loose });
  if (unread && !vehicles) notes.push({ say: 'unread' });
  if (sale) notes.push({ say: 'sale', count: sale });
  if (building.status !== 'active') notes.push({ say: 'closed' });
  return { objects: [...objects, ...deskObjects('warehouse', building.status === 'active')], notes };
}

/** Who is at work in this building. Only the hands assigned here, less the
 * absences on this shift. All crews have the world's mix. */
function onDuty({ building: b, planet: w }: RoomState) {
  const { condition, service } = b;
  const open = b.status === 'active' && !condition?.abandoned && condition?.hp !== 0 &&
    condition?.repairDueAt == null && w.hibernation?.mode !== 'sealed';
  const { peoples, shift } = w;
  const workers = peoples && [peoples.counts.human.actives, peoples.forged.awake, peoples.counts.vess.actives];
  // settleShift caps the hands at each limit in turn. standbyShare already
  // includes any training absences when the Forged have gone on standby.
  const trained = shift?.assigned ? Math.max(0, 1 - shift.attending / shift.assigned) : 1;
  const staffed = shift?.assigned ? Math.min(1, shift.actives / shift.assigned) : 1;
  const present = Math.min(b.workforce * trained, b.workforce * staffed - (service?.standby ?? 0));
  const nobody = w.population === 0 || workers?.every((n) => n <= 0) || service?.present === 0 || b.limiting === 'no_team';
  return { open, crew: open && !nobody ? crewCount({ ...b, workforce: present }) : 0, folk: eighths(workers ?? []) };
}
const canRise = ({ building: b, planet: w }: RoomState) =>
  !b.works && b.level < Math.min(3, w.tech?.maxLevel[b.key] ?? 3);

function depot(state: RoomState): Reading {
  const { planet: w } = state, { open, crew, folk } = onDuty(state);
  const used = w.storageUsedT ?? 0, cap = w.storageCapT ?? 0, pooled = w.storagePooledT ?? 0;
  const storage = { used, cap, pooled, free: Math.max(0, cap - used) };
  const notes: RoomNote[] = [];
  if (w.buildings.filter((site) => site.key === 'depot' && isStanding(site)).length > 1) notes.push({ say: 'sharedDepot' });
  if (!open) notes.push({ say: 'closed' });
  else if (!crew) notes.push({ say: 'unstaffed' });

  const objects = deskObjects('depot', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  for (const resource of ALL_RESOURCE_IDS) {
    const amount = Math.max(0, w.stock?.[resource]?.amount ?? 0);
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount, action: { open: 'stock', resource } });
  }
  return { storage, objects, notes, crew, active: open && crew > 0, folk };
}

/** Its recipe says what comes in and what goes out, its site what stops it. */
function waterworks(state: RoomState): Reading {
  const { building: b, planet: w } = state, { open, crew, folk } = onDuty(state);
  const recipe: WaterRecipe = b.recipe === 'heavy_water' ? 'heavy_water' : 'water', { inputs: needs, outputs } = RECIPES[recipe];
  const batches = BUILDINGS.waterworks.batchesPerDayByLevel![Math.min(3, Math.max(1, b.level)) - 1]!;
  const held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  const limit = b.limiting ?? 'ok', wants = limit.startsWith('input:') ? limit.slice(6) : null;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const waterState: WaterState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : wants ? 'missing' : limit === 'storage_full' ? 'full' : 'running';
  const goods = Object.keys(needs) as ResourceId[], product = Object.keys(outputs)[0] as ResourceId;
  // Hydrogen, or water, stands on the left as in the plan of the hall.
  const feeds = goods.map((resource) => ({
    resource, short: waterState === 'missing' && (wants === resource || held(resource) <= 0),
    share: Math.min(1, held(resource) / (needs[resource]! * batches * FEED_DAYS)),
  }));
  const free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0)), made = held(product);
  // A starved line may still turn slowly on what arrives.
  const pace = open && crew ? Math.min(1, Math.max(0, state.load ?? 0)) : 0;
  const { hp, maxHp } = b.condition ?? {};
  const damaged = waterState !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp;
  const notes: RoomNote[] = [];
  if (waterState === 'missing') notes.push({ say: 'missing', goods: feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (waterState !== 'running') notes.push({ say: waterState });
  if (damaged) notes.push({ say: 'damaged' });
  const objects: RoomObject[] = deskObjects('waterworks', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  for (const resource of [...goods, product])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: held(resource), action: { open: 'stock', resource } });
  return {
    water: { recipe, state: waterState, damaged, pace, feeds, product: { resource: product, share: made ? made / (made + free) : 0 }, outside: state.outside ?? { daylight: 1, fall: null } },
    objects, notes, crew, active: open && crew > 0, folk,
  };
}

/** A place to live: its residents stay whatever becomes of its crew. */
function residential(state: RoomState): Reading {
  const { planet: w } = state, { open, crew, folk } = onDuty(state), homes = homesFacts(state, crew), lived = homes.state !== 'closed';
  const counts = w.peoples?.counts, of = (age: 'children' | 'seniors') => (counts ? Object.values(counts).reduce((n, p) => n + p[age], 0) : 0);
  const notes: RoomNote[] = [];
  if (homes.short.length) notes.push({ say: 'short', goods: homes.short });
  if (!lived) notes.push({ say: 'closed' });
  else if (homes.state === 'works') notes.push({ say: 'homesWorks' });
  else if (homes.state === 'repair') notes.push({ say: 'homesRepair' });
  else if (!crew) notes.push({ say: 'homesUnserved' });
  if (homes.damaged) notes.push({ say: 'homesDamaged' });
  const objects: RoomObject[] = deskObjects('residential', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  const places: [HomePlace, number][] = [['homes', w.popCap ?? 0], ['circle', homes.count], ['children', of('children')], ['seniors', of('seniors')]];
  for (const [place, count] of places) objects.push({ id: 'place-' + place, kind: 'place', place, count, action: { open: 'people' } });
  for (const resource of [...FOODS, 'water'] as ResourceId[])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { homes, objects, notes, crew, active: lived, folk };
}

const mineNotes = { works: 'mineWorks', refit: 'mineRefit', repair: 'mineRepair', paused: 'minePaused', full: 'mineFull', dry: 'mineDry', closed: 'closed', unstaffed: 'unstaffed' } as const;
/** One resource, or the twelve of a generic mine. A gas has wells and a flow, the others a face and a winder. */
function mine(state: RoomState): Reading {
  const { planet: w, building: b } = state, duty = onDuty(state), { open, folk } = duty;
  const generic = b.recipe === GENERIC_MINE.recipe, crew = generic ? 0 : duty.crew;
  const facts = mineFacts(state, open, crew);
  const well = isWell(facts.seams[0]!.resource) && !generic;
  const gone: readonly Desk[] = [...(well ? ['seam', 'winder'] as const : ['well', 'flow'] as const), ...(generic ? ['shift', 'seam', 'level'] as const : canRise(state) ? [] : ['level'] as const)];
  const notes: RoomNote[] = facts.state === 'running' ? [] : [{ say: mineNotes[facts.state] }];
  if (facts.damaged) notes.push({ say: 'mineDamaged' });
  const objects = deskObjects('mine', open).filter((o) => o.kind !== 'desk' || !gone.includes(o.desk));
  for (const { resource } of facts.goods)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { mine: facts, objects, notes, crew, active: generic ? facts.pace > 0 : open && crew > 0, folk };
}

const crystalNotes = { works: 'crystalWorks', refit: 'crystalRefit', repair: 'crystalRepair', paused: 'crystalPaused', full: 'crystalFull', dry: 'crystalDry', closed: 'closed', unstaffed: 'unstaffed' } as const;
/** One deposit, one crystal: its spires, the desk of the arms and what is stored of it. */
function extractor(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), crystal = crystalFacts(state, open, crew), { resource } = crystal;
  const notes: RoomNote[] = crystal.state === 'running' ? [] : [{ say: crystalNotes[crystal.state] }];
  if (crystal.damaged) notes.push({ say: 'crystalDamaged' });
  const objects = deskObjects('crystal_extractor', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, state.planet.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { crystal, objects, notes, crew, active: open && crew > 0, folk };
}

const farmNotes = { works: 'farmWorks', refit: 'farmRefit', repair: 'farmRepair', closed: 'closed', unstaffed: 'unstaffed', paused: 'farmPaused', full: 'farmFull' } as const;
/** One line for each food. The page of a line is its row in the panel. */
function farmhouse(state: RoomState): Reading {
  const { building: b, planet: w } = state, { open, crew, folk } = onDuty(state), farm = farmFacts(state, open, crew), { lines, places } = farm;
  const notes: RoomNote[] = [], held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  if (farm.state === 'missing') notes.push({ say: 'farmMissing', goods: [...new Set(lines.flatMap((l) => l.feeds.filter((f) => f.short).map((f) => f.resource)))] });
  else if (farm.state !== 'running') notes.push({ say: farmNotes[farm.state] });
  if (farm.damaged && farm.state !== 'closed') notes.push({ say: 'farmDamaged' });
  const objects: RoomObject[] = deskObjects('farm', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  lines.forEach(({ food, state }, i) => objects.push({ id: 'line-' + food, kind: 'line', n: i + 1, food, state, action: { open: 'desk', desk: 'line', item: food } }));
  // The key that adds a food is there as long as the panel can use it.
  if (b.status === 'active' && b.condition?.repairDueAt == null)
    for (let i = lines.length; i < places; i++) objects.push({ id: 'free-' + (i + 1), kind: 'free', action: { open: 'desk', desk: 'add' } });
  for (const resource of new Set(lines.flatMap((l) => [...l.feeds.map((f) => f.resource), l.product.resource])))
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: held(resource), action: { open: 'stock', resource } });
  return { farm, objects, notes, crew, active: open && crew > 0, folk };
}

const refineryNotes = { works: 'refineryWorks', refit: 'refineryRefit', repair: 'refineryRepair', closed: 'refineryClosed', unstaffed: 'unstaffed', paused: 'refineryPaused', full: 'refineryStorageFull' } as const;
/** A crystal, silicon and fuel cells, and the bench where ship accessories are made. */
function refine(state: RoomState): Reading {
  const { planet: w } = state, { open, crew, folk } = onDuty(state), refinery = refineryFacts(state, open, crew), { feeds, product, bench } = refinery;
  const notes: RoomNote[] = [];
  if (refinery.state === 'missing') notes.push({ say: 'refinerySupply', goods: feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (refinery.state === 'closed' && state.building.condition?.abandoned) notes.push({ say: 'refineryAbandoned' });
  else if (refinery.state === 'works' && state.building.upgradeTo) notes.push({ say: 'refineryUpgrade' });
  else if (refinery.state !== 'running') notes.push({ say: refineryNotes[refinery.state] });
  if (refinery.damaged && !notes.length) notes.push({ say: 'refineryDamaged' });
  const objects = deskObjects('refinery', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // Accessories are ordered in the panel of a building in service only.
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  for (const { resource } of [...feeds, product])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { refinery: { ...refinery, outside: state.outside ?? { daylight: 1, fall: null } }, objects, notes, crew, active: open && crew > 0, folk };
}

const plantNotes = { works: 'cellsWorks', refit: 'cellsRefit', repair: 'cellsRepair', closed: 'cellsClosed', unstaffed: 'unstaffed', paused: 'cellsPaused', full: 'cellsFull' } as const;
/** One cause on the plate. A broken insulator remains visible alongside a stop. */
function plant(state: RoomState): Reading {
  const { planet: w, building: b } = state, { open, crew, folk } = onDuty(state), cells = fuelcellFacts(state, open, crew), { feeds, product, bench } = cells;
  const notes: RoomNote[] = [];
  if (cells.state === 'missing') notes.push({ say: 'cellsMissing', goods: feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (cells.state === 'works' && b.status === 'demolishing') notes.push({ say: 'cellsDismantling' });
  else if (cells.state === 'works' && b.upgradeTo != null) notes.push({ say: 'cellsUpgrade' });
  else if (cells.state === 'closed' && b.condition?.abandoned) notes.push({ say: 'cellsAbandoned' });
  else if (cells.state !== 'running') notes.push({ say: plantNotes[cells.state] });
  else if (cells.damaged) notes.push({ say: 'cellsDamaged' });
  const objects = deskObjects('fuelcell_plant', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  for (const { resource } of [...feeds, product])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { cells, objects, notes, crew, active: open && crew > 0, folk };
}

const smelterNotes = { works: 'smelterWorks', refit: 'smelterRefit', repair: 'smelterRepair', closed: 'closed', unstaffed: 'unstaffed', paused: 'smelterPaused', full: 'smelterFull' } as const;
/** A steel, or the stock that burns in its place. */
function smelter(state: RoomState): Reading {
  const { planet: w } = state, { open, crew, folk } = onDuty(state), facts = smelterFacts(state, open, crew), burns = facts.job === 'burn';
  const notes: RoomNote[] = [];
  if (facts.state === 'missing') notes.push({ say: burns ? 'smelterBurnMissing' : 'smelterMissing', goods: facts.feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (facts.state !== 'running') notes.push({ say: burns && facts.state === 'paused' ? 'smelterHeld' : smelterNotes[facts.state] });
  if (facts.damaged) notes.push({ say: 'smelterDamaged' });
  // The burner leads to its order: without one it opens nothing.
  const objects = deskObjects('smelter', open).filter((o) => (o.id !== 'desk-level' || canRise(state)) && (o.id !== 'desk-burner' || burns));
  for (const resource of [...facts.feeds.map((f) => f.resource), ...(facts.product ? [facts.product.resource] : [])])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { smelter: facts, objects, notes, crew, active: open && crew > 0, folk };
}

const workshopNotes = { works: 'workshopWorks', repair: 'workshopRepair', closed: 'closed', unstaffed: 'unstaffed', room: 'workshopRoom', suspended: 'workshopSuspended', queued: 'workshopQueued', idle: 'workshopIdle' } as const;
/** The couches of the Forged, the benches of the articles and the three goods of a chassis. */
function workshopHall(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), workshop = workshopFacts(state, open, crew), notes: RoomNote[] = [];
  if (workshop.state === 'missing') notes.push({ say: 'workshopMissing', goods: workshop.missing });
  else if (workshop.state !== 'running') notes.push({ say: workshopNotes[workshop.state] });
  if (workshop.damaged) notes.push({ say: 'workshopDamaged' });
  const objects = deskObjects('workshop', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // Both blocks of the panel close with the service.
  if (open) {
    workshop.couches.forEach(({ job, going }, i) => objects.push({ id: `couch-${i + 1}`, kind: 'couch', n: i + 1, job, going, action: { open: 'desk', desk: job === 'apart' ? 'recycle' : 'forged' } }));
    workshop.benches.forEach(({ item, going }, i, all) => objects.push({ id: `bench-${i + 1}`, kind: 'workbench', n: i + 1, item, going, more: i === all.length - 1 ? workshop.more : 0,
      action: { open: 'desk', desk: 'bench', ...(item && { item }) } }));
  }
  for (const { resource } of workshop.feeds)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, state.planet.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { workshop, objects, notes, crew, active: open && crew > 0, folk };
}

const clinicNotes = { works: 'clinicWorks', repair: 'clinicRepair', closed: 'closed', unstaffed: 'unstaffed', missing: 'clinicMissing', short: 'clinicShort' } as const;
/** The places of the ill, which lead to the statistics where their illness is, and the three medicines. */
function clinicHall(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), clinic = clinicFacts(state, open, crew), notes: RoomNote[] = [];
  if (clinic.state !== 'running') notes.push({ say: clinicNotes[clinic.state] });
  if (clinic.damaged) notes.push({ say: 'clinicDamaged' });
  const objects = deskObjects('clinic', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  if (open) for (const place of ['seats', 'consult', 'ward'] as const) objects.push({ id: 'care-' + place, kind: 'care', place, action: { open: 'people' } });
  for (const { resource } of clinic.shelves)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, state.planet.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { clinic, objects, notes, crew, active: open && crew > 0, folk };
}

const marketNotes = { works: 'marketWorks', repair: 'marketRepair', closed: 'closed', unstaffed: 'unstaffed', limit: 'marketLimit' } as const;
/** The counters, which lead to their slot, their pool or their sale, and the goods that they trade. */
function marketHall(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), market = marketFacts(state, open, crew, folk), notes: RoomNote[] = [];
  if (market.state === 'bare') notes.push({ say: 'marketBare', goods: [...new Set(market.counters.flatMap((c) => (c.kind === 'pair' && c.stop === 'bare' ? [c.get] : [])))] });
  else if (market.state !== 'running') notes.push({ say: marketNotes[market.state] });
  if (market.damaged) notes.push({ say: 'marketDamaged' });
  if (state.unread && !state.market && open) notes.push({ say: 'marketUnread' });
  const objects = deskObjects('market', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  market.counters.forEach((of, i) => objects.push({ id: `counter-${i + 1}`, kind: 'counter', n: i + 1, of,
    action: of.kind === 'sale' ? { open: 'sales' } : { open: 'desk', desk: of.kind === 'pool' ? 'pool' : 'slot', item: String(i) } }));
  for (const resource of new Set(market.counters.flatMap((c) => ('give' in c ? [c.give, c.get] : []))))
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, state.planet.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { market, objects, notes, crew, active: open && crew > 0, folk };
}
const labNotes = { works: 'labWorks', refit: 'labRefit', repair: 'labRepair', closed: 'closed', unstaffed: 'unstaffed', paused: 'labPaused', full: 'labFull' } as const;
/** Water, one ingredient and one medicine, and the bench where accessories are made. */
function labHall(state: RoomState): Reading {
  const { planet: w } = state, { open, crew, folk } = onDuty(state), lab = labFacts(state, open, crew), { feeds, product, bench } = lab;
  const notes: RoomNote[] = [];
  if (lab.state === 'missing') notes.push({ say: 'labMissing', goods: feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (lab.state !== 'running') notes.push({ say: labNotes[lab.state] });
  if (lab.damaged) notes.push({ say: 'labDamaged' });
  const objects = deskObjects('lab', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  for (const { resource } of [...feeds, product])
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { lab, objects, notes, crew, active: open && crew > 0, folk };
}
const telescopeNotes = { works: 'telescopeWorks', repair: 'telescopeRepair', closed: 'closed', unstaffed: 'unstaffed', short: 'telescopeShort' } as const;
/** The plotting table opens the chart, as the key of the panel does, and the bench its order. */
function observatory(state: RoomState): Reading {
  const { building: b } = state, { open, crew, folk } = onDuty(state), telescope = telescopeFacts(state, open, crew), notes: RoomNote[] = [];
  if (telescope.state !== 'running') notes.push({ say: telescopeNotes[telescope.state] });
  if (telescope.damaged) notes.push({ say: 'telescopeDamaged' });
  const objects = deskObjects('telescope', open).filter((o) => o.id !== 'desk-level' || canRise(state)), { bench } = telescope;
  // The panel has the key of the chart as long as the building is in service.
  if (b.status === 'active') objects.push({ id: 'table', kind: 'table', action: { open: 'chart' } });
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  return { telescope, objects, notes, crew, active: open && crew > 0, folk };
}
const obsNotes = { works: 'obsWorks', repair: 'obsRepair', closed: 'closed', unstaffed: 'unstaffed', short: 'obsShort' } as const;
/** The guidance table, which leads to the garrisons, and the bench of two ship accessories. */
function lookout(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), obs = obsFacts(state, open, crew), { bench } = obs, notes: RoomNote[] = [];
  if (obs.state !== 'running') notes.push({ say: obsNotes[obs.state] });
  if (obs.damaged) notes.push({ say: 'obsDamaged' });
  const objects = deskObjects('obs_station', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // The garrisons stay whatever becomes of the station, and so does their console.
  objects.push({ id: 'table', kind: 'guidance', garrisons: obs.posts.length, ships: obs.echoes.length, target: obs.target?.name ?? null, action: { open: 'defense' } });
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  return { obs, objects, notes, crew, active: open && crew > 0, folk };
}
const probeNotes = { works: 'probeWorks', repair: 'probeRepair', closed: 'closed', unstaffed: 'unstaffed', paused: 'probePaused', allowance: 'probeAllowance' } as const;
/** The cradle leads to the chart, where a probe is ordered. Each probe over this world has its own place, then its own ship. */
function preparation(state: RoomState): Reading {
  const { building: b, planet: w } = state, { open, crew, folk } = onDuty(state), probe = probeFacts(state, open, crew), { bench } = probe, notes: RoomNote[] = [];
  if (probe.state === 'missing') notes.push({ say: 'probeMissing', goods: probe.feeds.filter((f) => f.short).map((f) => f.resource) });
  else if (probe.state !== 'running') notes.push({ say: probeNotes[probe.state] });
  if (probe.damaged) notes.push({ say: 'probeDamaged' });
  const objects = deskObjects('probe_pad', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // The panel has the starts of the day, and the key of the chart, as long as the building is in service.
  if (b.status === 'active' && w.probes) {
    objects.push({ id: 'cradle', kind: 'cradle', grade: probe.grade, action: { open: 'chart' } });
    objects.push({ id: 'starts', kind: 'starts', left: probe.starts.left, action: { open: 'desk', desk: 'probes' } });
  }
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  for (const ship of probesHere(state.craft).slice(0, RACK_PLACES)) objects.push({ id: 'probe-' + ship.id, kind: 'probe', ship, level: kindOf(ship.probeLevel), action: { open: 'ship', ship } });
  if (probe.waiting > RACK_PLACES) objects.push({ id: 'rack', kind: 'rack', count: probe.waiting, action: { open: 'chart' } });
  for (const { resource } of probe.feeds)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, w.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { probe, objects, notes, crew, active: open && crew > 0, folk };
}

/** The plate names the piece: a line without an order needs no sentence, and the article store has its own. */
const foundryNotes = { works: 'foundryWorks', upgrade: 'foundryUpgrade', repair: 'foundryRepair', abandoned: 'foundryAbandoned', closed: 'closed', unstaffed: 'unstaffed', paused: 'foundryPaused', suspended: 'foundrySuspended', queued: 'foundryQueued', delivery: 'foundryDelivery' } as const;
/** Only link to controls mounted by BuildingPanel and WorksBlock. */
function castingHall(state: RoomState): Reading {
  const { building: b, planet } = state, { open, crew, folk } = onDuty(state);
  const foundry = foundryFacts(state, open, crew), notes: RoomNote[] = [];
  if (foundry.state === 'missing') notes.push({ say: 'foundryMissing', goods: foundry.missing });
  else if (foundry.state !== 'running' && foundry.state !== 'idle' && foundry.state !== 'full') notes.push({ say: foundryNotes[foundry.state] });
  if (foundry.damaged) notes.push({ say: 'foundryDamaged' });
  if (foundry.short && foundry.state === 'running') notes.push({ say: 'foundryShort' });
  if (foundry.full) notes.push({ say: foundry.waiting ? 'foundrySpace' : 'foundryFull' });
  const active = b.status === 'active';
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing'
    || (!active && b.completesAt) || planet.orders?.some(o => o.subject?.hostId === b.id);
  const objects = deskObjects('weapon_foundry', true).filter(o => {
    if (o.kind !== 'desk') return false;
    switch (o.desk) {
      case 'works': return !!works;
      case 'level': return open && canRise(state);
      case 'integrity': return !!b.condition;
      case 'shift': return active;
      default: return true;
    }
  });
  if (active) for (const { key: item } of patterns)
    objects.push({ id: 'pattern-' + item, kind: 'pattern', item, action: { open: 'desk', desk: 'bench', item } });
  for (const { resource, amount } of foundry.feeds)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount, action: { open: 'stock', resource } });
  return { foundry, objects, notes, crew, active: open && crew > 0, folk };
}

const yardNotes = { works: 'yardWorks', repair: 'yardRepair', refit: 'yardRefit', closed: 'closed', unstaffed: 'unstaffed', paused: 'yardPaused', suspended: 'yardSuspended', queued: 'yardQueued', delivery: 'yardDelivery', idle: 'yardIdle' } as const;
/** The slip with the hull of the order, the goods of a hull, the engine that the yard is set to and the bench of the accessories. */
function yardSlip(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), yard = yardFacts(state, open, crew), { bench } = yard, notes: RoomNote[] = [];
  if (yard.state === 'missing') notes.push({ say: 'yardMissing', goods: yard.missing });
  else if (yard.state !== 'running') notes.push({ say: yardNotes[yard.state] });
  if (yard.damaged) notes.push({ say: 'yardDamaged' });
  const objects = deskObjects('shipyard', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // The orders of the panel close with the service.
  if (open) {
    objects.push({ id: 'slip', kind: 'slip', hull: yard.hull, action: { open: 'desk', desk: 'slip' } });
    objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  }
  for (const { resource } of yard.feeds)
    objects.push({ id: 'bulk-' + resource, kind: 'bulk', resource, amount: Math.max(0, state.planet.stock?.[resource]?.amount ?? 0), action: { open: 'stock', resource } });
  return { yard, objects, notes, crew, active: open && crew > 0, folk };
}

/** One reading per building key. A further building adds a line here and one in `rooms.ts`. */
const researchNotes = { works: 'researchWorks', repair: 'researchRepair', closed: 'closed', unstaffed: 'unstaffed', short: 'researchShort' } as const;
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
function studyHall(state: RoomState): Reading {
  const { open, crew, folk } = onDuty(state), research = researchFacts(state, open, crew), { bench } = research, notes: RoomNote[] = [];
  if (research.state !== 'running') notes.push({ say: researchNotes[research.state] });
  if (research.damaged) notes.push({ say: 'researchDamaged' });
  const objects = deskObjects('research_center', open).filter((o) => o.id !== 'desk-level' || canRise(state));
  // The technologies are those of the world: their key stays in the world bar whatever becomes of the center.
  objects.push({ id: 'table', kind: 'study', action: { open: 'tech' } });
  if (open) objects.push({ id: 'bench', kind: 'bench', item: bench?.item ?? null, making: !!bench?.making, action: { open: 'desk', desk: 'bench', item: bench?.item } });
  return { research, objects, notes, crew, active: open && crew > 0, folk };
}

/** The switch and the level remain in their own panel. Works take the
 * place of the level, and the guard opens the inspection of a break. */
function solarField(state: RoomState) {
  const { building: b } = state, solar = solarFacts(state);
  const objects = deskObjects('solar_field', true).filter(o => {
    switch (o.id) {
      case 'desk-power': return solar.meter;
      case 'desk-guard': return (b.condition?.repairOre ?? 0) > 0;
      case 'desk-stand': return solar.works;
      case 'desk-level': return !solar.works && b.status === 'active' && !b.condition?.repairDueAt && canRise(state);
      default: return false;
    }
  });
  return { solar, objects, notes: [], crew: 0 };
}

type Reading = Pick<RoomPlan, 'objects' | 'notes' | 'storage'> & Partial<Pick<RoomPlan, 'active' | 'crew' | 'folk' | 'water' | 'homes' | 'mine' | 'crystal' | 'farm' | 'refinery' | 'smelter' | 'cells' | 'workshop' | 'clinic' | 'market' | 'lab' | 'telescope' | 'obs' | 'research' | 'probe' | 'yard' | 'foundry' | 'solar'>>;
const readings: Record<RoomKey, (state: RoomState) => Reading> = { spaceport: port, warehouse, depot, waterworks, residential,
  mine, farm: farmhouse,
  refinery: refine, smelter,
  crystal_extractor: extractor,
  fuelcell_plant: plant,
  workshop: workshopHall,
  clinic: clinicHall,
  market: marketHall,
  lab: labHall,
  telescope: observatory,
  obs_station: lookout,
  research_center: studyHall,
  probe_pad: preparation,
  shipyard: yardSlip,
  weapon_foundry: castingHall,
  solar_field: solarField,
};
export function roomPlan(state: RoomState): RoomPlan {
  const { building, planet } = state,
    key = building.key as RoomKey;
  const reading = readings[key](state);
  return {
    id: building.id,
    key,
    level: building.level,
    ...reading,
    outputShare: serviceLevel(building, planet).share,
    active: reading.active ?? building.status === 'active',
    crew: reading.crew ?? crewCount(building),
    folk: reading.folk ?? folkOf(planet.peoples?.counts),
    climate: planet.climate ?? 'temperate',
  };
}
