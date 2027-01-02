/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** The yard of a site: each stretch with what is made there, the goods of the works, the scaffolds
 * and the lamps. Where hands and feet go is in `spots`, which the crew reads too. */
import * as T from 'three';
import type { ResourceId } from '@atg/shared';
import { LOADS, type SiteGood, type SiteStage } from '../../../interior/site';
import { Kit, type V3 } from './kit';
import { hue, lamp, pallet, stand } from './machines';
import type { Matter } from './matter';
import { cover } from './siteCovers';
import { cage, PIT_FLOOR, shuttered } from './siteGround';
import { mixerFrame, diggerAt } from './siteMachines';
import { DIG, LIFT_HEIGHT, PIT, YARD, type Block, type SitePlan } from './sitePlan';
import { STAND_TOP } from './storeCrew';
import { chance } from './water';

/** Boards of a table, a bench and a rail, where flat hands lie. */
export const TABLE_TOP = 0.95, RAIL = 1.06;
/** Height of the barge of a yard at sea. */
export const BARGE = -0.62;
export const pitFloor = (b: Block) => (b.pit === 'sea' ? BARGE : PIT_FLOOR);
/** Points of each stretch where somebody stands or something is fixed, in metres. */
export const spots = {
  duty: (b: Block) => ({ x: b.from + 3.78, y: 3.05, z: -1.95 }),
  survey: (b: Block) => ({ x: b.from + 1.2, z: -2.8 }),
  table: (b: Block) => ({ x: b.from + 1.35, z: -3, wide: 1.9, deep: 0.95 }),
  weld: (b: Block) => ({ x: b.from + 1.15, z: -2.3 }),
  pump: (b: Block) => ({ x: b.from + 1.25, z: -2.05 }),
  stands: (b: Block) => [{ x: b.from + 0.85, z: -3.35 }, { x: b.to - 0.85, z: -3.35 }] as const,
  /** The two workers of a pit: at the fresh concrete, and at the bench. */
  pour: (b: Block) => ({ x: b.from + 1.25, z: -0.85 }),
  bench: (b: Block) => ({ x: b.to - 1.25, z: -2.2, wide: 1.5, deep: 0.6 }),
};
/** First post of a scaffold and the distance between two of them. */
export const bayOf = (wide: number) => { const n = Math.max(2, Math.round(wide / 2.1)); return { n, pitch: wide / n }; };

const WOOD = 0x9b7748, PALE = 0xb4aea2, PIPE = 0x4d6f7c;

