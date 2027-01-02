/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 */
import * as T from 'three';
import type { YardFacts, YardState } from '../../../interior/yard';
import type { Kit } from './kit';
import { pallet } from './machines';
import type { Matter } from './matter';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';
import { tone } from './workshopLooks';
import { BAY, BAYS, deskAt, troubleAt } from './yardPlan';

/** The lamps of a site keep their light when the yard sleeps, as in the water plant. */
const NIGHT = 34;

/** What tells a state at first sight, in the first view and off the ways of the crew. */
export function siteProps(k: Kit, level: number, { state, damaged }: Pick<YardFacts, 'state' | 'damaged'>, lit: boolean) {
  const { x, z, hx, hz } = troubleAt();
  if (damaged || state === 'repair') {
    // A girder of the gantry has come down: bent, on the floor, with what it broke.
    k.part('fallen girder', () => {
      k.girder('paint', tone.ochre, [x - 1.05, 0.2, z + 0.12], [x + 0.1, 0.24, z - 0.02], 0.34, 0.26); k.girder('paint', tone.ochre, [x + 0.1, 0.24, z - 0.02], [x + 0.98, 0.72, z - 0.2], 0.34, 0.26);
      for (const [dx, dz, r] of [[-0.6, -0.3, 0.12], [0.55, 0.3, 0.1], [0.85, 0.12, 0.07], [-0.15, 0.36, 0.08]] as const) k.box('concrete', 0x7b7973, [x + dx, r * 0.55, z + dz], [r * 2.2, r * 1.1, r * 1.8], { rot: [0, dx * 3, 0], bevel: 0.03 });
    });
    barrier(k, x, z, hx, hz, lit ? 7 : NIGHT);
  }
  if (state === 'works') {
    k.part('new girders', () => { for (let i = 0; i < 3; i++) k.girder('paint', i % 2 ? tone.ochre : 0xc98f35, [x - 1.05, 0.34 + (i > 1 ? 0.36 : 0), z - 0.24 + (i % 2) * 0.44], [x + 1.05, 0.34 + (i > 1 ? 0.36 : 0), z - 0.24 + (i % 2) * 0.44], 0.34, 0.26); for (const s of [-0.7, 0.7]) k.box('concrete', 0x8a6a45, [x + s, 0.08, z], [0.14, 0.16, 0.9]); });
    k.part('building stores', () => k.at([x + 3, 0, z + 1.6], 0, (a) => { pallet(a, 1.5, 1.05); for (let i = 0; i < 2; i++) for (const s of [-0.34, 0.34]) a.box('panel', tone.pearl, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]); }));
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x + 1.72, z + 1.33, NIGHT);
  }
  if (state === 'works' || state === 'repair') { scaffold(k, x - 2.75, z + 0.1, 1.5, 0.9, [1.6, 3.2, 4.8], NIGHT); floodlight(k, x - 1.5, z + 1.2, NIGHT); }
  if (state === 'refit') {
    // The engine setting changes: the covers of the three engines wait where the first view shows them.
    k.part('engine hoods', () => { for (const [i, c] of [tone.cobalt, 0xb0541c, tone.mint].entries()) { k.rod('paint', c, [x - 0.8 + i * 0.8, 0.02, z], [x - 0.8 + i * 0.8, 1.15, z], 0.34, 0.34, 24); k.rod('steel', tone.brass, [x - 0.8 + i * 0.8, 1.15, z], [x - 0.8 + i * 0.8, 1.21, z], 0.36, 0.3, 24); } });
    barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x + 1.72, z + 1.33, NIGHT); floodlight(k, x - 1.72, z + 1.33, NIGHT);
  }
}

/** A red frame round a bay whose good is missing. */
function frame(k: Kit, x: number, y: number, z: number, w: number, h: number) {
  const t = 0.09, ink = () => glow(0xff2f20).multiplyScalar(0.55);
  for (const s of [-1, 1]) { k.box('beacon', ink(), [x + (s * (w - t)) / 2, y, z], [t, h, 0.03], { bevel: 0 }); k.box('beacon', ink(), [x, y + (s * (h - t)) / 2, z], [w - 2 * t, t, 0.03], { bevel: 0 }); }
}
/** The lens of the column for each state. Nothing asked for: no lens burns. */
export const burns: Partial<Record<YardState, (typeof lineStates)[number]>> = { missing: 'missing', delivery: 'full', paused: 'paused', suspended: 'paused', queued: 'paused', running: 'running' };
/** The lenses that burn in each state. A change shows some of them and hides others. */
export function yardLamps(m: Matter, root: T.Group, level: number) {
  const desk = deskAt(), column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => stackLens(k, i, desk)));
  const short = BAYS.map(({ x, width }, i) => lens(m, root, 'Lamp ' + ['steel_l', 'steel_h', 'fuel_cells'][i], (k) => frame(k, x, BAY.top / 2 + 0.04, BAY.z + BAY.depth / 2 + 0.03, width + 0.06, BAY.top - 0.02)));
  return ({ state, feeds }: Pick<YardFacts, 'state' | 'feeds'>, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && burns[state] === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
