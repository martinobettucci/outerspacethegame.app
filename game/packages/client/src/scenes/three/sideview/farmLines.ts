/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { FoodId } from '@atg/shared';
import * as T from 'three';
import type { FarmLine } from '../../../interior/farm';
import type { Chorus } from './chorus';
import { vessel } from './depotVessels';
import { HARVEST_MAIN, paintOf } from './farmBeds';
import type { LinePlace } from './farmCrew';
import { BEAT, beatAt, dosingAt, LINE, PITCH, RING, shiftOf, VATS } from './farmPlan';
import type { Plates } from './frame';
import { POT } from './homeTools';
import { Kit, type V3 } from './kit';
import { hue, lamp, screen, shadeless } from './machines';
import type { Matter } from './matter';
import { glide } from './standby';
import { flangeOf, pipe } from './waterLine';

/** One food: the colour of its machine, the package that leaves it, and where its belt begins. */
interface Trade { color: number; pack: (k: Kit) => void; from: number }
const { belt, vessels, mast, pot } = LINE, TOP = belt.y;
export const trades: Record<FoodId, Trade> = {
  food_1: {
    color: 0xb07a2e, from: 1,
    pack: (k) => { k.box('concrete', 0xd09a44, [0, 0.055, 0], [0.36, 0.11, 0.28], { bevel: 0.02 }); for (const x of [-0.09, 0.09]) k.box('concrete', 0x9c6c28, [x, 0.111, 0], [0.012, 0.006, 0.26], { bevel: 0 }); k.box('cloth', 0xf0e3c0, [0, 0.055, 0.141], [0.16, 0.07, 0.004], { bevel: 0 }); },
  },
  food_2: {
    color: 0xa8402c, from: 3.5,
    pack: (k) => { k.rod('paint', 0xc23a28, [0, 0, 0], [0, 0.2, 0], 0.095, 0.095, 16); k.rod('paint', 0x8fd6b4, [0, 0.2, 0], [0, 0.245, 0], 0.1, 0.096, 16); k.box('cloth', 0xf0e3c0, [0, 0.1, 0.094], [0.1, 0.09, 0.008], { bevel: 0 }); },
  },
  food_3: {
    color: 0x3f7f9c, from: 4.75,
    pack: (k) => { k.rod('paint', 0xe9e4da, [0, 0, 0], [0, 0.15, 0], 0.1, 0.135, 18); k.rod('paint', 0x3b74c4, [0, 0.15, 0], [0, 0.166, 0], 0.142, 0.142, 18); k.rod('paint', 0xe9e4da, [0, 0.166, 0], [0, 0.171, 0], 0.06, 0.06, 14); },
  },
};
/** What comes out of the mixer, before the oven. */
const dough = (k: Kit) => { k.box('concrete', 0xe0cfa0, [0, 0.055, 0], [0.38, 0.11, 0.3], { bevel: 0.03 }); };
/** Glasses of one line, by the number on their plate. */
export const vesselNo = (line: number, feed: number) => line * 3 + feed + 1;
/** The hatch closes the line. Its shelves show the share of the store that this food fills. */
const HATCH = { from: 7.45, to: 8.75, z: belt.z, half: 0.5, high: 2.42 } as const, SHELVES = [1.5, 1.94] as const;
export const PILES = 6;

