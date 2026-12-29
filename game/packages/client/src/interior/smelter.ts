/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O5-45 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** What the inside of a smelter shows, read from what its owner already sees. */
import { BUILDINGS, BURN_FUEL_PER_T, BURN_T_PER_DAY, FEED_DAYS, RECIPES, type ResourceId } from '@atg/shared';
import type { WorkReading } from '../api';
import type { RoomState, WaterState } from './roomPlan';

/** One of the two steels, or a stock that burns in their place. */
export type SmelterJob = 'steel_l' | 'steel_h' | 'burn';
export interface SmelterFacts {
  job: SmelterJob;
  /** The same nine states as in the water plant, read in the same order. */
  state: WaterState;
  /** The structure is hurt and still stands. */
  damaged: boolean;
  /** From 0 to 1, the same as on the surface. */
  pace: number;
  /** In the order of the vessels. `share` is the height of the glass. None while the order that burns is not listed yet. */
  feeds: { resource: ResourceId; share: number; short: boolean }[];
  /** A burning gives nothing. */
  product: { resource: ResourceId; share: number } | null;
}

const unit = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
/** What burns, then its star fuel. A price keeps no order of its own. */
function burned(order: WorkReading | undefined): ResourceId[] {
  const good = order?.subject?.name as ResourceId | undefined;
  return good ? [good, ...(Object.keys(order!.price) as ResourceId[]).filter((r) => r !== good)] : [];
}

/** `open` and `crew` come from the shift that every room reads the same way. */
export function smelterFacts({ building: b, planet: w, load }: RoomState, open: boolean, crew: number): SmelterFacts {
  const held = (r: ResourceId) => Math.max(0, w.stock?.[r]?.amount ?? 0), level = Math.min(3, Math.max(1, b.level)) - 1;
  const order = b.burn ? w.orders?.find((o) => o.kind === 'burn' && o.subject?.hostId === b.id) : undefined;
  const job: SmelterJob = b.burn ? 'burn' : b.recipe === 'steel_h' ? 'steel_h' : 'steel_l';
  const pace = open && crew ? unit(load ?? 0) : 0;
  // A burning follows its own order: neither the rate, the feeds nor the store of the steel hold it.
  const limit = b.burn ? 'ok' : b.limiting ?? 'ok';
  const wants = b.burn ? (order?.state === 'waiting' ? order.waitingFor : []) : limit.startsWith('input:') ? [limit.slice(6)] : [];
  const paused = b.burn ? pace <= 0 : b.runPct === 0 || limit === 'paused' || limit === 'stopped';
  const works = b.works || b.status === 'constructing' || b.status === 'demolishing';
  const state: WaterState = b.status === 'retooling' ? 'refit' : works ? 'works' : b.condition?.repairDueAt != null ? 'repair'
    : !open ? 'closed' : !crew ? 'unstaffed' : wants.length && b.burn ? 'missing' : paused ? 'paused'
    : wants.length ? 'missing' : limit === 'storage_full' ? 'full' : 'running';
  // Tonnes a day at full pace, for each thing that goes in.
  const needs: [ResourceId, number][] = job === 'burn'
    ? burned(order).map((r, i) => [r, BURN_T_PER_DAY[level]! * (i ? BURN_FUEL_PER_T : 1)])
    : (Object.entries(RECIPES[job].inputs) as [ResourceId, number][]).map(([r, n]) => [r, n * BUILDINGS.smelter.batchesPerDayByLevel![level]!]);
  const free = Math.max(0, (w.storageCapT ?? 0) - (w.storageUsedT ?? 0)), made = job === 'burn' ? 0 : held(job);
  const { hp, maxHp } = b.condition ?? {};
  return {
    job, state, pace, damaged: state !== 'repair' && hp !== undefined && maxHp !== undefined && hp < maxHp,
    feeds: needs.map(([resource, day]) => ({
      resource, share: unit(held(resource) / (day * FEED_DAYS)),
      short: state === 'missing' && (wants.includes(resource) || held(resource) <= 0),
    })),
    product: job === 'burn' ? null : { resource: job, share: made ? made / (made + free) : 0 },
  };
}
