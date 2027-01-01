/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 */
import * as T from 'three';
import { archAt, BED, farmRoom, gateOf, HALL, SIDE_HOUSE, SILOS, SMALL, UPSTAIRS, worksHouse } from './farmPlan';
import type { Plates } from './frame';
import { lowHouse, type HouseLook } from './houses';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { chance } from './water';

/** Colours of the farm seen from the colony: cream ribs and brass on dark blue glass, pale concrete, amber windows. */
export const tone = {
  cream: 0xe2dbc6, brass: 0xb48b53, glass: 0x1d3f66, pale: 0x5f8fb4, concrete: 0x8d8b80, slab: 0x73766f, carbon: 0x2a3138, steel: 0x68737d,
  amber: 0xffc258, blue: 0x59c8ff, red: 0xff4c36, mint: 0x3f9c8c, stripe: 0x1f5f6c, lime: 0xa3cf4e, leaf: 0x3f7a30, vine: 0x2f5a2a,
} as const;
const look = (on: number): HouseLook => ({ wall: 0x7b7b72, frame: tone.cream, roof: tone.concrete, dark: tone.carbon, trim: tone.brass, light: tone.amber, on });

/** The slab under everything, and what hides the light of the sky under it. */
export function ground(k: Kit, level: number) {
  const { length: L, depth: D } = farmRoom(level);
  k.part('Floor', () => k.box('floor', 0x74786f, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}
/** Behind the gate: the way of the tug to the colony. It is a part of the land. */
export function road(k: Kit, level: number) {
  const { depth: D } = farmRoom(level), { x } = gateOf(level);
  k.part('yard', () => {
    k.box('concrete', 0x7c7c74, [x, -0.04, -D - 20], [6.4, 0.06, 39], { bevel: 0 });
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [x + (i % 2 ? 2.5 : -2.5), 0.1, -D - 6 - i * 4], [0.2, 0.2, 0.2], 'beacon');
  });
}

/** Both low houses, and the gate of dispatch. The shutter is down when nobody works. */
export function houses(k: Kit, level: number, lit: boolean) {
  const on = Number(lit), works = worksHouse(level), gate = gateOf(level), D = -SIDE_HOUSE.back;
  lowHouse(k, SIDE_HOUSE, look(on), [{ x0: 1.2, x1: 5.1, y0: 1.7, y1: 3.4 }, { x0: 6.5, x1: 10.4, y0: 1.7, y1: 3.4 }], ['wall', 'open']);
  lowHouse(k, works, look(on), [{ x0: gate.x - gate.width / 2, x1: gate.x + gate.width / 2, y0: 0, y1: gate.height, open: true }], ['open', 'glass']);
  k.part('house', () => {
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.1);
      k.box('machine', tone.carbon, [x, gate.height / 2, -D + 0.24], [0.28, gate.height, 0.3]);
      for (let j = 0; j < 5; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 0.4], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    k.rod('steel', 0x647177, [gate.x - 3, gate.height + 0.28, -D + 0.42], [gate.x + 3, gate.height + 0.28, -D + 0.42], 0.24, 0.24, 20);
    if (!lit) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.1], gate.width, gate.height, 0.24, 0.075);
    // On the roof of the low rooms: the rail of brass, the vents and the hatches of the model.
    const { from, to, over, front, back } = works;
    for (let i = 0, n = Math.round((to - from) / 2.2); i <= n; i++) k.rod('steel', tone.brass, [from + 0.5 + (i * (to - from - 0.7)) / n, over - 0.02, front + 0.02], [from + 0.5 + (i * (to - from - 0.7)) / n, over + 0.62, front + 0.02], 0.026, 0.026, 8);
    k.rod('steel', tone.brass, [from + 0.4, over + 0.62, front + 0.02], [to - 0.1, over + 0.62, front + 0.02], 0.034, 0.034, 8);
    for (let x = from + 4; x < to - 2; x += 6.2) { k.box('panel', tone.cream, [x, over + 0.32, back + 5], [2.4, 0.68, 1.8], { bevel: 0.05 }); for (let i = 0; i < 5; i++) k.box('shade', 0x101418, [x, over + 0.12 + i * 0.1, back + 5.905], [2, 0.04, 0.02], { bevel: 0 }); }
    // Three amber windows at the right end, one step under the roof.
    for (let i = 0; i < 3; i++) lamp(k, tone.amber, 2.6 * on, [to + 0.012, 5.1, front - 3 - i * 3.6], [0.02, 1, 2.2]);
  });
}

