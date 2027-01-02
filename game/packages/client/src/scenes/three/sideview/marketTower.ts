/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** The tower behind the globe: its closed base with the black portal, a glass stage for each level, the spiral stair
 * that people climb, and what crowns the third stage. Sizes are those of `architecture/market.ts`. */
import * as T from 'three';
import type { Kit, V3 } from './kit';
import { rail, round, wedge } from './labShell';
import { lamp } from './machines';
import { CROWN, PORTAL, SPIRAL, stagesAt, TOWER, towerFloors, type TowerStage } from './marketPlan';
import { arc, bow, shine, tone } from './marketShell';
import { levelOf } from './sidePlan';

const { x: X, z: Z } = TOWER, HOLE = SPIRAL.outer + 0.05;

/** A floor of the tower. `open`: the stair goes on through it. */
function slab(k: Kit, half: number, y0: number, y1: number, open: boolean, color: number = tone.pearl) {
  const put = (x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 > 0.01 && z1 - z0 > 0.01) k.box('panel', color, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], { bevel: open ? 0 : 0.05 }); };
  const [l, r, b, f] = [X - half, X + half, Z - half, Z + half];
  if (!open) { put(l, r, b, f); return; }
  const [hl, hr, hb, hf] = [SPIRAL.x - HOLE, SPIRAL.x + HOLE, SPIRAL.z - HOLE, SPIRAL.z + HOLE];
  put(l, r, hf, f); put(l, r, b, hb); put(l, hl, hb, hf); put(hr, r, hb, hf);
}

/** The dark base: its front is open at the portal, and the stair shows through it. */
export function base(k: Kit, level: number, on: number) {
  const { half, under, floor, eaves } = TOWER, f = PORTAL.z, w = PORTAL.width / 2, h = PORTAL.height, wide = half - w;
  k.part('house', () => {
    k.box('panel', 0x39434b, [X, under / 2, Z - half + 0.1], [2 * half, under, 0.2], { bevel: 0.03 });
    for (const s of [-1, 1]) {
      k.box('panel', tone.carbon, [X + s * (half - 0.1), under / 2, Z], [0.2, under, 2 * half - 0.4], { bevel: 0 }); k.box('panel', 0x39434b, [X + s * (w + wide / 2), under / 2, f - 0.1], [wide, under, 0.2], { bevel: 0.03 });
      k.box('steel', tone.brass, [X + s * (half - 0.12), under / 2, f + 0.02], [0.2, under, 0.1], { bevel: 0.02 });
      for (const y of [1.6, 4.2]) k.box('panel', tone.cobalt, [X + s * (w + wide / 2 + 0.2), y, f + 0.01], [1.3, 2, 0.05], { bevel: 0.02 });
      // The jambs: pearl, black, and their line of amber light.
      k.box('panel', tone.black, [X + s * (w + 0.13), h / 2, f + 0.08], [0.26, h, 0.34], { bevel: 0.03 }); k.box('panel', tone.pearl, [X + s * (w + 0.45), h / 2 + 0.1, f + 0.12], [0.38, h + 0.2, 0.42], { bevel: 0.05 }); lamp(k, tone.amber, 5 * on, [X + s * (w + 0.13), h / 2, f + 0.26], [0.13, h - 0.4, 0.02]);
    }
    k.box('panel', tone.black, [X, (h + under) / 2, f - 0.02], [2 * w + 0.6, under - h, 0.3], { bevel: 0.03 }); lamp(k, tone.ice, 6 * on, [X, h + 1.75, f + 0.15], [2.2, 0.2, 0.03]);
    arc(k, 'steel', tone.brass, [X, h - 0.1, f + 0.2], w + 0.42, 0.12, 0, Math.PI, 18); arc(k, 'panel', tone.pearl, [X, h - 0.1, f + 0.12], w + 0.2, 0.09, 0, Math.PI, 18);
    slab(k, eaves, under, floor, true);
    for (const s of [-1, 1]) lamp(k, tone.amber, 3 * on, [X + s * 2, under - 0.05, Z + 1.6], [1.5, 0.05, 0.16]);
    // What is kept in the hall of the tower, along its back wall.
    for (let i = 0; i < 3; i++) { k.box('panel', i % 2 ? tone.cobalt : 0x24466f, [X + 1.1 + i * 0.88, 1.15, Z - half + 0.5], [0.8, 2.3, 0.5], { bevel: 0.03 }); lamp(k, tone.amber, 1.8 * on, [X + 1.1 + i * 0.88, 1.7, Z - half + 0.76], [0.56, 0.4, 0.02]); }
  });
  stagesAt(level).forEach((s, i) => stage(k, s, i, levelOf(level), on));
  spiral(k, level, on);
}

