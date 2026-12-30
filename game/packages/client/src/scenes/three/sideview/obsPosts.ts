/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { hue, lamp, screen, shadeless } from './machines';
import type { Matter } from './matter';
import { BENCH, DESK, FEED, TIMING } from './obsPlan';
import { armPost } from './workshopArm';
import { Pieces, shine, tone } from './workshopLooks';
import { TOOL_ARM } from './workshopPlan';

/** A desk of guidance: two screens, a line to the garrisons, and the keys under both hands. */
export function desk(k: Kit, x: number, z: number, on: number, seed: number) {
  k.part('desk', () => k.at([x, 0, z], 0, (a) => {
    const { top, width: w, depth: d } = DESK;
    a.box('machine', 0x3c474f, [0, (top - 0.07) / 2, -0.05], [w - 0.3, top - 0.07, d - 0.26], { bevel: 0.05 }); a.box('steel', tone.brass, [0, 0.12, d / 2 - 0.17], [w - 0.3, 0.05, 0.02], { bevel: 0 });
    a.box('paint', tone.carbon, [0, top - 0.035, 0], [w, 0.07, d], { bevel: 0.02 });
    a.box('machine', 0x2a3238, [0, top + 0.06, -0.24], [w - 0.24, 0.12, 0.24], { bevel: 0.02 });
    for (const s of [-1, 1]) { a.box('steel', 0x7d8588, [s * 0.54, top + 0.2, -0.3], [0.07, 0.2, 0.05]); a.at([s * 0.54, 0, -0.2], -s * 0.16, (b) => screen(b, s > 0 ? 0x6fe8d0 : hue.cool, 1.4 * on, [0, top + 0.5, 0], 0.86, 0.46, seed + s)); }
    // The line to the garrisons: a gooseneck between the screens.
    a.hose('steel', 0x9aa3a6, [[0, top + 0.12, -0.16], [0, top + 0.3, -0.18], [0, top + 0.36, -0.06], [0, top + 0.33, 0.02]], 0.012, 12, 7); a.rod('machine', 0x15191c, [0, top + 0.34, 0.01], [0, top + 0.3, 0.06], 0.026, 0.022, 10);
    for (let i = 0; i < 9; i++) lamp(a, i % 4 ? tone.ice : tone.amber, 0.15 + 1.3 * on, [-0.88 + i * 0.22, top + 0.004, 0.32], [0.09, 0.006, 0.04], 'gauge');
  }));
}

/** The low bench of the two accessories and the post of its arm. The lamps along its edge count what is done. */
export function gearBench(k: Kit) {
  const { x, z, top, width: w, depth: d } = BENCH;
  k.part('bench', () => {
    for (const s of [-1, 1]) k.box('machine', tone.carbon, [x + s * (w / 2 - 0.3), (top - 0.07) / 2, z], [0.44, top - 0.07, d - 0.24], { bevel: 0.03 });
    k.box('steel', 0x8a9498, [x, top - 0.035, z], [w, 0.07, d], { bevel: 0.015 }); k.box('machine', tone.carbon, [x, top - 0.14, z + d / 2 - 0.06], [w - 0.3, 0.13, 0.06], { bevel: 0.01 });
  });
  armPost(k, 'tool post', x, TOOL_ARM);
}
/** Lamps of the work under way, ten for the whole. */
export function progress(m: Matter, root: T.Group, on: number) {
  const { x, z, top, width: w, depth: d } = BENCH, lamps = new Pieces(m, root, 'Bench lamps', 10, (k) => k.box('gauge', shine(0x7affbb, 0.4 + 2.6 * on), [0, 0, 0], [(w - 0.5) / 12, 0.06, 0.01], { bevel: 0 }));
  let shown = -1;
  return (done: number) => { const n = Math.round(done * 10); if (n === shown) return false; shown = n; lamps.set((i, p) => { p.set(x + (i - 4.5) * ((w - 0.5) / 10), top - 0.14, z + d / 2 - 0.022); return i < n; }); return true; };
}

