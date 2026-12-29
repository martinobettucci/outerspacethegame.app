/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import type { SmelterFacts } from '../../../interior/smelter';
import { shape } from './depotPlan';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { looks, shield } from './mineLooks';
import {
  BELT, BLAST, CHARGE, DECK, FAN, FEED, FEEDS, FURNACE, FURNACE_AT, furnaceRadius, GATE_WHEEL, HOIST, linesAt, SHIELD, STOVE, TAPHOLE,
} from './smelterPlan';
import { coat } from './smelterShell';
import { WHEEL, type Post } from './tools';
import { pipe } from './waterLine';

const { x: X, z: Z } = FURNACE;
/** The vessel that keeps a good: the same in every room. */
export const storeOf = (r: ResourceId) => looks[r]?.store ?? shape(r);
export const feedVessel = (i: number, resource: ResourceId) => ({ resource, kind: storeOf(resource), x: FEEDS[i]!.x, y: 0, z: FEEDS[i]!.z, width: FEED.width, height: FEED.height });

/** Pillar and spindle of a wheel that somebody turns. */
export function spindle(k: Kit, { x, z, face }: Post, color: number) {
  k.part('wheel spindle', () => {
    const a = x + Math.sin(face) * WHEEL.ahead, b = z + Math.cos(face) * WHEEL.ahead;
    k.box('steel', hue.dark, [a, 0.03, b], [0.32, 0.06, 0.32]); k.rod('machine', color, [a, 0.06, b], [a, 0.62, b], 0.12, 0.09, 18); k.rod('steel', hue.steel, [a, 0.62, b], [a, WHEEL.height - 0.03, b], 0.026, 0.026, 10);
  });
}

