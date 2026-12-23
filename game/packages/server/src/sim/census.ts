/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md §P4 | docs/EXCHANGE.md §5 | docs/DESIGN_GUIDE.md §11.5 */
/** Physical inventory over all inhabited worlds, holds, pools and neutral custody.
 * Deposits are unextracted. Per-source balances are never exposed in the public report. */
import { ALL_RESOURCE_IDS, type ResourceId } from '@atg/shared';
import { config } from '../config.js';
import { evalLazy } from './lazy.js';

export interface CensusTotals {
  totalT: number;
  planetStockT: number;
  shipCargoT: number;
  ammPoolT: number;
  escrowT: number;
}

export function aggregateCensus(
  stockRows: {
    resource: string;
    amountT: number;
    ratePerDayT: number;
    asOfMs: number;
  }[],
  shipCargos: Record<string, number>[],
  nowMs: number,
  poolBundles: Record<string, number>[] = [],
  escrowBundles: Record<string, number>[] = [],
): Record<ResourceId, CensusTotals> {
  const totals = Object.fromEntries(
    ALL_RESOURCE_IDS.map((r) => [
      r,
      { totalT: 0, planetStockT: 0, shipCargoT: 0, ammPoolT: 0, escrowT: 0 },
    ]),
  ) as Record<ResourceId, CensusTotals>;

  for (const row of stockRows) {
    const bucket = totals[row.resource as ResourceId];
    if (!Object.hasOwn(totals, row.resource)) continue; // clé hors catalogue : ignorée (défensif, testé)
    bucket.planetStockT += evalLazy(
      { amount: row.amountT, ratePerDay: row.ratePerDayT, asOfMs: row.asOfMs },
      nowMs,
      config.TIME_SCALE,
      { min: 0 },
    );
  }
  for (const cargo of shipCargos) {
    for (const [res, tons] of Object.entries(cargo ?? {})) {
      const bucket = totals[res as ResourceId];
      if (!Object.hasOwn(totals, res)) continue;
      bucket.shipCargoT += Math.max(0, Number(tons) || 0);
    }
  }
  for (const bundle of poolBundles) {
    for (const [res, tons] of Object.entries(bundle ?? {})) {
      const bucket = totals[res as ResourceId];
      if (!Object.hasOwn(totals, res)) continue;
      bucket.ammPoolT += Math.max(0, Number(tons) || 0);
    }
  }
  for (const bundle of escrowBundles) {
    for (const [res, tons] of Object.entries(bundle)) {
      if (!Object.hasOwn(totals, res)) continue;
      totals[res as ResourceId].escrowT += Math.max(0, Number(tons) || 0);
    }
  }
  for (const bucket of Object.values(totals)) {
    bucket.totalT = bucket.planetStockT + bucket.shipCargoT + bucket.ammPoolT + bucket.escrowT;
  }
  return totals;
}
