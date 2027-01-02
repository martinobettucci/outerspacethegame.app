/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** What only one yard, or a few, have: parts of the building made on the ground, water, living
 * crystals, saplings. They wait on both sides of the building, where nobody works. */
import * as T from 'three';
import type { SiteStage } from '../../../interior/site';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { cover } from './siteCovers';
import type { Extra } from './siteLooks';
import { DECK, YARD, type SitePlan } from './sitePlan';
import { chance } from './water';

interface Lot { x: number; z: number; w: number; d: number; stage: SiteStage; plan: SitePlan; colour: number; side: 1 | -1 }
const WOOD = 0x9b7748, DARK = 0x2c3238, RUST = 0x9c4a35, PEARL = 0xd8d3c4, BRASS = 0xb48b53;
const bearers = (k: Kit, x: number, z: number, wide: number, deep: number) => { for (const s of [-0.38, 0.38]) k.box('concrete', WOOD, [x + s * wide, 0.09, z], [0.18, 0.18, deep], { bevel: 0.01 }); };
const later = (stage: SiteStage, a: number, b: number, c: number) => (stage === 'grounds' ? a : stage === 'structure' ? b : c);

const draw: Record<Exclude<Extra, 'crystals' | 'sea' | 'bulbs' | 'net'>, (k: Kit, lot: Lot) => void> = {
  rails(k, { plan: { middle, half, room: { length: L } } }) {
    // The track comes up to the building on both sides.
    for (const [a, b] of [[0.3, middle - half - 0.9], [middle + half + 0.9, L - 0.3]] as const) {
      for (const z of [-7.62, -8.5]) k.box('steel', 0x7d858a, [(a + b) / 2, 0.1, z], [b - a, 0.12, 0.07], { bevel: 0.01 });
      for (let x = a + 0.3; x < b - 0.1; x += 0.7) k.box('concrete', 0x6f5a42, [x, 0.03, -8.06], [0.2, 0.07, 1.4], { bevel: 0.006 });
    }
  },
  steps(k, { x, z, stage }) {
    // One flight, cast on its side, then stood up.
    bearers(k, x, z, 2.6, 1.5);
    for (let i = 0; i < later(stage, 3, 6, 6); i++) k.box('concrete', 0xb4aea2, [x - 1.1 + i * 0.42, 0.18 + (i + 1) * 0.11, z], [0.42, (i + 1) * 0.22, 1.5], { bevel: 0.02 });
  },
  masts(k, { x, z, w, stage }) {
    const n = later(stage, 1, 2, 3);
    for (let i = 0; i < n; i++) { const p = x + (i - (n - 1) / 2) * Math.min(1.6, w / 4), h = 5.5 + 2 * i; k.box('concrete', 0x9a948a, [p, 0.2, z], [0.9, 0.4, 0.9]); k.rod('paint', PEARL, [p, 0.4, z], [p, h, z], 0.13, 0.06, 12); for (let y = 1.4; y < h - 0.5; y += 1.3) k.rod('paint', 0xc33a26, [p, y, z], [p, y + 0.35, z], 0.14, 0.13, 12); lamp(k, 0xff4a2a, 5, [p, h + 0.06, z], [0.1, 0.12, 0.1], 'beacon'); }
    if (!n) return;
    bearers(k, x, z - 2, 3.4, 0.8); for (let i = 0; i < 3; i++) k.rod('steel', hue.steel, [x - 2, 0.28, z - 2.25 + i * 0.25], [x + 2, 0.28, z - 2.25 + i * 0.25], 0.1, 0.1, 10);
  },
  pools(k, { x, z, w, stage }) {
    const wide = Math.min(4.4, w - 0.4);
    for (const s of [-1, 1]) { k.box('concrete', 0xb4aea2, [x, 0.25, z + s * 1.35], [wide, 0.5, 0.18]); k.box('concrete', 0xb4aea2, [x + (s * (wide - 0.18)) / 2, 0.25, z], [0.18, 0.5, 2.6]); }
    if (stage === 'grounds') { for (let i = 0; i < 9; i++) k.rod('steel', 0x8a4a2e, [x - wide / 2 + 0.3 + (i * (wide - 0.6)) / 8, 0.5, z - 1.35], [x - wide / 2 + 0.3 + (i * (wide - 0.6)) / 8, 1.1, z - 1.35], 0.014, 0.014, 5); return; }
    k.box('glass', 0x2f7f8c, [x, stage === 'structure' ? 0.16 : 0.34, z], [wide - 0.36, 0.1, 2.5], { bevel: 0 });
    k.rod('paint', 0x3f7f8a, [x + wide / 2 - 0.5, 0.1, z - 1.2], [x + wide / 2 - 0.5, 1.5, z - 1.2], 0.09, 0.09, 12); k.rod('paint', 0x3f7f8a, [x + wide / 2 - 0.5, 1.45, z - 1.25], [x + wide / 2 - 0.5, 1.45, z - 0.6], 0.09, 0.09, 12);
  },
  ringParts(k, { x, z, w, stage }) {
    // Segments of a ring, on their cradles.
    const n = later(stage, 1, 3, 2), r = Math.min(2.2, w / 2);
    for (let i = 0; i < n; i++) { k.add('panel', i % 2 ? PEARL : BRASS, new T.TorusGeometry(r, 0.24, 10, 22, Math.PI * 0.72).rotateZ(Math.PI * 0.14).translate(x, 0.05 - r * 0.42 + 0.42, z - i * 0.95)); }
    for (const s of [-1, 1]) k.box('concrete', WOOD, [x + s * r * 0.86, 0.16, z - 0.9], [0.5, 0.32, 3], { bevel: 0.02 });
  },
  panels(k, { x, z, stage }) {
    // Finished sheets lean on their rack: fewer of them once the skin is on.
    const n = later(stage, 3, 8, 4);
    k.box('steel', DARK, [x, 0.12, z], [2.8, 0.16, 1.9]); for (const s of [-1.2, 1.2]) k.girder('steel', hue.steel, [x + s, 0.2, z - 0.8], [x + s, 2.3, z - 0.8], 0.14, 0.14);
    for (let i = 0; i < n; i++) k.box(i % 3 === 1 ? 'glass' : 'panel', i % 3 === 1 ? 0x1b5b68 : PEARL, [x, 1.18, z - 0.55 + i * 0.13], [2.5, 1.9, 0.05], { rot: [-0.1, 0, 0], bevel: 0.01 });
  },
  blades(k, { x, z, w, stage }) {
    const n = later(stage, 1, 4, 2), long = Math.min(5, w);
    bearers(k, x, z, long, 2.4);
    for (let i = 0; i < n; i++) k.add('panel', PEARL, new T.ConeGeometry(0.42, long, 10, 6).rotateZ(-Math.PI / 2).scale(1, 0.34, 1).translate(x, 0.34, z - 0.9 + i * 0.6));
    if (stage !== 'grounds') { k.rod('steel', hue.steel, [x - long / 2 + 0.5, 0, z + 1.7], [x - long / 2 + 0.5, 0.5, z + 1.7], 0.6, 0.6, 22); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; k.rod('machine', DARK, [x - long / 2 + 0.5, 0.35, z + 1.7], [x - long / 2 + 0.5 + 0.8 * Math.cos(a), 0.35, z + 1.7 + 0.8 * Math.sin(a)], 0.14, 0.14, 12); } }
  },
  terraces(k, { x, z, w, stage }) {
    const wide = Math.min(5, w);
    for (let i = 0; i < 3; i++) {
      k.box('concrete', 0xb4aea2, [x, 0.2 + i * 0.34, z + 1 - i * 1.15], [wide, 0.4 + i * 0.68, 1.1], { bevel: 0.03 });
      if (stage === 'grounds') continue;
      k.box('rubber', 0x4a3524, [x, 0.41 + i * 0.68, z + 1 - i * 1.15], [wide - 0.3, 0.06, 0.8], { bevel: 0 });
      if (stage === 'semi') for (let u = 0; u < 16; u++) k.add('cloth', u % 3 ? 0x4f8a3f : 0x7aa84a, new T.ConeGeometry(0.1, 0.3 + 0.14 * chance(u, i), 5).translate(x - wide / 2 + 0.4 + (u * (wide - 0.8)) / 15, 0.56 + i * 0.68, z + 1 - i * 1.15 + (chance(u, 7) - 0.5) * 0.5));
    }
  },
  orePile(k, { x, z, stage }) {
    const n = later(stage, 18, 42, 60);
    for (let i = 0; i < n; i++) { const a = chance(i, 11) * 6.28, r = 1.9 * Math.sqrt(chance(i, 12)), s = 0.16 + 0.26 * chance(i, 13); k.add('rock', [0x7a4a30, 0x6a5a52, 0x9a5a38][i % 3]!, new T.IcosahedronGeometry(s, 0).rotateY(i).translate(x + r * Math.cos(a), 0.08 + Math.max(0, 1.2 - r * 0.62) * chance(i, 14) * 1.3, z + r * 0.7 * Math.sin(a))); }
    if (stage !== 'grounds') { k.girder('paint', 0xc9581c, [x + 2.5, 0, z], [x + 0.4, 2.7, z], 0.3, 0.34); k.box('steel', DARK, [x + 2.5, 0.3, z], [0.7, 0.6, 0.8]); }
  },
  barrel(k, { x, z, w, stage }) {
    const long = Math.min(5.4, w); bearers(k, x, z, long, 1.3);
    k.rod('steel', stage === 'grounds' ? 0x8c6b52 : 0x5b6570, [x - long / 2, 0.62, z], [x + long / 2, 0.62, z], 0.42, 0.24, 26);
    for (let i = 0; i < 4; i++) k.rod('steel', DARK, [x - long / 2 + 0.4 + i * 0.6, 0.62, z], [x - long / 2 + 0.55 + i * 0.6, 0.62, z], 0.47 - i * 0.018, 0.47 - i * 0.018, 26);
  },
  trees(k, { x, z, w, stage }) {
    const n = later(stage, 2, 4, 6);
    for (let i = 0; i < n; i++) {
      const px = x + ((i % 3) - 1) * Math.min(1.5, w / 3), pz = z - Math.floor(i / 3) * 1.6, h = 1.5 + 0.9 * chance(i, 3);
      k.rod('canvas', 0x8a6b45, [px, 0, pz], [px, 0.5, pz], 0.34, 0.42, 14); k.rod('concrete', 0x5c4630, [px, 0.5, pz], [px, h, pz], 0.05, 0.03, 7);
      for (let j = 0; j < 5; j++) k.add('cloth', j % 2 ? 0x4f7f42 : 0x6a9a4c, new T.IcosahedronGeometry(0.34 + 0.12 * chance(i, j), 1).translate(px + (chance(i, j + 4) - 0.5) * 0.6, h + 0.1 + j * 0.16, pz + (chance(i, j + 8) - 0.5) * 0.5));
    }
  },
  globe(k, { x, z, stage }) {
    k.rod('concrete', 0xb4aea2, [x, 0, z], [x, 0.7, z], 0.9, 0.7, 24);
    if (stage === 'grounds') return;
    k.add('steel', BRASS, new T.IcosahedronGeometry(1.05, 1).translate(x, 1.72, z)); for (const a of [0, 0.9]) k.add('steel', BRASS, new T.TorusGeometry(1.35, 0.045, 7, 40).rotateX(Math.PI / 2 - 0.4).rotateY(a).translate(x, 1.72, z));
    if (stage === 'semi') k.box('panel', 0x2f7f7a, [x, 0.72, z], [1.3, 0.06, 1.3], { bevel: 0.01 });
  },
};

