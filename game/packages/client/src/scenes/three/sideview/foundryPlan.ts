/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** Plan in metres. The three roof bays, portal span and chimney heights
 * follow the silhouette at the scale of the colony building. */
import type { Room } from './frame';
import type { Stairs } from './gait';
import type { Post } from './tools';

export const UNIT = 27, MID = 16.4, LENGTH = 33.35, DEPTH = 20.6;
export const DECK = 3.74, SOFFIT = DECK - 0.34;
export const X = (x: number) => MID + UNIT * x;
export const Y = (y: number) => DECK + UNIT * (y - 0.08);
export const TEETH = [-0.35, -0.17, 0.01].map(X);
export const EDGES = [-0.44, -0.26, -0.08, 0.1].map(X);
export const HALL = { near: -13.1, far: -19.7, rise: 0.42, pitch: 0.18 * UNIT, eave: DECK + 8.32 };
export const VENTS = [DECK + 4.05, DECK + 5.86];
export const FURNACE = { x: 25.9, z: -16.38, radius: 3.375, stack: Y(0.792) };
export const TAP = { x: 26.38, z: -7.08, lip: DECK + 2.45, bottom: DECK + 0.56, end: 29.5 };
export const SKID = { x: MID, z: -9.72, top: DECK + 1.36, half: 0.346 * UNIT };
export const PORTAL = { left: X(-0.432), right: X(0.432), low: Y(0.51), high: Y(0.565), travel: 0.255 * UNIT };
export const TOWER = { x: X(-0.36), z: -17.1, pivot: Y(0.706) };
export const FAN = { x: X(-0.037), z: -13.94, y: Y(0.652), radius: 0.104 * UNIT };
export const PIPE = { x: 30.22, z: -18.64, top: Y(0.885) };
export const MAST = { x: X(-0.2), z: -18.95, top: Y(0.895) };
export const FLIGHT = { x: 8.32, y: 0, z: -5.3, yaw: Math.PI / 2, count: 22, rise: DECK / 22, run: 0.27, half: 0.57 } satisfies Stairs & { half: number };
export const HEAD = FLIGHT.x + FLIGHT.run * FLIGHT.count;
export const DUTY = { x: 1.35, z: -4.85 }, LEVEL = { x: 32.05, z: -4.85 };
export const DESK = { x: 3.94, z: -4.85 }, CHECK = { x: 6.37, z: -4.85 };
export const BADGE = { x: 9.16, z: -2.35 }, GUARD = { x: 12.22, z: -2.35 };
export const BAYS = [15.98, 18.06, 20.14, 22.22], SHELF = -5.33;
export const PLANS = [24.36, 26.28], BENCH_X = 28.95;
export const WHEEL = { x: 24.12, y: DECK, z: -3.64, face: Math.PI } satisfies Post;
export const KEYS = [6.25, 16.92, 19.48, 29.46], KEY_Z = -4.16;
export const LAMPS = [3.4, 10.8, 18.65, 26.2, 31.7];
export const summit = (level: number) => level >= 3 ? MAST.top : FURNACE.stack;
export const foundryRoom = (level: number): Room => ({
  length: LENGTH, depth: DEPTH, height: summit(level), homeZ: -8.2,
});

/** A clearance for the entire drop. Higher equipment takes precedence over
 * the roof. No rain can get into the stairwell or the article bench. */
export function roofOver(level: number, x: number, z: number, dx = 0, dz = 0): number | null {
  const box = (u: number, v: number, w: number, d: number) => Math.abs(x - u) <= w + dx && Math.abs(z - v) <= d + dz;
  if (level >= 3) {
    if (box(MAST.x, MAST.z, 0.22, 0.22)) return MAST.top;
    if (box(PIPE.x, PIPE.z, 0.88, 0.88)) return PIPE.top;
  }
  if (box(FURNACE.x, FURNACE.z, 1.24, 1.24)) return FURNACE.stack;
  if (level >= 2 && box(TOWER.x, TOWER.z, 2.39, 2.37)) return TOWER.pivot + 1.85;
  if (level >= 3 && box(FAN.x, -15.92, 2.92, 2.5)) return FAN.y + 3.98;
  if (level >= 3 && box(MID, SKID.z, UNIT * 0.42, 0.37)) return Y(0.59) + 0.3;
  if (box(MID, SKID.z, UNIT * 0.468, 1.03)) return PORTAL.high + 0.29;
  if (box(TEETH[1]!, (HALL.near + HALL.far) / 2, HALL.pitch * 1.5 + 1.41, 4.1))
    return HALL.eave + HALL.pitch * Math.tan(HALL.rise) + 0.5;
  if (box(21.3, FURNACE.z, 2.35, 0.31)) return HALL.eave;
  if (box(FURNACE.x, FURNACE.z, 4.15, 4.15)) return Y(0.45);
  if (box(MID, SKID.z, SKID.half + 0.25, 3.23)) return PORTAL.low;
  if (box(TAP.x + 0.85, -8.3, 2.89, 4.44)) return TAP.lip + 1.4;
  if (box(LENGTH / 2, -DEPTH / 2, LENGTH / 2, DEPTH / 2)) return DECK;
  return null;
}

/** At full pace the reader crosses the skid and returns in eight seconds.
 * The suspended frame lifts clear at the ends. */
export const gaugeAt = (time: number) => {
  const angle = time * Math.PI / 4;
  return { x: MID - PORTAL.travel * Math.cos(angle), y: DECK + 6.66 + 0.79 * Math.cos(angle) ** 2 };
};
