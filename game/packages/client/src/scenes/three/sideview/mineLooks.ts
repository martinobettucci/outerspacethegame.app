/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import type { Seam } from '../../../interior/mine';
import type { Kit } from './kit';
import { hue, lamp, pallet } from './machines';
import { FACE, FACES, PROPS } from './minePlan';
import { cradle, crystalLooks, isCrystal } from './crystalLooks';
import { chance } from './water';

/** One look for each of the twelve extractions: its seam, its container and its care. The colours of
 * the stone and of its vein are those of the deposits on the surface. */
export interface Look { stone: number; vein: number; store: 'bin' | 'silo' | 'tank'; /** One block of the seam, one metre on each side, around its middle. */ block(k: Kit): void; /** Turns of a block that keep it apart from its neighbours. */ tilt: number }
const crystal = (k: Kit, color: number, x: number, y: number, r: number, h: number, lean: number) =>
  k.add('tiles', color, new T.ConeGeometry(r, h, 6).rotateX(Math.PI / 2 - 0.25).rotateZ(lean).translate(x, y, 0.25));
export const looks: Record<string, Look> = {
  ore: { stone: 0xa86547, vein: 0xe59a50, store: 'bin', tilt: 0.09, block: (k) => { k.box('rock', 0xa86547, [0, 0, 0], [0.98, 0.94, 1], { bevel: 0.12 }); k.box('rock', 0xe59a50, [0.12, -0.1, 0.03], [0.5, 0.3, 1], { bevel: 0.08 }); } },
  carbon: { stone: 0x273342, vein: 0x51677b, store: 'silo', tilt: 0.02, block: (k) => { for (const [y, c] of [[-0.3, 0x141a21], [0.02, 0x273342], [0.33, 0x10151b]] as const) k.box('tiles', c, [0, y, y * 0.12], [1.05, 0.27, 1], { bevel: 0.03 }); k.box('steel', 0x51677b, [0, -0.13, 0.02], [1.04, 0.03, 0.98], { bevel: 0 }); } },
  lithium: { stone: 0xc6808b, vein: 0xffc7ba, store: 'silo', tilt: 0.12, block: (k) => { for (let i = 0; i < 4; i++) k.box('tiles', i % 2 ? 0xffc7ba : 0xc6808b, [-0.36 + i * 0.24, 0, 0.04 * (i % 2)], [0.17, 1.04, 0.96], { rot: [0, 0, 0.3], bevel: 0.02 }); } },
  sulfur: { stone: 0xf8ce39, vein: 0xe49e26, store: 'bin', tilt: 0.3, block: (k) => { k.box('rock', 0x9a7a2a, [0, 0, -0.18], [1, 1, 0.8], { bevel: 0.1 }); for (const [x, y, r, h, l] of [[-0.2, 0.15, 0.2, 0.5, 0.3], [0.2, 0.2, 0.16, 0.42, -0.4], [0.05, -0.22, 0.22, 0.52, 0.1]] as const) crystal(k, 0xf8ce39, x, y, r, h, l); } },
  gold: { stone: 0x4a4038, vein: 0xffcd48, store: 'bin', tilt: 0.06, block: (k) => { k.box('rock', 0x453c36, [0, 0, 0], [1, 0.98, 0.98], { bevel: 0.08 }); for (const [y, a] of [[0.18, 0.5], [-0.16, -0.35]] as const) k.box('steel', 0xffcd48, [0, y, 0.02], [1.08, 0.055, 0.98], { rot: [0, 0, a], bevel: 0.01 }); } },
  uranium: { stone: 0x3d4a38, vein: 0xbddb6a, store: 'tank', tilt: 0.2, block: (k) => { k.box('rock', 0x39442f, [0, 0, -0.1], [1, 1, 0.8], { bevel: 0.1 }); for (const [x, y, r] of [[-0.22, 0.2, 0.2], [0.24, -0.05, 0.24], [-0.12, -0.28, 0.16]] as const) k.add('tiles', 0x9bd04f, new T.IcosahedronGeometry(r, 1).translate(x, y, 0.28)); } },
  aluminium: { stone: 0x9caab5, vein: 0xe3edef, store: 'bin', tilt: 0.03, block: (k) => { for (const y of [-0.25, 0.25]) k.box('concrete', y > 0 ? 0xc3d0d8 : 0x9caab5, [y * 0.3, y, y * 0.1], [1.1, 0.46, 0.96], { bevel: 0.05 }); } },
  phosphor: { stone: 0xda7435, vein: 0xffab68, store: 'tank', tilt: 0.6, block: (k) => { for (const [x, y, r] of [[-0.2, 0.18, 0.34], [0.24, 0.12, 0.28], [0.02, -0.24, 0.33]] as const) k.add('rock', r > 0.3 ? 0xda7435 : 0xffab68, new T.IcosahedronGeometry(r, 1).translate(x, y, 0.15)); } },
  silicon: { stone: 0x655a93, vein: 0xaca5da, store: 'silo', tilt: 0.1, block: (k) => { for (const [x, y, r, t] of [[-0.26, 0.1, 0.2, 0.5], [0.12, 0.24, 0.17, 0.46], [0.26, -0.18, 0.22, 0.5], [-0.12, -0.3, 0.16, 0.42]] as const) k.add('tiles', r > 0.18 ? 0x655a93 : 0xaca5da, new T.CylinderGeometry(r, r, 0.9, 6).rotateX(Math.PI / 2).translate(x, y, t - 0.45)); } },
  hydrogen: { stone: 0x31465c, vein: 0x478bbc, store: 'tank', tilt: 0, block: (k) => { for (const [x, y, r] of [[-0.28, 0.25, 0.13], [0.2, 0.3, 0.1], [0, 0, 0.15], [0.3, -0.2, 0.12], [-0.25, -0.28, 0.11]] as const) k.add('gauge', new T.Color(0x478bbc).multiplyScalar(1.5), new T.IcosahedronGeometry(r, 1).translate(x, y, 0.3)); } },
  oxygen: { stone: 0x2f4f4e, vein: 0x46bdb3, store: 'tank', tilt: 0, block: (k) => k.add('gauge', new T.Color(0x46bdb3).multiplyScalar(1.4), new T.IcosahedronGeometry(0.36, 2).translate(0, 0, 0.14)) },
  deuterium: { stone: 0x453c5c, vein: 0x8c79bc, store: 'tank', tilt: 0, block: (k) => { for (const s of [-1, 1]) k.add('gauge', new T.Color(0x8c79bc).multiplyScalar(1.6), new T.IcosahedronGeometry(0.23, 1).translate(s * 0.22, s * 0.05, 0.27)); } },
};
export const lookOf = (r: ResourceId): Look => looks[r] ?? crystalLooks[r] ?? looks.ore!;

