/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import { cuts } from '../architecture/factoryCycles';
import { facets, gem, lying } from './crystalLooks';
import { CARRIER, CRYSTAL, SLICE, WAFER, WAFER_RADIUS } from './fuelcellPlan';
import type { Kit, V3 } from './kit';
import { hue } from './machines';
import { casing } from './refineryLooks';

/** The colours of the building outside: slate and pearl, brass and terracotta, frost and ochre. */
export const tone = { slate: 0x47535e, carbon: 0x2a3138, pearl: 0xd9d6c9, brass: 0xb48b53, terra: 0xb14028, mint: 0x338c83, frost: 0xa5b4be, ochre: 0xd9872f, cobalt: 0x325d8c, pane: 0x2b6f80, joint: 0x181b20, casing: 0x55626c } as const;
/** Body and tip of the crystal give its light to the banks. */
export const lightOf = (c: Crystal) => ({ deep: cuts[c].body, clear: cuts[c].tip });

/** A slice keeps the outline of its crystal. Its foot lies at the origin. */
export const sliceRadius = (kind: Crystal) => 0.31 * cuts[kind].slim;
export function slice(k: Kit, kind: Crystal) {
  const { body, tip, sides, twist } = cuts[kind], r = sliceRadius(kind);
  k.add('tiles', body, facets(r, r, SLICE * 0.78, sides, twist));
  k.add('gauge', new T.Color(tip).multiplyScalar(0.55), facets(r * 0.985, r * 0.985, SLICE * 0.22, sides, twist).translate(0, SLICE * 0.78, 0));
}
/** A silicon plate: always round, dark and smooth. */
export const wafer = (k: Kit) => { k.rod('steel', 0x6d68b4, [0, 0, 0], [0, WAFER * 0.7, 0], WAFER_RADIUS, WAFER_RADIUS, 30); k.rod('steel', 0xb9b6ea, [0, WAFER * 0.7, 0], [0, WAFER, 0], WAFER_RADIUS - 0.012, WAFER_RADIUS - 0.012, 30); };
/** A crystal in its cradle, its point towards the viewer, and the one that lies in the bed of the saw. */
export const racked = (k: Kit, kind: Crystal) => gem(k, kind, lying('z', 0, 0, 0, CRYSTAL.long), 0.26, CRYSTAL.long);
export const bedded = (k: Kit, kind: Crystal) => gem(k, kind, new T.Matrix4().makeTranslation(CRYSTAL.long / 2, 0, 0).multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)), CRYSTAL.radius, CRYSTAL.long);

/** What carries a stack along the line, with the dark track of its gauge. Its middle is the origin, its foot is at 0. */
export const GAUGE = { long: 0.62, y: 0.04, out: CARRIER.depth / 2 + 0.014 } as const;
export function carrier(k: Kit) {
  const { width: w, depth: d, thick: t } = CARRIER;
  k.box('paint', tone.carbon, [0, t / 2, 0], [w, t, d], { bevel: 0.015 });
  for (const s of [-1, 1]) k.box('steel', tone.brass, [s * (w / 2 - 0.035), t / 2 + 0.004, 0], [0.05, t + 0.008, d - 0.02]);
  k.box('shade', 0x0b1013, [0, GAUGE.y, d / 2 + 0.004], [GAUGE.long + 0.03, 0.05, 0.008], { bevel: 0 });
}

/** A stack of terracotta sheds on its bolt. */
export function insulator(k: Kit, [x, y, z]: V3, high: number, radius: number, sheds = 4) {
  k.rod('steel', hue.steel, [x, y, z], [x, y + high, z], radius * 0.28, radius * 0.28, 10);
  for (let i = 0; i < sheds; i++) { const at = y + ((i + 0.12) * high) / sheds; k.rod('tiles', tone.terra, [x, at, z], [x, at + (high / sheds) * 0.72, z], radius, radius * 0.55, 18); }
}

