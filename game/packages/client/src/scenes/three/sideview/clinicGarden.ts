/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
/** What stands on the forecourt of the clinic: the round garden, the white bottles, the landing round and its craft.
 * Everything is drawn from the hub, from the forecourt up. */
import * as T from 'three';
import { BOTTLES, GARDEN, LIP, HUB_Z, PAD, UNIT } from './clinicPlan';
import { arc, facingHub, polar, shine, tone } from './clinicShell';
import { Kit, type V3 } from './kit';
import { lamp } from './machines';
import type { Matter } from './matter';
import { chance } from './water';

const TREES = [180, 60, -60] as const;
/** The basin and its lamp, the trunks of the trees, and the flat lamps in the floor. */
export function garden(k: Kit, on: number) {
  const { basin, mint, rim, lamps, trees, crown } = GARDEN;
  k.part('garden', () => {
    arc(k, 'steel', tone.brass, mint, basin, 0.002, rim, -180, 180, 6); arc(k, 'panel', tone.pearl, mint - 0.24, mint, 0.002, rim - 0.04, -180, 180, 6);
    k.rod('concrete', 0x3a3026, [0, 0.01, 0], [0, rim - 0.1, 0], mint - 0.24, mint - 0.24, 40);
    // The lamp in the middle of the model: a post of brass and a lantern that lights the leaves.
    k.rod('steel', tone.brass, [0, rim - 0.1, 0], [0, 1.5, 0], 0.09, 0.06, 14); k.box('lamp', shine(tone.amber, 5 * on), [0, 2.1, 0], [0.24, 1.15, 0.24], { bevel: 0.03 });
    for (const y of [1.5, 2.7]) k.box('steel', tone.brass, [0, y, 0], [0.36, 0.06, 0.36], { bevel: 0.015 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod('steel', tone.brass, [a * 0.15, 1.5, b * 0.15], [a * 0.15, 2.7, b * 0.15], 0.014, 0.014, 6);
  });
  k.part('garden', () => TREES.forEach((deg, i) => {
    const [x, , z] = polar(trees, deg, 0), top = crown.y - 0.3;
    k.rod('concrete', 0x6d5a45, [x, rim - 0.12, z], [x + 0.05, top * 0.55, z], 0.13, 0.085, 9); k.rod('concrete', 0x6d5a45, [x + 0.05, top * 0.55, z], [x, top, z], 0.085, 0.06, 9);
    for (let q = 0; q < 4; q++) { const a = q * 1.7 + i; k.rod('concrete', 0x6d5a45, [x + 0.03, top * 0.72 + q * 0.12, z], [x + Math.cos(a) * 0.55, top + 0.05 + q * 0.1, z + Math.sin(a) * 0.55], 0.045, 0.02, 7); }
    k.add('cloth', 0x2f6b5e, new T.SphereGeometry(1, 14, 10).scale(crown.r * 0.78, crown.ry * 0.8, crown.r * 0.78).translate(x, crown.y, z));
  }));
  k.part('floor lamps', () => {
    for (let i = 0; i < 10; i++) facingHub(k, lamps, i * 36, 0, (q) => lamp(q, tone.amber, 3.4 * on, [0, 0.002, 0], [1.3, 0.004, 0.2]));
    for (const s of [-1.5, 1.5]) for (const v of [7.1, LIP - HUB_Z - 0.75]) lamp(k, tone.amber, 3.4 * on, [s, 0.002, v], [0.22, 0.004, 0.9]);
  });
}
/** One tuft: three narrow leaves. Hundreds of copies of it make the crowns and the mint of the basin. */
function tuft(k: Kit) {
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; k.rod('cloth', 0xffffff, [0, 0, 0], [Math.cos(a) * 0.17, 0.12, Math.sin(a) * 0.17], 0.062, 0.004, 5, false); }
}
const CROWN = 190, BEDDING = 210;
/** Leaves of blue and green. They do not know the crew: a stop never dries them. */
export function leaves(m: Matter) {
  const k = new Kit(), places: T.Matrix4[] = [], tints: number[] = [], green = [0x3f8f7c, 0x57a892, 0x2f7a78, 0x74bda2, 0x3d7f94], { crown, trees, mint, rim } = GARDEN;
  k.part('garden', () => tuft(k));
  const put = (at: T.Vector3, up: T.Vector3, size: number, i: number) => { places.push(new T.Matrix4().compose(at, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i * 2.1)), new T.Vector3().setScalar(size))); tints.push(green[(i * 7) % 5]!); };
  TREES.forEach((deg, t) => {
    const [x, , z] = polar(trees, deg, 0);
    for (let i = 0; i < CROWN; i++) {
      // Points spread evenly over an egg, a little in and out.
      const y = 1 - (2 * (i + 0.5)) / CROWN, a = i * 2.39996 + t, r = Math.sqrt(1 - y * y), way = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), out = 0.78 + 0.2 * chance(i, t);
      put(new T.Vector3(x + way.x * crown.r * out, crown.y + way.y * crown.ry * out, z + way.z * crown.r * out), way, 0.9 + 0.5 * chance(i, t + 4), i + t);
    }
  });
  for (let i = 0; i < BEDDING; i++) {
    const r = (mint - 0.42) * Math.sqrt((i + 0.5) / BEDDING), a = i * 2.39996;
    if (r > 0.3 && TREES.every((deg) => { const [x, , z] = polar(trees, deg, 0); return Math.hypot(x - r * Math.cos(a), z - r * Math.sin(a)) > 0.32; })) put(new T.Vector3(r * Math.cos(a), rim - 0.09, r * Math.sin(a)), new T.Vector3(chance(i, 1) - 0.5, 1.6, chance(i, 2) - 0.5).normalize(), 1.1 + 0.9 * chance(i, 3), i);
  }
  return m.copies(k, 'Leaves', places, tints);
}

