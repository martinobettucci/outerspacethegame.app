/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
import * as T from 'three';
import type { ProbeFacts, ProbeState } from '../../../interior/probe';
import type { Kit } from './kit';
import type { Matter } from './matter';
import { CONSOLE, ORE, SILICON, TROUBLE } from './probePlan';
import { umbilical } from './probeStand';
import { barrier, floodlight, glow, lens, scaffold, stackLens } from './waterWorks';
import { tone } from './workshopLooks';

/** Light of a site: it has the pad for itself while nothing else burns. [TUNE] */
const NIGHT = 34, DAY = 7;
/** What says works, damage or repair before a word is read. */
export function siteProps(k: Kit, { state, damaged }: Pick<ProbeFacts, 'state' | 'damaged'>) {
  const works = state === 'works', repair = state === 'repair', { x, z, hx, hz } = TROUBLE;
  if (!works && !repair && !damaged) return;
  barrier(k, x, z, hx, hz, works || repair ? NIGHT / 2 : DAY);
  if (works) k.part('new panels', () => {
    // Shell of the new booster, flat on two beams.
    for (const s of [-1, 1]) k.box('concrete', 0x9a7a4c, [x + s * 0.5, 0.06, z], [0.12, 0.12, 0.8], { bevel: 0.01 });
    for (let i = 0; i < 5; i++) k.box('panel', tone.pearl, [x, 0.17 + i * 0.11, z], [1.5 - i * 0.04, 0.1, 0.78], { bevel: 0.02 });
  });
  else k.part('broken arm', () => {
    k.at([x + 0.72, 0.19, z + 0.12], Math.PI / 2 + 0.12, (a) => umbilical(a, 1.4, 0, 0));
    k.box('paint', tone.cobalt, [x - 0.62, 0.12, z - 0.2], [0.3, 0.12, 0.14], { rot: [0.2, 0.8, 0.1], bevel: 0.02 }); for (let i = 0; i < 5; i++) k.box('steel', 0x59646a, [x - 0.4 + i * 0.22, 0.025, z + 0.38 - (i % 2) * 0.1], [0.1, 0.04, 0.05], { rot: [0, i, 0], bevel: 0.008 });
  });
  if (!works && !repair) return;
  // Behind the pad and at the right of the tower, clear of the arms and of both stairs.
  scaffold(k, 22.9, -10.9, 1.9, 1, works ? [1.7, 3.3, 4.9] : [1.7, 3.3], DAY);
  if (works) scaffold(k, 17.2, -10.9, 1.9, 1, [1.7, 3.3, 4.9], DAY);
  floodlight(k, 16.35, -3.35, NIGHT, 'beacon');
  if (works) floodlight(k, 25.4, -3.35, NIGHT, 'beacon');
}

/** The lens of the console that burns in each state, from the top down. */
const COLUMN = { missing: 0, allowance: 1, paused: 2, running: 3 } as const satisfies Partial<Record<ProbeState, number>>;
/** The lamps of the four states, and a red frame round the gauge of a good that lacks. */
export function stateLamps(m: Matter, root: T.Group) {
  const column = Object.entries(COLUMN).map(([state, i]) => ({ state, o: lens(m, root, 'Lamp ' + state, (k) => stackLens(k, i, CONSOLE)) }));
  const short = [ORE, SILICON].map(({ x, z, width: w, height: h }, i) => lens(m, root, i ? 'Lamp silicon' : 'Lamp ore', (k) => {
    const ink = glow(0xff2f20).multiplyScalar(0.55), t = 0.07, wide = w * 0.33 + 0.42, high = h * 0.46 + 0.34, y = h * 0.51, front = z + w * 0.44 + 0.15;
    for (const s of [-1, 1]) { k.box('beacon', ink, [x + 0.02 + (s * (wide - t)) / 2, y, front], [t, high, 0.03], { bevel: 0 }); k.box('beacon', ink, [x + 0.02, y + (s * (high - t)) / 2, front], [wide - 2 * t, t, 0.03], { bevel: 0 }); }
  }));
  return ({ state, feeds }: ProbeFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    for (const { state: of, o } of column) show(o, lit && state === of);
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
