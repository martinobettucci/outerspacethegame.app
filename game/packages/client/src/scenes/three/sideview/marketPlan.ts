/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import { BENCHES, counterCount, hasFloor } from '../../../interior/market';
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';

/** Metres. The way in, the globe, the counters, the auction floor: what a crew from the quay meets,
 * in this order. A level only adds to the right, and what was there never moves. */
export const marketRoom = (level: number): Room => ({ length: [27, 43.5, 58][levelOf(level) - 1]!, depth: 14, height: [8.6, 9.6, 11][levelOf(level) - 1]! });

export const DUTY = { x: 1.2, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: marketRoom(level).length - 1.3, z: -6.2 });

/** The black portal of the colony. */
export const PORTAL: Gap = { x: 4.2, width: 3.4, height: 4 };
/** Two stands near the portal: a case goes from one to the other. */
export const stands = [{ x: 6.6, z: -6.2 }, { x: 8, z: -6.2 }] as const;
/** The desk of the guide, and the globe behind it. */
export const LECTERN = { x: 10, z: -6.5, width: 1.1, depth: 0.5, top: 1.05 } as const;
export const GLOBE = { x: 11, z: -9.2, radius: 0.8, y: 2.35 } as const;

/** Middle of each counter. The auction floor lies between the second and the third. */
export const countersAt = (level: number) => [17, 28, 46.5].slice(0, counterCount(level));
export const windowsAt = (level: number): Gap[] => countersAt(level).map((x) => ({ x, width: 4.4, height: 4.2 }));
export const gapsOf = (level: number): Gap[] => [PORTAL, ...windowsAt(level)];

/** One counter from its middle. The counter in front, the column of the scales behind it. */
export const COUNTER = { z: -6.35, width: 2.4, depth: 0.76, top: 1.05, hood: 2.5 } as const;
/** `arm`: from the column to the middle of a pan. `pan`: height of what lies on it. */
export const SCALES = { z: -8, beam: 3.45, arm: 2.2, pan: 0.32, half: 0.76, yoke: 1.98 } as const;
/** The lift of a good at the front, and the one at the back. `low`: where a plate waits under the floor. */
export const LIFT = { front: -6, back: -10, x: 0.7, z: 0.62, low: -1.78 } as const;
/** The horseshoe arch behind the scales. */
export const ARCH = { z: -11.3, radius: 3.1, middle: 3.3, foot: 2.91 } as const;
/** The two reserves of a pool, one on each side. */
export const COLUMN = { dx: 4.4, z: -9.6, radius: 0.4, foot: 0.42, height: 3.2 } as const;

/** The auction floor: its round dais, its bell, the lectern of whoever leads the sale, and the seats. */
export const DAIS = { x: 37.6, z: -8.6, radius: 1.95, top: 0.95, bell: 1.5, high: 2.45 } as const;
export const ROSTRUM = { x: 34.4, z: -7.2, width: 0.8, depth: 0.46, top: 1.08 } as const;
export const BENCH = { z: -5.5, height: 0.45, pitch: 1.1 } as const;
export const benchesAt = Array.from({ length: BENCHES }, (_, i) => ({ x: DAIS.x + (i - (BENCHES - 1) / 2) * BENCH.pitch, z: BENCH.z, face: Math.PI }));
/** The panoramic lift, from the hall up to its landing under the crescent. */
export const TOWER = { x: 53.6, z: -9.6, radius: 1.2, landing: 5.6 } as const;
export const has = (level: number) => ({ floor: hasFloor(level), tower: levelOf(level) > 2 });

/** Behind a barrier in the first view: a split air pipe, or the arch that comes with the works. */
export const TROUBLE = { x: 12.7, z: -4.7, hx: 0.95, hz: 0.5 } as const;

const part = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = (t: number, a: number, b: number) => { const k = part(t, a, b); return k * k * k * (k * (k * 6 - 15) + 10); };
/** Seconds of one lap at the full pace of a counter. [TUNE] */
export const LAP = 44;
/** Shares of a lap: up at the front, over to the pan, on the pan, over to the back, down, and home under the floor. */
export const WAY = { up: 0.12, on: 0.22, off: 0.62, out: 0.72, down: 0.84 } as const;
/** Both goods lie on their pans around this moment: a counter that stops waits here. */
export const REST = 0.5;
/** A good that has nothing to be weighed against waits here, on the front lift. */
export const WAIT = 0.12;
const lap = (t: number) => t - Math.floor(t);

/** Where a good that comes in is, `t` laps after it was under the front lift: across the hall, and
 * the height of its foot. A good that goes out takes the same way backwards. */
export function goodAt(t: number) {
  const u = lap(t), { up, on, off, out, down } = WAY, { front, back, low } = LIFT;
  const z = u < down ? front + (SCALES.z - front) * soft(u, up, on) + (back - SCALES.z) * soft(u, off, out) : back + (front - back) * soft(u, down, 1);
  const y = u < down ? low + (SCALES.pan - low) * (soft(u, 0, up) - soft(u, out, down)) : low;
  return { y, z, on: u > on && u < off };
}
/** The two plates of the same way. Each comes down only to meet its good, and closes the floor the rest of the time. */
export function platesAt(t: number) {
  const u = lap(t), rise = SCALES.pan - LIFT.low, { up, out, down } = WAY;
  return { front: LIFT.low + rise * (soft(u, 0, up) - soft(u, 0.8, 0.9)), back: LIFT.low + rise * (1 - soft(u, out, down) + soft(u, 0.91, 0.99)) };
}
/** Lean of the beam, in radians: the left pan down first. It swings only while a good lies on each pan. */
export const LEAN = 0.05;
export function leanAt(t: number) {
  const { on, off } = WAY, k = part(lap(t), Math.max(on, 1 - off), Math.min(off, 1 - on)), hush = Math.sin(Math.PI * k);
  return LEAN * Math.sin(4 * Math.PI * k) * hush * hush;
}
/** Position on the way of what comes in and of what goes out. A pool sends each of its goods in and out in turn. */
export const turnsAt = (clock: number, pool: boolean) => { const back = pool && Math.floor(clock) % 2 !== 0, u = lap(clock); return back ? { give: 1 - u, get: u } : { give: u, get: 1 - u }; };

/** Pace at which a counter that has stopped trading brings its goods back to the pans. */
const HOME = 0.35;
/** The next clock of a counter. Without a trade it goes on to the moment where both goods lie on the pans, and waits. */
export function advance(clock: number, pace: number, dt: number, seconds = LAP) {
  if (pace > 0) return clock + (pace * dt) / seconds;
  const left = lap(REST - clock);
  // Rounding may leave it a hair behind the mark.
  if (left < 1e-4 || left > 1 - 1e-4) return Math.floor(clock + 0.25) + REST;
  // It slows down over the last twentieth of a lap.
  return clock + Math.min(left, (HOME * Math.min(1, left * 20 + 0.02) * dt) / seconds);
}

/** Seconds of one trip of the panoramic lift, up and down. It waits at the foot, as the goods on their pans. [TUNE] */
export const TRIP = 52;
/** Height of the cabin floor. */
export function cabinAt(t: number) {
  const u = lap(t);
  return 0.14 + (TOWER.landing - 0.14) * (1 - soft(u, 0.1, 0.35) + soft(u, 0.65, 0.9));
}