/** Blocks of one face: eight across, four up. What is left of a deposit is the heart of it, a trace is a thin vein. */
export const COLUMNS = 8, ROWS = 4, VEIN = 12;
export function blocksOf(kind: Seam['kind'], tilt: number): T.Matrix4[] {
  const w = FACE.width / COLUMNS, h = (FACE.high - FACE.low) / ROWS, all: { m: T.Matrix4; far: number }[] = [];
  for (let c = 0; c < COLUMNS; c++) for (let r = 0; r < ROWS; r++) {
    const i = c * ROWS + r, x = (c + 0.5) * w - FACE.width / 2, y = FACE.low + (r + 0.5) * h, out = 0.1 * chance(i, 2);
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, (chance(i, 3) - 0.5) * 2 * tilt));
    const m = new T.Matrix4().compose(new T.Vector3(x, y, FACE.front - 0.32 - out), q, new T.Vector3(w * 0.94, h * 0.92, 0.6));
    all.push({ m, far: kind === 'trace' ? Math.abs(y - (FACE.low + FACE.high) / 2 - 0.32 * Math.sin(x * 1.7)) : Math.hypot(x, (y - 1.6) * 1.35) + 0.3 * chance(i, 4) });
  }
  all.sort((a, b) => a.far - b.far);
  return (kind === 'trace' ? all.slice(0, VEIN) : kind === 'none' ? [] : all).map((b) => b.m);
}

