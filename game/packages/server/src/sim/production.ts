/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Industry”/“Efficiency engine” and §P2.pop; docs/GAME_BOOK.md §9/§10; docs/DESIGN_GUIDE.md §3.2-v2/§3.3/§3.3b/§3.4/§6. */
/**
 * The production rule lives in `shared/src/production.ts`: the panel of a team
 * forecasts with it. The server keeps what needs its clocks.
 */
import { STORAGE_EDGE_FRACTIONS, storedTonnes, type RatesInput, type RatesResult, type StorageReading } from '@atg/shared';
import { crossingTime, whenReaches } from './lazy.js';

export {
  computeRates, splitShares,
  type IndustryRate, type IndustryState, type LimitingFactor, type RatesInput, type RatesResult,
} from '@atg/shared';

const EMPTY = 1e-9;

/** Use the same unrounded stocks and net rates for scheduling and the owner's forecast. */
export function storageReading(
  snap: Pick<RatesInput, 'stocks' | 'storageCapT'> & {
    pooledT: number;
    rates: Pick<RatesResult, 'storageU' | 'stockRates'>;
  },
  nowMs: number,
  timeScale: number,
): StorageReading {
  const amount = storedTonnes(snap);
  const u = STORAGE_EDGE_FRACTIONS.find((edge) => amount < edge * snap.storageCapT - EMPTY);
  const ratePerDay = Object.values(snap.rates.stockRates).reduce((sum, rate) => sum + (rate ?? 0), 0);
  const at = u !== undefined && ratePerDay > EMPTY
    ? whenReaches({ amount, ratePerDay, asOfMs: nowMs }, u * snap.storageCapT, timeScale)
    : null;
  const atMs = at === null ? null : crossingTime(at, nowMs).getTime();
  return {
    storageUsedT: Math.round(amount * 100) / 100,
    storagePooledT: Math.round(snap.pooledT * 100) / 100,
    storageCapT: snap.storageCapT,
    storageU: snap.rates.storageU,
    storageNext: u === undefined ? null : { u, atMs: Number.isFinite(atMs) ? atMs : null },
  };
}