/** A piece of an arch along the room, between two angles: `r` to its middle, `deep` outwards, `wide` along the room. */
const arcAlong = (k: Kit, stuff: 'panel' | 'steel' | 'glass', color: number, x: number, a: number, b: number, r: number, deep: number, wide: number, bevel = 0.03) => {
  const mid = (a + b) / 2, far = (r + (stuff === 'glass' ? 0 : deep / 2)) * 2 * Math.tan((b - a) / 2), [y, z] = archAt(mid, r * (stuff === 'glass' ? Math.cos((b - a) / 2) : 1));
  k.box(stuff, color, [x, y, z], [wide, far, deep], { rot: [-mid, 0, 0], bevel });
};
/** The same across the room, for the small vault. */
const arcAcross = (k: Kit, stuff: 'panel' | 'glass', color: number, z: number, a: number, b: number, r: number, deep: number, wide: number) => {
  const mid = (a + b) / 2, far = (r + (stuff === 'glass' ? 0 : deep / 2)) * 2 * Math.tan((b - a) / 2), q = r * (stuff === 'glass' ? Math.cos((b - a) / 2) : 1);
  k.box(stuff, color, [SMALL.x + Math.cos(mid) * q, SMALL.spring + Math.sin(mid) * q, z], [deep, far, wide], { rot: [0, 0, mid], bevel: 0.03 });
};
const STEPS = 14;
/** Glass that closes an end over a roof: a half round, its inner ring and its bars, as on the model. */
function lunette(k: Kit, r: number, at: (u: number, v: number, off?: number) => V3, turn: number, sill: number) {
  k.add('glass', tone.glass, new T.CircleGeometry(r - 0.1, 28, 0, Math.PI).applyMatrix4(new T.Matrix4().makeRotationY(turn)).translate(...at(0, 0)));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI, b = ((i + 1) / 12) * Math.PI, q = r * 0.55;
    k.rod('panel', tone.cream, at(Math.cos(a) * q, Math.sin(a) * q), at(Math.cos(b) * q, Math.sin(b) * q), 0.09, 0.09, 8, false);
  }
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; k.rod('steel', tone.brass, at(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55), at(Math.cos(a) * (r - 0.05), Math.sin(a) * (r - 0.05)), 0.05, 0.05, 8, false); }
  // The straight part between the roof and the foot of the arch.
  const tall = -sill, w = r * 2 - 0.2, c = at(0, sill / 2);
  if (tall > 0.05) k.box('glass', tone.glass, c, turn ? [0.03, tall, w] : [w, tall, 0.03], { bevel: 0 });
  for (const v of [0, ...(tall > 0.05 ? [sill + 0.06] : [])]) k.box('steel', tone.brass, at(0, v), turn ? [0.12, 0.12, w] : [w, 0.12, 0.12], { bevel: 0.01 });
}

/** The great vault: five cream ribs, dark blue glass, brass bars, vents on its ridge. Its front is
 * cut at the eave, where the ribs of the middle end in points: the terraces are open to the viewer. */
