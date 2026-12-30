/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import * as T from 'three';
import type { TelescopeFacts } from '../../../interior/telescope';
import { buildGear } from '../props';
import { bake } from './bake';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { lamp, screen, stand } from './machines';
import type { Stage } from './stage';
import { glide } from './standby';
import { STAND_TOP } from './storeCrew';
import { ARCHIVE, BENCH_X, COMPARE, LIGHT_TABLE, MAST, PHASE, POINTING, stands, TANKS, WEATHER } from './telescopePlan';
import { shine, tone } from './telescopeShell';
import { chance } from './water';
import { armOf } from './workshopArm';
import { bench } from './workshopBenches';
import { BENCH, benchAt, ROUND, TOOL_ARM } from './workshopPlan';

/** A narrow desk for somebody who looks across the hall: its screen stands on the far side of the keys. */
function sideDesk(k: Kit, name: string, { x, z, top, deep }: { x: number; z: number; top: number; deep: number }, way: 1 | -1, on: number, seed: number) {
  k.part(name, () => k.at([x, 0, z], (way * Math.PI) / 2, (d) => {
    d.box('machine', tone.carbon, [0, 0.05, -0.05], [deep - 0.1, 0.1, 0.3]); for (const s of [-1, 1]) d.box('paint', tone.cobalt, [s * (deep / 2 - 0.14), 0.5, -0.06], [0.08, 0.84, 0.2], { bevel: 0.02 });
    d.box('panel', tone.pearl, [0, top - 0.03, 0], [deep, 0.06, 0.28], { bevel: 0.012 }); d.box('steel', tone.brass, [0, top - 0.075, 0], [deep + 0.02, 0.02, 0.3], { bevel: 0 });
    for (let i = 0; i < Math.round(deep * 9); i++) d.box('lamp', shine(i % 4 === 1 ? tone.amber : tone.teal, 1.6 * on), [-deep / 2 + 0.08 + i * 0.11, top + 0.003, -0.05], [0.05, 0.006, 0.035], { bevel: 0 });
    d.box('machine', tone.slate, [0, top + 0.06, -0.2], [deep - 0.2, 0.12, 0.08]); screen(d, tone.teal, on, [0, top + 0.36, -0.2], deep - 0.16, 0.42, seed);
  }));
}
/** The desk that points the dish, with the model of the mount that shows where it looks. */
export function pointingDesk(k: Kit, on: number) {
  sideDesk(k, 'pointing desk', POINTING, 1, on, 3);
  const { x, z } = POINTING;
  k.part('bearing dial', () => {
    k.rod('machine', tone.carbon, [x - 0.1, 0, z - 1.15], [x - 0.1, 0.94, z - 1.15], 0.2, 0.12, 20); k.rod('steel', tone.brass, [x - 0.1, 0.94, z - 1.15], [x - 0.1, 1, z - 1.15], 0.3, 0.3, 32);
    k.rod('lamp', shine(tone.amber, 0.9 * on), [x - 0.1, 1, z - 1.15], [x - 0.1, 1.006, z - 1.15], 0.25, 0.25, 32);
    k.add('panel', tone.pearl, new T.SphereGeometry(0.13, 18, 8, 0, Math.PI * 2, 0, 1.1).rotateX(2.4).translate(x - 0.1, 1.2, z - 1.15)); k.rod('steel', tone.steel, [x - 0.1, 1, z - 1.15], [x - 0.1, 1.12, z - 1.15], 0.02, 0.02, 8);
  });
}

