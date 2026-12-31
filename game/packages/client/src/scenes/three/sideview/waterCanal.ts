/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
import * as T from 'three';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { RAKE } from './tools';
import { flangeOf, tone } from './waterLine';
import { ALOFT, CANAL, crownOf, deep, FEEDS, MAIN, MAST, NETS, PIERS, PLINTH, REAR, RISER, SCREEN, STAIRS, tall, UNIT, VAULT, WALK } from './waterPlan';
import { levelOf } from './sidePlan';
import { serviceLamp } from './waterWorks';

const at = (y: number) => PLINTH.y + tall(y);
/** Where the water leaves the canal for the tank under it. */
export const spoutOf = (x: number) => ({ x: x + 0.72, z: REAR.z + 0.95, y: 5.15 });

/** A wall with a round arch cut in it, for one bay. */
function spandrel(x: number, z: number, thick: number) {
  const r = VAULT.radius + 0.2, half = (PIERS[1]! - PIERS[0]!) / 2, low = VAULT.spring, top = CANAL.under, s = new T.Shape();
  s.moveTo(-half, low); s.lineTo(-r, low); s.absarc(0, low, r, Math.PI, 0, true); s.lineTo(half, low); s.lineTo(half, top); s.lineTo(-half, top); s.closePath();
  return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 14 }).translate(x, 0, z - thick / 2);
}

/** Four pairs of piers, three vaults and the channel over them. Its front is glass between posts, so that the water is seen from below. */
export function aqueduct(k: Kit, tanks: readonly number[], on: number) {
  const { z, from, to, under, floor, rim, rail, half, inside } = CANAL, mid = (from + to) / 2, long = to - from, mason = 0x99917d;
  k.part('aqueduct', () => {
    for (const x of PIERS) {
      k.box('machine', 0x2f373c, [x, 0.25, z], [0.06 * UNIT, 0.5, 0.21 * UNIT], { bevel: 0.04 });
      for (const s of [-1, 1]) {
        k.box('concrete', tone.ivory, [x, tall(0.265), z + s * 1.44], [0.81, 0.34 * UNIT, 0.65], { bevel: 0.05 });
        k.box('concrete', mason, [x, 0.74, z + s * 1.44], [0.92, 0.5, 0.76], { bevel: 0.04 });
        for (let y = 1.55; y < 3.5; y += 0.62) k.box('concrete', mason, [x, y, z + s * 1.44], [0.822, 0.02, 0.662], { bevel: 0 });
      }
      k.box('paint', tone.brass, [x, VAULT.spring, z], [0.93, 0.22, 0.204 * UNIT], { bevel: 0.03 });
    }
    for (let b = 0; b < 3; b++) {
      const x = (PIERS[b]! + PIERS[b + 1]!) / 2, n = 12;
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) * Math.PI) / n;
        k.box('concrete', i % 2 ? tone.ivory : 0xbdb59f, [x + VAULT.radius * Math.cos(t), VAULT.spring + VAULT.radius * Math.sin(t), z], [0.6, 0.44, VAULT.deep], { rot: [0, 0, t - Math.PI / 2], bevel: 0.03 });
      }
      for (const s of [-1, 1]) k.add('concrete', tone.ivory, spandrel(x, z + s * 1.5, 0.24));
      // The keystone, and the lamp of each bay on the edge of the slab.
      k.box('paint', tone.brass, [x, tall(0.425), z + VAULT.deep / 2 + 0.02], [0.4, 0.62, 0.16], { bevel: 0.03 });
      lamp(k, hue.warm, 5 * on, [x, (under + floor) / 2, z + 0.097 * UNIT + 0.03], [1.8, 0.24, 0.08]);
    }
    k.box('machine', 0x2f373c, [mid, (under + floor) / 2, z], [long, floor - under, 0.194 * UNIT], { bevel: 0.03 });
    // Back wall and both ends, of the pale stone of the model.
    k.box('concrete', tone.ivory, [mid, (floor + rim) / 2, z - half], [long, rim - floor, 0.32]);
    for (const x of [from + 0.16, to - 0.16]) k.box('concrete', tone.ivory, [x, (floor + rim) / 2, z], [0.32, rim - floor, inside * 2 + 0.2]);
    k.box('shade', 0x0c1c24, [mid, (floor + rim) / 2, z + half - 0.17], [long - 0.7, rim - floor - 0.04, 0.03], { bevel: 0 });
    k.box('glass', 0xa9dcea, [mid, (floor + rim) / 2, z + half], [long - 0.6, rim - floor, 0.04], { bevel: 0 });
    const posts = 12;
    for (let i = 0; i <= posts; i++) k.box('concrete', tone.ivory, [from + 0.2 + (i * (long - 0.4)) / posts, (floor + rim) / 2, z + half + 0.05], [i % 4 ? 0.14 : 0.4, rim - floor, 0.22], { bevel: 0.02 });
    for (const s of [-1, 1]) k.box('steel', tone.brass, [mid, rail - 0.09, z + s * half], [long, 0.18, 0.43], { bevel: 0.03 });
    // From the bed of the canal, through the crown of the vault, to each tank.
    for (const x of tanks) { const p = spoutOf(x); k.rod('steel', tone.brass, [p.x, under + 0.1, p.z], [p.x, p.y, p.z], 0.16, 0.16, 16); k.rod('steel', 0x6f787c, [p.x, p.y, p.z], [p.x, p.y + 0.12, p.z], 0.22, 0.22, 16); }
  });
  k.part('canal ladder', () => {
    const lz = deep(0.05), low = 1.35, high = tall(0.55), x = 27.95;
    for (const s of [-0.18, 0.18]) k.rod('steel', 0x8a9294, [x + s, low, lz], [x + s, high, lz], 0.03, 0.03, 7);
    for (let y = low + 0.2; y < high; y += 0.3) k.rod('steel', 0x8a9294, [x - 0.18, y, lz], [x + 0.18, y, lz], 0.018, 0.018, 6);
  });
}

