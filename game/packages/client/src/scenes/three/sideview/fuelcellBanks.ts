/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
import * as T from 'three';
import type { Plates } from './frame';
import { insulator, tone } from './fuelcellLooks';
import { BANK, bankAt, BANKS, BARS, CAP, COIL, DECK, FANS, HOUSE, LANE, OIL, outside, tall, TANK, tipsAt, TRANSFORMERS, UNIT } from './fuelcellPlan';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';

const bronze = 0x86552f, edge = 0xe2ba77, ink = 0x152846;
const both = [-1, 1] as const;

/** The three jackets on the colony are open towards the visitor. The hoops
 * divide the window into three lengths, exactly where the crystal swells. */
export function bank(k: Kit, plates: Plates, x: number, n: number, on: number) {
  const at = (s: number, across = 0, front = 0): V3 => {
    const p = bankAt(s * UNIT, across, front);
    return [x + p.x, p.y, p.z];
  };
  const ring = (colour: number, s: number, r: number, h: number, top = r) =>
    k.rod('steel', colour, at(s - h / 2), at(s + h / 2), r * UNIT, top * UNIT, 40);
  const tilt: V3 = [0, 0, -BANK.lean];
  k.part('bank ' + n, () => {
    k.box('machine', tone.joint, at(-0.03), [5.1, 2.1, 5.1], { rot: tilt, bevel: 0.13 });
    ring(tone.brass, 0.02, 0.088, 0.05, 0.084);
    ring(bronze, 0.001, 0.0885, 0.005);
    ring(edge, 0.043, 0.0845, 0.002);
    ring(0x8795a3, 0.055, 0.076, 0.02);

    // The inside and outside of the split shell, with five ribs and two brass stiles.
    const wrap = (r: number, angle: number, span: number) => new T.CylinderGeometry(r, r, 9.6, 40, 1, true, angle, span)
      .rotateZ(-BANK.lean).translate(...at(0.225));
    const arc = 0.62, span = Math.PI * 2 - 2 * arc;
    k.add('paint', tone.cobalt, wrap(2.19, arc, span));
    k.add('machine', ink, wrap(2.12, -arc, -span));
    for (const [i, a] of [0.95, 2.1, 3.14, 4.18, 5.33].entries()) {
      const rail = (s: number) => at(s, 1.68 * Math.sin(a), 1.68 * Math.cos(a));
      k.rod('panel', i % 2 ? tone.pane : tone.cobalt, rail(0.06), rail(0.39), 0.52, 0.52, 16);
    }
    for (const side of both) {
      const rail = (s: number, r: number) => at(s, side * r * Math.sin(arc), r * Math.cos(arc));
      k.rod('steel', edge, rail(0.05, 2.22), rail(0.4, 2.22), 0.12, 0.12, 12);
      k.rod('steel', tone.casing, rail(0.06, 1.91), rail(0.39, 1.91), 0.11, 0.11, 10);
      k.rod('paint', 0x2865ab, at(0.064, side * 1.84, 1.29), at(0.386, side * 1.84, 1.29), 0.1, 0.1, 10);
    }
    for (const s of [0.17, 0.28]) {
      ring(tone.brass, s, 0.085, 0.016);
      ring(bronze, s - 0.007, 0.0855, 0.002);
      ring(edge, s + 0.007, 0.0855, 0.002);
      for (const a of [-1.16, -arc, -0.07, 0.07, arc, 1.16]) {
        const bolt = (r: number) => at(s, r * Math.sin(a), r * Math.cos(a));
        k.rod('machine', tone.casing, bolt(2.5), bolt(2.602), 0.061, 0.061, 6);
      }
    }
    ring(0x8795a3, 0.395, 0.076, 0.02);
    ring(tone.brass, 0.43, 0.088, 0.05, 0.08);
    ring(tone.joint, 0.43, 0.0895, 0.008);
    ring(edge, 0.407, 0.0882, 0.003);
    ring(tone.pearl, 0.465, 0.06, 0.02, 0.054);
    ring(tone.brass, 0.49, 0.022, 0.03, 0.018);
    // The slanted contact travels between the plug and the bracket, along the bank.
    k.box('paint', tone.slate, at(0.565), [0.9, 0.6, 0.9], { rot: tilt });
    const length = 0.555 * UNIT - CAP.guide;
    const guide = [[CAP.bore, 0], [0.46, 0], [0.46, 0.12], [0.4, 0.12], [0.4, length], [CAP.bore, length], [CAP.bore, 0]];
    k.add('steel', bronze, new T.LatheGeometry(guide.map(([r, h]) => new T.Vector2(r, h)), 20)
      .rotateZ(-BANK.lean).translate(...at(CAP.guide / UNIT)));
    const tab = at(0.565, 0, -1.42);
    k.rod('steel', tone.brass, [x, tall(0.5), -17.25], tab, 0.15);
    k.rod('steel', tone.brass, tab, at(0.565, 0, -0.45), 0.12);
    // In profile the far side of the bracket would disappear behind the contact.
    k.rod('steel', tone.frost, tab, at(0.565, -1.32, -1.42), 0.12);
    k.rod('steel', tone.brass, at(0.565, -1.32, -1.42), at(0.43, -1.32, -1.42), 0.115);
    // Warm service lights fixed to the far lip, clear of the moving contact.
    k.rod('paint', tone.joint, at(0.426, 2.45, 0.4), at(0.426, 2.93, 0.4), 0.1);
    k.rod('steel', bronze, at(0.417, 2.93, 0.4), at(0.43, 2.93, 0.4), 0.33, 0.16, 16);
    lamp(k, hue.warm, on * 5, at(0.413, 2.93, 0.4), [0.36, 0.26, 0.38]);
    k.rod('steel', tone.brass, at(0.565, -1.32, -1.42), at(0.565, 0, 0), 0.115);
    k.rod('machine', tone.joint, [x, tall(0.5), -17.25], [x, tall(0.34), -17.25], 0.16);
    k.box('machine', tone.slate, at(0.34, 0, -2.55), [3, 1.5, 1.2], { rot: tilt });
    for (const d of both) {
      k.rod('steel', tone.carbon, at(0.34, d * 1.35, -2.85), [x + d * 1.35, tall(0.342), -17.45], 0.18);
      k.rod('machine', tone.joint, at(0.02, d * 1.35, 2.1), [x + d * 1.35, tall(0.165), -9.44], 0.18);
    }
    k.box('panel', tone.pearl, [x, tall(0.132), -9.32], [5.25, 2.25, 0.66], { bevel: 0.065 });
    lamp(k, hue.warm, on * 3, [x, tall(0.145), -8.97], [3, 0.42, 0.06]);
    // The same foot continues below the cut, down to the actual charge shoe.
    const z = LANE.z;
    const floor = DECK.y - 0.28;
    k.box('machine', tone.carbon, [x, floor / 2, z - 1.52], [2.4, floor, 1.15], { bevel: 0.11 });
    // The lower bell continues the jacket all the way to its shoe. Its bore
    // stays clear for the full travel of the piston and the loaded carrier.
    const socket = (r: number, y: number, h: number, colour: number, top = r) => {
      const wall = [[0.38, 0], [r, 0], [top, h], [0.38, h], [0.38, 0]].map(([a, b]) => new T.Vector2(a, b));
      k.add('steel', colour, new T.LatheGeometry(wall, 32).translate(x, y, z));
    };
    socket(1.43, floor - 0.48, 0.48, tone.brass, 1.52);
    socket(1.49, floor - 0.21, 0.08, tone.joint);
    socket(1.15, 3.72, floor - 4.2, tone.cobalt, 1.31);
    socket(1.26, 3.58, 0.14, edge);
    socket(0.82, 3.23, 0.35, tone.frost, 1.12);
    for (const d of both) {
      k.box('paint', tone.cobalt, [x + d * 1.01, 2.17, z - 0.78], [0.35, 3.92, 0.46], { bevel: 0.06 });
      k.rod('steel', tone.brass, [x + d * 0.78, 0.12, z - 0.61], [x + d * 0.78, 3.59, z - 0.61], 0.084);
      for (const h of [1.68, 2.81]) k.rod('steel', tone.frost, [x + d * 0.78, h, z - 0.61], [x + d * 0.78, h + 0.12, z - 0.61], 0.13, 0.13, 12);
      k.box('machine', tone.slate, [x + d * 0.13, 2.86, z - 0.36], [0.12, 0.26, 1.34]);
    }
    k.box('panel', tone.pearl, [x, 0.5, z + 0.52], [1.3, 0.34, 0.05]);
    lamp(k, hue.warm, 3 * on, [x, 0.6, z + 0.55], [0.8, 0.06, 0.012]);
  });
  plates.put(String(n), [x, 0.46, LANE.z + 0.55], 0.17);
}

