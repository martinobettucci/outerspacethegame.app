/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-23 | docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/**
 * A staffed building without a recipe follows its staff: full service from the crew the
 * panel recommends, then the bell of the industries, never less than its bottom.
 * Pure rules: the server reads the team of the world once and stores the rates.
 */
import { BUILDING_POSTS } from './buildingPosts.js';
import { depotStorageT } from './structures.js';
import type { BuildingKey } from './buildings.js';
import { SHIP_RETRIEVE_HOURS } from './docks.js';
import { EFFICIENCY_MU, efficiency } from './formulas.js';
import { TEAM_DAYS, teamWork, type TeamMix } from './mixedTeams.js';
import { jobsOptimal } from './popv2.js';
import { PROBE } from './ships.js';

/** What a short crew slows down. `clock`: the building keeps its own, per
 * building. `none`: it has no delay, quantity or range to slow. */
export const SERVICE_EFFECTS = {
  telescope: 'range', probe_pad: 'starts', depot: 'storage', warehouse: 'retrieval', spaceport: 'quay',
  workshop: 'repair', market: 'limits', residential: 'births', clinic: 'care', obs_station: 'support',
  shipyard: 'works', stargate_yard: 'works', terraformer: 'works', artificial_planet_yard: 'works',
  research_center: 'studies', commerce_district: 'limits', diplomatic_district: 'signals',
  military_district: 'clock', weapon_foundry: 'clock', casino: 'none', faction_hq: 'none',
} as const satisfies Partial<Record<BuildingKey, string>>;
export type ServiceKey = keyof typeof SERVICE_EFFECTS;
export type ServiceEffect = (typeof SERVICE_EFFECTS)[ServiceKey];

export const isService = (key: string): key is ServiceKey => Object.hasOwn(SERVICE_EFFECTS, key);

/** False for the buildings whose crew slows, limits and shortens nothing. */
export const crewMatters = (key: string) => !isService(key) || SERVICE_EFFECTS[key] !== 'none';

/** Share of the service left with nobody at work. */
export const SERVICE_FLOOR = efficiency(0);

/** Whole workers of the recommended crew. */
export const crewNeeded = (key: BuildingKey, level: 1 | 2 | 3, population: number, recipe?: string | null) =>
  Math.floor(EFFICIENCY_MU * jobsOptimal(key, level, population, recipe) + 1e-9);

export const serviceRate = (present: number, needed: number) =>
  present + 1e-9 >= needed ? 1 : efficiency(EFFICIENCY_MU * Math.max(0, present) / needed);

export interface ServicePost {
  id?: string;
  key: BuildingKey;
  level: 1 | 2 | 3;
  workforce: number;
  staffedDays?: number;
  postBonus?: number;
}
export interface ServiceTeam { hands: number; maintained: number; mix: TeamMix; population: number }
/** One kind of service on a world: workers who count, workers needed, rate. */
export interface ServiceCrew { present: number; needed: number; rate: number }
export type ServiceCrews = Partial<Record<ServiceKey, ServiceCrew>>;
/** Absent service rates mean one. Absent post benefits mean zero. */
export type ServiceRates = Partial<Record<ServiceKey, number>> & { posts?: Record<string, number> };

/** Active buildings of one kind add their crews and their needs. */
export function serviceCrews(posts: readonly ServicePost[], team: ServiceTeam): ServiceCrews {
  const kinds: ServiceCrews = {};
  for (const { key, level, workforce, staffedDays } of posts) {
    if (!isService(key) || SERVICE_EFFECTS[key] === 'clock' || SERVICE_EFFECTS[key] === 'none') continue;
    const kind = (kinds[key] ??= { present: 0, needed: 0, rate: 1 });
    kind.present += workforce * team.hands * teamWork(team.mix, staffedDays ?? Infinity, team.maintained).output;
    kind.needed += crewNeeded(key, level, team.population);
    kind.rate = serviceRate(kind.present, kind.needed);
  }
  return kinds;
}

export function shortRates(crews: ServiceCrews): ServiceRates {
  return Object.fromEntries(Object.entries(crews).filter(([, { rate }]) => rate < 1).map(([key, { rate }]) => [key, rate]));
}
/** The crew remains a separate reading. A selected site has its own benefit.
 * World services take their best holder only. Keep the two figures apart
 * because a building can also make equipment outside its main activity. */
