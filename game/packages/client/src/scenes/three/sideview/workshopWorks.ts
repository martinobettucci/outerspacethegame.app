/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
import * as T from 'three';
import type { WorkshopFacts, WorkshopState } from '../../../interior/workshop';
import type { Kit } from './kit';
import { pallet } from './machines';
import type { Matter } from './matter';
import { pipe } from './waterLine';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';
import { tone } from './workshopLooks';
import { CELLS, deskAt, SILO, STEEL, troubleAt } from './workshopPlan';

/** The lamps of a site keep their light when the hall sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of the crew. */
export function siteProps(k: Kit, level: number, { state, damaged }: Pick<WorkshopFacts, 'state' | 'damaged'>, lit: boolean) {
  const { x, z, hx, hz } = troubleAt(level);
  if (damaged || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, tone.brass, [[x - 0.7, 0.02, z - 0.1], [x - 0.7, 0.8, z - 0.1], [x + 0.7, 0.8, z - 0.1], [x + 0.7, 0.02, z - 0.1]], 0.11);
      k.rod('paint', 0xc8381c, [x - 0.18, 0.8, z - 0.1], [x + 0.18, 0.8, z - 0.1], 0.16, 0.16, 20);
      k.box('shade', 0x0c1114, [x + 0.38, 0.83, z], [0.26, 0.035, 0.04], { rot: [0, 0, 0.25], bevel: 0 });
      // Cooling water that got out.
      k.add('glass', 0x2f6f7a, new T.CylinderGeometry(0.44, 0.5, 0.012, 26).scale(1.4, 1, 0.55).translate(x + 0.12, 0.012, z + 0.18));
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
  }
  if (state === 'works') {
    // The frame of a couch that is not in its place yet.
    k.part('new couch frame', () => {
      for (const s of [-1, 1]) { k.rod('steel', tone.brass, [x - 0.8, 0.72, z + s * 0.3], [x + 0.8, 0.72, z + s * 0.3], 0.025, 0.025, 12); for (const d of [-0.55, 0.55]) k.rod('paint', tone.ochre, [x + d, 0.02, z + s * 0.38], [x + d, 0.69, z + s * 0.28], 0.028, 0.028, 8); }
      k.box('panel', tone.pearl, [x, 0.84, z], [1.6, 0.18, 0.62], { bevel: 0.04 });
    });
    k.part('building stores', () => k.at([x + 2.6, 0, z + 1.9], 0, (a) => {
      pallet(a, 1.5, 1.05);
      for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('concrete', tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]);
    }));
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x + 1.45, z + 1.2, NIGHT);
  }
  if (state === 'works' || state === 'repair') { scaffold(k, x - 2.45, z + 0.2, 1.4, 0.8, [1.5, 3], NIGHT); floodlight(k, x - 1.4, z + 1.1, NIGHT); }
}

/** A red frame round a stock that is missing. */
function frame(k: Kit, x: number, y: number, z: number, w: number, h: number) {
  const t = 0.07, ink = () => glow(0xff2f20).multiplyScalar(0.55);
  for (const s of [-1, 1]) { k.box('beacon', ink(), [x + (s * (w - t)) / 2, y, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', ink(), [x, y + (s * (h - t)) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
}
/** The lens of the column for each state. Nothing asked for: no lens burns. */
export const burns: Partial<Record<WorkshopState, (typeof lineStates)[number]>> = { missing: 'missing', room: 'full', suspended: 'paused', queued: 'paused', running: 'running' };
/** The lenses that burn in each state. A change shows some of them and hides others. */
export function workshopLamps(m: Matter, root: T.Group, level: number) {
  const desk = deskAt(level), column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => stackLens(k, i, desk)));
  const short = [
    lens(m, root, 'Lamp steel_l', (k) => frame(k, STEEL.x, STEEL.top / 2 + 0.03, STEEL.z + STEEL.depth / 2 + 0.03, STEEL.width + 0.08, STEEL.top - 0.04)),
    lens(m, root, 'Lamp silicon', (k) => { const { x, z, width: w, height: h } = SILO; frame(k, x + 0.02, h * 0.51, z + w * 0.44 + 0.15, w * 0.33 + 0.42, h * 0.46 + 0.34); }),
    lens(m, root, 'Lamp fuel_cells', (k) => frame(k, CELLS.x, CELLS.top / 2 + 0.03, CELLS.z + CELLS.depth / 2 + 0.03, CELLS.width + 0.08, CELLS.top - 0.04)),
  ];
  return ({ state, feeds }: Pick<WorkshopFacts, 'state' | 'feeds'>, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && burns[state] === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