/** What leaves by the gate, around its middle on the ground: 2 m wide, 1.3 m deep at most. */
export function container(k: Kit, r: ResourceId, on: number) {
  const { stone, vein } = lookOf(r), dark = 0x353c40;
  k.part('container', () => {
    if (isCrystal(r)) return cradle(k, r, on);
    if (r === 'ore') {
      for (const s of [-1, 1]) { k.box('container', 0x6e3f2a, [0, 0.62, s * 0.58], [1.9, 0.86, 0.06]); k.box('container', 0x6e3f2a, [s * 0.93, 0.62, 0], [0.06, 0.86, 1.1]); k.box('steel', dark, [s * 0.7, 0.1, 0], [0.16, 0.2, 1.1]); }
      k.box('steel', dark, [0, 0.22, 0], [1.9, 0.06, 1.2]);
      for (let i = 0; i < 14; i++) k.add('rock', i % 3 ? stone : vein, new T.IcosahedronGeometry(0.24 + 0.08 * chance(i, 1), 0).translate(-0.68 + (i % 7) * 0.225, 0.98 + 0.12 * chance(i, 2), i < 7 ? -0.25 : 0.25));
    } else if (r === 'carbon') {
      k.rod('panel', 0x39444d, [0, 0.6, 0], [0, 1.45, 0], 0.62, 0.72, 4); k.rod('panel', 0x2a333b, [0, 0.12, 0], [0, 0.6, 0], 0.18, 0.62, 4);
      k.box('steel', 0x67747d, [0, 1.52, 0], [1.2, 0.12, 1.2]); k.box('steel', hue.dark, [0, 1.62, 0], [0.5, 0.1, 0.16]);
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('steel', dark, [s * 0.56, 0, d * 0.5], [s * 0.42, 1.1, d * 0.4], 0.045, 0.045, 7);
    } else if (r === 'lithium') {
      pallet(k, 1.8, 1.1);
      for (let i = 0; i < 6; i++) { const x = -0.56 + (i % 3) * 0.56, z = i < 3 ? -0.26 : 0.26; k.rod('steel', 0xc9ced0, [x, 0.16, z], [x, 1.12, z], 0.23, 0.23, 18); k.rod('paint', vein, [x, 0.55, z], [x, 0.78, z], 0.235, 0.235, 18); k.rod('rubber', hue.dark, [x, 1.12, z], [x, 1.2, z], 0.2, 0.17, 16); k.rod('steel', hue.steel, [x, 1.2, z], [x, 1.27, z], 0.05, 0.05, 8); }
    } else if (r === 'sulfur') {
      pallet(k, 1.9, 1.24);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box('cloth', (i + j) % 2 ? 0xe0bb45 : 0xf0d06a, [-0.6 + i * 0.6 + (j % 2) * 0.05, 0.27 + j * 0.23, s * 0.29], [0.57, 0.22, 0.54], { bevel: 0.09 });
    } else if (r === 'gold') {
      k.box('machine', 0x2f3437, [0, 0.68, 0], [1.5, 1.24, 1.1], { bevel: 0.05 });
      for (const x of [-0.55, 0.55]) k.box('steel', 0xc79a3a, [x, 0.68, 0], [0.12, 1.28, 1.14]);
      k.box('steel', 0x565e62, [0, 0.7, 0.56], [0.8, 0.9, 0.05]);
      k.rod('steel', 0xc79a3a, [0, 0.76, 0.58], [0, 0.76, 0.66], 0.17, 0.15, 24);
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; k.rod('steel', 0xd8dcdc, [0, 0.76, 0.67], [Math.cos(a) * 0.24, 0.76 + Math.sin(a) * 0.24, 0.67], 0.017, 0.017, 7); }
      for (const s of [-1, 1]) k.box('rubber', hue.dark, [s * 0.6, 0.03, 0], [0.16, 0.06, 1]);
    } else if (r === 'uranium') {
      for (const s of [-0.55, 0.55]) k.box('steel', dark, [s, 0.24, 0], [0.18, 0.48, 1.1]);
      k.rod('paint', 0x8b9291, [-0.78, 0.86, 0], [0.78, 0.86, 0], 0.52, 0.52, 28);
      for (let i = 0; i < 7; i++) k.rod('steel', 0x666f70, [-0.6 + i * 0.2 - 0.02, 0.86, 0], [-0.6 + i * 0.2 + 0.02, 0.86, 0], 0.58, 0.58, 28);
      for (const s of [-1, 1]) k.rod('paint', hue.hazard, [s * 0.78, 0.86, 0], [s * 0.96, 0.86, 0], 0.6, 0.55, 28);
      lamp(k, vein, 2.4 * on, [0, 1.45, 0.02], [0.3, 0.02, 0.1]);
    } else if (r === 'aluminium') {
      for (const s of [-0.6, 0.6]) k.box('concrete', 0x8a6a45, [s, 0.06, 0], [0.14, 0.12, 1.1]);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) k.box('steel', 0xd3dcdf, j % 2 ? [-0.63 + i * 0.42, 0.24 + j * 0.24, 0] : [0, 0.24 + j * 0.24, -0.42 + i * 0.28], j % 2 ? [0.36, 0.22, 1.1] : [1.7, 0.22, 0.24], { bevel: 0.03 });
    } else if (r === 'phosphor') {
      for (const s of [-1, 1]) { k.box('panel', 0x3c5964, [0, 0.36, s * 0.6], [1.96, 0.72, 0.06]); k.box('panel', 0x3c5964, [s * 0.95, 0.36, 0], [0.06, 0.72, 1.2]); }
      k.box('panel', 0x2b4049, [0, 0.03, 0], [1.9, 0.06, 1.2]);
      for (let i = 0; i < 6; i++) { const x = -0.58 + (i % 3) * 0.58, z = i < 3 ? -0.27 : 0.27; k.rod('paint', stone, [x, 0.08, z], [x, 0.98, z], 0.24, 0.24, 18); for (const h of [0.72, 0.97]) k.rod('steel', 0x8d9296, [x, h, z], [x, h + 0.03, z], 0.25, 0.25, 18); }
      k.box('glass', 0x5cc4ee, [0, 0.58, 0], [1.88, 0.02, 1.16], { bevel: 0 });
    } else if (r === 'silicon') {
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('steel', 0xb9c1c4, [s * 0.88, 0.72, d * 0.5], [0.05, 1.44, 0.05]);
      for (let j = 0; j < 4; j++) { const y = 0.22 + j * 0.36; k.box('cloth', 0xe4e0ee, [0, y, 0], [1.72, 0.07, 1], { bevel: 0.02 }); for (let i = 0; i < 5; i++) { k.rod('tiles', i % 2 ? stone : vein, [-0.64 + i * 0.32, y + 0.035, 0], [-0.64 + i * 0.32, y + 0.17, 0], 0.13, 0.13, 6); } }
      k.box('steel', 0xb9c1c4, [0, 1.46, 0], [1.82, 0.04, 1.06]);
    } else if (r === 'hydrogen') {
      for (let i = 0; i < 12; i++) { const x = -0.75 + (i % 6) * 0.3, z = i < 6 ? -0.17 : 0.17; k.rod('paint', 0xb8cfdd, [x, 0.1, z], [x, 1.66, z], 0.12, 0.12, 14); k.rod('paint', 0x478bbc, [x, 1.66, z], [x, 1.86, z], 0.12, 0.035, 14); k.rod('steel', 0xc79a3a, [x, 1.86, z], [x, 1.98, z], 0.03, 0.03, 7); }
      for (const y of [0.05, 0.7, 1.4]) for (const s of [-1, 1]) k.box('steel', dark, [0, y, s * 0.33], [1.86, 0.07, 0.05]);
      for (const s of [-1, 1]) k.box('steel', dark, [s * 0.92, 0.75, 0], [0.05, 1.5, 0.68]);
      k.box('steel', dark, [0, 0.05, 0], [1.86, 0.1, 0.66]);
    } else if (r === 'oxygen') {
      for (const s of [-1, 1]) {
        k.add('panel', 0xdfe8e6, new T.IcosahedronGeometry(0.47, 3).translate(s * 0.5, 0.86, 0));
        k.rod('paint', 0x46bdb3, [s * 0.5, 0.82, 0], [s * 0.5, 0.9, 0], 0.485, 0.485, 28);
        for (const a of [0.6, 2.2, 3.8, 5.4]) k.rod('steel', dark, [s * 0.5 + Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], [s * 0.5 + Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3], 0.03, 0.03, 7);
        k.rod('steel', hue.steel, [s * 0.5, 1.3, 0], [s * 0.5, 1.55, 0], 0.04, 0.04, 9);
      }
      k.rod('steel', hue.steel, [-0.5, 1.55, 0], [0.5, 1.55, 0], 0.04, 0.04, 9);
    } else {
      k.box('steel', dark, [0, 0.05, 0], [1.8, 0.1, 1]);
      k.rod('paint', 0x5d4f86, [-0.25, 0.1, 0], [-0.25, 1.5, 0], 0.36, 0.36, 24); k.rod('glass', 0xcfc6ee, [-0.25, 0.1, 0], [-0.25, 1.62, 0], 0.47, 0.47, 24);
      for (const y of [0.3, 1.4]) k.rod('steel', 0xaeb4b8, [-0.25, y, 0], [-0.25, y + 0.06, 0], 0.49, 0.49, 24);
      k.hose('steel', 0xc79a3a, [[-0.25, 1.5, 0], [-0.25, 1.8, 0], [0.3, 1.86, 0], [0.62, 1.5, 0], [0.62, 0.6, 0], [0.4, 0.3, 0], [0.12, 0.3, 0]], 0.06, 30, 9);
    }
  });
}

