/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
import * as T from 'three';
import type { FarmFacts, FarmLineState } from '../../../interior/farm';
import { mastAt, vesselNo } from './farmLines';
import { paintOf } from './farmBeds';
import type { LinePlace } from './farmCrew';
import { DESK, LINE, linesAt, TROUBLE } from './farmPlan';
import type { Kit } from './kit';
import { hue, lamp, pallet } from './machines';
import type { Matter } from './matter';
import { pipe } from './waterLine';
import { barrier, floodlight, glow, lens, lineStates, scaffold, stackLens } from './waterWorks';

/** The lamps of a site keep their light when the hall sleeps, as in the water plant. */
const NIGHT = 34;
const cone = (k: Kit, x: number, z: number) => k.part('cones', () => {
  k.box('rubber', hue.dark, [x, 0.02, z], [0.34, 0.04, 0.34]);
  k.rod('paint', 0xd9541e, [x, 0.04, z], [x, 0.3, z], 0.12, 0.06, 14);
  k.rod('paint', 0xe7e2d2, [x, 0.3, z], [x, 0.42, z], 0.06, 0.036, 14);
  k.rod('paint', 0xd9541e, [x, 0.42, z], [x, 0.54, z], 0.036, 0.012, 14);
});

/** A machine taken apart: its frame on the floor under the torch, its drum on the hoist, its panels against the wall. */
export function refitSite(k: Kit, x: number, power: number) {
  k.part('open machine', () => {
    k.box('concrete', 0x8d8e80, [x + 4.6, 0.05, -8.35], [7.6, 0.1, 1.6], { bevel: 0.03 });
    // The frame that the fitter welds. Its front edge is under the torch.
    for (const z of [-6.3, -7.1]) k.box('steel', 0x8a9294, [x + 2.4, 0.13, z], [3.2, 0.14, 0.14]);
    for (const dx of [0.87, 1.9, 2.9, 3.93]) k.box('steel', 0x8a9294, [x + dx, 0.13, -6.7], [0.14, 0.14, 0.66]);
    for (const dx of [0.87, 3.93]) for (const z of [-6.3, -7.1]) k.box('steel', 0x7e8b88, [x + dx, 0.03, z], [0.24, 0.06, 0.24]);
    // Uprights without their panels.
    for (const dx of [1.3, 3.4, 5.6, 7.7]) for (const z of [-8.95, -7.75]) k.girder('paint', 0x6d777b, [x + dx, 0.1, z], [x + dx, 1.5, z], 0.1, 0.1);
    for (const z of [-8.95, -7.75]) k.girder('paint', 0x6d777b, [x + 1.25, 1.55, z], [x + 7.75, 1.55, z], 0.1, 0.1);
    for (const [dx, c] of [[6.0, 0xc8381c], [6.12, 0x23468c], [6.24, 0xd9cf4a]] as const) k.hose('rubber', c, [[x + dx, 1.5, -7.75], [x + dx + 0.1, 1.0, -7.6], [x + dx, 0.5, -7.55], [x + dx + 0.2, 0.18, -7.5]], 0.022, 14, 6);
    for (let i = 0; i < 3; i++) k.box('panel', paintOf.enamel, [x + 5.1 + i * 0.1, 0.72, -9.35 + i * 0.09], [1.5, 1.2, 0.04], { rot: [-0.09, 0, 0] });
  });
  k.part('hoist', () => {
    for (const dx of [4.75, 7.45]) { for (const s of [-1, 1]) k.rod('paint', hue.hazard, [x + dx, 0.04, -7.0 + s * 0.42], [x + dx, 3.0, -7.0], 0.045, 0.045, 10); k.box('paint', hue.hazard, [x + dx, 0.5, -7.0], [0.06, 0.06, 0.76]); }
    k.girder('paint', hue.hazard, [x + 4.6, 3.06, -7.0], [x + 7.6, 3.06, -7.0], 0.2, 0.14);
    k.box('machine', hue.dark, [x + 6.1, 2.8, -7.0], [0.3, 0.32, 0.24], { bevel: 0.04 });
    k.rod('steel', hue.steel, [x + 6.1, 1.72, -7.0], [x + 6.1, 2.64, -7.0], 0.014, 0.014, 6);
    for (const s of [-1, 1]) k.rod('steel', hue.steel, [x + 6.1, 1.74, -7.0], [x + 6.1 + s * 0.42, 1.32, -7.0], 0.012, 0.012, 6);
    k.rod('steel', 0xb4bcba, [x + 5.55, 1.1, -7.0], [x + 6.65, 1.1, -7.0], 0.24, 0.24, 26);
    for (const s of [-1, 1]) k.rod('paint', paintOf.copper, [x + 6.1 + s * 0.46, 1.1, -7.0], [x + 6.1 + s * 0.54, 1.1, -7.0], 0.29, 0.29, 26);
  });
  for (const dx of [0.45, 5.5, 8.2]) cone(k, x + dx, -6.05);
  k.part('tool chest', () => { k.box('paint', 0xa33a20, [x + 7.1, 0.36, -5.95], [0.8, 0.62, 0.46], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 7.1, y, -5.715], [0.6, 0.02, 0.02], { bevel: 0 }); });
  floodlight(k, x + 0.2, -7.2, power, 'beacon');
}

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function siteProps(k: Kit, { state, damaged }: FarmFacts, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, power = lit ? 7 : NIGHT;
  if (damaged || state === 'repair') {
    k.part('split pipe', () => {
      pipe(k, paintOf.water, [[x - 0.7, 0.02, z - 0.42], [x - 0.7, 0.8, z - 0.42], [x + 0.7, 0.8, z - 0.42], [x + 0.7, 0.02, z - 0.42]], 0.11);
      k.rod('paint', 0xc8381c, [x - 0.2, 0.8, z - 0.42], [x + 0.2, 0.8, z - 0.42], 0.17, 0.17, 20);
      for (const s of [-0.13, 0.13]) k.box('steel', hue.steel, [x + s, 0.98, z - 0.42], [0.05, 0.1, 0.12]);
      k.add('glass', 0x3fb4dc, new T.CylinderGeometry(0.62, 0.7, 0.012, 26).scale(1, 1, 0.62).translate(x, 0.012, z + 0.12));
    });
    barrier(k, x, z, hx, hz, power);
    if (state === 'repair') { scaffold(k, x + 0.9, z - 2.1, 1.1, 0.9, [1.5, 3], NIGHT); floodlight(k, x + 1.9, z - 1.3, NIGHT); }
  }
  if (state === 'works') {
    // The site stands before the terraces, in the first view: the way there is free, nobody serves.
    const at = 22.9, front = -5.2;
    scaffold(k, at, front, 2.7, 1, [1.9, 3.8, 5.7], NIGHT);
    floodlight(k, at - 2.4, front + 1, NIGHT); floodlight(k, at + 2.3, front + 0.8, NIGHT);
    for (const [dx, tall] of [[-1.35, 3], [0.45, 2]] as const) k.part('building stores', () => k.at([at + dx, 0, front + 2.5], 0, (a) => {
      pallet(a, 1.5, 1.05);
      for (let i = 0; i < tall; i++) for (const s of [-0.34, 0.34]) a.box('concrete', 0xb7b7a4, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]);
    }));
    barrier(k, at - 0.5, front + 2.4, 1.9, 1.05, NIGHT);
  }
}

