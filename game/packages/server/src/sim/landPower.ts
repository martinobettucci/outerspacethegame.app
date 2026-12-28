/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/SCHEMA.md §162 */
/** The buildings on artificial plots follow the power of their structure. */
import { ARTIFICIAL_LAND, isArtificialPlot, landPower, landUpkeep, type LandReading, type LandSite, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { whenReaches } from './lazy.js';

export interface LandRow extends LandSite {
  id: string;
  config: { upgradeTo?: number | null } | null;
  power_cut_at: Date | null;
}
interface PlotRow { key: string; status: string; tile_index: number | null }

export const landRow = <R extends { key: string }>(rows: readonly R[]) =>
  rows.find((b) => b.key === ARTIFICIAL_LAND) as (R & LandRow) | undefined;

/** The state of the rows in memory. A site under works, or one closed by a
 * fight, keeps its own state: only running and dark buildings change. */
export function darkenPlots(rows: readonly PlotRow[], tiles: number, on: boolean) {
  for (const b of rows) {
    if (!isArtificialPlot(b.tile_index, tiles)) continue;
    if (!on && b.status === 'active') b.status = 'unpowered';
    if (on && b.status === 'unpowered') b.status = 'active';
  }
}

/** Write the turn before the world is settled: the ports, the crews and the
 * queues then read one state. Nothing is debited here. */
export async function switchPlots(
  c: pg.PoolClient, bodyId: string, nowMs: number,
  read: () => Promise<{ sealedMs?: number; land: { powered: boolean } | null } | null>,
) {
  const { rows: [land] } = await c.query<{ id: string }>(
    'SELECT id FROM buildings WHERE body_id=$1 AND key=$2', [bodyId, ARTIFICIAL_LAND]);
  if (!land) return;
  const seen = await read();
  if (!seen?.land || seen.sealedMs != null) return;
  const on = seen.land.powered;
  await c.query(
    `UPDATE buildings SET power_cut_at=CASE WHEN $2 THEN NULL ELSE to_timestamp($3/1000.0) END
      WHERE id=$1 AND (power_cut_at IS NULL)<>$2::boolean`, [land.id, on, nowMs]);
  await c.query(
    `UPDATE buildings b SET status=CASE WHEN $2 THEN 'active' ELSE 'unpowered' END
       FROM bodies w WHERE w.id=$1 AND b.body_id=w.id AND b.tile_index>=w.tiles
        AND b.status=CASE WHEN $2 THEN 'unpowered' ELSE 'active' END`, [bodyId, on]);
}

/** What the owner reads. Null on a world that cannot have the structure. */
export function landReading(
  snap: {
    land: { id: string; plots: number; powered: boolean; since: Date | null } | null; sealedMs?: number;
    stocks: Partial<Record<ResourceId, number>>; rates: { stockRates: Partial<Record<ResourceId, number>> };
  },
  rows: readonly PlotRow[], tiles: number, limit: 0 | 1 | 2 | 3, nowMs: number,
): LandReading | null {
  if (!limit) return null;
  const plots = snap.land?.plots ?? 0, powered = snap.land?.powered ?? false;
  const stock = snap.stocks.fuel_cells ?? 0, rate = snap.rates.stockRates.fuel_cells ?? 0;
  const outMs = powered && plots > 0 && snap.sealedMs == null && rate < -1e-9
    ? whenReaches({ amount: stock, ratePerDay: rate, asOfMs: nowMs }, 0, config.TIME_SCALE) : null;
  return {
    limit, plots, powered, buildingId: snap.land?.id ?? null,
    used: rows.filter((b) => isArtificialPlot(b.tile_index, tiles)).length,
    // The worker can be behind the last cell: the cut is then read as of now.
    cutAt: powered || !plots ? null : new Date(snap.land?.since ?? nowMs).toISOString(),
    upkeepCells: landUpkeep(plots), restartCells: landPower({ cells: landUpkeep(plots), on: false }, 0).restartT,
    outAt: outMs === null ? null : new Date(outMs).toISOString(),
  };
}
