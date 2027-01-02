/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.208, 14.233 | docs/MANUAL_PLAN.md §10.211 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { HARVEST_D_SAFE_PC, LANDING_SEATS, LEAFLET, tradeCounts, type ResourceBundle, type TradeTargets, type Vec2 } from '@atg/shared';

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
/** One group of soldiers can guard a captured site but cannot win a
 * majority alone on Rysh. Leave enough time for the tanker and the crossing. */
export const leafletCourse = {
  party:tradeCounts({soldier:1},LANDING_SEATS.s), approachHours:LEAFLET.first + 1.5, days:14,
};
export const groundCall = tradeCounts({ soldier: 3 }, 7);
export const groundDrill = tradeCounts({ soldier: 16, engineer: 3, medic: 2 }, LANDING_SEATS.s);

/** The longer visit starts at the port. The pilot takes the first party
 * aboard on the bridge. The second ship goes ahead with unassigned relief.
 * The yard draws a quarter tank for each, then refuels the first from
 * what remains after the M. At each meeting the transfer stops at full.
 * The harvest feeds the colony past the preparation, however long that
 * takes on a busy machine: a game day lasts 72 seconds at this speed. */
export const groundDeskCourse: {
  harvest:ResourceBundle; reserve:ResourceBundle; first:TradeTargets; relief:TradeTargets; units:[number,number];
} = {
  harvest:{food_3:300},
  reserve:{...groundReserve,steel_l:125,silicon:45,fuel_cells:10},
  first:tradeCounts({soldier:12}, LANDING_SEATS.s),
  relief:tradeCounts({soldier:4}, LANDING_SEATS.s),
  units:[46,63],
};
