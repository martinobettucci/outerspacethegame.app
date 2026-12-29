/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import type { Plates } from './frame';
import { insulator, lightOf, tone } from './fuelcellLooks';
import {
  BANK, bankAt, BANKS, BARS, BELL, COIL, CONSOLE, consolesAt, DECK, deckEnd, endOf, FANS, FEED, HOUSE, LANE, MAGAZINE, PACKER, PRESS, RACK, RACKER, SAW, SILO, standsAt, STORE_DX, TANK, TRANSFORMERS, TURRET, WHEELS,
} from './fuelcellPlan';
import type { Kit, V3 } from './kit';
import { hue, lamp, stand } from './machines';
import { STAND_TOP } from './storeCrew';
import { WHEEL } from './tools';
import { flangeOf, pipe } from './waterLine';

const SCREW = 0x8a9296;
const stripes = (k: Kit, from: number, to: number, y: number, z: number, high = 0.1) => { const n = Math.max(2, Math.round((to - from) / 0.22)), w = (to - from) / n; for (let i = 0; i < n; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [from + (i + 0.5) * w, y, z], [w, high, 0.012], { bevel: 0 }); };

/** The crystals lie over the saw, in soft half rounds. Their number follows the stock. */
export function crystalRack(k: Kit, on: number) {
  const { x, z, width: w, depth: d, tiers, across, pitch, low, top } = RACK;
  k.part('crystal rack', () => {
    for (const s of [-1, 1]) for (const b of [-1, 1]) k.box('paint', tone.slate, [x + s * (w / 2 - 0.05), (b < 0 ? 0 : low) + (top - (b < 0 ? 0 : low)) / 2, z + b * (d / 2 - 0.05)], [0.1, top - (b < 0 ? 0 : low), 0.1]);
    k.box('panel', tone.pearl, [x, top + 0.05, z], [w + 0.1, 0.1, d + 0.1]);
    k.box('shade', 0x161c21, [x, (low + top) / 2, z - d / 2 + 0.03], [w - 0.2, top - low, 0.04], { bevel: 0 });
    for (const y of [low, ...tiers.map((t) => t + 0.41)]) if (y < top) { k.box('steel', 0x6b767d, [x, y, z], [w - 0.18, 0.05, d - 0.08]); lamp(k, hue.white, 2 * on, [x, y - 0.035, z + d / 2 - 0.08], [w - 0.3, 0.02, 0.03]); }
    for (const y of tiers) for (let i = 0; i < across; i++) {
      const at = x + (i - (across - 1) / 2) * pitch;
      for (const b of [-0.3, 0.3]) for (const s of [-1, 1]) k.box('cloth', 0x8d9aa0, [at + s * 0.2, y - 0.33, z + b], [0.12, 0.14, 0.16], { rot: [0, 0, s * 0.5] });
    }
  });
}
/** The closed box where a crystal is loaded, the open bed, and the saw behind its window. */
export function saw(k: Kit, on: number) {
  const { from, mouth, bed, to, depth: d, top, axis, blade } = SAW, z = LANE.z, back = z - d / 2, front = z + d / 2;
  const shell = (a: number, b: number, high: number, name: string, color: number, more: () => void) => k.part(name, () => {
    const mid = (a + b) / 2, w = b - a;
    k.box('machine', color, [mid, high - 0.05, z], [w, 0.1, d], { bevel: 0.03 }); k.box('machine', color, [mid, (high - 0.1) / 2, back + 0.04], [w, high - 0.1, 0.08]);
    more();
  });
  shell(from, mouth, 2.2, 'crystal loader', tone.slate, () => {
    const mid = (from + mouth) / 2, w = mouth - from;
    k.box('machine', tone.slate, [mid, 1.05, front - 0.04], [w, 2.1, 0.08]); k.box('machine', tone.slate, [from + 0.04, 1.05, z], [0.08, 2.1, d - 0.16]);
    // The way out for the crystal is open.
    for (const [y, h] of [[0.52, 1.04], [2.02, 0.16]] as const) k.box('machine', tone.slate, [mouth - 0.04, y, z], [0.08, h, d - 0.16]);
    for (const s of [-1, 1]) k.box('machine', tone.slate, [mouth - 0.04, 1.49, z + s * 0.52], [0.08, 0.9, 0.2]);
    k.box('panel', tone.pearl, [mid, 1.2, front + 0.012], [w - 0.4, 1.1, 0.024]); lamp(k, hue.warm, 3 * on, [mid, 1.92, front + 0.012], [w - 0.4, 0.04, 0.02]);
  });
  k.part('saw bed', () => {
    const mid = (mouth + bed) / 2, w = bed - mouth;
    k.box('machine', tone.carbon, [mid, 0.45, z], [w, 0.9, 0.9]);
    for (const s of [-1, 1]) k.box('steel', SCREW, [mid, 1.02, z + s * 0.3], [w, 0.24, 0.08], { rot: [s * -0.5, 0, 0] });
    k.box('paint', tone.ochre, [mid, 0.93, z + 0.46], [w, 0.05, 0.03]);
  });
  shell(bed, to, top, 'saw', tone.slate, () => {
    // Window in front of the disc, and four openings: the bed, the lane, the feeder and nothing else.
    const { x, radius: r } = blade, a = x - r - 0.08, b = x + r + 0.08, lowest = 0.86, highest = 2.26;
    k.box('machine', tone.slate, [(bed + to) / 2, lowest / 2, front - 0.04], [to - bed, lowest, 0.08]); k.box('machine', tone.slate, [(bed + to) / 2, (highest + top - 0.1) / 2, front - 0.04], [to - bed, top - 0.1 - highest, 0.08]);
    for (const [p, q] of [[bed, a], [b, to]] as const) k.box('machine', tone.slate, [(p + q) / 2, (lowest + highest) / 2, front - 0.04], [q - p, highest - lowest, 0.08]);
    k.box('glass', 0xc4dde6, [(a + b) / 2, (lowest + highest) / 2, front - 0.02], [b - a, highest - lowest, 0.02], { bevel: 0 });
    for (const y of [lowest, highest]) k.box('paint', tone.brass, [(a + b) / 2, y, front + 0.012], [b - a + 0.1, 0.06, 0.03]);
    for (const q of [a, b]) k.box('paint', tone.brass, [q, (lowest + highest) / 2, front + 0.012], [0.06, highest - lowest, 0.03]);
    lamp(k, hue.cool, 3 * on, [(a + b) / 2, highest - 0.1, back + 0.1], [b - a, 0.05, 0.03]);
    for (const [y, h] of [[0.5, 1], [2.15, 0.5]] as const) k.box('machine', tone.slate, [bed + 0.04, y, z], [0.08, h, d - 0.16]);
    for (const s of [-1, 1]) k.box('machine', tone.slate, [bed + 0.04, 1.45, z + s * 0.52], [0.08, 0.9, 0.2]);
    // On the right: out for the empty carrier below, out for the slices above.
    for (const [y, h] of [[0.32, 0.64], [1.5, 0.96], [2.31, 0.18]] as const) k.box('machine', tone.slate, [to - 0.04, y, z], [0.08, h, d - 0.16]);
    for (const s of [-1, 1]) k.box('machine', tone.slate, [to - 0.04, 1.32, z + s * 0.58], [0.08, 1.8, 0.08]);
    stripes(k, bed + 0.05, to - 0.05, top - 0.17, front + 0.008);
  });
  k.part('saw spindle', () => { k.rod('machine', hue.dark, [blade.x, axis, front - 0.09], [blade.x, axis, blade.z + 0.015], 0.05, 0.05, 14); });
}
/** An open press: its post stands behind the line, its ram comes down from the arm. */
export function press(k: Kit, on: number) {
  const { x } = PRESS, post = LANE.z - 0.82, y = 3.45;
  k.part('press frame', () => {
    k.box('machine', tone.carbon, [x, 0.1, post], [1.1, 0.2, 0.5]);
    k.box('machine', tone.ochre, [x, y / 2 + 0.2, post], [0.72, y + 0.2, 0.34], { bevel: 0.04 });
    for (const s of [-1, 1]) k.box('machine', tone.ochre, [x + s * 0.2, y, LANE.z - 0.18], [0.24, 0.5, 0.94], { bevel: 0.03 });
    // The rod of the ram goes up between both halves.
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [x + s * 0.22, y + 0.3, LANE.z - 0.18], [0.28, 0.1, 0.94]);
    stripes(k, x - 0.32, x + 0.32, y - 0.17, LANE.z + 0.296);
    // Anvil under the lane.
    k.box('machine', tone.carbon, [x, 0.3, LANE.z], [0.7, 0.58, 0.66]);
    lamp(k, hue.warm, 4 * on, [x, y - 0.29, LANE.z + 0.2], [0.5, 0.04, 0.1]);
  });
}
/** Silicon comes behind the machines from its silo, and leaves this box one plate at a time. */
export function magazine(k: Kit, on: number) {
  const { from, to, low, top } = MAGAZINE, mid = (from + to) / 2, w = to - from, z = LANE.z, d = 0.9, slot = FEED.y;
  k.part('silicon magazine', () => {
    k.box('machine', tone.casing, [mid, top - 0.05, z], [w, 0.1, d], { bevel: 0.03 }); k.box('machine', tone.casing, [mid, low + 0.04, z], [w, 0.08, d]);
    for (const s of [-1, 1]) k.box('machine', tone.casing, [mid, (low + top) / 2, z + s * (d / 2 - 0.03)], [w, top - low - 0.18, 0.06]);
    k.box('machine', tone.casing, [to - 0.03, (low + top) / 2, z], [0.06, top - low - 0.18, d - 0.12]);
    k.box('machine', tone.casing, [from + 0.03, (slot + 0.12 + top - 0.1) / 2, z], [0.06, top - 0.22 - slot, d - 0.12]);
    k.box('machine', tone.casing, [mid - 0.1, 1.6, z - 0.95], [0.3, 3.2, 0.24]); k.box('machine', tone.casing, [mid - 0.1, low + 0.5, z - 0.63], [0.24, 0.3, 0.42]);
    k.box('panel', 0xb9b6ea, [mid, 2.42, z + d / 2 + 0.01], [w - 0.3, 0.22, 0.02]); lamp(k, hue.cool, 3 * on, [mid, 2.22, z + d / 2 + 0.008], [w - 0.3, 0.035, 0.016]);
  });
  k.part('silicon pipe', () => pipe(k, tone.casing, [[SILO.x, SILO.height + 0.02, SILO.z], [SILO.x, 5.75, SILO.z], [SILO.x, 5.75, -11.6], [mid, 5.75, -11.6], [mid, 5.75, z], [mid, top, z]], 0.11));
}
/** Rollers from the saw to the packer. */
export function lane(k: Kit) {
  const { z, y, half } = LANE, from = SAW.to + 0.02, to = PACKER.x - PACKER.half - 0.02, mid = (from + to) / 2;
  k.part('lane', () => {
    for (const s of [-1, 1]) k.box('paint', tone.carbon, [mid, y - 0.09, z + s * (half - 0.02)], [to - from, 0.16, 0.05]);
    for (let x = from + 0.14; x < to; x += 0.3) k.rod('steel', SCREW, [x, y - 0.045, z - half + 0.05], [x, y - 0.045, z + half - 0.05], 0.042, 0.042, 10);
    for (const x of [11.6, 13.45, 15.55, 17.65, 19.75]) for (const s of [-1, 1]) k.box('paint', tone.carbon, [x, (y - 0.17) / 2, z + s * (half - 0.03)], [0.09, y - 0.17, 0.07]);
  });
}
/** One tall leaning bank: brass rings, five bars open towards the viewer, the dark core where the light climbs. */
export function bank(k: Kit, plates: Plates, x: number, n: number, on: number) {
  const at = (s: number, lx = 0, out = 0): V3 => { const p = bankAt(s, out); return [x + lx, p.y, p.z]; }, L = BANK.long, r = BANK.radius;
  const ring = (stuff: 'steel' | 'machine' | 'panel', color: number, s: number, e: number, a: number, b = a) => k.rod(stuff, color, at(s), at(e), a, b, 36);
  k.part('bank ' + n, () => {
    k.box('machine', tone.carbon, [x, 0.4, BANK.z - 0.14], [1.5, 0.8, 1.26], { bevel: 0.05 });
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [x + s * 0.72, 0.5, BANK.z - 0.14], [0.1, 0.94, 1.1]);
    ring('steel', tone.brass, 0.02, 0.38, r + 0.12, r + 0.08); ring('steel', 0x7e898f, 0.38, 0.52, r + 0.02);
    for (const [i, q] of [0.95, 2.1, 3.14, 4.18, 5.33].entries()) { const a = Math.PI / 2 + q, lx = Math.cos(a) * 0.45, out = Math.sin(a) * 0.45; k.rod('panel', i % 2 ? tone.pane : tone.cobalt, at(0.5, lx, out), at(L - 0.5, lx, out), 0.12, 0.12, 14); }
    for (const q of [-0.62, 0.62]) { const lx = Math.sin(q) * 0.58, out = Math.cos(q) * 0.58; k.rod('steel', tone.brass, at(0.4, lx, out), at(L - 0.35, lx, out), 0.045, 0.045, 10); }
    ring('machine', 0x141a20, 0.5, L - 0.5, 0.17);
    // Hoops, open in the middle: the light climbs through them.
    for (const s of [2.75, 4.7]) { const p = at(s); k.add('steel', tone.brass, new T.LatheGeometry([[0.32, 0], [r + 0.06, 0], [r + 0.06, 0.13], [0.32, 0.13], [0.32, 0]].map(([a, b]) => new T.Vector2(a, b)), 40).rotateX(-BANK.lean).translate(...p)); }
    ring('steel', 0x7e898f, L - 0.52, L - 0.36, r + 0.02); ring('steel', tone.brass, L - 0.36, L, r + 0.12, r + 0.06);
    ring('machine', tone.joint, L - 0.22, L - 0.14, r + 0.125); ring('panel', tone.pearl, L, L + 0.18, 0.5, 0.42); ring('steel', tone.brass, L + 0.18, L + 0.46, 0.18, 0.14);
    // Its stay on the wall, and the cable that feeds it.
    const high = at(L - 0.6, 0, -r);
    k.girder('paint', tone.slate, [x, high[1], high[2]], [x, high[1], -15.9], 0.24, 0.2);
    k.sag('rubber', 0x20262b, [x, at(L + 0.4)[1], at(L + 0.4)[2]], [x + 0.5, 8.9, -16.44], 0.5, 0.05);
    // The arm of its contact, open in the middle for the rod.
    const arm = at(1.95, 0, r);
    for (const s of [-1, 1]) k.box('machine', tone.slate, [x + s * 0.13, 2.86, (LANE.z + 0.28 + arm[2]) / 2], [0.12, 0.26, LANE.z + 0.28 - arm[2] + 0.04]);
    k.box('panel', tone.pearl, [x, 0.5, LANE.z + 0.52], [1.3, 0.34, 0.05]); lamp(k, hue.warm, 3 * on, [x, 0.6, LANE.z + 0.55], [0.8, 0.06, 0.012]);
  });
  plates.put(String(n), [x, 0.46, LANE.z + 0.55], 0.17);
}
/** The beam on the wall that holds the stays of the three banks. */
export function stays(k: Kit) {
  const { y } = bankAt(BANK.long - 0.6, -BANK.radius), from = BANKS[0]! - 0.7, to = BANKS[2]! + 0.7, z = -16.02;
  k.part('stay beam', () => { k.box('paint', tone.slate, [(from + to) / 2, y, z], [to - from, 0.3, 0.22]); for (const x of [from + 0.3, to - 0.3]) k.box('machine', tone.carbon, [x, y, (z - 0.11 - 16.436) / 2], [0.3, 0.4, 16.436 + z - 0.11]); });
}
/** Coolant along the foot of the banks: a brass main, a frost main behind glass, and the ball that keeps its pressure. */
export const MAIN = { from: 12, to: 20.2, z: -7.55, y: 0.34, glass: { from: 13.9, to: 19.3, y: 0.34, z: -7.22, radius: 0.085 } } as const;
export function coolant(k: Kit) {
  const { from, to, z, y, glass: g } = MAIN;
  k.part('coolant mains', () => {
    k.rod('paint', tone.brass, [from, y, z], [to, y, z], 0.09, 0.09, 14);
    for (const [a, b] of [[from, g.from], [g.to, to]] as const) k.rod('paint', tone.frost, [a, g.y, g.z], [b, g.y, g.z], g.radius, g.radius, 14);
    for (const x of [g.from, g.to]) flangeOf(k, [x, g.y, g.z], [1, 0, 0], 0.13);
    k.rod('glass', 0xd6ecf4, [g.from, g.y, g.z], [g.to, g.y, g.z], g.radius, g.radius, 16);
    k.rod('machine', 0x16323e, [g.from, g.y, g.z], [g.to, g.y, g.z], 0.03, 0.03, 8);
    for (const x of [12.6, 15.55, 17.65, 19.75]) k.box('steel', hue.dark, [x, 0.12, (z + g.z) / 2], [0.1, 0.24, 0.5]);
    for (const x of BANKS) for (const [s, c, q] of [[-0.32, tone.brass, z], [0.32, tone.frost, g.z]] as const) { k.rod('paint', c, [x + s, y - 0.17, q], [x + s, y - 0.17, BANK.z + 0.5], 0.055, 0.055, 10); k.rod('paint', c, [x + s, y - 0.17, q], [x + s, y, q], 0.055, 0.055, 10); }
  });
  k.part('accumulator', () => {
    const x = to + 0.42, q = -7.38;
    k.rod('machine', tone.carbon, [x, 0, q], [x, 0.3, q], 0.34, 0.26, 22); k.add('panel', tone.pearl, new T.SphereGeometry(0.42, 30, 20).translate(x, 0.66, q)); k.rod('steel', tone.brass, [x, 0.62, q], [x, 0.7, q], 0.435, 0.435, 32);
  });
}
/** A cheek on each side of the rod of a bell. */
const arm = (k: Kit, from: number, to: number, y: number) => { for (const s of [-1, 1]) k.box('machine', tone.slate, [(from + to) / 2, y, TURRET.z + s * 0.15], [Math.abs(to - from), 0.26, 0.12]); };
export const ARM = 2.62;
/** The closed machine that cuts a stack into cells and gives them to the first bell. */
export function packer(k: Kit, on: number) {
  const { x, half: h, top } = PACKER, { z } = LANE, d = 1.4, color = tone.pearl;
  k.part('packer', () => {
    k.box('panel', color, [x, top - 0.05, z], [2 * h, 0.1, d], { bevel: 0.04 });
    for (const s of [-1, 1]) k.box('panel', color, [x, (top - 0.1) / 2, z + s * (d / 2 - 0.04)], [2 * h, top - 0.1, 0.08]);
    k.box('panel', color, [x + h - 0.04, (top - 0.1) / 2, z], [0.08, top - 0.1, d - 0.16]);
    for (const [y, t] of [[0.3, 0.6], [1.86, 0.68]] as const) k.box('panel', color, [x - h + 0.04, y, z], [0.08, t, d - 0.16]);
    k.box('machine', tone.carbon, [x, 0.2, z + d / 2 + 0.012], [2 * h, 0.4, 0.024]); stripes(k, x - h + 0.05, x + h - 0.05, 1.98, z + d / 2 + 0.008);
    k.box('shade', 0x0d1418, [x, 1.35, z + d / 2 + 0.006], [0.9, 0.5, 0.012], { bevel: 0 }); for (let i = 0; i < 3; i++) lamp(k, i ? hue.warm : 0x7affbb, 2.4 * on, [x - 0.28 + i * 0.28, 1.35, z + d / 2 + 0.018], [0.16, 0.05, 0.01]);
    k.box('machine', tone.slate, [x + 0.3, 2.52, z], [0.5, 0.44, 0.46], { bevel: 0.03 });
    arm(k, x + 0.5, TURRET.x - TURRET.seat + 0.26, ARM);
  });
}
/** What stands of the turret: its drum and the mast in the middle, with its frost and ochre contacts. */
export function turretFoot(k: Kit, on: number) {
  const { x, z, top } = TURRET;
  k.part('turret foot', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.16, z], 1.3, 1.24, 40); k.rod('panel', tone.pearl, [x, 0.16, z], [x, 0.62, z], 1.02, 1.02, 40); k.rod('machine', tone.joint, [x, 0.62, z], [x, 0.75, z], 0.9, 0.9, 36);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; k.box('lamp', new T.Color(hue.warm).multiplyScalar(3 * on), [x + Math.cos(a) * 1.02, 0.42, z + Math.sin(a) * 1.02], [0.02, 0.1, 0.2], { rot: [0, -a, 0], bevel: 0 }); }
    k.rod('steel', 0xb9c1c4, [x, 0.75, z], [x, 3.05, z], 0.2, 0.2, 26);
    k.rod('steel', tone.brass, [x, 3.05, z], [x, 3.2, z], 0.34, 0.34, 28); k.rod('paint', tone.ochre, [x, 3.2, z], [x, 3.42, z], 0.3, 0.16, 26); k.rod('panel', tone.frost, [x, 3.42, z], [x, 3.6, z], 0.1, 0.07, 18);
    k.rod('steel', tone.brass, [x, top + 0.02, z], [x, top + 0.08, z], 0.27, 0.24, 26);
  });
}
/** What turns: the plate, its six seats and their ochre marks, around the mast. */
export function turretPlate(k: Kit) {
  const { radius: r, hole, top, seat, places } = TURRET, low = 0.77;
  const ringOf = (a: number, b: number, y0: number, y1: number) => new T.LatheGeometry([[a, y0], [b, y0], [b, y1], [a, y1], [a, y0]].map(([x, y]) => new T.Vector2(x, y)), 52);
  k.add('steel', 0x74818a, ringOf(hole, r - 0.05, low, top)); k.add('steel', tone.brass, ringOf(r - 0.05, r, low + 0.02, top - 0.01));
  for (let i = 0; i < places; i++) {
    const a = (i * Math.PI * 2) / places, c = Math.cos(a), s = Math.sin(a);
    k.box('paint', tone.ochre, [c * (r - 0.12), top + 0.002, s * (r - 0.12)], [0.1, 0.008, 0.22], { rot: [0, -a, 0], bevel: 0 });
    k.add('paint', tone.carbon, new T.RingGeometry(BELL.radius + 0.01, BELL.radius + 0.035, 34).rotateX(-Math.PI / 2).translate(c * seat, top + 0.003, s * seat));
  }
}
/** The second bell gives its cells to this lift, and a closed duct takes them to their rack. */
export function racker(k: Kit, plates: Plates, level: number, on: number) {
  const { x, half: h, top } = RACKER, z = LANE.z, e = endOf(level) + STORE_DX;
  k.part('racker', () => {
    k.box('panel', tone.pearl, [x, top / 2, z], [2 * h, top, 1.3], { bevel: 0.05 }); k.box('machine', tone.carbon, [x, 0.2, z + 0.662], [2 * h, 0.4, 0.024]);
    stripes(k, x - h + 0.05, x + h - 0.05, 2.9, z + 0.658); lamp(k, 0x7affbb, 3 * on, [x, 2.05, z + 0.66], [0.6, 0.06, 0.02]);
    arm(k, x - h, TURRET.x + TURRET.seat - 0.26, ARM);
  });
  k.part('cell duct', () => {
    const y = 4.2, back = -11.2, box = (a: V3, size: V3) => k.box('paint', tone.frost, a, size);
    box([x, (top + y + 0.14) / 2, z], [0.28, y + 0.14 - top, 0.28]); box([x, y, (z - 0.14 + back) / 2], [0.28, 0.28, z - 0.14 - back + 0.14]);
    box([(x - 0.14 + e + 0.14) / 2, y, back], [e - x + 0.28, 0.28, 0.28]); box([e, y, (back + z) / 2], [0.28, 0.28, z - back + 0.28]); box([e, 4.036, z], [0.28, 0.1, 0.28]);
    for (let q = x + 0.9; q < e - 0.4; q += 1.4) k.box('steel', tone.brass, [q, y, back], [0.06, 0.32, 0.32]);
  });
  plates.put('3', [x, 1.5, z + 0.66], 0.4);
}
/** The deck behind the turret: two mains and their gauges along the wall, a ladder at its left end. */
export function deck(k: Kit, level: number, on: number) {
  const { from, y, near, far } = DECK, to = deckEnd(level), mid = (from + to) / 2, long = to - from, z = (near + far) / 2;
  k.part('deck', () => {
    k.box('steel', 0x55616a, [mid, y - 0.04, z], [long, 0.08, near - far], { bevel: 0.01 });
    for (const s of [near - 0.06, far + 0.06]) k.box('paint', tone.slate, [mid, y - 0.16, s], [long, 0.16, 0.1]);
    for (let x = from + 0.2; x < to; x += 4.6) for (const s of [near - 0.13, far + 0.11]) k.box('paint', tone.carbon, [x, (y - 0.24) / 2, s], [0.13, y - 0.24, 0.13]);
    for (const h of [0.5, 1.02]) for (const s of [near - 0.05, far + 0.05]) k.rod('paint', hue.hazard, [from + 0.05, y + h, s], [to - 0.05, y + h, s], 0.024, 0.024, 8);
    for (let i = 0, n = Math.round(long / 1.5); i <= n; i++) for (const s of [near - 0.05, far + 0.05]) k.rod('paint', hue.hazard, [from + 0.05 + (i * (long - 0.1)) / n, y, s], [from + 0.05 + (i * (long - 0.1)) / n, y + 1.02, s], 0.02, 0.02, 7);
    for (let x = from + 1; x < to; x += 2.8) lamp(k, hue.warm, 5 * on, [x, y - 0.1, near + 0.002], [0.7, 0.05, 0.02]);
  });
  k.part('ladder', () => {
    const x = from - 0.06;
    for (const s of [-1, 1]) k.rod('steel', 0x8f999b, [x, 0.02, z + s * 0.24], [x, y + 1, z + s * 0.24], 0.024, 0.024, 8);
    for (let h = 0.3; h < y; h += 0.3) k.rod('steel', 0x8f999b, [x, h, z - 0.24], [x, h, z + 0.24], 0.016, 0.016, 6);
  });
  k.part('deck mains', () => {
    for (const [h, c] of [[1.3, tone.brass], [0.72, tone.frost]] as const) { k.rod('paint', c, [from + 0.4, y + h, far - 0.28], [to - 0.3, y + h, far - 0.28], 0.1, 0.1, 14); for (let x = from + 2; x < to - 0.5; x += 3.1) flangeOf(k, [x, y + h, far - 0.28], [1, 0, 0], 0.16); }
    for (let x = from + 1.2; x < to - 0.5; x += 2.4) { k.rod('machine', hue.dark, [x, y + 1.62, far - 0.28], [x, y + 1.62, far - 0.16], 0.16, 0.16, 20); k.rod('panel', 0xe9e6da, [x, y + 1.62, far - 0.16], [x, y + 1.62, far - 0.15], 0.13, 0.13, 20); k.box('paint', 0xc8381c, [x + 0.03, y + 1.65, far - 0.146], [0.014, 0.1, 0.006], { rot: [0, 0, -0.6], bevel: 0 }); k.rod('steel', SCREW, [x, y + 1.4, far - 0.28], [x, y + 1.5, far - 0.28], 0.03, 0.03, 8); }
  });
}
/** Hydrogen tank, exhaust stacks and the rings of the fans: the back of the building outside, seen from within. */
export function services(k: Kit, height: number) {
  const { from, to, y, z, radius: r } = TANK;
  k.part('hydrogen tank', () => {
    k.rod('panel', tone.pearl, [from + 0.5, y, z], [to - 0.5, y, z], r, r, 44);
    for (const [x] of [[from + 0.5], [to - 0.5]] as const) k.add('panel', tone.frost, new T.SphereGeometry(r, 34, 20).scale(0.55, 1, 1).translate(x, y, z));
    for (const x of [1.95, 3.65, 5.35]) k.rod('steel', tone.brass, [x, y, z], [x + 0.16, y, z], r + 0.04, r + 0.04, 44);
    for (const x of [2.6, 4.9]) { for (const s of [-1, 1]) k.girder('paint', tone.slate, [x, 0, z + s * 0.7], [x, y - 0.75, z + s * 0.7], 0.2, 0.18); k.box('paint', tone.slate, [x, y - 0.78, z], [0.34, 0.24, 1.6]); }
    pipe(k, tone.frost, [[to - 0.15, y, z], [7.6, y, z], [7.6, 3.2, z], [7.6, 3.2, -12.4], [13.6, 3.2, -12.4]], 0.09);
  });
  for (const [i, x] of [6.9, 7.85].entries()) k.part('exhaust ' + i, () => { k.rod('steel', 0x7f8a90, [x, 0, -14.4], [x, height - 1.815, -14.4], 0.3, 0.26, 24); for (const q of [2.4, 5, 7.6]) k.rod('machine', tone.joint, [x, q, -14.4], [x, q + 0.16, -14.4], 0.35, 0.35, 24); });
  for (const [i, f] of FANS.entries()) k.part('fan ring ' + i, () => {
    k.add('paint', tone.slate, new T.CylinderGeometry(1.02, 1.02, 0.5, 40, 1, true).rotateX(Math.PI / 2).translate(f.x, f.y, f.z - 0.1)); k.add('paint', tone.brass, new T.TorusGeometry(1.02, 0.05, 8, 44).translate(f.x, f.y, f.z + 0.15));
    k.rod('shade', 0x0c1114, [f.x, f.y, f.z - 0.42], [f.x, f.y, f.z - 0.36], 1, 1, 34); k.rod('machine', hue.dark, [f.x, f.y, f.z - 0.36], [f.x, f.y, f.z - 0.12], 0.22, 0.18, 18);
  });
  k.part('cabinets', () => { for (let i = 0; i < 3; i++) k.box('machine', i % 2 ? 0x4d5963 : 0x586570, [15.4 + i * 1.5, 1.3, -14.6], [1.4, 2.6, 0.9], { bevel: 0.04 }); });
}

