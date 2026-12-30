/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
import * as T from 'three';
import { trim, type Gap } from './frame';
import { Kit, type V3 } from './kit';
import { hue, lamp } from './machines';
import { gapsOf, marketRoom, PORTAL, windowsAt } from './marketPlan';
import { vista } from './port';
import type { Stage } from './stage';

/** Colours of the building seen from the colony: pearl, cobalt and brass, black at the portal, and its four awnings. */
export const tone = { pearl: 0xe0dbd1, warm: 0xcfc6b6, carbon: 0x2b3238, black: 0x14181c, brass: 0xb58a3c, cobalt: 0x2f62a8, terra: 0xb45a3c, mint: 0x7cc4ab, ochre: 0xc9912f, slate: 0x5b646a, ice: 0xbfeaff, amber: 0xffb765 } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);
/** The awning of each counter, in the order of the colony. */
export const awnings = [tone.terra, tone.mint, tone.ochre] as const;
/** Sky and ground go this far past both walls: beyond the edges of the widest screen. */
export const SIDE = 125;

/** Part of a ring that stands up, drawn in short bars. Angles from the right, upwards. */
export function arc(k: Kit, stuff: 'steel' | 'panel' | 'paint', color: number, [x, y, z]: V3, radius: number, thick: number, from: number, to: number, n = 18) {
  const at = (i: number): V3 => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z]; };
  for (let i = 0; i < n; i++) k.rod(stuff, color, at(i), at(i + 1), thick, thick, 12);
}

/** Behind the glass: the round plaza of the quay, its fountain, and the arcades of the other traders. */
export function plaza(stage: Stage, root: T.Group, level: number) {
  const { length, depth } = marketRoom(level), k = new Kit(), mid = length / 2, x = PORTAL.x + 3, near = -depth - 8, far = -depth - 27, dusk = stage.evening;
  k.part('yard', () => {
    k.box('concrete', 0x7b766c, [mid, -0.09, -depth - 37], [length + SIDE * 2, 0.12, 74], { bevel: 0 });
    // A bank at the far end: the sky begins over the ground, and nothing may show between them.
    for (const [z, y, c] of [[-73, 2.9, 0x5f5d55], [-66, 1.5, 0x6d6a61]] as const) k.box('rock', c, [mid, y / 2 - 0.1, -depth + z], [length + SIDE * 2, y, 1.4], { bevel: 0.4 });
    for (const [r, y, c] of [[6.2, 0, tone.slate], [5.2, 0.03, tone.brass], [4.95, 0.06, tone.pearl], [2.3, 0.09, tone.slate]] as const) k.rod('concrete', c, [x, y - 0.03, near], [x, y + 0.03, near], r, r, 44);
    // The fountain: three bowls.
    k.rod('concrete', tone.pearl, [x, 0.1, near], [x, 0.55, near], 1.7, 1.8, 32); k.rod('steel', tone.brass, [x, 0.5, near], [x, 1.7, near], 0.16, 0.1, 14); k.rod('concrete', tone.pearl, [x, 1.3, near], [x, 1.55, near], 0.35, 0.9, 28); k.rod('glass', 0x9fd4e6, [x, 1.5, near], [x, 1.56, near], 0.8, 0.8, 28);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; lamp(k, tone.amber, dusk ? 6 : 2.5, [x + Math.cos(a) * 5.6, 0.07, near + Math.sin(a) * 5.6], [0.24, 0.08, 0.24]); }
    // Arcades of the quay: a row of horseshoe arches, each with goods and an awning.
    for (let i = -7; i <= 7; i++) {
      const at = mid + i * 13, h = 4.6 + ((i + 7) % 3) * 0.9, color = [tone.terra, tone.mint, tone.ochre, tone.cobalt][(i + 8) % 4]!;
      k.box('panel', i % 2 ? tone.pearl : tone.warm, [at, h / 2, far], [11.4, h, 6], { bevel: 0.2 }); k.box('steel', tone.brass, [at, h + 0.1, far], [11.7, 0.2, 6.3]);
      for (const s of [-3.6, 0, 3.6]) {
        k.box('shade', 0x1c2329, [at + s, 1.35, far + 3.01], [2.3, 2.7, 0.04], { bevel: 0 }); lamp(k, tone.amber, dusk ? 3 : 0.8, [at + s, 2.2, far + 3.04], [1.9, 0.5, 0.02]);
        arc(k, 'steel', tone.brass, [at + s, 2.45, far + 3.08], 1.22, 0.09, -0.3, Math.PI + 0.3, 12);
        k.box('cloth', color, [at + s, 3.05, far + 3.9], [2.7, 0.08, 1.7], { rot: [0.32, 0, 0], bevel: 0 });
        k.box('panel', [tone.ochre, tone.cobalt, tone.terra][(i + 9) % 3]!, [at + s - 0.4, 0.45, far + 3.7], [1, 0.9, 0.8]); k.box('panel', color, [at + s + 0.55, 0.3, far + 3.7], [0.7, 0.6, 0.7]);
      }
    }
    // Slim masts of the quay with their round lamps.
    for (let i = 0; i < Math.ceil(length / 9); i++) { const at = 12.5 + i * 11; k.rod('steel', tone.carbon, [at, 0, near + 1], [at, 4.4, near + 1], 0.09, 0.06, 10); k.add('lamp', shine(tone.amber, dusk ? 5 : 1.6), new T.SphereGeometry(0.26, 14, 10).translate(at, 4.6, near + 1)); }
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage, SIDE));
}

