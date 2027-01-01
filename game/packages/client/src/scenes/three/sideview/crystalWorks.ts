/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
import * as T from 'three';
import type { CrystalFacts, CrystalState } from '../../../interior/crystal';
import { tint } from './crystalLooks';
import { baysOf, BED, STACK, STORE, TROUBLE } from './crystalPlan';
import type { Kit } from './kit';
import { hue } from './machines';
import type { Matter } from './matter';
import { barrier, BURN, floodlight, glow, lens, scaffold } from './waterWorks';

/** The lamps of a site keep their light when the place sleeps. */
const NIGHT = 34;

/** One bar of an arm out of its place, lying along the room with its joints. */
function bar(k: Kit, x: number, y: number, z: number, long: number, shell: number) {
  k.box('panel', shell, [x, y, z], [long - 0.3, 0.22, 0.2], { bevel: 0.035 });
  for (const s of [-1, 1]) k.rod('paint', tint.brass, [x + (s * long) / 2, y, z - 0.15], [x + (s * long) / 2, y, z + 0.15], 0.13, 0.13, 18);
}
const trestles = (k: Kit, x: number, z: number, high: number) => { for (const s of [-0.6, 0.6]) { for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.26], [x + s, high - 0.03, z + d * 0.06], 0.028, 0.028, 7); k.box('paint', hue.hazard, [x + s, high, z], [0.09, 0.04, 0.36]); } };

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function siteProps(k: Kit, { state, damaged }: CrystalFacts, level: number, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, power = lit ? 7 : NIGHT;
  if (damaged || state === 'repair') {
    k.part('broken guard', () => {
      // The guard of an arm, torn off, in what ran out of its pipe.
      k.add('glass', tint.blue, new T.CylinderGeometry(0.8, 0.86, 0.012, 26).scale(1.15, 1, 0.42).translate(x, 0.012, z));
      k.box('panel', tint.pearl, [x - 0.42, 0.335, z], [0.92, 0.34, 0.07], { rot: [0.18, 0.1, 0.32] }); k.box('panel', tint.pearl, [x + 0.42, 0.235, z + 0.06], [0.8, 0.34, 0.07], { rot: [0.5, -0.12, -0.12] });
      k.rod('paint', tint.brass, [x - 0.1, 0.08, z - 0.16], [x + 0.72, 0.08, z - 0.22], 0.05, 0.05, 14);
      k.rod('paint', 0xc8381c, [x - 0.76, 0.06, z + 0.12], [x - 0.5, 0.06, z + 0.2], 0.05, 0.05, 12);
    });
    barrier(k, x, z, hx, hz, power);
    if (state === 'repair') { scaffold(k, x - 0.1, z - 1.75, 1.6, 0.8, [1.35], NIGHT); floodlight(k, x + 1.9, z - 0.6, NIGHT); }
  }
  if (state === 'refit') {
    k.part('new head', () => {
      trestles(k, x, z, 1.03);
      k.rod('panel', tint.frost, [x - 0.8, 1.23, z], [x + 0.2, 1.23, z], 0.17, 0.15, 20); k.rod('paint', tint.brass, [x + 0.2, 1.23, z], [x + 0.32, 1.23, z], 0.17, 0.17, 20); k.rod('paint', tint.carbon, [x + 0.32, 1.23, z], [x + 0.85, 1.23, z], 0.13, 0.05, 20);
      for (const s of [-0.5, -0.3, -0.1]) k.rod('paint', tint.red, [x + s, 1.23, z], [x + s + 0.05, 1.23, z], 0.176, 0.176, 20);
    });
    barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x + 1.9, z - 0.6, NIGHT);
    k.part('tool chest', () => { k.box('paint', 0xa33a20, [x + 2.9, 0.33, z], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 2.9, y, z + 0.26], [0.6, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    // The bars of the next arm wait where one looks first.
    k.part('bars of an arm', () => { trestles(k, x, z, 0.62); bar(k, x, 0.76, z, 1.75, tint.pearl); for (const s of [-0.4, 0.4]) k.box('concrete', 0x8a6a45, [x + s, 0.98, z], [0.12, 0.22, 0.2]); bar(k, x, 1.21, z, 1.5, tint.frost); });
    barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x + 1.9, z - 0.6, NIGHT);
    // The next bay grows at the end of the last one, beside its store and clear of the roofs.
    const at = baysOf(level).at(-1)! + STORE.x + 2.3;
    scaffold(k, at, STORE.z, 1.6, 0.8, [1.7, 3.4], NIGHT); floodlight(k, at + 0.1, STORE.z + 1.5, NIGHT);
    floodlight(k, BED.x - 7.5, BED.z + 6.5, NIGHT);
  }
}

/** The states of an extractor that has its crew: it is the same place, with other lamps. From the top of the column down. */
export const lineStates = ['dry', 'full', 'paused', 'running'] as const satisfies readonly CrystalState[];
/** The lenses that burn in each state. A change only shows some of them and hides others. */
export function lineLamps(m: Matter, root: T.Group, level: number) {
  const lenses = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    const { x, z, step } = STACK, y = STACK.y + (3 - i) * step;
    k.rod('beacon', glow(BURN[i]!), [x, y + 0.02, z], [x, y + step - 0.02, z], 0.07, 0.07, 16);
    // A full store says so itself, beside its glass.
    if (state === 'full') for (const x0 of baysOf(level)) { const { width: w, height: h } = STORE, at = [x0 + STORE.x + w * 0.31, h * 0.79] as const, face = STORE.z + w * 0.44; k.rod('beacon', glow(BURN[i]!), [...at, face + 0.075], [...at, face + 0.13], 0.09, 0.08, 16); }
  }));
  return ({ state }: CrystalFacts, lit: boolean) => {
    let changed = false;
    lenses.forEach((o, i) => { const on = lit && state === lineStates[i]; if (o.visible !== on) { o.visible = on; changed = true; } });
    return changed;
  };
}