/** The little office of the site, its board, and the one lamp that burns while the works wait. */
function hut(k: Kit, b: Block, colour: number) {
  const x = b.from + 1.75, z = -3.4;
  k.part('hut', () => {
    for (const s of [-1.35, 1.35]) k.box('concrete', 0x8f8a80, [x + s, 0.09, z], [0.3, 0.18, 1.7]);
    k.box('panel', 0xd9d4c5, [x, 1.38, z], [3.2, 2.4, 1.85], { bevel: 0.05 });
    k.box('paint', colour, [x, 0.42, z + 0.94], [3.22, 0.42, 0.03], { bevel: 0 });
    k.box('steel', DARK, [x, 2.64, z], [3.4, 0.12, 2.05]);
    k.box('shade', 0x1c242b, [x - 0.72, 1.62, z + 0.935], [1.2, 0.8, 0.03], { bevel: 0 });
    lamp(k, hue.warm, 1.5, [x - 0.72, 1.62, z + 0.955], [1.08, 0.68, 0.01]);
    k.box('steel', hue.steel, [x - 0.72, 1.62, z + 0.965], [0.04, 0.7, 0.01], { bevel: 0 });
    k.box('paint', 0x5c676f, [x + 0.95, 1.25, z + 0.945], [0.84, 2.06, 0.04], { bevel: 0.01 });
    k.box('steel', 0xb9bec1, [x + 0.66, 1.25, z + 0.985], [0.05, 0.16, 0.04]);
    k.box('steel', DARK, [x + 0.95, 0.1, z + 1.12], [0.95, 0.1, 0.32]);
    lamp(k, hue.warm, 4, [x + 0.95, 2.42, z + 0.96], [0.3, 0.08, 0.06]);
    k.rod('steel', hue.steel, [x - 1.35, 2.7, z - 0.5], [x - 1.35, 3.7, z - 0.5], 0.025, 0.014, 6);
  });
  const { x: px, y, z: pz } = spots.duty(b);
  k.part('duty lamp', () => {
    k.rod('steel', 0x363c42, [px, 0, pz], [px, y + 0.1, pz], 0.045, 0.035, 8);
    k.box('concrete', 0x8f8a80, [px, 0.08, pz], [0.34, 0.16, 0.34]);
    k.rod('steel', 0x363c42, [px, y + 0.08, pz], [px - 0.32, y + 0.2, pz + 0.1], 0.025, 0.025, 6);
    k.rod('paint', 0x3d464d, [px - 0.32, y + 0.05, pz + 0.1], [px - 0.32, y + 0.24, pz + 0.1], 0.19, 0.06, 14);
    lamp(k, hue.warm, 9, [px - 0.32, y + 0.03, pz + 0.1], [0.18, 0.04, 0.18], 'standby');
  });
}
const DARK = 0x2c3238;
/** Level on its three legs. */
function survey(k: Kit, b: Block, stage: SiteStage) {
  const { x, z } = spots.survey(b);
  k.part('survey', () => {
    for (const a of [Math.PI * 1.5, Math.PI * 0.08, Math.PI * 0.92]) k.rod('concrete', 0xc9a24c, [x + 0.4 * Math.cos(a), 0, z - 0.06 + 0.4 * Math.sin(a)], [x + 0.05 * Math.cos(a), 1.18, z - 0.06 + 0.05 * Math.sin(a)], 0.018, 0.018, 7);
    k.box('steel', DARK, [x, 1.2, z - 0.06], [0.2, 0.04, 0.2]);
    k.box('paint', 0xd9c23a, [x, 1.33, z - 0.06], [0.16, 0.22, 0.16]);
    k.rod('shade', 0x1b2228, [x, 1.36, z - 0.3], [x, 1.36, z + 0.1], 0.045, 0.035, 12);
    // What is measured: stakes and cord, then a staff, then a level line on a post.
    const far = b.to - 0.45;
    if (stage === 'grounds') for (let i = 0; i < 3; i++) { k.box('concrete', WOOD, [b.from + 0.3 + i * 0.95, 0.36, -4.05], [0.06, 0.78, 0.06], { bevel: 0.006 }); if (i) k.sag('cloth', 0xe0651c, [b.from + 0.3 + (i - 1) * 0.95, 0.66, -4.05], [b.from + 0.3 + i * 0.95, 0.66, -4.05], 0.02, 0.012); }
    else { k.box('paint', 0xe9e2cc, [far, 1.15, -4], [0.12, 2.3, 0.04], { bevel: 0 }); for (let i = 0; i < 8; i++) k.box('paint', i % 2 ? 0xc33a26 : 0x1f2429, [far, 0.3 + i * 0.26, -3.978], [0.12, 0.13, 0.008], { bevel: 0 }); }
    k.box('paint', 0xd59a1f, [b.from + 0.35, 0.2, -3.4], [0.5, 0.34, 0.32], { bevel: 0.03 });
  });
}
/** Two trestles, a board, and the plan of this building in white lines. */
function table(k: Kit, b: Block, plan: SitePlan, colour: number) {
  const { x, z, wide, deep } = spots.table(b);
  k.part('plan table', () => {
    for (const s of [-0.7, 0.7]) for (const w of [-0.34, 0.34]) k.rod('concrete', WOOD, [x + s - 0.12, 0, z + w], [x + s + 0.04, TABLE_TOP - 0.06, z + w * 0.7], 0.025, 0.025, 6);
    k.box('concrete', 0xb48f5a, [x, TABLE_TOP - 0.03, z], [wide, 0.045, deep], { bevel: 0.008 });
    k.box('cloth', 0x27506e, [x, TABLE_TOP - 0.004, z], [wide - 0.14, 0.006, deep - 0.1], { bevel: 0 });
    // The outline on the sheet is the one of the real building.
    const s = (wide - 0.3) / (plan.half * 2), line = (u: number, v: number, w: number, d: number) => k.box('cloth', 0xe2eef4, [x + u, TABLE_TOP + 0.001, z + v], [w, 0.004, d], { bevel: 0 });
    line(0, 0.3, wide - 0.3, 0.012); line(0, -0.34, wide - 0.3, 0.012); for (const e of [-1, 1]) line((e * (wide - 0.3)) / 2, -0.02, 0.012, 0.64);
    for (const d of plan.scaffolds) line((((d.from + d.to) / 2 - plan.middle) * s), 0.2, (d.to - d.from) * s, 0.03);
    for (const c of plan.look.covers) line((c[0] - 0.5) * (wide - 0.3), -0.1, c[2] * s, c[3] * s * 0.7);
    k.rod('paint', 0xe9e2cc, [x - 0.8, TABLE_TOP + 0.03, z - 0.38], [x - 0.1, TABLE_TOP + 0.03, z - 0.4], 0.028, 0.028, 8);
    k.rod('paint', colour, [x + 0.78, TABLE_TOP, z - 0.32], [x + 0.78, TABLE_TOP + 0.16, z - 0.32], 0.05, 0.04, 10);
  });
}
/** A joint of the frame on low blocks, and the steel that waits for the torch. */
function welding(k: Kit, b: Block, stage: SiteStage) {
  const { x, z } = spots.weld(b), y = 0.12;
  k.part('welding', () => {
    for (const s of [-0.7, 0.7]) k.box('concrete', WOOD, [x + s, y / 2, z - 0.86], [0.16, y, 0.5], { bevel: 0.01 });
    if (stage === 'grounds') for (let i = 0; i < 6; i++) k.rod('steel', 0x8a4a2e, [x - 0.95, y + 0.04, z - 0.72 - i * 0.07], [x + 0.95, y + 0.04, z - 0.72 - i * 0.07], 0.018, 0.018, 6);
    else { k.box('paint', 0x9c4a35, [x, y + 0.04, z - 0.86], [1.9, 0.06, 0.24]); k.box('paint', 0x9c4a35, [x, y + 0.26, z - 1.02], [0.24, 0.4, 0.05]); if (stage === 'semi') k.box('panel', 0xd4cfc0, [x, y + 0.7, z - 1.4], [1.5, 1.1, 0.08], { rot: [-0.24, 0, 0], bevel: 0.02 }); }
    // The set of the torch.
    k.box('paint', 0x2f6f8c, [x + 1.5, 0.42, -3.7], [0.5, 0.7, 0.5], { bevel: 0.05 }); k.rod('steel', hue.steel, [x + 1.3, 0.8, -3.7], [x + 1.7, 0.8, -3.7], 0.02, 0.02, 6);
    k.hose('rubber', 0x1c1e20, [[x + 1.24, 0.35, -3.7], [x + 0.95, 0.04, -3.75], [x + 0.4, 0.03, -3.85], [x - 0.4, 0.03, -3.8]], 0.018);
    for (let i = 0; i < 5; i++) k.rod('steel', hue.steel, [b.to - 0.95 + (i % 3) * 0.13, 0.12 + (i > 2 ? 0.11 : 0), -4.1], [b.to - 0.95 + (i % 3) * 0.13, 0.12 + (i > 2 ? 0.11 : 0), -2.5], 0.05, 0.05, 8);
    for (const w of [-3.9, -2.8]) k.box('concrete', WOOD, [b.to - 0.8, 0.035, w], [0.7, 0.07, 0.1], { bevel: 0.006 });
  });
}
/** Pump of the stage: it empties the pits, then feeds the concrete, then tries the pipes. */
function pump(k: Kit, b: Block, stage: SiteStage) {
  const { x, z } = spots.pump(b), c = stage === 'grounds' ? 0x2f6f8c : stage === 'structure' ? 0xc9581c : 0x3f7f5a, w = z - 0.46;
  k.part('pump', () => {
    k.box('steel', DARK, [b.from + 1.7, 0.1, -3.5], [2.9, 0.16, 1.1]);
    k.rod('paint', c, [b.from + 0.75, 0.66, -3.5], [b.from + 1.7, 0.66, -3.5], 0.42, 0.42, 20);
    for (let i = 0; i < 6; i++) k.rod('steel', DARK, [b.from + 0.85 + i * 0.13, 0.66, -3.5], [b.from + 0.9 + i * 0.13, 0.66, -3.5], 0.45, 0.45, 20);
    k.rod('steel', hue.steel, [b.from + 2.15, 0.2, -3.5], [b.from + 2.15, 1.1, -3.5], 0.34, 0.26, 16);
    k.box('machine', 0x5d666c, [b.from + 2.8, 0.62, -3.5], [0.55, 0.9, 0.7]);
    lamp(k, 0x6dffb0, 4, [b.from + 2.8, 0.88, -3.14], [0.08, 0.06, 0.02]);
    // The valve stands on its own pipe, in front of the worker.
    k.rod('paint', PIPE, [x, 0.07, w], [x, 0.9, w], 0.05, 0.05, 10); k.rod('steel', hue.steel, [x, 0.9, w], [x, 1.018, w], 0.02, 0.02, 8);
    k.rod('paint', PIPE, [b.from + 0.2, 0.1, w - 0.05], [b.to - 0.2, 0.1, w - 0.05], 0.07, 0.07, 10);
    k.rod('paint', PIPE, [x, 0.1, w], [x, 0.1, -3], 0.06, 0.06, 10); k.rod('paint', PIPE, [x, 0.1, -3], [x, 0.4, -3.2], 0.06, 0.06, 10);
    if (stage === 'structure') for (let i = 0; i < 2; i++) k.hose('rubber', 0x26282a, [[b.from + 2.15, 1.05, -3.5], [b.from + 2.5, 1.7, -3.75], [b.from + 3, 1.2, -4.05], [b.from + 3.05, 0.1, -4.15]], 0.07);
    if (stage === 'semi') for (let i = 0; i < 3; i++) { k.rod('steel', 0x8d9296, [b.from + 0.5 + i * 0.3, 0, -4.2], [b.from + 0.5 + i * 0.3, 1.5, -4.2], 0.05, 0.05, 10); k.rod('paint', 0xe9e2cc, [b.from + 0.5 + i * 0.3, 1.5, -4.2], [b.from + 0.5 + i * 0.3, 1.56, -4.2], 0.11, 0.11, 14); }
  });
}
function carriers(k: Kit, b: Block, stage: SiteStage) {
  const [p, q] = spots.stands(b), mid = (p.x + q.x) / 2;
  k.part('case stand', () => { for (const s of [p, q]) k.at([s.x, 0, s.z], 0, (h) => stand(h, STAND_TOP)); });
  k.part('small stores', () => {
    k.at([mid, 0, -3.75], 0, (h) => pallet(h, 1.6, 0.9));
    for (let i = 0; i < (stage === 'grounds' ? 3 : stage === 'structure' ? 5 : 4); i++) k.box('paint', [0x8c6a34, 0x5d6a6c, 0x8c4a2a][i % 3]!, [mid - 0.5 + (i % 3) * 0.5, 0.34 + (i > 2 ? 0.38 : 0), -3.75], [0.44, 0.36, 0.6], { bevel: 0.02 });
    if (stage === 'semi') { for (const s of [-0.16, 0.16]) k.rod('concrete', WOOD, [q.x - 0.9, 0.62, -3.9 + s * 2.4], [q.x - 0.9, 0.62 + 0.001, -3.9 + s * 2.4 + 0.06], 0.6, 0.6, 22); k.rod('rubber', 0x1f2224, [q.x - 0.9, 0.62, -4.2], [q.x - 0.9, 0.62, -3.6], 0.42, 0.42, 20); }
  });
}
function digging(k: Kit, b: Block, stage: SiteStage, colour: number, soil: number) {
  const x = b.from + DIG.heap;
  k.part(stage === 'semi' ? 'trailer' : 'digging', () => {
    if (stage === 'grounds') for (let i = 0; i < 26; i++) { const a = chance(i, 21) * Math.PI * 2, d = 0.72 * Math.sqrt(chance(i, 22)), r = 0.22 + 0.3 * (1 - d); k.add('rubber', i % 3 ? soil : 0x5d4430, new T.IcosahedronGeometry(r, 0).rotateY(i).scale(1.2, 0.9, 1.1).translate(x + d * Math.cos(a), 0.16 + (0.75 - d) * 0.55, DIG.z - 0.35 + d * Math.sin(a) * 0.9)); }
    if (stage === 'structure') {
      mixerFrame(k, diggerAt(b), colour);
      for (let i = 0; i < 9; i++) k.box('canvas', 0xcfc7b4, [x - 0.4 + (i % 3) * 0.42, 0.13 + Math.floor(i / 3) * 0.2, -3.2], [0.4, 0.19, 0.62], { bevel: 0.05 });
      // The trench is closed: only the two ends of its pipe come out.
      for (const u of DIG.hole) k.rod('paint', PIPE, [b.from + u, 0, -2.6], [b.from + u, 0.55, -2.6], 0.09, 0.09, 12);
    }
    if (stage === 'semi') {
      const at = b.from + 3.6;
      k.box('steel', DARK, [at, 0.66, -3], [5.2, 0.18, 1.5]); for (const s of [-1.9, -1.1, 1.5]) for (const w of [-0.6, 0.6]) k.rod('rubber', 0x1e2022, [at + s, 0.34, -3 + w - 0.13], [at + s, 0.34, -3 + w + 0.13], 0.34, 0.34, 18);
      k.rod('steel', hue.steel, [at + 2.6, 0.6, -3], [at + 3.5, 0.4, -3], 0.06, 0.05, 8); k.rod('steel', hue.steel, [at + 3.3, 0, -3], [at + 3.3, 0.44, -3], 0.04, 0.04, 8);
    }
  });
  if (stage === 'semi') k.part('cover', () => cover(k, 'block', [b.from + 3.5, 0.76, -3], 3.6, 1.2, 1.4, 7));
}

