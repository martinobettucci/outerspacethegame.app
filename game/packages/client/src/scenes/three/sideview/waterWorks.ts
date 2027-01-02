/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
import * as T from 'three';
import type { WaterFacts, WaterState } from '../../../interior/roomPlan';
import { Kit } from './kit';
import { hue, lamp, pallet } from './machines';
import type { Matter } from './matter';
import { flangeOf, pipe, STACK, tone } from './waterLine';
import { cappedAt, lampOf, DESK, FEED, FEEDS, SERVICE, tanksAt, TROUBLE } from './waterPlan';

/** The lamps of a site keep their light when the hall sleeps: the stage takes
 * most of it away from every lamp of a room without service. */
const NIGHT = 34;

export function barrier(k: Kit, x: number, z: number, hx: number, hz: number, power: number) {
  k.part('barrier', () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) {
      k.box('steel', hue.dark, [x + s * hx, 0.03, z + d * hz], [0.34, 0.06, 0.34]);
      k.rod('paint', hue.hazard, [x + s * hx, 0.06, z + d * hz], [x + s * hx, 1.06, z + d * hz], 0.03, 0.03, 8);
    }
    for (const y of [0.55, 0.96]) {
      for (let i = 0, n = Math.round(hx * 5); i < n; i++) k.box('paint', i % 2 ? 0xe7e2d2 : 0xc8381c, [x - hx + ((i + 0.5) * 2 * hx) / n, y, z + hz], [(2 * hx) / n, 0.13, 0.03], { bevel: 0 });
      for (const s of [-1, 1]) k.box('paint', 0xe7e2d2, [x + s * hx, y, z], [0.03, 0.13, 2 * hz]);
    }
    for (const s of [-1, 1]) {
      k.rod('machine', hue.dark, [x + s * hx, 1.06, z + hz], [x + s * hx, 1.12, z + hz], 0.07, 0.07, 12);
      k.rod('beacon', new T.Color(0xff8a1c).multiplyScalar(power), [x + s * hx, 1.12, z + hz], [x + s * hx, 1.27, z + hz], 0.06, 0.045, 14);
    }
  });
}
export function scaffold(k: Kit, x: number, z: number, wide: number, deep: number, decks: readonly number[], power: number) {
  const top = decks.at(-1)! + 1.05;
  k.part('scaffold', () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) { k.rod('steel', 0xa6adad, [x + (s * wide) / 2, 0.02, z + (d * deep) / 2], [x + (s * wide) / 2, top, z + (d * deep) / 2], 0.03, 0.03, 8); k.box('steel', hue.dark, [x + (s * wide) / 2, 0.02, z + (d * deep) / 2], [0.2, 0.04, 0.2]); }
    let last = 0.1;
    for (const y of decks) {
      for (let i = 0; i < 3; i++) k.box('concrete', 0x9a7a4c, [x, y, z + (i - 1) * deep * 0.31], [wide + 0.3, 0.045, deep * 0.29], { bevel: 0.006 });
      for (const h of [0.5, 1]) k.rod('steel', 0xa6adad, [x - wide / 2, y + h, z + deep / 2], [x + wide / 2, y + h, z + deep / 2], 0.022, 0.022, 7);
      k.rod('steel', 0x8d9595, [x - wide / 2, last, z - deep / 2], [x + wide / 2, y - 0.05, z - deep / 2], 0.02, 0.02, 7);
      last = y + 0.08;
    }
    for (const s of [-1, 1]) lamp(k, hue.warm, power, [x + s * wide * 0.36, top - 0.12, z + deep / 2 + 0.06], [0.34, 0.2, 0.06]);
  });
}
/** `stuff`: a site inside a hall that stands keeps its light, as a beacon does. */
export function floodlight(k: Kit, x: number, z: number, power: number, stuff: 'lamp' | 'beacon' = 'lamp') {
  k.part('floodlight', () => {
    for (let i = 0; i < 3; i++) { const a = 0.5 + (i * Math.PI * 2) / 3; k.rod('steel', 0x7e8788, [x + Math.cos(a) * 0.42, 0.02, z + Math.sin(a) * 0.42], [x, 0.75, z], 0.02, 0.02, 6); }
    k.rod('steel', 0x7e8788, [x, 0.75, z], [x, 2.15, z], 0.025, 0.025, 8);
    k.box('paint', hue.hazard, [x, 2.3, z], [0.62, 0.34, 0.14]);
    lamp(k, hue.white, power, [x, 2.3, z + 0.08], [0.54, 0.26, 0.02], stuff);
  });
}
/** A length of the return pipe, out of its place. */
function spool(k: Kit, x: number, y: number, z: number, long: number) {
  k.part('pipe spool', () => {
    k.rod('paint', 0x7d58b8, [x - long / 2, y, z], [x + long / 2, y, z], 0.17, 0.17, 20);
    for (const s of [-1, 1]) flangeOf(k, [x + (s * long) / 2, y, z], [1, 0, 0], 0.26);
    for (const s of [-0.32, 0.32]) for (const d of [-1, 1]) k.rod('paint', hue.hazard, [x + s * long, 0.02, z + d * 0.28], [x + s * long, y - 0.19, z + d * 0.09], 0.028, 0.028, 7);
    for (const s of [-0.32, 0.32]) k.box('paint', hue.hazard, [x + s * long, y - 0.185, z], [0.09, 0.03, 0.4]);
  });
}