/** From the vessels to the box that fills the bucket, or to the burner: heads, belt, cover and shield. */
export function feedLine(k: Kit, { job, feeds }: Pick<SmelterFacts, 'job' | 'feeds'>, on: number) {
  const { from, to, z, half, top } = BELT, long = to - from, mid = (from + to) / 2, burns = job === 'burn', guarded = feeds.findIndex((f) => f.resource === 'uranium');
  k.part('feed line', () => {
    k.box('rubber', 0x24272a, [mid, top - 0.03, z], [long, 0.05, 2 * half - 0.12], { bevel: 0 }); k.box('rubber', 0x1b1d1f, [mid, top - 0.24, z], [long, 0.03, 2 * half - 0.12], { bevel: 0 });
    for (const s of [-1, 1]) k.box('paint', coat.iron, [mid, top - 0.08, z + s * half], [long, 0.16, 0.05]);
    for (let x = from + 0.5; x < to; x += 1.6) for (const s of [-1, 1]) k.box('steel', 0x59636a, [x, (top - 0.16) / 2, z + s * (half - 0.03)], [0.08, top - 0.16, 0.06]);
    for (let x = from + 0.2; x < to; x += 0.7) k.rod('steel', 0x8d9296, [x, top - 0.1, z - half + 0.05], [x, top - 0.1, z + half - 0.05], 0.04, 0.04, 8);
    // Under each vessel a head lets its good fall on the belt. Star fuel goes through a pipe.
    feeds.forEach(({ resource }, i) => {
      if (burns && i) return;
      const x = FEEDS[i]!.x;
      if (burns) { /* Open on the side of the belt: the drums come out of it. */ k.box('machine', 0x55646a, [x, 1.275, -7.47], [0.86, 0.05, 1.02], { bevel: 0.02 }); k.box('machine', 0x55646a, [x - 0.405, 0.975, -7.47], [0.05, 0.55, 1.02]); k.box('machine', 0x55646a, [x, 0.975, -6.985], [0.86, 0.55, 0.05]); k.box('machine', 0x424f53, [x, 0.975, -7.955], [0.86, 0.55, 0.05]); for (const s of [-1, 1]) k.box('machine', 0x55646a, [x + s * 0.4, 0.62, -7.88], [0.06, 1.24, 0.1]); }
      else { k.box('machine', 0x55646a, [x, 0.98, -7.65], [0.6, 0.36, 0.66], { bevel: 0.04 }); k.box('machine', 0x424f53, [x, 0.98, -7.24], [0.42, 0.26, 0.2]); for (const s of [-1, 1]) k.box('steel', coat.iron, [x + s * 0.24, 0.4, -7.88], [0.06, 0.8, 0.06]); }
      lamp(k, resource === 'uranium' ? 0xbddb6a : hue.warm, 3 * on, [x, 1.1, burns ? -6.955 : -7.135], [0.3, 0.04, 0.01]);
    });
    // Uranium goes on under a cover, up to the closed box.
    if (guarded >= 0 && !burns) { k.box('machine', 0x6a7168, [(FEEDS[guarded]!.x - 0.1 + CHARGE.from) / 2, 0.8, z], [CHARGE.from - FEEDS[guarded]!.x + 0.1, 0.26, 2 * half + 0.12]); for (let i = 0; i < 6; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [FEEDS[guarded]!.x + 0.3 + i * 0.3, 0.8, z + half + 0.066], [0.3, 0.1, 0.012], { bevel: 0 }); }
    const { from: a, to: b, near, far, high, lip } = CHARGE, w = b - a, c = (a + b) / 2, deep = near - far, m = (near + far) / 2, body = 0x4c5a5e;
    // Its mouths: the belt on its left, the throw into the bucket on its right.
    k.box('machine', body, [c, high - 0.05, m], [w, 0.1, deep]); k.box('machine', body, [c, high / 2, near - 0.04], [w, high, 0.08]); k.box('machine', body, [c, high / 2, far + 0.04], [w, high, 0.08]);
    k.box('machine', body, [a + 0.04, 0.24, z], [0.08, 0.48, 0.86]); k.box('machine', body, [a + 0.04, (1.2 + high) / 2, z], [0.08, high - 1.2, 0.86]); k.box('machine', body, [a + 0.04, high / 2, (z - 0.42 + far) / 2], [0.08, high, z - 0.42 - far]);
    if (!burns) k.box('machine', body, [b - 0.04, high / 2, (near - 9.6) / 2], [0.08, high, near + 9.6]);
    else { k.box('machine', body, [b - 0.04, high / 2, -7.08], [0.08, high, 0.36]); k.box('machine', body, [b - 0.04, high / 2, -9.1], [0.08, high, 1]); }
    k.box('machine', body, [b - 0.04, (lip - 0.1) / 2, -10], [0.08, lip - 0.1, 0.8]);
    for (let i = 0; i < 4; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [a + 0.11 + i * 0.225, 1.5, near + 0.006], [0.225, 0.1, 0.012], { bevel: 0 });
    lamp(k, hue.warm, 4 * on, [c, high - 0.18, near + 0.012], [0.5, 0.05, 0.02]);
  });
  if (guarded >= 0) k.part('shield', () => shield(k, FEEDS[guarded]!.x, SHIELD.z));
  spindle(k, GATE_WHEEL, coat.iron);
}