/** Red on top for what is missing, blue in the middle for a stop, green below for work. */
const signal: Record<FarmLineState, number> = { missing: 0, slowed: 0, stopped: 1, running: 2, refit: -1, idle: -1 };
const MAST = [0xff2f20, 0x49a8ff, 0x5cf1a0] as const;
/** The lenses of the desk, of each mast and of each container. A change only shows some and hides others. */
export function farmLamps(m: Matter, root: T.Group, places: readonly LinePlace[], level: number) {
  const at = linesAt(level), stack = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => stackLens(k, i, DESK)));
  const lines = places.map((place, i) => {
    if (place === 'free') return { masts: [], short: [] };
    const masts = place === 'line' ? ['short', 'stopped', 'running'].map((name, j) => lens(m, root, `Lamp line ${i + 1} ${name}`, (k) => { const [x, y, z] = mastAt(at[i]!, j); k.rod('beacon', glow(MAST[j]!), [x, y + 0.01, z], [x, y + LINE.mast.step - 0.06, z], 0.085, 0.085, 18); })) : [];
    const { vessels: v } = LINE;
    const short = v.at.map((dx, j) => lens(m, root, 'Lamp feed ' + vesselNo(i, j), (k) => {
      // A frame of red light round the glass that has run low.
      const x = at[i]! + dx, y = v.y + v.height * 0.51, z = v.z + v.width * 0.44 + 0.05, w = v.width * 0.33 + 0.3, h = v.height * 0.46 + 0.2;
      for (const s of [-1, 1]) { lamp(k, 0xff2f20, 7, [x + (s * w) / 2, y, z], [0.045, h, 0.045], 'beacon'); lamp(k, 0xff2f20, 7, [x, y + (s * h) / 2, z], [w, 0.045, 0.045], 'beacon'); }
    }));
    return { masts, short };
  });
  return ({ state, lines: now }: FarmFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    stack.forEach((o, i) => show(o, lit && state === lineStates[i]));
    lines.forEach(({ masts, short }, i) => {
      const line = now[i];
      if (!line) return;
      // A line that makes less than it should still works: both its lamps burn.
      masts.forEach((o, j) => show(o, lit && (signal[line.state] === j || (line.state === 'slowed' && j === 2))));
      short.forEach((o, j) => show(o, lit && line.feeds[j]!.short));
    });
    return changed;
  };
}