/** The second feed: a receiver that takes the bearing of the sight. Its ring turns on the shelf. */
export function receiver(k: Kit, on: number) {
  const { x, z, radius: r, ring, height: h } = FEED;
  k.part('receiver', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.3, z], r + 0.15, r + 0.05, 36); k.rod('panel', tone.pearl, [x, 0.3, z], [x, 1.5, z], r, r * 0.86, 36); k.rod('steel', tone.brass, [x, 1.5, z], [x, 1.58, z], r * 0.92, r * 0.92, 36);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; k.box('gauge', shine(tone.ice, 0.15 + 1.3 * on), [x + Math.sin(a) * r * 0.955, 0.95, z + Math.cos(a) * r * 0.955], [0.16, 0.5, 0.012], { rot: [0, a, 0], bevel: 0 }); }
    k.rod('machine', 0x4a555c, [x, 1.58, z], [x, ring - 0.16, z], 0.36, 0.5, 28); k.rod('steel', 0x8a9498, [x, ring - 0.16, z], [x, ring - 0.1, z], r, r, 36);
    k.rod('machine', 0x4a555c, [x, ring - 0.1, z], [x, h, z], 0.3, 0.26, 24); for (const y of [h - 0.5, h - 0.3, h - 0.1]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.06, z], 0.36, 0.36, 24);
    k.rod('gauge', shine(tone.ice, 0.2 + 1.8 * on), [x, h, z], [x, h + 0.16, z], 0.2, 0.1, 20);
  });
}
export function feedRing(m: Matter, root: T.Group, on: number) {
  const k = new Kit(), { radius: r } = FEED;
  k.part('receiver ring', () => {
    k.add('steel', tone.brass, new T.TorusGeometry(r - 0.1, 0.05, 12, 44).rotateX(Math.PI / 2));
    // Its pointer shows where the sight looks.
    k.rod('paint', tone.pearl, [0, 0, r - 0.1], [0, 0, r + 0.42], 0.06, 0.02, 12); k.rod('gauge', shine(tone.ice, 0.3 + 2.4 * on), [0, 0, r + 0.42], [0, 0, r + 0.5], 0.03, 0.03, 10); k.box('machine', tone.carbon, [0, 0, -r + 0.04], [0.3, 0.14, 0.2], { bevel: 0.03 });
  });
  const o = shadeless(m.mesh(k, 'Feed ring'));
  o.position.set(FEED.x, FEED.ring, FEED.z); root.add(o);
  return (bearing: number) => { o.rotation.y = Math.PI - bearing; };
}

/** The timing hall: the three signals climb their columns and meet under one lamp. */
export function timing(k: Kit, on: number, ceiling: number) {
  const { x: X, z, radius: r, height: h, lamp: at } = TIMING;
  k.part('timing column', () => {
    for (const x of X) {
      k.rod('machine', tone.carbon, [x, 0, z], [x, 0.42, z], r + 0.14, r + 0.06, 32); k.rod('glass', 0xbfe5ef, [x, 0.42, z], [x, h, z], r * 0.8, r * 0.8, 28, false);
      for (const y of [0.42, 1.2, 2, h]) k.rod('steel', tone.brass, [x, y, z], [x, y + 0.08, z], r, r, 32);
      k.rod('machine', 0x4a555c, [x, 0.42, z], [x, h, z], 0.07, 0.07, 12); k.rod('machine', tone.carbon, [x, h + 0.08, z], [x, h + 0.42, z], r * 0.8, 0.12, 28);
      // Up to its spire on the roof, and across to the lamp.
      k.rod('steel', 0x7d8588, [x, h + 0.42, z], [x, ceiling - 0.26, z], 0.05, 0.05, 10); k.rod('steel', tone.brass, [x, h + 0.4, z], [at.x, at.y + 0.3, at.z], 0.035, 0.035, 10);
    }
    k.rod('machine', tone.carbon, [at.x, at.y + 0.18, at.z], [at.x, at.y + 0.42, at.z], 0.44, 0.24, 32); k.rod('steel', tone.brass, [at.x, at.y + 0.12, at.z], [at.x, at.y + 0.18, at.z], 0.46, 0.46, 32);
    k.rod('gauge', shine(tone.ice, 0.1 + 0.35 * on), [at.x, at.y + 0.1, at.z], [at.x, at.y + 0.12, at.z], 0.4, 0.4, 32);
  });
}
/** Seconds between two meetings, and how long the lamp burns. [TUNE] */
export const BEAT = { lap: 4, up: 2.4, late: [0.5, 0, 0.25], lamp: 0.9 } as const;
/** Height of a signal in its column, from 0 to 1, or nothing. All of them arrive together. */
export function signalAt(clock: number, i: number): number | null { const t = ((clock % BEAT.lap) + BEAT.lap) % BEAT.lap, from = BEAT.late[i]!, u = (t - from) / (BEAT.up - from); return u < 0 || u > 1 + 1e-9 ? null : Math.min(1, u); }
export const meets = (clock: number) => { const t = (((clock % BEAT.lap) + BEAT.lap) % BEAT.lap) - BEAT.up; return t >= 0 && t < BEAT.lamp; };
export function signals(m: Matter, root: T.Group) {
  const { x: X, z, radius: r, height: h, lamp: at } = TIMING;
  const rise = new Pieces(m, root, 'Signals', 3, (k) => k.rod('gauge', shine(tone.ice, 3), [0, -0.07, 0], [0, 0.07, 0], r * 0.6, r * 0.6, 24)), meet = new Pieces(m, root, 'Coincidence', 1, (k) => k.rod('gauge', shine(0x7affbb, 4), [0, -0.03, 0], [0, 0, 0], 0.36, 0.4, 32));
  return (clock: number, live: boolean) => {
    rise.set((i, p) => { const u = live ? signalAt(clock, i) : null; p.set(X[i]!, 0.6 + (h - 0.75) * (u ?? 0), z); return u !== null; });
    meet.set((_, p) => { p.set(at.x, at.y + 0.06, at.z); return live && meets(clock); });
  };
}

/** Steady red round the track of the dome while this world is attacked. */
export function alertBand(k: Kit, at: V3, radius: number) { k.add('beacon', shine(INK_RED, 3.2), new T.TorusGeometry(radius, 0.055, 8, 56, Math.PI).rotateX(-Math.PI / 2).translate(...at)); }
const INK_RED = 0xff2f20;
