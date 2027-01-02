/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
import * as T from 'three';
import type { RefineryFacts } from '../../../interior/refinery';
import type { Kit } from './kit';
import { hue, pallet } from './machines';
import type { Matter } from './matter';
import { liquorOf, tone } from './refineryLooks';
import { DESK, FILL_LINE, RACK, SILO, STORE, TROUBLE } from './refineryPlan';
import { flangeOf, pipe } from './waterLine';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';

/** The work lamps stay on at a site with the production line off. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of the crew. */
export function siteProps(k: Kit, { state, damaged, crystal }: RefineryFacts, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, { deep } = liquorOf(crystal);
  if ((damaged && state !== 'works' && state !== 'refit') || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, tone.pipe, [[x - 0.85, 0.02, z - 0.2], [x - 0.85, 0.8, z - 0.2], [x + 0.85, 0.8, z - 0.2], [x + 0.85, 0.02, z - 0.2]], 0.12);
      k.rod('paint', 0xc8381c, [x - 0.2, 0.8, z - 0.2], [x + 0.2, 0.8, z - 0.2], 0.17, 0.17, 20);
      k.box('shade', 0x0c1114, [x + 0.42, 0.83, z - 0.09], [0.3, 0.035, 0.04], { rot: [0, 0, 0.25], bevel: 0 });
      // The liquor that got out. It is lost: nobody collects it.
      k.add('glass', deep, new T.CylinderGeometry(0.5, 0.56, 0.012, 26).scale(1.4, 1, 0.62).translate(x + 0.2, 0.012, z + 0.18));
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
    if (state === 'repair') { scaffold(k, x + 2.4, z - 0.1, 1.5, 0.9, [1.5, 3], NIGHT); floodlight(k, x - 1.9, z + 0.3, NIGHT); }
  }
  if (state === 'refit') {
    k.part('pipe spool', () => {
      k.rod('paint', deep, [x - 0.85, 0.84, z], [x + 0.85, 0.84, z], 0.15, 0.15, 20);
      for (const s of [-1, 1]) flangeOf(k, [x + s * 0.85, 0.84, z], [1, 0, 0], 0.24);
      for (const s of [-0.55, 0.55]) { for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.26], [x + s, 0.67, z + d * 0.08], 0.028, 0.028, 7); k.box('paint', hue.hazard, [x + s, 0.672, z], [0.09, 0.03, 0.36]); }
    });
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x - 1.9, z + 0.3, NIGHT);
    k.part('tool chest', () => { k.box('paint', 0xa33a20, [x + 1.95, 0.36, z - 0.2], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 1.95, y, z + 0.06], [0.6, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    scaffold(k, x + 1.05, z - 0.35, 2.4, 0.9, [1.9, 3.8], NIGHT);
    floodlight(k, x - 2, z + 0.2, NIGHT); floodlight(k, x + 3.4, z + 0.6, NIGHT);
    k.part('building stores', () => k.at([x - 0.6, 0, z + 1.55], 0, (a) => {
      pallet(a, 1.5, 1.05);
      for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('concrete', tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]);
    }));
    barrier(k, x - 0.2, z + 1.6, 1.5, 0.8, NIGHT);
  }
}

/** A red or amber frame round something that is empty, or full. */
function frame(k: Kit, color: number, x: number, y: number, z: number, w: number, h: number) {
  const t = 0.07;
  for (const s of [-1, 1]) { k.box('beacon', glow(color).multiplyScalar(0.55), [x + s * (w - t) / 2, y, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', glow(color).multiplyScalar(0.55), [x, y + s * (h - t) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
}
/** The lenses that burn in each state. A change shows some of them and hides others. */
export function lineLamps(m: Matter, root: T.Group) {
  const column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    stackLens(k, i, DESK);
    if (state === 'full') frame(k, 0xffa21c, FILL_LINE + STORE.dx, 2.02, STORE.z + STORE.depth / 2 + 0.03, STORE.width + 0.08, 3.96);
  }));
  const short = [
    lens(m, root, 'Lamp crystal', (k) => frame(k, 0xff2f20, RACK.x, 2, RACK.z + RACK.depth / 2 + 0.052, RACK.width + 0.08, 3.96)),
    lens(m, root, 'Lamp silicon', (k) => { const { x, z, width: w, height: h } = SILO; frame(k, 0xff2f20, x + 0.02, h * 0.51, z + w * 0.44 + 0.15, w * 0.33 + 0.42, h * 0.46 + 0.34); }),
  ];
  return ({ state, feeds }: RefineryFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && state === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
