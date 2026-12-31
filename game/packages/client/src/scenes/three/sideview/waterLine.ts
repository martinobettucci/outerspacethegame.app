/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { WaterRecipe } from '../../../interior/roomPlan';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp, screen, stand } from './machines';
import { STAND_TOP } from './storeCrew';
import { ARM, BENCH, DESK, FEED, FEEDS, MAIN, METER, ROSTER, STANDS, VALVES, WASH } from './waterPlan';
import { ASIDE, LANCE, placeOf, WHEEL } from './tools';

/** Ivory masonry, green cast iron, brass and blue pipes: the colours of the building outside. */
export const tone = { ivory: 0xc9c2ae, iron: 0x35564f, brass: 0xb58a3c, pipe: 0x2c6c8c, rust: 0x8e4822, slab: 0x7d7f7a, water: 0x3fb4dc, deep: 0x1c6f96 } as const;
const PIPE = 0.13;

/** A pipe through points, with a collar at each bend. */
export function pipe(k: Kit, color: number, points: readonly V3[], radius = PIPE) {
  for (let i = 1; i < points.length; i++) k.rod('paint', color, points[i - 1]!, points[i]!, radius, radius, 14);
  for (const p of points.slice(1, -1)) k.add('paint', color, new T.SphereGeometry(radius * 1.32, 12, 8).translate(...p));
}
export const flangeOf = (k: Kit, at: V3, along: V3, radius: number) => {
  const h = 0.035, [x, y, z] = at, [a, b, c] = along;
  k.rod('steel', 0x6f787c, [x - a * h, y - b * h, z - c * h], [x + a * h, y + b * h, z + c * h], radius, radius, 16);
};

/** What comes out of each feed goes down behind it to the drum where both mix. */
export function feedLines(k: Kit, heavy: boolean) {
  k.part('feed lines', () => {
    for (const [i, f] of FEEDS.entries()) {
      const color = i ? (heavy ? 0x6b4c96 : 0x9db4bb) : heavy ? tone.pipe : 0xb8573a, top = FEED.height + 0.75;
      for (const dx of i || heavy ? [0] : [-0.32, 0.32]) pipe(k, color, [[f.x + dx, FEED.height + 0.16, f.z], [f.x + dx, top, f.z], [f.x + dx, top, MAIN.z], [f.x + dx, MAIN.y + 0.35, MAIN.z]], i || !heavy ? 0.1 : 0.2);
    }
  });
}

/** Necks on top of a feed: a pair for hydrogen, one for oxygen, a broad one for water, a lit collar for deuterium. */
export function feedDress(k: Kit, i: number, recipe: WaterRecipe, on: number) {
  const { x, z } = FEEDS[i]!, { height: h, width: w } = FEED, heavy = recipe === 'heavy_water';
  k.part('feed necks ' + i, () => {
    if (i === 0 && !heavy) for (const s of [-0.32, 0.32]) { k.rod('steel', 0x9aa3a6, [x + s, h - 0.35, z], [x + s, h + 0.1, z], 0.16, 0.13, 16); flangeOf(k, [x + s, h + 0.12, z], [0, 1, 0], 0.21); }
    else {
      const r = i === 0 ? 0.36 : 0.2;
      k.rod('steel', 0x9aa3a6, [x, h - 0.35, z], [x, h + 0.1, z], r * 1.15, r, 20); flangeOf(k, [x, h + 0.12, z], [0, 1, 0], r + 0.08);
      if (i === 1 && heavy) k.add('lamp', new T.Color(0xa06bff).multiplyScalar(on ? 3.4 : 0.2), new T.TorusGeometry(0.62, 0.05, 7, 26).rotateX(Math.PI / 2).translate(x, h - 0.12, z));
    }
  });
  k.part('feed lamp ' + i, () => {
    const at: V3 = [x + w * 0.31, h * 0.79, z + w * 0.44];
    k.rod('machine', hue.dark, [at[0], at[1], at[2] - 0.42], [at[0], at[1], at[2]], 0.05, 0.05, 8);
    k.rod('paint', hue.dark, [at[0], at[1], at[2]], [at[0], at[1], at[2] + 0.06], 0.15, 0.15, 18);
    k.rod('lamp', new T.Color(0x5cf1a0).multiplyScalar(on * 1.6 + 0.05), [at[0], at[1], at[2] + 0.06], [at[0], at[1], at[2] + 0.1], 0.11, 0.09, 18);
  });
}