/** The living crystals of the ground: they were there before the site. */
function crystals(k: Kit, { room: { length: L, depth: D }, middle }: SitePlan) {
  k.part('crystals', () => {
    for (let i = 0; i < 46; i++) {
      const off = (i % 2 ? 1 : -1) * (1.5 + (i >> 1) * 0.86), x = middle + off, h = 3 + 8.5 * chance(i, 51) * (1 - Math.min(0.6, Math.abs(off) / 40)), r = 0.35 + h * 0.075, lean = (chance(i, 52) - 0.5) * 0.7;
      if (x < 0.8 || x > L - 0.8) continue;
      k.add('gauge', new T.Color(i % 3 ? 0x2fb9b0 : 0x6fe3d6).multiplyScalar(0.32 + 0.3 * chance(i, 53)), new T.CylinderGeometry(r * 0.55, r, h, 6).translate(0, h / 2, 0).rotateZ(-lean).rotateX(-0.12).translate(x, -0.2, -D - 0.8 - 1.1 * chance(i, 54)));
      k.add('gauge', new T.Color(0x8ff3e6).multiplyScalar(0.5), new T.ConeGeometry(r * 0.55, r * 1.5, 6).translate(0, h + r * 0.75, 0).rotateZ(-lean).rotateX(-0.12).translate(x, -0.2, -D - 0.8 - 1.1 * chance(i, 54)));
    }
    // Their roots shine in the cut ground.
    for (let i = 0; i < 22; i++) { const x = 1 + ((L - 2) * (i + chance(i, 56))) / 22; k.hose('gauge', new T.Color(0x3fd8ca).multiplyScalar(0.9), [[x, -1.75, 0.03], [x + 0.35, -2 - 0.3 * chance(i, 57), 0.05], [x + 0.2 + chance(i, 58), -2.7 - 0.6 * chance(i, 59), 0.03]] as V3[], 0.035, 8, 5); }
  });
}