/** The deck that carries the containers, the drop of the harvest main and its branch to the machine. */
function supply(k: Kit, x: number, capped: boolean) {
  const { y, z } = vessels, a = x + 0.12, b = x + 5.2;
  for (const px of [a + 0.08, x + 1.8, x + 3.5, b - 0.08]) for (const pz of [z + 0.78, z - 0.78]) k.girder('paint', paintOf.iron, [px, 0, pz], [px, y - 0.14, pz], 0.14, 0.14);
  k.box('steel', 0x5b6a60, [(a + b) / 2, y - 0.07, z], [b - a, 0.14, 1.8]);
  k.box('paint', hue.hazard, [(a + b) / 2, y - 0.07, z + 0.92], [b - a, 0.1, 0.03]);
  const { y: high, z: run } = HARVEST_MAIN, dx = x - 0.2;
  pipe(k, paintOf.harvest, [[dx, high - 0.2, run], [dx, 1.5, run], [dx, 1.5, capped ? -9.6 : -8.3], ...(capped ? [] : [[x + 0.3, 1.5, -8.3] as V3])], 0.09);
  if (capped) flangeOf(k, [dx, 1.5, -9.57], [0, 0, 1], 0.16);
}
/** The three pipes from the containers to the machine. */
function feeds(k: Kit, x: number, to: readonly V3[]) {
  for (const [j, p] of to.entries()) {
    const vx = x + vessels.at[j]!, c = [0x4c5358, paintOf.water, 0x9a8a4c][j]!;
    pipe(k, c, [[vx, vessels.y - 0.14, vessels.z + 0.2], [vx, 2.08 - j * 0.16, vessels.z + 0.2], [vx, 2.08 - j * 0.16, p[2]], [x + p[0], 2.08 - j * 0.16, p[2]], [x + p[0], p[1], p[2]]]
      .filter((q, i, all) => !i || q.some((v, n) => Math.abs(v - all[i - 1]![n]!) > 0.02)) as unknown as V3[], 0.055);
  }
}
/** The belt from the machine to the hatch, with its edge for the hands of the packer. */
function conveyor(k: Kit, x: number, from: number, color: number, on: number) {
  const a = x + from, b = x + HATCH.to - 0.3, mid = (a + b) / 2, half = belt.wide / 2;
  k.box('rubber', 0x23282a, [mid, TOP - 0.03, belt.z], [b - a, 0.06, belt.wide], { bevel: 0.01 });
  for (const s of [-1, 1]) k.box('steel', 0x9aa3a0, [mid, TOP - 0.02, belt.z + s * (half + 0.04)], [b - a, 0.14, 0.06], { bevel: 0.012 });
  for (let px = a + 0.4; px < x + HATCH.from - 0.1; px += 1.15) for (const s of [-1, 1]) k.box('steel', 0x6d777b, [px, (TOP - 0.09) / 2, belt.z + s * (half + 0.04)], [0.06, TOP - 0.09, 0.06]);
  const { from: h0, to: h1, z, half: d, high } = HATCH, hx = x + (h0 + h1) / 2, w = h1 - h0;
  // The cabinet: closed at the height of the belt, glazed above.
  k.box('panel', color, [hx, 0.68, z + d], [w, 1.36, 0.06]);
  k.box('panel', color, [hx, high / 2, z - d], [w, high, 0.06]);
  k.box('panel', color, [x + h1 - 0.03, high / 2, z], [0.06, high, d * 2 - 0.06]);
  k.box('panel', color, [x + h0 + 0.03, 0.4, z], [0.06, 0.8, d * 2 - 0.06]);
  k.box('panel', color, [x + h0 + 0.03, (1.36 + high) / 2, z], [0.06, high - 1.36, d * 2 - 0.06]);
  k.box('paint', hue.dark, [hx, high + 0.03, z], [w + 0.08, 0.08, d * 2 + 0.1]);
  for (const y of SHELVES) k.box('steel', 0x9aa3a0, [hx, y - 0.02, z], [w - 0.13, 0.03, d * 2 - 0.08]);
  for (const s of [-1, 1]) k.box('paint', hue.dark, [hx + s * (w / 2 - 0.04), (1.36 + high) / 2, z + d], [0.08, high - 1.36, 0.06]);
  k.box('glass', 0xbfe5ef, [hx, (1.36 + high) / 2, z + d], [w - 0.17, high - 1.38, 0.02], { bevel: 0 });
  lamp(k, hue.white, 4 * on, [hx, high - 0.05, z + d - 0.1], [w - 0.3, 0.03, 0.05]);
}
const post = (k: Kit, x: number, on: number, color: number) => {
  const { x: dx, z } = LINE.console, cx = x + dx;
  k.box('machine', 0x46565a, [cx, 0.48, z], [0.74, 0.96, 0.4], { bevel: 0.05 });
  k.box('paint', color, [cx, 0.99, z], [0.84, 0.06, 0.48]);
  screen(k, hue.cool, 1.4 * on, [cx, 1.32, z - 0.08], 0.56, 0.36, x);
  k.box('steel', 0x6d777b, [cx, 1.1, z - 0.16], [0.08, 0.18, 0.06]);
};
/** Three lamps one above the other, each at a height of its own: the picture is read without its colours. */
export const mastAt = (x: number, i: number): V3 => [x + mast.x, mast.low + (2 - i) * mast.step, mast.z];
const lampMast = (k: Kit, x: number) => {
  k.box('steel', hue.dark, [x + mast.x, 0.03, mast.z], [0.28, 0.06, 0.28]);
  k.rod('machine', hue.dark, [x + mast.x, 0.06, mast.z], [x + mast.x, mast.low + 3 * mast.step, mast.z], 0.032, 0.032, 10);
  for (let i = 0; i <= 3; i++) k.rod('machine', hue.dark, [x + mast.x, mast.low + i * mast.step - 0.05, mast.z], [x + mast.x, mast.low + i * mast.step, mast.z], 0.11, 0.11, 18);
};