/** The portal, the windows behind the scales, and the closed underside of the floor. */
export function openings(k: Kit, level: number, lit: boolean) {
  const { length: L, depth: D } = marketRoom(level), on = Number(lit), { x, width: w, height: h } = PORTAL;
  k.part('portal', () => {
    // The jambs go through the thickness of the wall: no line of sky at their edge.
    trim(k, PORTAL, -D - 0.16, tone.black, 0.28);
    for (const s of [-1, 1]) {
      k.box('panel', tone.black, [x + s * (w / 2 + 0.24), h / 2, -D + 0.9], [0.46, h, 0.6]); k.box('panel', tone.pearl, [x + s * (w / 2 + 0.56), h / 2, -D + 0.9], [0.16, h, 0.7]);
      lamp(k, tone.amber, 4 * on, [x + s * (w / 2 + 0.24), h / 2, -D + 1.215], [0.08, h - 0.5, 0.02]);
    }
    k.box('panel', tone.black, [x, h + 0.42, -D + 0.9], [w + 1.3, 0.84, 0.7], { bevel: 0.06 }); lamp(k, tone.ice, 5 * on, [x, h + 0.42, -D + 1.265], [w * 0.7, 0.14, 0.02]);
    arc(k, 'steel', tone.brass, [x, h + 0.84, -D + 0.9], 1.1, 0.07, 0, Math.PI, 14);
    if (!lit) k.ribs('steel', 0x4a5257, [x, h / 2, -D + 0.9], w, h, 0.24, 0.075);
  });
  windowsAt(level).forEach((g, i) => k.part('window ' + (i + 1), () => glazing(k, g, -D + 0.12, lit, [2.4])));
  // A stopped market has no plaza behind its glass: a dark sheet closes each opening past its edges.
  if (!lit) k.part('dark openings', () => { for (const g of gapsOf(level)) k.box('shade', 0x101a20, [g.x, g.height / 2 + 0.15, -D - 0.38], [g.width + 0.6, g.height + 0.3, 0.02], { bevel: 0 }); });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}
function glazing(k: Kit, g: Gap, z: number, lit: boolean, rails: readonly number[]) {
  const { x, width: w, height: h } = g, n = Math.round(w / 1.45);
  trim(k, g, z - 0.28, tone.carbon, 0.28);
  for (let i = 0; i <= n; i++) k.box('steel', i % n ? tone.brass : tone.carbon, [x - w / 2 + 0.08 + (i * (w - 0.16)) / n, h / 2, z], [i % n ? 0.06 : 0.13, h - 0.01, 0.16]);
  for (const y of [0.1, ...rails, h - 0.07]) k.box('paint', tone.carbon, [x, y, z], [w - 0.02, 0.12, 0.13]);
  for (let i = 0; i < n; i++) k.box(lit ? 'glass' : 'shade', lit ? 0xd6e2e6 : 0x101a20, [x - w / 2 + ((i + 0.5) * w) / n, h / 2, z - 0.02], [w / n - 0.02, h - 0.2, 0.02], { bevel: 0 });
}
/** Light over a place: a brass ring and its lamp, hung from the roof. */
export function halo(k: Kit, x: number, y: number, z: number, top: number, r: number, power: number) {
  k.add('steel', tone.brass, new T.TorusGeometry(r, 0.04, 10, 40).rotateX(Math.PI / 2).translate(x, y, z)); k.add('lamp', shine(hue.warm, power), new T.TorusGeometry(r, 0.024, 8, 40).rotateX(Math.PI / 2).translate(x, y - 0.035, z));
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; k.rod('steel', 0x2b3035, [x + Math.cos(a) * r, y + 0.03, z + Math.sin(a) * r], [x, y + 0.8, z], 0.008, 0.008, 5); }
  k.rod('steel', 0x2b3035, [x, y + 0.8, z], [x, top, z], 0.012, 0.012, 5);
}
/** Lines of small flags along the hall, in the colours of the awnings. */
export function pennants(k: Kit, length: number, y: number) {
  const z = -6.7, span = 5.6, colors = [tone.terra, tone.pearl, tone.mint, tone.cobalt, tone.ochre];
  for (let x = 0.4, i = 0; x + span <= length - 0.3; x += span, i++) {
    k.sag('rubber', 0x2b3035, [x, y, z], [x + span, y, z], 0.55, 0.012);
    for (let j = 1; j < 11; j++) { const t = j / 11, h = y - 0.55 * 4 * t * (1 - t); k.box('cloth', colors[(i * 10 + j) % 5]!, [x + span * t, h - 0.17, z], [0.26, 0.3, 0.012], { bevel: 0 }); }
  }
}