/** The light table, the shelves of plates, and the two stands of the case that goes to them. */
export function archive(k: Kit, on: number) {
  const { x, z, width: w, depth: d, top } = LIGHT_TABLE;
  k.part('light table', () => {
    for (const s of [-1, 1]) k.box('machine', tone.carbon, [x + s * (w / 2 - 0.12), (top - 0.08) / 2, z], [0.12, top - 0.08, d - 0.24]);
    k.box('panel', tone.pearl, [x, top - 0.05, z], [w, 0.09, d], { bevel: 0.015 }); k.box('lamp', shine(0xe9f7ff, 1.5 * on), [x, top - 0.003, z - 0.06], [w - 0.2, 0.012, d - 0.3], { bevel: 0 });
    // Three plates: dark glass with the stars of one field.
    for (let i = 0; i < 3; i++) { const px = x + (i - 1) * 0.42; k.box('shade', 0x15222b, [px, top + 0.006, z - 0.07], [0.34, 0.008, 0.3], { bevel: 0 }); for (let j = 0; j < 12; j++) k.box('lamp', shine(0xeefaff, 1.8 * on), [px + (chance(j, i + 1) - 0.5) * 0.28, top + 0.011, z - 0.07 + (chance(j, i + 5) - 0.5) * 0.24], [0.008, 0.002, 0.008], { bevel: 0 }); }
    k.rod('steel', tone.brass, [x + w / 2 - 0.1, top - 0.02, z - d / 2 + 0.08], [x + w / 2 - 0.1, top + 0.52, z - d / 2 + 0.08], 0.018, 0.018, 10); k.rod('steel', tone.brass, [x + w / 2 - 0.1, top + 0.5, z - d / 2 + 0.08], [x + 0.36, top + 0.42, z - 0.1], 0.014, 0.014, 8);
    k.rod('machine', tone.carbon, [x + 0.36, top + 0.36, z - 0.1], [x + 0.36, top + 0.45, z - 0.1], 0.06, 0.05, 18);
  });
  k.part('plate shelves', () => {
    const { from, to, z: sz, depth, tiers } = ARCHIVE, mid = (from + to) / 2, wide = to - from, high = tiers.at(-1)! + 0.62;
    for (let i = 0; i <= 4; i++) k.box('machine', tone.carbon, [from + (i * wide) / 4, high / 2, sz], [0.05, high, depth]);
    for (const y of [0.1, ...tiers, high]) k.box('panel', y === high ? tone.pearl : tone.slate, [mid, y, sz], [wide, 0.04, depth]);
    k.box('steel', tone.brass, [mid, high + 0.03, sz + depth / 2 - 0.02], [wide, 0.03, 0.03], { bevel: 0 });
    for (const [t, y] of tiers.entries()) for (let i = 0; i < 40; i++) {
      if (chance(i, t + 11) < 0.16 || i % 10 === 0) continue;
      const h = 0.34 + 0.08 * chance(i, t + 3);
      k.box('paint', [tone.pearl, 0x7d8f98, tone.cobalt, 0x9a7a4c][Math.floor(chance(i, t + 7) * 4)]!, [from + 0.03 + ((i + 0.5) * (wide - 0.06)) / 40, y + 0.02 + h / 2, sz + 0.05], [0.036, h, 0.34], { bevel: 0.004 });
    }
    lamp(k, tone.amber, 2 * on, [mid, high - 0.05, sz + depth / 2 - 0.05], [wide - 0.3, 0.02, 0.03]);
  });
  stands.forEach((s, i) => k.part('stand ' + (i + 1), () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP))));
}

