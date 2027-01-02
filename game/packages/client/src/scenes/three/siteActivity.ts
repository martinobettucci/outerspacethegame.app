/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
import { ARTIFICIAL_LAND, BUILDINGS, GENERIC_MINE, isGenerator, type MachiningOrder } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import type { Point, Site } from './streetTypes';
import type { BerthPlan } from '../berthPlan';
import { flightService, isFlight, type FlightReading } from './architecture/flightService';
import { isCivic, civicWork, type CivicReading, type CivicWorld } from './architecture/civicWork';
import { isYard, yardOrders, type YardReading, type YardWorld } from './architecture/yardOrders';
import { isTradeService } from '../../tradeSites';
import { isStore } from './architecture/stockReadings';
import { workshopJob, type ShopWorld } from './architecture/workshopJob';
import { driveDemand, hasDrive, unit } from './architecture/buildingDrive';

// A conversion keeps the old concession until it is paid, but the
// survey, inspection and motion already belong to the new plant.
export function plantRecipe(site: Pick<PlanetBuilding, 'key' | 'recipe' | 'works'>) {
  return site.key === 'mine' && site.works?.kind === 'generic' ? GENERIC_MINE.recipe : site.recipe;
}

// The panel and the radar use the same picture if the camera is offline.
export function sitePicture(site: Pick<PlanetBuilding, 'key' | 'level' | 'recipe' | 'works'>) {
  const recipe = plantRecipe(site);
  const well = site.key === 'mine' && recipe?.match(/^extract:(oxygen|hydrogen|deuterium)$/);
  const design = recipe === GENERIC_MINE.recipe ? 'generic-mine' : well ? 'well-' + well[1] : 'building-' + site.key;
  return '/generated/models/' + design + '-' + Math.min(3, site.level) + '.webp';
}

type Telemetry = Pick<
  PlanetDetail,
  'power' | 'population' | 'planetEfficiency' | 'popCap' | 'machining' | 'buildings'|'hibernation'|'shift'
> & Partial<Pick<PlanetDetail, 'land' | 'probes' | 'stock'>> & ShopWorld & YardWorld & CivicWorld;

/** Authority comes from the current colony reading. Both a job and its
 * material line may be working, but an unpaid site never animates. */
export function siteActivity(b: PlanetBuilding, planet: Telemetry, plan?: BerthPlan):
    Pick<Site, 'load' | 'use'> & { flight?: FlightReading; yard?: YardReading; civic?: CivicReading } {
  const works = b.status === 'constructing' || b.status === 'demolishing';
  if (b.key === ARTIFICIAL_LAND && works) {
    const running = b.works ? b.works.state === 'running' : b.completesAt !== null;
    const staffed = planet.population > 0 && planet.hibernation?.mode !== 'sealed';
    return { use: 'works', load: running && staffed ? 1 : 0, civic: civicWork(b, planet) };
  }
  if (isCivic(b.key) && !works) {
    const civic = civicWork(b, planet);
    return { use: 'service', load: civic.load, civic };
  }
  if (isYard(b.key) && b.status !== 'constructing' && b.status !== 'demolishing') {
    const yard = yardOrders(b, planet);
    return { use: 'industry', load: yard.load, yard };
  }
  // A retool has a deadline but no construction crew, welding or traffic.
  if (b.status === 'retooling') return { use: 'industry', load: 0 };
  if(planet.hibernation?.mode==='sealed')return {load:0,use:b.status==='active'?'service':'works'};
  // An artificial plot in the dark: its building waits, whole and silent.
  if (b.status === 'unpowered') return { use: 'service', load: 0 };
  const running = (o: MachiningOrder) => o.status === 'running';
  const work = planet.machining ?? [];
  const labour = b.workforceU ?? (b.workforceOptimal > 0 ? b.workforce / b.workforceOptimal : 1);
  const staffing = planet.population > 0 ? unit(labour) : 0;
  if (b.status !== 'active') {
    // Works that wait for a good stand still, crane and people included.
    const moving = b.works ? b.works.state === 'running' : b.completesAt !== null;
    return { use: 'works', load: moving && planet.population > 0 ? 1 : 0 };
  }
  if (isFlight(b.key)) {
    const flight = flightService(b, planet, plan);
    return { use: 'service', load: flight.load, flight };
  }
  // A paid job keeps its clock but cannot power an empty production line.
  if (b.limiting === 'no_team' && b.recipe !== GENERIC_MINE.recipe && !isTradeService(b.key)) return { use: 'industry', load: 0 };
  const driven = driveDemand(b, staffing, planet.population > 0 || b.recipe === GENERIC_MINE.recipe,
    planet.population / Math.max(1, planet.popCap), planet.shift,
    b.key === 'workshop' ? workshopJob(b.id, planet) : undefined);
  if (b.key === 'residential') return { use: 'residential', load: driven ?? 0 };
  if (isStore(b.key) || isTradeService(b.key)) return { use: 'service', load: driven ?? 0 };
  if (driven !== undefined) return { use: 'industry', load: driven };
  if (isGenerator(b.key)) {
    const current = planet.power?.sites.find(site => site.buildingId === b.id);
    const off = b.runPct === 0 || b.condition?.hp === 0 || b.condition?.abandoned || b.condition?.repairDueAt != null;
    return { use: 'service', load: !off && current && !current.stop ? current.reading.reasons.factor : 0 };
  }
  const machining = work.some((o) => running(o) && (o.hostId === b.id || o.factoryId === b.id));
  const baseline = BUILDINGS[b.key].batchesPerDayByLevel?.[b.level - 1];
  if (baseline || b.recipe || machining) {
    const throughput = unit((b.effBatchesPerDay ?? 0) / (baseline ?? 1));
    return {
      use: 'industry',
      load:
        planet.population <= 0
          ? 0
          : Math.max(machining ? 1 : 0, b.runPct > 0 ? Math.sqrt(throughput) : 0),
    };
  }
  return { use: 'service', load: unit(staffing * unit(planet.planetEfficiency)) };
}

export function inhabitedLots(planet: Telemetry, layout: readonly Point[]): Site[] {
  const sites: Site[] = [];
  for (const b of planet.buildings) {
    if (b.tileIndex === null) continue;
    // The automatic sites have construction traffic but no daily shift.
    if (isGenerator(b.key) && b.status === 'active') continue;
    const plot = layout[b.tileIndex];
    if (!plot) continue;
    const { use, load } = siteActivity(b, planet);
    // Resolve traffic at eighths of capacity. Avoid restarting every stream
    // because of the fractional change of a single worker between two polls.
    sites.push({
      ...plot,
      id: b.tileIndex,
      ...(hasDrive(b.key) ? { drawOff: true } : {}),
      use,
      load: load > 0 ? Math.max(0.125, Math.round(load * 8) / 8) : 0,
    });
  }
  return sites.sort((a, b) => a.id - b.id);
}