export function greatVault(k: Kit, on: number) {
  const { from, to, z, radius: r, spring, bays, rib, eave, stem } = HALL, long = (to - from) / bays, back = z - r;
  k.part('house', () => {
    const cut = (Math.PI - eave) / STEPS;
    for (let b = 0; b <= bays; b++) {
      const end = b === 0 || b === bays, x = from + b * long + (b === 0 ? rib / 2 : b === bays ? -rib / 2 : 0), start = end ? 0 : eave, n = end ? STEPS + 3 : STEPS, step = (Math.PI - start) / n;
      for (let i = 0; i < n; i++) arcAlong(k, 'panel', tone.cream, x, start + i * step, start + (i + 1) * step, r, rib, rib);
      // Pillars: at the back all of them, at the front only the ends.
      k.box('panel', tone.cream, [x, spring / 2, back], [rib, spring, rib], { bevel: 0.03 }); k.box('machine', tone.carbon, [x, 0.12, back], [rib + 0.24, 0.24, rib + 0.2]);
      if (end) { k.box('panel', tone.cream, [x, spring / 2, z + r], [rib, spring, rib], { bevel: 0.03 }); k.box('machine', tone.carbon, [x, 0.12, z + r], [rib + 0.24, 0.24, rib + 0.02]); }
      else { const [y0, z0] = archAt(eave), [y1, z1] = archAt(eave - 0.07); k.rod('panel', tone.cream, [x, y0, z0], [x, y1, z1], rib * 0.58, 0.05, 10); }
    }
    for (let b = 0; b < bays; b++) {
      const x = from + (b + 0.5) * long, wide = long - 0.06;
      // The dark side of the roof looks at the viewer. The sky shows through the glass behind the plants.
      for (let i = 0; i < STEPS; i++) {
        const a = eave + i * cut, front = a + cut / 2 < Math.PI / 2;
        arcAlong(k, 'glass', front ? tone.glass : tone.pale, x, a, a + cut, r, 0.03, wide, 0);
        if (front) for (const s of [1, 2]) arcAlong(k, 'glass', tone.glass, x, a, a + cut, r + s * 0.07, 0.03, wide, 0);
      }
      // The wall at the back: concrete, then glass up to the foot of the arch.
      k.box('panel', tone.concrete, [x, stem / 2, back], [long, stem, 0.24], { bevel: 0.012 });
      k.box('glass', tone.pale, [x, (stem + spring) / 2, back], [wide, spring - stem, 0.03], { bevel: 0 });
      // One vent of the ridge stands open in each bay.
      for (const s of [-1, 1]) k.box('steel', tone.brass, [x, spring + r + 0.3, z + s * 0.62], [long * 0.62, 0.07, 1.05], { rot: [s * (0.24 + 0.2 * (b % 2)), 0, 0], bevel: 0.015 });
      for (const s of [-1, 0, 1]) k.rod('steel', tone.carbon, [x + s * long * 0.25, spring + r - 0.1, z], [x + s * long * 0.25, spring + r + 0.42, z], 0.05, 0.05, 8);
      for (const s of [-1, 0, 1]) for (const [a, c] of [[eave, Math.PI / 2 - 0.12], [Math.PI / 2 + 0.12, Math.PI]] as const) if (s) for (let i = 0; i < 6; i++) { const u = a + ((c - a) * i) / 6, v = a + ((c - a) * (i + 1)) / 6; arcAlong(k, 'steel', tone.brass, x + s * long * 0.165, u, v, r - 0.02, 0.06, 0.05, 0); }
    }
    const mid = (from + to) / 2, wide = to - from;
    // Purlins of brass, a beam of cream at the eave and one on the wall.
    for (let i = 1; i < 8; i++) { const [y, pz] = archAt(eave + ((Math.PI - eave) * i) / 8, r - 0.02); k.box('steel', tone.brass, [mid, y, pz], [wide, 0.12, 0.12], { bevel: 0.015 }); }
    const [ey, ez] = archAt(eave);
    k.box('panel', tone.cream, [mid, ey, ez], [wide, 0.34, 0.34], { rot: [-eave, 0, 0], bevel: 0.04 });
    lamp(k, tone.amber, 2.4 * on, [mid, ey - 0.13, ez + 0.19], [wide - 1, 0.05, 0.03]);
    k.box('panel', tone.cream, [mid, spring, back], [wide, 0.3, 0.36], { bevel: 0.03 }); k.box('steel', tone.brass, [mid, stem + 0.03, back + 0.1], [wide, 0.08, 0.16], { bevel: 0.01 });
    k.box('steel', tone.brass, [mid, spring + r + 0.02, z], [wide, 0.24, 0.3], { bevel: 0.03 });
    k.box('machine', tone.carbon, [mid, 0.14, back + 0.14], [wide, 0.28, 0.05], { bevel: 0.01 });
    // Both ends over the low roofs, and the red lamps of the ridge.
    for (const [x, sill] of [[from + 0.12, SIDE_HOUSE.over], [to - 0.12, worksHouse(1).over]] as const) {
      lunette(k, r - 0.1, (u, v) => [x, spring + v, z + u], Math.PI / 2, sill - spring);
      k.box('machine', tone.carbon, [x, spring + r + 0.42, z], [0.2, 0.5, 0.2], { bevel: 0.03 }); lamp(k, tone.red, 3.4 * on, [x, spring + r + 0.76, z], [0.24, 0.2, 0.24], 'beacon');
    }
  });
}

