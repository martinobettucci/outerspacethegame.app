/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
import { bedCount, SEATS } from '../../../interior/clinic';
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';

/** Metres. Reception, seats, consulting room, pharmacy, then the beds: what a patient meets, in
 * this order. A level only adds to the right, and what was there never moves. */
export const clinicRoom = (level: number): Room => ({ length: [33.8, 45, 55][levelOf(level) - 1]!, depth: 14, height: [8.6, 9.2, 9.8][levelOf(level) - 1]! });

export const DUTY = { x: 1.2, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: clinicRoom(level).length - 1.3, z: -6.2 });

/** The glass entrance, and the windows on the garden behind the seats and behind the first beds. */
export const ENTRANCE: Gap = { x: 3.3, width: 3.2, height: 3.4 };
export const GARDEN: Gap = { x: 10.2, width: 5, height: 5.2 };
export const WARD_VIEW: Gap = { x: 26.8, width: 7.2, height: 5.2 };
/** The bay of the ambulance, at the third level. */
export const BAY: Gap = { x: 50, width: 4, height: 3.9 };
export const gapsOf = (level: number): Gap[] => [ENTRANCE, GARDEN, WARD_VIEW, ...(level > 2 ? [BAY] : [])];

/** Two stands near the entrance: a case of supplies goes from one to the other. */
export const stands = [{ x: 2.6, z: -6.2 }, { x: 4.1, z: -6.2 }] as const;
/** The counter. Whoever receives stands behind it and looks at the hall. */
export const COUNTER = { x: 6.2, z: -6.6, width: 2.3, depth: 0.6, top: 1.05, back: -9.2 } as const;

const TO_THE_HALL = 0;
/** Seats of the reception: they look at the hall. */
export const SEAT = { z: -8.4, from: 8.6, pitch: 1.1, height: 0.45 } as const;
export const seatsAt = Array.from({ length: SEATS }, (_, i) => ({ x: SEAT.from + i * SEAT.pitch, z: SEAT.z, face: TO_THE_HALL }));
export const PLANTER = { x: 10.25, z: -9.5, width: 4.2, depth: 0.42, top: 0.62 } as const;

/** Between two glass screens: patient to the left, doctor to the right, face to face. */
export const CONSULT = { left: 13, right: 16.9, front: -6.5, back: -10.1, z: -7.9, patient: 13.95, doctor: 15.95 } as const;

/** One set of shelves for each medicine. */
export const SHELF = { z: -9.2, width: 1.3, depth: 0.5, top: 2.25, from: 18.1, pitch: 1.55, tiers: [0.34, 0.92, 1.5], across: 4 } as const;
export const shelvesAt = [0, 1, 2].map((i) => SHELF.from + i * SHELF.pitch);
/** Places of the packs of one set, the lowest and nearest to the hand first. */
export const packs = (x: number) => [1, 0, 2].flatMap((t) => Array.from({ length: SHELF.across }, (_, i) => ({ x: x + (i - (SHELF.across - 1) / 2) * 0.29, y: SHELF.tiers[t]!, z: SHELF.z + 0.04 })));
/** Things of `all` that a share shows: one at least as long as something is there. */
export const shownOf = (share: number, all: number) => (share <= 0 ? 0 : Math.max(1, Math.round(all * Math.min(1, share))));

/** A bed lies along the hall, the head to the left. `top`: of its mattress, before anybody lies on it. */
export const BED = { z: -8, top: 0.66, half: 1.02, deep: 0.48 } as const;
export const bedsAt = (level: number) => [24.9, 28.7, 33.9, 37.7].slice(0, bedCount(level));
/** Small desk at the foot of a bed, where hands rest. Whoever cares stands behind it: nobody hides the patient. */
export const FOOT = { dx: 1.27, width: 0.28, deep: 0.62, top: 0.98, stands: 0.5 } as const;

/** The glass shell over the third and the fourth bed: half a dome, open to the hall. */
export const DOME = { x: 36.2, z: -7.5, rx: 4.5, ry: 4.7, rz: 3.3 } as const;
export const AIR = { x: 42, z: -9.4, radius: 0.55, height: 4.6 } as const;
/** The analysis tower: a drum, its rings, and a lantern where the samples turn. */
export const TOWER = { x: 45.6, z: -9.4, radius: 1.45, drum: 1.5, lantern: 3.5, height: 6.4 } as const;
export const ANALYSTS = { x: [44.7, 46.5], z: -7.45, top: 0.98, depth: 0.3 } as const;
export const ROVER = { x: 50, z: -10.4 } as const;

/** Behind a barrier in the first view: a split air pipe, or the bed that comes with the works. */
export const TROUBLE = { x: 12.6, z: -4.7, hx: 0.95, hz: 0.5 } as const;
