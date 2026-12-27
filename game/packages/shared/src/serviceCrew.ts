/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-23 | docs/BACKLOG.md#O5-25 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/**
 * A staffed building without a recipe follows its staff: full service from the crew the
 * panel recommends, then the bell of the industries, never less than its bottom.
 * Pure rules: the server reads the team of the world once and stores the rates.
 */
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

/** Share of the service left with nobody at work. */
export const SERVICE_FLOOR = efficiency(0);

/** Whole workers of the recommended crew. */
export const crewNeeded = (key: BuildingKey, level: 1 | 2 | 3, population: number) =>
  Math.floor(EFFICIENCY_MU * jobsOptimal(key, level, population) + 1e-9);

export const serviceRate = (present: number, needed: number) =>
  present + 1e-9 >= needed ? 1 : efficiency(EFFICIENCY_MU * Math.max(0, present) / needed);

export interface ServicePost { key: BuildingKey; level: 1 | 2 | 3; workforce: number; staffedDays?: number }
export interface ServiceTeam { hands: number; maintained: number; mix: TeamMix; population: number }
/** One kind of service on a world: workers who count, workers needed, rate. */
export interface ServiceCrew { present: number; needed: number; rate: number }
export type ServiceCrews = Partial<Record<ServiceKey, ServiceCrew>>;
/** Rates below 1 only: a world with enough staff has nothing to store. */
export type ServiceRates = Partial<Record<ServiceKey, number>>;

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
export const serviceRates = (posts: readonly ServicePost[], team: ServiceTeam) => shortRates(serviceCrews(posts, team));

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
): number[] {
  let free = Math.max(0, Math.floor(adults));
  return keys.map((key, i) => {
    const crew = Math.min(free, Math.round(EFFICIENCY_MU * jobsOptimal(key, levels[i] ?? 1, population)));
    free -= crew;
    return crew;
  });
}