/** Second level: the desk of the comparison dish, and the weather desk under its glass cupola. */
export function secondWing(k: Kit, on: number, top: number) {
  sideDesk(k, 'comparison desk', COMPARE, -1, on, 5);
  const { x, z, top: h, depth: d, width: w, cupola: r } = WEATHER;
  k.part('weather desk', () => {
    for (const s of [-1, 1]) k.box('machine', tone.carbon, [x + s * (w / 2 - 0.14), (h - 0.06) / 2, z], [0.14, h - 0.06, d - 0.12]);
    k.box('panel', tone.pearl, [x, h - 0.03, z], [w, 0.06, d], { bevel: 0.012 });
    screen(k, 0x9fd6ff, on, [x - 0.42, h + 0.44, z - 0.14], 0.72, 0.6, 9);
    // The drum of the recorder: a curve on paper.
    k.rod('panel', 0xefe9d8, [x + 0.16, h + 0.2, z - 0.1], [x + 0.74, h + 0.2, z - 0.1], 0.16, 0.16, 28); for (const s of [0.14, 0.75]) k.rod('steel', tone.brass, [x + s, h + 0.2, z - 0.1], [x + s + 0.03, h + 0.2, z - 0.1], 0.18, 0.18, 28);
    for (let i = 0; i < 9; i++) k.box('paint', 0xb1402a, [x + 0.2 + i * 0.06, h + 0.2 + 0.04 * Math.sin(i * 1.3), z + 0.064], [0.062, 0.012, 0.004], { bevel: 0 });
  });
  // Pearl, brass and glass, as on the roof of the control house of the colony. Wind cups turn on nothing here: they stand.
  k.part('weather cupola', () => {
    k.rod('steel', tone.carbon, [x, 3.2, z - 0.4], [x, top, z - 0.4], 0.04, 0.04, 8);
    k.rod('panel', tone.pearl, [x, 3.0, z - 0.4], [x, 3.14, z - 0.4], r, r - 0.06, 40); k.rod('steel', tone.brass, [x, 2.95, z - 0.4], [x, 3, z - 0.4], r + 0.02, r + 0.02, 40);
    k.add('glass', 0xbfe6f0, new T.SphereGeometry(r - 0.1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, 3.14, z - 0.4));
    k.add('lamp', shine(tone.amber, 2 * on), new T.TorusGeometry(r - 0.16, 0.02, 8, 40).rotateX(Math.PI / 2).translate(x, 2.93, z - 0.4));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.rod('steel', tone.brass, [x + (r - 0.12) * Math.cos(a), 3.14, z - 0.4 + (r - 0.12) * Math.sin(a)], [x + 0.08 * Math.cos(a), 3.14 + 0.6 * (r - 0.1), z - 0.4 + 0.08 * Math.sin(a)], 0.014, 0.014, 6); }
  });
}
/** Third level: the phase column in blue, the two cold tanks, the mast of the uplink with its steady red lamp. */
export function thirdWing(k: Kit, on: number) {
  const { x, z, radius: r, height: h, desk, top, depth } = PHASE;
  k.part('phase column', () => {
    k.rod('concrete', tone.slate, [x, 0, z], [x, 0.24, z], r + 0.2, r + 0.12, 32); k.rod('machine', tone.carbon, [x, 0.24, z], [x, 0.9, z], r, r - 0.04, 32);
    k.rod('lamp', shine(tone.blue, 1.5 * on), [x, 0.9, z], [x, h - 0.6, z], 0.13, 0.13, 20);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.rod('steel', tone.frost, [x + (r - 0.08) * Math.cos(a), 0.88, z + (r - 0.08) * Math.sin(a)], [x + (r - 0.08) * Math.cos(a), h - 0.58, z + (r - 0.08) * Math.sin(a)], 0.022, 0.022, 8); }
    for (const y of [1.3, 1.75, 2.2]) k.add('steel', tone.brass, new T.TorusGeometry(r - 0.08, 0.024, 8, 32).rotateX(Math.PI / 2).translate(x, y + 0.1, z));
    k.rod('machine', tone.carbon, [x, h - 0.6, z], [x, h - 0.14, z], r - 0.04, r, 32); k.rod('panel', tone.pearl, [x, h - 0.14, z], [x, h, z], r + 0.02, r - 0.12, 32);
  });
  k.part('phase desk', () => {
    for (const s of [-1, 1]) k.box('machine', tone.carbon, [x + s * 0.62, (top - 0.06) / 2, desk], [0.12, top - 0.06, depth - 0.08]);
    k.box('panel', tone.pearl, [x, top - 0.03, desk], [1.5, 0.06, depth], { bevel: 0.012 }); for (let i = 0; i < 9; i++) k.box('lamp', shine(i % 3 ? tone.blue : tone.amber, 1.8 * on), [x - 0.52 + i * 0.13, top + 0.003, desk - 0.03], [0.06, 0.006, 0.04], { bevel: 0 });
  });
  TANKS.x.forEach((tx, i) => k.part('cold tank ' + (i + 1), () => {
    const { z: tz, radius: t, height: tall } = TANKS, colour = i ? tone.mint : tone.pearl;
    for (let j = 0; j < 4; j++) { const a = Math.PI / 4 + (j * Math.PI) / 2; k.rod('steel', tone.steel, [tx + t * 0.8 * Math.cos(a), 0, tz + t * 0.8 * Math.sin(a)], [tx + t * 0.72 * Math.cos(a), 0.5, tz + t * 0.72 * Math.sin(a)], 0.05, 0.05, 10); }
    k.rod('panel', colour, [tx, 0.62, tz], [tx, tall - 0.3, tz], t, t, 36); for (const [y, s] of [[0.62, -1], [tall - 0.3, 1]] as const) k.add('panel', colour, new T.SphereGeometry(t, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5 * s, 1).translate(tx, y, tz));
    for (const y of [0.9, 1.7, 2.5]) k.rod('steel', tone.brass, [tx, y, tz], [tx, y + 0.05, tz], t + 0.012, t + 0.012, 36);
    k.rod('steel', tone.steel, [tx, tall - 0.1, tz], [tx, tall + 0.14, tz], 0.05, 0.05, 10); k.rod('steel', tone.brass, [tx, 1.42, tz + t - 0.02], [tx, 1.42, tz + t + 0.05], 0.14, 0.14, 24); k.rod('gauge', shine(0xeafaff, 0.9 * on), [tx, 1.42, tz + t + 0.05], [tx, 1.42, tz + t + 0.056], 0.115, 0.115, 24);
    k.rod('shade', 0x101418, [tx, 1.42, tz + t + 0.06], [tx + 0.06, 1.49, tz + t + 0.06], 0.008, 0.005, 6);
  }));
  k.part('uplink mast', () => {
    const { x: mx, z: mz, height: tall } = MAST;
    k.box('concrete', tone.slate, [mx, 0.14, mz], [0.9, 0.28, 0.9]);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.rod('paint', tone.frost, [mx + a * 0.32, 0.28, mz + b * 0.32], [mx + a * 0.07, tall, mz + b * 0.07], 0.035, 0.025, 8);
    for (let y = 0.9, i = 0; y < tall - 0.4; y += 0.85, i++) { const w = 0.32 - (0.25 * y) / tall, e = i % 2 ? 1 : -1; for (const b of [-1, 1]) k.rod('steel', tone.steel, [mx - e * w, y, mz + b * w], [mx + e * w, y + 0.8, mz + b * w], 0.016, 0.016, 6); }
    k.add('panel', tone.pearl, new T.SphereGeometry(0.46, 24, 8, 0, Math.PI * 2, 0, 1).rotateX(2.2).translate(mx - 0.1, tall * 0.62, mz + 0.62)); k.rod('steel', tone.steel, [mx, tall * 0.62, mz], [mx - 0.1, tall * 0.62, mz + 0.3], 0.03, 0.03, 8);
    k.add('beacon', shine(tone.red, on ? 5 : 0.1), new T.SphereGeometry(0.1, 14, 10).translate(mx, tall + 0.08, mz));
  });
}

