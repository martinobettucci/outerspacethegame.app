/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import { Atelier, coat, paint as p } from '../atelier';
import type { Climate } from '../planetRelief';
import { deckY, houseX, rigX } from './mount';

// The annex is part of the site. Cast footings, an expansion joint,
// return lines under a grating and the same shielded work lights on
// both ends give the connection a continuous scale in both shots.
export function serviceYard(climate: Climate) {
  const a = new Atelier(16, 3.8, climate);
  const sides = [-1, 1];
  a.box(p.joint, [0, -0.076, 0], [2.12, 0.166, 1.18]);
  for (const x of [houseX, rigX]) {
    a.box(coat.concrete(0xb2aaa0), [x, 0.017, 0], [1.023, 0.066, 1.076]);
    a.box(p.slate, [x, 0.055, 0], [0.972, 0.012, 0.998]);
    for (const s of sides) {
      a.box(p.joint, [x, 0.051, 0.51 * s], [0.978, 0.005, 0.021]);
      for (let i = 0; i < 32; i++)
        a.box(p.steel, [x - 0.458 + i * 0.0295, 0.054, 0.51 * s], [0.006, 0.004, 0.021]);
      a.box(p.ochre, [x, 0.052, 0.53 * s], [0.94, 0.003, 0.006]);
      for (const k of sides) {
        a.box(p.joint, [x + 0.398 * k, 0.051, 0.53 * s], [0.089, 0.01, 0.014]);
        a.lamp(k === 1 ? p.amber : p.ice, [x + 0.398 * k, 0.057, 0.53 * s], [0.057, 0.003, 0.005]);
      }
    }
  }
  // Recessed bed for the machine's feet and rubber isolation pads.
  a.box(p.carbon, [rigX, 0.067, 0], [0.923, 0.012, 0.944]);
  for (let i = 0; i < 5; i++) {
    a.box(p.steel, [rigX + 0.18 * (i - 2), deckY - 0.0025, 0], [0.175, 0.005, 0.912]);
  }
  for (const s of sides) {
    // Continuous coolant galleries. Flanges and clamps reveal the pipe diameter.
    const z = s * 0.552;
    a.box(p.carbon, [0.036, -0.018, z], [2.1, 0.115, 0.077]);
    for (const [i, tone] of [p.slate, p.ochre, p.frost].entries()) {
      const h = 0.026 - i * 0.032;
      const lane = z + s * 0.049;
      a.beam(tone, [-1.004, h, lane], [1.032, h, lane], 0.012, 0.012, false, 12);
      for (const x of [-0.94, -0.417, 0.035, 0.43, 0.98])
        a.beam(
          i === 1 ? p.brass : p.steel,
          [x - 0.005, h, lane],
          [x + 0.005, h, lane],
          0.015,
          0.015,
          false,
          12,
        );
    }
    for (const x of [-0.96, -0.683, -0.415, -0.12, 0.026, 0.186, 0.47, 0.74, 1.005]) {
      a.box(p.slate, [x, 0.003, z + s * 0.063], [0.018, 0.123, 0.012]);
      a.box(p.frost, [x, 0.042, z + s * 0.071], [0.008, 0.007, 0.004]);
    }
    for (const [x, w] of [
      [-0.538, 0.816],
      [0.603, 0.81],
    ] as const) {
      for (const y of [0.083, 0.106])
        a.beam(y > 0.09 ? p.ochre : p.frost, [x - w / 2, y, z], [x + w / 2, y, z], 0.0025);
      for (let i = 0; i <= 6; i++) {
        const u = x - w / 2 + (i * w) / 6;
        a.box(p.steel, [u, 0.077, z], [0.005, 0.059, 0.006]);
        a.box(p.carbon, [u, 0.055, z], [0.011, 0.019, 0.011]);
      }
    }
    // A pair of floodlight standards, clear of the common access strip.
    const x = s > 0 ? -0.965 : 1.021;
    a.box(p.slate, [x, 0.083, z], [0.034, 0.095, 0.037]);
    a.beam(p.frost, [x, 0.107, z], [x, 0.271, z], 0.008, 0.005);
    a.beam(p.carbon, [x, 0.26, z], [x, 0.295, z - s * 0.069], 0.006);
    a.box(p.carbon, [x, 0.293, z - s * 0.077], [0.072, 0.022, 0.035]);
    a.lamp(p.ice, [x, 0.281, z - s * 0.083], [0.055, 0.004, 0.021]);
    a.lamp(p.red, [x, 0.307, z - s * 0.077], [0.008, 0.006, 0.008]);
    // One transfer passage at either end of the expansion joint.
    a.box(p.joint, [0.037, 0.053, s * 0.478], [0.192, 0.012, 0.106]);
    for (let i = 0; i < 12; i++)
      a.box(p.frost, [0.037 + (i - 5.5) * 0.015, 0.061, s * 0.478], [0.008, 0.005, 0.099]);
    for (const b of sides) a.box(p.ochre, [0.037, 0.062, s * 0.478 + b * 0.051], [0.202, 0.005, 0.005]);
  }
  // Segmented, insulated bus between the service pit and primary facility.
  a.box(p.carbon, [0.038, 0.052, 0], [0.091, 0.027, 0.842]);
  for (let j = 0; j < 4; j++)
    a.beam(
      j === 1 ? p.ochre : p.steel,
      [0.005 + j * 0.022, 0.069, -0.428],
      [0.005 + j * 0.022, 0.069, 0.428],
      0.009,
    );
  for (let j = 0; j < 7; j++) {
    const z = (j - 3) * 0.131;
    a.box(p.slate, [0.038, 0.08, z], [0.114, 0.011, 0.029]);
    a.lamp(p.blue, [0.038, 0.087, z], [0.027, 0.004, 0.007]);
  }
  return a.finish('service-court');
}
