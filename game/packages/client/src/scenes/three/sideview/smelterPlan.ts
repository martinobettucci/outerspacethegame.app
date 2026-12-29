/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
import type { Gap, Room } from './frame';
import { levelOf } from './sidePlan';
import type { Post } from './tools';
import { ease } from './waterPlan';

/** Metres. The matter goes from left to right: vessels, hoist, furnace, one casting line for each
 * level, then the loading bay, always at the right end. Nothing on the left ever moves or grows. */
export const FIRST = 24, WING = 11.2, BAY = 8.2, CLOSE = 9.4;
export const linesAt = (level: number) => Array.from({ length: levelOf(level) }, (_, i) => FIRST + i * WING);
/** Where the loading bay begins. */
export const bayAt = (level: number) => linesAt(level).at(-1)! + CLOSE;
export const smelterRoom = (level: number): Room => ({ length: bayAt(level) + BAY, height: 11.2, depth: 16.4 });
const BACK = Math.PI, LEFT = -Math.PI / 2;

/** What goes in: the good that is worked, then what reduces it, or the fuel that burns it. */
export const FEEDS = [{ x: 3.6, z: -9.2 }, { x: 7, z: -9.2 }] as const;
export const FEED = { width: 2.6, height: 5.2 } as const;
export const BELT = { from: 2.7, to: 9, z: -7.3, half: 0.3, top: 0.62 } as const;
/** Closed box at the end of the belt: it fills the skip, or feeds the burner. */
export const CHARGE = { from: 9, to: 9.9, near: -6.9, far: -10.4, high: 1.95, lip: 1.62 } as const;
export const SHIELD = { x: 7, z: -6.82 } as const;

