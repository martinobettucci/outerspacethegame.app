/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
import type { ProbeLevel } from '@atg/shared';
import type { Room } from './frame';
import { BENCH as SMALL } from './obsPlan';
import { levelOf } from './sidePlan';

/** Metres for one unit of the outside model, as for the telescope. `GROUND`: its deck. */
export const UNIT = 15;
const GROUND = 0.083;
/** Height over the deck of a height of the model. */
export const tall = (y: number) => (y - GROUND) * UNIT;

/** The end of the store house at each level: the bay of the optical bench, then the one of the coupling.
 * What was there never moves and never grows. */
const ENDS = [40.3, 50.3, 60.3] as const;
/** Metres. The control house, the pad in the open, the store house, then the level plate in the open again. */
export const probeRoom = (level: number): Room => ({ length: ENDS[levelOf(level) - 1]! + 2.3, depth: 14, height: 13 });

/** Two low houses, open to the viewer. `under` and `over`: both faces of the roof. The store house is
 * higher: its bins and the beam of its rack are. */
export const HOUSE = { back: -12.9, front: -0.75, wall: 0.2 } as const;
export interface House { from: number; to: number; under: number; over: number }
export const CONTROL: House = { from: 0.15, to: 12.7, under: 4.21, over: 4.49 };
export const storeHouse = (level: number): House => ({ from: 26.9, to: ENDS[levelOf(level) - 1]!, under: 4.85, over: 5.13 });

export const DUTY = { x: 1.25, z: -4.2 } as const;
/** The plate of the level stands in the open, at the right end of the deck. Further back, the end wall would hide it. */
export const levelBoard = (level: number) => ({ x: probeRoom(level).length - 1.1, z: -1.7 });

/** The launch table: half of its width, its top, and the ring that the booster stands in. */
export const PAD = { x: 20, z: -8.2, radius: 0.145 * UNIT, top: tall(0.15) } as const;
/** The booster under the probe, `from` its foot to its collar, and the second one of level two. That one is
 * lower than on the model: the round tanks of the third kind pass over it. */
export const BOOSTER = { radius: 0.05 * UNIT, from: tall(0.18), top: tall(0.4) } as const;
export const SECOND = { x: PAD.x - 0.0707 * UNIT, z: PAD.z + 0.0707 * UNIT, radius: 0.04 * UNIT, from: tall(0.18), nose: tall(0.38), top: tall(0.42) } as const;
/** Both stairs of the table, turned by an eighth so that the viewer sees both: where they leave it, their steps, half of their width. */
export const STAIRS = { turns: [-Math.PI / 4, Math.PI / 4], from: PAD.radius - 0.1, count: 6, run: 0.3, half: 0.6 } as const;

/** The model of the chart at its size: 2.7 to 3.7 m tall, eight across. */
export const PROBE_SCALE = 2.25;
/** Sizes of each kind in metres: its length, the radius of its tube, and half of its square middle. */
export const HULL: Record<ProbeLevel, { long: number; tube: number; half: number }> = {
  1: { long: 2.7, tube: 0.225, half: 0.315 }, 2: { long: 3.2625, tube: 0.5175, half: 0.6075 }, 3: { long: 3.7125, tube: 0.5625, half: 0.6525 },
};
/** The collar of the booster. `seat`: where the engine of the probe stands, `grip`: the middle of the clamps.
 * Nobody goes inside `clear`, half of its width, its back and its front. */
export const CRADLE = { x: PAD.x, z: PAD.z, seat: 5.05, grip: 5.36, clear: { x: 4.3, back: -11, front: -4.8 } } as const;
/** Half of the span of the open wings. */
export const SPAN = 1.8 * PROBE_SCALE;

/** The row of ramp lamps, on the kerb of the deck before the pad. */
export const RAMP = { x: PAD.x, y: 0.18, z: -0.5, wide: 10.6, pitch: 1.2 } as const;
/** Place of lamp `i` of a day of `all` starts. */
export const rampAt = (i: number, all: number) => RAMP.x + (i - (all - 1) / 2) * Math.min(RAMP.pitch, RAMP.wide / Math.max(1, all));
/** The trolley stands on its rails between the two houses. */
export const TRACK = { from: 13.2, to: 26.6, z: -1.85, gauge: 0.45, cart: 23.9 } as const;