/** What is made in a pit at each stage. It keeps to the back half, and leaves the two workers their ground. */
function pit(k: Kit, b: Block, stage: SiteStage) {
  const y = pitFloor(b), kind = b.pit!, w = b.to - b.from, n = Math.max(2, Math.round((w - 0.6) / 2)), z = -3.3, at = (i: number) => b.from + 0.3 + ((i + 0.5) * (w - 0.6)) / n, first = stage === 'grounds', half = stage === 'structure';
  // Under the fresh concrete somebody rakes: nothing else rises there.
  const free = (x: number, r: number) => !first || x - r > spots.pour(b).x + 0.75;
  const { x: bx, z: bz, wide, deep } = spots.bench(b);
  k.part('pit bench', () => {
    for (const s of [-0.6, 0.6]) for (const d of [-0.2, 0.2]) k.box('concrete', WOOD, [bx + s, y + 0.46, bz - 0.1 + d], [0.07, 0.92, 0.07], { bevel: 0.006 });
    k.box('concrete', 0xb48f5a, [bx, y + TABLE_TOP - 0.025, bz - 0.1], [wide, 0.05, deep], { bevel: 0.008 });
    k.box('steel', hue.steel, [bx - 0.5, y + TABLE_TOP + 0.05, bz - 0.24], [0.34, 0.1, 0.12]); k.box('paint', 0xc9581c, [bx + 0.52, y + TABLE_TOP + 0.07, bz - 0.22], [0.26, 0.14, 0.18]);
  });
  if (first && kind !== 'sea') k.part('fresh concrete', () => shuttered(k, spots.pour(b).x, y, -3.6, 1.25, 0.78, 0.25));
  k.part('pit', () => {
    // Boards hold the earth behind.
    if (kind !== 'sea') for (let u = 0.15; u < w; u += 0.5) k.box(half || stage === 'semi' ? 'concrete' : 'steel', first ? 0x6b5a4a : PALE, [b.from + u, y + PIT.deep / 2 - 0.1, PIT.back + 0.05], [0.46, PIT.deep - 0.2, 0.08], { bevel: 0.01 });
    if (kind === 'pads' || kind === 'cellar') {
      for (let i = 0; i < n; i++) {
        const x = at(i);
        if (first) { if (free(x, 0.6)) { shuttered(k, x, y, z, 0.9, 0.8, 0.42, i % 2 === 0); cage(k, x, y + 0.4, z, 0.6, 0.5, 1.7); } continue; }
        k.box('concrete', PALE, [x, y + 0.2, z], [0.95, 0.4, 0.85], { bevel: 0.03 });
        if (kind === 'pads') { k.box('concrete', PALE, [x, y + 1.05, z], [0.6, 1.35, 0.55], { bevel: 0.03 }); if (stage === 'semi') k.box('paint', 0x9c4a35, [x, y + 2.05, z], [0.24, 0.7, 0.24]); else cage(k, x, y + 1.7, z, 0.4, 0.4, 0.8); }
        else if (half) for (const s of [-0.3, 0.3]) for (const d of [-0.25, 0.25]) k.rod('steel', hue.steel, [x + s, y + 0.4, z + d], [x + s, y + 0.62, z + d], 0.03, 0.03, 8);
      }
      if (kind === 'cellar' && half) k.box('steel', DARK, [b.from + w / 2, y + 0.68, z], [w - 1.2, 0.12, 0.9]);
    } else if (kind === 'rounds') {
      for (let i = 0; i < n; i++) {
        const x = at(i), r = Math.min(0.62, (w / n) * 0.36);
        if (first) { if (free(x, r)) { k.rod('concrete', 0xa8834f, [x, y, z], [x, y + 0.36, z], r + 0.06, r + 0.06, 24); k.rod('concrete', 0x8b8881, [x, y + 0.05, z], [x, y + 0.37, z], r, r, 24); cage(k, x, y + 0.36, z, r * 1.5, r * 1.5, 1.5, true); } continue; }
        k.rod('concrete', PALE, [x, y, z], [x, y + (half ? 0.8 + 0.5 * (i % 2) : 1.35), z], r, r, 28);
        if (stage === 'semi') k.add('steel', hue.steel, new T.TorusGeometry(r * 0.86, 0.05, 8, 30).rotateX(Math.PI / 2).translate(x, y + 1.4, z)); else cage(k, x, y + 0.8 + 0.5 * (i % 2), z, r * 1.4, r * 1.4, 0.7, true);
      }
    } else if (kind === 'tank') {
      for (let i = 0; i < n; i++) if (free(at(i), 0.2)) { k.box('concrete', PALE, [at(i), y + 0.25, z], [0.3, 0.5, 1.2]); if (first) cage(k, at(i), y + 0.5, z, 0.2, 1, 0.9); }
      if (!first) { const r = 0.55; k.rod(half ? 'steel' : 'paint', half ? 0x8c6b52 : 0x4d8276, [b.from + 0.7, y + 0.95, z], [b.to - 0.7, y + 0.95, z], r, r, 26); for (let i = 0; i < 4; i++) k.rod('steel', DARK, [b.from + 1 + i * ((w - 2) / 3), y + 0.95, z], [b.from + 1.08 + i * ((w - 2) / 3), y + 0.95, z], r + 0.03, r + 0.03, 26); k.rod('steel', hue.steel, [b.from + w / 2, y + 1.4, z], [b.from + w / 2, y + 2.2, z], 0.16, 0.16, 14); }
    } else if (kind === 'flame') {
      // The deflector: a ramp in the middle of the trench that parts the blast.
      const m = b.from + w * 0.6, steps = first ? 2 : 5;
      for (let i = 0; i < steps; i++) k.box(stage === 'semi' ? 'tiles' : 'concrete', stage === 'semi' ? 0x5a4c44 : PALE, [m, y + 0.13 + i * 0.26, z], [3.2 - i * 0.56, 0.26, 1.4], { bevel: 0.03 });
      if (first) cage(k, m, y + 0.52, z, 2, 0.9, 1); else for (const s of [-1, 1]) k.rod('paint', PIPE, [m + s * 2, y + 0.2, z - 0.5], [m + s * 2, y + 2.4, z - 0.5], 0.1, 0.1, 12);
    } else if (kind === 'shaft') {
      const m = b.from + w * 0.62, r = 1.05, deepest = 3;
      for (let i = 0; i < (first ? 2 : deepest); i++) k.add('steel', i % 2 ? 0x7b5a3a : hue.steel, new T.TorusGeometry(r, 0.09, 8, 28).rotateX(Math.PI / 2).translate(m, y + 0.1 + i * 0.75, z));
      k.rod('shade', 0x0b0d10, [m, y - 0.02, z], [m, y + 0.03, z], r - 0.05, r - 0.05, 28);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.rod('concrete', WOOD, [m + r * Math.cos(a), y, z + 0.8 * r * Math.sin(a)], [m + r * Math.cos(a), y + (first ? 1 : 1.75), z + 0.8 * r * Math.sin(a)], 0.05, 0.05, 7); }
      // The mouth of a gallery in the wall of the pit, on its timber sets.
      const g = b.from + (first ? w * 0.34 : 1.5); k.box('shade', 0x0b0d10, [g, y + 0.68, PIT.back + 0.11], [1.2, 1.32, 0.04], { bevel: 0 }); for (const s of [-0.66, 0.66]) k.box('concrete', WOOD, [g + s, y + 0.7, PIT.back + 0.17], [0.14, 1.4, 0.16], { bevel: 0.01 }); k.box('concrete', WOOD, [g, y + 1.46, PIT.back + 0.17], [1.62, 0.16, 0.16], { bevel: 0.01 }); lamp(k, hue.warm, 3, [g + 0.4, y + 1.24, PIT.back + 0.15], [0.12, 0.08, 0.05]);
      for (let i = 0; i < 9; i++) k.add('rock', i % 2 ? 0x77706a : 0x7a4a30, new T.IcosahedronGeometry(0.14 + 0.12 * chance(i, 5), 0).translate(b.to - 0.5 + 0.2 * chance(i, 6), y + 0.1 + 0.05 * i, z - 0.5 + chance(i, 7) * 0.8));
    } else if (kind === 'steps') {
      const s = first ? 2 : 5, from = b.from + (first ? 2.3 : 0.4), wideS = b.to - 0.75 - from;
      for (let i = 0; i < s; i++) k.box('concrete', stage === 'semi' ? 0xc4bdad : PALE, [from + wideS / 2, y + 0.15 + i * 0.3, -3.25 - i * 0.12], [wideS, 0.3, 1.1 - i * 0.24 + 0.24], { bevel: 0.02 });
      if (first) cage(k, from + wideS / 2, y + 0.6, -3.5, wideS - 0.6, 0.5, 0.9); if (stage === 'semi') k.box('paint', 0x2f6f8c, [from + wideS / 2, y + 1.52, -3.87], [wideS, 0.02, 0.16], { bevel: 0 });
    } else if (kind === 'pipes') {
      for (let i = 0; i < (first ? 1 : half ? 3 : 4); i++) { const a = first ? b.from + 2.3 : b.from + 0.25; k.rod('paint', [PIPE, 0xb0672c, 0x8d9296, 0x4d8276][i]!, [a, y + 0.4 + i * 0.36, -3.7 + 0.1 * i], [b.to - 0.7, y + 0.4 + i * 0.36, -3.7 + 0.1 * i], 0.14 - i * 0.015, 0.14 - i * 0.015, 14); }
      for (let i = 0; i < n + 1; i++) { const x = b.from + (first ? 2.4 : 0.5) + (i * (w - (first ? 3.3 : 1.4))) / n; k.rod('steel', DARK, [x, y, -3.95], [x, y + (first ? 0.7 : 1.75), -3.95], 0.04, 0.04, 8); }
    } else if (kind === 'cable') {
      for (let i = 0; i < 3; i++) { const h = y + 0.5 + i * 0.42, a = b.from + (first ? 2.2 : 0.3); k.box('steel', hue.steel, [(a + b.to - 0.7) / 2, h, -3.8], [b.to - 0.7 - a, 0.05, 0.42]); if (first && i) continue; for (let c = 0; c < (half ? 3 : 5) && !first; c++) k.sag('rubber', [0x1c1e20, 0xb0672c, 0x2f6f8c, 0x1c1e20, 0x8a2f22][c]!, [a, h + 0.07, -3.95 + c * 0.075], [b.to - 0.7, h + 0.07, -3.95 + c * 0.075], 0.012, 0.03); }
      for (let i = 0; i <= n; i++) k.box('steel', DARK, [b.from + (first ? 2.3 : 0.4) + (i * (w - (first ? 3.1 : 1.2))) / n, y + 0.8, -4.04], [0.07, 1.6, 0.07]);
    }
  });
  if (kind === 'sea') k.part('barge', () => {
    k.box('paint', 0x7a3a28, [b.from + w / 2, BARGE - 0.4, -1.25], [w - 0.3, 0.8, 2.2], { bevel: 0.08 }); k.box('concrete', WOOD, [b.from + w / 2, BARGE - 0.02, -1.25], [w - 0.5, 0.04, 2], { bevel: 0 });
    for (let i = 0; i < n + 1; i++) { const x = b.from + 0.6 + (i * (w - 1.2)) / n; k.rod(first ? 'steel' : 'concrete', first ? 0x6d5140 : PALE, [x, -3, -3.4], [x, first ? 0.2 + 0.7 * chance(i, 9) : -0.05, -3.4], 0.2, 0.2, 16); }
    if (!first) k.box(half ? 'paint' : 'concrete', half ? 0x9c4a35 : PALE, [b.from + w / 2, 0.1, -3.4], [w - 0.7, 0.3, 0.9]);
  });
  if (stage === 'semi' && kind === 'cellar') k.part('cover', () => { cover(k, 'block', [b.from + 1.7, y + 0.42, z], 1.9, 0.95, 1.35, 1); cover(k, 'tank', [b.to - 1.5, y + 0.42, z - 0.05], 1.2, 1, 1.5, 2); });
}
/** The water round a barge: the only thing of a site that is not solid. */
export function seaKit(b: Block) { const k = new Kit(); k.part('water', () => k.box('glass', 0x2f6b78, [(b.from + b.to) / 2, -1.2, PIT.back / 2], [b.to - b.from - 0.02, 0.95, -PIT.back - 0.04], { bevel: 0 })); return k; }

