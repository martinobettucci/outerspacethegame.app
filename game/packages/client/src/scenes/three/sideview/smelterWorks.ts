/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
import * as T from 'three';
import type { SmelterFacts } from '../../../interior/smelter';
import type { Kit } from './kit';
import { hue, lamp, pallet, stand } from './machines';
import type { Matter } from './matter';
import { steels, type Steel } from './smelterLines';
import { BENCH, DESK, DUTY, FEED, FEEDS, linesAt, RACK, racksAt, STAND_Z, STANDS, TROUBLE } from './smelterPlan';
import { STAND_TOP } from './storeCrew';
import { pipe } from './waterLine';
import { barrier, floodlight, glow, lens, lineStates, scaffold, serviceLamp, stackLens } from './waterWorks';

/** The lamps of a site keep their light when the smelter sleeps. */
const NIGHT = 34;

/** One lamp for the floor of the furnace, one for its deck, one for each line: nobody crosses anybody to reach theirs. */
export const dutyLamps = (level: number) => [
  { post: DUTY.post, lamp: { ...DUTY.hall, y: DUTY.y } }, { post: DUTY.deckPost, lamp: DUTY.deck },
  ...linesAt(level).map((x) => ({ post: { x: x + DUTY.linePost.x, z: DUTY.linePost.z }, lamp: { x: x + DUTY.line.x, y: DUTY.y, z: DUTY.line.z } })),
];

