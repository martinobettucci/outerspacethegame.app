/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import { cuts } from '../architecture/factoryCycles';
import type { Kit } from './kit';
import { hue } from './machines';
import { CELL, TRAY } from './refineryPlan';

/** The colours of the building outside: rust, dark iron, brass and pearl. */
export const tone = { rust: 0x8a4a2c, iron: 0x3b4247, brass: 0xb58a3c, pearl: 0xd9d4cb, slab: 0x7d7a74, pipe: 0x5d6b72, casing: 0x5a6670 } as const;
/** Body and tip of a crystal are also the two colours of its liquor. */
export const liquorOf = (c: Crystal) => ({ deep: cuts[c].body, clear: cuts[c].tip });
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

/** One crystal on its foot, with the cut that it has on the surface (`machinery/crystalShape.ts`). */
export function crystal(k: Kit, kind: Crystal, radius: number, height: number, on = 1) {
  const { body, tip, sides, cap, slim, twist } = cuts[kind], w = radius * slim, shaft = height * (1 - cap);
  k.at([0, 0, 0], twist, (a) => {
    a.rod('tiles', body, [0, 0, 0], [0, shaft * 0.2, 0], w * 0.8, w, sides);
    a.rod('tiles', body, [0, shaft * 0.2, 0], [0, shaft, 0], w, w * 0.94, sides);
    // The point shines a little by itself, so the cut reads against a dark rack.
    a.rod('gauge', shine(tip, 0.3 + 0.55 * on), [0, shaft, 0], [0, height, 0], w * 0.94, kind === 'crystal_nox' ? w * 0.3 : w * 0.06, sides);
  });
}

/** A silicon case on its foot, open above. Its front has a slot: the charge shows through it. */
export function casing(k: Kit) {
  const { radius: r, height: h } = CELL;
  k.rod('machine', tone.casing, [0, 0, 0], [0, h, 0], r, r, 14);
  for (const y of [0.05, h - 0.05]) k.rod('steel', 0xa9b1b5, [0, y - 0.022, 0], [0, y + 0.022, 0], r + 0.008, r + 0.008, 14);
  k.rod('shade', 0x0d1418, [0, h, 0], [0, h + 0.004, 0], r - 0.03, r - 0.03, 12);
  k.box('shade', 0x0d1418, [0, h / 2, r - 0.004], [0.11, h - 0.16, 0.03], { bevel: 0 });
}
/** The charge behind the slot, one unit high from its foot. */
export const CHARGE = { low: 0.09, high: CELL.height - 0.18, out: CELL.radius + 0.014 } as const;
export const charge = (k: Kit, kind: Crystal, on: number) => k.box('gauge', shine(liquorOf(kind).clear, 0.25 + 1.5 * on), [0, 0.5, 0], [0.085, 1, 0.006], { bevel: 0 });
export function cap(k: Kit) {
  const { radius: r, height: h, cap: c } = CELL;
  k.rod('steel', 0xc9b27a, [0, h + 0.005, 0], [0, h + c * 0.7, 0], r - 0.01, r - 0.02, 14);
  k.rod('steel', 0xe2e6e8, [0, h + c * 0.7, 0], [0, h + c, 0], 0.05, 0.045, 10);
}
/** A finished cell, for the rack. */
export function cell(k: Kit, kind: Crystal, on: number) {
  casing(k); cap(k);
  k.box('gauge', shine(liquorOf(kind).clear, 0.25 + 1.5 * on), [0, CHARGE.low + CHARGE.high / 2, CHARGE.out], [0.085, CHARGE.high, 0.006], { bevel: 0 });
}
export function tray(k: Kit, places: readonly number[]) {
  const { width: w, depth: d, thick: t } = TRAY;
  k.box('paint', 0x39454b, [0, t / 2, 0], [w, t, d], { bevel: 0.015 });
  for (const s of [-1, 1]) k.box('steel', hue.steel, [s * (w / 2 - 0.03), t / 2 + 0.01, 0], [0.05, t + 0.02, d + 0.01]);
  for (const x of places) k.at([x, t, 0], 0, casing);
}

/** The ship accessory on the bench, around its middle. At most 1.2 m wide, 0.6 m high. A better
 * version has brass bands. */
export function article(k: Kit, item: string) {
  const fine = item.endsWith('_enhanced');
  k.part('article', () => {
    for (const s of [-0.4, 0.4]) k.box('steel', hue.dark, [s, 0.05, 0], [0.08, 0.1, 0.42]);
    if (item.startsWith('ram_scoop')) {
      // A wide mouth, its throat and three vanes.
      k.rod('paint', 0x47616e, [0.42, 0.33, 0], [-0.1, 0.33, 0], 0.11, 0.14, 22);
      k.rod('panel', 0xc7ced0, [-0.1, 0.33, 0], [-0.56, 0.33, 0], 0.14, 0.24, 26, false);
      k.add('steel', fine ? 0xd2a544 : 0x8d979b, new T.TorusGeometry(0.235, 0.024, 8, 30).rotateY(Math.PI / 2).translate(-0.56, 0.33, 0));
      k.rod('shade', 0x0b1013, [-0.5, 0.33, 0], [-0.49, 0.33, 0], 0.2, 0.2, 22);
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; k.box('steel', 0xaab3b6, [-0.53, 0.33 + Math.sin(a) * 0.11, Math.cos(a) * 0.11], [0.03, 0.21, 0.016], { rot: [Math.PI / 2 - a, 0, 0], bevel: 0 }); }
      k.rod('machine', hue.dark, [0.42, 0.33, 0], [0.55, 0.33, 0], 0.15, 0.15, 20);
      if (fine) for (const x of [0.05, 0.25]) k.rod('steel', 0xd2a544, [x, 0.33, 0], [x + 0.05, 0.33, 0], 0.15, 0.15, 22);
    } else {
      // A coil through a stack of thin fins, between two headers.
      for (let i = 0; i < 15; i++) k.box('steel', i % 7 ? 0xb6bfc2 : 0x8d979b, [-0.42 + i * 0.06, 0.32, 0], [0.012, 0.4, 0.34], { bevel: 0 });
      for (const y of [0.2, 0.32, 0.44]) for (const z of [-0.09, 0.09]) k.rod('steel', 0xb8713a, [-0.5, y, z], [0.5, y, z], 0.026, 0.026, 10);
      for (const s of [-1, 1]) for (const [a, b] of [[0.2, 0.32], [0.32, 0.44]] as const) if ((s > 0) === (a < 0.3)) for (const z of [-0.09, 0.09]) k.add('steel', 0xb8713a, new T.TorusGeometry((b - a) / 2, 0.026, 8, 12, Math.PI).rotateZ(-s * Math.PI / 2).translate(s * 0.5, (a + b) / 2, z));
      if (fine) for (const x of [-0.24, 0.24]) k.box('steel', 0xd2a544, [x, 0.32, 0], [0.04, 0.44, 0.38]);
    }
  });
}
