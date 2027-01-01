/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import type { Plates } from './frame';
import { lightOf, tone } from './fuelcellLooks';
import {
  BANKS, BELL, CONSOLE, consolesAt, endOf, FEED, LANE, MAGAZINE, PACKER, PRESS, RACK, RACKER, SAW, SILO, standsAt, STORE_DX, TURRET, WHEELS,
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
  k.part('silicon pipe', () => pipe(k, tone.casing, [[SILO.x, SILO.height + 0.02, SILO.z], [SILO.x, 5.75, SILO.z], [SILO.x, 5.75, -11.6], [11.18, 5.75, -11.6], [11.18, 4.24, -11.6], [mid, 4.24, -11.6], [mid, 4.24, z], [mid, top, z]], 0.11));
}
/** Rollers from the saw to the packer. */
export function lane(k: Kit) {
  const { z, y, half } = LANE, from = SAW.to + 0.02, to = PACKER.x - PACKER.half - 0.02, mid = (from + to) / 2;
  k.part('lane', () => {
    for (const s of [-1, 1]) k.box('paint', tone.carbon, [mid, y - 0.09, z + s * (half - 0.02)], [to - from, 0.16, 0.05]);
    for (let x = from + 0.14; x < to; x += 0.3) k.rod('steel', SCREW, [x, y - 0.045, z - half + 0.05], [x, y - 0.045, z + half - 0.05], 0.042, 0.042, 10);
    for (const x of [11.6, 13.45, 15.55, 17.65, 19.75, 21.85, 23.95, 26.05, 28.15, 29.55]) for (const s of [-1, 1]) k.box('paint', tone.carbon, [x, (y - 0.17) / 2, z + s * (half - 0.03)], [0.09, y - 0.17, 0.07]);
  });
}
/** Coolant along the foot of the banks: a brass main, a frost main behind glass, and the ball that keeps its pressure. */
export const MAIN = { from: 12, to: 29.5, z: -7.55, y: 0.34, glass: { from: 13.9, to: 28.6, y: 0.34, z: -7.22, radius: 0.085 } } as const;
export function coolant(k: Kit) {
  const { from, to, z, y, glass: g } = MAIN;
  k.part('coolant mains', () => {
    k.rod('paint', tone.brass, [from, y, z], [to, y, z], 0.09, 0.09, 14);
    for (const [a, b] of [[from, g.from], [g.to, to]] as const) k.rod('paint', tone.frost, [a, g.y, g.z], [b, g.y, g.z], g.radius, g.radius, 14);
    for (const x of [g.from, g.to]) flangeOf(k, [x, g.y, g.z], [1, 0, 0], 0.13);
    k.rod('glass', 0xd6ecf4, [g.from, g.y, g.z], [g.to, g.y, g.z], g.radius, g.radius, 16);
    k.rod('machine', 0x16323e, [g.from, g.y, g.z], [g.to, g.y, g.z], 0.03, 0.03, 8);
    for (const x of [12.6, 15.55, 17.65, 19.75, 21.85, 23.95, 26.05, 28.15, 29.4]) k.box('steel', hue.dark, [x, 0.12, (z + g.z) / 2], [0.1, 0.24, 0.5]);
    for (const x of BANKS) for (const [s, c, q] of [[-0.32, tone.brass, z], [0.32, tone.frost, g.z]] as const) { k.rod('paint', c, [x + s, y - 0.17, q], [x + s, y - 0.17, LANE.z - 0.95], 0.055, 0.055, 10); k.rod('paint', c, [x + s, y - 0.17, q], [x + s, y, q], 0.055, 0.055, 10); }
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
/** Consoles, wheels and stands: every place where somebody works. */
export function posts(k: Kit, level: number, kind: Crystal, on: number) {
  const { z, depth: d, top } = CONSOLE, { clear } = lightOf(kind);
  consolesAt(level).forEach((x, i) => k.part('console ' + i, () => k.at([x, 0, z], 0, (a) => {
    a.box('machine', tone.slate, [0, (top - 0.05) / 2, -0.02], [0.8, top - 0.05, d - 0.06]); a.box('paint', tone.carbon, [0, top - 0.025, 0], [0.88, 0.05, d]);
    for (const s of [-0.28, 0, 0.28]) lamp(a, s ? hue.warm : clear, 2.4 * on, [s, top - 0.2, d / 2 - 0.044], [0.14, 0.05, 0.012]);
  })));
  for (const [name, p] of Object.entries(WHEELS)) if (name !== 'oil' || level > 1) k.part('wheel post ' + name, () => {
    const x = p.x + Math.sin(p.face) * WHEEL.ahead, at = p.z + Math.cos(p.face) * WHEEL.ahead, to = MAIN.glass.z + MAIN.glass.radius;
    k.rod('machine', tone.carbon, [x, 0, at], [x, 0.62, at], 0.15, 0.11, 18); k.rod('steel', hue.steel, [x, 0.62, at], [x, WHEEL.height - 0.03, at], 0.026, 0.026, 10);
    k.rod('paint', name === 'oil' ? tone.ochre : tone.frost, [x, MAIN.y, at], [x, MAIN.y, to], 0.065, 0.065, 12); flangeOf(k, [x, MAIN.y, at - 0.22], [0, 0, 1], 0.12);
  });
  standsAt(level).flat().forEach((s, i) => k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}
