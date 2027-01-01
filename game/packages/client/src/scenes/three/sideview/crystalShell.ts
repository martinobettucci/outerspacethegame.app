/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 */
import type { CrystalResource } from '@atg/shared';
import * as T from 'three';
import { cuts } from '../architecture/factoryCycles';
import { tint } from './crystalLooks';
import {
  ALOFT, baysOf, BED, coversOf, crystalRoom, DUTY, dutyAt, GALLERY, gateOf, JOIN, LINE_ROOF, ROOTS, rootsLit, STAIRS, YARD, type Cover,
} from './crystalPlan';
import { Kit, type V3 } from './kit';
import { hue, lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { chance } from './streaks';
import { serviceLamp } from './waterWorks';

const iron = 0x2f373c, yellow = hue.hazard;
/** Behind the bays the ground of the building ends sooner: the land comes up to them. */
export const LAND = { temperate: 0x59624a, cold: 0x8d9aa2, hot: 0x8a6c4c, poison: 0x5f613f } as const;

/** The dark terrace under everything, its rail on the side of the land and the lamps of its corners. */
export function terrain(k: Kit, level: number, climate: string, on: number) {
  const { length: L, depth: D } = crystalRoom(level), gate = gateOf(level), corner = [0x7ff5e4, 0x7ff5e4, 0x9a5cff][levelOf(level) - 1]!, back = -D + 0.14, near = -YARD + 0.14;
  k.part('Floor', () => {
    k.box('floor', 0x5b6063, [JOIN / 2, -0.06, -D / 2], [JOIN, 0.12, D], { bevel: 0 });
    k.box('floor', 0x5b6063, [(JOIN + L) / 2, -0.06, -YARD / 2], [L - JOIN, 0.12, YARD], { bevel: 0 });
    k.box('concrete', LAND[climate as keyof typeof LAND] ?? LAND.temperate, [(JOIN + L) / 2, -0.1, -(D + YARD) / 2], [L - JOIN, 0.12, D - YARD], { bevel: 0 });
  });
  const rail = (a: V3, b: V3) => {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(long / 1.9)), at = (u: number, y: number): V3 => [a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u], along = Math.abs(b[0] - a[0]) > 0.1;
    k.box('machine', iron, at(0.5, 0.13), along ? [long, 0.26, 0.16] : [0.16, 0.26, long], { bevel: 0.02 });
    for (let i = 0; i <= n; i++) k.rod('steel', tint.brass, at(i / n, 0.2), at(i / n, 1.06), 0.024, 0.024, 8);
    for (const y of [0.62, 1.06]) k.rod('steel', tint.brass, at(0, y), at(1, y), y > 1 ? 0.032 : 0.02, y > 1 ? 0.032 : 0.02, 8);
  };
  k.part('deck rail', () => {
    rail([0.1, 0, back], [JOIN - 0.1, 0, back]); rail([JOIN - 0.1, 0, back], [JOIN - 0.1, 0, near]);
    // Open where the road to the port leaves the terrace.
    rail([JOIN - 0.1, 0, near], [gate.x - gate.width / 2, 0, near]); rail([gate.x + gate.width / 2, 0, near], [L - 0.1, 0, near]);
  });
  for (const [i, [x, z]] of ([[0.95, back + 0.34], [JOIN - 1.05, back + 0.34], [L - 0.7, near + 0.34]] as const).entries()) k.part('corner lamp ' + (i + 1), () => {
    k.box('machine', iron, [x, 0.75, z], [1.1, 1.5, 0.36], { bevel: 0.04 }); lamp(k, corner, 4.2 * on, [x, 1.56, z], [0.9, 0.12, 0.24]);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.6, -1.72], [L + SIDE * 2, 2.96, 0.06], { bevel: 0 }));
}