/** The machine of each food, standing on its base. */
const machines: Record<FoodId, (k: Kit, x: number, on: number) => void> = {
  // Mixer, press and oven over one straight belt. All three are hollow: the row goes through.
  food_1: (k, x, on) => {
    const c = trades.food_1.color, z = belt.z;
    const shell = (a: number, b: number, high: number, color: number, ends: readonly boolean[]) => {
      const mid = x + (a + b) / 2, w = b - a;
      for (const s of [-1, 1]) k.box('panel', color, [mid, (0.3 + high) / 2, z + s * 0.34], [w, high - 0.3, 0.06]);
      k.box('panel', color, [mid, high + 0.03, z], [w, 0.06, 0.74]);
      k.box('steel', 0x59636a, [mid, 0.15, z], [w, 0.3, 0.74]);
      for (const [i, shut] of ends.entries()) k.box('panel', color, [x + (i ? b - 0.03 : a + 0.03), shut ? (0.3 + high) / 2 : (1.2 + high) / 2, z], [0.06, shut ? high - 0.3 : high - 1.2, 0.62]);
    };
    shell(0.2, 1.4, 1.75, c, [true, false]);
    k.rod('paint', paintOf.enamel, [x + 0.8, 1.81, z], [x + 0.8, 2.12, z], 0.26, 0.42, 24);
    k.box('panel', c, [x + 0.42, 1.5, -8], [0.36, 0.5, 1.0]);
    // Press: two posts, its head and its cylinder. The plate moves.
    for (const s of [-1, 1]) k.box('steel', 0x8a9294, [x + 2.25, 1.1, z + s * 0.36], [0.22, 2.2, 0.14]);
    k.box('paint', c, [x + 2.25, 2.26, z], [1.1, 0.24, 0.94], { bevel: 0.05 });
    k.rod('machine', hue.dark, [x + 2.25, 2.38, z], [x + 2.25, 2.62, z], 0.17, 0.15, 20);
    k.box('steel', 0x7e8b88, [x + 2.25, 0.8, z], [0.98, 0.1, 0.44]);
    shell(3.05, 4.55, 1.7, 0x7a5a30, [false, false]);
    // Three small windows look into the fire.
    for (const dx of [3.35, 3.8, 4.25]) { k.box('paint', hue.dark, [x + dx, 1.36, z + 0.38], [0.32, 0.22, 0.03]); lamp(k, 0xff8a2a, 5 * on, [x + dx, 1.36, z + 0.398], [0.24, 0.14, 0.01]); }
    k.rod('steel', 0x7d8583, [x + 3.8, 1.76, z], [x + 3.8, 2.0, z], 0.13, 0.13, 16);
    conveyor(k, x, 0.55, c, on);
    feeds(k, x, [[0.62, 1.98, z - 0.2], [0.8, 1.98, z - 0.1], [0.98, 1.98, z - 0.2]]);
  },
  // A kettle, the ring under its filler, the steam vessel behind, then the capper.
  food_2: (k, x, on) => {
    const c = trades.food_2.color, { z, radius: r } = RING, cx = x + RING.x, y = RING_Y;
    k.rod('steel', 0x9aa39f, [x + 0.72, 0.5, z], [x + 0.72, 1.7, z], 0.46, 0.46, 28);
    k.rod('steel', 0x9aa39f, [x + 0.72, 0.28, z], [x + 0.72, 0.5, z], 0.2, 0.46, 28);
    k.rod('paint', c, [x + 0.72, 1.7, z], [x + 0.72, 1.92, z], 0.48, 0.22, 28);
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('steel', 0x59636a, [x + 0.72 + s * 0.3, 0.2, z + d * 0.3], [0.09, 0.4, 0.09]);
    k.rod('paint', hue.dark, [x + 0.72, 1.15, z + 0.44], [x + 0.72, 1.15, z + 0.5], 0.13, 0.13, 18);
    lamp(k, 0xff6a3a, 3 * on, [x + 0.72, 1.15, z + 0.504], [0.14, 0.14, 0.006]);
    // Table of the ring.
    k.rod('machine', 0x46565a, [cx, 0, z], [cx, y - 0.1, z], 0.34, 0.3, 24);
    k.rod('steel', 0x8a9691, [cx, y - 0.1, z], [cx, y - 0.05, z], r - 0.16, r - 0.16, 30);
    // Steam vessel: open in front, the ring goes in on the right and comes out on the left.
    k.box('panel', c, [cx, 1.72, z - r - 0.26], [1.9, 1.3, 0.06]);
    for (const s of [-1, 1]) k.box('panel', c, [cx + s * 0.92, 1.72, z - 0.45], [0.06, 1.3, 0.8]);
    k.box('panel', c, [cx, 2.4, z - 0.47], [1.96, 0.08, 0.92]);
    k.box('paint', hue.dark, [cx, 2.06, z - 0.06], [1.78, 0.5, 0.05]);
    k.box('glass', 0xffd2b0, [cx, 2.06, z - 0.025], [1.4, 0.3, 0.015], { bevel: 0 });
    lamp(k, 0xffa45a, 3 * on, [cx, 2.06, z - 0.034], [1.36, 0.26, 0.004]);
    k.rod('steel', 0x7d8583, [cx, 2.44, z - 0.5], [cx, 2.7, z - 0.5], 0.1, 0.1, 14);
    for (const s of [-1, 1]) k.girder('paint', 0x55665b, [cx + s * 0.86, 0, z - r - 0.2], [cx + s * 0.86, 1.08, z - r - 0.2], 0.1, 0.1);
    // Filler: a pipe from the kettle ends in a guide over the front jar.
    pipe(k, 0xa8a59a, [[x + 0.72, 1.9, z], [x + 0.72, 2.3, z], [x + 0.72, 2.3, z + 0.3], [cx, 2.3, z + 0.3], [cx, 2.3, z + r - 0.02]], 0.05);
    k.box('steel', 0x7d8583, [cx, 2.26, z + r + 0.07], [0.28, 0.2, 0.18]);
    // Capper: it takes a jar from the ring, closes it and puts it on the belt.
    const a = x + 3.15, b = x + 4.35, mid = (a + b) / 2;
    k.box('panel', c, [mid, 0.94, belt.z + 0.36], [b - a, 1.6, 0.06]);
    k.box('panel', c, [mid, 0.94, -8.5], [b - a, 1.6, 0.06]);
    k.box('panel', c, [mid, 1.77, (belt.z + 0.36 - 8.5) / 2], [b - a, 0.06, 1.77]);
    k.box('panel', c, [a + 0.03, 0.62, -7.65], [0.06, 0.96, 1.62]);
    k.box('panel', c, [b - 0.03, 1.5, -7.65], [0.06, 0.48, 1.62]);
    k.box('steel', 0x59636a, [mid, 0.07, -7.65], [b - a, 0.14, 1.7]);
    k.box('paint', hue.dark, [mid, 1.42, belt.z + 0.396], [0.8, 0.34, 0.02]); lamp(k, 0x8fd6b4, 2.4 * on, [mid, 1.42, belt.z + 0.41], [0.7, 0.24, 0.008]);
    conveyor(k, x, 3.4, c, on);
    feeds(k, x, [[0.55, 1.78, z - 0.12], [0.72, 1.84, z - 0.12], [0.89, 1.78, z - 0.12]]);
  },
  // Three glass vats over one trough, the rail of the dosing arm, then the filling head.
  food_3: (k, x, on) => {
    const c = trades.food_3.color, { z, radius: r, low, high, at } = VATS;
    k.box('machine', 0x46565a, [x + 2.35, 0.22, z], [4.1, 0.44, 1.16], { bevel: 0.05 });
    k.box('paint', c, [x + 2.35, 0.36, z + 0.59], [3.9, 0.1, 0.03]);
    for (const vx of at) {
      k.rod('steel', 0x9aa39f, [x + vx, 0.44, z], [x + vx, low, z], r + 0.05, r + 0.05, 32);
      k.rod('lamp', new T.Color(0x5fd8ff).multiplyScalar(2.6 * on), [x + vx, low, z], [x + vx, low + 0.02, z], r - 0.06, r - 0.06, 28);
      k.add('glass', 0xbfe5ef, new T.CylinderGeometry(r, r, high - low, 36, 1, true).translate(x + vx, (high + low) / 2, z));
      for (const y of [low + 0.03, high]) k.add('steel', 0x9aa39f, new T.TorusGeometry(r + 0.012, 0.028, 7, 36).rotateX(Math.PI / 2).translate(x + vx, y, z));
      for (let i = 0; i < 3; i++) { const q = 0.6 + (i * Math.PI * 2) / 3; k.rod('steel', 0x8a9294, [x + vx + Math.cos(q) * (r + 0.05), low, z - Math.sin(q) * (r + 0.05)], [x + vx + Math.cos(q) * (r + 0.05), high, z - Math.sin(q) * (r + 0.05)], 0.014, 0.014, 6); }
    }
    for (const px of [0.2, 4.5]) for (const s of [-1, 1]) k.rod('paint', c, [x + px, 0, z + s * 0.52], [x + px, 2.56, z + s * 0.28], 0.045, 0.04, 10);
    for (const s of [-1, 1]) k.box('steel', 0x8a9294, [x + 2.35, 2.6, z + s * 0.26], [4.5, 0.09, 0.07]);
    // Filling head at the start of the belt.
    const a = x + 4.52, b = x + 5.2, mid = (a + b) / 2;
    for (const s of [-1, 1]) k.box('panel', c, [mid, 0.95, belt.z + s * 0.36], [b - a, 1.6, 0.06]);
    k.box('panel', c, [mid, 1.78, belt.z], [b - a, 0.06, 0.78]);
    k.box('panel', c, [a + 0.03, 0.95, belt.z], [0.06, 1.6, 0.66]);
    k.box('panel', c, [b - 0.03, 1.48, belt.z], [0.06, 0.54, 0.66]);
    k.box('steel', 0x59636a, [mid, 0.07, belt.z], [b - a, 0.14, 0.78]);
    k.box('paint', hue.dark, [mid, 1.4, belt.z + 0.396], [0.5, 0.34, 0.02]); lamp(k, 0x5fd8ff, 2.4 * on, [mid, 1.4, belt.z + 0.41], [0.42, 0.24, 0.008]);
    pipe(k, 0xa8a59a, [[x + 4.38, 0.3, z], [mid, 0.3, z], [mid, 0.3, belt.z - 0.36]], 0.07);
    conveyor(k, x, 4.68, c, on);
    // Its three goods go into the trough under the vats.
    feeds(k, x, at.map((vx) => [vx, 0.3, z - 0.62] as V3));
  },
};
/** Height of the table of the ring. The jars stand on the arms. */
export const RING_Y = 1.36;
export function stove(k: Kit, x: number) {
  const px = x + pot.x, { top, height, radius } = POT;
  k.part('stove', () => {
    k.box('machine', 0x46565a, [px, (top - 0.02) / 2, pot.z], [0.56, top - 0.02, 0.38], { bevel: 0.03 });
    k.box('steel', 0x9aa3a0, [px, top - 0.015, pot.z], [0.6, 0.03, 0.4]);
    for (const s of [-0.15, 0.15]) k.rod('paint', hue.dark, [px + s, 0.8, pot.z + 0.19], [px + s, 0.8, pot.z + 0.22], 0.03, 0.03, 12);
  });
  k.part('pot', () => {
    const tube = (r: number, h: number, y: number, inner = 1) => new T.CylinderGeometry(r, r, h, 24, 1, true).scale(inner, 1, 1).translate(px, y, pot.z);
    k.rod('steel', 0x9aa3a0, [px, top + 0.002, pot.z], [px, top + 0.02, pot.z], radius, radius, 22);
    k.add('steel', 0xa8b0ac, tube(radius, height, top + height / 2));
    k.add('steel', 0x7e8b88, tube(radius - 0.008, height, top + height / 2, -1));
    k.add('cloth', 0xc7a24a, new T.CylinderGeometry(radius - 0.01, radius - 0.01, 0.01, 24).translate(px, top + height * 0.72, pot.z));
    for (const s of [-1, 1]) k.box('steel', 0x59636a, [px + s * (radius + 0.02), top + height * 0.8, pot.z], [0.05, 0.02, 0.09], { bevel: 0.006 });
  });
}

