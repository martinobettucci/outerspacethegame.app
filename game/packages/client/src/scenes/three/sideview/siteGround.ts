/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** The open ground of a site: soil cut in front of the viewer, its pits, and the trenches where
 * the footings of the building rise. */
import * as T from 'three';
import type { SiteStage } from '../../../interior/site';
import { Kit, type V3 } from './kit';
import { sideOf } from './openAir';
import type { Footing } from './siteBody';
import { COURSES } from './siteBody';
import { PIT, type Hole, type SitePlan } from './sitePlan';
import { chance } from './water';

/** How far down the soil is drawn: under the lowest line of sight. */
const BED = -14;
export const EARTH = { temperate: [0x7a5a3e, 0x5d4430, 0x8a6b4b], cold: [0x767069, 0x59544f, 0x97948d], hot: [0xa06f47, 0x7c5232, 0xb98a5c], poison: [0x6d6540, 0x504a2f, 0x858050] } as const;
export const earthOf = (climate: string) => EARTH[climate as keyof typeof EARTH] ?? EARTH.temperate;
interface Rect { x0: number; x1: number; z0: number; z1: number }

/** The ground that stays between the holes, in as few blocks as possible. */
export function solidGround(area: Rect, holes: readonly Rect[]): Rect[] {
  const cuts = (lo: number, hi: number, of: (h: Rect) => [number, number]) => [...new Set([lo, hi, ...holes.flatMap(of).filter((v) => v > lo && v < hi)])].sort((a, b) => a - b);
  const xs = cuts(area.x0, area.x1, (h) => [h.x0, h.x1]), zs = cuts(area.z0, area.z1, (h) => [h.z0, h.z1]), used = new Set<string>(), out: Rect[] = [];
  const free = (i: number, j: number) => {
    if (i >= xs.length - 1 || j >= zs.length - 1 || used.has(i + '/' + j)) return false;
    const x = (xs[i]! + xs[i + 1]!) / 2, z = (zs[j]! + zs[j + 1]!) / 2;
    return !holes.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
  };
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    if (!free(i, j)) continue;
    let w = 1, d = 1;
    while (free(i + w, j)) w++;
    while (Array.from({ length: w }, (_, k) => free(i + k, j + d)).every(Boolean)) d++;
    for (let a = i; a < i + w; a++) for (let b = j; b < j + d; b++) used.add(a + '/' + b);
    out.push({ x0: xs[i]!, x1: xs[i + w]!, z0: zs[j]!, z1: zs[j + d]! });
  }
  return out;
}
/** The holes that are open at this stage. The trench of the digger is filled again when its pipe lies in it. */
export const openHoles = (plan: SitePlan, stage: SiteStage): Hole[] => plan.holes.filter((h) => h.kind !== 'dig' || stage === 'grounds');
/** Depth of the trenches of the building. */
const TRENCH = 0.85;

