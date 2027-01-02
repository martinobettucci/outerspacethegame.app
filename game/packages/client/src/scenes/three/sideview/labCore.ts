/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** The core of the lab, cut open at the front: its floors, its spiral stair, the shaft of its lift, its cap and
 * the lantern. Its lift moves in `labLift.ts`, its sample in `labMoves.ts`. */
import * as T from 'three';
import type { Kit, V3 } from './kit';
import { shine, tone } from './labLooks';
import { BALCONY, CORE, FLOORS, GALLERY, LIFT, SPIRAL, tall, UNIT } from './labPlan';
import { lamp } from './machines';
import { plate, rail, round, wedge } from './labShell';
import { levelOf } from './sidePlan';

/** The core: a dark foot open at the front, pearl plates round the back, a floor for each pod, and its cap. */
export function core(k: Kit, on: number) {
  const { x, z, foot, step, wall, open, under, cap, top } = CORE, high = tall(0.12), { from, to, back, front, thick } = GALLERY;
  k.part('house', () => {
    const turn = 2 * Math.PI - 2 * open;
    k.add('machine', tone.carbon, wedge(x, z, step - 0.45, foot, open, open + turn, high * 0.62, high * 0.62, 30));
    k.add('machine', tone.slate, wedge(x, z, step - 0.45, step, open, open + turn, high, high * 0.38, 30));
    k.add('steel', tone.brass, wedge(x, z, step, step + 0.05, open, open + turn, high * 0.9, 0.09, 30));
    // The plates of the armour are pale, with lit slots between them. Those of the front are taken off.
    for (let i = -4; i <= 4; i++) {
      const a = Math.PI + i * 0.44, y = (high + under) / 2;
      plate(k, 'panel', i % 2 ? tone.frost : tone.pearl, [x, y, z], a, 0.2, wall + 0.2, under - high, 0.12);
      if (i < 4) for (const f of FLOORS) lamp(k, tone.amber, 2.6 * on, round(x, z, a + 0.22, wall + 0.13, f + 1.55), [0.05, 1.5, 0.05]);
    }
    // One floor before the stair and the lift at the height of each pod.
    for (const y of FLOORS.slice(1)) {
      k.box('panel', tone.slate, [(from + to) / 2, y - thick / 2, (back + front) / 2], [to - from, thick, front - back], { bevel: 0.01 });
      k.box('panel', tone.slate, [(SPIRAL.x + SPIRAL.outer + 17.55) / 2, y - thick / 2, (LIFT.front + back) / 2], [17.55 - SPIRAL.x - SPIRAL.outer, thick, back - LIFT.front], { bevel: 0 });
      k.box('panel', tone.pearl, [(from + to) / 2, y - 0.13, front + 0.02], [to - from + 0.04, 0.26, 0.05], { bevel: 0.01 }); k.box('steel', tone.brass, [(from + to) / 2, y - 0.02, front + 0.05], [to - from, 0.035, 0.02], { bevel: 0 });
      lamp(k, tone.amber, 2.4 * on, [(from + to) / 2, y - thick - 0.02, front - 0.35], [to - from - 0.6, 0.035, 0.1]);
    }
    // The cap spreads over the galleries, as over the armour outside.
    k.rod('machine', tone.carbon, [x, under, z], [x, tall(0.47), z], wall, 0.13 * UNIT, 44); k.rod('steel', tone.brass, [x, tall(0.468), z], [x, tall(0.474), z], cap, cap, 44);
    k.rod('panel', tone.pearl, [x, tall(0.474), z], [x, tall(0.5), z], 0.135 * UNIT, 0.125 * UNIT, 44); k.rod('machine', tone.joint, [x, tall(0.5), z], [x, top, z], 0.09 * UNIT, 0.075 * UNIT, 36);
    lamp(k, tone.amber, 2.4 * on, [x, under - 0.02, front - 0.5], [3.4, 0.035, 0.1]);
    // Rails: open at the stair, at the lift and at each way to a pod.
    const [, one, two, three] = FLOORS as readonly [number, number, number, number], f = front - 0.06, s = SPIRAL.x;
    for (const y of [one, two, three]) { rail(k, y, [from + 0.3, back + 0.03], [s - 0.72, back + 0.03]); rail(k, y, [s + 0.72, back + 0.03], [s + SPIRAL.outer + 0.05, back + 0.03]); rail(k, y, [s + SPIRAL.outer + 0.05, back + 0.03], [s + SPIRAL.outer + 0.05, LIFT.front + 0.08]); }
    rail(k, one, [from + 0.05, f], [BALCONY.from, f]); rail(k, one, [BALCONY.to, f], [to - 0.05, f]); rail(k, one, [from + 0.05, back + 0.2], [from + 0.05, f]); rail(k, one, [to - 0.05, back + 0.2], [to - 0.05, f]);
    rail(k, two, [from + 0.05, f], [to - 0.05, f]); rail(k, two, [to - 0.05, back + 0.2], [to - 0.05, f]); rail(k, three, [from + 0.05, f], [to - 0.05, f]); rail(k, three, [from + 0.05, back + 0.2], [from + 0.05, f]);
  });
}

