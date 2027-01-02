/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** How much of its level each building gives now, and what holds it back first.
 * Every input is a figure of the server; the rules are those shared with it. */
import {
  BUILDINGS, crewNeeded, WORKSHOP_CHASSIS_PER_DAY, GENERATOR_CELLS, GENERIC_MINE, industryEfficiency, isGenerator, isService, jobsOptimal, recommendedCrew,
  runsAlone, SERVICE_EFFECTS, settleShift, standbyShare, type StandbyLack, teamMix, teamWork, TRACE_MINING_T_PER_DAY, type BuildingKey, type ResourceId,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { workingOnForged } from '../scenes/three/architecture/workshopJob';
import { yardService } from '../scenes/three/architecture/yardOrders';
import { censusOf } from './colonyCensus';

/** The kinds of employers, in the order of the Industry and Work tabs. */
export const EMPLOYERS = ['extraction', 'food', 'industry', 'energy', 'services', 'defense'] as const;
export type Employer = (typeof EMPLOYERS)[number];
export const EMPLOYER_OF: Record<BuildingKey, Employer> = {
  mine: 'extraction',
  farm: 'food', waterworks: 'food',
  smelter: 'industry', refinery: 'industry', crystal_extractor: 'industry', fuelcell_plant: 'industry', lab: 'industry',
  solar_field: 'energy', wind_turbine: 'energy',
  military_district: 'defense', weapon_foundry: 'defense',
  telescope: 'services', probe_pad: 'services', depot: 'services', warehouse: 'services', spaceport: 'services', workshop: 'services',
  market: 'services', residential: 'services', clinic: 'services', obs_station: 'services', shipyard: 'services',
  research_center: 'services', diplomatic_district: 'services', casino: 'services', commerce_district: 'services', faction_hq: 'services',
  stargate_yard: 'services', terraformer: 'services', artificial_planet_yard: 'services', artificial_land: 'services',
};

export type Hold = 'crew' | 'rate' | 'paused' | 'slowing' | 'full' | 'energy' | 'damage' | 'repair' | 'weather' | 'deposit' | `input:${string}`;
export interface ServiceLevel { /** 0 to 1. */ share: number; hold: Hold | null }

type World = Pick<PlanetDetail, 'buildings'>
  & Partial<Pick<PlanetDetail, 'population' | 'demographics' | 'peoples' | 'ageForecast'
    | 'orders' | 'machining' | 'serverNowMs' | 'hibernation' | 'natalEngine' | 'planetEfficiency' | 'shift' | 'power' | 'deposits' | 'governance' | 'land'>>;

/** A first construction has nothing to give yet: its own watch follows it. */
export const isSite = (b: Pick<PlanetBuilding, 'status' | 'upgradeTo'>) => b.status === 'constructing' && !b.upgradeTo;

/** Share of the posted hands that really work: pupils and Forged on standby are away. */
export function handsAtWork(world: World): number {
  const posted = world.buildings.reduce((sum, b) => sum + (b.status === 'active' && !runsAlone(b.key, b.recipe) ? b.workforce : 0), 0);
  return posted > 0 ? Math.max(0, Math.min(1, (world.demographics?.onShift ?? posted) / posted)) : 1;
}

/** Only the loss beyond the class and the census ceiling belongs to standby.
 * The free adults cover sleeping posts first. The same share applies to every
 * active building. A supply is read from the shift, never from a future alarm. */
export function crewShares(world: World) {
  const hands = handsAtWork(world);
  const forged = world.peoples?.forged;
  const awake = forged?.awakeShare ?? 1;
  if (hands === 1 || awake === 1 || !world.peoples) return { hands, standby: 0, lacks: [] };
  const shift = world.shift;
  const assigned = shift?.assigned ?? world.buildings.reduce((n, b) => n + (runsAlone(b.key, b.recipe) ? 0 : b.workforce), 0);
  const residents = censusOf({ ...world, peoples: world.peoples });
  const adults = shift?.actives ?? residents.human.actives + residents.vess.actives + residents.forged.actives;
  const pupils = shift?.attending ?? Object.values(world.peoples.trades?.training ?? {}).reduce((sum, n) => sum + n, 0);
  const available = adults - residents.forged.actives * (1 - awake);
  const absent = assigned > available
    ? standbyShare(assigned, Math.min(adults, assigned - pupils), hands) : 0;
  const standby = absent > 1e-9 ? absent : 0;
  // Every service reports the same current supplies. Worlds without one
  // carry the full shift as well, including arrivals at an empty store.
  const service = world.buildings.find(b => b.service?.lacks?.length)?.service;
  const lacks: StandbyLack[] = !standby ? [] : service?.lacks ?? (shift ? settleShift(shift).lacks
    : forged?.shortages?.flatMap(({ now, supply }) => !now || supply === 'parts' ? [] : [supply === 'cells' ? 'fuel_cells' : 'water']) ?? []);
  return { hands, standby, lacks };
}

/** The crew that brings a building to its best, the same as in its panel.
 * Null: the number of workers changes nothing there. */
export function bestCrew(b: Pick<PlanetBuilding, 'key' | 'level' | 'workforceOptimal' | 'recipe'>, population?: number): number | null {
  if (runsAlone(b.key, b.recipe) || (isService(b.key) && SERVICE_EFFECTS[b.key] === 'none')) return null;
  if (population !== undefined && isService(b.key) && SERVICE_EFFECTS[b.key] !== 'clock') return crewNeeded(b.key, b.level as 1 | 2 | 3, population);
  const best = population !== undefined && b.key === 'mine' && b.level === GENERIC_MINE.level
    ? jobsOptimal(b.key, GENERIC_MINE.level, population, b.recipe) : b.workforceOptimal;
  return recommendedCrew(best);
}

/** What the building would make a day with its best crew, used to work
 * together and at full rate. */
function fullOutput(b: PlanetBuilding, world: World): number {
  const seam = b.recipe?.startsWith('extract:') ? b.recipe.slice('extract:'.length) : null;
  if (seam && !world.deposits?.some((d) => d.resource === seam)) return TRACE_MINING_T_PER_DAY;
  const post = world.shift?.posts?.find((p) => p.buildingId === b.id);
  const base = post?.baseBatchesPerDay ?? BUILDINGS[b.key].batchesPerDayByLevel?.[b.level - 1] ?? 0;
  const { peoples } = world;
  const mix = peoples ? teamMix(censusOf({ ...world, peoples }), peoples.forged.awakeShare ?? 1) : { forged: 0, vess: 0 };
  const crew = b.workforceOptimal > 0 ? industryEfficiency((bestCrew(b, world.population) ?? 0) / b.workforceOptimal) : 0;
  return base * (1 + (post?.postBonus ?? 0)) * crew * (world.shift?.world?.planetMultiplier ?? world.governance?.g ?? 1)
    * teamWork(mix, Infinity, 1).output;
}

const HELD: Record<string, Hold> = { no_team: 'crew', understaffed: 'crew', paused: 'paused', stopped: 'paused',
  storage_brake: 'slowing', storage_full: 'full', deposit_dry: 'deposit' };

/** A previous world reading can still carry a crew notice when the conversion ends. */
export function siteLimit(b: Pick<PlanetBuilding, 'key' | 'recipe' | 'limiting'>) {
  return runsAlone(b.key, b.recipe) && (b.limiting === 'no_team' || b.limiting === 'understaffed') ? null : b.limiting;
}

/** The goods a building waits for. */
export const missingInputs = (b: Pick<PlanetBuilding, 'limiting' | 'lines'>): ResourceId[] =>
  [...new Set([b.limiting, ...(b.lines?.map((line) => line.limiting) ?? [])]
    .flatMap((limit) => (limit?.startsWith('input:') ? [limit.slice('input:'.length) as ResourceId] : [])))];

export function serviceLevel(b: PlanetBuilding, world: World, team = crewShares(world)): ServiceLevel {
  const level = (share: number, hold: Hold | null): ServiceLevel =>
    share > 1 - 1e-6 ? { share: 1, hold: null } : { share: Math.max(0, share), hold };
  if (b.condition?.abandoned || b.condition?.hp === 0) return level(0, 'damage');
  // The mark of its state already says why it stands still.
  if (b.status !== 'active') return { share: 0, hold: null };
  if (b.key === 'artificial_land') return level(world.land?.powered === false ? 0 : 1, 'energy');
  if (isGenerator(b.key)) {
    const reading = world.power?.sites.find((site) => site.buildingId === b.id)?.reading;
    if (!reading) return level(1, 'weather');
    const { stop } = reading.reasons;
    return level(reading.now / GENERATOR_CELLS[b.level - 1]!,
      stop === 'paused' ? 'paused' : stop === 'storage_full' ? 'full' : stop === 'stopped' || stop === 'sealed' ? 'damage' : 'weather');
  }
  if (b.recipe === GENERIC_MINE.recipe) {
    if (b.condition?.repairDueAt != null) return level(0, 'repair');
    const limit = siteLimit(b);
    const hold = limit && HELD[limit];
    return level((b.effBatchesPerDay ?? 0) / GENERIC_MINE.totalPerDay, hold || (b.runPct === 0 ? 'paused' : 'rate'));
  }
  const missing = b.workforce > 0 && (team.standby > 0 ? team.lacks[0]
    : !world.shift && b.service?.standby ? b.service.lacks[0] : undefined);
  const crewHold: Hold = missing ? `input:${missing}` : 'crew';
  if (b.burn) return level(b.burn.pace, b.limiting === 'paused' ? 'paused' : crewHold);
  if (b.key === 'workshop') {
    const shop = world.peoples?.workshop;
    if (b.condition?.repairDueAt != null) return level(0, 'repair');
    if (!b.workforce || b.service?.present === 0 || world.hibernation?.mode === 'sealed') return level(0, crewHold);
    if (shop && workingOnForged(world)) return level(shop.capacity / WORKSHOP_CHASSIS_PER_DAY[b.level - 1]!, crewHold);
    const making = world.machining?.some(o => o.hostId === b.id && o.kind === 'item' && o.status === 'running');
    if (making) return level(b.service?.articleRate ?? b.service?.rate ?? 0, crewHold);
    const stop = shop?.hold;
    return level(0, stop && stop !== 'room' && stop !== 'workshop' ? `input:${stop}` : null);
  }
  if (b.key === 'shipyard') {
    const { load, stop, good } = yardService(b, world);
    if (load || stop === 'crew') return level(load, crewHold);
    if (good) return level(0, `input:${good}`);
    return level(0, stop === 'paused' || stop === 'suspended' ? 'paused' : stop === 'full' ? 'full' : null);
  }
  if (b.effBatchesPerDay == null) {
    return level(b.service?.rate ?? 1, crewHold);
  }
  const full = fullOutput(b, world);
  // The server gives hundredths of a batch: half of one is no loss.
  const share = full - b.effBatchesPerDay <= 0.005 + 1e-9 ? 1 : b.effBatchesPerDay / full;
  const held = b.limiting && (b.limiting.startsWith('input:') ? b.limiting as Hold : HELD[b.limiting]);
  const run = b.runPct / 100, crew = industryEfficiency(b.workforceU ?? 0);
  const cause = held || (run < crew ? 'rate' : 'crew');
  return level(share, cause === 'crew' ? crewHold : cause);
}