export function ground(k: Kit, plan: SitePlan, stage: SiteStage, climate: string, feet: readonly Footing[]) {
  const { room: { length: L, depth: D, under = 3 } } = plan, side = sideOf(plan.room), [soil, deep, pale] = earthOf(climate), holes = openHoles(plan, stage), trenches = stage === 'grounds' ? feet : [];
  const open: Rect[] = [...holes.map((h) => ({ x0: h.from, x1: h.to, z0: h.back, z1: 0 })), ...trenches];
  k.part('soil', () => {
    for (const r of solidGround({ x0: 0, x1: L, z0: -D - 0.2, z1: 0 }, open)) k.box('rubber', soil, [(r.x0 + r.x1) / 2, BED / 2, (r.z0 + r.z1) / 2], [r.x1 - r.x0, -BED, r.z1 - r.z0], { bevel: 0 });
    for (const h of holes) k.box('rubber', deep, [(h.from + h.to) / 2, (BED - h.deep) / 2, h.back / 2], [h.to - h.from, -BED - h.deep, -h.back], { bevel: 0 });
    for (const f of trenches) k.box('rubber', deep, [(f.x0 + f.x1) / 2, (BED - TRENCH) / 2, (f.z0 + f.z1) / 2], [f.x1 - f.x0, -BED - TRENCH, f.z1 - f.z0], { bevel: 0 });
    for (const [x0, x1] of [[-side, 0], [L, L + side]] as const) k.box('rubber', soil, [(x0 + x1) / 2, (BED - 0.12) / 2, -0.3], [x1 - x0, -BED - 0.12, 0.6], { bevel: 0 });
  });
  // The cut face: topsoil, clay and stones, never across a pit.
  k.part('soil', () => {
    const edges = [...holes].sort((a, b) => a.from - b.from), runs: [number, number, number][] = [];
    let x = -side;
    for (const h of edges) { runs.push([x, h.from, 0], [h.from, h.to, -h.deep]); x = h.to; }
    runs.push([x, L + side, 0]);
    for (const [x0, x1, top] of runs) for (const [y0, y1, c, z] of [[0, -0.22, 0x3b2f25, 0.02], [-0.22, -0.85, soil, 0.012], [-0.85, -1.25, pale, 0.016], [-1.25, -2.5, deep, 0.012], [-2.5, -2.95, 0x6b6660, 0.018], [-2.95, -4.6, 0x46403a, 0.012], [-4.6, -5, pale, 0.016], [-5, BED, 0x34302d, 0.018]] as const) {
      const hi = Math.min(top, y0);
      if (hi - y1 > 0.03) k.box('rock', c, [(x0 + x1) / 2, (hi + y1) / 2, z - 0.05], [x1 - x0, hi - y1, 0.1], { bevel: 0 });
    }
    // The deeper, the larger the stones, down to the solid rock.
    for (let i = 0; i < 190; i++) {
      const px = -14 + (L + 28) * chance(i, 31), y = -0.5 - (under - 0.4) * chance(i, 32) ** 1.3, r = 0.05 + (0.16 - 0.055 * y) * chance(i, 33) ** 2, h = edges.find((e) => px > e.from - 0.3 && px < e.to + 0.3);
      if (h && y > -h.deep - 0.35) continue;
      k.add('rock', i % 3 ? 0x77706a : 0x5c5550, new T.IcosahedronGeometry(r, 0).rotateY(i).scale(1.4, 0.8, 0.5).translate(px, y, 0.05));
    }
    // Services already in the ground.
    for (const [y, r, c] of [[-2.05, 0.11, 0x2f5a6b], [-2.32, 0.075, 0xb0672c]] as const) {
      k.rod('shade', c, [-side, y, 0.1], [L + side, y, 0.1], r, r, 12);
      for (let u = 1.6; u < L; u += 4.7) k.rod('shade', 0x22272c, [u, y, 0.1], [u + 0.16, y, 0.1], r * 1.35, r * 1.35, 12);
    }
  });
  clods(k, plan, stage, open, [soil, deep]);
}
/** Clods along the edges and the tracks of the machines, none where people walk. */
function clods(k: Kit, { room: { length: L, depth: D }, middle, half }: SitePlan, stage: SiteStage, open: readonly Rect[], [soil, deep]: readonly [number, number]) {
  k.part('soil', () => {
    if (stage !== 'semi') for (const s of [0, 1.55]) for (let x = 0.6; x < L - 0.8; x += 0.62) k.box('rubber', deep, [x, 0.004, -YARD_TRACK - s], [0.34, 0.008, 0.3], { bevel: 0 });
    for (let i = 0; i < 120; i++) {
      const x = 0.4 + (L - 0.8) * chance(i, 41), z = -7.9 - (D - 8.6) * chance(i, 42), r = 0.06 + 0.16 * chance(i, 43) ** 2;
      if (stage !== 'grounds' && Math.abs(x - middle) < half + 0.3) continue;
      if (open.some((h) => x > h.x0 - 0.3 && x < h.x1 + 0.3 && z > h.z0 - 0.3 && z < h.z1 + 0.3)) continue;
      k.add('rubber', i % 2 ? soil : deep, new T.IcosahedronGeometry(r, 0).rotateY(i).scale(1.3, 0.6, 1).translate(x, r * 0.25, z));
    }
  });
}
/** The first of two ruts, between the yard and the scaffolds. */
const YARD_TRACK = 4.58;

