/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
import * as T from 'three';
import type { LabFacts } from '../../../interior/lab';
import type { Kit } from './kit';
import { LOOKS, tone } from './labLooks';
import { DESK, JARS, POD, PODS, RACK, TANK, TROUBLE } from './labPlan';
import { hue, pallet } from './machines';
import type { Matter } from './matter';
import { flangeOf, pipe } from './waterLine';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';

/** The lamps of a site keep their light when the place sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of the crew. */
export function siteProps(k: Kit, { state, damaged, recipe }: LabFacts, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, { kind, deep } = LOOKS[recipe];
  if (damaged || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, tone.brass, [[x - 0.85, 0.02, z - 0.2], [x - 0.85, 0.8, z - 0.2], [x + 0.85, 0.8, z - 0.2], [x + 0.85, 0.02, z - 0.2]], 0.12);
      k.rod('paint', 0xc8381c, [x - 0.2, 0.8, z - 0.2], [x + 0.2, 0.8, z - 0.2], 0.17, 0.17, 20);
      k.box('shade', 0x0c1114, [x + 0.42, 0.83, z - 0.09], [0.3, 0.035, 0.04], { rot: [0, 0, 0.25], bevel: 0 });
      // Clean water that got out: what is made here stays behind its glass.
      k.add('glass', tone.water, new T.CylinderGeometry(0.5, 0.56, 0.012, 26).scale(1.4, 1, 0.62).translate(x + 0.2, 0.012, z + 0.18));
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
    if (state === 'repair') { scaffold(k, x - 0.28, z - 1.42, 1.1, 0.9, [1.5, 3], NIGHT); floodlight(k, x - 0.1, z + 1.7, NIGHT); }
    // One side pane of the lowest pod is broken: boards close it.
    k.part('boarded pane', () => { const p = PODS[0], a = 1.575, r = POD.glass + 0.06; for (let i = 0; i < 4; i++) k.box('concrete', i % 2 ? 0x9a7a4c : 0x856740, [p.x + Math.sin(a) * r, p.floor + 0.7 + i * 0.86, p.z + Math.cos(a) * r], [0.05, 0.56, 2.3], { rot: [0.1 * (i % 2 ? 1 : -1), a - Math.PI / 2, 0], bevel: 0.008 }); });
  }
  if (state === 'refit') {
    // The glass of the recipe that is being fitted, out of its reactor.
    k.part('spare glass', () => {
      const y = 0.98, r = kind === 0 ? 0.36 : kind === 1 ? 0.44 : 0.13;
      if (kind === 1) { k.add('glass', 0xf2e6d8, new T.SphereGeometry(r, 30, 20).translate(x, y + 0.08, z)); for (const h of [-0.2, 0, 0.2]) k.add('steel', 0xb8683a, new T.TorusGeometry(Math.sqrt(r * r - h * h) + 0.02, 0.018, 8, 34).rotateX(Math.PI / 2).translate(x, y + 0.08 + h, z)); k.rod('paint', tone.brass, [x, y - 0.4, z], [x, y - 0.34, z], 0.2, 0.2, 22); }
      else for (const d of kind === 0 ? [0] : [-0.3, 0, 0.3]) { k.add('glass', 0xd8ecf2, new T.CylinderGeometry(r, r, 1.7, 28, 1, true).rotateZ(Math.PI / 2).translate(x, y, z + d)); for (const s of [-1, 1]) flangeOf(k, [x + s * 0.85, y, z + d], [1, 0, 0], r + 0.03); }
      const low = kind === 1 ? y - 0.4 : y - r;
      for (const s of kind === 1 ? [-0.18, 0.18] : [-0.5, 0.5]) { for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.42], [x + s, low - 0.03, z + d * 0.16], 0.028, 0.028, 7); k.box('paint', hue.hazard, [x + s, low - 0.018, z], [0.09, 0.03, 0.8]); }
      k.rod('paint', deep, [x - 0.6, 0.12, z + 0.3], [x + 0.6, 0.12, z + 0.3], 0.06, 0.06, 12);
    });
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x - 0.3, z + 1.7, NIGHT);
    k.part('tool chest', () => { k.box('paint', tone.cobalt, [x + 0.7, 0.36, z + 1.5], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 0.7, y, z + 1.76], [0.6, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    scaffold(k, x - 0.28, z - 1.42, 1.1, 0.9, [1.6, 3], NIGHT);
    floodlight(k, x - 0.7, z + 2.65, NIGHT); floodlight(k, x + 1.5, z - 0.5, NIGHT);
    k.part('building stores', () => k.at([x + 0.25, 0, z + 1.2], 0, (a) => {
      pallet(a, 1.5, 1.05);
      for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('concrete', tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]);
    }));
    barrier(k, x + 0.25, z + 1.2, 1.1, 0.75, NIGHT);
  }
}

/** A red or amber frame round something that is empty, or full. */
function frame(k: Kit, color: number, x: number, y: number, z: number, w: number, h: number) {
  const t = 0.07, ink = glow(color).multiplyScalar(0.55);
  for (const s of [-1, 1]) { k.box('beacon', ink, [x + s * (w - t) / 2, y, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', ink, [x, y + s * (h - t) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
}
/** The lenses that burn in each state. A change shows some of them and hides others. */
export function lineLamps(m: Matter, root: T.Group) {
  const column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    stackLens(k, i, DESK);
    if (state === 'full') frame(k, 0xffa21c, RACK.x, (RACK.top + 0.1) / 2, RACK.z + RACK.depth / 2 + 0.05, RACK.width + 0.08, RACK.top + 0.02);
  }));
  const short = [
    lens(m, root, 'Lamp water', (k) => { const { x, z, width: w, height: h } = TANK; frame(k, 0xff2f20, x + 0.02, h * 0.51, z + w * 0.44 + 0.15, w * 0.33 + 0.42, h * 0.46 + 0.34); }),
    lens(m, root, 'Lamp ingredient', (k) => frame(k, 0xff2f20, JARS.x, (JARS.top + 0.1) / 2, JARS.z + JARS.depth / 2 + 0.05, JARS.width + 0.08, JARS.top + 0.02)),
  ];
  return ({ state, feeds }: LabFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && state === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
