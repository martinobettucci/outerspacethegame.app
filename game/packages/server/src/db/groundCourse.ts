/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { HARVEST_D_SAFE_PC, LANDING_SEATS, tradeCounts, type ResourceBundle, type Vec2 } from '@atg/shared';

/** Its stock tank carries a loaded Civil S about 150 pc, and a hull with
 * settlers aboard only calls at planets. The transport therefore takes a
 * larger tank and crosses in one leg. The home store cannot fill it: the
 * probe scoops at the home star, then tops it up in the void beside the
 * port, before anyone boards. */
export function groundCruise(home: Vec2, star: Vec2) {
  const x = star.x - home.x, y = star.y - home.y;
  const far = Math.hypot(x, y), clear = (HARVEST_D_SAFE_PC + 1) / far;
  return {
    station: { x: star.x - clear * x, y: star.y - clear * y },
    meeting: { x: home.x - x / far, y: home.y - y / far },
    units: 33,
  };
}

export const groundTank = 'fuel_l2';
export const groundReserve: ResourceBundle = { carbon: 35, silicon: 35, steel_l: 50 };
export const groundSchool = {
  velix: { civilian: 70, soldier: 20, engineer: 5, medic: 5, official: 0 },
  rysh: { civilian: 90, soldier: 10, engineer: 0, medic: 0, official: 0 },
};
export const groundCall = tradeCounts({ soldier: 3 }, 7);
export const groundDrill = tradeCounts({ soldier: 16, engineer: 3, medic: 2 }, LANDING_SEATS.s);
