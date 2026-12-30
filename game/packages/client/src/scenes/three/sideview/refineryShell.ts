/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
import * as T from 'three';
import { trim, type Gap } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import { tone } from './refineryLooks';
import { FLARE, gateOf, glassOf, refineryRoom } from './refineryPlan';
import type { Stage } from './stage';

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;
/** Behind the glass and the gate: the store of the raw liquor, its pipe bridge, and at the third level the flare. */
export function yard(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = refineryRoom(level), k = new Kit(), mid = length / 2, gate = gateOf(level).x, far = -depth - 26;
  k.part('yard', () => {
    k.box('concrete', 0x6d6a63, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x5b5a55], [-66, 1.5, 0x66645c]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    k.box('concrete', 0x82807a, [gate, -0.02, -depth - 20], [5, 0.06, 40], { bevel: 0 });
    for (let i = -7; i <= 7; i++) {
      const x = mid + i * 15;
      k.girder('paint', tone.rust, [x, 0, far], [x, 6, far], 0.4, 0.4);
      if (i % 3 === 0) { k.add('panel', tone.pearl, new T.SphereGeometry(3.6, 26, 16).translate(x + 7, 5.2, far - 9)); for (const s of [-2.4, 2.4]) k.rod('paint', tone.iron, [x + 7 + s, 0, far - 9], [x + 7 + s, 4, far - 9], 0.2, 0.2, 9); }
    }
    for (const [i, y] of [5.2, 5.8, 6.4].entries()) k.rod('paint', [tone.brass, tone.pipe, tone.rust][i]!, [mid - 105, y, far], [mid + 105, y, far], 0.24, 0.24, 12);
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [gate + (i % 2 ? 2 : -2), 0.12, -depth - 3 - i * 4], [0.2, 0.2, 0.2]);
    if (level > 2) {
      const { x, z, height: h } = FLARE;
      k.rod('paint', tone.iron, [x, 0, z], [x, h - 0.6, z], 0.34, 0.24, 16); k.rod('steel', tone.brass, [x, h - 0.6, z], [x, h, z], 0.24, 0.42, 18);
      for (const y of [2.4, 4.8, 7.2]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.14, z], 0.38, 0.38, 16);
      for (const s of [-1, 1]) k.rod('steel', 0x4d5559, [x + s * 4, 0, z], [x, 7, z], 0.05, 0.05, 6);
    }
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}
/** Frames of the gate and of the glass walls. */
export function openings(k: Kit, level: number, lit: boolean) {
  const gate = gateOf(level), { depth: D } = refineryRoom(level);
  k.part('gate frame', () => {
    trim(k, gate, -D, 0x4d5558, 0.91);
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      k.box('machine', 0x4d5558, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 5; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 1.09], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    k.rod('steel', 0x647177, [gate.x - 2.3, gate.height + 0.35, -D + 0.95], [gate.x + 2.3, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  glassOf(level).forEach((g, i) => k.part('glass wall ' + (i + 1), () => glazing(k, g, -D + 0.12, lit)));
}
function glazing(k: Kit, { x, width: w, height: h }: Gap, z: number, lit: boolean) {
  trim(k, { x, width: w, height: h }, z - 0.12, tone.iron);
  const n = Math.round(w / 1.65);
  for (let i = 0; i <= n; i++) k.box('paint', tone.iron, [x - w / 2 + 0.08 + (i * (w - 0.16)) / n, h / 2, z], [0.13, h - 0.01, 0.16]);
  for (const y of [0.1, 2.2, 4.4, 6.6, h - 0.07]) k.box('paint', tone.iron, [x, y, z], [w - 0.02, 0.12, 0.13]);
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xbfe5ef : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n, h, 0.02], { bevel: 0 });
}
