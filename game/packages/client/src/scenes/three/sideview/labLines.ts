/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
import * as T from 'three';
import type { LabRecipe } from '../../../interior/lab';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { finished, jar, LOOKS, shine, tone } from './labLooks';
import {
  bayAt, BELT, BENCH, CONSOLE, consolesAt, CONTROL, CORE, DOSER, endOf, HOUSE, JARS, labRoom, linesOf, RACK, REACTOR, reactorAt, standsAt, TABLE, TANK, TUBE, wheelsAt,
} from './labPlan';
import { hue, lamp, screen, stand } from './machines';
import { STAND_TOP } from './storeCrew';
import { WHEEL } from './tools';
import { flangeOf, pipe } from './waterLine';

const STEEL = 0x9aa6ac;
/** Tiers of the sealed jars. The jars are apart: their number follows the stock. */
export function jarRack(k: Kit, on: number) {
  const { x, z, width: w, depth: d, tiers, top } = JARS;
  k.part('jar rack', () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', tone.carbon, [x + s * (w / 2 - 0.04), top / 2, z + b * (d / 2 - 0.04)], [0.08, top, 0.08]);
    k.box('panel', tone.slate, [x, top / 2 + 0.1, z - d / 2 + 0.02], [w - 0.17, top - 0.3, 0.03]);
    k.box('panel', tone.pearl, [x, top + 0.05, z], [w + 0.06, 0.1, d + 0.06]);
    for (const y of tiers) {
      k.box('steel', 0x7a858a, [x, y - 0.025, z + 0.02], [w - 0.17, 0.04, d - 0.08], { bevel: 0.01 }); k.box('paint', tone.brass, [x, y - 0.05, z + d / 2 - 0.02], [w - 0.17, 0.09, 0.04]);
      lamp(k, tone.ice, 2.4 * on, [x, y + 0.7, z + d / 2 - 0.1], [w - 0.3, 0.025, 0.03]);
    }
  });
}
/** Glass cabin where the ingredient is weighed, its mast, and the hood where the cup is emptied. */
export function dosing(k: Kit, i: number, recipe: LabRecipe, on: number) {
  const x0 = bayAt(i), { from, to, cup, z, back, front, ledge, top } = DOSER, { lid } = reactorAt(i), mid = x0 + (from + to) / 2, w = to - from, c = x0 + cup;
  k.part('dosing ' + (i + 1), () => {
    k.box('machine', tone.carbon, [mid, 0.05, (back + front) / 2], [w - 0.06, 0.1, front - back - 0.06]);
    k.box('machine', tone.slate, [mid, 0.53, (back + front) / 2], [w, 0.86, front - back], { bevel: 0.03 });
    for (const s of [-0.28, 0.28]) { k.box('panel', tone.pearl, [mid + s, 0.52, front + 0.012], [0.5, 0.7, 0.024], { bevel: 0.008 }); k.box('steel', tone.brass, [mid + s, 0.76, front + 0.035], [0.26, 0.025, 0.02], { bevel: 0 }); }
    k.box('panel', tone.pearl, [mid, top - 0.03, (back + ledge) / 2], [w + 0.04, 0.06, ledge - back], { bevel: 0.015 });
    for (const s of [-1, 1]) k.box('glass', 0xcfe8f0, [mid + s * (w / 2 - 0.015), 1.8, (back + front) / 2], [0.02, 1.5, front - back - 0.08], { bevel: 0 });
    k.box('glass', 0xcfe8f0, [mid, 1.4, front - 0.02], [w - 0.06, 0.7, 0.02], { bevel: 0 });
    k.box('steel', 0x6d777b, [mid, 1.8, back + 0.02], [w, 1.54, 0.03]);
    for (const s of [-1, 1]) for (const a of [back + 0.03, front - 0.02]) k.box('paint', tone.brass, [mid + s * (w / 2 - 0.02), 1.8, a], [0.05, 1.56, 0.05]);
    k.box('paint', tone.brass, [mid, 2.58, front - 0.02], [w, 0.06, 0.05]); lamp(k, tone.ice, 5 * on, [mid, 2.53, front - 0.02], [w - 0.2, 0.03, 0.03]);
    // The sealed jar over the balance, and its spout.
    const j = x0 + 0.85;
    k.box('steel', STEEL, [j, 1.93, z - 0.24], [0.3, 0.04, 0.72]); k.at([j, 1.95, z - 0.1], 0, (a) => jar(a, recipe, on));
    k.rod('steel', STEEL, [j + 0.03, 1.91, z - 0.02], [c - 0.21, 1.55, z], 0.045, 0.028, 12);
    // The balance and its reading.
    k.rod('steel', STEEL, [c, top, z], [c, top + 0.05, z], 0.14, 0.12, 20); k.rod('steel', 0xc9d1d4, [c, top + 0.05, z], [c, top + 0.1, z], 0.13, 0.15, 24);
    k.box('machine', tone.carbon, [j + 0.02, top + 0.09, front - 0.16], [0.36, 0.18, 0.08], { bevel: 0.01 }); lamp(k, 0x7affbb, 1.8 * on, [j + 0.02, top + 0.1, front - 0.115], [0.26, 0.08, 0.008]);
    // The mast of the cup, and the closed head at its top.
    const hood = lid + 0.35, high = lid + 1.1, hy = (hood + high) / 2, half = 0.32, near = -10.47, far = -11.32, hz = (near + far) / 2, t = 0.04;
    for (const s of [-0.12, 0.12]) k.rod('steel', 0xc2c8c8, [c + s, top, -11.2], [c + s, high - t, -11.2], 0.018, 0.018, 10);
    k.box('panel', tone.pearl, [c, high - t / 2, hz], [2 * half, t, near - far], { bevel: 0.01 });
    for (const s of [-1, 1]) { k.box('panel', tone.pearl, [c + s * (half - t / 2), hy, hz], [t, high - hood, near - far], { bevel: 0.01 }); k.box('panel', tone.pearl, [c, hy, hz + s * ((near - far) / 2 - t / 2)], [2 * half - 2 * t, high - hood, t], { bevel: 0.01 }); }
    k.box('paint', tone.brass, [c, hood + 0.05, near + 0.008], [2 * half, 0.08, 0.016], { bevel: 0 }); lamp(k, LOOKS[recipe].dust, 2.6 * on, [c, hy + 0.12, near + 0.006], [0.3, 0.05, 0.012]);
    // A post carries the head from the floor.
    k.box('paint', tone.carbon, [c, (hood + 0.1) / 2, far - 0.09], [0.12, hood + 0.1, 0.1]); k.box('paint', tone.carbon, [c, hood + 0.15, far - 0.02], [0.12, 0.1, 0.05]);
  });
}
const circle = (k: Kit, color: number, x: number, y: number, z: number, r: number, t: number, stuff: 'steel' | 'paint' = 'steel', sides = 40) => k.add(stuff, color, new T.TorusGeometry(r, t, 8, sides).rotateX(Math.PI / 2).translate(x, y, z));
/** Slim columns of the third reactor, from its middle. */
export const SLIM = { at: [-0.6, 0, 0.6], radius: 0.27 } as const;
export const GLOBE = { radius: 0.98, y: 1.05 } as const;
/** A closed glass on its pedestal. What moves in it is in `labMoves.ts`. */
export function reactor(k: Kit, plates: Plates, i: number, recipe: LabRecipe, on: number) {
  const { x, deck: F, lid } = reactorAt(i), { z, deck: r } = REACTOR, { kind, deep } = LOOKS[recipe], out = (a: number, d: number, y: number): V3 => [x + Math.cos(a) * d, y, z + Math.sin(a) * d];
  k.part('reactor ' + (i + 1), () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.34, z], 0.95, 0.8, 40); k.rod('machine', tone.slate, [x, 0.34, z], [x, F - 0.2, z], 0.46, 0.46, 32);
    for (let j = 0; j < 3; j++) { const a = Math.PI / 6 + (j * Math.PI * 2) / 3; k.rod('paint', tone.carbon, out(a, 0.72, 0.3), out(a, 0.98, F - 0.22), 0.06, 0.06, 12); }
    k.rod('machine', tone.carbon, [x, F - 0.32, z], [x, F - 0.12, z], 0.7, r - 0.06, 40); k.rod('panel', tone.pearl, [x, F - 0.12, z], [x, F, z], r, r, 44); circle(k, tone.brass, x, F - 0.06, z, r + 0.006, 0.028);
    for (let j = 0; j < 7; j++) lamp(k, tone.amber, 3 * on, out(Math.PI / 2 + (j - 3) * 0.36, r + 0.012, F - 0.06), [0.05, 0.05, 0.05]);
    // The pearl shell behind the glass, and its brass ribs.
    for (let j = -2; j <= 2; j++) { const a = -Math.PI / 2 + j * 0.42; k.box('panel', tone.pearl, out(a, 1.07, F + 1.05), [0.05, 2.1, 0.43], { rot: [0, -a, 0], bevel: 0.01 }); }
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4]) k.rod('paint', tone.brass, out(a, 1.05, F), out(a, 1.05, F + 2.1), 0.03, 0.03, 10);
    // Its closed lid, and the motor on it.
    k.rod('panel', tone.pearl, [x, F + 2.1, z], [x, F + 2.22, z], 1.1, 1.1, 44); k.rod('panel', tone.pearl, [x, F + 2.22, z], [x, lid, z], 1.06, 0.52, 44); circle(k, tone.brass, x, F + 2.16, z, 1.106, 0.024);
    k.rod('machine', tone.slate, [x, lid, z], [x, lid + 0.3, z], 0.26, 0.24, 24); k.rod('steel', tone.brass, [x, lid + 0.3, z], [x, lid + 0.34, z], 0.27, 0.27, 24);
    lamp(k, on ? 0x7affbb : 0x33423c, 2.4 * on, [x, lid + 0.16, z + 0.262], [0.12, 0.05, 0.012]);
    // The slide from the head of the mast.
    k.rod('steel', STEEL, [bayAt(i) + 1.75, lid + 0.6, -10.9], [x - 0.5, lid - 0.02, -11.35], 0.1, 0.1, 16); k.box('steel', STEEL, [bayAt(i) + 1.7, lid + 0.62, -10.9], [0.03, 0.32, 0.3]);
    if (kind === 0) { k.add('glass', 0xd8ecf2, new T.CylinderGeometry(REACTOR.radius, REACTOR.radius, 2.08, 44, 1, true).translate(x, F + 1.05, z)); for (const y of [0.04, 2.06]) circle(k, tone.brass, x, F + y, z, REACTOR.radius + 0.01, 0.03); }
    else if (kind === 1) {
      const { radius: q, y } = GLOBE;
      k.add('glass', 0xf2e6d8, new T.SphereGeometry(q, 40, 26).translate(x, F + y, z));
      for (let j = -3; j <= 3; j++) { const h = j * 0.2, d = Math.sqrt(q * q - h * h) + 0.03; circle(k, 0xb8683a, x, F + y + h, z, d, 0.024); }
      for (const [a, b] of [[0, 0.1], [2, 2.1]] as const) k.rod('paint', tone.brass, [x, F + a, z], [x, F + b, z], 0.36, 0.36, 26);
    } else for (const dx of SLIM.at) {
      k.add('glass', 0xdce6f6, new T.CylinderGeometry(SLIM.radius, SLIM.radius, 1.96, 28, 1, true).translate(x + dx, F + 1.05, z));
      for (const [a, b] of [[0, 0.1], [2, 2.1]] as const) k.rod('paint', tone.brass, [x + dx, F + a, z], [x + dx, F + b, z], SLIM.radius + 0.035, SLIM.radius + 0.035, 28);
      k.add('paint', deep, new T.CylinderGeometry(SLIM.radius + 0.016, SLIM.radius + 0.016, 0.04, 28, 1, true).translate(x + dx, F + 1.05, z));
    }
  });
  plates.put(String(i + 1), [x, F - 0.62, z + 0.5], 0.4);
}
/** The closed housing round the back of a table: packs come in open, go out filled, and change there. */
export function filler(k: Kit, i: number, recipe: LabRecipe, on: number) {
  const x = bayAt(i) + TABLE.dx, { z } = TABLE, { half, back, face, low, top } = HOUSE, t = 0.06, c = tone.slate, { clear, band } = LOOKS[recipe];
  k.part('filler ' + (i + 1), () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.12, z], 0.62, 0.56, 32); k.rod('machine', tone.slate, [x, 0.12, z], [x, TABLE.top - 0.075, z], 0.42, 0.36, 32);
    for (const s of [-1, 1]) k.box('machine', c, [x + s * (half - t / 2), top / 2, z - (back + face) / 2], [t, top, back - face]);
    k.box('machine', c, [x, top / 2, z - back + t / 2], [2 * (half - t), top, t]);
    k.box('panel', tone.pearl, [x, top - 0.04, z - (back + face) / 2], [2 * half + 0.04, 0.08, back - face + 0.04], { bevel: 0.02 });
    k.box('machine', c, [x, (low + top - 0.08) / 2, z - face - t / 2], [2 * (half - t), top - 0.08 - low, t]);
    k.box('shade', tone.joint, [x, (TABLE.top + low) / 2 + 0.01, z - face - t / 2], [1, low - TABLE.top - 0.02, t - 0.02], { bevel: 0 });
    k.box('machine', c, [x, 0.45, z - face - t / 2], [2 * (half - t), 0.9, t]);
    lamp(k, tone.ice, 5 * on, [x, low + 0.02, z - face + 0.02], [2 * half - 0.3, 0.035, 0.03]); k.box('paint', band, [x, top - 0.16, z - face + 0.008], [2 * half - 0.12, 0.08, 0.016], { bevel: 0 });
    // The bars that guide the filling head and the press, and the glass of what is being filled.
    for (const s of [-0.41, 0.41]) { for (const d of [-0.17, 0.17]) k.box('steel', STEEL, [x + s + d, 2.1, z + 0.32], [0.08, 0.14, 0.86], { bevel: 0.01 }); k.box('steel', STEEL, [x + s, 2.1, z + 0.72], [0.42, 0.14, 0.05]); }
    k.box('gauge', shine(clear, 0.15 + 1.2 * on), [x - 0.82, 1.72, z - face + 0.008], [0.12, 0.4, 0.014], { bevel: 0 });
  });
}
/** The packer, its short belt, and the lift that gives the trays to the rack. */
export function packing(k: Kit, plates: Plates, level: number, on: number) {
  const e = endOf(level), { z, half, y } = BELT, c = tone.slate, wall = half + 0.16, t = 0.06;
  k.part('pack belt', () => {
    const a = e + 4.24, b = e + 8.76;
    k.box('rubber', 0x24272a, [(a + b) / 2, y - 0.025, z], [b - a, 0.05, 2 * half - 0.12], { bevel: 0 });
    for (const s of [-1, 1]) k.box('paint', tone.carbon, [(a + b) / 2, y - 0.1, z + s * (half - 0.03)], [b - a, 0.17, 0.05]);
    for (const x of [e + 5.9, e + 6.95]) for (const s of [-1, 1]) k.box('steel', 0x4f5a60, [x, (y - 0.18) / 2, z + s * (half - 0.04)], [0.08, y - 0.18, 0.06]);
    for (let x = a + 0.3; x < b; x += 0.6) k.rod('steel', 0x8d9296, [x, y - 0.09, z - half + 0.07], [x, y - 0.09, z + half - 0.07], 0.035, 0.035, 8);
  });
  // Both hoods are open towards each other, over the belt.
  const hood = (name: string, a: number, b: number, shut: -1 | 1, top: number) => k.part(name, () => {
    const mid = (a + b) / 2, w = b - a, low = y + 0.52, end = shut < 0 ? a : b, mouth = shut < 0 ? b : a;
    for (const s of [-1, 1]) k.box('machine', c, [mid, top / 2, z + s * (wall - t / 2)], [w, top, t]);
    k.box('machine', c, [end - (shut * t) / 2, top / 2, z], [t, top, 2 * (wall - t)]); k.box('machine', c, [mouth + (shut * t) / 2, (low + top) / 2, z], [t, top - low, 2 * (wall - t)]);
    k.box('panel', tone.pearl, [mid, top + 0.04, z], [w + 0.04, 0.08, 2 * wall + 0.04], { bevel: 0.02 });
    k.box('glass', 0xcfe8f0, [mid, 1.2, z + wall + 0.012], [w - 0.4, 0.44, 0.016], { bevel: 0 }); k.box('shade', tone.joint, [mid, 1.2, z + wall + 0.002], [w - 0.34, 0.5, 0.006], { bevel: 0 });
    lamp(k, tone.ice, 3 * on, [mid, 1.54, z + wall + 0.012], [w - 0.4, 0.03, 0.02]); k.box('paint', tone.cobalt, [mid, top - 0.12, z + wall + 0.006], [w - 0.1, 0.08, 0.012], { bevel: 0 });
  });
  hood('packer', e + 4.1, e + 5.5, -1, 1.95); hood('pack lift', e + 7.4, e + 8.9, 1, 1.95);
  k.part('pack lift', () => { k.box('machine', tone.slate, [e + 8.12, 1.7, z - wall - 0.55], [0.92, 3.4, 1.06], { bevel: 0.04 }); lamp(k, tone.amber, 3 * on, [e + 8.12, 3, z - wall - 0.01], [0.5, 0.05, 0.02]); });
  plates.put('A', [e + TUBE.end, 1.72, z + wall + 0.01], 0.2); plates.put('B', [e + 8.15, 1.72, z + wall + 0.01], 0.2);
}
/** Shelves of the finished medicine. */
export function packRack(k: Kit, x: number, on: number) {
  const { z, width: w, depth: d, tiers, top } = RACK;
  k.part('pack rack', () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', tone.carbon, [x + s * (w / 2 - 0.04), top / 2, z + b * (d / 2 - 0.04)], [0.08, top, 0.08]);
    for (const y of tiers) { k.box('steel', 0x7a858a, [x, y - 0.025, z], [w - 0.18, 0.04, d - 0.02], { bevel: 0.01 }); k.box('paint', tone.brass, [x, y - 0.07, z + d / 2 - 0.02], [w - 0.17, 0.09, 0.05]); lamp(k, tone.ice, 2.4 * on, [x, y + 0.56, z + d / 2 - 0.06], [w - 0.3, 0.025, 0.03]); }
    k.box('panel', tone.pearl, [x, top + 0.04, z], [w + 0.04, 0.08, d + 0.04]);
  });
}
/** Table of the samples, one small rack of tubes for each line, and its two screens. */
export function controlTable(k: Kit, level: number, recipe: LabRecipe, on: number) {
  const { z, width: w, depth: d, top } = CONTROL, x = endOf(level) + CONTROL.dx, { clear } = LOOKS[recipe];
  k.part('control table', () => k.at([x, 0, z], 0, (a) => {
    for (const s of [-1, 1]) a.box('machine', tone.slate, [s * (w / 2 - 0.36), (top - 0.06) / 2, -0.03], [0.56, top - 0.06, d - 0.16], { bevel: 0.03 });
    a.box('panel', tone.pearl, [0, top - 0.03, 0], [w, 0.06, d], { bevel: 0.015 });
    for (const s of [-0.75, 0.75]) { screen(a, hue.cool, 1.4 * on, [s, 1.5, -0.24], 0.78, 0.5, s * 3); a.box('steel', 0x6d777b, [s, 1.09, -0.3], [0.08, 0.3, 0.06]); }
    for (const i of linesOf(level)) for (let j = 0; j < 4; j++) { const at = -0.24 + i * 0.24, dz = -0.26 + j * 0.07; if (!j) a.box('steel', STEEL, [at, top + 0.05, -0.155], [0.14, 0.08, 0.3], { bevel: 0.008 }); a.rod('gauge', shine(clear, 0.2 + 0.9 * on), [at, top + 0.092, dz], [at, top + 0.17, dz], 0.02, 0.02, 8); a.rod('paint', LOOKS[recipe].band, [at, top + 0.17, dz], [at, top + 0.2, dz], 0.024, 0.024, 8); }
  }));
}
/** Water, liquor and packs from one machine to the next, and the air of the reactors. */
export function mains(k: Kit, level: number, recipe: LabRecipe, on: number) {
  const e = endOf(level), { deep } = LOOKS[recipe], { height: H } = labRoom(level), rear = -13.6, last = reactorAt(level - 1).x;
  k.part('water main', () => {
    pipe(k, tone.brass, [[TANK.x, 1.6, TANK.z - 1.12], [TANK.x, 1.6, rear], [TANK.x, 0.9, rear], [last, 0.9, rear]], 0.1);
    for (const i of linesOf(level)) { const { x, deck: F } = reactorAt(i); pipe(k, tone.brass, [[x, 0.9, rear], [x, F + 2.3, rear], [x, F + 2.3, -12.68]], 0.075); }
    k.add('paint', tone.brass, new T.SphereGeometry(0.13, 12, 8).translate(last, 0.9, rear));
  });
  for (const i of linesOf(level)) {
    const x0 = bayAt(i), { x, deck: F, lid } = reactorAt(i), z = REACTOR.z;
    k.part('liquor line ' + (i + 1), () => { pipe(k, deep, [[x + REACTOR.deck + 0.05, F - 0.06, z], [x0 + 5.3, F - 0.06, z], [x0 + 5.3, 0.3, z], [x0 + 6.5, 0.3, z], [x0 + 6.5, 2.95, z], [x0 + 6.5, 2.95, -7.9], [x0 + 6.5, HOUSE.top + 0.03, -7.9]], 0.065); flangeOf(k, [x0 + 5.05, F - 0.06, z], [1, 0, 0], 0.12); });
    if (level > 1) k.part('extractor ' + (i + 1), () => {
      pipe(k, tone.frost, [[x, lid + 0.36, z], [x, H - 1.35, z], [x, H - 1.35, -12.92]], 0.17); k.rod('steel', tone.brass, [x, lid + 0.36, z], [x, lid + 0.42, z], 0.21, 0.21, 22);
      k.rod('machine', tone.cobalt, [x, H - 1.35, -12.34], [x, H - 1.35, -12.92], 0.36, 0.36, 26); lamp(k, tone.blue, 3 * on, [x, H - 1.72, -12.63], [0.3, 0.04, 0.2]);
    });
  }
  // The packs leave each housing by its top.
  k.part('pack tube', () => {
    const { y } = TUBE, { z } = BELT, x = (i: number) => bayAt(i) + TUBE.dx;
    k.add('glass', 0xcfe8f0, new T.CylinderGeometry(0.19, 0.19, e + TUBE.end - x(0), 20, 1, true).rotateZ(Math.PI / 2).translate((e + TUBE.end + x(0)) / 2, y, z));
    for (let a = x(0) + 0.9; a < e + 4.6; a += 1.3) k.add('steel', tone.brass, new T.CylinderGeometry(0.205, 0.205, 0.06, 22, 1, true).rotateZ(Math.PI / 2).translate(a, y, z));
    for (const a of [...linesOf(level).map(x), e + TUBE.end]) { k.add('paint', tone.slate, new T.SphereGeometry(0.23, 18, 12).translate(a, y, z)); k.rod('paint', tone.slate, [a, 2.12, z], [a, y, z], 0.19, 0.19, 20); }
  });
}
/** The low plinth of the accessory, its rails, and the board where its ten lamps are. */
export function benchFrame(k: Kit, x: number, on: number) {
  const { z, top, width: w, depth: d, rail } = BENCH;
  k.part('accessory bench', () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', tone.carbon, [0, 0.1, 0], [w - 0.16, 0.2, d - 0.16]); a.box('panel', tone.slate, [0, (top + 0.2) / 2, 0], [w, top - 0.2, d], { bevel: 0.025 });
    for (const s of [-1, 1]) { a.box('steel', STEEL, [0, 0.05, s * rail], [w + 0.4, 0.1, 0.1]); for (const b of [-1, 1]) a.box('paint', hue.hazard, [b * (w / 2 + 0.17), 0.15, s * rail], [0.06, 0.1, 0.12]); }
    a.box('machine', tone.carbon, [0, 1.65, -1.48], [2.7, 3.3, 0.14]); a.box('panel', tone.pearl, [0, 3.34, -1.48], [2.76, 0.08, 0.2]);
    for (const s of [-1, 1]) a.box('paint', tone.brass, [s * 1.33, 1.65, -1.4], [0.05, 3.28, 0.02], { bevel: 0 });
    a.box('shade', tone.joint, [0, 3, -1.4], [2.44, 0.26, 0.02], { bevel: 0 });
    for (let i = 0; i < BENCH.marks; i++) a.box('steel', 0x323a3f, [(i - (BENCH.marks - 1) / 2) * 0.235, 3, -1.384], [0.19, 0.16, 0.012], { bevel: 0 });
    lamp(a, tone.ice, 0.5 * on, [0, 0.27, d / 2 + 0.006], [w - 0.5, 0.04, 0.012]);
  }));
}
/** Consoles, wheels and stands: every place where somebody works. */
export function posts(k: Kit, level: number, recipe: LabRecipe, on: number) {
  const { z, depth: d, top } = CONSOLE, low = (name: string, x: number, at: number) => k.part('console ' + name, () => k.at([x, 0, at], 0, (a) => {
    a.box('machine', tone.slate, [0, (top - 0.05) / 2, -0.02], [0.84, top - 0.05, d - 0.06]); a.box('paint', tone.carbon, [0, top - 0.025, 0], [0.92, 0.05, d]);
    for (const s of [-0.28, 0, 0.28]) lamp(a, s ? tone.ice : 0x7affbb, 2.4 * on, [s, top - 0.2, d / 2 - 0.044], [0.14, 0.05, 0.012]);
  }));
  consolesAt(level).forEach((x, i) => low(String(i), x, z)); for (const s of [-0.5, 0.5]) low('bench ' + (s < 0 ? 1 : 2), endOf(level) + BENCH.dx + s, BENCH.console);
  wheelsAt(level).forEach((p, i) => k.part('wheel post ' + i, () => {
    const at = p.z - WHEEL.ahead, back = i ? -11.5 : -13.46;
    k.rod('machine', tone.carbon, [p.x, 0, at], [p.x, 0.62, at], 0.15, 0.11, 18); k.rod('steel', hue.steel, [p.x, 0.62, at], [p.x, WHEEL.height - 0.03, at], 0.026, 0.026, 10);
    k.rod('paint', i ? LOOKS[recipe].deep : tone.brass, [p.x, 0.3, at], [p.x, 0.3, back], 0.065, 0.065, 12); flangeOf(k, [p.x, 0.3, at - 0.24], [0, 0, 1], 0.12);
    if (!i) { k.rod('paint', tone.brass, [p.x, 0.3, back], [p.x, 0.78, -13.6], 0.065, 0.065, 12); k.add('paint', tone.brass, new T.SphereGeometry(0.085, 12, 8).translate(p.x, 0.3, back)); }
  }));
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}
/** Air, cold and spares along the back wall. */
export function services(k: Kit, level: number, height: number, recipe: LabRecipe, on: number) {
  const e = endOf(level), { depth: D } = labRoom(level);
  // Cold cabinets: a few packs of each day are kept behind their glass.
  for (let i = 0; i < 4; i++) k.part('cold cabinet ' + (i + 1), () => k.at([e + 2 + i * 2.5, 0, -D + 0.94], 0, (a) => {
    a.box('machine', tone.carbon, [0, 0.07, 0], [1.9, 0.14, 0.72]); a.box('panel', i % 2 ? tone.frost : tone.pearl, [0, 1.6, -0.3], [2, 2.92, 0.12]);
    for (const s of [-1, 1]) a.box('panel', i % 2 ? tone.frost : tone.pearl, [s * 0.95, 1.6, 0.06], [0.1, 2.92, 0.6]);
    a.box('panel', tone.slate, [0, 3.12, 0.02], [2.04, 0.14, 0.78], { bevel: 0.03 }); a.box('panel', tone.slate, [0, 0.2, 0.06], [1.8, 0.12, 0.6]);
    for (let j = 0; j < 4; j++) { const y = 0.36 + j * 0.68; a.box('steel', STEEL, [0, y - 0.02, 0.03], [1.79, 0.03, 0.5], { bevel: 0 }); lamp(a, tone.ice, 3 * on, [0, y + 0.6, -0.2], [1.6, 0.03, 0.04]); for (let q = 0; q < 4; q++) if ((q * 3 + j + i) % 4) a.at([-0.63 + q * 0.42, y, 0.02], 0, (b) => finished(b, recipe)); }
    a.box('glass', 0xcfe8f0, [0, 1.62, 0.35], [1.8, 2.82, 0.016], { bevel: 0 }); a.box('steel', tone.brass, [0, 1.62, 0.37], [0.05, 2.7, 0.03]);
  }));
  for (let i = 0; i < 3; i++) k.part('air unit ' + (i + 1), () => k.at([1.6 + i * 3, 0, -D + 1.08], 0, (a) => {
    a.box('machine', i % 2 ? tone.slate : 0x5d6b75, [0, 1.3, 0], [2.3, 2.6, 0.9], { bevel: 0.04 }); a.box('panel', tone.pearl, [0, 2.64, 0], [2.36, 0.08, 0.96]);
    for (let j = 0; j < 9; j++) a.box('steel', 0x39444a, [-0.4, 0.5 + j * 0.16, 0.455], [1.1, 0.05, 0.03], { bevel: 0 });
    for (let j = 0; j < 3; j++) lamp(a, j ? tone.ice : 0x7affbb, 2.4 * on, [0.72, 1.9 - j * 0.16, 0.46], [0.22, 0.05, 0.012]);
    a.rod('panel', tone.frost, [0, 2.68, 0], [0, height - 2.2, 0], 0.24, 0.24, 20);
  }));
  // The brass rail of the building, from its core to the gate.
  k.part('brass rail', () => k.rod('steel', tone.brass, [CORE.x + 1.2, 7.35, -D + 0.7], [e + 15.9, 7.35, -D + 0.7], 0.06, 0.06, 14));
}