/** The second level closes the bed of the roof under a vault of its own, which looks at the viewer. */
export function smallVault(k: Kit, on: number) {
  const { x, spring, radius: r, near, far, bays, rib } = SMALL, long = (near - far) / bays, n = 12;
  k.part('house', () => {
    for (const s of [-1, 1]) k.box('panel', tone.cream, [x + s * r, (spring + SIDE_HOUSE.over) / 2, (near + far) / 2], [0.34, spring - SIDE_HOUSE.over + 0.02, near - far], { bevel: 0.03 });
    for (let b = 0; b <= bays; b++) for (let i = 0; i < n; i++) arcAcross(k, 'panel', tone.cream, near - b * long, (i * Math.PI) / n, ((i + 1) * Math.PI) / n, r, rib, rib);
    for (let b = 0; b < bays; b++) for (let i = 0; i < n; i++) arcAcross(k, 'glass', tone.glass, near - (b + 0.5) * long, (i * Math.PI) / n, ((i + 1) * Math.PI) / n, r, 0.03, long - rib);
    for (let i = 1; i < 6; i++) { const a = (i * Math.PI) / 6; k.box('steel', tone.brass, [x + Math.cos(a) * r, spring + Math.sin(a) * r, (near + far) / 2], [0.1, 0.1, near - far], { rot: [0, 0, a], bevel: 0.015 }); }
    lunette(k, r - 0.1, (u, v) => [x + u, spring + v, far + 0.16], 0, SIDE_HOUSE.over - spring);
    // The light of the plants along the ridge, the brass main that waters the bed under it.
    lamp(k, tone.lime, 2.2 * on, [x, spring + r - 0.24, (near + far) / 2], [0.3, 0.05, near - far - 1]);
    lamp(k, tone.red, 3 * on, [x, spring + r + 0.26, near], [0.2, 0.18, 0.2], 'beacon');
    // The way up: a ladder from the hall, and its door in the side of the vault.
    const { x: lx, z } = UPSTAIRS.ladder;
    k.box('panel', tone.cream, [lx - 0.12, SIDE_HOUSE.over + 1.05, z], [0.12, 2.1, 0.95], { bevel: 0.03 }); k.box('steel', tone.brass, [lx - 0.05, SIDE_HOUSE.over + 1, z + 0.3], [0.04, 0.3, 0.05]);
  });
  k.part('roof ladder', () => {
    const { x: lx, z } = UPSTAIRS.ladder, top = SIDE_HOUSE.over + 1;
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [lx + 0.18, 0.012, z + s * 0.24], [lx + 0.18, top, z + s * 0.24], 0.028, 0.028, 8);
    for (let y = 0.3; y < top - 0.05; y += 0.3) k.rod('steel', 0x8a9294, [lx + 0.18, y, z - 0.24], [lx + 0.18, y, z + 0.24], 0.017, 0.017, 6);
  });
}