/** Three white bottles of oxygen under one pipe of brass. */
export function bottles(k: Kit, on: number) {
  const { deg, r, radius: w, high: h } = BOTTLES, pipe = 0.126 * UNIT;
  k.part('oxygen bottles', () => {
    for (const at of r) {
      const [x, , z] = polar(at, deg, 0);
      k.rod('machine', tone.carbon, [x, 0.002, z], [x, 0.16, z], w + 0.05, w + 0.03, 28); k.rod('panel', tone.pearl, [x, 0.16, z], [x, h - 0.2, z], w, w, 28);
      k.add('panel', 0xd8e6ea, new T.SphereGeometry(w, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, h - 0.2, z));
      k.rod('paint', tone.mint, [x, 0.072 * UNIT, z], [x, 0.092 * UNIT, z], w + 0.03, w + 0.03, 28); k.rod('steel', tone.brass, [x, h + 0.2, z], [x, pipe, z], 0.05, 0.05, 10);
      k.box('gauge', shine(tone.mint, 1.4 * on + 0.1), [x, 1.5, z + w + 0.004], [0.12, 0.42, 0.012], { bevel: 0 });
    }
    k.rod('steel', tone.brass, polar(r[0]! - 0.1, deg, pipe), polar(r[2]! + 0.1, deg, pipe), 0.09, 0.09, 14); k.add('steel', tone.brass, new T.TorusGeometry(0.2, 0.03, 8, 22).translate(...polar(r[1]!, deg, pipe + 0.26)));
  });
}