/** The two rails that lead the bucket from the foot to the throat, on their truss. */
export function hoist(k: Kit, on: number) {
  const { low, high, z, rail } = HOIST, long = Math.hypot(high.x - low.x, high.y - low.y), ux = (high.x - low.x) / long, uy = (high.y - low.y) / long;
  /** A point beside the way of the middle of the bucket: `s` metres along it, `d` metres under it. */
  const at = (s: number, d: number, side: number): V3 => [low.x + ux * s + uy * d, low.y + uy * s - ux * d, z + side];
  k.part('hoist', () => {
    const end = (6.2 - low.y + ux * 0.85) / uy;
    for (const s of [-1, 1]) {
      const side = s * rail;
      k.rod('steel', 0x8b7a4c, at(-0.3, 0.09, side), at(long + 0.3, 0.09, side), 0.05, 0.05, 10);
      k.rod('paint', coat.brass, at(0.05, 0.85, side), at(end, 0.85, side), 0.06, 0.06, 10);
      for (let i = 0, n = 6; i < n; i++) { const a = 0.15 + ((end - 0.3) * i) / n, b = 0.15 + ((end - 0.3) * (i + 1)) / n; k.rod('paint', coat.brass, at(a, 0.12, side), at(b, 0.85, side), 0.032, 0.032, 7); k.rod('paint', coat.brass, at(b, 0.85, side), at(b, 0.12, side), 0.032, 0.032, 7); }
      // Its feet, clear of the bustle pipe.
      k.box('steel', hue.dark, [low.x - 0.17, 0.3, z + side], [0.2, 0.6, 0.14]);
      for (const x of [12.2, 13.9]) { const y = low.y - ux * 0.85 + ((x - low.x - uy * 0.85) * uy) / ux; k.box('steel', hue.dark, [x, 0.04, z + s * 0.7], [0.34, 0.08, 0.3]); k.rod('paint', coat.iron, [x, 0.08, z + s * 0.7], [x, y, z + s * 0.7], 0.07, 0.06, 12); k.rod('paint', coat.iron, [x, y, z + s * 0.75], [x, y, z + side], 0.05, 0.05, 8); }
      const [sx, sy] = at(long + 0.47, 0, 0);
      k.rod('machine', coat.iron, [sx, sy, z + s * 0.6], [sx, sy, z + s * 0.64], 0.16, 0.16, 18); k.rod('steel', coat.iron, at(long + 0.25, 0.09, side), [sx, sy, z + s * 0.6], 0.035, 0.035, 8);
    }
    const [mx, my] = at(long + 0.47, 0, 0);
    k.box('machine', 0x6a5a3a, [mx + 0.05, my, z + 0.85], [0.42, 0.36, 0.38], { bevel: 0.04 }); lamp(k, hue.warm, 4 * on, [mx + 0.05, my, z + 1.045], [0.2, 0.05, 0.01]);
  });
}

/** The furnace itself, on the axis of the picture: hearth, shell, bustle pipe, bell gear and uptakes.
 * A higher level adds pipes and a gallery round it. The shell never grows. */
