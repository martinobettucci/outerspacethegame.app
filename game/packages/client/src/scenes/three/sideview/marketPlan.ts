/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import { BENCHES, counterCount, hasFloor } from '../../../interior/market';
import type { Room } from './frame';
import type { Stairs } from './gait';
import { levelOf } from './sidePlan';

/** Metres in one unit of the building outside, and the height of one of its places over the square. */
export const UNIT = 30;
export const tall = (y: number) => (y - 0.08) * UNIT;

/** The globe and the tower stand on this line. The two wings of the model lie on both sides of it: `side` is
 * −1 on the left and 1 on the right, `off` a distance from the middle. */
export const MIDDLE = 24;
export type Side = -1 | 1;
export const sides = [-1, 1] as const;
export const atWing = (side: Side, off: number) => MIDDLE + side * off;

/** The ground arcade of a wing: its brass columns, the bays between them, the edge of the slab over it and its wall. */
export const ARCADE = { from: 0.115 * UNIT, to: 0.755 * UNIT, front: -14.6, edge: -13.9, wall: -17.15, back: -20.8, under: tall(0.253), top: tall(0.271), columns: [0.255, 0.375, 0.495, 0.615, 0.735].map((s) => s * UNIT), bays: [0.315, 0.435, 0.555, 0.675].map((s) => s * UNIT) } as const;
/** The desks of the arcade keepers. The last bay of a wing has none: whoever climbs waits there. */
export const DESKS = { z: -15.5, depth: 0.6, width: 2.3, top: 1.02, bays: [0, 1, 2] } as const;
export const KIOSK = { off: 0.725 * UNIT, half: 0.044 * UNIT, front: -12.2, back: -13.95, top: tall(0.172) } as const;
/** The gallery over an arcade. Its roof comes further to the front than outside: nobody works in the rain. */
export const GALLERY = { from: 0.135 * UNIT, to: 0.675 * UNIT, columns: [0.195, 0.335, 0.475, 0.615].map((s) => s * UNIT), front: -15.4, eaves: -15, wall: -17.3, under: tall(0.388), top: tall(0.404) } as const;
/** The glazed room on a gallery, and the leaning pylon at the end of a wing. */
export const PENT = { from: 0.175 * UNIT, to: 0.495 * UNIT, front: -17.6, back: -20.3, eaves: -17.1, under: tall(0.473), top: tall(0.487) } as const;
export const PYLON = { low: [0.695 * UNIT, tall(0.265), -19.25], high: [0.755 * UNIT, tall(0.56), -20.45] } as const;
/** The outside stair of each gallery, along its edge: `foot` and `top` are distances from the middle. */
export const FLIGHT = { z: -13.22, wide: 0.92, count: 30, run: 0.26, foot: 18.9, top: 18.9 - 30 * 0.26, landing: 1.25 } as const;
export const flightsOf = (level: number): { side: Side; stairs: Stairs }[] => (levelOf(level) < 2 ? [] : sides.map((side) => ({ side, stairs: { x: atWing(side, FLIGHT.foot), z: FLIGHT.z, yaw: (-side * Math.PI) / 2, count: FLIGHT.count, run: FLIGHT.run, rise: ARCADE.top / FLIGHT.count, y: 0 } })));

