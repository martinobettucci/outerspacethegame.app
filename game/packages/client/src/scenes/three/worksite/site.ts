/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
/** @spec docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { ARTIFICIAL_LAND, GENERIC_MINE, isGenerator, type BuildingKey, type PowerSiteSummary } from '@atg/shared';
import { flightTools } from '../../../i18n/flightTools';
import { civicMachines } from '../../../i18n/civicTools';
import { yardMachines } from '../../../i18n/yardTools';
import { tradeMachines } from '../../../i18n/tradeTools';
import { tradeMechanisms } from '../../../tradeSites';
import { unattended } from '../architecture/tradeCrew';
import { factoryTools } from '../../../i18n/factoryTools';
import { serviceTools } from '../../../i18n/serviceTools';
import { productionTools } from '../../../i18n/productionTools';
import { waterPlant } from '../../../i18n/waterPlant';
import { powerMachines } from '../../../i18n/powerLabels';
import type { PlanetBuilding, PlanetDetail } from '../../../api';
import { colonyGrid } from '../planetRelief';
import { quayPlots } from '../quay';
import { cropPlan, cropsOf } from '../crops';
import { mineWords } from '../../../i18n/genericMine';
import type { ColonyCraft } from '../../colonyCraft';
import { civicLevel, keptDeck, type CivicReading } from '../architecture/civicWork';
import type { YardReading } from '../architecture/yardOrders';
import type { FlightReading } from '../architecture/flightService';
import { hasDrive, type BuildingDrives } from '../architecture/buildingDrive';
import { plantRecipe, siteActivity } from '../siteActivity';
import { shopStop, type ShopStop } from '../architecture/workshopJob';
import { siteProgress } from '../works/progress';

export const mechanismLabels = {
  traceSeparator: [mineWords.en.separator, mineWords.fr.separator],
  pitHoist: [productionTools.en.pit, productionTools.fr.pit],
  castHouse: [factoryTools.en.smelter, factoryTools.fr.smelter],
  crystalStills: [factoryTools.en.refinery, factoryTools.fr.refinery],
  gemBench: [factoryTools.en.extractor, factoryTools.fr.extractor],
  coreHall: [factoryTools.en.cells, factoryTools.fr.cells],
  repairBay: [factoryTools.en.workshop, factoryTools.fr.workshop],
  glassOrchard: [productionTools.en.farm, productionTools.fr.farm],
  groundHandler: [flightTools.en.terminal, flightTools.fr.terminal],
  sweepArray: [flightTools.en.receiver, flightTools.fr.receiver],
  supplySilo: [serviceTools.en.bulk, serviceTools.fr.bulk],
  homeStation: [serviceTools.en.homes, serviceTools.fr.homes],
  itemStation: [serviceTools.en.store, serviceTools.fr.store],
  waterStation: [waterPlant.en.machine, waterPlant.fr.machine],
  ...powerMachines,
  ...tradeMachines,
  ...yardMachines,
  ...civicMachines,
  probeDispatch: [flightTools.en.bench, flightTools.fr.bench],
  aimTable: [flightTools.en.bearing, flightTools.fr.bearing],
  ionWell: [productionTools.en.well, productionTools.fr.well],
} as const;
export type Mechanism = keyof typeof mechanismLabels;
export const mechanisms = {
  residential: 'homeStation',
  smelter: 'castHouse',
  obs_station: 'aimTable',
  farm: 'glassOrchard',
  spaceport: 'groundHandler',
  ...tradeMechanisms,
  waterworks: 'waterStation',
  refinery: 'crystalStills',
  depot: 'supplySilo',
  shipyard: 'keelLine',
  stargate_yard: 'arcLine',
  military_district: 'provingLine',
  weapon_foundry: 'gaugeLine',
  diplomatic_district: 'hailDesk',
  mine: 'pitHoist',
  crystal_extractor: 'gemBench',
  warehouse: 'itemStation',
  probe_pad: 'probeDispatch',
  terraformer: 'airChamber',
  workshop: 'repairBay',
  fuelcell_plant: 'coreHall',
  faction_hq: 'charterTable',
  casino: 'feeEngine',
  telescope: 'sweepArray',
  solar_field: 'sunTracker',
  wind_turbine: 'windRotor',
  artificial_planet_yard: 'habitatBerth',
  artificial_land: 'landStation',
} as const satisfies Record<BuildingKey, Mechanism>;

export function mechanismFor(site: Pick<PlanetBuilding, 'key' | 'recipe' | 'works'>): Mechanism {
  if (site.key === 'mine' && plantRecipe(site) === GENERIC_MINE.recipe) return 'traceSeparator';
  if (site.key === 'mine' && /^extract:(hydrogen|oxygen|deuterium)$/.test(site.recipe ?? ''))
    return 'ionWell';
  return mechanisms[site.key];
}

export interface SiteReading {
  worldId?: string;
  plot?: { x: number; z: number };
  drives?: BuildingDrives;
  name: string;
  climate: PlanetDetail['climate'];
  orbital: boolean;
  building: PlanetBuilding;
  power?: PowerSiteSummary;
  load: number;
  flight?: FlightReading;
  yard?: YardReading;
  civic?: CivicReading;
  craft?: ColonyCraft;
  works?: number;
  /** Why a workshop holds nothing. */
  idle?: ShopStop | null;
  staffed: boolean;
  unattended?: boolean;
  frozenAt: number | null;
  scale: number;
}