const RUST = 0x8a4a2e;
/** Reinforcement: upright bars and their hoops. */
export function cage(k: Kit, x: number, y: number, z: number, wide: number, deep: number, high: number, round = false) {
  const n = Math.max(3, Math.round(wide / 0.22)), m = Math.max(2, Math.round(deep / 0.28));
  if (round) {
    const c = Math.max(8, Math.round((wide * Math.PI) / 0.3)), r = wide / 2;
    for (let i = 0; i < c; i++) { const a = (i / c) * Math.PI * 2; k.rod('steel', RUST, [x + r * Math.cos(a), y, z + r * Math.sin(a)], [x + r * Math.cos(a), y + high * (0.9 + 0.1 * chance(i, 3)), z + r * Math.sin(a)], 0.013, 0.013, 5, false); }
    for (let h = 0.2; h < high - 0.1; h += 0.32) k.add('steel', RUST, new T.TorusGeometry(r, 0.011, 4, 28).rotateX(Math.PI / 2).translate(x, y + h, z));
    return;
  }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (i > 0 && i < n && j > 0 && j < m) continue;
    const px = x + (i / n - 0.5) * wide, pz = z + (j / m - 0.5) * deep;
    k.rod('steel', RUST, [px, y, pz], [px, y + high * (0.88 + 0.12 * chance(i * 7 + j, 3)), pz], 0.013, 0.013, 5, false);
  }
  for (let h = 0.18; h < high - 0.08; h += 0.3) {
    for (const s of [-0.5, 0.5]) { k.rod('steel', RUST, [x - wide / 2, y + h, z + s * deep], [x + wide / 2, y + h, z + s * deep], 0.01, 0.01, 4, false); k.rod('steel', RUST, [x + s * wide, y + h, z - deep / 2], [x + s * wide, y + h, z + deep / 2], 0.01, 0.01, 4, false); }
  }
}
/** Shutters round a block of fresh concrete. */
export function shuttered(k: Kit, x: number, y: number, z: number, wide: number, deep: number, high: number, wet = true) {
  const wood = 0xa8834f;
  k.box('concrete', wet ? 0x8b8881 : 0xb4aea2, [x, y + high / 2 - 0.03, z], [wide, high - 0.06, deep], { bevel: 0.01 });
  for (const s of [-1, 1]) {
    k.box('concrete', wood, [x, y + high / 2, z + s * (deep / 2 + 0.025)], [wide + 0.1, high, 0.05], { bevel: 0.006 });
    k.box('concrete', wood, [x + s * (wide / 2 + 0.025), y + high / 2, z], [0.05, high, deep], { bevel: 0.006 });
    for (let u = -wide / 2 + 0.2; u < wide / 2; u += 0.6) k.box('concrete', 0x86663b, [x + u, y + high / 2, z + s * (deep / 2 + 0.075)], [0.07, high, 0.05], { bevel: 0 });
  }
}

/** The pads under the building, one after the other: shutters, concrete, then steel. */
export function footingCourses(plan: SitePlan, feet: readonly Footing[]): { base: Kit; courses: { kit: Kit; top: number }[] } {
  const base = new Kit(), works: { x: number; make: (k: Kit) => void; top: number }[] = [];
  base.part('building', () => {
    for (const { x0, x1, z0, z1 } of feet) {
      // Stakes and their cord show the line of each wall from the first day.
      const posts: V3[] = [[x0 - 0.2, 0, z1 + 0.18], [x1 + 0.2, 0, z1 + 0.18], [x1 + 0.2, 0, z0 - 0.18], [x0 - 0.2, 0, z0 - 0.18]];
      posts.forEach((p, i) => { base.box('concrete', 0xb08a55, [p[0], 0.3, p[2]], [0.06, 0.66, 0.06], { bevel: 0.006 }); const q = posts[(i + 1) % 4]!; base.sag('cloth', 0xe0651c, [p[0], 0.54, p[2]], [q[0], 0.54, q[2]], 0.03, 0.012); });
      base.box('concrete', 0x9d968b, [(x0 + x1) / 2, -TRENCH + 0.05, (z0 + z1) / 2], [x1 - x0 - 0.1, 0.1, z1 - z0 - 0.1], { bevel: 0 });
    }
  });
  for (const [i, { x0, x1, z0, z1 }] of feet.entries()) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, wide = x1 - x0 - 0.5, deep = z1 - z0 - 0.5, tall = 1.5 + 1.3 * chance(i, plan.goods);
    works.push({ x, top: 0.2, make: (k) => shuttered(k, x, -TRENCH + 0.1, z, wide, deep, TRENCH - 0.02, i % 2 === 0) });
    works.push({ x, top: tall, make: (k) => { const r = plan.look.row.includes(':rounds') && i % 2 === 1; cage(k, x, -0.1, z, wide * 0.7, r ? wide * 0.7 : deep * 0.7, tall, r); } });
  }
  // Pads first, and steel only on a pad that is there.
  works.sort((a, b) => Number(a.top > 0.2) - Number(b.top > 0.2) || a.x - b.x);
  const courses = Array.from({ length: COURSES }, (_, i) => {
    const kit = new Kit(), part = works.slice(Math.round((i * works.length) / COURSES), Math.round(((i + 1) * works.length) / COURSES));
    kit.part('building', () => { for (const w of part) w.make(kit); });
    return { kit, top: Math.max(0.2, ...part.map((w) => w.top)) };
  });
  return { base, courses };
}
export const PIT_FLOOR = -PIT.deep;