/** The screen that lies in the canal, the leaves that it keeps, and the fork of its rake. */
export function canalScreen(k: Kit) {
  const { from, to, y, post } = SCREEN, front = CANAL.z + CANAL.inside - 0.2, back = CANAL.z - CANAL.half + 0.26, mid = (from + to) / 2;
  k.part('canal screen', () => {
    for (const x of [from, to]) k.box('steel', 0x6d777b, [x, y - 0.12, (front + back) / 2], [0.08, 0.1, front - back]);
    for (const z of [-14.62, -13.2]) k.box('steel', 0x6d777b, [mid, y - 0.1, z], [to - from, 0.08, 0.06]);
    for (let i = 1; i < 19; i++) k.box('steel', 0x7f898c, [from + (i * (to - from)) / 19, y - 0.08, -13.91], [0.022, 0.06, 1.4], { bevel: 0 });
    for (let i = 0; i < 16; i++) { const a = i * 2.4; k.box('cloth', i % 3 ? 0x4d6a34 : 0x7a5a2c, [mid + Math.cos(a) * 0.4 * ((i % 5) / 4), y - 0.043, -13.72 + Math.sin(a) * 0.16], [0.13, 0.01, 0.07], { rot: [0, a, 0], bevel: 0 }); }
  });
  k.part('rake fork', () => {
    const x = post.x - 0.13, z = post.z + RAKE.ahead, top = post.y + RAKE.fork, foot = CANAL.rail + 0.015;
    k.box('steel', hue.steel, [x, foot + 0.015, z], [0.44, 0.03, 0.1]);
    for (const s of [-0.19, 0.19]) k.rod('steel', hue.steel, [x + s, foot + 0.03, z], [x + s, top + 0.09, z], 0.014, 0.014, 7);
  });
}