/** One low roof on its posts: dark cloth between iron bars, a warm lamp under its front. */
function canopy(k: Kit, name: string, r: Cover, mids: readonly number[], on: number) {
  const wide = r.to - r.from, deep = r.front - r.back, x = (r.from + r.to) / 2, z = (r.front + r.back) / 2;
  k.part(name, () => {
    k.box('cloth', 0x39424a, [x, (r.under + r.over) / 2 + 0.01, z], [wide, r.over - r.under - 0.02, deep], { bevel: 0.03 });
    for (const [d, s] of [[r.front, 1], [r.back, -1]] as const) k.box('paint', iron, [x, r.under + 0.03, d + s * 0.03], [wide + 0.12, 0.13, 0.06], { bevel: 0.015 });
    for (const s of [-1, 1]) k.box('paint', iron, [x + s * (wide / 2 + 0.03), r.under + 0.03, z], [0.06, 0.13, deep]);
    for (let i = 1, n = Math.round(wide / 1.9); i < n; i++) k.rod('paint', iron, [r.from + (i * wide) / n, r.over + 0.01, r.back], [r.from + (i * wide) / n, r.over + 0.01, r.front], 0.03, 0.03, 7);
    for (const p of [r.from + 0.09, ...mids, r.to - 0.09]) for (const d of [r.front - 0.09, r.back + 0.09]) {
      k.box('steel', hue.dark, [p, 0.03, d], [0.3, 0.06, 0.3]); k.box('paint', iron, [p, r.under / 2, d], [0.12, r.under, 0.12], { bevel: 0.015 });
    }
    lamp(k, hue.warm, 4 * on, [x, r.under - 0.03, r.front - 0.35], [Math.min(wide - 0.5, 1.4), 0.04, 0.1]);
    if (wide > 4) for (const s of [-1, 1]) lamp(k, hue.warm, 4 * on, [x + s * wide * 0.32, r.under - 0.03, r.front - 0.35], [1.4, 0.04, 0.1]);
  });
}
/** Every roof of the place. `LINE_ROOF` and those of the bays are long: they have posts between their ends. */
export function covers(k: Kit, level: number, on: number) {
  const bays = baysOf(level);
  coversOf(level).forEach((r, i) => canopy(k, 'canopy ' + (i + 1), r, r === LINE_ROOF ? [12.65] : r.to - r.from > 6 ? [bays.find((b) => Math.abs(b + 0.3 - r.from) < 0.01)! + 5.8] : [], on));
}