/** Hydrogen, flues and the fan cowls behind the cells. */
export function services(k: Kit, on: number) {
  const { from, to, y, z, radius: r } = TANK;
  k.part('cradle', () => {
    k.box('machine', tone.carbon, [BANKS[1]!, DECK.y + 0.46, BANK.z], [19.2, 0.92, 6.84], { bevel: 0.11 });
    for (const x of [-0.433, 0.213]) k.box('panel', tone.pearl, [outside(x), tall(0.145), BANK.z], [0.48, 3.9, 7.5]);
    for (const x of [18.22, 24.52]) k.box('paint', tone.slate, [x, tall(0.13), BANK.z], [0.25, 3, 6.8]);
    k.box('machine', tone.slate, [outside(-0.13), tall(0.20), -20.95], [17.4, 7.2, 7.5]);
    k.box('panel', tone.pearl, [outside(-0.13), tall(0.33), -20.95], [18, 0.6, 8.1]);
    for (const f of FANS) lamp(k, hue.warm, on * 3, [f.x, tall(0.27), -17.18], [1.5, 0.9, 0.18]);
  });
  k.part('hydrogen', () => {
    k.rod('panel', tone.pearl, [from, y, z], [to, y, z], r, r, 32);
    for (const x of [from, to]) k.add('steel', tone.frost, new T.SphereGeometry(1, 24, 16).scale(1.2, r, r).translate(x, y, z));
    for (const x of [-0.28, -0.13, 0.02].map(outside)) k.rod('steel', tone.brass, [x - 0.21, y, z], [x + 0.21, y, z], 1.65, 1.65, 32);
    for (const x of [-0.23, -0.03].map(outside)) k.box('machine', tone.joint, [x, tall(0.34) + 0.33, z], [0.9, 0.66, 3]);
    for (const [x, q] of [[outside(-0.405), -18.3], [outside(-0.405) + 1.75, -23.8]] as const) {
      k.rod('steel', tone.frost, [x, tall(0.34), q], [x, tall(0.5), q], 0.66, 0.54, 24);
      k.rod('machine', tone.joint, [x, tall(0.491), q], [x, tall(0.509), q], 0.78, 0.78, 24);
      k.rod('steel', tone.brass, [x, tall(0.482), q], [x, tall(0.486), q], 0.61, 0.61, 24);
    }
  });
  for (const [i, f] of FANS.entries()) k.part('fan ring ' + i, () => {
    k.rod('machine', tone.joint, [f.x, tall(0.34), f.z], [f.x, tall(0.348), f.z], 1.08, 1.02, 24);
  });
}

