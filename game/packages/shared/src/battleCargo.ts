/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
import { COMBAT } from './combat.js';
import { roomFor, type HoldLoad } from './holdOutput.js';
import { evalJunkAmount, isLiveJunk } from './junk.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';

/** The share that separates from the wreck never becomes fragments,
 * including the last fraction that disperses immediately. */
export function splitBattleCargo(cargo: Readonly<ResourceBundle>, share: number = COMBAT.cargoSurvival) {
  const floating: ResourceBundle = {};
  let separatedT = 0;
  for (const id of ALL_RESOURCE_IDS) {
    const tons = (cargo[id] ?? 0) * share;
    if (!Number.isFinite(tons) || tons <= 0) continue;
    separatedT += tons;
    if (isLiveJunk(tons)) floating[id] = tons;
  }
  return { floating, separatedT };
}

/** Only the broken mass contributes fragments. */
export function battleFragments(totalMassT: number, separatedT = 0) {
  return Math.max(0, totalMassT - separatedT) * COMBAT.salvageFraction;
}

/** A material fades on its own. Reading or adding a fresh loss must never
 * revive a pile that has already dispersed. */
export function evalFloating(stored: Readonly<ResourceBundle>, asOfMs: number, nowMs: number, scale: number) {
  const live: ResourceBundle = {};
  for (const id of ALL_RESOURCE_IDS) {
    const amount = stored[id];
    if (amount === undefined || !Number.isFinite(amount)) continue;
    const tons = evalJunkAmount(amount, asOfMs, nowMs, scale);
    if (isLiveJunk(tons)) live[id] = tons;
  }
  return live;
}

/**
 * Record a withdrawal at the original epoch. Keep the unclaimed fraction
 * of this pile and copy the other live balances without rounding them.
 * Neither the fragments nor crossings change at this instant.
 */
export function afterCargoPick(
  stored: Readonly<ResourceBundle>, live: Readonly<ResourceBundle>, key: ResourceId, taken: number,
) {
  const remaining: ResourceBundle = {};
  for (const id of ALL_RESOURCE_IDS) {
    const amount = live[id];
    if (!amount) continue;
    if (id !== key) remaining[id] = stored[id]!;
    else {
      const left = amount - taken;
      // Subtraction can put an exact tenth just over the edge (0.4 − 0.3).
      // Allow only the rounding error of this operation, never round the balance.
      if (isLiveJunk(left - Number.EPSILON * amount)) remaining[id] = stored[id]! * (left / amount);
    }
  }
  return remaining;
}

export interface CargoPick {
  fieldId: string;
  resource: ResourceId;
  /** Omit to take as much as fits. A reading can thin before the order. */
  tons?: number;
}

/** One pile and one hold. The server alone checks the daily allowance. */
export function cargoIntake(resource: ResourceId, available: number, hold: HoldLoad, tons = available) {
  if (!Number.isFinite(available) || !isLiveJunk(available) || !Number.isFinite(tons) || tons <= 0) return 0;
  return Math.min(available, roomFor(resource, hold), tons);
}
