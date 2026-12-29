/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
import * as T from 'three';
import type { Gap } from './frame';
import { insulator, tone } from './fuelcellLooks';
import { gateOf, glassOf, plantRoom } from './fuelcellPlan';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;
/** Behind the glass and the gate: the pylons that bring the power, and the switchyard at their feet. */
export function yard(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = plantRoom(level), k = new Kit(), mid = length / 2, gate = gateOf(level).x, far = -depth - 30;
  k.part('yard', () => {
    k.box('concrete', 0x63666a, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x50565c], [-66, 1.5, 0x5b6065]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    k.box('concrete', 0x7c8084, [gate, -0.02, -depth - 20], [5, 0.06, 40], { bevel: 0 });
    const step = 24, tall = 13;
    for (let i = -4; i <= 4; i++) {
      const x = 27 + i * step;
      for (const s of [-1, 1]) k.girder('paint', tone.slate, [x + s * 1.5, 0, far], [x + s * 0.3, tall, far], 0.3, 0.3);
      for (const [y, w] of [[tall - 0.4, 5.2], [tall - 3, 6.6]] as const) { k.girder('paint', tone.slate, [x - w / 2, y, far], [x + w / 2, y, far], 0.32, 0.3); for (const s of [-1, 1]) insulator(k, [x + s * (w / 2 - 0.3), y - 1.05, far], 0.9, 0.24, 4); }
      for (const [y, w] of [[tall - 0.4, 5.2], [tall - 3, 6.6]] as const) for (const s of [-1, 1]) if (i < 4) { const a = x + s * (w / 2 - 0.3); k.sag('rubber', 0x2a3138, [a, y - 1.05, far], [a + step, y - 1.05, far], 1.5, 0.045); }
      // A transformer and a pearl tank between two pylons.
      k.box('machine', tone.slate, [x + 9, 1.3, far + 6], [2.6, 2.6, 1.8], { bevel: 0.1 }); for (const s of [-0.8, 0, 0.8]) insulator(k, [x + 9 + s, 2.6, far + 6], 1.2, 0.22, 4);
      k.rod('panel', tone.pearl, [x + 14, 1.5, far + 4], [x + 18, 1.5, far + 4], 1.2, 1.2, 24); for (const s of [15, 17]) k.box('machine', tone.carbon, [x + s, 0.3, far + 4], [0.4, 0.8, 2]);
    }
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [gate + (i % 2 ? 2 : -2), 0.12, -depth - 3 - i * 4], [0.2, 0.2, 0.2]);
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}
/** Frames of the gate and of the glass walls. */
export function openings(k: Kit, level: number, lit: boolean) {
  const gate = gateOf(level), { depth: D } = plantRoom(level);
  k.part('gate frame', () => {
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      k.box('machine', tone.slate, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 5; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 1.09], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    k.rod('steel', 0x647177, [gate.x - 2.1, gate.height + 0.35, -D + 0.95], [gate.x + 2.1, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  glassOf(level).forEach((g, i) => k.part('glass wall ' + (i + 1), () => glazing(k, g, -D + 0.12, lit)));
}
function glazing(k: Kit, { x, width: w, height: h }: Gap, z: number, lit: boolean) {
  const n = Math.round(w / 1.8);
  for (let i = 0; i <= n; i++) k.box('paint', tone.carbon, [x - w / 2 + 0.08 + (i * (w - 0.16)) / n, h / 2, z], [0.13, h - 0.01, 0.16]);
  for (const y of [0.1, 3, 6, h - 0.07]) k.box('paint', tone.carbon, [x, y, z], [w - 0.02, 0.12, 0.13]);
  // Fillets against the wall, as thick as it is: seen from the side, no daylight comes through the joint.
  for (const s of [-1, 1]) k.box('paint', tone.carbon, [x + s * (w / 2 - 0.026), h / 2, z - 0.08], [0.06, h, 0.18], { bevel: 0 });
  k.box('paint', tone.carbon, [x, h - 0.026, z - 0.08], [w - 0.112, 0.06, 0.18], { bevel: 0 });
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xc4e4f2 : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n - 0.02, h - 0.2, 0.02], { bevel: 0 });
}
/** The service void under the cut is closed behind its pipes: no light of the sky comes through it. */
export const underside = (k: Kit, level: number) => k.part('underside', () => { const { length: L } = plantRoom(level); k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }); });
