/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { containersUsedTotal } from './ships.js';
import { CLIMATE_WEAR_RATIO_PER_DAY } from './recipes.js';

export const NOX_PULL_HOURS = 6;
export const NOX_PULL_T = 1;
export const NOX_MATERIAL = 'crystal_nox';
export interface NoxWork {
  id: string;
  world: string;
  started: number;
  due: number;
  target: number;
  delivered: number;
}
export interface HoldForNox {
  containers: number;
  cargo: Record<string, number>;
  itemCargo?: readonly string[] | null;
  vehicleContainers?: number;
}

/** A partially filled Nox container can receive the rest of that same
 * material. Another good's slack never becomes available to the winch. */
export function roomForNox(hold: HoldForNox) {
  const { [NOX_MATERIAL]: existing = 0, ...other } = hold.cargo;
  const claimed = containersUsedTotal(other, hold.itemCargo, hold.vehicleContainers);
  const free = hold.containers - claimed - existing;
  return Number.isFinite(free) && Number.isSafeInteger(hold.containers) && existing >= 0 && free > 1e-9
    ? free
    : 0;
}

export function winchDebit(work: NoxWork, stock: number, room: number) {
  if (![work.target, work.delivered, room, stock].every((n) => Number.isFinite(n) && n >= 0)) return 0;
  return Math.max(0, Math.min(stock, room, NOX_PULL_T, work.target - work.delivered));
}
export function winchProgress(work: NoxWork, now: number) {
  if (!Number.isFinite(now) || work.due <= work.started) return 0;
  return Math.min(1, Math.max(0, (now - work.started) / (work.due - work.started)));
}
export function noxWearPerDay(maxHp: number, radio: boolean) {
  return radio || !Number.isFinite(maxHp) ? 0 : Math.max(0, maxHp) * CLIMATE_WEAR_RATIO_PER_DAY;
}