/** The gallery at the height of the bed and the stair down to the front. Both are one part: each piece is let into the next. */
export function gallery(k: Kit, on: number) {
  const { y, from, to, back, front, line } = GALLERY, { x, count: n, run, rise, z: foot } = STAIRS, side = 0.52, long = Math.hypot(n * run, n * rise), bar = 0x3a454b;
  k.part('flight', () => {
    k.box('steel', 0x54626b, [(from + to) / 2, y - 0.05, (front + back) / 2], [to - from, 0.1, front - back], { bevel: 0.01 });
    for (const z of [front - 0.08, back + 0.08]) k.box('paint', bar, [(from + to) / 2, y - 0.17, z], [to - from, 0.2, 0.1]);
    for (const px of [from + 0.42, (from + to) / 2, to - 0.17]) for (const z of [front - 0.12, back + 0.12]) { k.box('steel', hue.dark, [px, 0.03, z], [0.34, 0.06, 0.34]); k.box('paint', bar, [px, (y - 0.1) / 2, z], [0.14, y - 0.12, 0.14], { bevel: 0.015 }); }
    const guard = (a: V3, b: V3) => {
      const m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4)), at = (u: number, h: number): V3 => [a[0] + (b[0] - a[0]) * u, y + h, a[2] + (b[2] - a[2]) * u];
      for (const h of [0.52, 1.02]) k.rod('paint', yellow, at(0, h), at(1, h), h > 1 ? 0.032 : 0.02, h > 1 ? 0.032 : 0.02, 8);
      for (let i = 0; i <= m; i++) k.rod('paint', yellow, at(i / m, -0.02), at(i / m, 1.02), 0.024, 0.024, 8);
    };
    const e = 0.05;
    guard([from + e, y, back + e], [to - e, y, back + e]); guard([from + e, y, back + e], [from + e, y, front - e]); guard([to - e, y, back + e], [to - e, y, front - e]);
    guard([from + e, y, front - e], [x - side - 0.05, y, front - e]); guard([x + side + 0.05, y, front - e], [to - e, y, front - e]);
    // The flight, between two rails that meet those of the gallery.
    for (let i = 0; i < n; i++) k.box('steel', i % 2 ? 0x68737a : 0x5c676b, [x, (i + 1) * rise - 0.02, foot - (i + 0.5) * run], [side * 2, 0.04, run + 0.015], { bevel: 0.006 });
    for (const s of [-1, 1]) {
      const p = x + s * (side - 0.03), h = x + s * (side + 0.05);
      k.box('paint', bar, [p, (n * rise) / 2 - 0.05, foot - (n * run) / 2 - 0.05], [0.05, 0.2, long - 0.6], { rot: [Math.atan2(rise, run), 0, 0], bevel: 0.01 });
      for (let i = 0; i < n; i += 4) k.rod('steel', hue.steel, [h, (i + 1) * rise - 0.06, foot - (i + 0.5) * run], [h, (i + 1) * rise + 0.97, foot - (i + 0.5) * run], 0.022, 0.022, 8);
      for (const u of [0.5, 0.97]) k.rod('paint', yellow, [h, rise + u, foot - 0.5 * run], [h, y + u, front], u > 0.9 ? 0.032 : 0.02, u > 0.9 ? 0.032 : 0.02, 9);
      k.rod('paint', bar, [p, 0, foot - 9 * run], [p, 9 * rise - 0.1, foot - 9 * run], 0.06, 0.06, 10);
    }
    for (let i = 2; i < n; i += 4) lamp(k, hue.warm, 0.3 + 1.8 * on, [x, (i + 1) * rise - 0.055, foot - i * run + 0.006], [0.5, 0.018, 0.012]);
  });
  // Its own lamp, for whoever is up there while the line stands.
  k.at([0, y, 0], 0, () => serviceLamp(k, { post: { x: ALOFT.x, z: back + 0.2 }, lamp: { x: ALOFT.x, y: ALOFT.y, z: line } }));
}

/** The lamps under which the crew waits, each on an arm that comes out of the roof behind it. */
export function dutyLamps(k: Kit, level: number) {
  const { y, z } = DUTY, roofs = coversOf(level);
  for (const x of dutyAt(level)) k.part('service lamp', () => {
    const r = roofs.filter((c) => c.from <= x && c.to >= x).sort((a, b) => b.front - a.front)[0]!, top = 3.36;
    k.rod('paint', tint.slate, [x, r.over + 0.05, r.front - 0.3], [x, top, r.front - 0.3], 0.04, 0.04, 9); k.rod('paint', tint.slate, [x, top, r.front - 0.34], [x, top, z], 0.035, 0.028, 9);
    k.rod('paint', tint.slate, [x, y + 0.42, z], [x, top, z], 0.025, 0.025, 8); k.rod('machine', hue.dark, [x, y + 0.1, z], [x, y + 0.42, z], 0.11, 0.05, 14);
    k.rod('paint', tint.brass, [x, y - 0.08, z], [x, y + 0.16, z], 0.36, 0.14, 20, false); k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, y - 0.06, z], [x, y - 0.03, z], 0.31, 0.31, 20);
  });
}

/** The way of one root in the cut, from under the slab down and aside. */
const rootWay = ({ x, aside, down }: (typeof ROOTS)[number], i: number): V3[] => [0, 0.25, 0.5, 0.75, 1].map((u): V3 => [x + aside * u ** 1.4 * 1.5 + 0.1 * (chance(i, 1 + u * 4) - 0.5) * u, -0.46 - down * u, 0.36 + 0.05 * Math.sin(i + u * 5)]);
/** The rock of the deposit in the cut ground, under the bed, with its roots. As many of them shine
 * as the deposit still holds. The others are grey, like the rock. */
