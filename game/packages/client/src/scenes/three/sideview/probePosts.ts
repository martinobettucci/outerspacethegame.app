/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { Kit } from './kit';
import { hue, lamp, screen, shadeless, stand as standOf } from './machines';
import type { Matter } from './matter';
import { BENCH as SMALL } from './obsPlan';
import { desk, gearBench } from './obsPosts';
import { BENCH, COUPLING, type DutyLamp, OPTICS, STANDS, storeHouse, TRESTLE, WINCH } from './probePlan';
import { STAND_TOP } from './storeCrew';
import { shine, tone } from './workshopLooks';

/** A panel of a wing: its gold frame, its cells, its silver bars. */
export function wingPanel(k: Kit, wide: number, deep: number) {
  k.box('steel', 0xd09a3a, [0, 0, 0], [wide, 0.03, deep], { bevel: 0.006 });
  const nx = 6, nz = 3, px = (wide - 0.08) / nx, pz = (deep - 0.08) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) k.box('glass', (i + j) % 2 ? 0x1f3a72 : 0x263f86, [(i - (nx - 1) / 2) * px, 0.021, (j - (nz - 1) / 2) * pz], [px - 0.02, 0.01, pz - 0.02], { bevel: 0 });
}
/** Stands with cases, the trestle of the panel, and the low console of the winch. */
export function yardPosts(k: Kit, on: number) {
  for (const { x, z } of STANDS) k.part('case stand', () => k.at([x, 0, z], 0, (a) => standOf(a, STAND_TOP)));
  const { x, z, width: w, depth: d, top } = TRESTLE;
  k.part('panel trestle', () => {
    for (const s of [-1, 1]) { for (const f of [-1, 1]) k.rod('paint', tone.ochre, [x + s * (w / 2 - 0.2), 0.02, z + f * (d / 2 - 0.02)], [x + s * (w / 2 - 0.3), top - 0.09, z + f * 0.16], 0.03, 0.03, 9); k.box('paint', tone.ochre, [x + s * (w / 2 - 0.3), top - 0.07, z], [0.1, 0.06, d - 0.1], { bevel: 0.01 }); }
    k.at([x, top - 0.025, z], 0, (a) => wingPanel(a, w, d));
    // Tools on a tray between the legs.
    k.box('steel', 0x59646a, [x, 0.34, z], [w - 0.5, 0.04, d - 0.34], { bevel: 0.01 }); for (const [dx, c] of [[-0.4, tone.cobalt], [0.02, 0x9aa3a6], [0.4, tone.red]] as const) k.box('paint', c, [x + dx, 0.44, z], [0.3, 0.15, 0.24], { bevel: 0.02 });
  });
  k.part('winch console', () => {
    const { x: a, z: b, width, depth, top: high } = WINCH;
    k.box('machine', 0x3c474f, [a, (high - 0.06) / 2, b], [width - 0.24, high - 0.06, depth - 0.1], { bevel: 0.03 }); k.box('paint', tone.carbon, [a, high - 0.03, b], [width, 0.06, depth], { bevel: 0.015 });
    for (let i = 0; i < 4; i++) lamp(k, i === 1 ? tone.amber : tone.ice, 0.15 + 1.6 * on, [a - 0.27 + i * 0.18, high + 0.004, b - 0.1], [0.08, 0.008, 0.05], 'gauge');
  });
}
/** The low bench of the two ship accessories and the post of its arm: the one of the observation station, at its place here. */
export const articleBench = (k: Kit) => k.at([BENCH.x - SMALL.x, 0, 0], 0, gearBench);