/** The walkway behind the canal and its stair down to the terrace. Both are one part: each piece is let into the next. */
export function walkway(k: Kit, on: number) {
  const { y, from, to, near, far, line } = WALK, { x, count: n, run, rise } = STAIRS, mid = (from + to) / 2, side = 0.55, long = Math.hypot(n * run, n * rise), deck = 0x54626b, yellow = hue.hazard;
  k.part('flight', () => {
    k.box('steel', deck, [mid, y - 0.05, (near + far) / 2], [to - from, 0.1, near - far], { bevel: 0.01 });
    for (const z of [near - 0.08, far + 0.08]) k.box('paint', 0x3a454b, [mid, y - 0.16, z], [to - from, 0.18, 0.1]);
    for (const px of PIERS) {
      k.girder('paint', 0x3a454b, [px, 0, far + 0.2], [px, y - 0.1, far + 0.2], 0.2, 0.2); k.box('concrete', tone.slab, [px, 0.12, far + 0.2], [0.5, 0.24, 0.44]);
      k.rod('paint', 0x3a454b, [px, y - 1.5, far + 0.2], [px, y - 0.2, near - 0.25], 0.05, 0.05, 8);
    }
    const guard = (a: number, b: number, z: number) => {
      for (const h of [0.52, 1.02]) k.rod('paint', yellow, [a, y + h, z], [b, y + h, z], h > 1 ? 0.03 : 0.02, h > 1 ? 0.03 : 0.02, 8);
      const m = Math.max(1, Math.round((b - a) / 1.9));
      for (let i = 0; i <= m; i++) k.rod('paint', yellow, [a + (i * (b - a)) / m, y - 0.02, z], [a + (i * (b - a)) / m, y + 1.02, z], 0.024, 0.024, 8);
    };
    guard(from + 0.05, to, far + 0.05); guard(from + 0.05, SCREEN.from - 0.05, near - 0.06); guard(SCREEN.to + 0.25, to, near - 0.06);
    for (const h of [0.52, 1.02]) k.rod('paint', yellow, [from + 0.05, y + h, far + 0.05], [from + 0.05, y + h, near - 0.06], 0.024, 0.024, 8);
    // The flight, between two rails that meet those of the walkway.
    for (let i = 0; i < n; i++) k.box('steel', i % 2 ? 0x68737a : 0x5c676b, [x - (i + 0.5) * run, (i + 1) * rise - 0.02, line], [run + 0.015, 0.04, side * 2], { bevel: 0.006 });
    for (const s of [-1, 1]) {
      const z = line + s * (side - 0.03), h = line + s * (side + 0.05);
      k.box('paint', 0x3a454b, [x - (n * run) / 2 + 0.05, (n * rise) / 2 - 0.05, z], [long - 0.4, 0.2, 0.05], { rot: [0, 0, Math.atan2(rise, -run)], bevel: 0.01 });
      for (let i = 0; i < n; i += 4) k.rod('steel', hue.steel, [x - (i + 0.5) * run, (i + 1) * rise - 0.06, h], [x - (i + 0.5) * run, (i + 1) * rise + 0.97, h], 0.022, 0.022, 8);
      for (const u of [0.5, 0.97]) k.rod('paint', yellow, [x - 0.5 * run, rise + u, h], [to, y + u, h], u > 0.9 ? 0.032 : 0.02, u > 0.9 ? 0.032 : 0.02, 9);
      for (const i of [12, 25]) k.rod('paint', 0x3a454b, [x - i * run, 0, z], [x - i * run, i * rise - 0.1, z], 0.07, 0.07, 10);
    }
    for (let i = 3; i < n; i += 5) lamp(k, hue.warm, 0.3 + 1.8 * on, [x - i * run + 0.006, (i + 1) * rise - 0.055, line], [0.012, 0.018, 0.5]);
  });
  // Its own lamp, for whoever is up there while the line stands.
  k.at([0, y, 0], 0, () => serviceLamp(k, ALOFT));
}

/** The masonry behind the canal, the mast with a stage more at each level, and the frames of both nets. */
export function mastAndNets(k: Kit, level: number, on: number) {
  const { y, from, to, near, far } = PLINTH, { x, z } = MAST, lv = levelOf(level), crown = crownOf(level), carbon = 0x2f373c;
  k.part('plinth', () => {
    k.box('concrete', 0x8e8878, [(from + to) / 2, y / 2 - 0.05, (near + far) / 2], [to - from, y - 0.1, near - far - 0.2], { bevel: 0.05 });
    k.box('concrete', tone.ivory, [(from + to) / 2, y - 0.08, (near + far) / 2], [to - from + 0.2, 0.16, near - far], { bevel: 0.03 });
    for (let px = from + 0.6; px < to; px += 2.31) k.box('concrete', 0xa59d8a, [px, 1.1, near - 0.06], [0.5, 2.2, 0.1], { bevel: 0.02 });
    // What stands on it is let into it.
    k.rod('machine', carbon, [x, y - 0.02, z], [x, at(0.13), z], 0.07 * UNIT, 0.06 * UNIT, 24);
    k.rod('paint', 0x47545c, [x, at(0.12), z], [x, crown, z], 0.032 * UNIT, 0.018 * UNIT, 20);
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('paint', carbon, [x + s * 1.26, y - 0.02, z + d * 1.26], [x + s * 0.22, crown, z + d * 0.22], 0.1, 0.07, 10);
    for (let i = 0; i < lv + 2; i++) { const u = 0.24 + 0.13 * i, r = ((0.07 - (0.058 * (u - 0.08)) / (0.42 + 0.13 * lv)) * Math.SQRT2 + 0.006) * UNIT; k.rod('paint', i % 2 ? tone.ivory : tone.brass, [x, at(u) - 0.1, z], [x, at(u) + 0.1, z], r, r, 24); }
    for (let t = 0; t < lv; t++) for (let j = 0; j < 3; j++) { const v = vaneOf(t, j), yaw = v.yaw; k.rod('steel', tone.brass, [x, v.y, z], [x + Math.cos(yaw) * v.reach, v.y, z - Math.sin(yaw) * v.reach], 0.08, 0.06, 8); }
    k.rod('paint', tone.brass, [x, crown - 0.05, z], [x, crown + 0.14, z], 0.4, 0.4, 18); k.rod('lamp', new T.Color(hue.warm).multiplyScalar(5 * on), [x, crown + 0.14, z], [x, crown + 0.36, z], 0.22, 0.2, 14);
    // What it gathers runs to the canal, under the walkway.
    k.rod('steel', tone.brass, [x, 7.2, z], [x, 7.2, CANAL.z - CANAL.half - 0.19], 0.22, 0.22, 16);
    for (const n of NETS.x) {
      const up = (u: number): number => NETS.foot + (NETS.lean * (u - 0.08)) / 0.56;
      for (const s of [-NETS.half, NETS.half]) {
        k.rod('paint', carbon, [n + s, y - 0.02, NETS.foot], [n + s, at(0.64), up(0.64)], 0.13, 0.08, 10);
        k.rod('steel', hue.steel, [n + s, at(0.63), up(0.63)], [n + s, y - 0.02, NETS.foot - 1.98], 0.035, 0.035, 6);
      }
      for (const u of [0.34, 0.62]) k.rod('steel', tone.brass, [n - NETS.half, at(u), up(u)], [n + NETS.half, at(u), up(u)], 0.09, 0.09, 10);
      k.box('steel', 0x6d777b, [n, at(0.325), up(0.33) + 0.12], [NETS.half * 2, 0.2, 0.5], { bevel: 0.02 });
      const end = n - 0.06 * UNIT; k.rod('steel', tone.brass, [n, at(0.32), up(0.33) + 0.12], [end, 3.3, REAR.z - REAR.radius - 0.05], 0.13, 0.13, 12);
    }
  });
}
/** One sail of the mast: how high it hangs, which way, and from where to where on its spar. */
export function vaneOf(tier: number, i: number) {
  const reach = (0.127 - 0.009 * tier) * UNIT, inner = (0.067 - 0.01 * tier) * UNIT;
  return { y: at(0.61 + 0.13 * tier), yaw: Math.PI / 4 + (i * Math.PI * 2) / 3, reach, inner };
}