/** The service tower: half of its decks and of its foot, its top. Its two arms, and how far their heads go back. */
export const TOWER = { x: PAD.x - 0.36 * UNIT, z: PAD.z, half: 0.075 * UNIT, foot: 0.1 * UNIT, base: tall(0.12), top: tall(0.79), arms: [tall(0.33), tall(0.46)], rails: 18.2, back: 0.5 } as const;
/** The side of each kind at the height of the upper arm: the tanker has its tanks there. */
const SIDE: Record<ProbeLevel, number> = { 1: HULL[1].tube, 2: HULL[2].tube, 3: 0.97 };
/** The end of an arm that touches the booster, or the probe on it. */
export const reachOf = (arm: number, grade: number) => CRADLE.x - (arm ? SIDE[levelOf(grade || 1) as ProbeLevel] : BOOSTER.radius) - 0.06;
/** Two galleries at the front of the tower, one over the other, and the roof over them. They leave its right half free to see. */
export const GALLERY = { from: 12.98, to: 14.62, back: -7.02, front: -4.9, floors: [3.3, 6.35], canopy: 9 } as const;
/** The crane over the pad: the middle of its beam and its two ends. `low`: the underside of what hangs from it. */
export const CRANE = { y: tall(0.83), from: TOWER.x - 0.17 * UNIT, to: TOWER.x + 0.462 * UNIT, trolley: 0.6, low: tall(0.706) } as const;
/** Level three: the umbilical mast. Its arm holds the collar, under the tanks of the probe. As far from the pad as on the model, but more to the right: the wing leaves it free. */
export const MAST = { x: PAD.x + 5.2, z: PAD.z - 2.43, half: 0.0275 * UNIT, top: tall(0.64), arm: tall(0.405) } as const;
export const COOLER = { x: 25.5, z: -7.1, width: 0.15 * UNIT, depth: 0.11 * UNIT } as const;
/** Level two: two spheres of frost on the roof of the control house. */
export const SPHERES = { x: [8.9, 10.6], z: -5.4, radius: 0.042 * UNIT } as const;

/** Height of the roof over a place, nothing in the open. */
export function roofOver(level: number, x: number, z: number): number | null {
  const house = z >= HOUSE.back && z <= HOUSE.front ? [CONTROL, storeHouse(level)].find(({ from, to }) => x >= from && x <= to) : undefined;
  if (house) return house.over;
  return x >= GALLERY.from && x <= GALLERY.to && z >= GALLERY.back && z <= GALLERY.front ? GALLERY.canopy : null;
}

/** A wing panel is fitted here by hand. */
export const TRESTLE = { x: 4.05, z: -5.6, width: 1.9, depth: 0.8, top: 0.98 } as const;
export const BENCH = { ...SMALL, x: 7.2 } as const;
export const CONSOLE = { x: 10.9, z: -6.6, front: 0.46, top: 1.05 } as const;
export const WINCH = { x: 14, z: -6.25, width: 0.8, depth: 0.36, top: 0.95 } as const;
/** The captain's probes over this world, stowed. `head`: the beam over them. `rail`: the bar before them, clear of their open dish. */
export const RACK = { x: [28.55, 31.05, 33.55], pitch: 2.5, z: -10.6, rail: 1.5, seat: 0.42, side: 1.13, head: 4.55 } as const;
export const ORE = { x: 36, z: -10, width: 2.2, height: 4 } as const, SILICON = { ...ORE, x: 38.6 } as const;
export const STANDS = [{ x: 35.4, z: -6.3 }, { x: 37.4, z: -6.3 }] as const;

/** Level two: the optical bench, its rail, and the desk that reads it. */
export const OPTICS = { from: 43.7, to: 48.7, z: -9.2, rail: 1.05, axis: 1.72, travel: 0.9, desk: { x: 41.7, z: -8.2 }, stands: [{ x: 44.6, z: -5.9 }, { x: 46.8, z: -5.9 }] } as const;
/** Level three: the coupling post of the tanker and its two jaws. */
export const COUPLING = { x: 55.3, z: -8.8, height: 2.35, open: 0.62, shut: 0.34, desk: { x: 52.4, z: -7.4 } } as const;

/** Behind a barrier in the first view: the broken arm of the tower. */
export const TROUBLE = { x: 17.7, z: -3.2, hx: 0.95, hz: 0.6 } as const;

/** Lamps under which the crew waits: `y` of the lamp, `top` of the ceiling that it hangs from. */
export interface DutyLamp { x: number; y: number; z: number; top: number }
export const lampsAt = (level: number): DutyLamp[] => {
  const over = (x: number): DutyLamp => ({ x, y: 3.5, z: -3.1, top: storeHouse(1).under - 0.03 }), left = (x: number): DutyLamp => ({ x, y: 3.1, z: -3.1, top: CONTROL.under - 0.03 }), tower = (top: number): DutyLamp => ({ x: 13.55, y: top - 0.37, z: -5.25, top });
  return [left(4.7), left(11.2), tower(GALLERY.floors[0] - 0.16), tower(GALLERY.floors[1] - 0.16), tower(GALLERY.canopy - 0.16), over(29.9), over(37.9), ...(levelOf(level) > 1 ? [over(42.2), over(46.6)] : []), ...(levelOf(level) > 2 ? [over(52.4), over(56.4)] : [])];
};

/** There and back in `lap` seconds, from 0 to 1, without a jerk. */
export const stroke = (t: number, lap: number) => 0.5 - 0.5 * Math.cos((t / lap) * Math.PI * 2);
/** Seconds of each test of the stand, as on the colony, and how far a wing folds. [TUNE] */
export const LAPS = { wing: 5, crane: 8, lens: 6, jaws: 4 } as const, FOLD = (29 * Math.PI) / 180;
/** The readiness tests on one clock. `wing`: angle of the fold. `arm`: 1 on the probe. `lens` in metres from the middle. */
export const testsAt = (t: number) => ({
  wing: FOLD * stroke(t, LAPS.wing), trolley: CRANE.trolley * Math.sin((t / LAPS.crane) * Math.PI * 2), arm: stroke(t, LAPS.crane),
  lens: OPTICS.travel * (2 * stroke(t, LAPS.lens) - 1), jaws: stroke(t, LAPS.jaws),
});