/** Three finned transformers on the front terrace. The paired terminals
 * are staggered in profile so that a visitor can follow both bus bars. */
export function transformers(k: Kit, plates: Plates, on: number) {
  TRANSFORMERS.forEach((x, i) => k.part('transformer ' + (i + 1), () => {
    k.box('machine', tone.joint, [x, tall(0.088), OIL], [4.2, 0.48, 3.6], { bevel: 0.09 });
    k.box('paint', tone.slate, [x, tall(0.153), OIL], [3.6, 3.42, 3], { bevel: 0.1 });
    for (const d of [-1.35, -0.45, 0.45, 1.35]) {
      k.box('steel', 0x7f919d, [x + d, tall(0.153), OIL + 1.65], [0.3, 2.7, 0.6], { bevel: 0.04 });
      for (const s of both) k.box('paint', tone.carbon, [x + d + s * 0.245, tall(0.153), OIL + 1.65], [0.11, 2.64, 0.5], { bevel: 0.025 });
    }
    k.box('panel', tone.pearl, [x, tall(0.217), OIL], [3.9, 0.42, 3.3], { bevel: 0.045 });
    for (const [j, q] of BARS.z.entries()) {
      const px = x + (j ? 0.62 : -0.62);
      insulator(k, [px, tall(0.224), q], 1.29, 0.42, 6);
      k.rod('steel', tone.brass, [px, BARS.y + 0.18, q], [px, BARS.y + 0.23, q], 0.16, 0.14, 14);
    }
    k.rod('rubber', tone.joint, [x + 0.62, BARS.y - 0.23, BARS.z[1] - 0.3], [x, tall(0.18) + 0.1, -9.56], 0.12);
    lamp(k, hue.warm, 1.8 * on, [x + 1.65, tall(0.217), OIL + 1.658], [0.22, 0.1, 0.02]);
    plates.put(String(i + 1), [x, tall(0.217), OIL + 1.66], 0.28);
  }));
  const { y, z, from, to, gap, hinge } = BARS;
  k.part('bus bars', () => {
    for (const [j, q] of z.entries()) {
      k.box('steel', tone.brass, [(from + to) / 2, y, q], [to - from, 0.36, 0.42], { bevel: 0.05 });
      k.box('steel', edge, [(from + to) / 2, y + 0.09, q + 0.212], [to - from - 0.16, 0.045, 0.014], { bevel: 0 });
      k.box('steel', tone.brass, [gap[0], y + 0.33, q], [0.54, 0.55, 0.36]);
      k.rod('tiles', tone.terra, [gap[1], y - 0.04, q], [gap[1], hinge - 0.18, q], 0.36, 0.3, 16);
      k.rod('steel', tone.brass, [gap[1], hinge - 0.32, q], [gap[1] + 1.12, hinge - 0.32, q], 0.14, 0.14, 14);
      const turn: V3 = [gap[1] + 1.12, tall(0.36), HOUSE.z + 3.8 + j * 0.34];
      k.rod('steel', tone.brass, [gap[1] + 1.12, hinge - 0.32, q], turn, 0.14, 0.14, 14);
      k.rod('steel', tone.brass, turn, [HOUSE.x + (j ? 0.9 : -1.5), tall(0.36) + j * 0.32, HOUSE.z + 3.52], 0.14, 0.14, 14);
    }
  });
}

