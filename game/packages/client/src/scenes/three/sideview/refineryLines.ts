/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import type { Crystal } from '../../../interior/refinery';
import type { Plates } from './frame';
import type { Kit } from './kit';
import { hue, lamp, screen, stand } from './machines';
import { crystal, liquorOf, shine, tone } from './refineryLooks';
import {
  BATH, BELT, BENCH, CELL_TOP, CONSOLE, consolesAt, LOADER, RACK, RAIL, SILO, standsAt, stationsAt, STORE, WHEELS,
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
    pipe(k, tone.pipe, [[x - 0.7, 1, back + 0.02], [x - 0.7, 1, back - 0.5], [x - 0.7, 5.2, back - 0.5], [x - 0.7, 5.2, -11.2], [x - 0.7, 0.01, -11.2]], 0.08);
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
    k.rod('paint', name === 'bath' ? deep : tone.pipe, [x, 0.2, at], [x, 0.2, name === 'bath' ? -8.395 : name === 'cooler' ? -6.48 : -8], 0.07, 0.07, 12); flangeOf(k, [x, 0.2, at - 0.22], [0, 0, 1], 0.12);
  });
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}
export const crystalKit = (k: Kit, name: string, kind: Crystal, size: number, on: number) => k.part(name, () => crystal(k, kind, 0.3 * size, 0.95 * size, on));