export function roots(m: Matter, root: T.Group, kind: CrystalResource, left: number) {
  const rock = new Kit(), dark = new Kit(), bright = new Kit(), n = ROOTS.length, from = BED.x - 7.6, to = BED.x + 7.6;
  rock.part('rock', () => {
    rock.box('rock', 0x3b3632, [(from + to) / 2, -1.27, 0.17], [to - from, 1.66, 0.2], { bevel: 0.1 });
    for (let i = 0; i < 40; i++) { const r = 0.12 + 0.2 * chance(i, 31); rock.add('rock', i % 3 ? 0x4b4540 : 0x2f2b29, new T.IcosahedronGeometry(r, 0).scale(1.5, 0.8, 0.5).rotateZ(i).translate(from + 0.3 + (to - from - 0.6) * chance(i, 32), -0.62 - 1.3 * chance(i, 33), 0.26)); }
  });
  // Each root runs out like a vein of ore: broken in places, thinner and thinner, with a fork half way. All have as many pieces.
  const ink = new T.Color(cuts[kind].tip).multiplyScalar(1.5);
  const vein = (k: Kit, stuff: 'rock' | 'gauge', color: T.ColorRepresentation, i: number, thick: number, ahead: number) => {
    const r = ROOTS[i]!, way = new T.CatmullRomCurve3(rootWay(r, i).map((p) => new T.Vector3(...p))), side = Math.sign(r.aside) || 1, STEPS = 6;
    const at = (u: number): V3 => { const p = way.getPoint(u), off = u > 0 && u < 1 ? r.r * 0.9 * (chance(i * 9 + u * 6, 41) - 0.5) : 0; return [p.x + off, p.y + off * 0.6, p.z + ahead]; }, wide = (u: number) => r.r * thick * (1.15 - 0.95 * u);
    for (let n = 0; n < STEPS; n++) k.rod(stuff, color, at(n / STEPS), at((n + 1) / STEPS), wide(n / STEPS), wide((n + 1) / STEPS), 5);
    for (const [u, out, down] of [[2 / STEPS, 1.5, 0.3], [4 / STEPS, -1.1, 0.24]] as const) { const [x, y, z] = at(u); k.rod(stuff, color, [x, y, z], [x + side * out * (0.24 + 0.1 * chance(i, 43)), y - down, z], wide(u) * 0.75, 0.008, 5); }
  };
  dark.part('seam', () => ROOTS.forEach((_, i) => vein(dark, 'rock', tint.stump, i, 0.85, 0)));
  bright.part('seam', () => ROOTS.forEach((_, i) => vein(bright, 'gauge', ink, i, 1.05, 0.015)));
  const lit = shadeless(m.mesh(bright, 'Roots'));
  root.add(m.mesh(rock, 'Cut rock'), shadeless(m.mesh(dark, 'Dark roots')), lit);
  let last = -1;
  const read = (share: number) => {
    const count = rootsLit(share);
    if (count === last) return false;
    last = lit.userData.shown = count;
    // They are drawn one after the other: only the first ones are shown.
    lit.traverse((o) => { if (o instanceof T.Mesh) { const g = o.geometry as T.BufferGeometry, all = g.index ? g.index.count : g.getAttribute('position').count; g.setDrawRange(0, (all / n) * count); } });
    lit.visible = count > 0;
    return true;
  };
  read(left);
  return read;
}
/** The painted line that nobody crosses while the beams work: round the foot of the bed. */
export const LIMIT = Array.from({ length: 7 }, (_, i): [number, number] => { const a = Math.PI / 6 + (i * Math.PI) / 3; return [BED.x + Math.cos(a) * (BED.foot + 0.9), BED.z + Math.sin(a) * (BED.foot + 0.9)]; });