export const accessoryBench = (k: Kit) => bench(k, BENCH_X, 0);
/** The article in its own shape and size, and the arm that goes over it while its order advances. */
export function* articleBench({ matter: m, library }: Stage, root: T.Group, heard: Chorus, { bench: work }: Pick<TelescopeFacts, 'bench'>, on: number) {
  let top = 1.2;
  if (work) {
    const g = buildGear(work.item), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y;
    h.add(g); h.name = 'Article'; h.position.set(BENCH_X, BENCH.top + 0.002, BENCH.z);
    top = BENCH.top + box.max.y - box.min.y;
    h.updateMatrixWorld(true);
    yield;
    yield* bake(h);
    root.add(h); library.finish(h);
  }
  const making = !!work?.making, arm = armOf(m, root, BENCH_X, TOOL_ARM, making ? on : 0, 'Tool arm', 'lens');
  if (making) { const k = new Kit(); k.part('bench light', () => k.box('lamp', shine(tone.amber, 3.4 * on), [BENCH_X, BENCH.top - 0.12, BENCH.z + BENCH.depth / 2 - 0.1], [BENCH.width - 1, 0.05, 0.02], { bevel: 0 })); root.add(m.mesh(k, 'Light bench')); }
  let clock = 4, speed = making ? 1 : 0;
  return (dt: number) => {
    if (!work) { arm([0, 2.1, -8.75]); return; }
    speed = glide(speed, making ? 1 : 0, dt); clock += dt * speed;
    const a = benchAt(clock), tip = [a.x, top + ROUND.gap, BENCH.z + a.z] as const;
    arm(tip);
    heard.motor('bench arm', 'room/finish', [BENCH_X + a.x, tip[1], tip[2]], Math.hypot(heard.speed('bench x', a.x), heard.speed('bench z', a.z)), 0.2, 0.2);
  };
}