export function productionMotion(b: PlanetBuilding, level: number) {
  if (
    b.status !== 'active' ||
    b.condition?.abandoned ||
    b.condition?.repairDueAt != null ||
    b.condition?.hp === 0 ||
    !Number.isFinite(level)
  )
    return 0;
  return Math.min(Math.max(level, 0), 1);
}

function plotOf(world: PlanetDetail, index: number | null) {
  if (index === null) return undefined;
  const grid = colonyGrid(world.tiles);
  return index < world.tiles ? grid.sites[index] : quayPlots(grid)[index - world.tiles];
}

export function readWorksite(world: PlanetDetail, b: PlanetBuilding, scale: number, drives?: BuildingDrives, craft?: ColonyCraft | null): SiteReading {
  const lock = world.hibernation;
  const activity = siteActivity(b, world, craft?.plan);
  const { civic } = activity;
  const frozenAt = lock?.mode === 'sealed' ? (lock.sealedMs ?? lock.dueMs) : null;
  return {
    name: world.name,
    worldId: world.id,
    plot: plotOf(world, b.tileIndex),
    drives,
    civic,
    flight: activity.flight,
    yard: activity.yard,
    craft: b.key === 'spaceport' ? craft ?? undefined : undefined,
    climate: world.climate,
    orbital: !!world.civil?.artificial,
    building: b,
    power: world.power?.sites.find(site => site.buildingId === b.id),
    load: civic?.load ?? productionMotion(b, activity.load),
    ...(b.key === 'workshop' ? { idle: shopStop(b.id, world) } : {}),
    ...(activity.use === 'works' ? { works: activity.load } : {}),
    ...(unattended(b, world.shift) ? { unattended: true } : {}),
    // The machinery can run even when the census has no active worker.
    staffed: (world.population > 0 || b.recipe === GENERIC_MINE.recipe && activity.load > 0) && frozenAt === null,
    frozenAt,
    scale,
  };
}

/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
export function progressOf({ building, frozenAt }: SiteReading, nowMs: number) {
  return siteProgress(building, {
    hibernation: frozenAt === null ? undefined : { mode: 'sealed', orderedMs: 0, dueMs: frozenAt, sealedMs: frozenAt, calendar: { total: 0, nextMs: null, groups: [] } },
  }, nowMs);
}

// A change in the live throughput should advance the same mechanism,
// not replace its geometry or recenter the pilot's camera. Works that turn a
// page, end or begin change the building on its plot and nothing around it.
export function siteSignature({ building: b, climate, orbital }: SiteReading) {
  return JSON.stringify([b.id, b.key, isGenerator(b.key) || hasDrive(b.key) || b.key === ARTIFICIAL_LAND ? civicLevel(b) : null, plantRecipe(b), climate, orbital, cropsOf(b)?.map((crop) => crop.food)]);
}
/** The machine of the yard is large equipment: it comes at the semi-finished
 * stage of the first works and leaves with the same stage of a demolition. */
export function equipped(site: SiteReading, nowMs: number) {
  const { stage, goal } = progressOf(site, nowMs);
  return keptDeck(site.building) || goal !== null || stage === 'semi' || stage === 'finished';
}
/** What the building itself shows. */
export function houseSignature(site: SiteReading, nowMs: number) {
  const { building: b, frozenAt, staffed, load } = site, { stage, goal } = progressOf(site, nowMs);
  return JSON.stringify([b.level, b.status, stage, goal, site.works, b.works?.state === 'suspended', b.condition?.revision, b.condition?.repairDueAt, frozenAt, staffed, isGenerator(b.key) || hasDrive(b.key) || load > 0, cropPlan(cropsOf(b))]);
}