/** What stands still at the place `i` of the row of lines. */
export function linePlace(k: Kit, plates: Plates, i: number, x: number, place: LinePlace, food: FoodId | undefined, on: number) {
  k.part('line ' + (i + 1), () => {
    supply(k, x, place !== 'line');
    if (place === 'line' && food) {
      machines[food](k, x, on); post(k, x, on, trades[food].color); lampMast(k, x);
      plates.put(String(i + 1), [x + (HATCH.from + HATCH.to) / 2, 0.8, HATCH.z + HATCH.half + 0.035], 0.6);
    } else if (place === 'free') {
      // A base with its bolts, two capped pipes and a sign: a machine may stand here.
      k.box('concrete', 0x8d8e80, [x + 4.4, 0.05, -7.6], [7.6, 0.1, 2.2], { bevel: 0.03 });
      k.box('paint', hue.hazard, [x + 4.4, 0.102, -6.56], [7.4, 0.006, 0.08], { bevel: 0 });
      for (let n = 0; n < 6; n++) for (const z of [-8.4, -6.9]) { k.box('steel', 0x7e8b88, [x + 1.1 + n * 1.32, 0.115, z], [0.3, 0.03, 0.3]); for (const s of [-0.1, 0.1]) k.rod('steel', hue.steel, [x + 1.1 + n * 1.32 + s, 0.13, z], [x + 1.1 + n * 1.32 + s, 0.24, z], 0.02, 0.02, 8); }
      for (const [dx, c] of [[1.8, paintOf.water], [2.3, 0xb8a03c]] as const) { k.rod('paint', c, [x + dx, 0.1, -8.95], [x + dx, 0.8, -8.95], 0.07, 0.07, 14); flangeOf(k, [x + dx, 0.82, -8.95], [0, 1, 0], 0.13); }
      k.box('steel', hue.dark, [x + 4.4, 0.13, -7.65], [0.5, 0.06, 0.4]);
      k.rod('steel', hue.steel, [x + 4.4, 0.16, -7.65], [x + 4.4, 1.2, -7.65], 0.035, 0.035, 10);
      k.box('paint', 0x23468c, [x + 4.4, 1.56, -7.62], [0.86, 0.86, 0.06], { bevel: 0.03 });
      for (const size of [[0.5, 0.12, 0.02], [0.12, 0.5, 0.02]] as const) lamp(k, 0xd9cf4a, 0.5 + 1.4 * on, [x + 4.4, 1.56, -7.58], size);
    }
  });
  if (place === 'line' && food) { const y = vessels.y - 0.07; plates.put(String(i + 1), [x + 0.5, y, vessels.z + 0.937], 0.1); }
}