export function furnace(k: Kit, level: number, hot: boolean, on: number) {
  const ring = (y: number, extra: number, h: number, color: number) => k.rod('paint', color, [X, y - h / 2, Z], [X, y + h / 2, Z], furnaceRadius(y) + extra, furnaceRadius(y) + extra, 40), glow = (c: number, power: number) => new T.Color(c).multiplyScalar(hot ? power * on : 0.03);
  k.part('furnace', () => {
    FURNACE_AT.slice(1, -1).forEach(([y1, r1], i) => { const [y0, r0] = FURNACE_AT[i]!; if (y1 > y0 && y0 < 7.6) k.rod(i < 1 ? 'concrete' : i < 3 ? 'machine' : 'panel', i < 1 ? 0x5d5a54 : i < 3 ? coat.hearth : coat.pearl, [X, y0, Z], [X, y1, Z], r0, r1, 44); });
    const { throat, hopper } = FURNACE, tube = hopper.rim - 7.6;
    for (const s of [1, -1]) k.add('panel', s > 0 ? coat.pearl : coat.soot, new T.CylinderGeometry(throat + s * 0.012, throat + s * 0.012, tube, 40, 1, true).scale(s, 1, 1).translate(X, 7.6 + tube / 2, Z));
    k.add('paint', coat.brass, new T.TorusGeometry(throat + 0.02, 0.05, 8, 40).rotateX(Math.PI / 2).translate(X, hopper.rim, Z));
    for (const [y, c] of [[1.58, coat.brass], [2.6, coat.iron], [3.66, coat.brass], [4.92, coat.brass], [6.2, coat.brass], [7.45, coat.brass]] as const) ring(y, 0.05, 0.13, c);
    // The bustle pipe and what blows the hot wind into the hearth.
    const { y, r } = FURNACE.bustle;
    k.add('steel', 0x7d4a34, new T.TorusGeometry(r, 0.17, 12, 52).rotateX(Math.PI / 2).translate(X, y, Z));
    // None over the channel, which leaves on that side.
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
      k.rod('steel', 0x7d4a34, [X + c * (r - 0.06), y - 0.1, Z + s * (r - 0.06)], [X + c * 2.02, 2.94, Z + s * 2.02], 0.08, 0.06, 12); k.rod('steel', coat.iron, [X + c * (r - 0.1), y + 0.14, Z + s * (r - 0.1)], [X + c * 2.24, 4.95, Z + s * 2.24], 0.025, 0.025, 6);
      // A peephole over each: the fire inside.
      if (s > 0) { k.rod('paint', hue.dark, [X + c * 1.9, 3.2, Z + s * 1.9], [X + c * 2.02, 3.2, Z + s * 2.02], 0.13, 0.13, 16); k.rod('lamp', glow(0xffa040, 9), [X + c * 2.02, 3.2, Z + s * 2.02], [X + c * 2.03, 3.2, Z + s * 2.03], 0.09, 0.09, 16); }
    }
    // The sight glass: how hot the furnace is, seen from the whole hall.
    k.box('paint', coat.brass, [X, 2.24, Z + 1.94], [1.16, 0.74, 0.18], { bevel: 0.05 }); k.box('lamp', glow(0xff7a22, 5), [X, 2.24, Z + 2.034], [0.96, 0.54, 0.012], { bevel: 0 }); k.box('lamp', glow(0xffd08a, 7), [X, 2.12, Z + 2.042], [0.7, 0.2, 0.006], { bevel: 0 });
    for (const s of [-0.24, 0.24]) k.box('paint', hue.dark, [X + s, 2.24, Z + 2.05], [0.05, 0.56, 0.02], { bevel: 0 });
    // Taphole, towards the deck.
    k.rod('machine', hue.dark, [X + 1.85, TAPHOLE.y - 0.03, Z], [TAPHOLE.x - 0.004, TAPHOLE.y - 0.03, Z], 0.34, 0.28, 20);
    // Its lip, over the channel: the metal runs down it and falls in.
    k.box('machine', hue.dark, [X + 2.09, TAPHOLE.y - 0.23, Z], [0.28, 0.06, 0.22], { bevel: 0.01 }); k.box('lamp', glow(0xff8a30, 6), [X + 2.11, TAPHOLE.y - 0.19, Z], [0.24, 0.02, 0.12], { bevel: 0 });
    k.rod('lamp', glow(0xff8a30, 6), [X + 2.0, TAPHOLE.y - 0.1, Z], [X + 2.05, TAPHOLE.y - 0.19, Z], 0.035, 0.045, 10); k.rod('lamp', glow(0xff8a30, 6), [X + 2.25, TAPHOLE.y - 0.19, Z], [X + 2.31, TAPHOLE.y - 0.37, Z - 0.02], 0.045, 0.035, 10);
    // Winch of the bell, on two legs. Its rod passes between two cheeks.
    for (const s of [-1, 1]) { k.rod('paint', coat.iron, [X, 6.9, Z + s * 1.5], [X, 10.5, Z + s * 1.5], 0.07, 0.07, 10); k.box('machine', 0x6a5a3a, [X + s * 0.22, 10.45, Z], [0.2, 0.34, 0.5], { bevel: 0.03 }); k.box('paint', coat.iron, [X + s * 0.22, 10.5, Z], [0.1, 0.12, 3.1]); }
    // Four uptakes behind the throat take the gas through the roof.
    for (const deg of [25, 65, 115, 150]) { const a = (deg * Math.PI) / 180, u = X + Math.cos(a) * 1.75, w = Z - Math.sin(a) * 1.75; k.rod('panel', coat.frost, [X + Math.cos(a) * 1.4, 6.9, Z - Math.sin(a) * 1.4], [u, 7.7, w], 0.14, 0.14, 14); k.rod('panel', coat.frost, [u, 7.66, w], [u, 11.15, w], 0.14, 0.14, 14); for (const q of [8.4, 10]) k.rod('paint', coat.brass, [u, q, w], [u, q + 0.08, w], 0.18, 0.18, 14); }
    if (level > 1) {
      // The dust falls out of the gas before it is burned in the stoves.
      const c = { x: 12.9, z: -13 };
      k.rod('panel', coat.frost, [c.x, 5.6, c.z], [c.x, 8.2, c.z], 0.9, 0.9, 30); k.rod('panel', coat.frost, [c.x, 8.2, c.z], [c.x, 8.9, c.z], 0.9, 0.24, 30); k.rod('panel', coat.frost, [c.x, 4.4, c.z], [c.x, 5.6, c.z], 0.16, 0.9, 30);
      for (const q of [5.6, 8.2]) k.rod('paint', coat.brass, [c.x, q - 0.06, c.z], [c.x, q + 0.06, c.z], 0.95, 0.95, 30);
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('paint', coat.iron, [c.x + s * 0.72, 0, c.z + d * 0.72], [c.x + s * 0.62, 5.7, c.z + d * 0.62], 0.06, 0.06, 9);
      pipe(k, coat.frost, [[c.x, 8.8, c.z], [c.x, 9.02, c.z], [15.48, 9.02, -10.98]], 0.13);
    }
    if (level > 2) {
      // A gallery round the shell, open where the bucket goes up, and the relief cap.
      const n = 11, y6 = 6, at = (i: number, r6: number): V3 => { const a = ((-12 + (150 * i) / n) * Math.PI) / 180; return [X + Math.cos(a) * r6, y6, Z + Math.sin(a) * r6]; };
      for (let i = 0; i < n; i++) { const a = ((-12 + (150 * (i + 0.5)) / n) * Math.PI) / 180; k.box('steel', 0x6d777b, [X + Math.cos(a) * 2.25, y6, Z + Math.sin(a) * 2.25], [0.6, 0.06, 0.66], { rot: [0, -a, 0] }); for (const h of [0.5, 1]) { const p = at(i, 2.5), q = at(i + 1, 2.5); k.rod('steel', hue.hazard, [p[0], y6 + h, p[2]], [q[0], y6 + h, q[2]], 0.02, 0.02, 6); } }
      for (let i = 0; i <= n; i++) { const p = at(i, 2.5); k.rod('steel', hue.hazard, [p[0], y6, p[2]], [p[0], y6 + 1, p[2]], 0.02, 0.02, 6); }
      k.rod('machine', 0x8f3b22, [18.586, 8.95, -10.74 + 0.02], [18.586, 9.25, -10.74 + 0.02], 0.3, 0.3, 20); lamp(k, 0xff4a2a, 5, [18.586, 9.1, -10.4], [0.12, 0.12, 0.04], 'beacon');
    }
  });
}