/** What tells a state at first sight. Nothing here moves, and every place is off the walks. */
export function siteProps(k: Kit, facts: WaterFacts, level: number, lit: boolean) {
  const { state, damaged } = facts, { x, z, hx, hz } = TROUBLE, power = lit ? 7 : NIGHT;
  if (damaged || state === 'repair') {
    k.part('leaking pipe', () => {
      pipe(k, tone.pipe, [[x - 0.95, 0.02, z - 0.5], [x - 0.95, 0.82, z - 0.5], [x + 0.95, 0.82, z - 0.5], [x + 0.95, 0.02, z - 0.5]], 0.13);
      k.rod('paint', 0xc8381c, [x - 0.2, 0.82, z - 0.5], [x + 0.2, 0.82, z - 0.5], 0.19, 0.19, 20);
      for (const s of [-0.13, 0.13]) k.box('steel', hue.steel, [x + s, 1.02, z - 0.5], [0.05, 0.1, 0.12]);
      // The water that got out.
      k.add('glass', tone.water, new T.CylinderGeometry(0.72, 0.8, 0.012, 26).scale(1.25, 1, 0.62).translate(x + 0.08, 0.012, z + 0.1));
    });
    barrier(k, x, z, hx, hz, power);
    if (state === 'repair') { scaffold(k, x - 0.15, z + 1.75, 1.5, 0.8, [1.5, 3], NIGHT); floodlight(k, x + 2.3, z + 0.7, NIGHT); }
  }
  if (state === 'refit') {
    spool(k, x, 0.86, z, 1.9);
    barrier(k, x, z, hx, hz, NIGHT);
    floodlight(k, x + 3, z + 0.7, NIGHT);
    k.part('tool chest', () => { k.box('paint', 0xa33a20, [x + 1.88, 0.36, z - 0.42], [0.8, 0.62, 0.5], { bevel: 0.04 }); for (const y of [0.2, 0.36, 0.52]) k.box('steel', 0x9aa3a6, [x + 1.88, y, z - 0.16], [0.6, 0.02, 0.02], { bevel: 0 }); });
  }
  if (state === 'works') {
    // The site stands over the well where the next tank comes. At the last level it stands before a tank.
    const well = cappedAt(level)[0], { x: at, z: over } = well ?? { x: 14.66, z: -7.05 }, near = -4.35;
    scaffold(k, at, over, well ? 3.6 : 1.9, well ? 3.3 : 0.6, well ? [1.9, 3.8] : [1.5, 3], NIGHT);
    floodlight(k, at - 2.1, near + 0.3, NIGHT); floodlight(k, at + 2.4, near, NIGHT);
    for (const [dx, high] of [[-0.85, 3], [0.85, 2]] as const) k.part('building stores', () => k.at([at + dx, 0, near + 0.05], 0, (a) => {
      pallet(a, 1.5, 1.05);
      for (let i = 0; i < high; i++) for (const s of [-0.34, 0.34]) a.box('concrete', tone.ivory, [s, 0.3 + i * 0.3, 0], [0.62, 0.28, 0.86]);
    }));
    barrier(k, at, near, 1.75, 0.75, NIGHT);
  }
}