/** Posts and cord round a pit. */
function edges(k: Kit, plan: SitePlan) {
  k.part('safety line', () => {
    for (const h of plan.holes) {
      if (h.kind === 'dig') continue;
      const p: V3[] = [[h.from - 0.1, 0, -0.35], [h.from - 0.1, 0, -2.2], [h.from - 0.1, 0, h.back - 0.12], [(h.from + h.to) / 2, 0, h.back - 0.12], [h.to + 0.1, 0, h.back - 0.12], [h.to + 0.1, 0, -2.2], [h.to + 0.1, 0, -0.35]];
      p.forEach(([x, , z], i) => {
        k.rod('steel', 0xc9581c, [x, 0, z], [x, 1.05, z], 0.022, 0.022, 7); k.rod('concrete', 0x8f8a80, [x, 0, z], [x, 0.06, z], 0.1, 0.08, 10);
        const q = p[i + 1]; if (q) for (const y of [0.55, 0.98]) k.sag('cloth', y > 0.9 ? 0xe0651c : 0xe9e2cc, [x, y, z], [q[0], y, q[2]], 0.035, 0.012);
      });
      // A ladder leans in the corner.
      for (const s of [0, 0.36]) k.rod('steel', 0xaeb4b8, [h.to - 0.55 + s, -h.deep, h.back + 0.32], [h.to - 0.55 + s, 0.9, h.back + 0.02], 0.022, 0.022, 7);
      for (let i = 0; i < 9; i++) { const u = i / 9.5, y = -h.deep + 0.2 + u * (h.deep + 0.7); k.rod('steel', 0xaeb4b8, [h.to - 0.55, y, h.back + 0.32 - 0.3 * ((y + h.deep) / (h.deep + 0.9))], [h.to - 0.19, y, h.back + 0.32 - 0.3 * ((y + h.deep) / (h.deep + 0.9))], 0.014, 0.014, 6); }
    }
  });
}
export function blockKit(k: Kit, b: Block, plan: SitePlan, stage: SiteStage, colour: number, soil: number) {
  if (b.kind === 'H') hut(k, b, colour);
  if (b.kind === 'S') survey(k, b, stage);
  if (b.kind === 'T') table(k, b, plan, colour);
  if (b.kind === 'W') welding(k, b, stage);
  if (b.kind === 'U') pump(k, b, stage);
  if (b.kind === 'C') carriers(k, b, stage);
  if (b.kind === 'D') digging(k, b, stage, colour, soil);
  if (b.kind === 'P') pit(k, b, stage);
}

