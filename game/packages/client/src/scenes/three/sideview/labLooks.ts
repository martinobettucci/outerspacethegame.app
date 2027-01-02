/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
import * as T from 'three';
import type { LabRecipe } from '../../../interior/lab';
import { pack } from './clinicFront';
import type { Kit } from './kit';
import { hue } from './machines';

/** The colours of the building outside: slate, carbon, pearl, brass, cobalt and ice, with mint and lime plants. */
export const tone = { slate: 0x4d5b66, carbon: 0x262d33, pearl: 0xd5dade, frost: 0xb4c3cb, brass: 0xa27643, navy: 0x1d3654, teal: 0x5aa9b8, cobalt: 0x2f55a8, blue: 0x4a90ff, ice: 0xbfeaff, amber: 0xffb765, mint: 0x5fb594, lime: 0x9ab23f, water: 0x3fb4dc, linen: 0xe9e4d8, joint: 0x171c20 } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);
/** Which look a recipe has: the glass of its reactor, its pack, its colours. */
export const LOOKS: Record<LabRecipe, { kind: 0 | 1 | 2; deep: number; clear: number; band: number; dust: number }> = {
  med_1: { kind: 0, deep: 0x1f8a68, clear: 0x8dffd0, band: 0x7cc4ab, dust: 0xc9d2d8 },
  med_2: { kind: 1, deep: 0xb8571c, clear: 0xffc46a, band: 0xb45a3c, dust: 0xe6cf3a },
  med_3: { kind: 2, deep: 0x2350c8, clear: 0x8fc4ff, band: 0x5fb4ff, dust: 0xf0e6cf },
};

/** Half a turn of a round wall, seen from inside: what glows behind a vessel. */
export const behindGlass = (radius: number, height: number, sides = 26) => new T.CylinderGeometry(radius, radius, height, sides, 1, true, Math.PI / 2, Math.PI).scale(-1, 1, 1).translate(0, height / 2, 0);

/** A sealed jar of the ingredient: silver bars, yellow lumps or pale sticks. */
export function jar(k: Kit, recipe: LabRecipe, on: number) {
  const { kind, dust } = LOOKS[recipe], h = 0.44, r = 0.185;
  k.rod('machine', tone.carbon, [0, 0, 0], [0, 0.035, 0], r + 0.005, r + 0.005, 22);
  k.rod('panel', LOOKS[recipe].band, [0, h, 0], [0, h + 0.07, 0], r + 0.004, r - 0.01, 22);
  k.rod('steel', tone.brass, [0, h - 0.02, 0], [0, h, 0], r + 0.008, r + 0.008, 22);
  if (kind === 0) for (let i = 0; i < 5; i++) { const a = i * 1.257; k.box('steel', 0xdde4e8, [Math.cos(a) * 0.09, 0.19, Math.sin(a) * 0.09], [0.055, 0.29, 0.055], { rot: [0, -a, 0], bevel: 0.006 }); }
  else if (kind === 1) for (let i = 0; i < 9; i++) { const a = i * 2.4, w = 0.02 + 0.095 * ((i % 3) / 2); k.add('tiles', i % 2 ? dust : 0xcdb12b, new T.IcosahedronGeometry(0.062, 0).translate(Math.cos(a) * w, 0.1 + Math.floor(i / 3) * 0.09, Math.sin(a) * w)); }
  else for (let i = 0; i < 7; i++) { const a = i * 0.8976, w = i ? 0.1 : 0; k.rod('tiles', dust, [Math.cos(a) * w, 0.045, Math.sin(a) * w], [Math.cos(a) * w, 0.34 - (i % 3) * 0.03, Math.sin(a) * w], 0.03, 0.03, 8); }
  // Its light, so that the kind reads on a dark rack.
  k.rod('gauge', shine(dust, 0.12 + 0.3 * on), [0, 0.036, 0], [0, 0.044, 0], r - 0.02, r - 0.02, 18);
  k.add('glass', 0xdcebf0, new T.CylinderGeometry(r, r, h - 0.055, 22, 1, true).translate(0, 0.035 + (h - 0.055) / 2, 0));
}