export function ratesWithPosts(crews: ServiceCrews, sites: readonly ServicePost[]): ServiceRates {
  const rates = shortRates(crews);
  for (const { key, id, postBonus: bonus } of sites) {
    if (!bonus || !isService(key)) continue;
    const effect = BUILDING_POSTS[key]?.effect;
    if (!effect || effect === 'storage') continue;
    switch (effect) {
      case 'articles': case 'retrieval': case 'hulls': case 'units': case 'arms':
        if (id) (rates.posts ??= {})[id] = bonus;
        break;
      default: {
        const posts = (rates.posts ??= {});
        posts[effect] = Math.max(posts[effect] ?? 0, bonus);
      }
    }
  }
  return rates;
}

/** The primary service is shared on these buildings. Prices, trade
 * limits and hails have their own units, read directly at the point of use. */
export function pooledEffect(key: ServiceKey) {
  const effect = BUILDING_POSTS[key]?.effect;
  switch (effect) {
    case 'sight': case 'support': case 'care': case 'births': case 'gates':
    case 'cycles': case 'habitats': case 'repairs': return effect;
    default: return undefined;
  }
}

/** A common service or the job of the selected site. */
export function siteRate(rates: ServiceRates, key: ServiceKey, id?: string | null, base = 1): number {
  const post = pooledEffect(key) ?? id;
  return (rates[key] ?? base) * (1 + (post ? rates.posts?.[post] ?? 0 : 0));
}

/** A foundry has its own military clock. For ordinary equipment only the
 * selected port improves its speed. A sight or a birth rate cannot do it. */
export function articleRate(rates: ServiceRates, key: BuildingKey, id: string): number {
  if (!isService(key)) return 1;
  return key === 'spaceport' ? siteRate(rates, key, id) : rates[key] ?? 1;
}

export const depotPostTonnes = (sites: readonly ServicePost[]) => sites.reduce((sum, site) =>
  site.key === 'depot' ? sum + depotStorageT(site.level) * (site.postBonus ?? 0) : sum, 0);

export const serviceRates = (posts: readonly ServicePost[], team: ServiceTeam) => ratesWithPosts(serviceCrews(posts, team), posts);

/** The two military lines keep their own clock, one building at a time. This is
 * the share of it that belongs to the crew. */
export function lineCrew(post: ServicePost, team: ServiceTeam): ServiceCrew {
  const present = post.workforce * team.hands;
  return { present, needed: crewNeeded(post.key, post.level, team.population),
    rate: efficiency(present / jobsOptimal(post.key, post.level, team.population))
      * teamWork(team.mix, post.staffedDays ?? Infinity, team.maintained).output };
}

/** Share of every post left empty by the Forged on standby. Idle adults take
 * their place first; posts beyond the actives are empty for another reason. */
export const standbyShare = (assigned: number, actives: number, hands: number) =>
  assigned > 0 ? Math.max(0, Math.min(1, actives / assigned) - hands) : 0;

/** Game days before a team that has just changed works normally, or null. */
export const settlingDays = (staffedDays: number | undefined) =>
  staffedDays !== undefined && staffedDays < TEAM_DAYS.settling - 1e-6 ? TEAM_DAYS.settling - staffedDays : null;

/** Game hours at the quay before freight and people can move. */
export const quayWaitHours = (size: string | null, rate: number) =>
  (SHIP_RETRIEVE_HOURS[size as 's' | 'm' | 'l'] ?? SHIP_RETRIEVE_HOURS.s) * (1 / rate - 1);

/** Day limit that a short crew sets on every pair, or none with a full crew. */
export const crewDayLimitT = (baseStorageT: number, rate: number) =>
  rate < 1 ? (baseStorageT * rate) / (1 - rate) : undefined;

/** Starts a day of the pad of a world, by its level and the service of its
 * crew: never less than one. Level 0 stands for a world without a pad.
 * @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 */
export const probeStartsPerDay = (level: number, rate: number) =>
  level > 0 ? Math.max(1, Math.round(PROBE.startsPerDay.pad[level - 1]! * rate)) : 0;

/** Crews of the buildings that a new world opens with, in the order given: what
 * the panel recommends, as far as adults are free. The rule of an ordinary site.
 * A building taken over keeps its level: `levels` follows `keys`, 1 by default. */
export function openingCrews(
  keys: readonly BuildingKey[], population: number, adults: number, levels: readonly (1 | 2 | 3)[] = [],
  recipes: readonly (string | null)[] = [],
): number[] {
  let free = Math.max(0, Math.floor(adults));
  return keys.map((key, i) => {
    const crew = Math.min(free, Math.round(EFFICIENCY_MU * jobsOptimal(key, levels[i] ?? 1, population, recipes[i])));
    free -= crew;
    return crew;
  });
}