/** The bronze main low behind everything, the drum where both feeds mix, and the riser that lifts them to the canal. */
export function main(k: Kit, tanks: readonly { x: number; z: number; radius: number; front: boolean }[], on: number) {
  const { y, z, from, to } = MAIN, bronze = 0x9a6c35, r = 0.17, tube = (a: V3, b: V3, w = r) => k.rod('paint', bronze, a, b, w, w, 16), knee = (p: V3, w = r) => k.add('paint', bronze, new T.SphereGeometry(w * 1.3, 14, 9).translate(...p));
  k.part('main', () => {
    k.rod('paint', tone.iron, [FEEDS[0].x - 0.5, y, z], [FEEDS[1].x + 0.5, y, z], 0.34, 0.34, 24);
    for (const f of FEEDS) flangeOf(k, [f.x + 0.5, y, z], [1, 0, 0], 0.42);
    tube([FEEDS[1].x + 0.5, y, z], [RISER.x, y, z]); knee([RISER.x, y, z]); tube([RISER.x, y, z], [RISER.x, RISER.y, z], 0.23); knee([RISER.x, RISER.y, z], 0.23); tube([RISER.x, RISER.y, z], [RISER.x, RISER.y, CANAL.z + CANAL.half + 0.24], 0.23);
    for (const h of [2.6, 4.7]) flangeOf(k, [RISER.x, h, z], [0, 1, 0], 0.33);
    // Closed between what comes in and what is made.
    flangeOf(k, [from, y, z], [1, 0, 0], 0.27); k.rod('paint', hue.hazard, [from - 0.1, y, z], [from, y, z], 0.1, 0.19, 16);
    tube([from, y, z], [to, y, z]); knee([to, y, z]); tube([to, 0.02, z], [to, y, z]);
    for (const x of [6.4, 10.4, 17.2, 19.9, 23.3, 26.9, 30.2, 32.2]) { k.box('steel', 0x4d5759, [x, (y - r) / 2, z], [0.16, y - r, 0.3]); flangeOf(k, [x + 0.45, y, z], [1, 0, 0], 0.24); }
    for (const t of tanks) {
      // A tap for each tank, with its red wheel.
      const side = t.front ? t.z - t.radius - 0.24 : t.z + t.radius + 0.24;
      if (t.front) tube([t.x, y, z], [t.x, y, side], 0.1);
      k.rod('machine', 0x3a454b, [t.x, y + r, z], [t.x, y + 0.5, z], 0.06, 0.06, 10); k.add('paint', 0xa33a20, new T.TorusGeometry(0.21, 0.035, 7, 20).rotateX(Math.PI / 2 - 0.5).translate(t.x, y + 0.54, z + 0.05));
      k.rod('paint', 0xa33a20, [t.x - 0.2, y + 0.54, z + 0.05], [t.x + 0.2, y + 0.54, z + 0.05], 0.02, 0.02, 6);
    }
    lamp(k, hue.cool, 2.4 * on, [RISER.x, 3.65, z + 0.25], [0.12, 0.5, 0.04]);
  });
}
