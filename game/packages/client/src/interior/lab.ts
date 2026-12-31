/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** What the inside of a lab shows, read from what its owner already sees. */
import { BUILDINGS, FEED_DAYS, RECIPES, type ResourceId } from '@atg/shared';
import type { RoomState } from './roomPlan';
import type { TelescopeFacts } from './telescope';

export const LAB_RECIPES = ['med_1', 'med_2', 'med_3'] as const;
export type LabRecipe = (typeof LAB_RECIPES)[number];
export type LabState = 'works' | 'refit' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'missing' | 'full' | 'running';
export interface LabFacts {
  /** One recipe for the whole building: every line of the level follows it. */
  recipe: LabRecipe;
  state: LabState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** The water, then the ingredient. `share` is what is held against some days of work. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  product: { resource: ResourceId; share: number };
  /** The accessory ordered here. `making` is false while its order waits, `done` is the share of its work that is done. */
  bench: { item: string; making: boolean; done: number } | null;
  /** The hour and what falls from the sky, as the owner sees them on the surface. */
  outside: TelescopeFacts['outside'];
}

const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** `open` and `crew` come from the shift that every room reads the same way. */
export function labFacts({ building: b, planet: w, load, gear, outside }: RoomState, open: boolean, crew: number): LabFacts {
  // An unknown recipe reads as the first one that the building offers.
  const recipe = LAB_RECIPES.find((r) => r === b.recipe) ?? LAB_RECIPES[0], { inputs, outputs } = RECIPES[recipe];
  const goods = Object.keys(inputs) as ResourceId[], made = Object.keys(outputs)[0] as ResourceId;
  const batches = BUILDINGS.lab.batchesPerDayByLevel![Math.min(3, Math.max(1, b.level)) - 1]!;
  const held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0), limit = b.limiting ?? 'ok', wants = limit.startsWith('input:') ? limit.slice(6) : null;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: LabState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : wants ? 'missing' : limit === 'storage_full' ? 'full' : 'running';
  const { hp, maxHp } = b.condition ?? {}, stored = held(made), free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0));
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const running = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), order = orders.find(running) ?? orders[0];
  return {
    recipe, state,
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    // A starved line may still turn slowly on what arrives.
    pace: open && crew ? part(load ?? 0) : 0,
    feeds: ['water' as const, ...goods.filter((r) => r !== 'water')].map((resource) => ({
      resource, share: part(held(resource) / (inputs[resource]! * batches * FEED_DAYS)),
      short: state === 'missing' && (wants === resource || held(resource) <= 0),
    })),
    product: { resource: made, share: stored ? stored / (stored + free) : 0 },
    bench: order ? { item: order.itemKey, making: open && crew > 0 && running(order), done: part((order.order?.stepsDone ?? 0) / (order.order?.stepsTotal ?? 1)) } : null,
    outside: outside ?? { daylight: 1, fall: null },
  };
}