/** The tower behind the globe: its closed base, then one glass stage for each level. */
export const TOWER = { x: MIDDLE, z: -17, half: 0.125 * UNIT, under: tall(0.31), floor: tall(0.332), eaves: 0.131 * UNIT } as const;
export interface TowerStage { floor: number; under: number; roof: number; half: number }
const stages: readonly TowerStage[] = [
  { floor: TOWER.floor, under: tall(0.432), roof: tall(0.448), half: 0.11 * UNIT }, { floor: tall(0.448), under: tall(0.582), roof: tall(0.598), half: 0.085 * UNIT }, { floor: tall(0.598), under: tall(0.722), roof: tall(0.738), half: 0.06 * UNIT },
];
export const stagesAt = (level: number) => stages.slice(0, levelOf(level));
/** The black portal of the colony, in the front of the base. */
export const PORTAL = { x: MIDDLE, z: TOWER.z + TOWER.half, width: 0.09 * UNIT, height: tall(0.235) } as const;
/** What stands on the third stage: drum, spire, red lamp, and the crescent that opens to the sky. */
export const CROWN = { drum: tall(0.735), neck: tall(0.757), tip: tall(0.9), lamp: tall(0.835), y: tall(0.815), wide: 0.085 * UNIT, high: 0.08 * UNIT, from: -1.2 * Math.PI, to: 0.2 * Math.PI } as const;
/** The spiral stair of the tower: fourteen treads and a landing for each turn. */
const R = 0.91, LAP_TREADS = 16, FROM = -Math.PI / 2 - Math.PI / 8;
export const SPIRAL = { x: 22.85, z: -18.1, outer: 1.36, post: 0.1, lap: LAP_TREADS } as const;
export const towerFloors = (level: number): number[] => [0, 1 / 3, 2 / 3, 1].map((k) => k * TOWER.floor).concat(stagesAt(Math.min(2, levelOf(level))).slice(1).map((s) => s.floor));
export const towerStairs = (level: number): Stairs => {
  const floors = towerFloors(level);
  return { x: SPIRAL.x + R * Math.cos(FROM), z: SPIRAL.z - R * Math.sin(FROM), yaw: FROM, count: LAP_TREADS * (floors.length - 1) - 1, run: (2 * Math.PI * R) / LAP_TREADS, rise: 0.17, bend: { r: R, way: -1, lap: LAP_TREADS, floors } };
};

/** The mint globe, its ring and its foot. The desk of the guide is in front of it. */
export const GLOBE = { x: MIDDLE, z: -9.4, y: tall(0.265), radius: 0.048 * UNIT, ring: 0.07 * UNIT, foot: 1.35, square: 0.17 * UNIT } as const;
export const LECTERN = { x: MIDDLE - 1, z: -6.9, width: 1.1, depth: 0.5, top: 1.05 } as const;

/** Metres. The square is as long at the first two levels. A level adds on its own free ground, and what was there never moves. */
export const marketRoom = (level: number): Room => ({ length: levelOf(level) > 2 ? 52.4 : 48, depth: 21.4, height: [11.9, 16.3, 25.2][levelOf(level) - 1]! });
export const DUTY = { x: 1.2, z: -6.2 } as const;
export const levelBoard = (level: number) => ({ x: marketRoom(level).length - 1.25, z: -6.2 });

/** Middle of each counter. */
export const countersAt = (level: number) => [15.4, 36.2, 45.3].slice(0, counterCount(level));
/** A round roof on brass posts, from its middle. Its sides start at `spring`, its top is `rise` higher. */
export interface Vault { x: number; half: number; spring: number; rise: number; front: number; back: number }
/** The striped vault over a whole counter, from its customer to whoever works behind the scales. */
export const VAULT = { half: 4.3, spring: 3.4, rise: 1.9, front: -4.3, back: -12 } as const;
export const PARASOL: Vault = { x: LECTERN.x, half: 1.45, spring: 2.75, rise: 0.6, front: -5.1, back: -7.95 };
export const SAMPLES: Vault = { x: 29.4, half: 2.05, spring: 2.9, rise: 1, front: -3.7, back: -7.2 };
/** The canopy of the auction floor. */
export const TENT: Vault = { x: 6.7, half: 4.25, spring: 3.7, rise: 1.5, front: -4.6, back: -11.9 };
export const vaultsAt = (level: number): Vault[] => [...countersAt(level).map((x) => ({ x, ...VAULT })), PARASOL, SAMPLES, ...(hasFloor(level) ? [TENT] : [])];
/** Height of a vault over a point, nothing beside it. */
export const vaultAt = (v: Vault, x: number, z: number) => { const k = (x - v.x) / v.half; return Math.abs(k) < 1 && z < v.front && z > v.back ? v.spring + v.rise * Math.sqrt(1 - k * k) : null; };
/** Two stands under their own awning: a case of samples goes from one to the other. */
export const stands = [{ x: 28.7, z: -6.2 }, { x: 30.1, z: -6.2 }] as const;