/** The optical bench of the second kind: a rail on two mint piers, a source at one end, the target at the other. */
export function optics(k: Kit, on: number) {
  const { from, to, z, rail, axis, desk: at } = OPTICS, mid = (from + to) / 2;
  k.part('optical bench', () => {
    for (const x of [from + 0.6, to - 0.6]) { k.box('machine', tone.carbon, [x, 0.08, z], [0.9, 0.16, 0.9], { bevel: 0.03 }); k.box('panel', tone.mint, [x, (rail - 0.02) / 2 + 0.05, z], [0.56, rail - 0.22, 0.6], { bevel: 0.05 }); }
    k.box('panel', tone.pearl, [mid, rail, z], [to - from, 0.14, 0.7], { bevel: 0.03 }); for (const s of [-1, 1]) k.rod('steel', 0xc2c8c8, [from + 0.15, rail + 0.1, z + s * 0.2], [to - 0.15, rail + 0.1, z + s * 0.2], 0.03, 0.03, 12);
    for (let i = 0; i <= 20; i++) k.box('paint', tone.brass, [from + 0.5 + (i * (to - from - 1)) / 20, rail, z + 0.356], [0.018, i % 5 ? 0.05 : 0.1, 0.008], { bevel: 0 });
    // The source, and the glass that looks at the target.
    k.box('machine', 0x3c474f, [from + 0.36, axis - 0.24, z], [0.4, 0.86, 0.46], { bevel: 0.04 }); k.rod('panel', tone.pearl, [from + 0.2, axis, z], [from + 0.86, axis, z], 0.24, 0.24, 28); k.rod('steel', tone.brass, [from + 0.8, axis, z], [from + 0.9, axis, z], 0.27, 0.27, 28); k.rod('gauge', shine(tone.ice, 0.3 + 2.6 * on), [from + 0.9, axis, z], [from + 0.915, axis, z], 0.2, 0.2, 28);
    k.box('panel', tone.mint, [to - 0.4, axis - 0.24, z], [0.26, 0.86, 0.34], { bevel: 0.03 }); k.rod('shade', 0x10181c, [to - 0.62, axis, z], [to - 0.5, axis, z], 0.36, 0.36, 32);
    for (const r of [0.31, 0.2, 0.09]) k.add('gauge', shine(0x7affbb, 0.2 + 1.5 * on), new T.TorusGeometry(r, 0.012, 6, 36).rotateY(Math.PI / 2).translate(to - 0.625, axis, z));
  });
  for (const { x, z: b } of OPTICS.stands) k.part('case stand', () => k.at([x, 0, b], 0, (a) => standOf(a, STAND_TOP)));
  desk(k, at.x, at.z, on, 7);
  // The other glasses wait behind their doors.
  k.part('glass cabinet', () => { k.box('panel', tone.carbon, [42, 1.15, -12.34], [2.2, 2.3, 0.6], { bevel: 0.04 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) k.rod('glass', 0xa9dcea, [41.35 + i * 0.65, 0.55 + r * 0.66, -12.03], [41.35 + i * 0.65, 0.55 + r * 0.66, -12], 0.2, 0.2, 24); });
}
export function lensCarriage(m: Matter, root: T.Group, on: number) {
  const k = new Kit(), { rail, axis, z, from, to } = OPTICS, low = rail + 0.14;
  k.part('lens carriage', () => {
    k.box('paint', tone.ochre, [0, low + 0.06, 0], [0.5, 0.11, 0.6], { bevel: 0.02 }); k.box('steel', 0xc2c8c8, [0, (low + axis) / 2 - 0.1, 0], [0.1, axis - low - 0.2, 0.16], { bevel: 0.02 });
    k.add('steel', tone.brass, new T.TorusGeometry(0.3, 0.04, 12, 40).rotateY(Math.PI / 2).translate(0, axis, 0)); k.rod('glass', 0xbfe5ff, [-0.03, axis, 0], [0.03, axis, 0], 0.28, 0.28, 32); lamp(k, tone.ice, 0.2 + 2.4 * on, [0, low + 0.06, 0.306], [0.24, 0.04, 0.01]);
  });
  const o = shadeless(m.mesh(k, 'Lens carriage')); o.position.set((from + to) / 2, 0, z); root.add(o);
  return (dx: number) => { o.position.x = (from + to) / 2 + dx; };
}

/** The coupling post of the third kind: two columns, a head, and the nozzle that the jaws hold. */
export function coupling(k: Kit, on: number) {
  const { x, z, height: h, desk: at } = COUPLING;
  k.part('coupling post', () => {
    k.box('machine', tone.carbon, [x, 0.12, z], [2.2, 0.24, 1.5], { bevel: 0.04 });
    for (const s of [-1, 1]) { k.rod('machine', 0x3c474f, [x + s * 0.8, 0.24, z - 0.3], [x + s * 0.8, h + 0.5, z - 0.3], 0.13, 0.13, 20); k.rod('paint', tone.red, [x + s * 0.8, 0.7, z - 0.3], [x + s * 0.8, 1.7, z - 0.3], 0.17, 0.17, 20); for (const y of [0.6, 1.72]) k.rod('steel', 0x9aa3a6, [x + s * 0.8, y, z - 0.3], [x + s * 0.8, y + 0.08, z - 0.3], 0.19, 0.19, 20); }
    k.box('panel', tone.pearl, [x, h + 0.6, z - 0.3], [2.1, 0.3, 0.5], { bevel: 0.04 });
    k.rod('steel', tone.brass, [x, h, z - 0.55], [x, h, z + 0.34], 0.2, 0.2, 28); k.rod('machine', tone.carbon, [x, h, z + 0.34], [x, h, z + 0.46], 0.23, 0.23, 28); k.rod('gauge', shine(tone.mint, 0.3 + 2.2 * on), [x, h, z + 0.46], [x, h, z + 0.475], 0.13, 0.13, 24);
    k.box('steel', 0x7d8588, [x, h + 0.33, z - 0.34], [0.26, 0.3, 0.2], { bevel: 0.02 }); k.box('steel', 0x7d8588, [x, h - 0.46, z], [1.9, 0.1, 0.3], { bevel: 0.02 }); for (const s of [-1, 1]) k.box('steel', 0x7d8588, [x + s * 0.8, h - 0.46, z - 0.1], [0.2, 0.1, 0.36], { bevel: 0.02 });
    // A frosted line comes down from the roof.
    const roof = storeHouse(3).under - 0.03;
    k.hose('panel', 0xdfeaee, [[x, h, z - 0.55], [x - 0.1, h, z - 1.2], [x - 0.2, h + 1, z - 1.6], [x - 0.2, roof - 0.1, z - 1.6]], 0.09, 26, 12); k.rod('steel', 0x9aa3a6, [x - 0.2, roof - 0.14, z - 1.6], [x - 0.2, roof, z - 1.6], 0.15, 0.15, 20);
  });
  desk(k, at.x, at.z, on, 13);
}
export function jaws(m: Matter, root: T.Group, on: number) {
  const { x, z, height: h, open, shut } = COUPLING, sides = [-1, 1].map((s) => {
    const k = new Kit();
    k.part('coupling jaw', () => { k.box('paint', tone.ochre, [0, 0, 0], [0.18, 0.62, 0.34], { bevel: 0.03 }); k.box('rubber', 0x1d1f22, [-s * 0.105, 0, 0], [0.03, 0.34, 0.26], { bevel: 0.006 }); k.box('steel', 0xc2c8c8, [0, -0.34, 0], [0.3, 0.06, 0.3], { bevel: 0.01 }); lamp(k, tone.amber, 0.2 + 2.4 * on, [0, 0.12, 0.174], [0.07, 0.26, 0.008]); });
    const o = shadeless(m.mesh(k, s < 0 ? 'Left jaw' : 'Right jaw')); o.position.set(x, h, z + 0.1); root.add(o);
    return { o, s };
  });
  /** 1: both jaws hold the nozzle. */
  return (share: number) => { for (const { o, s } of sides) o.position.x = x + s * (open + (shut - open) * share); };
}
/** A small screen on a stem behind the console: the pulse of the probe that is tested. */
export function pulse(k: Kit, on: number) { k.part('pulse screen', () => { const x = 9.1, z = -8.9; k.rod('steel', 0x59646a, [x, 0, z], [x, 1.5, z], 0.04, 0.04, 10); k.rod('machine', tone.carbon, [x, 0, z], [x, 0.06, z], 0.3, 0.3, 20); screen(k, 0x6fe8d0, 1.4 * on, [x, 1.7, z + 0.05], 0.8, 0.46, 4); }); }
/** A duty lamp hangs from the roof over whoever waits under it: nobody waits in the open. */
export function dutyLamp(k: Kit, { x, y, z, top }: DutyLamp) {
  k.part('service lamp', () => {
    k.rod('machine', hue.dark, [x, y + 0.14, z], [x, top, z], 0.05, 0.05, 12); k.rod('machine', hue.dark, [x, y + 0.1, z], [x, y + 0.36, z], 0.11, 0.06, 14); k.rod('paint', hue.hazard, [x, y - 0.08, z], [x, y + 0.16, z], 0.36, 0.14, 20, false);
    k.rod('standby', shine(hue.warm, 11), [x, y - 0.06, z], [x, y - 0.03, z], 0.31, 0.31, 20);
  });
}
