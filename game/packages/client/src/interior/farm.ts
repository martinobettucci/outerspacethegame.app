/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O5-50 | docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/MANUAL_PLAN.md §10.179 */
import { BUILDINGS, FEED_DAYS, farmLineLimit, isFood, RECIPES, type FoodId, type ResourceId } from '@atg/shared';
import type { FarmLineReading } from '../api';
import { foodDemand } from '../scenes/three/architecture/buildingDrive';
import { delivered } from '../scenes/three/crops';
import type { RoomState, WaterState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

/** The same nine states as in the water plant, read in the same order. */
export type FarmState = WaterState;
/** `idle`: the whole farm holds the line. */
export type FarmLineState = 'refit' | 'stopped' | 'missing' | 'slowed' | 'running' | 'idle';
export interface FarmLine {
  food: FoodId;
  state: FarmLineState;
  /** From 0 to 1, the same as the field of this food on the surface. */
  pace: number;
  /** In the order of the containers. `share` is the height of the glass. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  product: { resource: ResourceId; share: number };
}
/** What the farm shows, apart from its objects. */
export interface FarmFacts {
  state: FarmState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** The pace of the beds. */
  pace: number;
  /** Lines that this level has room for. */
  places: number;
  lines: FarmLine[];
  /** The hour of the world and what falls from its sky: the farm stands under glass. */
  outside: TelescopeFacts['outside'];
}
type Line = Pick<FarmLineReading, 'recipe' | 'on'> & Partial<FarmLineReading>;
const goodsOf = (side: Partial<Record<ResourceId, number>>) => Object.keys(side) as ResourceId[];
const short = (limit: string | null | undefined) => (limit?.startsWith('input:') ? (limit.slice(6) as ResourceId) : null);

export function farmFacts({ building: b, planet: w, load = 0, outside }: RoomState, open: boolean, crew: number): FarmFacts {
  const level = Math.min(3, Math.max(1, b.level)), limit = b.limiting ?? 'ok', at = open && crew > 0;
  const lines: Line[] = b.lines?.length ? b.lines : [{ recipe: b.recipe && isFood(b.recipe) ? b.recipe : 'food_1', on: true, limiting: limit }];
  const held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0), free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0));
  const pace = at ? Math.min(1, Math.max(0, load)) : 0, each = BUILDINGS.farm.batchesPerDayByLevel![level - 1]! / lines.length;
  // A good that several lines take is needed by all of them.
  const need = (r: ResourceId) => FEED_DAYS * each * lines.reduce((n, { recipe, inputShare }) => n + ((RECIPES[recipe].inputs[r] ?? 0) * (inputShare ?? 1)), 0);
  const stateOf = (line: Line): FarmLineState => {
    if (line.readyAt) return 'refit';
    if (!line.on) return 'stopped';
    // A reading without a rate per line works at the pace of the farm.
    const works = at && delivered({ ...line, on: true }) > 0 && (line.effBatchesPerDay !== undefined || pace > 0);
    return at && short(line.limiting) ? (works ? 'slowed' : 'missing') : works ? 'running' : 'idle';
  };
  const read = lines.map((line): FarmLine => {
    const state = stateOf(line), wants = short(line.limiting), { inputs, outputs } = RECIPES[line.recipe], product = goodsOf(outputs)[0]!, made = held(product);
    return {
      food: line.recipe, state,
      pace: state === 'running' || state === 'slowed' ? foodDemand(b, line.recipe, pace) : 0,
      feeds: goodsOf(inputs).map((resource) => ({
        resource, share: Math.min(1, held(resource) / need(resource)),
        short: (state === 'missing' || state === 'slowed') && (wants === resource || held(resource) <= 0),
      })),
      product: { resource: product, share: made ? made / (made + free) : 0 },
    };
  });
  const made = read.some((line) => line.state === 'running' || line.state === 'slowed');
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: FarmState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : limit === 'retooling' ? 'refit' : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : short(limit) && !made ? 'missing' : limit === 'storage_full' ? 'full' : 'running';
  const { hp, maxHp } = b.condition ?? {};
  return { state, pace, places: farmLineLimit(level), lines: read, outside: outside ?? { daylight: 1, fall: null }, damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp };
}