/** Stoves, their chimneys, the fan and both wind mains, along the back wall: one stove for each line. */
export function stoves(k: Kit, level: number, on: number) {
  const { z, r, height: h, chimney: c } = STOVE, at = linesAt(level), last = at.at(-1)! + STOVE.x;
  k.part('furnace', () => {
    for (const x0 of at) {
      const x = x0 + STOVE.x;
      k.rod('concrete', 0x5d5a54, [x, 0, z], [x, 0.4, z], r + 0.06, r + 0.06, 32); k.rod('panel', coat.pearl, [x, 0.4, z], [x, h, z], r, r, 36);
      k.add('panel', coat.frost, new T.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, h, z));
      for (const y of [0.9, 2.9, 4.9, 6.9]) k.rod('paint', coat.brass, [x, y, z], [x, y + 0.1, z], r + 0.04, r + 0.04, 36);
      k.rod('paint', hue.dark, [x, 1.7, z + r - 0.06], [x, 1.7, z + r + 0.1], 0.26, 0.26, 20); k.rod('lamp', new T.Color(0xff9a3c).multiplyScalar(4 * on), [x, 1.7, z + r + 0.1], [x, 1.7, z + r + 0.11], 0.17, 0.17, 18);
      const px = x0 + c.x;
      k.rod('panel', coat.soot, [px, 0, c.z], [px, 11.15, c.z], c.r, c.r, 24); for (const y of [3.4, 6.2, 8.8]) k.rod('paint', coat.brass, [px, y, c.z], [px, y + 0.1, c.z], c.r + 0.05, c.r + 0.05, 24);
      k.rod('panel', coat.soot, [x + 0.7, 0.8, z - 0.5], [px, 0.8, c.z], 0.2, 0.2, 14);
      k.rod('steel', 0x7d4a34, [x, BLAST.y, z + r - 0.05], [x, BLAST.y, BLAST.z], 0.2, 0.2, 16);
    }
    // Hot wind, from the last stove to the bustle pipe.
    pipe(k, 0x7d4a34, [[last, BLAST.y, BLAST.z], [X, BLAST.y, BLAST.z], [X, FURNACE.bustle.y, Z - FURNACE.bustle.r]], BLAST.r);
    for (let x = X + 2; x < last; x += 3.1) k.rod('paint', coat.brass, [x, BLAST.y, BLAST.z], [x + 0.08, BLAST.y, BLAST.z], BLAST.r + 0.04, BLAST.r + 0.04, 18);
    // Cold wind, from the fan to each stove.
    const { x: fx, y: fy, z: fz, r: fr } = FAN;
    k.add('machine', 0x5b6a6e, new T.CylinderGeometry(fr + 0.1, fr + 0.1, 0.5, 34, 1, true).rotateX(Math.PI / 2).translate(fx, fy, fz)); k.rod('machine', 0x46565a, [fx, fy, fz - 0.27], [fx, fy, fz - 0.24], fr + 0.1, fr + 0.1, 34);
    for (const s of [-1, 1]) k.girder('paint', coat.iron, [fx + s * 0.8, 0, fz], [fx + s * 0.8, fy - 0.45, fz], 0.16, 0.16);
    k.add('steel', coat.brass, new T.TorusGeometry(fr + 0.1, 0.05, 8, 36).translate(fx, fy, fz + 0.25));
    [fx + fr + 0.05, ...at.map((x0) => x0 + STOVE.x + r - 0.05)].slice(0, -1).forEach((a, i) => k.rod('steel', 0x7e8b90, [a, fy, z], [at[i]! + STOVE.x - r + 0.05, fy, z], 0.24, 0.24, 18));
  });
}

