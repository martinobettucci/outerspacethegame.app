/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
import * as T from 'three';
import { BAY, clinicRoom, ENTRANCE, GARDEN, WARD_VIEW } from './clinicPlan';
import { trim, type Gap } from './frame';
import { Kit } from './kit';
import { hue, lamp } from './machines';
import { vista } from './port';
import type { Stage } from './stage';

/** Colours of the building seen from the colony: pearl and carbon, brass ribs, terracotta and mint. */
export const tone = { pearl: 0xe0dbd1, warm: 0xcfc6b6, carbon: 0x2b3238, brass: 0xb58a3c, terracotta: 0xb45a3c, mint: 0x7cc4ab, ice: 0xbfeaff, blue: 0x5fb4ff, amber: 0xffb765, slate: 0x5b646a, linen: 0xe9e4d8 } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;

/** Behind the glass: the round garden of the arrivals, the rescue pad and its craft, low pavilions. */
export function garden(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = clinicRoom(level), k = new Kit(), mid = length / 2, far = -depth - 30, x = ENTRANCE.x, near = -depth - 7;
  k.part('yard', () => {
    k.box('concrete', 0x77736a, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x5b5f55], [-66, 1.5, 0x687061]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    // Rings of slate, pearl and brass, with their beds of mint and the step lights.
    for (const [r, y, c] of [[5.4, 0, tone.slate], [4.5, 0.03, tone.pearl], [3.2, 0.06, tone.brass], [3.05, 0.09, tone.slate]] as const) k.rod('concrete', c, [x, y - 0.03, near], [x, y + 0.03, near], r, r, 40);
    k.rod('concrete', tone.pearl, [x, 0.1, near], [x, 0.5, near], 1.5, 1.4, 28);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.25 + (i % 4) * 0.28; k.add('cloth', i % 3 ? 0x5fa58a : 0x86c9ae, new T.SphereGeometry(0.34, 9, 7).scale(1, 0.8 + (i % 3) * 0.3, 1).translate(x + Math.cos(a) * r, 0.62 + (i % 3) * 0.1, near + Math.sin(a) * r)); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; lamp(k, tone.amber, stage.evening ? 6 : 2.5, [x + Math.cos(a) * 4.85, 0.07, near + Math.sin(a) * 4.85], [0.24, 0.08, 0.24]); }
    // Hedges and slender trees along the windows.
    for (let i = 0; i < 9; i++) { const at = 9 + i * 4.6; k.box('cloth', i % 2 ? 0x4f8a6c : 0x629f7f, [at, 0.42, near - 3], [3.6, 0.84, 1], { bevel: 0.2 }); if (i % 2) { k.rod('concrete', 0x6d5a45, [at, 0.8, near - 3], [at, 3, near - 3], 0.1, 0.06, 8); for (const [dx, y, r] of [[0, 3.6, 1], [0.6, 3.1, 0.7], [-0.6, 3.2, 0.7]] as const) k.add('cloth', 0x5b9a78, new T.SphereGeometry(r, 12, 9).translate(at + dx, y, near - 3)); } }
    // Low pavilions of pearl and carbon, each with its brass edge.
    for (let i = -5; i <= 5; i++) {
      const at = mid + i * 21, h = 3.4 + ((i + 5) % 3) * 0.8;
      k.box('panel', i % 2 ? tone.pearl : 0x59636a, [at, h / 2, far], [13, h, 7], { bevel: 0.3 }); k.box('steel', tone.brass, [at, h + 0.08, far], [13.2, 0.16, 7.2]);
      for (const s of [-4, 0, 4]) lamp(k, tone.amber, stage.evening ? 3 : 0.8, [at + s, h * 0.55, far + 3.52], [1.8, 0.5, 0.02]);
    }
    craft(k, 28, -depth - 15);
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}
/** The rescue craft on its pad: a pearl hull, a terracotta fin. */
function craft(k: Kit, x: number, z: number) {
  k.rod('concrete', tone.slate, [x, -0.03, z], [x, 0.12, z], 5, 4.9, 40); k.rod('steel', tone.brass, [x, 0.12, z], [x, 0.14, z], 3.9, 3.9, 40); k.rod('concrete', tone.slate, [x, 0.14, z], [x, 0.16, z], 3.7, 3.7, 40);
  k.add('panel', tone.pearl, new T.SphereGeometry(1, 28, 16).scale(2.7, 0.85, 1.15).translate(x, 1.5, z)); k.add('glass', 0x24343d, new T.SphereGeometry(1, 20, 12).scale(1, 0.6, 0.85).translate(x + 1.65, 1.75, z));
  k.box('panel', tone.terracotta, [x - 2.2, 2.5, z], [0.9, 1.5, 0.12], { rot: [0, 0, 0.35] }); k.box('panel', tone.terracotta, [x, 1.45, z + 1.13], [2.6, 0.14, 0.05], { bevel: 0.01 });
  for (const s of [-1, 1]) { k.box('panel', tone.warm, [x - 0.3, 1.9, z + s * 1.9], [1.2, 0.12, 1.8]); k.rod('machine', tone.carbon, [x - 0.3, 1.6, z + s * 2.7], [x - 0.3, 2.1, z + s * 2.7], 0.62, 0.62, 24); for (const d of [-1, 1]) k.rod('steel', tone.slate, [x + d * 1.1, 0.16, z + s * 0.8], [x + d * 0.8, 1.1, z + s * 0.5], 0.05, 0.05, 8); }
}

/** Frames of the entrance, the windows and the bay, and the closed underside of the floor. */
export function openings(k: Kit, level: number, lit: boolean) {
  const { length: L, depth: D } = clinicRoom(level), on = Number(lit), { x, width: w, height: h } = ENTRANCE;
  k.part('entrance', () => {
    glazing(k, ENTRANCE, -D + 0.12, lit, []);
    // The canopy goes through to the garden; its lamp is the one of the colony.
    k.box('panel', tone.pearl, [x, h + 0.28, -D + 0.95], [w + 0.7, 0.24, 1.1], { bevel: 0.08 }); k.box('steel', tone.brass, [x, h + 0.13, -D + 1.46], [w + 0.7, 0.05, 0.05], { bevel: 0.01 });
    for (const s of [-1, 1]) lamp(k, tone.blue, 3 * on, [x + s * (w / 2 + 0.12), h / 2, -D + 0.71], [0.07, h - 0.3, 0.03]);
    k.rod('lamp', shine(tone.ice, 5 * on), [x, h + 0.62, -D + 0.95], [x, h + 0.66, -D + 0.95], 0.26, 0.26, 24); k.rod('steel', tone.brass, [x, h + 0.4, -D + 0.95], [x, h + 0.61, -D + 0.95], 0.1, 0.3, 24);
  });
  k.part('garden glass', () => glazing(k, GARDEN, -D + 0.12, lit, [2.3]));
  k.part('ward glass', () => glazing(k, WARD_VIEW, -D + 0.12, lit, [2.3]));
  if (level > 2) k.part('bay gate', () => {
    trim(k, BAY, -D - 0.16, tone.carbon, 0.28);
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [BAY.x + s * (BAY.width / 2 + 0.16), BAY.height / 2, -D + 0.9], [0.3, BAY.height, 0.34]);
    k.box('panel', tone.pearl, [BAY.x, BAY.height + 0.25, -D + 0.9], [BAY.width + 0.62, 0.44, 0.5]); k.box('paint', tone.terracotta, [BAY.x, BAY.height + 0.25, -D + 1.16], [BAY.width + 0.4, 0.1, 0.02], { bevel: 0 });
    lamp(k, tone.blue, 4 * on, [BAY.x, BAY.height + 0.56, -D + 0.95], [0.5, 0.14, 0.2]);
    if (!lit) k.ribs('steel', 0x6a7478, [BAY.x, BAY.height / 2, -D + 0.9], BAY.width, BAY.height, 0.24, 0.075);
  });
  // A stopped clinic has no garden behind its glass: a dark sheet closes each opening past its edges.
  if (!lit) k.part('dark openings', () => {
    for (const g of level > 2 ? [ENTRANCE, GARDEN, WARD_VIEW, BAY] : [ENTRANCE, GARDEN, WARD_VIEW]) k.box('shade', 0x101a20, [g.x, g.height / 2 + 0.15, -D - 0.38], [g.width + 0.6, g.height + 0.3, 0.02], { bevel: 0 });
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}
function glazing(k: Kit, g: Gap, z: number, lit: boolean, rails: readonly number[]) {
  const { x, width: w, height: h } = g, n = Math.round(w / 1.6);
  // The jambs go through the thickness of the wall: no line of sky at their edge.
  trim(k, g, z - 0.28, tone.carbon, 0.28);
  for (let i = 0; i <= n; i++) k.box('steel', i % n ? tone.brass : tone.carbon, [x - w / 2 + 0.08 + (i * (w - 0.16)) / n, h / 2, z], [i % n ? 0.06 : 0.13, h - 0.01, 0.16]);
  for (const y of [0.1, ...rails, h - 0.07]) k.box('paint', tone.carbon, [x, y, z], [w - 0.02, 0.12, 0.13]);
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xd6e6e2 : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n - 0.02, h - 0.2, 0.02], { bevel: 0 });
}
/** The sign of the building on the colony: two capsules crossed on a carbon disc, with its brass rim. */
export function medallion(k: Kit, x: number, y: number, z: number, r: number) {
  k.rod('steel', tone.brass, [x, y, z], [x, y, z + 0.06], r, r, 36); k.rod('machine', tone.carbon, [x, y, z + 0.06], [x, y, z + 0.09], r * 0.9, r * 0.9, 36);
  for (const [s, c] of [[1, tone.terracotta], [-1, tone.pearl]] as const) {
    const dx = 0.42 * r * s, dy = 0.42 * r, at = z + 0.09 + r * 0.16 + (s > 0 ? r * 0.16 : 0);
    k.rod('panel', c, [x - dx, y - dy, at], [x + dx, y + dy, at], r * 0.16, r * 0.16, 18);
    for (const e of [-1, 1]) k.add('panel', c, new T.SphereGeometry(r * 0.16, 14, 10).translate(x + e * dx, y + e * dy, at));
  }
}
/** Light that falls on a place: a ring of brass and its lamp, hung from the roof. */
export function halo(k: Kit, x: number, y: number, z: number, top: number, r: number, power: number) {
  k.add('steel', tone.brass, new T.TorusGeometry(r, 0.035, 10, 36).rotateX(Math.PI / 2).translate(x, y, z)); k.add('lamp', shine(hue.warm, power), new T.TorusGeometry(r, 0.022, 8, 36).rotateX(Math.PI / 2).translate(x, y - 0.03, z));
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; k.rod('steel', 0x2b3035, [x + Math.cos(a) * r, y + 0.03, z + Math.sin(a) * r], [x, y + 0.9, z], 0.008, 0.008, 5); }
  k.rod('steel', 0x2b3035, [x, y + 0.9, z], [x, top, z], 0.012, 0.012, 5);
}
