/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** The terrace of the lab, its three pods on their columns, the ways to them and the glass roofs. The core is in
 * `labCore.ts`. Sizes and colours are those of the building on the colony (`architecture/lab.ts`). */
import * as T from 'three';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { shine, tone } from './labLooks';
import { AWNINGS, BALCONY, BRIDGE, CORE, COVERS, doorOf, FLOORS, GALLERY, gardensOf, lampsAt, POD, PODS, ROOM, tall, UNIT } from './labPlan';
import { hue, lamp } from './machines';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { flangeOf, pipe } from './waterLine';

const { length: L, depth: D } = ROOM;
/** A point round an axis: 0 looks at the viewer, a quarter of a turn to the right. */
export const round = (x: number, z: number, a: number, r: number, y: number): V3 => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
/** Flat plate on a circle, as those of the model. `lean` tips its top towards the axis. */
export const plate = (k: Kit, stuff: 'panel' | 'glass' | 'machine', color: number, [x, y, z]: V3, a: number, half: number, r: number, high: number, thick: number, lean = 0) =>
  k.box(stuff, color, round(x, z, a, r * Math.cos(half), y), [thick, high, 2 * r * Math.sin(half)], { rot: [0, a - Math.PI / 2, lean], bevel: stuff === 'glass' ? 0 : 0.02 });
/** Part of a ring between two angles, with its top at `y`. */
export function wedge(x: number, z: number, r0: number, r1: number, a0: number, a1: number, y: number, thick: number, sides = 4) {
  const s = new T.Shape(), at = (a: number, r: number) => [Math.sin(a) * r, -Math.cos(a) * r] as const;
  for (let i = 0; i <= sides; i++) { const p = at(a0 + ((a1 - a0) * i) / sides, r1); if (i) s.lineTo(...p); else s.moveTo(...p); }
  for (let i = sides; i >= 0; i--) s.lineTo(...at(a0 + ((a1 - a0) * i) / sides, r0));
  return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(x, y - thick, z);
}
/** Posts and two bars along a line, over a floor. */
export function rail(k: Kit, y: number, [x0, z0]: readonly [number, number], [x1, z1]: readonly [number, number]) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.2));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; k.rod('steel', tone.brass, [x, y, z], [x, y + 1.02, z], 0.022, 0.022, 7); }
  for (const h of [0.52, 1.02]) k.rod('steel', tone.brass, [x0, y + h, z0], [x1, y + h, z1], h > 1 ? 0.03 : 0.016, h > 1 ? 0.03 : 0.016, 8);
}

