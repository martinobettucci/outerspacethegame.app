/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
import * as T from 'three';
import type { MineFacts, MineState } from '../../../interior/mine';
import { Kit } from './kit';
import { hue } from './machines';
import type { Matter } from './matter';
import { DESK, galleriesOf, STACK, surfaceOf, TROUBLE, type Spot } from './minePlan';
import { chance } from './water';
import { barrier, floodlight, scaffold } from './waterWorks';

/** The lamps of a site keep their light when the mine sleeps. */
const NIGHT = 34;

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function siteProps(k: Kit, { state, damaged, look }: MineFacts, level: number, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, S = surfaceOf(level), top = galleriesOf(level)[0]!, power = lit ? 7 : NIGHT;
  if (damaged || state === 'repair') k.at([0, top, 0], 0, () => {
    k.part('fallen rock', () => {
      // A prop that gave way: one half stands, the other lies on what came down.
      k.box('steel', hue.dark, [x - 0.62, 0.03, z], [0.26, 0.06, 0.26]); k.box('concrete', 0x7a5c38, [x - 0.62, 0.52, z], [0.16, 0.94, 0.16]);
      k.box('concrete', 0x8f6c42, [x - 0.02, 0.6, z + 0.02], [1.5, 0.15, 0.15], { rot: [0, 0.12, -0.42] });
      k.box('paint', 0xc8381c, [x - 0.62, 0.86, z], [0.18, 0.1, 0.18]);
      for (let i = 0; i < 15; i++) { const r = 0.1 + 0.15 * chance(i, 1); k.add('rock', i % 2 ? 0x4a4643 : 0x5c5650, new T.IcosahedronGeometry(r, 0).translate(x + 0.2 + (chance(i, 2) - 0.5) * 1.2, r * 0.75 + (i > 9 ? 0.2 : 0), z + (chance(i, 3) - 0.5) * 0.34)); }
    });
    barrier(k, x, z, hx, hz, power);
    if (state === 'repair') { scaffold(k, x, z - 1.7, 1.9, 0.9, [1.25], NIGHT); floodlight(k, x - 1.9, z - 0.7, NIGHT); }
  });
  if (state === 'refit') k.at([0, S, 0], 0, () => {
    k.part('new head', () => {
      for (const s of [-0.62, 0.62]) for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.26], [x + s, 0.72, z + d * 0.06], 0.028, 0.028, 7);
      for (const s of [-0.62, 0.62]) k.box('paint', hue.hazard, [x + s, 0.73, z], [0.09, 0.04, 0.4]);
      if (look === 'hydrogen' || look === 'oxygen' || look === 'deuterium') { k.rod('steel', 0x9aa5a8, [x - 0.9, 0.92, z], [x + 0.9, 0.92, z], 0.17, 0.17, 20); for (const s of [-0.86, 0, 0.86]) k.rod('paint', 0xa33a20, [x + s, 0.92, z], [x + s + 0.07, 0.92, z], 0.26, 0.26, 20); }
      else { k.rod('machine', 0x4b5458, [x - 0.95, 0.96, z], [x + 0.4, 0.96, z], 0.16, 0.19, 18); k.rod('steel', 0xb9c1c3, [x + 0.4, 0.96, z], [x + 0.98, 0.96, z], 0.28, 0.12, 9); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.rod('steel', hue.hazard, [x + 0.62, 0.96 + Math.sin(a) * 0.22, z + Math.cos(a) * 0.22], [x + 0.78, 0.96 + Math.sin(a) * 0.24, z + Math.cos(a) * 0.24], 0.04, 0.012, 6); } }
    });
    barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x - 1.9, z - 0.5, NIGHT); floodlight(k, x + 2, z - 0.7, NIGHT);
    k.part('tool chest', () => { k.box('paint', 0xa33a20, [x - 2.9, 0.33, z], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x - 2.9, y, z + 0.26], [0.6, 0.02, 0.02], { bevel: 0 }); });
  });
  if (state === 'works') {
    // The steel of the next gallery waits in the hall, where one looks first.
    k.at([0, S, 0], 0, () => {
      k.part('steel of a gallery', () => {
        for (const s of [-0.7, 0.7]) k.box('concrete', 0x7a5c38, [x + s, 0.08, z], [0.16, 0.16, 0.66]);
        for (let i = 0; i < 9; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2; k.box('paint', i % 2 ? 0x5b6a70 : 0x6c7d84, [x, 0.25 + row * 0.18, z + (i - [1.5, 5, 7.5][row]!) * 0.17], [2, 0.16, 0.15]); }
        for (const s of [-0.5, 0.5]) k.box('paint', hue.hazard, [x + s, 0.43, z], [0.06, 0.56, 0.69]);
      });
      barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x - 1.9, z - 0.5, NIGHT); floodlight(k, x + 2, z - 0.7, NIGHT);
    });
    // The lowest gallery grows first, at its far end.
    scaffold(k, 29.5, -5.75, 2.4, 0.9, [1.2], NIGHT); floodlight(k, 26.6, -3.6, NIGHT); floodlight(k, 31.9, -3.2, NIGHT);
    k.part('rubble', () => { for (let i = 0; i < 26; i++) { const r = 0.12 + 0.2 * chance(i, 1); k.add('rock', i % 3 ? 0x4a4643 : 0x5c5650, new T.IcosahedronGeometry(r, 0).translate(29.4 + (chance(i, 2) - 0.5) * 2.2, r * 0.7 + (i > 16 ? 0.28 : 0), -2.9 + (chance(i, 3) - 0.5) * 0.9)); } });
    barrier(k, 29.4, -2.9, 1.7, 0.95, NIGHT);
  }
}

/** The states of a mine that has its crew: it is the same mine, with other lamps. From the top of the column down. */
export const lineStates = ['dry', 'full', 'paused', 'running'] as const satisfies readonly MineState[];
const BURN = [0xff2f20, 0xffa21c, 0x49a8ff, 0x5cf1a0] as const;
/** The lenses that burn in each state. A change only shows some of them and hides others. */
export function lineLamps(m: Matter, root: T.Group, level: number, spots: readonly Spot[]) {
  const S = surfaceOf(level), glow = (c: number) => new T.Color(c).multiplyScalar(8);
  const lenses = lineStates.map((state, i) => {
    const k = new Kit(), x = DESK.x + STACK.x, z = DESK.z + STACK.z, y = S + STACK.y + (3 - i) * STACK.step;
    k.part('burning lens', () => {
      k.rod('beacon', glow(BURN[i]!), [x, y + 0.02, z], [x, y + STACK.step - 0.02, z], 0.07, 0.07, 16);
      // A full store says so itself, beside its glass.
      if (state === 'full') for (const s of spots) k.rod('beacon', glow(BURN[i]!), [s.x + s.width * 0.31, S + s.y + s.height * 0.79, s.z + s.width * 0.44 + 0.075], [s.x + s.width * 0.31, S + s.y + s.height * 0.79, s.z + s.width * 0.44 + 0.13], 0.09, 0.08, 16);
    });
    const o = m.mesh(k, 'Lamp ' + state);
    o.visible = false;
    root.add(o);
    return o;
  });
  return ({ state }: MineFacts, lit: boolean) => {
    let changed = false;
    lenses.forEach((o, i) => { const on = lit && state === lineStates[i]; if (o.visible !== on) { o.visible = on; changed = true; } });
    return changed;
  };
}