/** Draws the own things of this yard, on the left and on the right of the building in turn. */
export function extras(k: Kit, plan: SitePlan, stage: SiteStage, colour: number) {
  const { room: { length: L, depth: D }, middle, half, look } = plan, left = { a: 0.9, b: middle - half - 0.7 }, right = { a: middle + half + 0.7, b: L - 0.9 }, rows = { left: 0, right: 0 }, rails = look.extra.includes('rails');
  if (look.extra.includes('crystals')) crystals(k, plan);
  for (const [i, e] of look.extra.entries()) {
    if (e === 'crystals' || e === 'sea' || e === 'bulbs' || e === 'net') continue;
    const name = i % 2 ? 'right' : 'left', { a, b } = name === 'left' ? left : right, z = -(rails ? 10.8 : 9.9) - rows[name] * 4;
    if (e !== 'rails') { rows[name]++; if (b - a < 2 || -z + 2.4 > D) continue; }
    k.part(e === 'rails' ? 'rails' : 'own parts', () => draw[e](k, { x: (a + b) / 2, z, w: b - a, d: 4, stage, plan, colour, side: name === 'left' ? -1 : 1 }));
  }
}

/** The machines of the building under their covers, each at a free place behind the cut. A cover that
 * finds none stays away: no post ever goes through a cloth. */