/** The floor of the terrace, its rail on the side of the land and the lamps of its corners. */
export function terrace(k: Kit, level: number, on: number) {
  const z = -D + 0.14, corner = levelOf(level) > 2 ? 0xa05cff : tone.ice;
  k.part('Floor', () => k.box('floor', 0x4b5257, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  k.part('terrace rail', () => { k.box('machine', tone.carbon, [L / 2, 0.13, z], [L - 0.1, 0.26, 0.16], { bevel: 0.02 }); rail(k, 0.2, [0.12, z], [L - 0.12, z]); });
  for (const [i, x] of [0.5, L - 0.5].entries()) k.part('corner lamp ' + (i + 1), () => {
    k.box('machine', tone.carbon, [x, 0.75, -0.95], [0.5, 1.5, 0.3], { bevel: 0.03 }); k.box('panel', tone.slate, [x, 1.54, -0.95], [0.9, 0.1, 0.34], { bevel: 0.02 });
    lamp(k, corner, 4.2 * on, [x, 1.66, -0.95], [0.78, 0.12, 0.2]);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

/** Three round pods at every level: foot, column, deck, pearl shell behind, glass at the sides, bronze frame, roof.
 * The panes of the front are taken off, their bronze stays. */
export function pods(k: Kit, plates: Plates, on: number) {
  PODS.forEach(({ x, z, floor: F }, i) => {
    const { radius, belly, slab, glass, foot, column, ring, roof, roofRadius } = POD, at = (a: number, r: number, y: number) => round(x, z, a, r, F + y), door = doorOf(i);
    k.part('house', () => {
      k.rod('machine', tone.carbon, [x, 0, z], [x, 0.62, z], foot, foot * 0.92, 40); k.rod('machine', tone.slate, [x, 0.62, z], [x, F - slab, z], column, column, 34);
      for (let j = 0; j < 3; j++) { const a = Math.PI + (j * Math.PI * 2) / 3 + 0.35; k.rod('steel', 0x7e8a92, round(x, z, a, 2.45, 0.6), at(a, 3.2, -0.86), 0.15, 0.13, 12); }
      k.rod('machine', tone.carbon, [x, F - slab, z], [x, F - 0.02, z], belly, radius, 56); k.rod('panel', 0x6b777f, [x, F - 0.02, z], [x, F, z], radius - 0.12, radius - 0.12, 56);
      k.add('steel', tone.brass, new T.TorusGeometry(radius + 0.01, 0.075, 9, 72).rotateX(Math.PI / 2).translate(x, F - 0.09, z));
      // The navy band under the glass and its line of light.
      k.add('panel', tone.navy, new T.CylinderGeometry(radius + 0.03, radius - 0.14, 0.42, 56, 1, true).translate(x, F - 0.36, z)); k.add('lamp', shine(tone.ice, 1.1 * on), new T.TorusGeometry(radius - 0.05, 0.022, 6, 72).rotateX(Math.PI / 2).translate(x, F - 0.59, z));
      for (let j = -5; j <= 5; j++) lamp(k, tone.amber, 2.6 * on, round(x, z, j * 0.2, radius - 0.2, F - 0.42), [0.12, 0.07, 0.07]);
      // The shell behind and its folded hood, then the panes of the sides.
      for (let j = -2; j <= 2; j++) plate(k, 'panel', j ? tone.pearl : tone.frost, [x, F + 2.07, z], Math.PI + j * 0.5, 0.246, glass + 0.06, 4.1, 0.14);
      for (let j = -1; j <= 1; j++) plate(k, 'panel', tone.pearl, [x, F + 4.66, z], Math.PI + j * 0.84, 0.41, 0.107 * UNIT, 1.8, 0.16, 0.95);
      for (const s of [-1, 1]) plate(k, 'glass', 0xcfe8f0, [x, F + 2.07, z], s * 1.575, 0.3, glass, 4, 0.03);
      for (const a of [-1.26, -0.5, 0.5, 1.26]) k.rod('steel', tone.brass, at(a, glass, 0), at(a, glass, ring), 0.075, 0.075, 10);
      for (const s of [-1, 1]) k.rod('steel', tone.brass, at(s * 1.89, glass, 0), at(s * 1.89, glass, ring), 0.06, 0.06, 10);
      k.add('steel', tone.brass, new T.TorusGeometry(glass, 0.09, 9, 72).rotateX(Math.PI / 2).translate(x, F + ring, z));
      for (const a of [-1.26, -0.5, 0.5, 1.26]) k.rod('panel', tone.pearl, at(a, glass, ring), at(a, 0.078 * UNIT, roof - 0.14), 0.09, 0.09, 10);
      k.rod('panel', tone.pearl, [x, F + roof - 0.21, z], [x, F + roof + 0.21, z], roofRadius, 0.07 * UNIT, 48); k.rod('steel', tone.brass, [x, F + roof - 0.26, z], [x, F + roof - 0.21, z], roofRadius + 0.03, roofRadius + 0.03, 48);
      lamp(k, tone.amber, 2.6 * on, at(0, 1.2, roof - 0.285), [1.7, 0.04, 0.14]);
      // The rail of the open front, up to the door on the side of the core.
      const a0 = door < 0 ? -0.9 : -1.22, a1 = door < 0 ? 1.22 : 0.9, n = 9, p = (j: number, y: number) => at(a0 + ((a1 - a0) * j) / n, radius - 0.12, y);
      for (let j = 0; j <= n; j++) k.rod('steel', tone.brass, p(j, 0), p(j, 1.02), 0.02, 0.02, 7);
      for (const y of [0.52, 1.02]) k.hose('steel', tone.brass, Array.from({ length: n + 1 }, (_, j) => p(j, y)), y > 1 ? 0.03 : 0.016, 48, 7);
      // The drain of each pod comes back to the foot of the core.
      const to = Math.atan2(CORE.x - x, CORE.z - z), low = round(x, z, to - 0.5, column + 0.12, 1.35), end = round(CORE.x, CORE.z, to + Math.PI, CORE.step - 0.1, 0.98);
      if (i !== 2) pipe(k, tone.brass, [round(x, z, to - 0.5, column + 0.12, F - slab + 0.05), low, [end[0], 1.35, end[2]], end], 0.12);
    });
    plates.put('LAB 0' + (i + 1), [x, F - 0.5, z + radius + 0.02], 0.5, { ink: '#e4c680' });
  });
}
/** Fans on the roofs and brass feeds from the cap, from the second level. */
export function feeds(k: Kit) {
  k.part('house', () => PODS.forEach(({ x, z, floor }) => {
    const a = Math.atan2(CORE.x - x, CORE.z - z), y = floor + POD.roof;
    k.rod('machine', tone.joint, [x, y + 0.2, z], [x, y + 0.7, z], 1.05, 0.9, 30); k.add('steel', tone.brass, new T.TorusGeometry(0.98, 0.05, 8, 40).rotateX(Math.PI / 2).translate(x, y + 0.98, z));
    for (let j = 0; j < 4; j++) k.rod('steel', tone.brass, round(x, z, j * Math.PI / 2 + 0.4, 0.98, y + 0.66), round(x, z, j * Math.PI / 2 + 0.4, 0.98, y + 0.98), 0.025, 0.025, 7);
    k.rod('paint', tone.brass, round(x, z, a, 0.045 * UNIT, y + 0.2), round(CORE.x, CORE.z, a + Math.PI, 0.125 * UNIT, tall(0.49)), 0.17, 0.17, 14); flangeOf(k, round(x, z, a, 0.045 * UNIT, y + 0.24), [0, 1, 0], 0.26);
  }));
}
/** A fan of a roof: four blades on their hub. */
export const fan = (k: Kit) => k.part('fan', () => { k.rod('steel', tone.slate, [0, 0, 0], [0, 0.16, 0], 0.16, 0.13, 16); for (let i = 0; i < 4; i++) { k.at([0, 0.08, 0], (i * Math.PI) / 2, (b) => b.box('panel', tone.pearl, [0.5, 0, 0], [0.72, 0.02, 0.26], { rot: [0.4, 0, 0], bevel: 0.006 })); } });

/** The ways from the core to the pods. */
export function ways(k: Kit, on: number) {
  k.part('house', () => {
    const { from, to, front, joint } = BALCONY, { z, half, thick } = BRIDGE, one = FLOORS[1]!, slab = (x0: number, x1: number, z0: number, z1: number, y: number) => {
      k.box('panel', tone.frost, [(x0 + x1) / 2, y - thick / 2, (z0 + z1) / 2], [x1 - x0, thick, z1 - z0], { bevel: 0.015 });
      lamp(k, tone.amber, 2 * on, [(x0 + x1) / 2, y - thick - 0.012, (z0 + z1) / 2], [Math.min(0.2, x1 - x0), 0.02, Math.min(0.6, z1 - z0)]);
    };
    slab(from, to, GALLERY.front, front, one); slab(to, 16.95, joint, front, one);
    rail(k, one, [from + 0.05, GALLERY.front - 0.06], [from + 0.05, front - 0.05]); rail(k, one, [from + 0.05, front - 0.05], [16.75, front - 0.05]); rail(k, one, [to - 0.05, GALLERY.front - 0.06], [to - 0.05, joint]);
    for (const [i, a, b] of [[1, PODS[1].x + 3.68, GALLERY.from], [2, GALLERY.to, PODS[2].x - 3.68]] as const) {
      const y = PODS[i].floor;
      slab(a, b, z - half, z + half, y);
      for (const s of [-1, 1]) rail(k, y, [a + (i === 1 ? 0.35 : 0), z + s * (half - 0.05)], [b - (i === 2 ? 0.35 : 0), z + s * (half - 0.05)]);
    }
  });
}

/** Glass roofs over the open part of each way. Their posts are bolted to the edge of the way. */
export function covers(k: Kit) {
  for (const { from, to, back, front, y, posts } of COVERS) k.part('cover', () => {
    const x = (from + to) / 2, z = (back + front) / 2, floor = FLOORS.reduce((a, f) => (f < y ? f : a), 0), bar = (cx: number, cz: number, w: number, d: number) => k.box('steel', tone.brass, [cx, y + 0.03, cz], [w, 0.06, d], { bevel: 0.008 });
    k.box('glass', 0xa9c4ce, [x, y + 0.075, z], [to - from, 0.02, front - back], { bevel: 0 });
    for (const q of [back + 0.03, front - 0.03]) bar(x, q, to - from, 0.05);
    for (const q of [from + 0.03, to - 0.03]) bar(q, z, 0.05, front - back);
    for (const [px, pz] of posts) k.rod('steel', tone.brass, [px, floor - 0.2, pz], [px, y + 0.03, pz], 0.03, 0.03, 8);
    // The posts of a bridge stand behind its rail: a short arm reaches the glass.
    for (const [px, pz] of posts) if (pz < back) k.box('steel', tone.brass, [px, y + 0.03, (pz + back) / 2], [0.05, 0.05, back - pz + 0.06], { bevel: 0.006 });
  });
}

/** Glass roofs over the work of the terrace, on brass posts. */
export function awnings(k: Kit, on: number) {
  AWNINGS.forEach(({ from, to, back, front, y }, i) => k.part('awning', () => {
    const n = Math.round((to - from) / 2.2), mid = (from + to) / 2, z = (back + front) / 2;
    k.box('glass', 0x7f98a4, [mid, y + 0.09, z], [to - from, 0.03, front - back], { bevel: 0 });
    for (let j = 0; j <= n; j++) k.box('steel', tone.brass, [from + ((to - from) * j) / n, y + 0.03, z], [0.05, 0.07, front - back], { bevel: 0.008 });
    for (const q of [back + 0.04, front - 0.04]) k.box('panel', tone.pearl, [mid, y + 0.04, q], [to - from + 0.06, 0.11, 0.08], { bevel: 0.015 });
    // The case of jars leaves by the back corner of the first roof: its post stands beside the rack.
    for (const q of [back + 0.06, front - 0.06]) for (const x of [from + 0.1, to - (i === 0 && q < z ? 1.5 : 0.1)]) { k.rod('steel', tone.brass, [x, 0, q], [x, y, q], 0.05, 0.05, 10); k.rod('machine', tone.carbon, [x, 0, q], [x, 0.1, q], 0.13, 0.11, 14); }
    lamp(k, tone.ice, 2.2 * on, [mid, y - 0.03, front - 0.04], [to - from - 0.8, 0.03, 0.05]);
  }));
}
/** The lamps that burn while the lines wait. */
export function waiting(k: Kit, level: number) {
  for (const { x, y, z, hangs } of lampsAt(level)) k.part('service lamp', () => {
    k.rod('paint', tone.carbon, [x, y + 0.1, z], [x, hangs, z], 0.025, 0.025, 8); k.rod('paint', hue.hazard, [x, y - 0.08, z], [x, y + 0.14, z], 0.34, 0.12, 20, false);
    k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, y - 0.06, z], [x, y - 0.03, z], 0.3, 0.3, 20);
  });
}

/** Plants on steps in the pods whose line is not built yet, and the metering shoe of the model over its landing. */
export function gardens(k: Kit, level: number, on: number) {
  for (const i of gardensOf(level)) { const { x, z, floor } = PODS[i]!; k.part('garden ' + (i + 1), () => k.at([x, floor, z], 0, (a) => {
    a.rod('panel', tone.slate, [0, 0, -0.9], [0, 0.72, -0.9], 2.55, 2.4, 40); a.rod('rock', 0x4a3a28, [0, 0.72, -0.9], [0, 0.74, -0.9], 2.3, 2.3, 36);
    a.rod('panel', 0x6b777f, [0, 0.74, -1.5], [0, 1.36, -1.5], 1.6, 1.5, 36); a.rod('rock', 0x4a3a28, [0, 1.36, -1.5], [0, 1.38, -1.5], 1.4, 1.4, 30);
    const ball = (px: number, y: number, pz: number, r: number, c: number) => a.add('cloth', c, new T.IcosahedronGeometry(r, 2).scale(1, 1.1, 1).translate(px, y, pz));
    ball(0, 1.95, -1.6, 0.78, tone.mint); ball(-0.95, 1.72, -1.35, 0.42, tone.lime); ball(0.9, 1.7, -1.3, 0.46, 0x4c9a78); ball(-0.35, 1.62, -0.55, 0.3, tone.lime);
    for (let j = 0; j < 9; j++) { const q = -1.75 + j * 0.44; ball(Math.sin(q) * 1.98, 0.98 + (j % 3) * 0.05, -0.9 + Math.cos(q) * 1.98, 0.27 + (j % 2) * 0.09, j % 3 ? tone.mint : tone.lime); }
    // The shoe hangs from the roof over a brass landing. It feeds the plants.
    a.rod('steel', 0x8c979e, [0, 4.1, 2.13], [0, 5.06, 2.13], 0.46, 0.5, 28); a.rod('panel', tone.pearl, [0, 3.62, 2.13], [0, 4.1, 2.13], 0.4, 0.4, 28); a.rod('lamp', shine(tone.ice, 2.4 * on), [0, 3.58, 2.13], [0, 3.62, 2.13], 0.36, 0.36, 26);
    a.rod('steel', tone.brass, [0, 0, 2.13], [0, 0.5, 2.13], 0.62, 0.58, 30); a.rod('rock', 0x4a3a28, [0, 0.5, 2.13], [0, 0.52, 2.13], 0.5, 0.5, 26); ball(0, 0.78, 2.13, 0.34, tone.mint);
    a.box('steel', tone.brass, [0, 4.58, 1.7], [0.16, 0.16, 0.7]);
  })); }
}
