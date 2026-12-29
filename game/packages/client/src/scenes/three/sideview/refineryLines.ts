/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp, screen, stand } from './machines';
import { crystal, liquorOf, shine, tone } from './refineryLooks';
import {
  BATH, BELT, BENCH, BULB, bulbsAt, CELL_TOP, COLUMN_A, COLUMN_B, CONSOLE, consolesAt, COOLERS, DECK, deckEnd, endOf, FAN, LOADER, RACK, RAIL, SILO, STAIR, standsAt, stationsAt, STORE, UPPER, WHEELS,
} from './refineryPlan';
import { STAND_TOP } from './storeCrew';
import { WHEEL } from './tools';
import { flangeOf, pipe } from './waterLine';

/** Tiers of the crystal rack. Its crystals are apart: their number follows the stock. */
export function crystalRack(k: Kit, on: number) {
  const { x, z, width: w, depth: d, tiers, across, pitch, top } = RACK;
  k.part('crystal rack', () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', tone.rust, [x + s * (w / 2 - 0.05), top / 2, z + b * (d / 2 - 0.05)], [0.1, top, 0.1]);
    k.box('paint', tone.rust, [x, top + 0.04, z], [w + 0.06, 0.1, d + 0.06]);
    for (const y of tiers) {
      for (const b of [-1, 1]) k.box('paint', tone.brass, [x, y - 0.09, z + b * (d / 2 - 0.05)], [w - 0.2, 0.1, 0.08]);
      for (let i = 0; i < across; i++) {
        const at = x + (i - (across - 1) / 2) * pitch;
        // A dish for each crystal, on a bar between both beams.
        k.box('steel', tone.iron, [at, y - 0.07, z], [0.12, 0.06, d - 0.18]);
        k.rod('steel', 0x8a9296, [at, y - 0.04, z], [at, y - 0.002, z], 0.2, 0.28, 18);
      }
      lamp(k, hue.white, 2.2 * on, [x, y + 0.98, z + d / 2 - 0.04], [w - 0.3, 0.025, 0.03]);
    }
  });
}
/** Foot of the silo: a closed press makes the cases and sets them on their tray. */
export function caseMaker(k: Kit, on: number) {
  const { z } = BELT, a = BELT.first - 0.95, b = BELT.first + 0.75, mid = (a + b) / 2, w = b - a, top = 1.75;
  k.part('case maker', () => {
    k.box('machine', tone.iron, [a + 0.05, top / 2, z], [0.1, top, 0.86]);
    k.box('machine', 0x4a5459, [mid, top + 0.09, z], [w, 0.18, 0.86], { bevel: 0.04 });
    k.box('machine', 0x4a5459, [mid, top / 2, z + 0.4], [w, top, 0.06]); k.box('machine', 0x4a5459, [mid, top / 2, z - 0.4], [w, top, 0.06]);
    for (let i = 0; i < 8; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [a + 0.12 + i * 0.21, top - 0.1, z + 0.436], [0.21, 0.1, 0.012], { bevel: 0 });
    lamp(k, hue.warm, 3 * on, [mid, top - 0.24, z + 0.436], [w - 0.4, 0.03, 0.012]);
    // The silicon comes down from the hopper of its silo.
    k.box('machine', tone.pipe, [SILO.x + 0.6, 0.52, z - 0.71], [0.4, 0.4, 0.56]);
    k.rod('steel', 0x8a9296, [mid, top + 0.18, z], [mid, top + 0.42, z], 0.24, 0.2, 20);
  });
}
/** One belt from the case maker to the racker. */
export function belt(k: Kit, level: number) {
  const { z, half, y, first } = BELT, from = first - 0.8, to = stationsAt(level).racker + 0.8, mid = (from + to) / 2, long = to - from;
  k.part('belt', () => {
    k.box('rubber', 0x24272a, [mid, y - 0.025, z], [long, 0.05, 2 * half - 0.12], { bevel: 0 });
    for (const s of [-1, 1]) k.box('paint', tone.iron, [mid, y - 0.1, z + s * (half - 0.03)], [long, 0.17, 0.05]);
    for (let x = from + 1.7; x < to; x += 2.2) for (const s of [-1, 1]) k.box('steel', 0x4f5a60, [x, (y - 0.18) / 2, z + s * (half - 0.04)], [0.08, y - 0.18, 0.06]);
    for (let x = from + 0.5; x < to; x += 0.75) k.rod('steel', 0x8d9296, [x, y - 0.09, z - half + 0.07], [x, y - 0.09, z + half - 0.07], 0.035, 0.035, 8);
  });
}
/** Four walls, open above: the cup comes down between them, and its crystal is put in there. */
export function loader(k: Kit, on: number) {
  const { x, z, rim, half } = LOADER, t = 0.08, out = half + t;
  k.part('crystal loader', () => {
    for (const s of [-1, 1]) { k.box('machine', tone.rust, [x + s * (half + t / 2), rim / 2, z], [t, rim, 2 * out]); k.box('machine', tone.rust, [x, rim / 2, z + s * (half + t / 2)], [2 * half, rim, t]); }
    k.box('machine', tone.iron, [x, 0.5, z], [2 * half, 1, 2 * half]);
    for (const s of [-1, 1]) k.box('paint', hue.hazard, [x, rim - 0.06, z + s * (out + 0.012)], [2 * out, 0.12, 0.024]);
    // The hatch where the case of a crystal is brought.
    k.box('steel', 0x7c878c, [x, 1.05, z + out + 0.02], [0.66, 0.6, 0.04]); k.rod('steel', hue.steel, [x - 0.2, 0.86, z + out + 0.07], [x + 0.2, 0.86, z + out + 0.07], 0.018, 0.018, 8);
    lamp(k, hue.warm, 4 * on, [x, 1.5, z + out + 0.012], [0.5, 0.05, 0.02]);
  });
}
/** The bath: its front is glass, its liquor is lit from behind. */
export function bath(k: Kit, kind: Crystal, on: number) {
  const { x, z, width: w, depth: d, low, rim, level } = BATH, front = z + d / 2, back = z - d / 2, { deep, clear } = liquorOf(kind), tall = rim - low;
  k.part('bath', () => {
    k.box('machine', tone.iron, [x, low / 2, z], [w, low, d], { bevel: 0.05 });
    k.box('machine', 0x49545a, [x, low + tall / 2, back + 0.05], [w, tall, 0.1]);
    for (const s of [-1, 1]) k.box('machine', 0x49545a, [x + s * (w / 2 - 0.05), low + tall / 2, z], [0.1, tall, d - 0.2]);
    k.box('gauge', shine(deep, 0.12 + 1.25 * on), [x, (low + level) / 2, back + 0.112], [w - 0.24, level - low - 0.04, 0.012], { bevel: 0 });
    k.box('gauge', shine(clear, 0.1 + 1 * on), [x, level - 0.03, back + 0.122], [w - 0.24, 0.05, 0.012], { bevel: 0 });
    k.box('glass', 0xcfe4ea, [x, low + tall / 2, front - 0.05], [w - 0.2, tall, 0.03], { bevel: 0 });
    for (const s of [-1, 1]) k.box('paint', tone.brass, [x + s * (w / 2 - 0.05), low + tall / 2, front - 0.02], [0.12, tall, 0.08]);
    k.box('paint', tone.brass, [x, low + 0.03, front - 0.02], [w, 0.1, 0.1]); k.box('paint', tone.brass, [x, rim - 0.03, front - 0.02], [w, 0.08, 0.1]);
    for (let i = 1; i < 6; i++) k.box('paint', 0xe9e0ca, [x + w / 2 - 0.2, low + (i * (level - low)) / 6, front - 0.028], [i % 3 ? 0.1 : 0.18, 0.018, 0.008], { bevel: 0 });
    // Heads of the lines that feed it.
    pipe(k, tone.pipe, [[x - 0.7, 1, back + 0.02], [x - 0.7, 1, back - 0.5], [x - 0.7, 5.2, back - 0.5], [x - 0.7, 5.2, -14.7]], 0.08);
  });
  k.part('bath liquor', () => k.box('glass', deep, [x, (low + level) / 2, z + 0.02], [w - 0.24, level - low - 0.02, d - 0.36], { bevel: 0 }));
}
/** Rail of the cup, over the hopper and the bath. */
export function gantry(k: Kit) {
  const { from, to, y, z, apart } = RAIL;
  k.part('cup rail', () => {
    for (const s of [-1, 1]) {
      k.girder('paint', hue.hazard, [from - 0.1, y, z + s * apart], [to + 0.1, y, z + s * apart], 0.2, 0.09);
      for (const x of [from, to]) k.box('paint', tone.iron, [x, (y - 0.1) / 2, z + s * apart], [0.13, y - 0.1, 0.13]);
    }
    for (const x of [from, to]) { k.box('steel', 0x646f74, [x, 0.03, z], [0.3, 0.06, 0.9]); k.box('paint', tone.iron, [x, y - 0.24, z], [0.1, 0.12, 2 * apart - 0.13]); }
  });
}
const ring = (k: Kit, color: number, x: number, y: number, z: number, r: number, t: number) => k.add('paint', color, new T.TorusGeometry(r, t, 8, 34).rotateX(Math.PI / 2).translate(x, y, z));
/** The twin columns, their pearl domes, and the glass strip where the liquor is seen to climb. */
export function columns(k: Kit, plates: Plates, kind: Crystal, level: number, on: number) {
  const { deep } = liquorOf(kind);
  for (const [name, c, n] of [['column A', COLUMN_A, 'A'], ['column B', COLUMN_B, 'B']] as const) k.part(name, () => {
    const { x, z, radius: r, top } = c, front = z + r;
    k.rod('concrete', tone.slab, [x, 0, z], [x, 0.34, z], r + 0.05, r + 0.03, 40);
    k.rod('paint', tone.iron, [x, 0.34, z], [x, 0.7, z], r + 0.02, r + 0.01, 40);
    k.rod('panel', tone.rust, [x, 0.7, z], [x, top, z], r, r, 44);
    for (let y = 1.7, i = 0; y < top - 0.2; y += 1.05, i++) k.rod('steel', i % 2 ? tone.brass : 0x5b646a, [x, y - 0.05, z], [x, y + 0.05, z], r + 0.035, r + 0.035, 44);
    k.add('panel', tone.pearl, new T.SphereGeometry(r, 34, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(x, top, z));
    k.rod('steel', tone.brass, [x, top - 0.06, z], [x, top + 0.06, z], r + 0.06, r + 0.06, 44);
    k.rod('machine', hue.dark, [x, top + r * 0.66, z], [x, top + r * 0.72 + 0.18, z], 0.2, 0.2, 18);
    // A brass frame, then the strip of light behind its glass.
    k.box('paint', tone.brass, [x, (1.2 + top - 0.5) / 2, front + 0.02], [0.34, top - 1.7, 0.14]);
    k.box('gauge', shine(deep, 0.12 + 1.1 * on), [x, (1.2 + top - 0.5) / 2, front + 0.093], [0.2, top - 1.86, 0.012], { bevel: 0 });
    plates.put(n, [x + 0.42, 3.6, front - 0.02], 0.42);
  });
  k.part('column links', () => {
    const a = COLUMN_A, b = COLUMN_B, z = a.z, high = b.top + 1.35;
    // From the bath to the foot of the first column, over the top to the second, and down to the bulbs.
    pipe(k, deep, [[BATH.x + BATH.width / 2, 0.85, -9.75], [14.25, 0.85, -9.75], [14.25, 0.85, z], [a.x - a.radius - 0.03, 0.85, z]], 0.1);
    pipe(k, deep, [[a.x + a.radius + 0.03, 7.45, z], [18.7, 7.45, z], [18.7, high, z], [b.x, high, z], [b.x, b.top + 0.78, z]], 0.1);
    pipe(k, deep, [[b.x - b.radius - 0.03, 3.75, z], [18.9, 3.75, z], [18.9, 3.75, BULB.z], [18.9, BULB.y + BULB.radius + 0.12, BULB.z]], 0.09);
    if (level > 1) {
      pipe(k, tone.pipe, [[b.x + b.radius + 0.03, 5.65, z], [COOLERS.from, 5.65, z]], 0.1);
      pipe(k, tone.pipe, [[COOLERS.from, 7.25, z], [23.55, 7.25, z], [23.55, 7.25, -11.6], [23.55, 3.75, -11.6], [23.55, 3.75, -9.9]], 0.1);
    }
    const last = bulbsAt(level).at(-1)!;
    if (level > 1) k.rod('paint', deep, [18.99, 3.75, -9.9], [last, 3.75, -9.9], 0.08, 0.08, 14);
    for (const x of bulbsAt(level).slice(1)) pipe(k, deep, [[x, 3.75, -9.9], [x, 3.75, BULB.z], [x, BULB.y + BULB.radius + 0.12, BULB.z]], 0.08);
    // The main takes what the bulbs hold to the filling heads.
    const fill = stationsAt(level).fill;
    pipe(k, tone.brass, [[18.9, 0.42, -9.5], [fill, 0.42, -9.5], [fill, 2.9, -9.5], [fill, 2.9, BELT.z - 0.95]], 0.09);
    for (const x of bulbsAt(level)) pipe(k, tone.brass, [[x, BULB.y - BULB.radius - 0.1, BULB.z], [x, 0.42, BULB.z], [x, 0.42, -9.405]], 0.07);
  });
}
/** Steps round the first column, from the floor to the deck. */
export function stairs(k: Kit) {
  const { x, z } = COLUMN_A, { inner, outer, start, turn, steps } = STAIR, rise = DECK.y / steps, mid = (inner + outer) / 2;
  const at = (i: number) => start + ((i + 0.5) * turn) / steps, on = (a: number, r: number, y: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  k.part('spiral stair', () => {
    for (let i = 0; i < steps; i++) {
      const a = at(i), y = (i + 1) * rise - 0.03;
      k.box('steel', 0x6a757a, on(a, mid, y), [outer - inner, 0.05, 0.42], { rot: [0, -a, 0], bevel: 0.01 });
      k.rod('paint', hue.hazard, on(a, outer - 0.03, y), on(a, outer - 0.03, y + 0.98), 0.013, 0.013, 6);
    }
    k.hose('paint', hue.hazard, Array.from({ length: steps }, (_, i) => on(at(i), outer - 0.03, (i + 1) * rise + 0.95)), 0.022, steps * 4, 7);
    k.hose('paint', tone.iron, Array.from({ length: steps }, (_, i) => on(at(i), outer - 0.03, (i + 1) * rise - 0.12)), 0.035, steps * 4, 7);
  });
}
/** A bulb on its four legs. `fill` is lit from inside, and goes dull with the hall. */
export function bulb(k: Kit, x: number, n: number, kind: Crystal, on: number) {
  const { z, y, radius: r } = BULB, { deep, clear } = liquorOf(kind);
  k.part('bulb ' + n, () => {
    k.add('gauge', shine(deep, 0.12 + 0.95 * on), new T.SphereGeometry(r * 0.84, 34, 22).translate(x, y, z));
    k.add('gauge', shine(clear, 0.1 + 0.9 * on), new T.SphereGeometry(r * 0.845, 34, 6, 0, Math.PI * 2, 0, 0.62).translate(x, y, z));
    k.add('glass', 0xd8ecf2, new T.SphereGeometry(r, 40, 26).translate(x, y, z));
    k.add('paint', tone.brass, new T.TorusGeometry(r + 0.03, 0.045, 9, 44).rotateX(Math.PI / 2).translate(x, y - 0.12, z));
    for (const s of [-1, 1]) k.rod('paint', tone.brass, [x, y + s * (r - 0.04), z], [x, y + s * (r + 0.1), z], 0.24, 0.17, 22);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      k.rod('paint', tone.iron, [x + c * (r + 0.02), 0.04, z + s * (r + 0.02)], [x + c * (r + 0.02), y - 0.1, z + s * (r + 0.02)], 0.045, 0.045, 10);
      k.rod('steel', hue.dark, [x + c * (r + 0.02), 0, z + s * (r + 0.02)], [x + c * (r + 0.02), 0.04, z + s * (r + 0.02)], 0.1, 0.1, 12);
    }
  });
}
/** The deck in front of the columns. It goes on over each wing. */
export function deck(k: Kit, level: number, on: number) {
  const { from, y, near, far } = DECK, to = deckEnd(level), mid = (from + to) / 2, long = to - from, z = (near + far) / 2, posts = [15.2, 21.6, 25.6, 30, 33.4, 38.4].filter((x) => x < to);
  k.part('deck', () => {
    k.box('steel', 0x545f65, [mid, y - 0.04, z], [long, 0.08, near - far], { bevel: 0.01 });
    for (const s of [near - 0.06, far + 0.06]) k.box('paint', tone.rust, [mid, y - 0.16, s], [long, 0.16, 0.1]);
    for (const x of posts) for (const s of [near - 0.13, far + 0.11]) k.box('paint', tone.iron, [x, (y - 0.24) / 2, s], [0.13, y - 0.24, 0.13]);
    for (const h of [0.5, 1.02]) k.rod('paint', hue.hazard, [from + 0.05, y + h, near - 0.05], [to - 0.05, y + h, near - 0.05], 0.024, 0.024, 8);
    for (let i = 0, n = Math.round(long / 1.5); i <= n; i++) k.rod('paint', hue.hazard, [from + 0.05 + (i * (long - 0.1)) / n, y, near - 0.05], [from + 0.05 + (i * (long - 0.1)) / n, y + 1.02, near - 0.05], 0.02, 0.02, 7);
    // Behind, the rail leaves the way to the stair open.
    for (const [a, b] of [[from + 0.05, 15.75], [17.05, to - 0.05]] as const) { k.rod('paint', hue.hazard, [a, y + 1.02, far + 0.05], [b, y + 1.02, far + 0.05], 0.022, 0.022, 8); for (let x = a; x <= b + 0.01; x += Math.max(0.6, (b - a) / Math.round((b - a) / 1.9 + 0.5))) k.rod('paint', hue.hazard, [x, y, far + 0.05], [x, y + 1.02, far + 0.05], 0.02, 0.02, 7); }
    for (let x = from + 1; x < to; x += 2.8) lamp(k, hue.warm, 5 * on, [x, y - 0.1, near + 0.002], [0.7, 0.05, 0.02]);
  });
}
/** Two exchangers one above the other on a braced trestle, and the ring of their fan. */
export function coolers(k: Kit, kind: Crystal, on: number) {
  const { from, to, z, radius: r, rows, legs } = COOLERS, { deep } = liquorOf(kind), out = 0.72;
  k.part('trestle', () => {
    for (const x of legs) {
      for (const s of [-1, 1]) { k.girder('paint', tone.rust, [x, 0, z + s * out], [x, rows[1]! + r + 0.2, z + s * out], 0.16, 0.14); k.box('concrete', tone.slab, [x, 0.1, z + s * out], [0.5, 0.2, 0.4]); }
      for (const y of rows) k.box('paint', tone.rust, [x, y - r - 0.11, z], [0.2, 0.18, 2 * out - 0.14]);
    }
    const [a, b] = legs;
    for (const [low, high] of [[0.4, 4.6]] as const) for (const [p, q] of [[low, high], [high, low]] as const) k.rod('paint', tone.rust, [a, p, z - out + 0.02], [b, q, z - out + (p < q ? 0.02 : -0.1)], 0.045, 0.045, 9);
  });
  for (const [i, y] of rows.entries()) k.part('cooler ' + (i + 1), () => {
    k.rod('panel', 0xb9c0bd, [from + 0.4, y, z], [to - 0.4, y, z], r, r, 36);
    for (const s of [from + 0.4, to - 0.4]) k.rod('steel', 0x646f74, [s - 0.05, y, z], [s + 0.05, y, z], r + 0.09, r + 0.09, 36);
    k.rod('paint', tone.rust, [from, y, z], [from + 0.36, y, z], 0.3, r, 30); k.rod('paint', tone.rust, [to - 0.36, y, z], [to, y, z], r, 0.3, 30);
    for (let x = from + 1.1; x < to - 0.8; x += 0.72) k.rod('steel', tone.brass, [x, y, z], [x + 0.05, y, z], r + 0.025, r + 0.025, 36);
    k.box('gauge', shine(deep, 0.1 + 1 * on), [(from + to) / 2, y, z + r + 0.03], [2.6, 0.12, 0.012], { bevel: 0 }); k.box('paint', hue.dark, [(from + to) / 2, y, z + r + 0.005], [2.74, 0.22, 0.036]);
  });
  k.part('cooler bend', () => k.add('paint', tone.pipe, new T.TorusGeometry((rows[1]! - rows[0]!) / 2, 0.12, 12, 24, Math.PI).rotateZ(-Math.PI / 2).translate(to + 0.002, (rows[0]! + rows[1]!) / 2, z)));
  k.part('fan ring', () => {
    const { x, y, z: fz, radius: fr } = FAN;
    k.girder('paint', tone.iron, [x, 0, fz - 0.35], [x, y - fr - 0.02, fz - 0.35], 0.2, 0.18); k.box('steel', hue.dark, [x, 0.03, fz - 0.35], [0.5, 0.06, 0.5]);
    k.add('paint', tone.rust, new T.CylinderGeometry(fr + 0.09, fr + 0.09, 0.5, 38, 1, true).rotateX(Math.PI / 2).translate(x, y, fz - 0.12));
    k.add('paint', tone.brass, new T.TorusGeometry(fr + 0.09, 0.04, 8, 40).translate(x, y, fz + 0.13));
    k.rod('machine', hue.dark, [x, y, fz - 0.36], [x, y, fz - 0.14], 0.2, 0.16, 18);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; k.rod('steel', 0x7e888c, [x + Math.cos(a) * 0.16, y + Math.sin(a) * 0.16, fz - 0.3], [x + Math.cos(a) * (fr + 0.07), y + Math.sin(a) * (fr + 0.07), fz - 0.3], 0.028, 0.028, 7); }
  });
}
/** The last deck, round the first column, with its ladder and its vents. */
export function upperDeck(k: Kit, on: number) {
  const { from, to, y, near, far } = UPPER, mid = (from + to) / 2, long = to - from;
  k.part('upper deck', () => {
    k.box('steel', 0x545f65, [mid, y - 0.04, (near + far) / 2], [long, 0.08, near - far], { bevel: 0.01 });
    k.box('paint', tone.rust, [mid, y - 0.16, near - 0.06], [long, 0.16, 0.1]);
    for (const x of [from + 0.45, to - 0.12]) k.box('paint', tone.iron, [x, (y + DECK.y - 0.24) / 2, DECK.far + 0.18], [0.12, y - DECK.y - 0.24, 0.12]);
    for (const h of [0.5, 1.02]) k.rod('paint', hue.hazard, [from + 0.05, y + h, near - 0.05], [to - 0.05, y + h, near - 0.05], 0.024, 0.024, 8);
    for (let i = 0; i <= 3; i++) k.rod('paint', hue.hazard, [from + 0.05 + (i * (long - 0.1)) / 3, y, near - 0.05], [from + 0.05 + (i * (long - 0.1)) / 3, y + 1.02, near - 0.05], 0.02, 0.02, 7);
    for (const s of [-0.2, 0.2]) k.rod('steel', 0x8f999b, [to - 0.6 + s, DECK.y, DECK.far + 0.18], [to - 0.6 + s, y - 0.09, DECK.far + 0.18], 0.022, 0.022, 7);
    for (let h = DECK.y + 0.3; h < y - 0.2; h += 0.3) k.rod('steel', 0x8f999b, [to - 0.8, h, DECK.far + 0.18], [to - 0.4, h, DECK.far + 0.18], 0.015, 0.015, 6);
    for (const x of [from + 0.8, to - 1.3]) lamp(k, hue.warm, 5 * on, [x, y - 0.1, near + 0.002], [0.6, 0.05, 0.02]);
  });
  k.part('upper vessel', () => {
    // The last cut of the liquor settles in this small dome before it goes to the third bulb.
    k.rod('panel', tone.pearl, [from + 0.75, y + 0.12, -9.1], [from + 0.75, y + 1.1, -9.1], 0.36, 0.36, 28); k.add('panel', tone.pearl, new T.SphereGeometry(0.36, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2).translate(from + 0.75, y + 1.1, -9.1));
    for (const h of [0.02, 0.5, 1.02]) k.rod('steel', tone.brass, [from + 0.75, y + h, -9.1], [from + 0.75, y + h + 0.1, -9.1], 0.39, 0.39, 28);
  });
}
/** A strong arm over the belt, from a post behind it, open in the middle for what goes down. */
function arm(k: Kit, x: number, wide: number, y: number, color: number) {
  const post = BELT.z - 0.62;
  k.box('machine', tone.iron, [x, 0.08, post], [wide + 0.3, 0.16, 0.42]);
  k.box('machine', color, [x, (y + 0.32) / 2, post], [wide, y + 0.32, 0.32], { bevel: 0.04 });
  for (const s of [-1, 1]) k.box('machine', color, [x + s * 0.18, y + 0.1, BELT.z - 0.1], [0.22, 0.4, 0.72]);
}
export const STEM = { heads: 2.85, press: 2.4 } as const;
/** Filling heads, press and test arch: what stands. What moves is in `refinery.ts`. */
export function stations(k: Kit, plates: Plates, level: number, kind: Crystal, on: number) {
  const s = stationsAt(level), { z, half } = BELT, { deep } = liquorOf(kind);
  k.part('filling frame', () => {
    arm(k, s.fill, 0.7, STEM.heads - 0.1, tone.pipe);
    k.box('paint', tone.brass, [s.fill + 0.24, 1.5, z - 0.445], [0.1, 1.5, 0.03]); k.box('gauge', shine(deep, 0.1 + 1.2 * on), [s.fill + 0.24, 1.5, z - 0.424], [0.06, 1.4, 0.012], { bevel: 0 });
  });
  k.part('press frame', () => { arm(k, s.seal, 0.9, STEM.press - 0.1, tone.rust); for (let i = 0; i < 4; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [s.seal - 0.3 + i * 0.2, STEM.press - 0.28, z + 0.266], [0.2, 0.08, 0.012], { bevel: 0 }); });
  k.part('test arch', () => {
    const x = s.test, top = CELL_TOP + 0.52;
    for (const d of [-1, 1]) for (const a of [-0.62, 0.62]) k.box('machine', 0x6d7a80, [x + a, top / 2, z + d * (half + 0.07)], [0.16, top, 0.08]);
    k.box('machine', 0x6d7a80, [x, top + 0.14, z], [1.4, 0.28, 2 * half + 0.22], { bevel: 0.04 });
    screen(k, 0x7affbb, 1.4 * on, [x, top + 0.52, z + 0.3], 0.9, 0.4, 3); k.box('steel', hue.dark, [x, top + 0.36, z + 0.24], [0.3, 0.2, 0.06]);
  });
  k.part('racker', () => {
    const a = s.racker - 0.75, b = s.racker + 0.95, mid = (a + b) / 2, w = b - a, top = 1.95;
    k.box('machine', tone.iron, [b - 0.05, top / 2, z], [0.1, top, 0.94]); k.box('machine', 0x4a5459, [mid, top + 0.09, z], [w, 0.18, 0.94], { bevel: 0.04 });
    for (const d of [-1, 1]) k.box('machine', 0x4a5459, [mid, top / 2, z + d * 0.44], [w, top, 0.06]);
    for (let i = 0; i < 8; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [a + 0.12 + i * 0.21, top - 0.1, z + 0.476], [0.21, 0.1, 0.012], { bevel: 0 });
    // Its lift gives the cells to the rack beside it.
    k.box('machine', tone.pipe, [s.racker + 0.35, 1.9, z - 1.12], [0.7, 3.8, 0.84], { bevel: 0.04 });
    lamp(k, hue.warm, 3 * on, [s.racker + 0.35, 3.5, z - 0.69], [0.4, 0.05, 0.02]);
  });
  plates.put('3', [s.racker + 0.35, 2.8, z - 0.69], 0.4);
}
/** Shelves of the finished cells. */
export function cellRack(k: Kit, x: number, on: number) {
  const { z, width: w, depth: d, tiers } = STORE, top = tiers.at(-1)! + 0.85;
  k.part('cell rack', () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', hue.upright, [x + s * (w / 2 - 0.04), top / 2, z + b * (d / 2 - 0.04)], [0.08, top, 0.08]);
    for (const y of tiers) { k.box('steel', 0x7a858a, [x, y - 0.025, z], [w - 0.18, 0.04, d - 0.02], { bevel: 0.01 }); k.box('paint', hue.beam, [x, y - 0.07, z + d / 2 - 0.02], [w - 0.17, 0.1, 0.05]); lamp(k, hue.white, 2.4 * on, [x, y + 0.7, z + d / 2 - 0.06], [w - 0.3, 0.025, 0.03]); }
    k.box('paint', hue.upright, [x, top + 0.04, z], [w + 0.04, 0.08, d + 0.04]);
  });
}
/** Bench of the ship accessories, its jig, and the rail of its tool. */
export function accessoryBench(k: Kit, x: number, making: boolean, on: number) {
  const { z, top, width: w, depth: d } = BENCH;
  k.part('accessory bench', () => k.at([x, 0, z], 0, (a) => {
    for (const s of [-1, 1]) { a.box('machine', tone.iron, [s * (w / 2 - 0.28), (top - 0.08) / 2, -0.02], [0.52, top - 0.08, d - 0.14]); for (const y of [0.24, 0.5, 0.74]) a.box('steel', 0x9aa3a6, [s * (w / 2 - 0.28), y, d / 2 - 0.08], [0.3, 0.025, 0.025]); }
    a.box('concrete', 0x8a6a45, [0, top - 0.04, 0], [w, 0.08, d]);
    for (const s of [-1, 1]) a.box('paint', tone.rust, [s * (w / 2 - 0.05), top + 0.65, -d / 2 + 0.06], [0.08, 1.3, 0.08]);
    // The tool runs along this rail, over the article.
    a.box('steel', hue.steel, [0, top + 1.32, -d / 2 + 0.06], [w, 0.1, 0.12]);
    a.box('panel', 0x59656a, [0, top + 0.86, -d / 2 + 0.02], [w - 0.2, 0.62, 0.03]);
    for (let i = 0; i < 6; i++) a.rod('steel', i % 2 ? 0x9a3c22 : 0xa9b1b5, [-0.85 + i * 0.34, top + 0.7 + (i % 3) * 0.05, -d / 2 + 0.05], [-0.85 + i * 0.34, top + 1.08, -d / 2 + 0.05], 0.018, 0.018, 7);
    // Its lamp has its own current: it burns while something is made, also when the line stands.
    lamp(a, hue.white, making ? 7 : 0.25 * on, [0, top + 1.42, -d / 2 + 0.16], [w - 0.4, 0.05, 0.1], making ? 'beacon' : 'lamp');
    for (const s of [-0.62, 0.62]) a.box('paint', hue.hazard, [s, top + 0.03, 0.3], [0.1, 0.06, 0.08]);
  }));
}
/** Consoles, wheels and stands: every place where somebody works. */
export function posts(k: Kit, level: number, deep: number, on: number) {
  const { z, depth: d, top } = CONSOLE;
  consolesAt(level).forEach((x, i) => k.part('console ' + i, () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', 0x46565a, [0, (top - 0.05) / 2, -0.02], [0.8, top - 0.05, d - 0.06]); a.box('paint', 0x24353a, [0, top - 0.025, 0], [0.88, 0.05, d]);
    for (const s of [-0.28, 0, 0.28]) lamp(a, s ? hue.warm : 0x7affbb, 2.4 * on, [s, top - 0.2, d / 2 - 0.044], [0.14, 0.05, 0.012]);
  })));
  for (const [name, p] of Object.entries(WHEELS)) if (name !== 'cooler' || level > 1) k.part('wheel post ' + name, () => {
    const x = p.x + Math.sin(p.face) * WHEEL.ahead, at = p.z + Math.cos(p.face) * WHEEL.ahead;
    k.rod('machine', tone.iron, [x, 0, at], [x, 0.62, at], 0.15, 0.11, 18); k.rod('steel', hue.steel, [x, 0.62, at], [x, WHEEL.height - 0.03, at], 0.026, 0.026, 10);
    // Under the belt to what it serves.
    k.rod('paint', name === 'bath' ? deep : tone.pipe, [x, 0.2, at], [x, 0.2, name === 'bath' ? -8.395 : -8], 0.07, 0.07, 12); flangeOf(k, [x, 0.2, at - 0.22], [0, 0, 1], 0.12);
  });
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}
/** Pipes of the back wall, and what waits by the gate. */
export function services(k: Kit, level: number, height: number, kind: Crystal, on: number) {
  const e = endOf(level), { deep } = liquorOf(kind);
  k.part('wall pipes', () => {
    for (const [i, y] of [4.7, 5.2, 5.7].entries()) { k.rod('paint', [tone.rust, tone.brass, tone.pipe][i]!, [0.3, y, -15.2], [12.9, y, -15.2], 0.13, 0.13, 14); }
    for (const x of [1.6, 5, 8.4, 11.8]) k.girder('paint', tone.iron, [x, 0, -15.5], [x, 6.1, -15.5], 0.2, 0.2);
    k.rod('panel', 0x8a9296, [SILO.x, 5.15, SILO.z], [SILO.x, height - 2.1, SILO.z], 0.2, 0.2, 18);
  });
  // Pumps, fuses and air of the line, behind the stations.
  for (let i = 0; i < 4; i++) k.part('cabinet ' + i, () => k.at([e + 1.5 + i * 1.5, 0, -12.4], 0, (a) => {
    a.box('machine', i % 2 ? 0x525e63 : 0x5d696e, [0, 1.35, 0], [1.36, 2.7, 0.9], { bevel: 0.04 });
    a.box('shade', 0x141b1f, [0, 1.9, 0.455], [1, 0.6, 0.02]); for (let j = 0; j < 4; j++) lamp(a, j % 3 ? 0x7affbb : hue.warm, 2.2 * on, [-0.33 + j * 0.22, 1.9, 0.47], [0.1, 0.05, 0.012]);
    for (let j = 0; j < 5; j++) a.box('steel', 0x39444a, [0, 0.5 + j * 0.14, 0.455], [0.9, 0.04, 0.03], { bevel: 0 });
  }));
  k.part('settling drum', () => {
    k.rod('panel', tone.pearl, [e + 9.4, 0.5, -12.6], [e + 9.4, 4.6, -12.6], 0.9, 0.9, 34); k.add('panel', tone.pearl, new T.SphereGeometry(0.9, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(e + 9.4, 4.6, -12.6));
    k.rod('machine', tone.iron, [e + 9.4, 0, -12.6], [e + 9.4, 0.5, -12.6], 1, 0.94, 30); for (const y of [1.4, 2.6, 3.8]) k.rod('steel', tone.brass, [e + 9.4, y, -12.6], [e + 9.4, y + 0.1, -12.6], 0.94, 0.94, 34);
    k.box('gauge', shine(deep, 0.1 + 1 * on), [e + 9.4, 4.25, -11.69], [0.12, 0.5, 0.02], { bevel: 0 });
  });
}
/** A crystal for the rack, or the one that hangs in the cup. */
export const crystalKit = (k: Kit, name: string, kind: Crystal, size: number, on: number) => k.part(name, () => crystal(k, kind, 0.3 * size, 0.95 * size, on));
