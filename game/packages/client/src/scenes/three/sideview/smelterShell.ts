/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
import * as T from 'three';
import { trim } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import { bayAt, GLAZED, gateOf, SHED, smelterRoom, TUG } from './smelterPlan';
import type { Stage } from './stage';
import { chance } from './water';

/** Pearl plates, brass rings and a black hearth: the colours of the building outside. */
export const coat = { pearl: 0xd8d2c4, brass: 0xb58a3c, hearth: 0x2f3032, frost: 0x9fb4be, iron: 0x474d50, brick: 0x9a5236, soot: 0x232527 } as const;
/** Metres of ground and sky past both walls: beyond the edges of the widest screen. */
export const SIDES = 125;

/** Behind the glass and the gate: the road, the shed of the steel, and heaps of ore up to the sky. */
export function yard(stage: Stage, root: T.Group, level: number) {
  const k = new Kit(), { length: L, depth: D } = smelterRoom(level), { x } = gateOf(level), B = bayAt(level), mid = L / 2;
  k.part('yard', () => {
    k.box('concrete', 0x68645a, [mid, -0.09, -D - 37], [L + SIDES * 2, 0.12, 74], { bevel: 0 });
    k.box('concrete', 0x7c7a74, [x, -0.02, -D - 20], [4.8, 0.06, 40], { bevel: 0 });
    // A bank of slag closes the yard: the sky begins two metres over the ground.
    k.box('rock', 0x4a4038, [mid, 1.2, -D - 73.3], [L + SIDES * 2, 2.6, 1.2], { bevel: 0 });
    for (let i = 0; i < 26; i++) { const far = 26 + 20 * chance(i, 1), h = 2 + 3.4 * chance(i, 2); k.add('rock', [0x6a4636, 0x3a3f45, 0x7a5440][i % 3]!, new T.ConeGeometry(h * 1.9, h, 14).translate(mid - SIDES + 14 + (i * (L + SIDES * 2 - 28)) / 25, h / 2, -D - far)); }
    // The shed where the tug leaves the steel. It opens towards the road.
    const { from, to, near, far } = SHED, a = B + from, b = B + to, z = (near + far) / 2, deep = near - far;
    k.box('panel', 0x59666a, [a + 0.05, 1.7, z], [0.1, 3.4, deep]);
    for (const s of [near, far]) k.box('panel', 0x59666a, [(a + b) / 2, 1.7, s], [b - a, 3.4, 0.1]);
    k.box('panel', 0x59666a, [b, 2.4, z], [0.1, 2, deep]); k.box('paint', coat.iron, [(a + b) / 2, 3.46, z], [b - a + 0.4, 0.14, deep + 0.4]);
    k.box('steel', 0x7d8583, [(a + b) / 2 + 0.3, 0.36, z], [b - a - 0.2, 0.72, 1.3]);
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [x + (i % 2 ? 2 : -2), 0.12, -D - 5 - i * 4], [0.2, 0.2, 0.2]);
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, L, D, stage, SIDES));
}

/** Frames of the gate and of the glazed wall behind the vessels. */
export function openings(k: Kit, level: number, lit: boolean) {
  const gate = gateOf(level), { depth: D } = smelterRoom(level);
  k.part('gate frame', () => {
    trim(k, gate, -D, 0x4d5557, 0.91);
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      k.box('machine', 0x4d5557, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 9; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 1.09], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    k.rod('steel', 0x647177, [gate.x - 2.4, gate.height + 0.35, -D + 0.95], [gate.x + 2.4, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  k.part('glazed wall', () => {
    trim(k, GLAZED, -D, coat.iron);
    const { x, width: w, height: h } = GLAZED, z = -D + 0.12;
    for (let i = 0; i <= 5; i++) k.box('paint', coat.iron, [x - w / 2 + 0.08 + (i * (w - 0.16)) / 5, h / 2, z], [0.14, h - 0.01, 0.16]);
    for (const y of [0.1, 2, 3.95, 5.9, h - 0.07]) k.box('paint', coat.iron, [x, y, z], [w - 0.02, 0.14, 0.13]);
    for (let i = 0; i < 5; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xcfe0e6 : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / 5, h / 2, z - 0.02], [w / 5, h, 0.02], { bevel: 0 });
  });
}
/** The road of the tug, painted on the floor from the bundler to the gate. */
export const ROAD = { half: 1.12, from: -10.9, x: TUG.x } as const;