/** The glasses of a line and the shelves of its hatch. They only follow the readings. */
export function lineStore(m: Matter, root: T.Group, k: Kit, plates: Plates, i: number, x: number, line: FarmLine, built: boolean, lit: boolean) {
  const glasses = line.feeds.map(({ resource }, j) => vessel(k, plates, { resource, kind: resource === 'water' ? 'tank' : 'silo', x: x + vessels.at[j]!, y: vessels.y, z: vessels.z, width: vessels.width, height: vessels.height }, vesselNo(i, j), lit, root, m));
  const piles = built ? Array.from({ length: PILES }, (_, n) => {
    const p = new Kit(), wide = HATCH.to - HATCH.from - 0.2, cx = x + HATCH.from + 0.1 + ((n % 3) + 0.5) * (wide / 3), y = SHELVES[Math.floor(n / 3)]!;
    p.part('store pile', () => { for (const z of [-0.26, 0.02]) p.at([cx, y - 0.004, HATCH.z + z], 0, trades[line.food].pack, 0.92); if (line.food === 'food_1') for (const z of [-0.26, 0.02]) p.at([cx, y + 0.1, HATCH.z + z], 0, trades.food_1.pack, 0.92); });
    const g = m.mesh(p, `Pile ${i + 1}.${n + 1}`);
    g.visible = false;
    root.add(g);
    return g;
  }) : [];
  return ({ feeds: now, product }: FarmLine) => {
    let changed = false;
    glasses.forEach((glass, j) => { changed = glass(now[j]!.share) || changed; });
    const full = Math.ceil(product.share * PILES - 1e-9);
    piles.forEach((g, n) => { if (g.visible !== n < full) { g.visible = n < full; changed = true; } });
    return changed;
  };
}
export const hatchBox = (x: number): [V3, V3, V3] => [[x + HATCH.from - 0.05, 0, HATCH.z - 0.55], [x + HATCH.to + 0.05, HATCH.high + 0.1, HATCH.z + 0.56], [x + (HATCH.from + HATCH.to) / 2, 2.2, HATCH.z + 0.52]];