type Load = 'bags' | 'bars' | 'bottles' | 'drums' | 'crate' | 'cases' | 'cells' | 'chest';
/** How each good is delivered, and in which colour. */
const DELIVERED: Partial<Record<ResourceId, readonly [Load, number]>> = {
  ore: ['bags', 0x9a5a38], silicon: ['bags', 0xc9c3b2], carbon: ['bags', 0x3c4146], steel_l: ['bars', 0x8f979c], steel_h: ['bars', 0x4e5a66], hydrogen: ['bottles', 0xb8452e], oxygen: ['bottles', 0x3f7fae], deuterium: ['bottles', 0x6f5aa8], uranium: ['drums', 0xd0b02a], lithium: ['drums', 0xc27a9a], med_1: ['cases', 0xe8e4d8], fuel_cells: ['cells', 0x2f6f8c], gold: ['chest', 0xc99a2e],
};
export const deliveredAs = (id: ResourceId): readonly [Load, number] => DELIVERED[id] ?? (id.startsWith('crystal') ? ['crate', 0x4fc4c0] : ['cases', 0x9aa0a4]);
function loadKit([kind, c]: readonly [Load, number]) {
  const k = new Kit();
  k.part('goods', () => {
    k.box('concrete', WOOD, [0, 0.05, 0], [0.72, 0.09, 0.72], { bevel: 0.01 });
    if (kind === 'bags') { k.box('canvas', c, [0, 0.43, 0], [0.66, 0.66, 0.66], { bevel: 0.14 }); for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) k.rod('cloth', 0xe9e2cc, [x, 0.74, z], [x * 0.7, 0.94, z * 0.7], 0.018, 0.018, 5); }
    if (kind === 'bars') for (let i = 0; i < 12; i++) k.box('steel', c, [-0.24 + (i % 4) * 0.16, 0.18 + Math.floor(i / 4) * 0.16, 0], [0.13, 0.13, 0.76], { bevel: 0.012 });
    if (kind === 'bottles') { for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) { k.rod('paint', c, [x, 0.1, z], [x, 0.92, z], 0.15, 0.15, 14); k.rod('paint', c, [x, 0.92, z], [x, 1.04, z], 0.15, 0.05, 14); k.rod('steel', hue.steel, [x, 1.04, z], [x, 1.12, z], 0.035, 0.035, 8); } k.box('steel', DARK, [0, 0.62, 0], [0.76, 0.06, 0.76], { bevel: 0 }); }
    if (kind === 'drums') for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) { k.rod('paint', c, [x, 0.1, z], [x, 0.7, z], 0.165, 0.165, 16); for (const y of [0.12, 0.4, 0.68]) k.rod('steel', DARK, [x, y - 0.012, z], [x, y + 0.012, z], 0.173, 0.173, 16); }
    if (kind === 'crate') { k.box('concrete', 0xa8834f, [0, 0.26, 0], [0.66, 0.34, 0.66], { bevel: 0.01 }); for (let i = 0; i < 7; i++) k.add('glass', c, new T.ConeGeometry(0.075, 0.3 + 0.2 * chance(i, 2), 6).rotateZ((chance(i, 3) - 0.5) * 0.6).translate((chance(i, 4) - 0.5) * 0.42, 0.55, (chance(i, 5) - 0.5) * 0.42)); }
    if (kind === 'cases') for (let i = 0; i < 4; i++) k.box('paint', c, [i % 2 ? 0.17 : -0.17, 0.26 + (i > 1 ? 0.32 : 0), 0], [0.32, 0.3, 0.62], { bevel: 0.03 });
    if (kind === 'cells') for (let i = 0; i < 6; i++) { k.box('machine', c, [-0.22 + (i % 3) * 0.22, 0.26 + (i > 2 ? 0.34 : 0), 0], [0.2, 0.32, 0.62], { bevel: 0.02 }); k.box('steel', 0xb9bec1, [-0.22 + (i % 3) * 0.22, 0.26 + (i > 2 ? 0.34 : 0), 0.32], [0.12, 0.2, 0.02], { bevel: 0 }); }
    if (kind === 'chest') { k.box('steel', 0x4a5056, [0, 0.3, 0], [0.62, 0.4, 0.46], { bevel: 0.03 }); for (const x of [-0.2, 0.2]) k.box('paint', c, [x, 0.3, 0], [0.06, 0.42, 0.48], { bevel: 0 }); k.box('steel', c, [0, 0.34, 0.24], [0.1, 0.12, 0.03]); }
  });
  return k;
}
/** Middle of one place of a store: four for each good, in two rows. */
export const placeOfLoad = (b: Block, good: number, i: number): [number, number, number] => [b.from + 0.65 + good * 3.5 + i * 0.86, 0.1, -3.15 - (i % 2) * 0.28];
/** The store of the site: a deck, and four painted frames for each good. A full frame has been taken
 * by the works, an empty one is still to come. */