/** Large blue-green fruit with stripes, and the small light green ones of the model. Drawn from the soil. */
export const melon = (k: Kit) => {
  k.add('paint', tone.mint, new T.SphereGeometry(0.37, 16, 11).scale(1.28, 0.84, 0.94).translate(0, 0.34, 0));
  for (let i = 0; i < 7; i++) k.add('paint', tone.stripe, new T.TorusGeometry(0.37, 0.018, 4, 14, Math.PI).rotateX(Math.PI / 2).rotateX((i * Math.PI * 2) / 7).scale(1.285, 0.85, 0.95).translate(0, 0.34, 0));
  k.rod('paint', tone.vine, [0.44, 0.3, 0], [0.5, 0.52, -0.04], 0.022, 0.014, 6);
};
/** A tuft of broad leaves on its vine: what fills a row between its fruit. */
export const tuft = (k: Kit) => {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.1 + 0.05 * (i % 3), y = 0.1 + 0.045 * i;
    k.rod('paint', tone.vine, [0, 0, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.008, 0.006, 4, false);
    k.add('paint', i % 2 ? tone.leaf : 0x5c9a3e, new T.CircleGeometry(0.1 + 0.012 * (i % 4), 6).scale(1, 0.8, 1).rotateX(-1.05).rotateY(a).translate(Math.cos(a) * r, y + 0.02, Math.sin(a) * r));
    k.add('paint', 0x477f35, new T.CircleGeometry(0.1 + 0.012 * (i % 4), 6).scale(1, 0.8, 1).rotateX(-1.05 + Math.PI).rotateY(a).translate(Math.cos(a) * r, y + 0.016, Math.sin(a) * r));
  }
};
export const lime = (k: Kit) => {
  k.add('paint', tone.lime, new T.IcosahedronGeometry(0.12, 2).translate(0, 0.125, 0));
  k.rod('paint', tone.vine, [0, 0.21, 0], [0.03, 0.27, 0], 0.012, 0.008, 5);
  k.box('paint', tone.leaf, [0.07, 0.24, 0.02], [0.14, 0.01, 0.09], { rot: [0, 0.4, 0.3], bevel: 0 });
};

/** The bed on the roof of the side house. The first level leaves it open to the sky. */
export function roofBed(k: Kit, level: number, on: number) {
  const { from, to, near, far, high } = BED, y = SIDE_HOUSE.over, mid = (from + to) / 2, z = (near + far) / 2, open = levelOf(level) < 2;
  k.part('roof bed', () => {
    for (const s of [0, 1]) k.box('concrete', tone.concrete, [mid, y + high / 2 + 0.002, s ? far + 0.06 : near - 0.06], [to - from, high, 0.12], { bevel: 0.03 });
    for (const s of [0, 1]) k.box('concrete', tone.concrete, [s ? to - 0.06 : from + 0.06, y + high / 2 + 0.002, z], [0.12, high, near - far - 0.24], { bevel: 0.03 });
    k.box('rock', 0x33241a, [mid, y + high - 0.2, z], [to - from - 0.24, 0.24, near - far - 0.24], { bevel: 0 });
    k.box('steel', tone.brass, [mid, y + high + 0.012, near - 0.05], [to - from + 0.05, 0.05, 0.16], { bevel: 0.01 });
    // The brass main with a nozzle over each fruit.
    k.rod('steel', tone.brass, [from + 0.2, y + high + 0.5, far + 0.2], [to - 0.2, y + high + 0.5, far + 0.2], 0.05, 0.05, 10);
    for (let i = 0; i < 4; i++) { const x = from + 0.4 + (i * (to - from - 0.8)) / 3; k.rod('steel', tone.brass, [x, y + high - 0.1, far + 0.2], [x, y + high + 0.5, far + 0.2], 0.04, 0.04, 8); }
    if (open) for (let i = 0; i < 6; i++) lamp(k, tone.amber, 2.4 * on, [from + 0.8 + i * 1.5, y + 0.2, near + 0.012], [0.7, 0.09, 0.02]);
  });
}
/** Where the fruit of the roof lies: six large ones as on the model, small ones between them. */
export const roofFruit = () => {
  const y = SIDE_HOUSE.over + BED.high - 0.085, at = (x: number, z: number, i: number, s: number, turn = 6.28) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (chance(i, 5) - 0.5) * turn), new T.Vector3().setScalar(s));
  return {
    large: Array.from({ length: 6 }, (_, i) => at(BED.from + 0.95 + i * 1.43, BED.near - 0.7 - (i % 2) * 1.5, i, 1.15 + 0.2 * chance(i, 6), 1)),
    leaves: Array.from({ length: 60 }, (_, i) => at(BED.from + 0.35 + (i % 20) * 0.44, [BED.near - 0.34, (BED.near + BED.far) / 2, BED.far + 0.7][Math.floor(i / 20)]! + 0.2 * (chance(i, 9) - 0.5), i + 60, 1 + 0.5 * chance(i, 10))),
    small: Array.from({ length: 34 }, (_, i) => at(BED.from + 0.4 + (i % 17) * 0.52, i < 17 ? BED.near - 0.3 : BED.far + 0.9 + 0.5 * chance(i, 7), i + 9, 0.8 + 0.5 * chance(i, 8))),
  };
};

