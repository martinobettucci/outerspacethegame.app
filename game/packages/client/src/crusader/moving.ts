/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { paint as p, TAU } from '../scenes/three/atelier';
import { Kit } from '../scenes/three/sideview/kit';
import type { Place } from './layout';
import { light, sides } from './plating';
import type { Deck } from './manifest';

export const tool = { article: 'item', vehicles: 'unit', hulls: 'ship' } as const;
export type Job = keyof typeof tool;
const rust = 0x9a422b;
const copper = 0xc36a3d;

/** The gunhouse pivots above the fixed race. The twin barrels share a
 * recoil carriage. A stopped mount is still a physical object. */
export function turret() {
  const base = new Kit(), carriage = new Kit(), flash = new Kit(), fault = new Kit();
  base.rod('tiles', p.carbon, [0, 0, 0], [0, 0.84, 0], 4.4, 4.3, 18);
  base.box('panel', p.slate, [-0.62, 2.26, 0], [6.8, 2.88, 6.84], { bevel: 0.85 });
  base.box('paint', rust, [-1.04, 3.9, 0], [5.53, 0.62, 5.41], { bevel: 0.13 });
  for (const s of sides) {
    base.box('panel', p.frost, [-0.32, 2.33, s * 3.26], [6.25, 2.5, 0.88],
      { rot: [-0.23 * s, 0, 0], bevel: 0.29 });
    base.box('steel', p.joint, [2.77, 2.54, s * 1.47], [0.83, 1.97, 2.14]);
    const z = s * 1.47;
    carriage.rod('steel', p.carbon, [0, 0, z], [5.28, 0.49, z], 0.63, 0.42, 12);
    carriage.rod('paint', p.frost, [0, 0, z], [1.73, 0.16, z], 0.8, 0.68, 12);
    carriage.rod('steel', copper, [2.44, 0.23, z], [2.87, 0.27, z], 0.64, 0.61, 12);
    carriage.rod('tiles', p.steel, [4.57, 0.42, z], [5.31, 0.49, z], 0.57, 0.56, 12);
    carriage.rod('shade', p.black, [5.3, 0.49, z], [5.36, 0.5, z], 0.41, 0.4, 12);
    flash.rod('lamp', light(p.amber, 5), [5.36, 0.5, z], [5.45, 0.51, z], 0.34, 0.34, 12);
    fault.box('lamp', light(p.red), [-0.83, 4.33, 0], [4.7, 0.23, 0.54], { rot: [0, s * 0.73, 0] });
  }
  return { base, carriage, flash, fault };
}

export function hoist(kind: Job) {
  const k = new Kit();
  if (kind === 'hulls') {
    // Bridge on top of both runway rails. The lifting block travels in
    // the open centre above the highest rib of the keel.
    k.girder('paint', p.ochre, [0, 0.68, -9.48], [0, 0.68, 9.48], 1.26, 2.2);
    for (const s of sides) {
      k.box('machine', p.steel, [0, 0.53, 8.44 * s], [4.16, 1.04, 1.81]);
      k.rod('steel', p.carbon, [0, 0.12, 1.36 * s], [0, -4.48, 1.36 * s], 0.094);
    }
    k.box('machine', p.slate, [0, 0.96, 0], [3.38, 1.91, 4.65]);
    k.box('paint', p.ochre, [0, -4.59, 0], [1.41, 0.61, 4.4]);
    k.box('paint', p.joint, [0.71, -4.59, 0], [0.08, 0.42, 3.58]);
  } else {
    const w = kind === 'vehicles' ? 5.6 : 8.9;
    k.box('machine', p.steel, [0, 0.3, 0], [w, 1.5, 9.4], { bevel: 0.36 });
    k.box('paint', kind === 'article' ? rust : p.mint, [0, -0.58, 0], [w - 0.3, 0.34, 8.61]);
    for (const s of sides) {
      k.box('steel', p.slate, [0, 0.48, 5.7 * s], [w * 0.74, 0.85, 2.12]);
      k.rod('steel', p.frost, [0, 0.48, 6.2 * s], [0, 3.25, 6.2 * s], 0.57);
      k.rod('paint', copper, [0, 2.76, 6.2 * s], [0, 3.62, 6.2 * s], 0.76);
    }
  }
  return k;
}

