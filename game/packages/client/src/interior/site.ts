/** @spec docs/BACKLOG.md#O1-133 | docs/DAT.md §§14.246, 14.248 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** What the inside of a building site shows, read from what its owner already sees. */
import { builtMs, isStanding, ROOM_CREW_STEPS, WORK_CREWS, WORKS_SHARES, type ResourceId, type WorksStage } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { siteProgress, takenNow, worksNow } from '../scenes/three/works/progress';
import { folkOf, type RoomNote, type RoomPlan, type RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

export type SiteStage = Exclude<WorksStage, 'finished'>;
/** The one thing that stops the people of a site, in the order in which it is told. */
export type SiteStop = 'held' | 'suspended' | 'missing' | 'queue' | 'nobody';
/** Loads drawn for one good: each is a quarter of what the works need. */
export const LOADS = 4;
export interface SiteGood { resource: ResourceId; /** Loads already taken by the works. */ loads: number }
export interface SiteFacts {
  stage: SiteStage;
  /** How much of this stage is built, from 0 to 1. */
  share: number;
  stop: SiteStop | null;
  goods: SiteGood[];
  /** What the finished building will make: its outside model depends on it. */
  recipe: string | null;
  outside: TelescopeFacts['outside'];
}

type Building = Pick<PlanetBuilding, 'status' | 'upgradeTo'>;
/** Works under way, and nothing of the building stands yet. */
export const isSite = (b: Building) => b.status === 'constructing' && !isStanding(b);

/** Steps of a stage that an eye would notice. [TUNE] */
const STEPS = 64;
const FROM = { grounds: 0, structure: WORKS_SHARES.structure, semi: WORKS_SHARES.semi } as const, TO = { grounds: WORKS_SHARES.structure, structure: WORKS_SHARES.semi, semi: 1 } as const;

type Reading = Pick<SiteFacts, 'stage' | 'share' | 'goods'> & { short: ResourceId[] };
function readSite(b: PlanetBuilding, world: Pick<PlanetDetail, 'hibernation'>, nowMs: number): Reading {
  const now = worksNow(world, nowMs), { stage: seen, share } = siteProgress(b, world, nowMs), stage = seen === 'finished' ? 'semi' : seen, w = b.works;
  const inside = share === null ? 1 : Math.min(1, Math.max(0, (share - FROM[stage]) / (TO[stage] - FROM[stage])));
  const done = w ? builtMs(w, now) : 0;
  return {
    stage, share: Math.floor(inside * STEPS + 1e-6) / STEPS,
    goods: w ? (Object.entries(w.price) as [ResourceId, number][]).filter(([, price]) => price > 0)
      .map(([resource, price]) => ({ resource, loads: Math.floor((LOADS * takenNow(w, resource, done)) / price + 1e-6) })) : [],
    // The stop that the last reading foresaw has come: the next one will say it.
    short: w?.state === 'running' && w.stop && Date.parse(w.stop.at) <= now ? w.stop.goods : [],
  };
}
/** The progress of a site as text. While it stays the same nothing in the picture would change. */
export const siteStep = (b: PlanetBuilding, world: Pick<PlanetDetail, 'hibernation'>, nowMs: number) => JSON.stringify(readSite(b, world, nowMs));

const notes = { held: 'siteHeld', suspended: 'siteSuspended', queue: 'siteQueue', nobody: 'siteNobody' } as const;
/** The plan of a site. `step` is the last reading of its progress. It has no object: the orders
 * of the works stay in the panel beside it. */
export function sitePlan({ building: b, planet, outside }: Pick<RoomState, 'building' | 'planet' | 'outside'>, step: string): RoomPlan {
  const { short, ...reading } = JSON.parse(step) as Reading, w = b.works;
  const posted = w && w.state !== 'suspended' && w.state !== 'held' ? w.workers ?? 0 : 0;
  const lacks = w?.state === 'waiting' ? w.waitingFor : short;
  const stop: SiteStop | null = planet.hibernation?.mode === 'sealed' || w?.state === 'held' ? 'held' : w?.state === 'suspended' ? 'suspended'
    : lacks.length ? 'missing' : w?.state === 'waiting' ? 'queue' : posted > 0 ? null : 'nobody';
  const note: RoomNote[] = !stop ? [] : stop === 'missing' ? [{ say: 'siteMissing', goods: lacks }] : [{ say: notes[stop] }];
  return {
    id: b.id, key: b.key, level: Math.max(1, b.level), active: true, outputShare: 0,
    crew: posted > 0 && stop !== 'held' ? Math.min(ROOM_CREW_STEPS, Math.max(1, Math.round((ROOM_CREW_STEPS * posted) / WORK_CREWS[0]))) : 0,
    folk: folkOf(planet.peoples?.counts), climate: planet.climate ?? 'temperate', objects: [], notes: note,
    site: { ...reading, stop, recipe: b.recipe ?? null, outside: outside ?? { daylight: 1, fall: null } },
  };
}
