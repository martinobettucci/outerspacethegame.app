/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206 */
/** @spec docs/BACKLOG.md#O1-108 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** Who works on a world, where, and who will: the figures of the Work tab. */
import { FORECAST_DAYS, forgedParts, headcount, PEOPLES, runsAlone, teamMix, type People } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { censusOf } from './colonyCensus';
import { apportion } from './resourceReading';
import { bestCrew, EMPLOYER_OF, EMPLOYERS, crewShares, type Employer } from './serviceLevel';

/** Only running crews count. Waiting hands stay on site and nobody measures them. */
export function hasBuildingShift(d: PlanetDetail['demographics']) {
  if (d.onShift !== undefined) return d.onShift > 0;
  return d.employedActives > (d.onWorks ?? 0) - (d.waitingOnWorks ?? 0);
}

/** Rounded together, so that the parts add up on the screen. Small worlds count finer. */
export function roundedParts<K extends string>(parts: Record<K, number>, unit?: number): Record<K, number> {
  const keys = Object.keys(parts) as K[], all = keys.reduce((sum, key) => sum + parts[key], 0);
  unit ??= all < 10 ? 1000 : all < 100 ? 10 : 1;
  const steps = apportion(keys.map((key) => parts[key]), 1 / unit);
  return Object.fromEntries(keys.map((key, i) => [key, steps[i]! / unit])) as Record<K, number>;
}

/** Every adult of the world and every Forged in service, once. */
export function adultParts(planet: Pick<PlanetDetail, 'demographics' | 'worksStore' | 'peoples' | 'ageForecast'>) {
  const { demographics: d, peoples } = planet, census = censusOf(planet);
  // The pyramid counts whole workers. The census is exact, or a small world shows spare hands it lacks.
  const adults = PEOPLES.reduce((sum, who) => sum + census[who].actives, 0);
  const works = d.onWorks ?? 0, running = Math.max(0, works - (d.waitingOnWorks ?? 0));
  const posts = Math.max(0, d.onShift ?? d.employedActives - running);
  const rest = Math.max(0, adults - posts - works);
  const { awakeShare, standby: asleep } = peoples.forged, forged = census.forged.actives;
  const standby = Math.min(rest, awakeShare == null ? asleep : forged * (1 - awakeShare));
  // The free hands are counted in whole workers: less than one is only that rounding.
  const left = rest - standby, away = left - Math.min(left, planet.worksStore?.freeWorkers ?? left);
  const pupils = Object.values(peoples.trades?.training ?? {}).reduce((sum, n) => sum + n, 0);
  const training = away >= 1 || pupils >= away ? Math.min(away, pupils) : 0;
  return roundedParts({ posts, standby, works, training, free: left - training });
}

/** The hands of each kind of employer. The same peoples mix in every team of a world. */
export function employers(planet: PlanetDetail): { kind: Employer | 'sites'; by: Record<People, number>; total: number; standby: number }[] {
  const { hands, standby } = crewShares(planet), mix = teamMix(censusOf(planet), planet.peoples.forged.awakeShare ?? 1);
  const count = (kind: Employer) => planet.buildings.reduce(
    (sum, b) => sum + (b.status === 'active' && !runsAlone(b.key, b.recipe) && EMPLOYER_OF[b.key] === kind ? b.workforce : 0), 0);
  // One precision for every line: a small team among large ones keeps its figure.
  const adults = planet.pyramid.actives, unit = adults < 10 ? 1000 : adults < 1000 ? 10 : 1;
  return [...EMPLOYERS.map((kind) => [kind, count(kind)] as const), ['sites', planet.demographics.onWorks ?? 0] as const]
    .map(([kind, posts]) => {
      const n = kind === 'sites' ? posts : posts * hands;
      const sleeping = kind === 'sites' ? 0 : posts * standby;
      const by = roundedParts({ human: n * (1 - mix.vess - mix.forged), forged: n * mix.forged + sleeping, vess: n * mix.vess }, unit);
      return { kind, total: n + sleeping, by, standby: sleeping };
    }).filter(row => row.total > 1e-9);
}

/** The adults of each date of the forecast against the posts of today. */
export function workersAhead(planet: PlanetDetail) {
  if (!planet.ageForecast) return null;
  const running = planet.buildings.filter((b) => b.status === 'active' && !b.condition?.abandoned && !runsAlone(b.key, b.recipe));
  const filled = running.reduce((sum, b) => sum + b.workforce, 0);
  const best = running.reduce((sum, b) => sum + (bestCrew(b, planet.population) ?? 0), 0);
  const points = planet.ageForecast.points.map(({ day, residents, forgedTotal }) => {
    const by: Record<People, number> = { human: residents.human.actives, vess: residents.vess.actives,
      forged: forgedParts(residents.forged, forgedTotal).inService };
    const adults = PEOPLES.reduce((sum, who) => sum + by[who], 0);
    return { day, by, adults, now: day === FORECAST_DAYS[0], margin: adults - best };
  });
  return { filled, best, points, present: PEOPLES.filter((who) => headcount(censusOf(planet)[who]) > 0) };
}
