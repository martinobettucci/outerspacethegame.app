/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
import * as T from 'three';
import type { Gap } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';
import { tone } from './workshopLooks';
import { gateOf, glassOf, workshopRoom } from './workshopPlan';

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;
/** The mast of the third level, behind the glass. */
export const mastOf = (level: number) => ({ x: glassOf(level).x + 2.2, z: -33, height: 15 });

/** Behind the glass and the gate: the court of the workshop, its sheds and, at the third level, its mast. */
export function yard(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = workshopRoom(level), k = new Kit(), mid = length / 2, gate = gateOf(level).x, far = -depth - 26;
  k.part('yard', () => {
    k.box('concrete', 0x6d6a63, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x5b5a55], [-66, 1.5, 0x66645c]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    k.box('concrete', 0x82807a, [gate, -0.02, -depth - 20], [5, 0.06, 40], { bevel: 0 });
    // Low sheds of pearl and carbon, each with its brass edge.
    for (let i = -5; i <= 5; i++) {
      const x = mid + i * 21, h = 3.6 + ((i + 5) % 3) * 0.9;
      k.box('panel', i % 2 ? tone.pearl : 0x515b61, [x, h / 2, far], [13, h, 7]); k.box('steel', tone.brass, [x, h + 0.08, far], [13.4, 0.16, 7.4]);
      for (const s of [-4, 0, 4]) lamp(k, hue.warm, stage.evening ? 3 : 0.8, [x + s, h * 0.55, far + 3.52], [1.6, 0.6, 0.02]);
    }
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [gate + (i % 2 ? 2 : -2), 0.12, -depth - 3 - i * 4], [0.2, 0.2, 0.2]);
    if (level > 2) {
      const { x, z, height: h } = mastOf(level);
      k.rod('paint', tone.carbon, [x, 0, z], [x, h, z], 0.3, 0.09, 14);
      for (const y of [3, 6, 9]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.14, z], 0.36, 0.36, 16);
      for (const s of [-1, 1]) k.rod('steel', 0x4d5559, [x + s * 4.4, 0, z], [x, 8, z], 0.05, 0.05, 6);
    }
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}
/** Frames of the gate and of the glass wall, and the closed underside of the floor. */
export function openings(k: Kit, level: number, lit: boolean) {
  const gate = gateOf(level), { length: L, depth: D } = workshopRoom(level);
  k.part('gate frame', () => {
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      k.box('machine', 0x4d5558, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 5; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.44, -D + 1.09], [0.27, 0.44, 0.03], { bevel: 0 });
    }
    k.rod('steel', 0x647177, [gate.x - 1.9, gate.height + 0.35, -D + 0.95], [gate.x + 1.9, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
    edges(k, gate, -D);
  });
  k.part('glass wall', () => glazing(k, glassOf(level), -D + 0.12, lit));
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}
/** Fillets round an opening, up to the wall: no line of sky at its edge. */
function edges(k: Kit, { x, width: w, height: h }: Gap, z: number) {
  for (const s of [-1, 1]) k.box('paint', tone.carbon, [x + s * (w / 2 - 0.026), h / 2, z - 0.08], [0.06, h, 0.18], { bevel: 0 });
  k.box('paint', tone.carbon, [x, h - 0.026, z - 0.08], [w - 0.112, 0.06, 0.18], { bevel: 0 });
}
function glazing(k: Kit, g: Gap, z: number, lit: boolean) {
  const { x, width: w, height: h } = g, n = Math.round(w / 1.65);
  edges(k, g, z - 0.12);
  for (let i = 0; i <= n; i++) k.box('paint', tone.carbon, [x - w / 2 + 0.08 + (i * (w - 0.16)) / n, h / 2, z], [0.13, h - 0.01, 0.16]);
  for (const y of [0.1, 2.2, 4.4, h - 0.07]) k.box('paint', tone.carbon, [x, y, z], [w - 0.02, 0.12, 0.13]);
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xbfe5ef : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n - 0.02, h - 0.2, 0.02], { bevel: 0 });
}