/** What stops a drop over a point: an awning, an arcade, a gallery, a kiosk or the tower. Nothing over the open square. */
export function roofOver(level: number, x: number, z: number): number | null {
  const n = levelOf(level), dx = Math.abs(x - MIDDLE), dz = Math.abs(z - TOWER.z);
  let high = -1;
  const roof = (under: boolean, y: number) => { if (under) high = Math.max(high, y); };
  if (z < ARCADE.edge && z > ARCADE.back) {
    roof(dx > ARCADE.from && dx < ARCADE.to, ARCADE.top);
    if (n > 1) roof(dx > GALLERY.from && dx < GALLERY.to + 0.15 && z < GALLERY.eaves, GALLERY.top);
    if (n > 2) roof(dx > PENT.from && dx < PENT.to && z < PENT.eaves, PENT.top);
  }
  if (dx < 4 && dz < 4) { roof(dx < TOWER.eaves && dz < TOWER.eaves, TOWER.floor); for (const s of stagesAt(n)) roof(dx < s.half + 0.3 && dz < s.half + 0.3, s.roof); }
  if (z < KIOSK.front && z > KIOSK.back) roof(Math.abs(dx - KIOSK.off) < KIOSK.half, KIOSK.top);
  if (n > 2) roof(Math.hypot(x - HOIST.x, z - HOIST.z) < HOIST.radius, HOIST.landing + 2.8);
  if (z > VAULT.back && z < SAMPLES.front) for (const v of vaults[n - 1]!) high = Math.max(high, vaultAt(v, x, z) ?? -1);
  return high < 0 ? null : high;
}

/** One counter from its middle. The counter in front, the column of the scales behind it. */
export const COUNTER = { z: -6.35, width: 2.4, depth: 0.76, top: 1.05, hood: 2.5 } as const;
/** `arm`: from the column to the middle of a pan. `pan`: height of what lies on it. */
export const SCALES = { z: -8, beam: 3.45, arm: 2.2, pan: 0.32, half: 0.76, yoke: 1.98 } as const;
/** The lift of a good at the front, and the one at the back. `low`: where a plate waits under the floor. */
export const LIFT = { front: -6, back: -10, x: 0.7, z: 0.62, low: -1.78 } as const;
/** The two reserves of a pool, one on each side. */
export const COLUMN = { dx: 3.66, z: -9.6, radius: 0.4, foot: 0.42, height: 3.2 } as const;

/** The auction floor: its round dais, its bell, the lectern of whoever leads the sale, and the seats. */
export const DAIS = { x: 7.4, z: -8.6, radius: 1.95, top: 0.95, bell: 1.5, high: 2.45 } as const;
export const ROSTRUM = { x: 4.2, z: -7.2, width: 0.8, depth: 0.46, top: 1.08 } as const;
export const BENCH = { z: -5.5, height: 0.45, pitch: 1.1 } as const;
export const benchesAt = Array.from({ length: BENCHES }, (_, i) => ({ x: DAIS.x + (i - (BENCHES - 1) / 2) * BENCH.pitch, z: BENCH.z, face: Math.PI }));
/** The panoramic lift beside the tower, from the square up to the gallery on the left. */
export const HOIST = { x: 21, z: -11.85, radius: 1, landing: ARCADE.top } as const;
export const has = (level: number) => ({ floor: hasFloor(level), hoist: levelOf(level) > 2 });
const vaults = [1, 2, 3].map(vaultsAt);

/** Behind a barrier in the first view: a split air pipe, or the arch that comes with the works. */
export const TROUBLE = { x: 21.5, z: -3.4, hx: 0.95, hz: 0.5 } as const;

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

/** Where a good that comes in is, `t` laps after it was under the front lift: across the stall, and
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
  return 0.14 + (HOIST.landing - 0.14) * (1 - soft(u, 0.1, 0.35) + soft(u, 0.65, 0.9));
}