export function goodsDeck(k: Kit, b: Block, goods: readonly SiteGood[]) {
  k.part('goods deck', () => {
    k.box('concrete', 0x9a948a, [(b.from + b.to) / 2, 0.045, -3.3], [b.to - b.from - 0.1, 0.09, 1.6], { bevel: 0.02 });
    goods.forEach(({ resource }, g) => {
      const c = deliveredAs(resource)[1];
      for (let i = 0; i < LOADS; i++) {
        const [x, y, z] = placeOfLoad(b, g, i), r = 0.4;
        for (const s of [-r, r]) { k.box('paint', 0xe9e2cc, [x + s, y - 0.006, z], [0.035, 0.008, r * 2], { bevel: 0 }); k.box('paint', 0xe9e2cc, [x, y - 0.006, z + s], [r * 2, 0.008, 0.035], { bevel: 0 }); }
      }
      // The colour of the good on a post: a store reads without a word.
      const [x] = placeOfLoad(b, g, 0); k.rod('steel', DARK, [x + 1.3, 0.09, -4.02], [x + 1.3, 1.35, -4.02], 0.025, 0.025, 7); k.box('paint', c, [x + 1.3, 1.45, -4], [0.62, 0.34, 0.04], { bevel: 0.01 });
    });
  });
}
export function goodsLoads(m: Matter, root: T.Group, b: Block, goods: readonly SiteGood[]) {
  const all = goods.map(({ resource }, g) => { const kit = loadKit(deliveredAs(resource)); return Array.from({ length: LOADS }, (_, i) => { const o = m.mesh(kit, 'Good ' + resource); o.position.set(...placeOfLoad(b, g, i)); root.add(o); return o; }); });
  /** True when a frame has been filled or emptied. */
  return (now: readonly SiteGood[]) => {
    let changed = false;
    all.forEach((loads, g) => loads.forEach((o, i) => { const full = i < (now[g]?.loads ?? 0); if (o.visible !== full) { o.visible = full; changed = true; } }));
    return changed;
  };
}

