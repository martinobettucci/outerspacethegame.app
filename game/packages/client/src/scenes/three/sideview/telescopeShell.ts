/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import * as T from 'three';
import { lowHouse } from './houses';
import type { Kit } from './kit';
import { lamp } from './machines';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { benchHouse, CONTROL, HOUSE, PORCH, tall, telescopeRoom, UNIT, WEATHER } from './telescopePlan';

/** Colours of the building seen from the colony: slate and frost, pearl and carbon, brass rings, a cobalt fork, mint feeds. */
export const tone = {
  pearl: 0xdad7c7, frost: 0xa5abb2, steel: 0x68737d, slate: 0x47535e, carbon: 0x2a3138, cobalt: 0x325d8c, brass: 0xb48b53, mint: 0x338c83,
  amber: 0xffc258, ice: 0xd1ffff, violet: 0x9a5cff, blue: 0x59deff, red: 0xff4c36, teal: 0x6fd8d0,
} as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

/** The deck under everything, its rail on the side of the land, and the lamps of its corners. */
export function deck(k: Kit, level: number, on: number) {
  const { length: L, depth: D } = telescopeRoom(level), z = -D + 0.14, corner = levelOf(level) > 2 ? tone.violet : tone.ice;
  k.part('Floor', () => k.box('floor', 0x565b60, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  k.part('deck rail', () => {
    k.box('machine', tone.carbon, [L / 2, 0.13, z], [L - 0.1, 0.26, 0.16], { bevel: 0.02 });
    for (let i = 0, n = Math.round(L / 1.9); i <= n; i++) k.rod('steel', tone.brass, [0.12 + (i * (L - 0.24)) / n, 0.2, z], [0.12 + (i * (L - 0.24)) / n, 1.06, z], 0.024, 0.024, 8);
    for (const y of [0.62, 1.06]) k.rod('steel', tone.brass, [0.1, y, z], [L - 0.1, y, z], y > 1 ? 0.032 : 0.02, y > 1 ? 0.032 : 0.02, 8);
  });
  // The four posts of light at the corners of the model stand here at both ends of the deck and beside the mount.
  for (const [i, x] of [0.4, 14.3, 26.6, L - 0.4].entries()) k.part('corner lamp ' + (i + 1), () => {
    k.box('machine', tone.carbon, [x, 0.75, z + 0.24], [0.26, 1.5, 0.22], { bevel: 0.03 }); k.box('panel', tone.slate, [x, 1.54, z + 0.24], [1.1, 0.1, 0.26], { bevel: 0.02 });
    lamp(k, corner, 4.2 * on, [x, 1.66, z + 0.24], [0.96, 0.12, 0.14]);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

const look = (on: number) => ({ wall: 0x4a5661, frame: tone.pearl, roof: tone.slate, dark: tone.carbon, trim: tone.brass, light: tone.amber, on });
/** The control house with its drum and, from the second level, its cupola. The bench house and the
 * roof over the foot of the stairs. */
export function houses(k: Kit, level: number, on: number) {
  const b = benchHouse(level), n = levelOf(level);
  lowHouse(k, { ...HOUSE, ...CONTROL }, look(on), [{ x0: 0.9, x1: 4.9, y0: 1.7, y1: 3.1 }, { x0: 9.9, x1: 13, y0: 1.7, y1: 3.1 }], ['wall', 'glass']);
  lowHouse(k, { ...HOUSE, ...b }, look(on), [{ x0: 29.3, x1: 33.9, y0: 1.7, y1: 3.1 }, ...(n > 2 ? [{ x0: 39.4, x1: 42, y0: 1.7, y1: 3.1 }] : [])], ['open', 'wall']);
  k.part('house', () => {
    const { from, to, back, front } = PORCH, z = (back + front) / 2, y = (HOUSE.under + HOUSE.over) / 2;
    k.box('panel', tone.slate, [(from + to) / 2 - 0.05, y, z], [to - from + 0.1, HOUSE.over - HOUSE.under, front - back], { bevel: 0.03 }); k.box('panel', tone.pearl, [(from + to) / 2, HOUSE.under - 0.012, z], [to - from - 0.1, 0.03, front - back - 0.1], { bevel: 0 });
    for (const pz of [back + 0.14, front - 0.14]) { k.box('panel', tone.pearl, [from + 0.12, HOUSE.under / 2, pz], [0.18, HOUSE.under, 0.18], { bevel: 0.02 }); k.box('steel', tone.carbon, [from + 0.12, 0.04, pz], [0.34, 0.08, 0.34]); }
    k.box('steel', tone.brass, [from - 0.01, HOUSE.over - 0.03, z], [0.03, 0.05, front - back], { bevel: 0 });
    lamp(k, tone.amber, 3 * on, [(from + to) / 2, HOUSE.under - 0.05, z], [0.1, 0.035, 1.6]);
    // Over the control house: the brass drum of the model, and an air intake behind it.
    const r = 0.022 * UNIT;
    k.rod('machine', tone.carbon, [10.6, HOUSE.over - 0.02, -4.2], [10.6, HOUSE.over + 0.06, -4.2], r + 0.08, r + 0.08, 24); k.rod('steel', tone.brass, [10.6, HOUSE.over + 0.04, -4.2], [10.6, HOUSE.over + 0.38, -4.2], r + 0.03, r - 0.06, 24);
    k.box('machine', tone.steel, [7.4, HOUSE.over + 0.2, -9.4], [1.5, 0.42, 1.1], { bevel: 0.03 }); for (let i = 0; i < 5; i++) k.box('shade', 0x101418, [7.4, HOUSE.over + 0.1 + i * 0.06, -8.845], [1.2, 0.025, 0.02], { bevel: 0 });
  });
  if (n > 1) k.part('weather cupola', () => {
    // As on the roof of the model: a glass case under a pearl lid, with its band of amber. Its desk is right under it.
    const y = HOUSE.over, wide = 0.11 * UNIT, deep = 0.09 * UNIT, high = 0.036 * UNIT, z = -4.4, { x } = WEATHER;
    k.box('machine', tone.carbon, [x, y + 0.05, z], [wide + 0.14, 0.1, deep + 0.14], { bevel: 0.02 }); k.box('glass', 0xbfe6f0, [x, y + 0.1 + high / 2, z], [wide, high, deep], { bevel: 0 });
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) k.box('steel', tone.brass, [x + (sx * wide) / 2, y + 0.1 + high / 2, z + (sz * deep) / 2], [0.06, high, 0.06], { bevel: 0.01 });
    k.box('panel', tone.pearl, [x, y + 0.1 + high + 0.05, z], [0.12 * UNIT, 0.12, 0.1 * UNIT], { bevel: 0.03 }); lamp(k, tone.amber, 3 * on, [x, y + 0.24, z + deep / 2 + 0.03], [0.08 * UNIT, 0.14, 0.03]);
    // Its wind vane and its rain gauge.
    const top = tall(0.3); k.rod('steel', tone.steel, [x + 0.5, y + high + 0.2, z], [x + 0.5, top + 2.1, z], 0.025, 0.018, 8); k.box('steel', tone.brass, [x + 0.62, top + 2.05, z], [0.5, 0.09, 0.015], { bevel: 0 }); k.rod('glass', 0xbfe6f0, [x - 0.5, y + high + 0.2, z], [x - 0.5, y + high + 0.5, z], 0.07, 0.07, 14);
  });
}
