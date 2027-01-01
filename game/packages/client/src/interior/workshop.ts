/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** What the inside of a workshop shows, read from what its owner already sees. */
import { CHASSIS_COST, FEED_DAYS, WORKSHOP_CHASSIS_PER_DAY, type ResourceId } from '@atg/shared';
import { shareOfSpeed } from '../scenes/three/architecture/buildingDrive';
import type { RoomState } from './roomPlan';

/** In the order of the day: what is taken apart leaves before the overhauls, and the new ones come last. */
export const COUCH_JOBS = ['apart', 'overhaul', 'build'] as const;
export type CouchJob = (typeof COUCH_JOBS)[number];
export type WorkshopState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'missing' | 'running' | 'room' | 'suspended' | 'queued' | 'idle';
export interface WorkshopFacts {
  state: WorkshopState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** One for each couch of the level. `going` is false while its job waits. */
  couches: { job: CouchJob | null; going: boolean }[];
  /** One for each bench of the level, with the article under way. */
  benches: { item: string | null; going: boolean }[];
  /** Share of full pace that the heading prints, and not the speed of the machines (`pace`). */
  share: number;
  /** Articles in progress here that no bench is left to show. */
  more: number;
  /** The three goods of a chassis. `share` is what is held against some days of work. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  /** Every good that a job of this workshop waits for. */
  missing: ResourceId[];
}

const step = (level: number) => Math.min(3, Math.max(1, level));
/** A level adds a couch. Articles are made from the second one, each with its bench. */
export const couchCount = step;
export const benchCount = (level: number) => [0, 2, 3][step(level) - 1]!;

const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** Each job has a couch, in the order of the day. Those left over go to the job with the most to do.
 * When couches are lacking, the largest jobs under way keep theirs. */
function share(jobs: { job: CouchJob; count: number; going: boolean }[], couches: number): WorkshopFacts['couches'] {
  const first = [...jobs].sort((a, b) => Number(b.going) - Number(a.going) || b.count - a.count).slice(0, couches);
  const held = jobs.filter((j) => first.includes(j)).map((j) => ({ ...j, places: 1 }));
  for (let left = held.length ? couches - held.length : 0; left > 0; left--) held.reduce((a, b) => (b.count / b.places > a.count / a.places ? b : a)).places++;
  const out = held.flatMap(({ job, going, places }) => Array.from({ length: places }, () => ({ job: job as CouchJob | null, going })));
  while (out.length < couches) out.push({ job: null, going: false });
  return out;
}

/** `open` and `crew` come from the shift that every room reads the same way. */
export function workshopFacts({ building: b, planet: w, load }: RoomState, open: boolean, crew: number): WorkshopFacts {
  const level = step(b.level), served = open && crew > 0, pace = served ? part(load ?? 0) : 0;
  // A world has one workshop: its reading is the whole of the peoples' reading.
  const shop = served ? w.peoples?.workshop : undefined, stop = shop?.hold ?? null;
  const good = stop && stop !== 'workshop' && stop !== 'room' ? stop : null, turns = pace > 0;
  const jobs: { job: CouchJob; count: number; going: boolean }[] = [];
  if (shop && shop.capacity > 0) {
    const apart = shop.recycle.today.worn + shop.recycle.today.inService, worn = w.peoples!.counts.forged.seniors;
    if (apart > 0) jobs.push({ job: 'apart', count: apart, going: turns });
    if (shop.overhauls > 0) jobs.push({ job: 'overhaul', count: shop.overhauls, going: turns });
    // Worn Forged wait for the parts of their overhaul before anybody else.
    else if (good && worn > 0) jobs.push({ job: 'overhaul', count: worn, going: false });
    const left = shop.capacity - apart - shop.overhauls;
    if (shop.order > 0 && left > 0) jobs.push({ job: 'build', count: Math.min(shop.order, left), going: turns && !stop });
  }
  const orders = served ? (w.machining ?? []).filter((o) => o.kind === 'item' && o.hostId === b.id) : [];
  // An article keeps its bench when its order stops. With more articles than benches, the ones at work are shown first.
  const places = benchCount(level), shown = [...orders].sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running')).slice(0, places);
  const benches: WorkshopFacts['benches'] = orders.filter((o) => shown.includes(o)).map((o) => ({ item: o.name, going: turns && o.status === 'running' }));
  while (benches.length < places) benches.push({ item: null, going: false });
  const waits = orders.filter((o) => o.status === 'starved').flatMap((o) => w.orders?.find((r) => r.id === o.id)?.waitingFor ?? []);
  const missing = [...new Set([...(good && jobs.length ? [good] : []), ...waits])];
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: WorkshopState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed'
    : missing.length ? 'missing' : pace > 0 ? 'running' : stop === 'room' ? 'room'
    : orders.some((o) => o.status === 'suspended') ? 'suspended' : orders.length || jobs.length ? 'queued' : 'idle';
  const { hp, maxHp } = b.condition ?? {}, held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  // @spec docs/BACKLOG.md#O1-131 | docs/DAT.md §14.246. The load of a workshop follows its crew, not its output:
  // chassis are read against the most of their level, articles alone at the rate of the crew.
  const output = !pace ? 0 : part(shop && jobs.some((j) => j.going) ? shop.capacity / WORKSHOP_CHASSIS_PER_DAY[level - 1]!
    : b.service?.articleRate ?? shareOfSpeed(pace));
  return {
    state, pace, share: output, benches, missing, couches: share(jobs, couchCount(level)), more: Math.max(0, orders.length - places),
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    feeds: (Object.entries(CHASSIS_COST) as [ResourceId, number][]).map(([resource, cost]) => ({
      resource, share: part(held(resource) / (cost * WORKSHOP_CHASSIS_PER_DAY[level - 1]! * FEED_DAYS)), short: missing.includes(resource),
    })),
  };
}
