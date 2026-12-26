/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
import {
  DEPOSIT_BASE_STOCK_T,
  DEPOSIT_SIZE_MULT,
  DEPOSIT_SPREAD_MAX,
  DEPOSIT_SPREAD_MIN,
  POP_QUALITY_MULT,
} from '../formulas.js';
import type { PlanetSize } from '../types.js';
import type { MinimumGrade } from './worldCharter.js';

/** Growth of the cells per resident that calls for no action (§19). */
export const CELLS_TOLERANCE_PERCENT = 20;
/** Game days between the two censuses that are compared. [TUNE] */
export const DEPOSIT_WINDOW_DAYS = 30;
/** The regulator never takes more than the rest of the deposit. [TUNE] */
export const DEPOSIT_FLOOR_PERCENT = 50;

/**
 * Share of the ordinary deposits given to a world sold now, from the growth of the cells
 * per resident over the window. It meets 100 at the tolerance, so nothing jumps there.
 */
export function depositShare(growthPercent: number): number {
  if (!Number.isFinite(growthPercent)) throw new RangeError('The growth must be a finite number.');
  if (growthPercent <= CELLS_TOLERANCE_PERCENT) return 100;
  const share = Math.ceil((100 * (100 + CELLS_TOLERANCE_PERCENT)) / (100 + growthPercent));
  return Math.min(100, Math.max(DEPOSIT_FLOOR_PERCENT, share));
}

export function isDepositPercent(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= DEPOSIT_FLOOR_PERCENT && value <= 100
  );
}

/** A docket filed before the regulator carries no share: its worlds are whole. */
export function shareOf(terms: { readonly depositPercent?: number }): number {
  return terms.depositPercent ?? 100;
}

export interface DepositRange {
  readonly size: PlanetSize;
  /** Tonnes of the poorest deposit on offer. */
  readonly low: number;
  /** Tonnes of the richest one. An A stays possible with every offer. */
  readonly high: number;
}

/** What one deposit can hold, by size of world, with the rounding of the generator. */
export function depositRanges(minimumGrade: MinimumGrade | null, depositPercent: number): DepositRange[] {
  const tonnes = (size: PlanetSize, grade: MinimumGrade | 'A' | 'F', spread: number) =>
    Math.round(
      DEPOSIT_BASE_STOCK_T * DEPOSIT_SIZE_MULT[size] * POP_QUALITY_MULT[grade] * spread * (depositPercent / 100),
    );
  return (['s', 'm', 'l'] as const).map((size) => ({
    size,
    low: tonnes(size, minimumGrade ?? 'F', DEPOSIT_SPREAD_MIN),
    high: tonnes(size, 'A', DEPOSIT_SPREAD_MAX),
  }));
}
