/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** The three bays of the slip, the engine that waits, and the bench of the accessories. */
import type { EngineType } from '@atg/shared';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp, screen } from './machines';
import { armPost } from './workshopArm';
import { shine, tone } from './workshopLooks';
import { TOOL_ARM } from './workshopPlan';
import { BAY, BAYS, BENCH, CONSOLE, CRANE, STAND } from './yardPlan';

/** A bundle of thin plates on edge: light steel. */
export function lightPlates(k: Kit) {
  for (let i = 0; i < 4; i++) k.box('steel', i % 2 ? 0xc6ccce : 0xaeb6ba, [-0.165 + i * 0.11, 0.27, 0], [0.05, 0.54, 0.56], { bevel: 0.006 });
  for (const z of [-0.2, 0.2]) k.box('paint', tone.brass, [0, 0.03, z], [0.44, 0.06, 0.05], { bevel: 0 });
}
/** A thick dark slab with its red end: heavy steel. */
export function heavySlab(k: Kit) {
  k.box('steel', 0x5b646a, [0, 0.14, 0], [0.66, 0.28, 0.6], { bevel: 0.03 }); k.box('steel', 0x6b757b, [0, 0.41, -0.02], [0.6, 0.24, 0.56], { bevel: 0.03 });
  for (const [y, w] of [[0.14, 0.5], [0.41, 0.44]] as const) k.box('paint', tone.red, [0, y, 0.302 - (y > 0.2 ? 0.04 : 0)], [w, 0.09, 0.01], { bevel: 0 });
}

/** The racks. The back of the two steel ones is the box where the crane takes its plates. */
export function bays(k: Kit, plates: Plates, on: number) {
  BAYS.forEach(({ x, width: w }, i) => {
    const front = BAY.z + BAY.depth / 2, back = i < 2 ? CRANE.z - 0.42 : BAY.z - BAY.depth / 2;
    k.part('bay', () => {
      for (const s of [-1, 1]) for (const z of [front - 0.04, BAY.z - BAY.depth / 2 + 0.04]) k.box('paint', tone.ochre, [x + s * (w / 2 - 0.05), BAY.top / 2, z], [0.1, BAY.top, 0.08], { bevel: 0.01 });
      for (const y of BAY.tiers) { k.box('paint', 0x3b454d, [x, y - 0.035, BAY.z], [w - 0.02, 0.06, BAY.depth]); for (const s of [-1, 1]) k.box('steel', tone.brass, [x, y - 0.035, BAY.z + s * (BAY.depth / 2 + 0.008)], [w - 0.22, 0.06, 0.016], { bevel: 0 }); }
      k.box('paint', tone.ochre, [x, BAY.top + 0.05, BAY.z], [w, 0.1, BAY.depth], { bevel: 0.01 });
      k.box('panel', 0x46535c, [x, BAY.top / 2, BAY.z - BAY.depth / 2 - 0.02], [w, BAY.top, 0.04], { bevel: 0 });
      lamp(k, hue.warm, 4 * on, [x, BAY.top - 0.02, front - 0.1], [w - 0.4, 0.03, 0.05]);
      // Low walls: a plate stands between them, and nobody sees where it comes from.
      if (i < 2) { for (const s of [-1, 1]) k.box('panel', 0x59646b, [x + s * 0.98, BAY.slot / 2, CRANE.z - 0.02], [0.08, BAY.slot, 0.72]); k.box('panel', 0x59646b, [x, BAY.slot / 2, back + 0.04], [1.88, BAY.slot, 0.08]); }
    });
    k.part('bay sign', () => k.box('paint', 0x202a31, [x, BAY.top + 0.38, BAY.z], [w * 0.7, 0.5, 0.06]));
    plates.put(['STEEL L', 'STEEL H', 'CELLS'][i]!, [x, BAY.top + 0.38, BAY.z + 0.04], 0.36, { ink: ['#d9e0e2', '#e9a08c', '#bfeaff'][i] });
  });
}