/** A wall with a thick yellow window, between people and what must not come near them. */
export function shield(k: Kit, x: number, z: number) {
  k.box('machine', 0x6a7168, [x, 0.5, z], [2.5, 0.84, 0.12]); k.box('machine', 0x6a7168, [x, 2.42, z], [2.5, 0.36, 0.12]);
  for (const s of [-1, 1]) { k.box('machine', 0x6a7168, [x + s * 1.02, 1.8, z], [0.46, 0.9, 0.12]); k.box('steel', 0x4b524c, [x + s * 1.3, 1.3, z], [0.12, 2.6, 0.16]); }
  k.box('glass', 0xdfe59a, [x, 1.8, z], [1.6, 0.9, 0.08], { bevel: 0 });
  for (let i = 0; i < 8; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [x - 1.05 + i * 0.3, 0.86, z + 0.065], [0.3, 0.1, 0.012], { bevel: 0 });
}

/** What handles this resource safely, along the faces of one gallery whose floor is at 0. */
export function care(k: Kit, r: ResourceId, on: number) {
  const { vein } = lookOf(r), [a, , b] = FACES, between = [PROPS[1], PROPS[2]];
  k.part('care', () => {
    if (r === 'carbon') {
      k.rod('paint', 0x3f83a6, [a - 1.6, 2.98, -6.5], [b + 1.6, 2.98, -6.5], 0.05, 0.05, 10);
      for (const x of between) {
        k.rod('paint', 0x3f83a6, [x, 2.98, -6.5], [x, 1.62, -6.4], 0.035, 0.035, 9); k.rod('steel', 0xc79a3a, [x, 1.62, -6.4], [x, 1.5, -6.36], 0.05, 0.09, 12);
        k.rod('glass', 0xa5dcf2, [x, 1.5, -6.36], [x, 0.86, -6.18], 0.05, 0.28, 16, false);
      }
    } else if (r === 'lithium') {
      k.rod('panel', 0xd9dcd8, [a - 1.8, 2.86, -6.1], [b + 1.8, 2.86, -6.1], 0.17, 0.17, 18);
      for (const x of FACES) { k.add('panel', 0xe8e4dc, new T.CylinderGeometry(0.42, 1.5, 0.42, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 0.3).translate(x, 2.52, -6.4)); lamp(k, vein, 2.2 * on, [x, 2.32, -5.98], [1.4, 0.03, 0.03]); }
    } else if (r === 'sulfur') {
      k.rod('panel', 0xb0a46a, [a - 1.8, 2.78, -6], [b + 1.8, 2.78, -6], 0.29, 0.29, 22);
      for (let x = a - 1.4; x < b + 1.6; x += 1.15) k.rod('steel', 0x7a7452, [x, 2.78, -6], [x + 0.06, 2.78, -6], 0.31, 0.31, 22);
      for (const x of FACES) { k.box('shade', 0x20231a, [x, 2.62, -5.73], [1.1, 0.22, 0.06]); for (let i = -4; i <= 4; i++) k.box('steel', 0xd0c98e, [x + i * 0.12, 2.62, -5.69], [0.03, 0.22, 0.02], { bevel: 0 }); }
    } else if (r === 'gold') {
      for (const x of FACES) for (const s of [-1, 1]) {
        const at = x + s * 2.12;
        for (const z of [-6.98, -5.86]) k.rod('steel', 0x8d8463, [at, 0.8, z], [at, 3, z], 0.03, 0.03, 7);
        for (const y of [0.82, 1.9, 2.98]) k.rod('steel', 0x8d8463, [at, y, -6.98], [at, y, -5.86], 0.022, 0.022, 7);
        for (let i = 1; i < 8; i++) k.rod('steel', 0x6f6950, [at, 0.82, -6.98 + i * 0.14], [at, 2.98, -6.98 + i * 0.14], 0.012, 0.012, 5);
        k.box('machine', 0xc79a3a, [at, 1.5, -5.86], [0.1, 0.24, 0.12]); lamp(k, hue.warm, 3 * on, [at, 1.54, -5.79], [0.04, 0.04, 0.01]);
      }
    } else if (r === 'uranium') {
      for (const x of FACES) shield(k, x, -5.62);
    } else if (r === 'aluminium') {
      k.girder('paint', hue.hazard, [a - 1.8, 2.96, -5.5], [b + 1.8, 2.96, -5.5], 0.2, 0.14);
      for (const x of between) {
        k.box('machine', 0x596268, [x, 2.76, -5.5], [0.42, 0.2, 0.3]);
        for (const s of [-1, 1]) k.rod('steel', hue.steel, [x + s * 0.1, 2.68, -5.5], [x + s * 0.55, 2.2, -5.5], 0.012, 0.012, 5);
        k.box('paint', hue.hazard, [x, 2.16, -5.5], [1.5, 0.1, 0.12]); k.box('steel', 0xd3dcdf, [x, 1.92, -5.5], [1.3, 0.24, 0.3], { bevel: 0.03 });
        for (const s of [-0.5, 0.5]) k.box('steel', hue.dark, [x + s, 2.02, -5.5], [0.05, 0.3, 0.34]);
      }
    } else if (r === 'phosphor') {
      k.box('panel', 0x3c5964, [(a + b) / 2, 0.17, -5.52], [b - a + 3.4, 0.34, 0.05]); k.box('panel', 0x3c5964, [(a + b) / 2, 0.17, -5.79], [b - a + 3.4, 0.34, 0.05]);
      k.box('panel', 0x2b4049, [(a + b) / 2, 0.03, -5.655], [b - a + 3.4, 0.06, 0.22]); k.box('lamp', new T.Color(0x3f9cc0).multiplyScalar(0.2 + 0.5 * on), [(a + b) / 2, 0.27, -5.655], [b - a + 3.3, 0.02, 0.21], { bevel: 0 });
      for (const x of between) k.rod('paint', 0x3f83a6, [x, 0.3, -5.655], [x, 0.85, -5.655], 0.035, 0.035, 9);
    } else if (r === 'silicon') {
      for (const x of FACES) {
        k.rod('steel', 0xb9c1c4, [x - 1.75, 3.02, -5.62], [x + 1.75, 3.02, -5.62], 0.025, 0.025, 7);
        for (let i = 0; i < 9; i++) k.box('glass', 0xdcd6f4, [x - 1.52 + i * 0.38, 2.28, -5.62 + (i % 2 ? 0.02 : -0.02)], [0.36, 1.44, 0.012], { bevel: 0 });
      }
    }
  });
}

