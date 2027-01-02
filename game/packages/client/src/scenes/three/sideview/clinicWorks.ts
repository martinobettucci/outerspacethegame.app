/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
import * as T from 'three';
import type { ClinicFacts } from '../../../interior/clinic';
import { hubOf, SHELF, shelvesAt, TROUBLE } from './clinicPlan';
import { tone } from './clinicShell';
import type { Kit } from './kit';
import { pallet } from './machines';
import type { Matter } from './matter';
import { pipe } from './waterLine';
import { barrier, floodlight, glow, lens, scaffold } from './waterWorks';

/** The lamps of a site keep their light when the hall sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, on the forecourt, off the ways of everybody. Drawn from the hub. */
export function siteProps(k: Kit, { state, damaged }: Pick<ClinicFacts, 'state' | 'damaged'>, lit: boolean) {
  const { u: x, v: z, hx, hz } = TROUBLE;
  if (damaged || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, tone.mint, [[x - 0.7, 0.02, z - 0.1], [x - 0.7, 0.8, z - 0.1], [x + 0.7, 0.8, z - 0.1], [x + 0.7, 0.02, z - 0.1]], 0.11);
      k.rod('paint', 0xc8381c, [x - 0.18, 0.8, z - 0.1], [x + 0.18, 0.8, z - 0.1], 0.16, 0.16, 20);
      k.box('shade', 0x0c1114, [x + 0.38, 0.83, z], [0.26, 0.035, 0.04], { rot: [0, 0, 0.25], bevel: 0 });
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
  }
  if (state === 'works') {
    // A bed in its wrapping: it is not in its place yet.
    k.part('new bed', () => {
      k.box('machine', tone.slate, [x, 0.22, z], [1.1, 0.4, 0.5]); k.box('panel', tone.pearl, [x, 0.5, z], [1.7, 0.14, 0.7], { bevel: 0.04 }); k.box('panel', tone.pearl, [x - 0.8, 0.8, z], [0.08, 0.46, 0.72]);
      k.box('glass', 0xdfe8e6, [x + 0.05, 0.66, z], [1.6, 0.18, 0.74], { bevel: 0.05 }); for (const s of [-0.45, 0.45]) k.box('paint', tone.terracotta, [x + s, 0.6, z], [0.06, 0.32, 0.76], { bevel: 0 });
    });
    k.part('building stores', () => k.at([6.2, 0, 7.7], 0.2, (a) => { pallet(a, 1.5, 1.05); for (let i = 0; i < 3; i++) for (const s of [-0.34, 0.34]) a.box('concrete', tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]); }));
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x + 1.35, z + 1.1, NIGHT);
  }
  if (state === 'works' || state === 'repair') { scaffold(k, -x - 2.45, z - 0.35, 1.3, 0.8, [1.5, 3], NIGHT); floodlight(k, -x - 1.5, z + 1.15, NIGHT); }
}

/** The red frame round each set of shelves: it burns while the medicine of the world is used up. */
export function shelfFrames(m: Matter, root: T.Group, level: number) {
  const t = 0.07, ink = () => glow(0xff2f20).multiplyScalar(0.55), w = SHELF.width + 0.12, h = SHELF.top, y = h / 2 + 0.07, z = SHELF.z + SHELF.depth / 2 + 0.05;
  const frames = shelvesAt.map((u) => hubOf(level) + u).map((x, i) => lens(m, root, 'Lamp shelf ' + (i + 1), (k) => {
    for (const s of [-1, 1]) { k.box('beacon', ink(), [x + (s * (w - t)) / 2, y, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', ink(), [x, y + (s * (h - t)) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
  }));
  return ({ shelves }: Pick<ClinicFacts, 'shelves'>, lit: boolean) => {
    let changed = false;
    frames.forEach((o, i) => { const on = lit && shelves[i]!.short; if (o.visible !== on) { o.visible = on; changed = true; } });
    return changed;
  };
}