/** The recipe on a panel: its valves stay open for the recipe in use, and capped lines show the other one. */
export function valveBoard(k: Kit, plates: Plates, recipe: WaterRecipe, tagged: boolean, on: number) {
  const { x, z, post } = VALVES, heavy = recipe === 'heavy_water';
  k.part('valve board', () => {
    for (const s of [-0.78, 0.78]) k.girder('paint', hue.dark, [x + s, 0, z], [x + s, 2.35, z], 0.12, 0.14);
    k.box('panel', 0x46585c, [x, 1.5, z], [1.72, 1.62, 0.1]);
    for (const [j, open] of [!heavy, heavy].entries()) {
      const y = 1.86 - j * 0.66, c = open ? (heavy ? 0x8c63d8 : tone.water) : 0x5a6265;
      k.rod('paint', c, [x - 0.7, y, z + 0.16], [x + 0.7, y, z + 0.16], 0.05, 0.05, 12);
      for (const s of [-0.42, 0.06]) k.add('paint', open ? tone.brass : 0x5e3a30, new T.TorusGeometry(0.13, 0.02, 6, 18).translate(x + s, y, z + 0.27));
      lamp(k, open ? 0x7dffba : 0x5a6265, open ? 4 * on : 0.02, [x + 0.52, y + 0.17, z + 0.075], [0.16, 0.06, 0.03]);
      if (tagged) for (const s of [-0.42, 0.06]) k.box('paint', 0xc8281c, [x + s, y - 0.2, z + 0.31], [0.12, 0.2, 0.012], { bevel: 0 });
    }
    lamp(k, hue.warm, 3 * on, [x, 2.35, z + 0.12], [1.3, 0.04, 0.05]);
  });
  plates.put('1', [x - 0.68, 2.12, z + 0.06], 0.2); plates.put('2', [x - 0.68, 1.46, z + 0.06], 0.2);
  k.part('valve spindle', () => {
    const at = [post.x + Math.sin(post.face) * WHEEL.ahead, post.z + Math.cos(post.face) * WHEEL.ahead] as const;
    k.rod('machine', tone.iron, [at[0], 0, at[1]], [at[0], 0.62, at[1]], 0.16, 0.12, 18);
    k.rod('steel', hue.steel, [at[0], 0.62, at[1]], [at[0], WHEEL.height - 0.03, at[1]], 0.026, 0.026, 10);
    k.rod('paint', tone.pipe, [at[0], 0.2, at[1]], [at[0], 0.2, at[1] - 1.9], 0.09, 0.09, 12);
  });
}

/** Lamp column of the pump desk, in its frame. */
export const STACK = { x: 0.8, z: -0.27, y: 1.86, step: 0.17 } as const;
/** Desk of the pumps, with one dial for each. */
export function pumpDesk(k: Kit, on: number, at: { x: number; z: number } = DESK, name = 'pump desk') {
  k.part(name, () => k.at([at.x, 0, at.z], 0, (a) => {
    a.box('machine', 0x46565a, [0, 0.5, -0.03], [2.1, 1, 0.62], { bevel: 0.06 });
    a.box('paint', 0x24353a, [0, DESK.top - 0.035, 0.03], [2.3, 0.07, 0.86]);
    for (const x of [-0.45, 0.45]) screen(a, hue.cool, 1.4 * on, [x, 1.42, -0.2], 0.62, 0.42, x * 5);
    for (const x of [-0.8, 0, 0.8]) a.box('steel', 0x6d777b, [x, 1.2, -0.27], [0.07, 0.3, 0.06]);
    a.box('steel', 0x6d777b, [0, 1.7, -0.27], [1.72, 0.06, 0.06]);
    for (let i = 0; i < 8; i++) a.box('paint', i % 3 ? 0x7b868a : hue.hazard, [-0.98 + i * 0.28, DESK.top + 0.012, 0.36], [0.06, 0.02, 0.05], { bevel: 0 });
    lamp(a, hue.warm, 3 * on, [0, 1.76, -0.22], [1.5, 0.03, 0.05]);
    // Four lamps one above the other: their place tells the state, not only their colour.
    a.rod('machine', hue.dark, [STACK.x, 1.72, STACK.z], [STACK.x, STACK.y + 4 * STACK.step, STACK.z], 0.03, 0.03, 8);
    for (let i = 0; i <= 4; i++) a.rod('machine', hue.dark, [STACK.x, STACK.y + i * STACK.step - 0.012, STACK.z], [STACK.x, STACK.y + i * STACK.step + 0.012, STACK.z], 0.085, 0.085, 16);
  }));
}

