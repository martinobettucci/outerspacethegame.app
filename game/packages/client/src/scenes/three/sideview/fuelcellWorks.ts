/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
import * as T from 'three';
import type { FuelcellFacts } from '../../../interior/fuelcell';
import { insulator, sliceRadius, tone } from './fuelcellLooks';
import { DESK, endOf, RACK, SILO, STORE_DX, TROUBLE } from './fuelcellPlan';
import { cuts } from '../architecture/factoryCycles';
import { facets } from './crystalLooks';
import type { Kit } from './kit';
import { hue, pallet } from './machines';
import type { Matter } from './matter';
import { STORE } from './refineryPlan';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';

/** The lamps of a site keep their light when the hall sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of the crew. */
export function siteProps(k: Kit, { state, damaged, crystal }: FuelcellFacts, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE;
  if (state === 'repair' || (damaged && state !== 'works' && state !== 'refit')) {
    k.part('broken insulator', () => {
      // The foot still stands with two sheds. The rest lies beside it with its cable.
      k.box('steel', hue.dark, [x - 0.5, 0.06, z - 0.1], [0.7, 0.12, 0.6]); insulator(k, [x - 0.5, 0.12, z - 0.1], 0.5, 0.26, 2);
      k.rod('steel', hue.steel, [x - 0.06, 0.25, z + 0.06], [x + 0.72, 0.25, z + 0.2], 0.06, 0.06, 10);
      for (const u of [0.12, 0.42, 0.72]) k.rod('tiles', tone.terra, [x - 0.06 + 0.78 * u, 0.25, z + 0.06 + 0.14 * u], [x + 0.1 + 0.78 * u, 0.25, z + 0.09 + 0.14 * u], 0.25, 0.14, 18);
      for (const [a, b, s] of [[-0.05, 0.42, 0.1], [0.24, -0.3, 0.13], [0.62, -0.26, 0.09], [-0.85, 0.36, 0.08]] as const) k.box('tiles', tone.terra, [x + a, s / 2, z + b], [s * 1.7, s, s], { rot: [0, a * 5, 0] });
      k.hose('rubber', 0x20262b, [[x - 0.5, 0.64, z - 0.1], [x - 0.42, 0.9, z - 0.2], [x - 0.1, 0.55, z - 0.4], [x + 0.14, 0.12, z - 0.46], [x + 0.4, 0.06, z - 0.47], [x + 0.9, 0.06, z - 0.4]], 0.035, 20, 8);
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
    if (state === 'repair') { scaffold(k, x + 2.4, z - 0.1, 1.5, 0.9, [1.5, 3], NIGHT); floodlight(k, x - 1.9, z + 0.3, NIGHT); }
  }
  if (state === 'refit') {
    // The die of the press for the new crystal: its hole has the outline of the slice.
    k.part('press die', () => {
      const { sides, twist, body } = cuts[crystal], r = sliceRadius(crystal) * 1.25;
      k.rod('steel', 0x9aa3a6, [x, 0.92, z - 0.07], [x, 0.92, z + 0.07], 0.52, 0.52, 40); k.rod('steel', tone.brass, [x, 0.92, z + 0.07], [x, 0.92, z + 0.085], 0.47, 0.47, 40);
      k.add('panel', body, facets(r, r, 0.03, sides, twist).rotateX(Math.PI / 2).translate(x, 0.92, z + 0.085));
      for (const s of [-0.34, 0.34]) { for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.3], [x + s, 0.46, z + d * 0.1], 0.028, 0.028, 7); k.box('paint', hue.hazard, [x + s, 0.47, z], [0.12, 0.05, 0.34]); }
    });
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x - 1.9, z + 0.3, NIGHT);
    k.part('tool chest', () => { k.box('paint', tone.cobalt, [x + 1.76, 0.36, z - 0.2], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 1.76, y, z + 0.06], [0.6, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    scaffold(k, x + 1.05, z - 0.35, 2.4, 0.9, [1.75, 3.5], NIGHT);
    floodlight(k, x - 1.65, z + 0.2, NIGHT); floodlight(k, x + 3.4, z + 0.6, NIGHT);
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
export function lineLamps(m: Matter, root: T.Group, level: number) {
  const column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    stackLens(k, i, DESK);
    if (state === 'full') frame(k, 0xffa21c, endOf(level) + STORE_DX, 2.02, STORE.z + STORE.depth / 2 + 0.03, STORE.width + 0.08, 3.96);
  }));
  const short = [
    lens(m, root, 'Lamp crystal', (k) => frame(k, 0xff2f20, RACK.x, (RACK.low + RACK.top) / 2 + 0.02, RACK.z + RACK.depth / 2 + 0.075, RACK.width + 0.14, RACK.top - RACK.low + 0.2)),
    lens(m, root, 'Lamp silicon', (k) => { const { x, z, width: w, height: h } = SILO; frame(k, 0xff2f20, x + 0.02, h * 0.51, z + w * 0.44 + 0.15, w * 0.33 + 0.42, h * 0.46 + 0.34); }),
  ];
  return ({ state, feeds }: FuelcellFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && state === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