/** The lamp under which the crew waits while the line stands: a post beside the pump desk, an arm over the way. */
export function serviceLamp(k: Kit, place: { post: { x: number; z: number }; lamp: { x: number; y: number; z: number } } = SERVICE) {
  const { post: { x, z }, lamp: at } = place, top = at.y + 0.42;
  k.part('service lamp', () => {
    k.box('steel', hue.dark, [x, 0.04, z], [0.38, 0.08, 0.38]);
    k.rod('paint', tone.iron, [x, 0.08, z], [x, top, z], 0.07, 0.05, 16);
    k.rod('paint', hue.hazard, [x, 0.9, z], [x, 1.1, z], 0.074, 0.074, 16);
    k.rod('paint', tone.iron, [x, top - 0.04, z], [at.x, top - 0.04, at.z], 0.04, 0.035, 12);
    k.rod('paint', tone.iron, [x, top - 0.75, z], [x + (at.x - x) * 0.3, top - 0.05, z + (at.z - z) * 0.3], 0.022, 0.022, 8);
    k.rod('machine', hue.dark, [at.x, at.y + 0.1, at.z], [at.x, top, at.z], 0.11, 0.06, 14);
    k.rod('paint', hue.hazard, [at.x, at.y - 0.08, at.z], [at.x, at.y + 0.16, at.z], 0.36, 0.14, 20, false);
    k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [at.x, at.y - 0.06, at.z], [at.x, at.y - 0.03, at.z], 0.31, 0.31, 20);
  });
}

/** The states of a line that has its crew: it is the same place, with other lamps. From the top of the column down. */
export const lineStates = ['missing', 'full', 'paused', 'running'] as const satisfies readonly WaterState[];
export const BURN = [0xff2f20, 0xffa21c, 0x49a8ff, 0x5cf1a0] as const;
/** A lit lens, out until a reading shows it. */
export function lens(m: Matter, root: T.Group, name: string, draw: (k: Kit) => void) { const k = new Kit(); k.part('burning lens', () => draw(k)); const o = m.mesh(k, name); o.visible = false; root.add(o); return o; }
export const glow = (c: number) => new T.Color(c).multiplyScalar(8);
/** One lens of the column of a desk, the first state on top. */
export function stackLens(k: Kit, i: number, desk: { x: number; z: number } = DESK) {
  const x = desk.x + STACK.x, z = desk.z + STACK.z, y = STACK.y + (3 - i) * STACK.step;
  // The one that names the cause burns on when the hall goes dark.
  k.rod('beacon', glow(BURN[i]!), [x, y + 0.02, z], [x, y + STACK.step - 0.02, z], 0.07, 0.07, 16);
}
/** The lenses that burn in each state. A change only shows some of them and hides others. */
export function lineLamps(m: Matter, root: T.Group, level: number) {
  const column = lineStates.map((state, i) => lens(m, root, 'Lamp ' + state, (k) => {
    stackLens(k, i);
    if (state === 'full') for (const t of tanksAt(level)) { const l = lampOf(t); k.rod('lamp', glow(BURN[i]!), [l.x, l.y + 0.01, l.z], [l.x, l.y + 0.25, l.z], 0.14, 0.11, 16); }
  }));
  const short = FEEDS.map((f, i) => lens(m, root, 'Lamp feed ' + (i + 1), (k) => {
    const x = f.x + FEED.width * 0.31, y = FEED.height * 0.79, z = f.z + FEED.width * 0.44;
    k.rod('lamp', glow(0xff2f20), [x, y, z + 0.065], [x, y, z + 0.13], 0.14, 0.12, 18);
  }));
  return ({ state, feeds }: WaterFacts, lit: boolean) => {
    let changed = false;
    const show = (o: T.Object3D, on: boolean) => { if (o.visible !== on) { o.visible = on; changed = true; } };
    column.forEach((o, i) => show(o, lit && state === lineStates[i]));
    short.forEach((o, i) => show(o, lit && feeds[i]!.short));
    return changed;
  };
}