/** The fourth rising shape is the discharge coil. The two bottom turns
 * have no light. Only its own level has this foundation. */
export function coil(k: Kit, on: number) {
  const { x, z, rings, low, step, radius, taper } = COIL;
  const ring = (colour: number, at: number, r: number, h: number, top = r) =>
    k.rod('steel', colour, [x, tall(at - h / 2), z], [x, tall(at + h / 2), z], UNIT * r, UNIT * top, 36);
  k.part('coil', () => {
    ring(tone.slate, 0.105, 0.135, 0.05, 0.125);
    ring(tone.brass, 0.135, 0.1, 0.01);
    for (let i = 0; i < rings; i++) {
      const y = low + i * step, r = radius - taper * i;
      k.rod('steel', tone.brass, [x, y - 0.27, z], [x, y + 0.27, z], r, r - 0.03, 32);
      k.rod('steel', edge, [x, y + 0.17, z], [x, y + 0.23, z], r, r, 32);
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // The four outer stays frame the turns. Rotate the cross so it leaves the slot of light open.
      const u = (a - b) / Math.SQRT2, v = (a + b) / Math.SQRT2;
      const at = (y: number, r: number): V3 => [x + u * r, tall(y), z + v * r];
      k.box('panel', tone.pearl, at(0.135, 3.3), [0.96, 0.9, 0.96]);
      k.rod('paint', tone.slate, at(0.14, 1.44), at(0.62, 1.44), 0.1, 0.1, 10);
      k.girder('panel', tone.pearl, at(0.148, 3.3), at(0.62, 1.65), 0.65, 0.65);
      for (const h of [0.17, 0.38, 0.59]) {
        const r = 3.3 - ((h - 0.148) / 0.472) * 1.65;
        k.rod('steel', tone.frost, at(h - 0.002, r + 0.006), at(h + 0.002, r - 0.006), 0.45, 0.45, 12);
      }
    }
    ring(tone.pearl, 0.625, 0.085, 0.03, 0.078);
    ring(tone.joint, 0.65, 0.07, 0.02);
    k.add('steel', tone.brass, new T.SphereGeometry(1, 36, 22).scale(3, 1.14, 3).translate(x, tall(0.69), z));
    ring(tone.frost, 0.69, 0.102, 0.008);
    for (const tip of tipsAt) {
      const a = x + (tip.x - x) * 0.045 / 0.07, q = z + (tip.z - z) * 0.045 / 0.07;
      insulator(k, [a, tall(0.71), q], 0.9, 0.45, 4);
      k.rod('steel', tone.frost, [a, tall(0.71), q], [tip.x, tall(0.875), tip.z], 0.27, 0.12, 14);
    }
    ring(tone.carbon, 0.735, 0.03, 0.03, 0.022);
    lamp(k, 0xfc4434, 2.8 * on, [x, tall(0.755), z], [0.42, 0.36, 0.42]);
    for (const d of both) k.rod('steel', tone.brass, [HOUSE.x + d * 0.9, tall(0.39), HOUSE.z - 3.62], [x + d, tall(0.135), z + 2.55], 0.135);
  });
}
