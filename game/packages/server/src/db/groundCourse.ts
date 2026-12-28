/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { HARVEST_D_SAFE_PC, LANDING_SEATS, tradeCounts, type ResourceBundle, type Vec2 } from '@atg/shared';

/** The ordinary Civil S makes the crossing in two legs. The probe fills up
 * at the home star, then meets the transport before the halfway point. */
export function groundCruise(home: Vec2, star: Vec2, target: Vec2) {
  const x = star.x - home.x, y = star.y - home.y;
  const clear = (HARVEST_D_SAFE_PC + 1) / Math.hypot(x, y);
  return {
    station: { x: star.x - clear * x, y: star.y - clear * y },
    meeting: { x: home.x + 0.46 * (target.x - home.x), y: home.y + 0.46 * (target.y - home.y) },
    units: 40,
  };
}

export const groundReserve: ResourceBundle = { carbon: 35, silicon: 25, steel_l: 10 };
export const groundSchool = {
  velix: { civilian: 70, soldier: 20, engineer: 5, medic: 5, official: 0 },
  rysh: { civilian: 90, soldier: 10, engineer: 0, medic: 0, official: 0 },
};
export const groundCall = tradeCounts({ soldier: 3 }, 7);
export const groundDrill = tradeCounts({ soldier: 16, engineer: 3, medic: 2 }, LANDING_SEATS.s);