/** The head of a well: it tells the gas from afar. `x` its middle, `z` its pipe, the wall behind it. */
export function neck(k: Kit, r: ResourceId, x: number, z: number, low: number, top: number) {
  const { vein } = lookOf(r), h = top - low;
  k.rod('steel', 0x9aa5a8, [x, low, z], [x, low + h * 0.34, z], 0.11, 0.11, 16);
  k.rod('paint', vein, [x, low + h * 0.1, z], [x, low + h * 0.16, z], 0.2, 0.2, 20);
  if (r === 'oxygen') for (const s of [-1, 1]) { k.hose('steel', 0xb8c4c2, [[x, low + h * 0.32, z], [x + s * 0.12, low + h * 0.48, z], [x + s * 0.4, low + h * 0.62, z], [x + s * 0.42, top, z]], 0.075, 14, 10); k.rod('paint', vein, [x + s * 0.42, top - 0.12, z], [x + s * 0.42, top, z], 0.14, 0.14, 16); }
  else if (r === 'deuterium') { k.add('steel', 0xb7b0cc, new T.TorusGeometry(h * 0.27, 0.07, 9, 30).translate(x, low + h * 0.62, z)); k.rod('paint', vein, [x, top - h * 0.12, z], [x, top, z], 0.13, 0.13, 16); }
  else { k.rod('steel', 0xb4c3cc, [x, low + h * 0.34, z], [x, top, z], 0.05, 0.035, 12); for (const u of [0.5, 0.66, 0.82]) k.rod('paint', vein, [x, low + h * u, z], [x, low + h * u + 0.03, z], 0.1, 0.1, 16); }
}
