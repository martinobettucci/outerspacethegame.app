/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** What the inside of a research center shows, read from what its owner already sees.
 * A study is paid and unlocked in one move: there is none under way to show, and nothing here reads one. */
import { dayShare } from '../scenes/three/sky/skyLook';
import { WHOLE_CREW } from './clinic';
import { weatherOf, type Weather } from './obs';
import type { RoomState } from './roomPlan';

export type ResearchState = 'works' | 'repair' | 'closed' | 'unstaffed' | 'short' | 'running';
export interface ResearchFacts {
  state: ResearchState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** The service of the center, from 0 to 1, as its panel gives it. The machines follow it, as in the colony. */
  share: number;
  /** This world: its lightning is the one of the colony. */
  world: string;
  /** The ship accessory ordered here, and the part of its work that is done. */
  bench: { item: string; making: boolean; done: number } | null;
  daylight: number;
  weather: Weather;
}
const DUST = 1e-6;
const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** `open` and `crew` come from the shift that every room reads the same way. */
export function researchFacts({ building: b, planet: w, gear, sky }: RoomState, open: boolean, crew: number): ResearchFacts {
  const served = open && crew > 0, rate = served ? part(b.service?.rate ?? 1) : 0, share = rate > 1 - DUST ? 1 : rate;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing', { hp, maxHp } = b.condition ?? {};
  const state: ResearchState = works ? 'works' : b.condition?.repairDueAt != null ? 'repair' : !open ? 'closed' : !crew ? 'unstaffed' : share < WHOLE_CREW - DUST ? 'short' : 'running';
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), going = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const job = orders.find(going) ?? orders[0];
  return {
    state, share, world: w.id ?? '',
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    bench: job ? {
      item: job.itemKey, making: served && going(job),
      // A delivery that is already paid for has a deadline and no steps.
      done: job.order && job.order.stepsTotal > 0 ? Math.floor(part(job.order.stepsDone / job.order.stepsTotal) * 10 + DUST) / 10 : 0,
    } : null,
    daylight: sky ? dayShare(sky.height) : 1, weather: weatherOf(sky?.parts),
  };
}