/** A paid blank grows along its bed, away from the ready vehicles. */
export function blank(kind: Job) {
  const k = new Kit();
  if (kind === 'hulls') {
    k.box('machine', p.slate, [0, 0.48, 0], [22, 0.96, 7.38]);
    for (let i = 0; i < 10; i++) {
      const x = -10.3 + i * 2.22, w = 4.6 - Math.max(0, i - 6) * 0.58;
      for (const s of sides)
        k.girder('steel', i % 3 ? p.steel : copper, [x, 0.91, s * 2.1], [x, 3.6, s * w], 0.53, 0.34);
    }
  } else {
    k.box('steel', p.slate, [0, 0.66, 0], [6.6, 1.32, 6.65], { bevel: 0.32 });
    for (const s of sides) k.box('paint', copper, [0, 1.41, s * 2.61], [6, 0.22, 0.46]);
  }
  return k;
}

export function workLight(kind: Job) {
  const k = new Kit(), w = kind === 'article' ? 8 : kind === 'vehicles' ? 4 : 11;
  for (const s of sides) {
    k.box('lamp', light(p.amber, 3), [0, 10.36, 8.665 * s], [w, 0.24, 0.26]);
    k.box('lamp', light(p.amber), [0, kind === 'hulls' ? 1.96 : 2.01, s * 5.8], [w * 1.43, 0.07, 0.42]);
  }
  return k;
}

/** The hull reports aggregate damage. The width of the black seam shows
 * its extent without assigning an impact to any particular shop. */
export function scars() {
  const k = new Kit();
  for (const s of sides) {
    k.box('shade', p.black, [0, -2.91, s * 50.97], [141, 2.6, 0.24]);
    for (let i = -15; i <= 15; i++) {
      const x = i * 4.43;
      k.box('steel', i % 3 ? p.joint : copper, [x, -2.95, s * 51.14],
        [3.56, 2.48 + 0.69 * Math.cos(i * 5), 0.27], { rot: [0, 0, Math.sin(i * 4.7) * 0.31] });
      if (Math.abs(i % 3) === 1) k.box('lamp', light(p.red, 1.42), [x, -2.94, s * 51.32], [1.68, 0.34, 0.16]);
    }
  }
  return k;
}

export function lamps(k: Kit, { kind, box: b, i }: Place, deck: Deck) {
  const station = deck.battle?.station;
  if (kind === 'escorts' && deck.escorts.length)
    for (const s of sides) k.box('lamp', light(p.blue), [b.x + 3 * s, b.y + 8.49, b.z], [1.24, 0.4, 1.24]);
  if (kind === 'bridge' && station?.sensors)
    k.box('lamp', light(p.red), [b.x - 4, b.y + 26.65, 0], [1.85, 0.23, 7.1]);
  if (kind === 'gun' && deck.ready && !station?.guns)
    for (let j = -2; j < 3; j++) {
      const a = TAU * j / 18;
      k.box('lamp', light(p.amber), [b.x + Math.cos(a) * 5.36, b.y + 2.07, b.z + Math.sin(a) * 5.36],
        [0.18, 0.22, 1.09], { rot: [0, -a, 0] });
    }
  if (kind === 'part') {
    const fit = deck.fit[i]!, run = deck.ship.conversions[fit];
    if (run?.runPct || run?.processEndsAtMs || (fit.startsWith('beacon_transponder') && deck.ship.transponderOn))
      k.box('lamp', light(p.blue), [b.x, b.y + 0.06, b.z + 4.17], [5.1, 0.12, 0.31]);
  }
}
