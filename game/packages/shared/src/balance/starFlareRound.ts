/** @spec docs/BACKLOG.md#O2-49 | docs/BALANCE_LOG.md Round 37 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §2.1 */
import { HULLS } from '../ships.js';
import { harvestHullDamagePerDay, harvestYieldPerDay, STAR_FLARE_MAX_FRACTION, STAR_FLARE_MIN_FRACTION } from '../stars.js';
import { HAZARD_RADIUS_PC, hullWearPerDay } from '../wear.js';

/** Low end of the smallest class: the server draws 5,000,000 u × 0.5 to 1.5
 * for a class S star (DESIGN_GUIDE §2.1). */
export const SMALLEST_STAR_STOCK_U = 2_500_000;

/** Game days of pumping left when a star starts to flare. `distancePc` is the
 * same for every harvester. */
export function flareDaysLeft(stockU: number, share: number, harvesters: number, distancePc: number): number {
  return (stockU * share) / (harvesters * harvestYieldPerDay(distancePc));
}

/** Game days for a whole, unshielded hull to reach the 1 HP floor beside a
 * flaring star, without repair. The share lost each day is the same for every
 * hull; a cargo S stands for them. */
export function flareFloorDays(opts: {
  distancePc: number; climateField: boolean; radiativeWearMult?: number; pumping?: boolean;
}): number {
  const maxHp = HULLS.cargo_s.armorHp;
  const perDay = hullWearPerDay(maxHp, {
    hazardZoneUnshielded: opts.distancePc <= HAZARD_RADIUS_PC,
    starFieldsUnshielded: opts.climateField ? 1 : 0,
    harvestDamagePerDay: opts.pumping ? harvestHullDamagePerDay(opts.distancePc) : 0,
    radiativeWearMult: opts.radiativeWearMult,
  });
  return (maxHp - 1) / perDay;
}

export function starFlareStudy(stockU = SMALLEST_STAR_STOCK_U) {
  const shares = [STAR_FLARE_MIN_FRACTION, 0.05, STAR_FLARE_MAX_FRACTION];
  return [0, 4, 5, 5.01].map((distancePc) => ({
    distancePc,
    yieldPerDay: harvestYieldPerDay(distancePc),
    days: [1, 100].map((harvesters) => ({
      harvesters,
      left: shares.map((share) => flareDaysLeft(stockU, share, harvesters, distancePc)),
    })),
  }));
}