/** An engine at the size of a person, in the colour and the shape of its kind, its nozzle to the right. */
export function engineOf(k: Kit, kind: EngineType, [x, y, z]: V3) {
  const rod = (stuff: 'steel' | 'paint' | 'machine', c: number, a: number, b: number, r: number, tip = r, caps = true) => k.rod(stuff, c, [x + a, y, z], [x + b, y, z], r, tip, 26, caps);
  k.part('engine', () => {
    rod('machine', 0x59636a, -1.35, -0.95, 0.3, 0.5); rod('steel', 0x8b9298, -0.95, 0.35, 0.52);
    if (kind === 'cold') {
      // Cooling fins all round, and a narrow nozzle.
      for (let i = 0; i < 8; i++) rod('paint', i % 2 ? tone.cobalt : 0x4a78cf, -0.88 + i * 0.15, -0.81 + i * 0.15, 0.7);
      rod('steel', 0x6b757b, 0.35, 0.95, 0.4, 0.5, false); rod('steel', tone.ice, 0.93, 1, 0.52);
    } else if (kind === 'hot') {
      // A wide bell of brass that opens to the rear.
      for (const a of [-0.8, -0.2]) rod('paint', 0xb0541c, a, a + 0.24, 0.6);
      rod('steel', 0x3b4147, 0.35, 0.5, 0.36); rod('steel', tone.brass, 0.5, 1.35, 0.34, 0.74, false);
      for (let i = 0; i < 5; i++) rod('steel', 0x8a6a2c, 0.58 + i * 0.16, 0.62 + i * 0.16, 0.42 + i * 0.076);
    } else {
      // Two tanks under pressure beside the core.
      for (const s of [-1, 1]) { k.rod('paint', tone.mint, [x - 0.8, y + 0.06, z + s * 0.52], [x + 0.5, y + 0.06, z + s * 0.52], 0.32, 0.32, 20); for (const a of [-0.8, 0.5]) k.rod('paint', 0x8fc9b5, [x + a, y + 0.06, z + s * 0.52], [x + a + Math.sign(a) * 0.16, y + 0.06, z + s * 0.52], 0.32, 0.16, 20); for (const a of [-0.5, 0.2]) k.rod('steel', tone.brass, [x + a, y + 0.06, z + s * 0.52], [x + a + 0.06, y + 0.06, z + s * 0.52], 0.34, 0.34, 20); }
      rod('steel', 0x3b4147, 0.35, 1.1, 0.34, 0.5, false);
    }
    for (let i = 0; i < 5; i++) { const a = 0.5 + i * 0.5; k.hose('rubber', i % 2 ? 0x23262a : 0x8d3a1c, [[x - 1.1, y + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42], [x - 1, y + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6], [x - 0.9, y + Math.sin(a) * 0.52, z + Math.cos(a) * 0.52]], 0.035); }
  });
}
/** The stand: two cradles on a base. It is bare once the hull has taken its engine. */
export function engineStand(k: Kit, x: number, kind: EngineType, waits: boolean, on: number) {
  const { z, top } = STAND, y = top + 0.75;
  k.part('engine stand', () => {
    k.box('paint', 0x39434a, [x, 0.1, z], [3.2, 0.2, 1.7], { bevel: 0.04 });
    for (const s of [-0.62, 0.02]) { k.box('paint', tone.ochre, [x + s, 0.42, z], [0.16, 0.46, 1.5], { bevel: 0.02 }); for (const q of [-1, 1]) k.box('paint', tone.ochre, [x + s, 0.8, z + q * 0.62], [0.16, 0.34, 0.2], { bevel: 0.02 }); }
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.box('paint', j % 2 ? hue.dark : hue.hazard, [x + s * 1.5, 0.22, z + 0.3 + j * 0.2 - 0.2], [0.18, 0.05, 0.2], { bevel: 0 });
    // Its three lamps carry the colour of the engine that the yard is set to, also when the stand is bare.
    for (let j = 0; j < 3; j++) k.box('lamp', shine({ cold: 0x4f8dff, hot: 0xffa13a, gas: 0x6fe3bd }[kind], 3.4 * on), [x - 0.9 + j * 0.3, 0.13, z + 0.86], [0.22, 0.1, 0.02], { bevel: 0 });
  });
  if (waits) engineOf(k, kind, [x - 0.3, y, z]);
  // The setting changes: hoods off, on the floor beside the stand.
}

/** The bench: a low table for an article at its true size, the post of the arm behind it, and a case of tools. */
export function yardBench(k: Kit, x: number, on: number) {
  const { z, top, width: w, depth: d } = BENCH;
  k.part('bench', () => {
    k.box('machine', 0x424c53, [x, top / 2 - 0.02, z], [w - 0.2, top - 0.08, d - 0.2]);
    k.box('steel', 0x8d979c, [x, top - 0.03, z], [w, 0.06, d], { bevel: 0.015 });
    for (const s of [-1, 1]) k.box('paint', tone.cobalt, [x, top - 0.03, z + s * (d / 2 + 0.012)], [w - 0.1, 0.05, 0.02], { bevel: 0 });
    k.box('shade', 0x12181c, [x, 0.24, z + d / 2 - 0.09], [w - 0.24, 0.2, 0.04], { bevel: 0 });
  });
  armPost(k, 'tool post', x, TOOL_ARM);
  k.part('tool case', () => { const u = x + w / 2 + 0.75; k.box('paint', tone.red, [u, 0.5, z - 0.35], [0.8, 0.96, 0.6], { bevel: 0.03 }); for (let j = 0; j < 4; j++) k.box('steel', 0xc9c3b4, [u, 0.2 + j * 0.22, z - 0.042], [0.5, 0.03, 0.02], { bevel: 0 }); k.box('rubber', 0x1b1e20, [u, 0.99, z - 0.35], [0.7, 0.02, 0.5], { bevel: 0 }); lamp(k, hue.warm, 3 * on, [u, 0.94, z - 0.04], [0.6, 0.03, 0.02]); });
}
/** A console on its foot: flat hands rest on it, and its picture shows the thing in front. */
export function console(k: Kit, { x, z }: { x: number; z: number }, on: number) {
  k.part('console', () => {
    k.box('steel', hue.dark, [x, 0.03, z], [0.56, 0.06, 0.4]); k.box('machine', 0x46565a, [x, 0.48, z - 0.04], [0.3, 0.86, 0.2]);
    k.box('paint', 0x24353a, [x, CONSOLE.top - 0.035, z], [0.78, 0.07, 0.4], { bevel: 0.015 });
    screen(k, hue.cool, 1.4 * on, [x, 1.26, z - 0.13], 0.56, 0.36, x * 3);
  });
}