export function boards(k: Kit, plates: Plates, level: number, at: { x: number; z: number }, on: number, canUpgrade: boolean, duty: { x: number; z: number } = ROSTER) {
  for (const [post, roster] of [[duty, true], [at, false]] as const) k.part(roster ? 'duty board' : 'level board', () => k.at([post.x, 0, post.z], 0, (a) => {
    a.box('steel', hue.dark, [0, 0.06, 0], [0.86, 0.12, 0.6]);
    a.girder('paint', tone.iron, [0, 0.12, 0], [0, 1.3, 0], 0.2, 0.2);
    a.box('paint', 0x4b625f, [0, 1.56, 0], [1.08, 1.14, 0.22]);
    a.box('shade', 0x101b20, [0, 1.56, 0.12], [0.93, 0.98, 0.04]);
    lamp(a, hue.warm, 3 * on, [0, 2.08, 0.15], [0.89, 0.032, 0.047]);
    if (roster) screen(a, 0x5cf1c2, 1.3 * on, [0, 1.54, 0.19], 0.76, 0.74);
    else {
      if (canUpgrade) for (const s of [-1, 1]) a.rod('paint', hue.hazard, [s * 0.31, 1.72, 0.17], [0, 1.95, 0.17], 0.04);
      plates.put(String(level), [post.x, canUpgrade ? 1.39 : 1.56, post.z + 0.15], 0.48);
    }
  }));
}

