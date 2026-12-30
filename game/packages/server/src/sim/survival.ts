/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/GAME_BOOK.md §10 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10.4 */
import {
  CLOCK_DAYS, CLOCK_FAMILIES, clockPeoples, FOOD_RESOURCES, hasLivingResidents, mealDays, worldTable,
  type ClockFamily, type People, type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from './events.js';
import { gameDaysToRealMs } from './lazy.js';
import { computeRates } from './production.js';
import type { ProductionSnapshot } from './rebase.js';

export type { ClockFamily };
const RESERVES: Record<ClockFamily, readonly ResourceId[]> = { water: ['water'], food: FOOD_RESOURCES };
type Supplies = Pick<ProductionSnapshot, 'stocks' | 'rates'>;

function supply({ stocks, rates }: Supplies, family: ClockFamily) {
  const total = (values: Partial<Record<ResourceId, number>>) =>
    RESERVES[family].reduce((sum, resource) => sum + (values[resource] ?? 0), 0);
  const need = rates.popNeeds[family];
  return {
    stockT: total(stocks),
    ratePerDay: total(rates.stockRates),
    unserved: need > 1e-9 && rates.popConsumption[family] < need - 1e-9,
  };
}

/** The reserve is empty and arrivals do not cover the ration. */
export function isStarving(snap: Supplies, family: ClockFamily): boolean {
  const { stockT, unserved } = supply(snap, family);
  return unserved && stockT <= 1e-6;
}

/** Air has no reserve clock: an empty store with too little arriving kills at
 * once. The simulation and the oxygen alarm read this one rule.
 * @spec docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
export function isBreathless({ stocks, rates }: Supplies): boolean {
  const need = rates.popNeeds.oxygen;
  return need > 1e-9 && rates.popConsumption.oxygen < need - 1e-9 && (stocks.oxygen ?? 0) <= 1e-6;
}

/** A crumb does not reset the clock. Relief is a covered ration that lasts a game day. */
export function isRelieved(snap: Supplies, family: ClockFamily): boolean {
  const { stockT, ratePerDay, unserved } = supply(snap, family);
  if (unserved) return false;
  if (family === 'water') return ratePerDay >= -1e-9 || stockT >= -ratePerDay;
  const { needs, arrivals, guests } = worldTable(snap.rates);
  return mealDays(snap.stocks, needs, arrivals, guests) >= 1;
}

/** Whom a clock takes: the peoples who lack this ration once the last crumbs of
 * the reserve are gone. A people that the harvest feeds in full stays.
 * @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.98 */
export function clockVictims(snap: Pick<ProductionSnapshot, 'rateInput'>, family: ClockFamily): readonly People[] {
  const { stocks } = snap.rateInput;
  const dry = computeRates({ ...snap.rateInput, stocks: { ...stocks, ...Object.fromEntries(RESERVES[family].map((r) => [r, 0])) } });
  return clockPeoples(family, dry.popNeeds, dry.popConsumption);
}

/** Arm a deadline when the reserve empties, lift it on relief. Runs under the rebase lock. */
export async function settleDeathClocks(client: pg.PoolClient, snap: ProductionSnapshot, nowMs: number): Promise<void> {
  if (!snap.ownerId || snap.awaitingFounders || snap.sealedMs != null || snap.population <= 0) return;
  const clocks = { ...snap.clockDeadlines };
  // Cooling and industry can still drain a store after the last drinker leaves.
  const living = hasLivingResidents(snap.residents);
  let changed = false;
  for (const family of CLOCK_FAMILIES) {
    if (living && !clocks[family] && isStarving(snap, family)) {
      const deadline = new Date(nowMs + gameDaysToRealMs(CLOCK_DAYS[family], config.TIME_SCALE));
      clocks[family] = deadline.toISOString();
      await enqueue(client, 'pop_clock', deadline, { bodyId: snap.bodyId, family });
      changed = true;
    } else if (clocks[family] && (!living || isRelieved(snap, family))) {
      delete clocks[family];
      await client.query(
        `DELETE FROM events WHERE processed_at IS NULL AND kind = 'pop_clock'
           AND lower(payload->>'bodyId') = lower($1) AND payload->>'family' = $2`,
        [snap.bodyId, family],
      );
      changed = true;
    }
  }
  if (!changed) return;
  snap.clockDeadlines = clocks;
  await client.query('UPDATE bodies SET clock_deadlines = $2 WHERE id = $1', [snap.bodyId, JSON.stringify(clocks)]);
}
