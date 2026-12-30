/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
import * as T from 'three';
import { trim, type Gap } from './frame';
import { Kit } from './kit';
import { tone } from './labLooks';
import { gateOf, glassOf, labRoom } from './labPlan';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;
/** Behind the windows and the gate: glasshouses on their feet, the campus of the lab, and the lane of the gate. */
export function yard(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = labRoom(level), k = new Kit(), mid = length / 2, gate = gateOf(level).x, far = -depth - 24;
  k.part('yard', () => {
    k.box('concrete', 0x6a7174, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x55605a], [-66, 1.5, 0x5f6b62]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    k.box('concrete', 0x858c8f, [gate, -0.02, -depth - 20], [4.6, 0.06, 40], { bevel: 0 });
    for (let i = -8; i <= 8; i++) {
      const x = mid + i * 13 + 4, y = 1.6 + ((i + 9) % 3) * 1.3;
      // The glazed rooms of the building, at rising heights on their pedestals.
      k.rod('machine', tone.carbon, [x, 0, far], [x, y - 0.4, far], 1.1, 0.9, 16); k.rod('machine', tone.carbon, [x, y - 0.4, far], [x, y, far], 2.4, 2.9, 24);
      k.rod('panel', tone.frost, [x, y, far], [x, y + 2.7, far], 2.7, 2.7, 24); k.rod('panel', tone.pearl, [x, y + 2.7, far], [x, y + 3.6, far], 2.9, 1.7, 24);
      for (const s of [-1, 0, 1]) k.box('paint', tone.brass, [x + s * 1.2, y + 1.35, far + 2.62 - Math.abs(s) * 0.2], [0.09, 2.7, 0.09]);
      for (const s of [-0.6, 0.6]) k.add('cloth', s < 0 ? tone.mint : tone.lime, new T.SphereGeometry(0.62, 12, 9).translate(x + s, y + 0.9, far + 2.2));
      for (const s of [4.4, 7.4]) k.add('cloth', s < 5 ? tone.mint : tone.lime, new T.SphereGeometry(1.1, 12, 9).translate(x + s, 0.7, far + 7));
    }
    for (let i = 0; i < 6; i++) lamp(k, hue.cool, 5, [gate + (i % 2 ? 1.8 : -1.8), 0.12, -depth - 3 - i * 4], [0.2, 0.2, 0.2]);
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}
/** Frames of the gate and of the windows. */
export function openings(k: Kit, level: number, lit: boolean) {
  const gate = gateOf(level), { depth: D } = labRoom(level);
  k.part('gate frame', () => {
    trim(k, gate, -D, tone.slate, 0.91);
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [gate.x + s * (gate.width / 2 + 0.14), gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
    k.box('panel', tone.pearl, [gate.x, gate.height + 0.2, -D + 0.9], [gate.width + 0.56, 0.4, 0.34]); k.box('paint', tone.cobalt, [gate.x, gate.height + 0.2, -D + 1.08], [gate.width, 0.1, 0.02], { bevel: 0 });
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  glassOf(level).forEach((g, i) => k.part('window ' + (i + 1), () => glazing(k, g, -D + 0.12, lit)));
}
function glazing(k: Kit, { x, width: w, height: h }: Gap, z: number, lit: boolean) {
  trim(k, { x, width: w, height: h }, z - 0.12, tone.carbon);
  const n = 4;
  for (let i = 0; i <= n; i++) k.box('paint', tone.brass, [x - w / 2 + 0.07 + (i * (w - 0.14)) / n, h / 2, z], [i % n ? 0.07 : 0.12, h - 0.01, 0.14]);
  for (const y of [0.1, 3.6, h - 0.07]) k.box('paint', tone.brass, [x, y, z], [w - 0.02, 0.1, 0.12]);
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xbfe5ef : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n, h, 0.02], { bevel: 0 });
}
/** The plants on steps at the foot of each window, as in the glazed rooms of the building. */
export function terraces(k: Kit, level: number) {
  const z = -labRoom(level).depth;
  glassOf(level).forEach((g, i) => k.part('terrace ' + (i + 1), () => {
    for (const [dz, y, w] of [[1.18, 0.42, 4.3], [0.82, 0.78, 3.9]] as const) { k.box('panel', tone.slate, [g.x, y / 2, z + dz], [w, y, 0.34], { bevel: 0.03 }); k.box('rock', 0x4a3a28, [g.x, y + 0.01, z + dz], [w - 0.12, 0.03, 0.24], { bevel: 0 }); }
    for (let j = 0; j < 11; j++) {
      const back = j % 2, x = g.x - 1.75 + j * 0.35, r = 0.15 + ((j * 7) % 5) * 0.022;
      k.add('cloth', j % 3 ? tone.mint : tone.lime, new T.SphereGeometry(r, 11, 8).scale(1, 1.2, 0.8).translate(x, (back ? 0.78 : 0.42) + r, z + (back ? 0.82 : 1.18)));
    }
  }));
}