type Pose = (clock: number, now: number) => void;
/** What moves in each machine. The row on the belt starts and ends inside a housing. */
const drives: Record<FoodId, (m: Matter, root: T.Group, heard: Chorus, n: number, x: number, row: (from: number, to: number, draw: (k: Kit) => void) => T.Group) => Pose> = {
  food_1: (m, root, heard, n, x, row) => {
    const k = new Kit(), z = belt.z;
    k.part('press plate', () => {
      k.box('steel', 0xb4bcba, [0, 0.04, 0], [0.92, 0.08, 0.34]);
      k.box('paint', hue.hazard, [0, 0.12, 0], [0.7, 0.08, 0.26]);
      k.rod('steel', 0xc8d0ce, [0, 0.16, 0], [0, 0.96, 0], 0.07, 0.07, 14);
    });
    const plate = shadeless(m.mesh(k, 'Press')), raw = row(1, 3.5, dough), baked = row(4, 7.5, trades.food_1.pack), id = 'press-' + n;
    root.add(plate);
    return (clock, now) => {
      const { steps, down } = beatAt(clock), s = shiftOf(steps) * PITCH;
      raw.position.x = baked.position.x = s;
      plate.position.set(x + 2.25, TOP + 0.113 + 0.34 * (1 - down), z);
      if (now > 0) heard.voice({ id: id + '-oven', clip: 'flare', at: [x + 3.8, 1.36, z], power: 0.18 * Math.sqrt(now) });
      heard.motor(id, 'tray', [x + 2.25, 1.4, z], heard.speed(id, down), 0.8, 0.3);
      if (heard.passes(id + '-hit', down, 0.995)) heard.strike('press', [x + 2.25, TOP, z], 0.42);
    };
  },
  food_2: (m, root, heard, n, x, row) => {
    const { jars, radius: r, z } = RING, cx = x + RING.x, k = new Kit(), f = new Kit(), id = 'ring-' + n;
    k.part('jar ring', () => {
      k.rod('steel', 0xb4bcba, [0, -0.045, 0], [0, 0, 0], r + 0.13, r + 0.13, 40);
      k.rod('paint', hue.hazard, [0, 0, 0], [0, 0.05, 0], 0.18, 0.14, 24);
      for (let i = 0; i < jars; i++) { const a = (i * Math.PI * 2) / jars, px = Math.sin(a) * r, pz = Math.cos(a) * r; k.rod('glass', 0xd9ecec, [px, 0, pz], [px, 0.2, pz], 0.095, 0.095, 16); k.rod('paint', 0xc23a28, [px, 0.004, pz], [px, 0.15, pz], 0.08, 0.08, 14); }
    });
    f.part('filler', () => { f.rod('steel', 0xc8d0ce, [0, 0, 0], [0, 0.5, 0], 0.03, 0.03, 12); f.rod('paint', paintOf.copper, [0, 0, 0], [0, 0.07, 0], 0.024, 0.05, 14); });
    const ring = shadeless(m.mesh(k, 'Jar ring')), nose = shadeless(m.mesh(f, 'Filler')), closed = row(3.5, 7.5, trades.food_2.pack);
    root.add(ring, nose);
    ring.position.set(cx, RING_Y, z);
    return (clock, now) => {
      const { steps, down } = beatAt(clock);
      ring.rotation.y = (steps * Math.PI * 2) / jars;
      closed.position.x = shiftOf(steps) * PITCH;
      nose.position.set(cx, RING_Y + 0.215 + 0.2 * (1 - down), z + r);
      const travel = heard.speed(id, steps);
      heard.motor(id, 'room/jars', [cx, RING_Y, z], travel, 0.8, 0.38);
      heard.motor(id + '-steam', 'room/steam', [cx, 1.72, z - r], travel, 0.8, 0.2);
      if (now > 0 && down > 0.98) heard.voice({ id: id + '-fill', clip: 'dose', at: [cx, RING_Y + 0.3, z + r], power: 0.3 });
    };
  },
  food_3: (m, root, heard, n, x, row) => {
    const { z, low, at } = VATS, id = 'vats-' + n;
    const paddles = at.map((vx) => {
      const k = new Kit();
      k.part('paddle', () => {
        k.rod('steel', 0xc8d0ce, [0, low + 0.024, 0], [0, 1.6, 0], 0.03, 0.03, 12);
        for (const [i, y] of [0.8, 1.15, 1.5].entries()) for (const s of [-1, 1]) k.box('paint', 0xd6b25a, [s * 0.2 * Math.cos(i), y, -s * 0.2 * Math.sin(i)], [0.34, 0.12, 0.02], { rot: [0.3 * s, i, 0], bevel: 0.006 });
      });
      const p = shadeless(m.mesh(k, 'Paddle')); p.position.set(x + vx, 0, z); root.add(p); return p;
    });
    const k = new Kit(), t = new Kit();
    t.part('dosing trolley', () => { t.box('machine', 0x46565a, [0, 2.7, 0], [0.36, 0.1, 0.62]); for (const s of [-1, 1]) t.box('machine', 0x46565a, [s * 0.13, 2.58, 0], [0.08, 0.14, 0.4]); });
    k.part('dosing arm', () => { k.rod('steel', 0xc8d0ce, [0, 0, 0], [0, 0.72, 0], 0.03, 0.03, 12); k.rod('paint', 0x3b74c4, [0, 0, 0], [0, 0.1, 0], 0.03, 0.055, 14); });
    const trolley = shadeless(m.mesh(t, 'Dosing trolley')), arm = shadeless(m.mesh(k, 'Dosing arm')), pots = row(4.75, 7.75, trades.food_3.pack);
    root.add(trolley, arm);
    return (clock) => {
      const { steps } = beatAt(clock), d = dosingAt(clock), turn = clock * 1.3;
      paddles.forEach((p, i) => { p.rotation.y = i % 2 ? -turn : turn; });
      pots.position.x = shiftOf(steps) * PITCH;
      trolley.position.set(x + d.x, 0, z);
      arm.position.set(x + d.x, 2.16 - 0.36 * d.down, z);
      heard.motor(id, 'room/stir', [x + at[1]!, 1.2, z], heard.speed(id, turn), 1.3, 0.24);
      heard.motor(id + '-arm', 'sampler', [x + d.x, 2.6, z], heard.speed(id + '-arm', d.x), 0.9, 0.24);
      if (heard.passes(id + '-dip', d.down, 0.97)) heard.strike('dip', [x + d.x, 1.9, z], 0.4);
    };
  },
};
/** One flywheel for each line: it stops while its neighbour turns. */
export function lineMotion(m: Matter, root: T.Group, heard: Chorus, i: number, x: number, food: FoodId) {
  const n = i + 1, row = (from: number, to: number, draw: (k: Kit) => void) => {
    const k = new Kit(), count = Math.round((to - from) / PITCH) + 1;
    k.part('pack', () => draw(k));
    const g = shadeless(m.copies(k, 'Row ' + n, Array.from({ length: count }, (_, j) => new T.Matrix4().makeTranslation(x + from + j * PITCH, TOP + 0.002, belt.z))));
    root.add(g);
    return g;
  };
  const pose = drives[food](m, root, heard, n, x, row), id = 'belt-' + n;
  // Two lines side by side never beat together.
  let clock = i * 1.37 * (BEAT / 4), now = 0, first = true;
  return (dt: number, pace: number, direct = false) => {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now;
    pose(clock, now);
    heard.motor(id, 'belt', [x + 6.2, TOP, belt.z], heard.speed(id, beatAt(clock).steps), 0.8, 0.26);
  };
}