/** The hoist. Its bucket hangs by its middle between two rails, which are the way of that middle. */
export const HOIST = { z: -10, low: { x: 10.42, y: 1 }, high: { x: 15.62, y: 9.8 }, side: 0.9, rail: 0.56, tip: 2, fill: 4, run: 10, dump: 4.4 } as const;
export const FURNACE = { x: 17, z: -10, throat: 1.3, hopper: { y: 8.1, rim: 8.6 }, bustle: { y: 4.2, r: 2.75 } } as const;
/** Radius of the furnace at a height: plinth, hearth, bosh, shell, throat, hopper. */
export const FURNACE_AT = [[0, 2.1], [1.5, 2.1], [1.5, 1.95], [3.7, 1.95], [4.9, 2.3], [7.6, 1.45], [7.6, 1.3], [8.6, 1.3]] as const;
export const furnaceRadius = (y: number) => {
  for (let i = FURNACE_AT.length - 1; i > 0; i--) {
    const [y0, r0] = FURNACE_AT[i - 1]!, [y1, r1] = FURNACE_AT[i]!;
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
};
export const TAPHOLE = { x: 18.97, y: 3.06, z: -10 } as const;
/** Somebody with a long lance stands here for good. */
export const DECK = { from: 20.15, to: 22.85, y: 1.9, near: -8.7, far: -10.95, post: { x: 21.68, y: 1.9, z: -9.87, face: LEFT } } as const;

/** The channel of molten metal: out of the furnace, then along the back, always downwards. */
export const LAUNDER = { z: -11.5, bend: 20.2, y: 2.62, end: 2.3, half: 0.24, spout: { z: -10.42, y: 2.2 } } as const;
export const launderY = (x: number, level: number) => LAUNDER.y - 0.08 - ((LAUNDER.y - 0.08 - LAUNDER.end) * (x - LAUNDER.bend)) / (linesAt(level).at(-1)! - LAUNDER.bend);

/** One casting line, from the middle of its ladle under the spout. */
export const LADLE = { z: -10, way: 1.9, y: 1.62, r: 0.55, low: -0.57, rim: 0.41, tilt: 1.4, side: 0.78, beam: -0.85 } as const;
export const TUNDISH = { from: 2.02, to: 3.3, half: 0.66, rim: 0.85 } as const;
/** A mould comes up empty inside the closed box that begins at `skirt`, and goes down in the knock-out box at place `last`. */
export const MOULD = { first: 2.66, pitch: 0.9, half: 0.6, top: 0.5, shown: 7, skirt: 0.75, last: 6.4 } as const;
export const HOOD = { from: 4.5, to: 6.7, half: 0.74, low: 0.92, high: 1.62 } as const;
export const KNOCK = { from: 7.9, to: 9.3, near: -9.3, far: -13.25, high: 1.55 } as const;
export const STOVE = { x: 5.4, z: -14.2, r: 1, height: 7.5, chimney: { x: 7, z: -15.62, r: 0.26 } } as const;
export const BLAST = { y: 6.2, z: -12.9, r: 0.28 } as const;
export const FAN = { x: 22.5, y: 4.2, z: -14.1, r: 0.85 } as const;
/** The way of the steel at the back, from each knock-out box to the bundler. */
export const ROLLERS = { z: -12.6, y: 0.75, half: 0.58 } as const;
export const BUNDLER = { from: 0.3, to: 2.3, near: -11.35, far: -13.3, high: 1.95 } as const;

/** The tug takes a bundle in the bay, drives out through the gate, leaves it in the shed, and comes back empty. */
export const TUG = { x: 4.6, z: -12.48, way: 9, load: 14, unload: 11 } as const;
export const gateOf = (level: number): Gap => ({ x: bayAt(level) + TUG.x, width: 4.2, height: 4.4 });
export const SHED = { from: 0.5, to: 3.2, near: -19.9, far: -23 } as const;
export const GLAZED: Gap = { x: 8.2, width: 7, height: 8 };
/** One rack more at each level: a second tier over one of the two that stood there. */
export const RACK = { half: 1.1, deep: 0.62, tier: 1.5, z: -7.7 } as const;
export const racksAt = (level: number) => ([[1.75, 0], [6.95, 0], [6.95, 1], [1.75, 1]] as const).slice(0, levelOf(level) + 1).map(([x, tier]) => ({ x: bayAt(level) + x, y: tier * RACK.tier, z: RACK.z }));

export const BURNER = { from: 10.9, to: 13.9, near: -7.1, far: -8.7, high: 2.6, window: { x: 12.2, y: 1.38, r: 0.62 }, flue: 13.5 } as const;

export const ROSTER = { x: 1.1, z: -6.25 } as const;
export const levelBoard = (level: number) => ({ x: bayAt(level) + 0.35, z: -5.4 });
/** `top` and `front` are those of the shared desk. */
export const DESK = { x: 15.2, z: -5.6, top: 1.05, front: 0.46 } as const;
export const GATE_WHEEL: Post = { x: 9.45, z: -5.9, face: BACK };
export const pourWheel = (x0: number): Post => ({ x: x0 + 2.75, z: -8.35, face: BACK });
export const BENCH = { x: 23.3, z: -5.75, top: 1.02 } as const;
/** A sample goes from the cooled moulds to the scale and back. */
export const STANDS = [5.6, 7.3] as const, STAND_Z = -6.5;
/** A crack, its repair, a new mould and the bricks of a new stove all stand here, in the first picture. */
export const TROUBLE = { x: 20.4, z: -6.35, hx: 1.2, hz: 0.65 } as const;

/** Where the crew waits: one lamp for the floor of the furnace, one for its deck, one for each line. */
export const DUTY = { y: 4.4, hall: { x: 14.6, z: -3.6 }, post: { x: 13.45, z: -6.2 }, deck: { x: 21.9, y: 4.6, z: -9.1 }, deckPost: { x: 23.05, z: -8.5 }, line: { x: 5.2, z: -3.6 }, linePost: { x: 3.85, z: -6.25 } } as const;

const turn = (t: number, lap: number) => ((t % lap) + lap) % lap;
const { low, high } = HOIST, REACH = Math.hypot(high.x - low.x, high.y - low.y);
export const SKIP_LAP = HOIST.fill + 2 * HOIST.run + HOIST.dump;
/** Filled at the foot, run up, tipped over the throat, run down. `load` and `tip` go from 0 to 1,
 * `bell` opens once the bucket has let its charge go. */
export function skipAt(clock: number) {
  const t = turn(clock, SKIP_LAP), { fill, run, dump } = HOIST, up = fill + run, down = up + dump;
  const way = t < up ? ease(t, fill, up) : t < down ? 1 : 1 - ease(t, down, SKIP_LAP), tip = ease(t, up, up + 1.5) - ease(t, down - 1.5, down);
  return {
    way, tip, x: low.x + (high.x - low.x) * way, y: low.y + (high.y - low.y) * way, rolled: way * REACH,
    load: t < up ? Math.min(1, t / fill) : 1 - ease(t, up + 0.9, up + 2.3), falls: t > up + 0.9 && t < up + 2.3, fills: t < fill - 0.3,
    bell: ease(t, down + 0.6, down + 1.8) - ease(t, down + 3.4, down + 4.6),
  };
}

export const CAST = 20;
/** Lines of one smelter pour one after the other. */
export const lineClock = (clock: number, i: number, lines: number) => clock + (i * CAST) / lines;
/** The ladle of one line: filled under its spout, rolled to the tundish, tilted, brought back. */
export function ladleAt(clock: number) {
  const t = turn(clock, CAST), way = ease(t, 6.5, 8.8) - ease(t, 16.4, 18.8), tilt = ease(t, 8.9, 11.3) - ease(t, 14.4, 16.2);
  return { way, x: LADLE.way * way, tilt, fills: t < 6, pours: t > 10.9 && t < 14.4, level: t < 6.2 ? 0.08 + 0.92 * Math.min(1, t / 6) : 1 - 0.92 * Math.min(1, Math.max(0, (t - 10.9) / 3.5)) };
}
/** Places by which the moulds have moved: only while no metal leaves the ladle. */
export const mouldsAt = (clock: number) => Math.floor(clock / CAST) + ease(turn(clock, CAST), 16.4, 18.9);
/** Where the lip of the ladle is, from the middle of the ladle under the spout. */
export function lipAt({ x, tilt }: Pick<ReturnType<typeof ladleAt>, 'x' | 'tilt'>) {
  const a = -tilt * LADLE.tilt, { r, rim } = LADLE;
  return { x: x + r * Math.cos(a) - rim * Math.sin(a), y: LADLE.y + r * Math.sin(a) + rim * Math.cos(a) };
}
/** How warm a mould is: white under the tundish, dark in the knock-out box. */
export const heatAt = (place: number) => Math.max(0, 1 - Math.max(0, place) / 5.6) ** 1.35;
/** Metres a second of the belt at full pace. */
export const RUN = 0.7;