/** The landing round on its column, level with the first roof, and the craft parked on it. */
export function landing(k: Kit, on: number) {
  const { u, v, radius, under, top, column } = PAD;
  k.part('landing round', () => k.at([u, 0, v], 0, (q) => {
    q.rod('machine', tone.carbon, [0, 0.002, 0], [0, under + 0.04, 0], column, 0.035 * UNIT, 28); q.rod('steel', tone.brass, [0, 0.002, 0], [0, 0.18, 0], column + 0.12, column + 0.06, 28);
    q.rod('concrete', tone.slate, [0, under, 0], [0, 0.122 * UNIT, 0], 0.095 * UNIT, 0.115 * UNIT, 44); q.rod('panel', tone.pearl, [0, 0.121 * UNIT, 0], [0, 0.129 * UNIT, 0], radius, radius, 48); q.rod('machine', tone.carbon, [0, 0.126 * UNIT, 0], [0, top, 0], 0.1 * UNIT, 0.1 * UNIT, 48);
    for (const [r, c] of [[3.3, tone.mint], [2.2, tone.pearl]] as const) q.add('paint', c, new T.RingGeometry(r - 0.12, r, 48).rotateX(-Math.PI / 2).translate(0, top + 0.004, 0));
    q.add('steel', tone.brass, new T.TorusGeometry(0.115 * UNIT, 0.05, 8, 60).rotateX(Math.PI / 2).translate(0, 0.121 * UNIT, 0));
    // One strut to the back and two to the sides, so that the bay of the third level has its place in front.
    for (const deg of [0, 120, -120]) q.rod('steel', tone.brass, polar(0.09 * UNIT, deg, 0.035), polar(0.078 * UNIT, deg, 0.104 * UNIT), 0.25, 0.2, 14);
    for (let i = 0; i < 4; i++) { const [x, y, z] = polar(0.106 * UNIT, i * 90 + 45, 0.133 * UNIT); q.box('machine', tone.carbon, [x, y - 0.05, z], [0.4, 0.14, 0.4]); lamp(q, tone.amber, 6 * on, [x, y + 0.06, z], [0.3, 0.08, 0.3]); }
    for (let i = 0; i < 12; i++) q.at([0, 0, 0], (i * Math.PI) / 6, (a) => a.box('machine', 0x3b444b, [0, 0.112 * UNIT, 0.106 * UNIT + 0.03], [0.09, 0.7, 0.24], { bevel: 0.02 }));
  }));
  k.part('rescue craft', () => k.at([u, top, v], -Math.PI / 4, craft));
}
/** Pearl hull, dark glass at the nose, two ducted rotors and a terracotta fin. It stays parked. */
function craft(k: Kit) {
  const egg = (stuff: 'panel' | 'glass', c: number, at: V3, size: V3) => k.add(stuff, c, new T.SphereGeometry(1, 26, 16).scale(...(size as [number, number, number])).translate(...(at as [number, number, number])));
  egg('panel', tone.pearl, [0, 1.05, 0], [0.84, 0.72, 1.8]); egg('glass', 0x24343d, [0, 1.24, 0.98], [0.64, 0.58, 1]);
  k.box('panel', tone.pearl, [0, 1.37, -0.36], [4.3, 0.2, 0.92], { bevel: 0.07 }); k.rod('panel', 0xd8e6ea, [0, 1.19, -1.3], [0, 1.55, -3.2], 0.36, 0.17, 18); k.box('paint', tone.terracotta, [0, 2.05, -3.1], [0.14, 1.15, 0.8], { rot: [-0.25, 0, 0] }); k.box('panel', tone.pearl, [0, 1.62, -3.05], [1.5, 0.08, 0.5]);
  for (const s of [-1, 1]) {
    k.box('paint', tone.terracotta, [s * 0.8, 1.12, 0.1], [0.05, 0.16, 1.5], { bevel: 0 });
    k.rod('machine', tone.carbon, [s * 2.38, 1.02, -0.36], [s * 2.38, 1.74, -0.36], 0.58, 0.7, 26, false); k.add('steel', tone.brass, new T.TorusGeometry(0.69, 0.035, 8, 30).rotateX(Math.PI / 2).translate(s * 2.38, 1.74, -0.36)); k.rod('machine', tone.slate, [s * 2.38, 1.3, -0.36], [s * 2.38, 1.56, -0.36], 0.14, 0.1, 14);
    for (let i = 0; i < 3; i++) k.at([s * 2.38, 1.5, -0.36], (i * Math.PI) / 3 + s, (q) => q.box('steel', 0xbfc4c2, [0, 0, 0], [1.16, 0.02, 0.12], { rot: [0.25, 0, 0], bevel: 0 }));
    k.rod('steel', tone.slate, [s * 0.65, 0.06, -1.3], [s * 0.65, 0.06, 1.3], 0.055, 0.055, 10); for (const d of [-0.8, 0.8]) k.rod('steel', tone.slate, [s * 0.65, 0.06, d], [s * 0.42, 0.55, d], 0.04, 0.04, 8);
  }
}