/** Two silos outside, with a bridge between them: the dosing tanks of the third level. */
export function silos(k: Kit, plates: Plates, on: number) {
  const [dark, pearl] = SILOS;
  k.part('dosing tanks', () => {
    for (const [i, s] of SILOS.entries()) {
      const { x, z, radius: r, top } = s, body = i ? tone.cream : 0x27405f, ring = i ? tone.brass : 0x8a9294, light = i ? tone.blue : tone.amber, cap = r * 0.62;
      k.rod('concrete', tone.slab, [x, -0.05, z], [x, 0.7, z], r + 0.4, r + 0.3, 36);
      k.rod('paint', body, [x, 0.7, z], [x, top - cap, z], r, r, 40);
      k.add('paint', body, new T.SphereGeometry(r, 36, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(x, top - cap, z));
      for (let y = 2.6; y < top - cap; y += 3.1) k.rod('steel', ring, [x, y, z], [x, y + 0.16, z], r + 0.07, r + 0.07, 40);
      // A tall slit shows that it is in service.
      k.box('shade', 0x101418, [x, top * 0.66, z + r - 0.02], [0.66, top * 0.36, 0.14], { bevel: 0.02 }); k.box('gauge', new T.Color(light).multiplyScalar(0.3 + 2 * on), [x, top * 0.66, z + r + 0.06], [0.4, top * 0.34, 0.02], { bevel: 0 });
      plates.put(String(i + 3), [x, top * 0.88, z + r * 0.985 + 0.04], 0.9);
    }
    const y = 11.6, a = dark.x + dark.radius - 0.1, b = pearl.x - pearl.radius + 0.1, z = (dark.z + pearl.z) / 2;
    k.box('steel', tone.carbon, [(a + b) / 2, y, z], [b - a + 0.6, 0.14, 1.2]);
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [a - 0.2, y + 1.05, z + s * 0.55], [b + 0.2, y + 1.05, z + s * 0.55], 0.04, 0.04, 8);
    for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) k.rod('steel', tone.brass, [a + ((b - a) * i) / 3, y, z + s * 0.55], [a + ((b - a) * i) / 3, y + 1.05, z + s * 0.55], 0.03, 0.03, 6);
    // Ladder of the dark one, mast and beacon of the pearl one.
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [dark.x - 0.9 + s * 0.24, 0.6, dark.z + 1.62], [dark.x - 0.9 + s * 0.24, dark.top - 1.1, dark.z + 1.62], 0.035, 0.035, 6);
    for (let h = 1; h < dark.top - 1.2; h += 0.5) k.rod('steel', tone.brass, [dark.x - 1.14, h, dark.z + 1.62], [dark.x - 0.66, h, dark.z + 1.62], 0.022, 0.022, 5);
    k.rod('steel', tone.steel, [pearl.x, pearl.top - 0.2, pearl.z], [pearl.x, pearl.top + 2.6, pearl.z], 0.09, 0.05, 10); lamp(k, tone.red, 5, [pearl.x, pearl.top + 2.75, pearl.z], [0.36, 0.34, 0.36], 'beacon');
    // Water and food for the plants come down behind the lines.
    for (const [i, s] of SILOS.entries()) { const px = s.x + (i ? -0.7 : 0.7), py = 7.6; k.rod('steel', tone.brass, [px, py, s.z + s.radius - 0.3], [px, py, SIDE_HOUSE.back - 0.35], 0.13, 0.13, 12); k.rod('steel', tone.brass, [px, py, SIDE_HOUSE.back - 0.35], [px, 5.2, SIDE_HOUSE.back - 0.35], 0.13, 0.13, 12); k.rod('steel', tone.brass, [px, 5.2, SIDE_HOUSE.back - 0.35], [px, 5.2, SIDE_HOUSE.back - 0.02], 0.13, 0.13, 12); }
  });
}