export function bench(k: Kit, on: number) {
  const { x, z, top } = BENCH;
  k.part('analysis bench', () => k.at([x, 0, z], 0, (a) => {
    for (const s of [-0.86, 0.86]) for (const d of [-0.28, 0.28]) a.box('steel', 0x7d878a, [s, (top - 0.05) / 2, d], [0.06, top - 0.05, 0.06]);
    a.box('tiles', 0xd9ddd6, [0, top - 0.03, 0.02], [1.94, 0.06, 0.8]);
    a.box('steel', 0x66706f, [0, 0.36, 0], [1.7, 0.04, 0.6]);
    a.box('panel', 0x8a9492, [0, 1.6, -0.34], [1.9, 0.06, 0.24]);
    for (const s of [-0.9, 0.9]) a.box('steel', 0x7d878a, [s, 1.33, -0.34], [0.05, 0.6, 0.05]);
    for (let i = 0; i < 9; i++) {
      const px = -0.72 + i * 0.18, tall = 0.12 + ((i * 7) % 4) * 0.04;
      a.rod('glass', 0xbfe5ef, [px, 1.63, -0.34], [px, 1.63 + tall, -0.34], 0.045, 0.04, 10);
      a.rod('lamp', new T.Color(i % 3 ? tone.water : 0x7affbb).multiplyScalar(0.12 + 0.9 * on), [px, 1.635, -0.34], [px, 1.63 + tall * 0.6, -0.34], 0.034, 0.034, 8);
    }
    screen(a, 0x7affbb, 1.2 * on, [0.6, 1.3, -0.24], 0.44, 0.3, 4);
    a.box('machine', 0x56645f, [-0.52, 1.14, -0.2], [0.42, 0.24, 0.26]);
    lamp(a, hue.white, 3 * on, [0, 1.56, -0.26], [1.6, 0.02, 0.05]);
  }));
  k.part('sample tap', () => {
    // From the main, between the tanks, to the stand of the case.
    const { x, z } = STANDS[1];
    pipe(k, tone.pipe, [[x, MAIN.y + 0.2, MAIN.z], [x, 1.42, MAIN.z], [x, 1.42, z - 0.42], [x, 1.24, z - 0.42]], 0.045);
    k.rod('machine', tone.iron, [x, 0, z - 0.7], [x, 1.37, z - 0.7], 0.05, 0.05, 10);
  });
  for (const [i, s] of STANDS.entries()) k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** Rack of filter plates over its drain, and the swivel of the lance. */
export function washPlace(k: Kit) {
  const { post, rack } = WASH;
  k.part('wash rack', () => {
    k.box('steel', 0x3b4448, [rack, 0.03, post.z], [1.6, 0.06, 1.9]);
    for (let i = -4; i <= 4; i++) k.box('shade', 0x0f1518, [rack + i * 0.16, 0.063, post.z], [0.06, 0.01, 1.7], { bevel: 0 });
    for (const s of [-0.78, 0.78]) k.girder('paint', tone.iron, [rack + 0.42, 0.06, post.z + s], [rack + 0.42, 2.1, post.z + s], 0.1, 0.1);
    for (const y of [0.35, 1.98]) k.box('paint', tone.iron, [rack + 0.42, y, post.z], [0.1, 0.1, 1.5]);
    for (let i = 0; i < 4; i++) {
      const z = post.z - 0.54 + i * 0.36;
      k.box('panel', i === 2 ? 0xd9d4c4 : 0xa8916a, [rack + 0.34, 1.16, z], [0.05, 1.44, 0.32]);
      for (let j = 0; j < 5; j++) k.box('steel', 0x6e7779, [rack + 0.31, 0.58 + j * 0.28, z], [0.02, 0.02, 0.3], { bevel: 0 });
    }
  });
  k.part('lance swivel', () => {
    const [x, , z] = placeOf(post, ASIDE, 0, LANCE.ahead);
    k.rod('machine', tone.iron, [x, 0, z], [x, 0.1, z], 0.22, 0.2, 18);
    k.rod('steel', hue.steel, [x, 0.1, z], [x, LANCE.height - 0.03, z], 0.032, 0.032, 10);
    k.hose('rubber', 0x1d3a4c, [[x, 0.22, z - 0.07], [x - 0.1, 0.09, z - 0.6], [x - 0.5, 0.09, z - 1.2], [x - 0.3, 0.09, z - 1.8], [x - 0.1, 0.4, -7.6]], 0.04, 26, 7);
  });
}

/** Flow meter of the third level: a wide throat with its dial, on two saddles, and its sampling cock. */
export function meter(k: Kit, on: number) {
  const { x, y, z } = METER;
  k.part('flow meter', () => {
    for (const s of [-1.5, 1.5]) { k.box('concrete', tone.slab, [x + s, 0.3, z], [0.5, 0.6, 1.1]); k.box('paint', tone.iron, [x + s, 0.95, z], [0.24, 0.72, 0.8]); }
    for (const s of [-1, 1]) {
      k.rod('paint', tone.pipe, [x + s * 2, y, z], [x + s * 1.2, y, z], 0.5, 0.5, 28);
      k.rod('paint', tone.pipe, [x + s * 1.2, y, z], [x + s * 0.35, y, z], 0.5, 0.28, 28);
      for (const d of [2, 1.2]) flangeOf(k, [x + s * d, y, z], [1, 0, 0], 0.62);
      pipe(k, tone.pipe, [[x + s * 2, y, z], [x + s * 2.3, y, z], [x + s * 2.3, y, MAIN.z], [x + s * 2.3, MAIN.y + 0.2, MAIN.z]], 0.17);
    }
    k.rod('steel', 0xa8b0b0, [x - 0.35, y, z], [x + 0.35, y, z], 0.28, 0.28, 24);
    k.rod('machine', hue.dark, [x, y + 0.26, z], [x, y + 0.92, z], 0.07, 0.07, 10);
    k.rod('paint', tone.ivory, [x, y + 1.42, z - 0.08], [x, y + 1.42, z + 0.08], 0.56, 0.56, 32);
    k.rod('paint', 0x142730, [x, y + 1.42, z + 0.08], [x, y + 1.42, z + 0.1], 0.49, 0.49, 32);
    for (let i = -5; i <= 5; i++) { const a = i * 0.24; k.box('lamp', new T.Color(i > 3 ? 0xffb765 : 0xb7e2e8).multiplyScalar(0.06 + 1.8 * on), [x - 0.41 * Math.sin(a), y + 1.42 + 0.41 * Math.cos(a), z + 0.108], [0.026, i % 5 ? 0.06 : 0.12, 0.012], { rot: [0, 0, a], bevel: 0 }); }
    k.rod('paint', tone.brass, [x + 0.9, y - 0.3, z + 0.3], [x + 0.9, y - 0.3, z + 0.75], 0.03, 0.03, 8);
  });
}

/** Mast and boom of the loading arm, rails and the captive wagon under them. */
export function loadingBay(k: Kit, plates: Plates, x: number, heavy: boolean, on: number) {
  const z = LOAD_Z, mast = x - 2.55, top = LOAD_TOP;
  k.part('loading rails', () => {
    k.box('concrete', 0x5d605d, [x, 0.02, z], [5, 0.04, 2.1], { bevel: 0 });
    for (const s of [-0.62, 0.62]) k.box('steel', hue.steel, [x, 0.1, z + s], [5, 0.12, 0.08]);
    for (const s of [-2.4, 2.4]) k.box('paint', hue.hazard, [x + s, 0.36, z], [0.16, 0.5, 1.6]);
  });
  k.part('wagon', () => {
    for (const s of [-1.35, 1.35]) for (const d of [-0.62, 0.62]) k.rod('steel', 0x3c4346, [x + s, 0.45, z + d - 0.05], [x + s, 0.45, z + d + 0.05], 0.29, 0.29, 20);
    for (const s of [-1.35, 1.35]) k.rod('steel', hue.dark, [x + s, 0.45, z - 0.55], [x + s, 0.45, z + 0.55], 0.06, 0.06, 10);
    k.box('machine', 0x39474a, [x, 0.86, z], [4.2, 0.18, 1.2]);
    for (const s of [-1.25, 1.25]) k.box('paint', tone.iron, [x + s, 1.02, z], [0.24, 0.2, 1.1]);
    k.rod('paint', tone.ivory, [x - 1.75, 1.82, z], [x + 1.75, 1.82, z], 0.74, 0.74, 32);
    for (const s of [-1, 1]) { k.rod('paint', tone.ivory, [x + s * 1.75, 1.82, z], [x + s * 1.98, 1.82, z], 0.74, 0.42, 32); k.rod('paint', tone.rust, [x + s * 1.2, 1.82, z], [x + s * 1.28, 1.82, z], 0.77, 0.77, 32); }
    k.rod('machine', hue.dark, [x, 2.5, z], [x, WAGON_MOUTH, z], 0.3, 0.26, 20);
    k.box('paint', tone.pipe, [x, 1.86, z + 0.745], [1.5, 0.44, 0.03]);
  });
  plates.put(heavy ? 'D₂O' : 'H₂O', [x, 1.86, z + 0.775], 0.34);
  k.part('loading mast', () => {
    k.box('concrete', tone.slab, [mast, 0.15, z - 1.6], [0.9, 0.3, 0.9]);
    k.girder('paint', tone.iron, [mast, 0.3, z - 1.6], [mast, top + 0.7, z - 1.6], 0.34, 0.34);
    k.girder('paint', tone.iron, [mast, top + 0.5, z - 1.42], [mast, top + 0.5, z + 0.1], 0.26, 0.2);
    for (const d of [-0.24, 0.24]) k.girder('paint', hue.hazard, [mast, top + 0.24, z + d], [x + 0.6, top + 0.24, z + d], 0.24, 0.1);
    k.rod('steel', hue.steel, [mast, top + 0.68, z - 1.4], [x - 0.3, top + 0.36, z - 0.22], 0.03, 0.03, 7);
    // Two sleeves guide the pipe that comes down.
    for (const s of [-1, 1]) { k.box('steel', 0x6d777b, [x + s * 0.24, top - 0.1, z], [0.08, 0.5, 0.36]); k.box('steel', 0x6d777b, [x, top - 0.1, z + s * 0.24], [0.4, 0.5, 0.08]); }
    lamp(k, hue.cool, 5 * on, [x - 1.2, top + 0.09, z], [0.9, 0.06, 0.14]);
  });
}
export const LOAD_Z = -9.2, WAGON_MOUTH = 2.86, LOAD_TOP = WAGON_MOUTH + ARM.up + 0.75;