/** Bench where a sample of each cast is looked at, the stands of the small cases, and the duty lamps. */
export function posts(k: Kit, level: number, steel: Steel | undefined, on: number) {
  k.part('sample bench', () => k.at([BENCH.x, 0, BENCH.z], 0, (a) => {
    for (const s of [-0.86, 0.86]) for (const d of [-0.28, 0.28]) a.box('steel', 0x7d878a, [s, (BENCH.top - 0.05) / 2, d], [0.06, BENCH.top - 0.05, 0.06]);
    a.box('tiles', 0xd9ddd6, [0, BENCH.top - 0.03, 0.02], [1.94, 0.06, 0.8]); a.box('machine', 0x56645f, [0.55, 1.12, -0.2], [0.5, 0.34, 0.3]); lamp(a, 0x7affbb, 1.6 * on, [0.55, 1.16, -0.045], [0.34, 0.16, 0.01]);
    // Cut samples of what is made now, bar or slab.
    if (steel) for (let i = 0; i < 4; i++) a.box('steel', steels[steel].color, [-0.74 + i * 0.24, BENCH.top + steels[steel].size[1] / 2, -0.2], [Math.min(0.2, steels[steel].size[0]), steels[steel].size[1], 0.16], { bevel: 0.008 });
  }));
  let n = 0;
  if (steel) for (const x of linesAt(level)) for (const s of STANDS) k.part('case stand ' + n++, () => k.at([x + s, 0, STAND_Z], 0, (a) => stand(a, STAND_TOP)));
  for (const at of dutyLamps(level)) serviceLamp(k, at);
}

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function siteProps(k: Kit, { state, damaged, job }: SmelterFacts, lit: boolean) {
  const { x, z, hx, hz } = TROUBLE, power = lit ? 7 : NIGHT;
  if (damaged || state === 'repair') {
    k.part('leaking pipe', () => {
      // The water that cools the furnace gets out of its pipe.
      pipe(k, 0x2c6c8c, [[x - 0.85, 0.02, z - 0.42], [x - 0.85, 0.86, z - 0.42], [x + 0.85, 0.86, z - 0.42], [x + 0.85, 0.02, z - 0.42]], 0.12);
      k.rod('paint', 0xc8381c, [x - 0.2, 0.86, z - 0.42], [x + 0.2, 0.86, z - 0.42], 0.18, 0.18, 20);
      for (const s of [-0.13, 0.13]) k.box('steel', hue.steel, [x + s, 1.05, z - 0.42], [0.05, 0.1, 0.12]);
      k.add('glass', 0x3fb4dc, new T.CylinderGeometry(0.66, 0.74, 0.012, 26).scale(1.15, 1, 0.6).translate(x + 0.06, 0.012, z + 0.12));
    });
    barrier(k, x, z, hx, hz, power);
    if (state === 'repair') { scaffold(k, x - 0.1, z - 1.6, 1.4, 0.8, [1.2, 2.5], NIGHT); floodlight(k, x - 2.1, z + 0.3, NIGHT); }
  }
  if (state === 'refit') {
    // The moulds of the other steel wait on trestles.
    k.part('new mould', () => {
      for (const s of [-0.6, 0.6]) { for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s, 0.02, z + d * 0.3], [x + s, 0.72, z + d * 0.08], 0.028, 0.028, 7); k.box('paint', hue.hazard, [x + s, 0.73, z], [0.09, 0.05, 0.62]); }
      k.box('machine', 0x57514c, [x, 0.88, z], [1.7, 0.24, 0.8], { bevel: 0.02 });
      const steel = steels[job === 'steel_h' ? 'steel_h' : 'steel_l'], many = steel.each * 2, w = 1.6 / many;
      for (let i = 0; i <= many; i++) k.box('machine', 0x6e6861, [x - 0.8 + i * w, 1.05, z], [0.035, 0.1, 0.74], { bevel: 0 });
      for (const s of [-1, 1]) k.box('machine', 0x6e6861, [x, 1.05, z + s * 0.38], [1.66, 0.1, 0.04], { bevel: 0 });
    });
    barrier(k, x, z, hx, hz, NIGHT); floodlight(k, x - 2.1, z - 0.3, NIGHT); floodlight(k, x + 1.9, z - 0.8, NIGHT);
    k.part('tool chest', () => { k.box('paint', 0xa33a20, [x + 1.55, 0.33, z + 0.05], [0.5, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 1.55, y, z + 0.31], [0.36, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    // Firebricks for the next stove, and the scaffold from which it goes up.
    scaffold(k, x + 0.35, z - 1.6, 2, 0.9, [1.9, 3.8], NIGHT); floodlight(k, x - 2.1, z - 0.2, NIGHT); floodlight(k, x + 2, z - 0.8, NIGHT);
    for (const [dx, tall] of [[-0.62, 4], [0.62, 3]] as const) k.part('firebricks', () => k.at([x + dx, 0, z], 0, (a) => { pallet(a, 1.05, 0.9); for (let i = 0; i < tall; i++) for (let j = 0; j < 4; j++) a.box('concrete', (i + j) % 3 ? 0xb5643e : 0x9a4f30, [-0.36 + j * 0.24 + (i % 2) * 0.02, 0.24 + i * 0.17, 0], [0.225, 0.16, 0.8], { bevel: 0.01 }); }));
    barrier(k, x, z, hx + 0.1, hz, NIGHT);
  }
}

/** The lenses of the desk, of each glass and of the racks. A change only shows some and hides others. */
export function smelterLamps(m: Matter, root: T.Group, level: number, feeds: number) {
  const stack = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    stackLens(k, i, DESK);
    // Full racks say so themselves, on the highest tier.
    if (state === 'full') for (const { x, y } of racksAt(level).filter((a, _, all) => !all.some((b) => b.x === a.x && b.y > a.y))) for (const s of [-1, 1]) k.rod('beacon', glow(0xffa21c), [x + s * (RACK.half - 0.04), y + RACK.tier + 0.012, RACK.z + RACK.deep - 0.05], [x + s * (RACK.half - 0.04), y + RACK.tier + 0.17, RACK.z + RACK.deep - 0.05], 0.08, 0.06, 16);
  }));
  const short = FEEDS.slice(0, feeds).map((f, i) => lens(m, root, 'Lamp feed ' + (i + 1), (k) => {
    // A frame of red light round the glass that has run low.
    const y = FEED.height * 0.51, z = f.z + FEED.width * 0.44 + 0.05, w = FEED.width * 0.33 + 0.3, h = FEED.height * 0.46 + 0.2;
    for (const s of [-1, 1]) { lamp(k, 0xff2f20, 7, [f.x + (s * w) / 2, y, z], [0.07, h, 0.045], 'beacon'); lamp(k, 0xff2f20, 7, [f.x, y + (s * h) / 2, z], [w, 0.07, 0.045], 'beacon'); }
  }));
  return ({ state, feeds: now }: SmelterFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    stack.forEach((o, i) => show(o, lit && state === lineStates[i]));
    short.forEach((o, i) => show(o, lit && !!now[i]?.short));
    return changed;
  };
}