const FINE = 0xd2a544;
/** The ship accessory on the bench, around its middle. At most 1.2 m wide, 0.6 m high. A better
 * version has brass bands. */
export function article(k: Kit, item: string) {
  const fine = item.endsWith('_enhanced');
  k.part('article', () => {
    for (const s of [-0.4, 0.4]) k.box('steel', hue.dark, [s, 0.05, 0], [0.08, 0.1, 0.42]);
    if (item.startsWith('solar_sails')) {
      // A gold cloth in tight folds between two booms.
      for (const y of [0.15, 0.53]) k.rod('steel', 0xaab3b6, [-0.56, y, 0], [0.56, y, 0], 0.022, 0.022, 10);
      for (let i = 0; i < 14; i++) k.box('panel', i % 2 ? 0xe0b64c : 0xb98a2c, [-0.455 + i * 0.07, 0.34, 0], [0.012, 0.34, 0.33], { rot: [0, i % 2 ? 0.2 : -0.2, 0], bevel: 0 });
      for (const s of [-1, 1]) k.box('machine', tone.slate, [s * 0.54, 0.34, 0], [0.06, 0.5, 0.2]);
      if (fine) for (const x of [-0.24, 0.24]) k.box('steel', FINE, [x, 0.34, 0], [0.04, 0.42, 0.37]);
    } else if (item.startsWith('cell_cracker')) {
      // Two toothed jaws, a screw, and the cell between them.
      k.box('machine', tone.slate, [0, 0.13, 0], [1.02, 0.06, 0.3]);
      k.at([0, 0.16, 0], 0, casing, 0.72);
      for (const s of [-1, 1]) { k.box('machine', 0x5d6a72, [s * 0.24, 0.35, 0], [0.12, 0.38, 0.28], { bevel: 0.02 }); for (let i = 0; i < 4; i++) k.box('paint', tone.ochre, [s * 0.16, 0.22 + i * 0.09, 0], [0.05, 0.04, 0.24]); }
      k.rod('steel', 0xc2c8c8, [0.3, 0.35, 0], [0.52, 0.35, 0], 0.04, 0.04, 12); k.rod('steel', hue.steel, [0.53, 0.2, 0], [0.53, 0.5, 0], 0.018, 0.018, 8);
      if (fine) for (const s of [-1, 1]) for (const y of [0.24, 0.46]) k.box('steel', FINE, [s * 0.24, y, 0], [0.135, 0.035, 0.295]);
    } else {
      // A lying bottle, its nozzle and the round face of its gauge.
      k.rod('paint', 0x8fa3ad, [-0.36, 0.3, 0], [0.24, 0.3, 0], 0.18, 0.18, 26);
      for (const [x, sx] of [[-0.36, 0.55], [0.24, 0.55]] as const) k.add('paint', 0x8fa3ad, new T.SphereGeometry(0.18, 22, 14).scale(sx, 1, 1).translate(x, 0.3, 0));
      k.rod('steel', tone.brass, [0.3, 0.3, 0], [0.5, 0.3, 0], 0.05, 0.05, 14); k.rod('steel', 0xc2c8c8, [0.5, 0.3, 0], [0.6, 0.3, 0], 0.03, 0.075, 14);
      k.rod('machine', hue.dark, [-0.06, 0.45, 0.06], [-0.06, 0.45, 0.17], 0.11, 0.11, 22); k.rod('panel', 0xe9e6da, [-0.06, 0.45, 0.17], [-0.06, 0.45, 0.178], 0.095, 0.095, 22); k.box('paint', 0xc8381c, [-0.04, 0.475, 0.182], [0.012, 0.07, 0.006], { rot: [0, 0, -0.6], bevel: 0 });
      if (fine) for (const x of [-0.28, 0.14]) k.rod('steel', FINE, [x, 0.3, 0], [x + 0.05, 0.3, 0], 0.19, 0.19, 26);
    }
  });
}