/** An open pack on the table, what comes into it one unit high, and what closes it. Closed, it is
 * the pack that the clinic has on its shelves. */
export const HOLD = [{ low: 0.05, high: 0.16 }, { low: 0.02, high: 0.17 }, { low: 0.05, high: 0.13 }] as const;
export function openPack(k: Kit, recipe: LabRecipe) {
  const { kind, band } = LOOKS[recipe];
  if (kind === 0) for (const s of [-0.065, 0.065]) {
    k.rod('panel', tone.linen, [s, 0, 0], [s, 0.24, 0], 0.055, 0.055, 14); k.rod('paint', band, [s, 0.07, 0], [s, 0.13, 0], 0.057, 0.057, 14);
    k.rod('shade', tone.joint, [s, 0.24, 0], [s, 0.243, 0], 0.036, 0.036, 12);
  } else {
    const [w, h, d, t, c] = kind === 1 ? [0.24, 0.2, 0.26, 0.012, tone.linen] : [0.25, 0.2, 0.28, 0.03, 0xcfdde2];
    k.box('panel', c, [0, 0.006, 0], [w, 0.012, d], { bevel: 0 });
    for (const s of [-1, 1]) { k.box('panel', c, [s * (w - t) / 2, h / 2, 0], [t, h, d], { bevel: 0.004 }); k.box('panel', c, [0, h / 2, s * (d - t) / 2], [w - 2 * t, h, t], { bevel: 0.004 }); }
    if (kind === 1) k.box('paint', band, [0, 0.12, d / 2 + 0.002], [w, 0.07, 0.004], { bevel: 0 });
  }
}
export function filling(k: Kit, recipe: LabRecipe, on: number) {
  const { kind, clear } = LOOKS[recipe];
  // The level behind the window of each bottle.
  if (kind === 0) for (const s of [-0.065, 0.065]) k.box('gauge', shine(clear, 0.25 + 1.1 * on), [s, 0.5, 0.066], [0.022, 1, 0.006], { bevel: 0 });
  else if (kind === 1) for (let i = 0; i < 6; i++) k.box('panel', i % 2 ? tone.linen : 0xf4e7cf, [0, 0.5, -0.085 + i * 0.034], [0.19, 1, 0.02], { bevel: 0 });
  else k.add('gauge', shine(clear, 0.25 + 1.1 * on), new T.CylinderGeometry(0.07, 0.07, 1, 14).translate(0, 0.5, 0));
}
export function closing(k: Kit, recipe: LabRecipe) {
  const { kind, band } = LOOKS[recipe];
  if (kind === 0) for (const s of [-0.065, 0.065]) k.rod('paint', band, [s, 0.245, 0], [s, 0.31, 0], 0.035, 0.035, 12);
  else if (kind === 1) k.box('panel', tone.linen, [0, 0.232, 0], [0.24, 0.056, 0.26], { bevel: 0.01 });
  else { k.box('panel', 0xcfdde2, [0, 0.252, 0], [0.25, 0.096, 0.28], { bevel: 0.025 }); k.box('paint', band, [0, 0.24, 0], [0.256, 0.03, 0.286], { bevel: 0 }); k.rod('steel', tone.brass, [-0.06, 0.32, 0], [0.06, 0.32, 0], 0.012, 0.012, 8); }
}
/** Top of a closed pack. */
export const CLOSED = [0.31, 0.26, 0.332] as const;
/** The finished pack, the same as in the clinic. */
export const finished = (k: Kit, recipe: LabRecipe) => pack(k, LOOKS[recipe].kind);
export function tray(k: Kit, w: number, d: number, t: number) {
  k.box('paint', tone.slate, [0, t / 2, 0], [w, t, d], { bevel: 0.012 });
  for (const s of [-1, 1]) k.box('steel', hue.steel, [s * (w / 2 - 0.02), t / 2 + 0.01, 0], [0.04, t + 0.02, d + 0.01]);
}