/** One glass stage: brass at the corners, lit windows behind the glass and over the heads, and a pearl roof wider than it. */
function stage(k: Kit, { floor: y, under, roof, half }: TowerStage, i: number, level: number, on: number) {
  const high = under - y, f = Z + half, b = Z - half, goesOn = i === 0 && level > 1, front = half * 0.78;
  k.part('house', () => {
    k.box('panel', 0x223a58, [X, y + high / 2, b + 0.08], [2 * half, high, 0.16], { bevel: 0 });
    for (const s of [-1, 1]) {
      k.box('glass', 0xa9cfe0, [X + s * (half - 0.03), y + high / 2, Z], [0.05, high, 2 * half - 0.3], { bevel: 0 }); k.box('glass', 0xa9cfe0, [X + s * half * 0.5, y + 1.3, f - 0.03], [half - 0.2, 1.6, 0.04], { bevel: 0 });
      for (const q of [f - 0.06, b + 0.06]) k.box('steel', tone.brass, [X + s * (half - 0.06), y + high / 2, q], [0.22, high, 0.22], { bevel: 0.02 });
      // Two lit panes over the heads in front, four on the wall behind.
      const x = X + s * front * 0.53, w = front * 0.92, top = y + high * 0.72 + 0.12;
      k.box('panel', tone.black, [x, (y + 2.12 + under) / 2, f - 0.05], [half - 0.18, high - 2.12, 0.08], { bevel: 0.01 }); lamp(k, tone.amber, 3.4 * on, [x, Math.max(top, y + 2.42), f], [w, 0.42, 0.03]);
      for (const p of [0.35, 0.72]) lamp(k, tone.amber, 2.4 * on, [x, y + high * p, b + 0.175], [w, 0.42, 0.03]);
      for (let j = 1; j < 3; j++) k.box('steel', tone.carbon, [x + (j / 3 - 0.5) * w, Math.max(top, y + 2.42), f + 0.02], [0.05, 0.46, 0.03], { bevel: 0 });
    }
    k.box('panel', tone.carbon, [X, y + high / 2, f], [0.26, high, 0.2], { bevel: 0.02 }); k.box('panel', tone.carbon, [X, y + 0.22, f - 0.03], [2 * half - 0.2, 0.44, 0.1], { bevel: 0.02 }); k.box('steel', tone.brass, [X, y + 1.02, f - 0.08], [2 * half - 0.2, 0.06, 0.06], { bevel: 0 });
    slab(k, half + 0.3, under, roof, goesOn);
    lamp(k, tone.amber, 2.6 * on, [X + half * 0.4, under - 0.04, Z + half * 0.45], [half * 0.7, 0.05, 0.14]);
  });
  // The stair ends in this stage or crosses it: rails round it, open in front of its landing.
  if (i > 1) return;
  k.part('house', () => {
    const { x, z } = SPIRAL, e = HOLE + 0.03;
    if (x + e < X + half - 0.3) rail(k, y, [x + e, z - HOLE], [x + e, z + e]);
    if (x - e > X - half + 0.1) { rail(k, y, [x - e, z - HOLE], [x - e, z + e]); rail(k, y, [x - e, z + e], [x - 0.72, z + e]); }
    rail(k, y, [x + 0.72, z + e], [x + e, z + e]);
  });
}

/** Fourteen treads and a landing for each floor, round one post. */
function spiral(k: Kit, level: number, on: number) {
  const { x, z, outer, post } = SPIRAL, floors = towerFloors(level), unit = Math.PI / 8;
  k.part('flight', () => {
    k.rod('steel', tone.pearl, [x, 0, z], [x, floors.at(-1)! + 1.02, z], post, post, 18);
    floors.slice(0, -1).forEach((low, s) => {
      const rise = (floors[s + 1]! - low) / 15, points: V3[] = [];
      for (let t = 0; t < 14; t++) {
        const y = low + (t + 1) * rise, a = -unit - (t + 0.5) * unit;
        k.add('concrete', t % 2 ? 0xb0aca2 : 0x9d9a92, wedge(x, z, post, outer, a - unit / 2, a + unit / 2, y, 0.05, 3)); k.add('steel', tone.brass, wedge(x, z, post + 0.05, outer, a + unit / 2 - 0.02, a + unit / 2, y + 0.002, 0.03, 1));
        points.push(round(x, z, a, outer - 0.02, y + 0.96));
        if (t % 2) k.rod('steel', tone.brass, round(x, z, a, outer - 0.02, y), round(x, z, a, outer - 0.02, y + 0.96), 0.014, 0.014, 6);
        if (t % 4 === 1) lamp(k, tone.amber, 2.2 * on, round(x, z, a, outer - 0.2, y - 0.056), [0.12, 0.012, 0.12]);
      }
      k.hose('steel', tone.brass, points, 0.022, 60, 7);
      k.add('concrete', 0x9d9a92, wedge(x, z, post, outer, -unit, unit, low + 15 * rise, 0.05, 4));
    });
  });
}

/** Drum, spire, red lamp and the crescent that opens to the sky, on the third stage. */
export function crown(k: Kit, on: number) {
  const { drum, neck, tip, lamp: red, y, wide, high, from, to } = CROWN;
  k.part('house', () => {
    k.rod('steel', tone.brass, [X, drum, Z], [X, neck, Z], 1.35, 0.75, 32); k.rod('panel', tone.pearl, [X, neck - 0.1, Z], [X, tip, Z], 0.24, 0.06, 16);
    bow(k, 'steel', tone.brass, [X, y, Z], wide, high, 0.21, from, to, 6);
    k.add('lamp', shine(tone.red, 7 * on + 0.05), new T.SphereGeometry(0.34, 20, 14).translate(X, red, Z)); for (const s of [-1, 1]) k.rod('steel', tone.brass, [X, red + s * 0.3, Z], [X, red + s * 0.4, Z], 0.22, 0.22, 16);
  });
}