/** Fourteen treads and a landing for each floor, round one post, and the rail that climbs with them. */
export function spiral(k: Kit, on: number) {
  const { x, z, outer, post } = SPIRAL, unit = Math.PI / 8, from = -unit;
  k.part('flight', () => {
    k.rod('steel', tone.pearl, [x, 0, z], [x, FLOORS.at(-1)! + 1.02, z], post, post, 18);
    FLOORS.slice(0, -1).forEach((low, s) => {
      const rise = (FLOORS[s + 1]! - low) / 15, points: V3[] = [];
      for (let t = 0; t < 14; t++) {
        const y = low + (t + 1) * rise, a = from - (t + 0.5) * unit;
        k.add('concrete', t % 2 ? 0xb0b7ba : 0x9aa4a9, wedge(x, z, post, outer, a - unit / 2, a + unit / 2, y, 0.05, 3));
        k.add('steel', tone.brass, wedge(x, z, post + 0.05, outer, a + unit / 2 - 0.02, a + unit / 2, y + 0.002, 0.03, 1));
        points.push(round(x, z, a, outer - 0.02, y + 0.96));
        if (t % 2) k.rod('steel', tone.brass, round(x, z, a, outer - 0.02, y), round(x, z, a, outer - 0.02, y + 0.96), 0.014, 0.014, 6);
        if (t % 4 === 1) lamp(k, tone.amber, 2.2 * on, round(x, z, a, outer - 0.2, y - 0.056), [0.12, 0.012, 0.12]);
      }
      k.hose('steel', tone.brass, points, 0.022, 60, 7);
      k.add('concrete', 0x9aa4a9, wedge(x, z, post, outer, -unit, unit, low + 15 * rise, 0.05, 4));
    });
  });
}
/** The posts of the lift. Its cabin and its doors move: `labLift.ts`. */
export function shaft(k: Kit) {
  const { x, z, half, deep, front } = LIFT, top = CORE.under;
  k.part('lift shaft', () => {
    for (const s of [-1, 1]) for (const q of [z - deep - 0.02, front - 0.12]) k.box('steel', tone.slate, [x + s * (half + 0.03), top / 2, q], [0.06, top, 0.06], { bevel: 0.008 });
    for (const y of FLOORS) { for (const q of [z - deep - 0.02]) k.box('steel', tone.brass, [x, y + LIFT.high + 0.03, q], [2 * half, 0.05, 0.05], { bevel: 0 }); k.box('steel', tone.brass, [x, y + LIFT.high + 0.03, front - 0.06], [2 * half, 0.05, 0.05], { bevel: 0 }); }
  });
}

/** The lantern on the cap: an open lattice at the second level, its crown and its lights at the third. */
export function lantern(k: Kit, level: number, on: number) {
  const { x, z } = CORE, n = levelOf(level), S = Math.PI / 3, at = (a: number, r: number, y: number) => round(x, z, a, r * UNIT, tall(y)), drum = (stuff: 'steel' | 'panel' | 'machine', c: number, y0: number, y1: number, r0: number, r1: number, sides = 40) => k.rod(stuff, c, [x, tall(y0), z], [x, tall(y1), z], r0 * UNIT, r1 * UNIT, sides);
  if (n < 2) return;
  k.part('cradle', () => {
    drum('steel', tone.brass, 0.52, 0.55, 0.05, 0.062, 26); drum('panel', tone.navy, 0.55, 0.63, 0.06, 0.165, 6); drum('panel', 0x27496f, 0.63, 0.641, 0.17, 0.17, 6); drum('machine', tone.joint, 0.641, 0.645, 0.15, 0.15, 6); drum('steel', 0x9aa6ac, 0.645, 0.664, 0.045, 0.032, 24);
    for (let i = 0; i < 3; i++) { const a = Math.PI + (i * 2 * Math.PI) / 3; k.rod('steel', tone.brass, at(a, 0.115, 0.5), at(a, 0.145, 0.632), 0.22, 0.17, 12); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.rod('steel', tone.ice, at(i * S, 0.165, 0.64), at(i * S + (s * Math.PI) / 6, 0.112, 0.8), 0.13, 0.13, 9);
    for (let i = 0; i < 6; i++) k.rod('steel', tone.ice, at((i - 0.5) * S, 0.112, 0.8), at((i + 0.5) * S, 0.112, 0.8), 0.13, 0.13, 9);
    lamp(k, tone.ice, 2.4 * on, [x, tall(0.6462), z], [2.4, 0.03, 0.4]);
  });
  if (n < 3) return;
  k.part('crown', () => {
    drum('panel', 0x27496f, 0.804, 0.812, 0.116, 0.116, 6); drum('panel', tone.teal, 0.812, 0.888, 0.108, 0.01, 6);
    for (let i = 0; i < 6; i++) k.rod('steel', tone.ice, at((i + 0.5) * S, 0.112, 0.813), at((i + 0.5) * S, 0.012, 0.89), 0.1, 0.08, 8);
    k.rod('beacon', shine(tone.ice, 4 * on + 0.05), [x, tall(0.888), z], [x, tall(0.898), z], 0.2, 0.08, 14);
    // Glass on the three faces behind, and an emitter at the foot of three others.
    for (let i = -1; i <= 1; i++) { const a = Math.PI + i * S; k.add('glass', 0x9fd4ff, quad(at(a - S / 2, 0.142, 0.645), at(a + S / 2, 0.142, 0.645), at(a + S / 2, 0.108, 0.798), at(a - S / 2, 0.108, 0.798))); lamp(k, tone.blue, 5 * on, at(i * S, 0.146, 0.647), [1.3, 0.16, 0.3]); }
  });
}
/** A flat pane between four corners. */
function quad(a: V3, b: V3, c: V3, d: V3) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}
/** The sample of the colony: a clear block that hovers in the lattice. */
export const sample = (k: Kit, on: number) => k.part('core sample', () => { k.box('gauge', shine(tone.ice, 0.45 + 1.5 * on), [0, 0, 0], [1.32, 1.32, 1.32], { bevel: 0.08 }); k.box('glass', tone.ice, [0, 0, 0], [1.5, 1.5, 1.5], { bevel: 0.05 }); });