/** Scaffolds in front of the frame: posts, braces, boards and rails. In the first stage only their feet
 * are there. */
export function scaffolds(k: Kit, plan: SitePlan, stage: SiteStage) {
  const { front, back } = YARD.scaffold, net = plan.look.extra.includes('net');
  for (const d of plan.scaffolds) {
    const { n, pitch } = bayOf(d.to - d.from), levels = stage === 'grounds' ? 0 : stage === 'structure' ? Math.max(1, d.levels) : d.levels, top = levels * LIFT_HEIGHT;
    k.part('scaffold', () => {
      if (!levels) {
        // Bundles of posts and boards wait on their bearers.
        const x = (d.from + d.to) / 2; for (const s of [-0.9, 0.9]) k.box('concrete', WOOD, [x + s, 0.06, -6.5], [0.12, 0.12, 1], { bevel: 0.01 });
        for (let i = 0; i < 18; i++) k.rod('steel', 0xaeb4b8, [x - 1.5, 0.16 + Math.floor(i / 6) * 0.075, -6.75 + (i % 6) * 0.075], [x + 1.5, 0.16 + Math.floor(i / 6) * 0.075, -6.75 + (i % 6) * 0.075], 0.034, 0.034, 7);
        for (let i = 0; i < 5; i++) k.box('concrete', 0xb48f5a, [x, 0.145 + i * 0.05, -6.12], [2.8, 0.045, 0.24], { bevel: 0.006 });
        return;
      }
      for (let i = 0; i <= n; i++) for (const z of [front, back]) { const x = d.from + i * pitch; k.rod('steel', 0xaeb4b8, [x, 0.05, z], [x, top + 1.15, z], 0.032, 0.032, 7, false); k.box('steel', hue.steel, [x, 0.025, z], [0.2, 0.05, 0.2]); }
      for (let l = 1; l <= levels; l++) {
        const y = l * LIFT_HEIGHT;
        k.box('concrete', 0xb48f5a, [(d.from + d.to) / 2, y - 0.03, (front + back) / 2], [d.to - d.from, 0.06, front - back - 0.12], { bevel: 0.01 });
        k.box('concrete', WOOD, [(d.from + d.to) / 2, y + 0.075, front - 0.05], [d.to - d.from, 0.15, 0.03], { bevel: 0 });
        for (const z of [front, back]) { k.rod('steel', 0xaeb4b8, [d.from, y - 0.09, z], [d.to, y - 0.09, z], 0.026, 0.026, 6, false); k.rod('steel', 0xc9581c, [d.from, y + RAIL - 0.026, z], [d.to, y + RAIL - 0.026, z], 0.026, 0.026, 7, false); }
        k.rod('steel', 0xc9581c, [d.from, y + 0.56, front], [d.to, y + 0.56, front], 0.02, 0.02, 6, false);
        const i = (l + d.levels) % n, x = d.from + i * pitch; k.rod('steel', 0x8d9296, [x, y - LIFT_HEIGHT + 0.1, front], [x + pitch, y - 0.1, front], 0.022, 0.022, 6, false);
      }
      if (net) k.box('mesh', 0x4f8f8a, [(d.from + d.to) / 2, top / 2 + 0.3, back - 0.13], [d.to - d.from, top - 0.4, 0.012], { bevel: 0 });
    });
  }
}
/** Posts of the flood lamps, in the gaps between the stretches. */
export function floodPosts(plan: SitePlan) {
  const gaps = plan.blocks.slice(0, -1).map((b) => b.to + 0.25), count = 5;
  return Array.from({ length: count }, (_, i) => gaps[Math.min(gaps.length - 1, Math.round(((i + 0.5) * gaps.length) / count - 0.5))]!).filter((x, i, all) => all.indexOf(x) === i);
}
export const FLOOD = { z: -4.3, y: 4.5 } as const;
export function floods(k: Kit, plan: SitePlan) {
  const { z, y } = FLOOD, posts = floodPosts(plan), bulbs = plan.look.extra.includes('bulbs');
  k.part('flood lamps', () => {
    posts.forEach((x, i) => {
      for (const a of [0.5, 2.6, 4.7]) k.rod('steel', 0xc9a02c, [x + 0.07 * Math.cos(a), 0, z + 0.17 * Math.sin(a)], [x, 0.9, z], 0.02, 0.02, 6);
      k.rod('steel', 0x4a5259, [x, 0.7, z], [x, y, z], 0.04, 0.03, 8); k.rod('steel', 0x4a5259, [x - 0.42, y, z], [x + 0.42, y, z], 0.025, 0.025, 6);
      for (const s of [-0.3, 0.3]) { k.box('paint', 0x3d464d, [x + s, y + 0.15, z + 0.03], [0.4, 0.28, 0.14], { rot: [0.5, 0, 0], bevel: 0.03 }); lamp(k, hue.white, 9, [x + s, y + 0.09, z + 0.12], [0.32, 0.18, 0.03]); }
      const q = posts[i + 1];
      if (bulbs && q) { k.sag('rubber', 0x1c1e20, [x, y - 0.25, z], [q, y - 0.25, z], 0.4, 0.012); for (let u = 1; u < 8; u++) { const t = u / 8; lamp(k, hue.warm, 6, [x + (q - x) * t, y - 0.34 - 1.6 * t * (1 - t), z], [0.07, 0.1, 0.07]); } }
    });
  });
  edges(k, plan);
}