/** Level 2: three finned transformers, and the bars that run from them over the turret to the banks. */
export function transformers(k: Kit, plates: Plates, on: number) {
  const z = -9.6;
  TRANSFORMERS.forEach((x, i) => {
    k.part('transformer ' + (i + 1), () => {
      k.box('machine', tone.joint, [x, 0.12, z], [1.9, 0.24, 1.5]); k.box('machine', tone.slate, [x, 1.16, z], [1.6, 1.84, 1.1], { bevel: 0.06 });
      for (let j = 0; j < 9; j++) k.box('steel', 0x8b969c, [x - 0.68 + j * 0.17, 1.12, z + 0.68], [0.05, 1.5, 0.26]);
      for (const s of [-1, 1]) for (let j = 0; j < 5; j++) k.box('steel', 0x8b969c, [x + s * 0.88, 1.12, z - 0.4 + j * 0.2], [0.16, 1.5, 0.05]);
      k.box('panel', tone.pearl, [x, 2.15, z], [1.76, 0.14, 1.26], { bevel: 0.03 });
      lamp(k, hue.warm, 3 * on, [x, 2.0, z + 0.556], [0.9, 0.05, 0.014]);
      for (const [j, s] of [-0.42, 0.42].entries()) { insulator(k, [x + s, 2.22, z], 1.05, 0.2, 5); k.hose('rubber', 0x20262b, [[x + s, 3.25, z], [x + s, 4.4, z - 0.12], [x + s, 7.4, BARS.z[j]! + 0.75], [x + s, BARS.y - 0.5, BARS.z[j]!], [x + s, BARS.y - 0.17, BARS.z[j]!]], 0.045, 18, 8); }
    });
    plates.put('T' + (i + 1), [x, 0.12, z + 0.76], 0.18);
  });
}
export function bars(k: Kit) {
  const { y, z, from, to, gap, legs } = BARS;
  k.part('bar trestles', () => { for (const x of legs) {
    for (const q of [-10.75, -13.55]) { k.girder('paint', tone.slate, [x, 0, q], [x, y - 0.75, q], 0.22, 0.2); k.box('steel', hue.dark, [x, 0.04, q], [0.4, 0.08, 0.4]); }
    k.box('paint', tone.slate, [x, y - 0.66, -12.15], [0.22, 0.18, 3.02]);
    for (const q of z) insulator(k, [x, y - 0.57, q], 0.5, 0.17, 3);
  } });
  k.part('bus bars', () => {
    for (const q of z) {
      for (const [a, b] of [[from, gap[0]], [gap[1], to]] as const) k.box('steel', tone.brass, [(a + b) / 2, y, q], [b - a, 0.14, 0.1], { bevel: 0.02 });
      for (const x of TRANSFORMERS) for (const s of [-0.42, 0.42]) k.box('steel', 0xc2c8c8, [x + s, y - 0.09, q], [0.12, 0.06, 0.09]);
      // The jaw that takes the blade, and the fork that holds it.
      for (const s of [-1, 1]) { k.box('steel', 0xc2c8c8, [gap[0] - 0.05, y + 0.14, q + s * 0.075], [0.2, 0.24, 0.03]); k.box('steel', 0xc2c8c8, [gap[1] + 0.06, y + 0.17, q + s * 0.075], [0.16, 0.3, 0.03]); }
    }
    for (const x of BANKS) { const head = bankAt(BANK.long + 0.5); for (const q of z) k.rod('steel', tone.brass, [x + (q === z[0] ? -0.09 : 0.09), y - 0.07, q], [x + (q === z[0] ? -0.09 : 0.09), head.y, head.z], 0.035, 0.035, 10); }
  });
}
/** Level 3: nine brass turns on slate rods, a dome and four frost tips. */
export function coil(k: Kit, on: number) {
  const { x, z, rings, low, step, radius: r, taper } = COIL, top = low + (rings - 1) * step + 0.35;
  k.part('coil foot', () => { k.rod('machine', tone.slate, [x, 0, z], [x, 0.4, z], 1.95, 1.86, 44); k.rod('steel', tone.brass, [x, 0.4, z], [x, 0.5, z], 1.5, 1.5, 44); });
  k.part('coil', () => {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
      k.rod('machine', tone.slate, [x + c * 0.8, 0.5, z + s * 0.8], [x + c * 0.8, top, z + s * 0.8], 0.05, 0.05, 10);
      k.rod('panel', tone.pearl, [x + c * 1.82, 0.42, z + s * 1.82], [x + c * 1.3, top, z + s * 1.3], 0.11, 0.085, 14);
      insulator(k, [x + c * 0.62, top + 0.86, z + s * 0.62], 0.4, 0.17, 3);
      k.rod('panel', tone.frost, [x + c * 0.62, top + 1.24, z + s * 0.62], [x + c * 0.98, TIP, z + s * 0.98], 0.1, 0.045, 14);
    }
    for (let i = 0; i < rings; i++) k.add('steel', tone.brass, new T.TorusGeometry(r - i * taper, 0.085, 12, 48).rotateX(Math.PI / 2).translate(x, low + i * step, z));
    k.rod('panel', tone.pearl, [x, top, z], [x, top + 0.26, z], 1.42, 1.34, 44); k.rod('machine', tone.joint, [x, top + 0.26, z], [x, top + 0.42, z], 1.15, 1.15, 40);
    k.add('steel', tone.brass, new T.SphereGeometry(1.2, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(x, top + 0.42, z)); k.rod('panel', tone.frost, [x, top + 0.42, z], [x, top + 0.5, z], 1.24, 1.24, 44);
    k.rod('machine', tone.carbon, [x, top + 0.86, z], [x, top + 1.1, z], 0.26, 0.2, 20); lamp(k, 0xff4c36, 4 * on, [x, top + 1.14, z], [0.14, 0.08, 0.14]);
  });
}
/** Ends of the frost tips. */
export const TIP = 9.45;
export const tipsAt = Array.from({ length: 4 }, (_, i) => { const a = Math.PI / 4 + (i * Math.PI) / 2; return { x: COIL.x + Math.cos(a) * 0.98, y: TIP, z: COIL.z + Math.sin(a) * 0.98 }; });