/** The deck of the lance, with its rail in front and its ladder. */
export function deck(k: Kit) {
  const { from: a, to: b, y, near, far } = DECK, c = (a + b) / 2, z = (near + far) / 2;
  k.part('tapping deck', () => {
    k.box('steel', 0x6d777b, [c, y - 0.05, z], [b - a, 0.1, near - far]);
    k.box('paint', hue.hazard, [c, y - 0.06, near + 0.008], [b - a, 0.1, 0.015], { bevel: 0 });
    for (const x of [a + 0.1, b - 0.1]) for (const q of [near - 0.1, far + 0.1]) k.girder('paint', coat.iron, [x, 0, q], [x, y - 0.1, q], 0.14, 0.14);
    for (const h of [0.5, 1]) k.rod('steel', hue.hazard, [a + 0.05, y + h, near - 0.05], [b - 0.9, y + h, near - 0.05], 0.022, 0.022, 7);
    for (const x of [a + 0.05, a + 1, b - 0.9]) k.rod('steel', hue.hazard, [x, y, near - 0.05], [x, y + 1, near - 0.05], 0.024, 0.024, 7);
    for (const s of [-0.22, 0.22]) k.rod('steel', 0xa6adad, [b - 0.38 + s, 0, near + 0.06], [b - 0.38 + s, y + 0.9, near + 0.06], 0.022, 0.022, 7);
    for (let h = 0.3; h < y; h += 0.3) k.rod('steel', 0xa6adad, [b - 0.6, h, near + 0.06], [b - 0.16, h, near + 0.06], 0.016, 0.016, 7);
  });
}
