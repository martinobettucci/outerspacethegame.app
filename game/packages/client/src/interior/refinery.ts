/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** What the inside of a refinery shows, read from what its owner already sees. */
import { BUILDINGS, FEED_DAYS, RECIPES, type ResourceId } from '@atg/shared';
import type { RoomState } from './roomPlan';

export const REFINERY_RECIPES = ['cells_from_hot', 'cells_from_cold', 'cells_from_temperate', 'cells_from_nox'] as const;
export type RefineryRecipe = (typeof REFINERY_RECIPES)[number];
export type Crystal = 'crystal_hot' | 'crystal_cold' | 'crystal_temperate' | 'crystal_nox';
export type RefineryState = 'works' | 'refit' | 'repair' | 'closed' | 'unstaffed' | 'paused' | 'missing' | 'full' | 'running';
export interface RefineryFacts {
  crystal: Crystal;
  /** Fuel cells that one crystal gives. */
  cells: number;
  state: RefineryState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** The crystal, then the silicon. `share` is what is held against some days of work. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  product: { resource: ResourceId; share: number };
  /** The ship accessory ordered here. `making` is false while its order waits. */
  bench: { item: string; making: boolean } | null;
}

const part = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

/** `open` and `crew` come from the shift that every room reads the same way. */
export function refineryFacts({ building: b, planet: w, load, gear }: RoomState, open: boolean, crew: number): RefineryFacts {
  // An unknown recipe reads as the first one that the building offers.
  const recipe = REFINERY_RECIPES.find((r) => r === b.recipe) ?? REFINERY_RECIPES[0], { inputs, outputs } = RECIPES[recipe];
  const goods = Object.keys(inputs) as ResourceId[], crystal = goods.find((r) => r.startsWith('crystal_')) as Crystal;
  const batches = BUILDINGS.refinery.batchesPerDayByLevel![Math.min(3, Math.max(1, b.level)) - 1]!;
  const held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0), limit = b.limiting ?? 'ok', wants = limit.startsWith('input:') ? limit.slice(6) : null;
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: RefineryState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : b.runPct === 0 || limit === 'paused' || limit === 'stopped' ? 'paused'
    : wants ? 'missing' : limit === 'storage_full' ? 'full' : 'running';
  const { hp, maxHp } = b.condition ?? {}, made = held('fuel_cells'), free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0));
  // Orders of this building alone. A finished article that waits for a place has left the bench.
  const running = (t: (typeof orders)[number]) => t.order === null || t.order.status === 'running';
  const orders = (gear?.fabricating ?? []).filter((t) => t.hostId === b.id && !t.waitingForStorage), order = orders.find(running) ?? orders[0];
  return {
    crystal, cells: outputs.fuel_cells!, state,
    damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    // A starved line may still turn slowly on what arrives.
    pace: open && crew ? part(load ?? 0) : 0,
    feeds: [crystal, ...goods.filter((r) => r !== crystal)].map((resource) => ({
      resource, share: part(held(resource) / (inputs[resource]! * batches * FEED_DAYS)),
      short: state === 'missing' && (wants === resource || held(resource) <= 0),
    })),
    product: { resource: 'fuel_cells', share: made ? made / (made + free) : 0 },
    bench: order ? { item: order.itemKey, making: open && crew > 0 && running(order) } : null,
  };
}