export function machineCovers(k: Kit, plan: SitePlan, boxes: readonly T.Box3[]) {
  const { middle, half, look, room: { depth: D } } = plan, taken: T.Box3[] = [];
  let placed = 0;
  look.covers.forEach(([at, shape, wide, deep, high], n) => {
    const x0 = middle - half + at * half * 2;
    for (const shift of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.7, -2.7, 3.4, -3.4, 4.2, -4.2]) for (let z = YARD.face - 0.4 - deep / 2; z > -D + deep; z -= 0.45) {
      const x = x0 + shift, box = new T.Box3(new T.Vector3(x - wide * 0.58, DECK + 0.05, z - deep * 0.58), new T.Vector3(x + wide * 0.58, DECK + 0.1 + high * 1.03, z + deep * 0.58));
      if (box.min.x < middle - half || box.max.x > middle + half || z < YARD.face - 7 || [...boxes, ...taken].some((b) => b.max.y > DECK + 0.06 && b.intersectsBox(box))) continue;
      taken.push(box.expandByScalar(0.15)); placed++;
      k.part('cover', () => { k.box('concrete', WOOD, [x, DECK + 0.06, z], [wide * 0.9, 0.1, deep * 0.9], { bevel: 0.01 }); cover(k, shape, [x, DECK + 0.05, z], wide, deep, high, n + plan.goods); });
      return;
    }
  });
  return placed;
}
