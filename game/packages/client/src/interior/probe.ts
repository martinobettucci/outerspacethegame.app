/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/MOVEMENTS.md §21 */
import { probeBuildCost, type ProbeLevel } from '@atg/shared';
import type { PlanetBuilding, ShipView } from '../api';
import { flightService } from '../scenes/three/architecture/flightService';
import { dayShare } from '../scenes/three/sky/skyLook';
import { weatherOf, type Weather } from './obs';
import type { RoomState } from './roomPlan';

export type ProbeState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'allowance' | 'missing' | 'running';
export type ProbeGood = 'ore' | 'silicon';
/** What a probe pad shows from inside, apart from its objects. */
export interface ProbeFacts {
  state: ProbeState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** The highest kind of probe that can be ordered now. Zero: the cradle is empty. */
  grade: 0 | ProbeLevel;
  /** Share of full service, from 0 to 1. Zero while nothing can be ordered. */
  pace: number;
  /** Starts of the rolling day, and those that are left. */
  starts: { places: number; left: number };
  /** `share`: the stock over what a full day of the dearest kind on offer takes. `short`: the first kind lacks it. */
  feeds: { resource: ProbeGood; share: number; short: boolean }[];
  /** The captain's probes over this world, as many as the rack holds. `waiting` counts them all. */
  craft: { id: string; level: ProbeLevel }[];
  waiting: number;
  /** The light of the hour, from 0 to 1, what falls outside, and the world that gives its lightning. */
  daylight: number;
  weather: Weather;
  world: string;
  /** The accessory on the bench. `done` in tenths. */
  bench: { item: string; making: boolean; done: number } | null;
}
/** Places of the rack. */
export const RACK_PLACES = 3;
const GOODS = ['ore', 'silicon'] as const satisfies readonly ProbeGood[];
const DUST = 1e-6, part = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
/** Kind of a probe: a hull without one is of the first. */
export const kindOf = (level: number | null | undefined): ProbeLevel => (level === 3 ? 3 : level === 2 ? 2 : 1);

/** The captain's own probes that hover over this world. */
export const probesHere = (craft: RoomState['craft']): ShipView[] =>
  (craft?.roster.find((g) => g.place === 'orbit')?.craft ?? []).filter((s) => s.hullCategory === 'probe');

/** `open` and `crew` come from the shift that every room reads the same way. */
export function probeFacts({ building: b, planet: w, craft, gear, sky }: RoomState, open: boolean, crew: number): ProbeFacts {
  const served = open && crew > 0, works = b.works || b.status === 'constructing' || b.status === 'demolishing', { hp, maxHp } = b.condition ?? {};
  // The pad of the colony: what it can order outside, it can order here.
  const pad = served ? flightService(b as PlanetBuilding, { ...w, population: w.population ?? 0 }) : null, quota = w.probes, held = (r: ProbeGood) => Math.max(0, w.stock?.[r]?.amount ?? 0);
  const missing = pad?.stop === 'ore' || pad?.stop === 'silicon', grade = kindly(pad?.grade ?? 0);
  const state: ProbeState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed'
    : pad?.stop === 'paused' ? 'paused' : pad?.stop === 'allowance' ? 'allowance' : missing ? 'missing' : pad?.stop === 'crew' || pad?.stop === 'water' || pad?.stop === 'cells' ? 'unstaffed' : 'running';
  const places = Math.max(0, quota?.capacity ?? 0), first = probeBuildCost(1, quota?.materialDiscount), dearest = probeBuildCost(kindOf(Math.min(quota?.maxLevel || b.level, b.level)), quota?.materialDiscount);
  const own = probesHere(craft);
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), going = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const job = orders.find(going) ?? orders[0];
  return {
    state, grade, pace: grade ? part(pad?.load ?? 0) : 0,
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    starts: { places, left: Math.max(0, places - (quota?.built ?? 0)) },
    feeds: GOODS.map((resource) => ({
      resource, short: missing && held(resource) < (first[resource] ?? 0),
      share: part(held(resource) / Math.max(1, (dearest[resource] ?? 1) * Math.max(1, places))),
    })),
    craft: own.slice(0, RACK_PLACES).map((s) => ({ id: s.id, level: kindOf(s.probeLevel) })), waiting: own.length,
    daylight: sky ? dayShare(sky.height) : 1, weather: weatherOf(sky?.parts), world: w.id ?? '',
    bench: job ? {
      item: job.itemKey, making: served && going(job),
      // A delivery that is already paid for has a deadline and no steps.
      done: job.order && job.order.stepsTotal > 0 ? Math.floor(part(job.order.stepsDone / job.order.stepsTotal) * 10 + DUST) / 10 : 0,
    } : null,
  };
}
const kindly = (n: number): 0 | ProbeLevel => (n > 0 ? kindOf(n) : 0);