/** The control house of the model: pearl foot and roof, amber windows. From level 2 its circuit storey stands on it. */
export function house(k: Kit, level: number, on: number) {
  const x = endOf(level) + HOUSE.dx, { width: w, near, far, height: h } = HOUSE, z = (near + far) / 2, d = near - far;
  k.part('control house', () => {
    k.box('machine', tone.carbon, [x, h / 2, z], [w, h, d], { bevel: 0.05 }); k.box('panel', tone.pearl, [x, 0.5, near + 0.03], [w + 0.06, 1, 0.08]); k.box('panel', tone.pearl, [x, h + 0.09, z], [w + 0.3, 0.18, d + 0.3], { bevel: 0.04 });
    k.box('panel', 0x16323c, [x - 0.5, 1.85, near + 0.012], [w - 1.4, 1, 0.024]);
    for (let i = 0; i < 3; i++) { k.box('gauge', new T.Color(0xffc258).multiplyScalar(0.1 + 1.5 * on), [x - 1.4 + i * 0.9, 1.85, near + 0.03], [0.74, 0.76, 0.012], { bevel: 0 }); k.box('shade', tone.carbon, [x - 1.4 + i * 0.9, 1.72, near + 0.038], [0.3, 0.5, 0.006], { bevel: 0 }); }
    k.box('machine', tone.joint, [x + 1.5, 1.05, near + 0.08], [0.86, 2.1, 0.03]); lamp(k, 0xd1ffff, 3 * on, [x + 1.5, 2.26, near + 0.05], [0.7, 0.06, 0.06]);
    if (level < 2) { k.rod('steel', SCREW, [x, h + 0.18, z], [x, h + 0.5, z], 0.1, 0.1, 14); k.rod('steel', SCREW, [x, h + 0.5, z], [x, h + 0.72, z], 0.2, 0.75, 30); }
  });
  if (level > 1) k.part('circuit storey', () => {
    const y = h + 0.18, t = 1.7;
    k.box('machine', tone.carbon, [x, y + t / 2, z], [w - 0.5, t, d - 0.5], { bevel: 0.04 }); k.box('panel', tone.pane, [x, y + t / 2, near - 0.24], [w - 0.9, t - 0.5, 0.024]); k.box('panel', tone.pearl, [x, y + t + 0.08, z], [w - 0.2, 0.16, d - 0.2], { bevel: 0.03 });
    for (const [i, long] of [2.7, 1.9, 2.4].entries()) k.box('gauge', new T.Color(0xffc258).multiplyScalar(0.1 + 1.8 * on), [x, y + 0.45 + i * 0.4, near - 0.222], [long, 0.07, 0.012], { bevel: 0 });
    // The board on its roof, tipped towards the viewer, with its parts and brass tracks.
    k.at([x, y + t + 0.55, z + 0.5], 0, (a) => {
      const rot: V3 = [0.55, 0, 0], on3 = (u: number, v: number, o: number): V3 => [u, -v * Math.sin(0.55) + o * Math.cos(0.55), v * Math.cos(0.55) + o * Math.sin(0.55)];
      a.box('paint', tone.mint, [0, 0, 0], [3, 0.05, 1.5], { rot }); for (const s of [-1, 1]) a.box('steel', hue.dark, [s * 1.2, -0.24, -0.35], [0.08, 0.5, 0.08]);
      for (const u of [-0.9, 0, 0.9]) { a.box('machine', tone.joint, on3(u, 0.1, 0.07), [0.5, 0.1, 0.5], { rot }); for (const v of [-0.55, 0.55]) a.box('steel', tone.brass, on3(u, v, 0.032), [0.7, 0.012, 0.05], { rot, bevel: 0 }); }
    });
  });
}
/** Consoles, wheels and stands: every place where somebody works. */
export function posts(k: Kit, level: number, kind: Crystal, on: number) {
  const { z, depth: d, top } = CONSOLE, { clear } = lightOf(kind);
  consolesAt(level).forEach((x, i) => k.part('console ' + i, () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', tone.slate, [0, (top - 0.05) / 2, -0.02], [0.8, top - 0.05, d - 0.06]); a.box('paint', tone.carbon, [0, top - 0.025, 0], [0.88, 0.05, d]);
    for (const s of [-0.28, 0, 0.28]) lamp(a, s ? hue.warm : clear, 2.4 * on, [s, top - 0.2, d / 2 - 0.044], [0.14, 0.05, 0.012]);
  })));
  for (const [name, p] of Object.entries(WHEELS)) if (name !== 'oil' || level > 1) k.part('wheel post ' + name, () => {
    const x = p.x + Math.sin(p.face) * WHEEL.ahead, at = p.z + Math.cos(p.face) * WHEEL.ahead, to = name === 'oil' ? -8.785 : MAIN.glass.z + MAIN.glass.radius;
    k.rod('machine', tone.carbon, [x, 0, at], [x, 0.62, at], 0.15, 0.11, 18); k.rod('steel', hue.steel, [x, 0.62, at], [x, WHEEL.height - 0.03, at], 0.026, 0.026, 10);
    k.rod('paint', name === 'oil' ? tone.ochre : tone.frost, [x, MAIN.y, at], [x, MAIN.y, to], 0.065, 0.065, 12); flangeOf(k, [x, MAIN.y, at - 0.22], [0, 0, 1], 0.12);
  });
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}
