/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
import * as T from 'three';
import type { Household } from './homesCrew';
import {
  BUNK, BUNKS, CHESTS, CHILD_STEP, CRADLES, FLOORS, GAMES, HEARTH, KITCHEN, LAUNDRY, LINEN, PLANTER, PLANTERS, PLAY, roofAt, SEAT, SEATS, SERVICES, SHELVES, TABLE, VISITS, WATER_TANK, type Group, type SeatAt,
} from './homesPlan';
import { CAN, POT } from './homeTools';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';

/** Colours of the house: warm wood, linen, clay and green. */
export const tone = {
  wood: 0x9a6b43, pale: 0xb98f62, dark: 0x5d3f29, linen: 0xd9cdb4, plaster: 0xc7b79c, clay: 0xb0593a, moss: 0x4f7a44, leaf: 0x3f7f3a, sea: 0x3d7078, plum: 0x74506f, honey: 0xc58f35, iron: 0x3a4046, white: 0xe9e2d2,
} as const;
const CLOTHS = [tone.clay, tone.sea, tone.honey, tone.plum, tone.moss, 0x8c5a44] as const;
const clothOf = (i: number) => CLOTHS[((i % CLOTHS.length) + CLOTHS.length) % CLOTHS.length]!;
const chance = (i: number, k = 0) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); };
/** Strength of the lamps of each place, from 0 to 1. */
export interface Burn { home: number; shared: number; hearth: number; marker: number }

/** A seat in its own frame: whoever sits looks along +z, the middle of the seat is the origin. */
function seat(k: Kit, s: SeatAt, i: number, child: boolean) {
  const h = SEAT[s.kind], cloth = clothOf(i);
  k.part('seat', () => k.at([s.x, FLOORS[s.floor], s.z], s.face, () => {
    if (s.kind === 'stool') {
      k.rod('concrete', tone.pale, [0, h - 0.04, 0], [0, h, 0], 0.15, 0.15, 16);
      for (let q = 0; q < 4; q++) { const a = 0.785 + (q * Math.PI) / 2; k.rod('concrete', cloth, [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [Math.cos(a) * 0.09, h - 0.04, Math.sin(a) * 0.09], 0.014, 0.016, 7); }
      return;
    }
    const soft = s.kind === 'armchair', w = s.kind === 'chair' ? 0.44 : s.kind === 'bench' ? 0.74 : 0.56, front = 0.19, back = -0.26, deep = front - back, mid = (front + back) / 2;
    if (soft) {
      k.box('cloth', cloth, [0, h - 0.075, mid], [w, 0.15, deep], { bevel: 0.05 });
      k.box('concrete', tone.dark, [0, 0.19, mid - 0.03], [w + 0.14, 0.16, deep - 0.04], { bevel: 0.02 });
      for (const x of [-1, 1]) for (const z of [back + 0.05, front - 0.1]) k.rod('concrete', tone.dark, [x * 0.27, 0, z], [x * 0.27, 0.12, z], 0.018, 0.024, 7);
      // Low arms, open in front: a hand and an elbow pass over them.
      for (const x of [-1, 1]) k.box('cloth', cloth, [x * 0.355, 0.4, mid - 0.07], [0.09, 0.32, deep - 0.12], { bevel: 0.04 });
      k.box('cloth', cloth, [0, 0.72, back - 0.09], [w + 0.14, 0.66, 0.13], { rot: [-0.12, 0, 0], bevel: 0.055 });
    } else {
      k.box('concrete', tone.wood, [0, h - 0.02, mid], [w, 0.04, deep], { bevel: 0.012 });
      if (s.kind === 'chair') k.box('cloth', cloth, [0, h - 0.004, mid], [w - 0.06, 0.012, deep - 0.06], { bevel: 0.005 });
      for (const x of [-1, 1]) {
        k.rod('concrete', tone.dark, [x * (w / 2 - 0.03), 0, front - 0.03], [x * (w / 2 - 0.03), h - 0.04, front - 0.03], 0.016, 0.018, 7);
        k.rod('concrete', tone.dark, [x * (w / 2 - 0.03), 0, back + 0.01], [x * (w / 2 - 0.03), 0.92, back - 0.03], 0.017, 0.017, 7);
      }
      for (const y of [0.62, 0.74, 0.86]) k.box('concrete', tone.wood, [0, y, back - 0.015], [w - 0.05, 0.075, 0.018], { bevel: 0.006 });
    }
    // The feet of a child stand on a step.
    if (child) k.box('concrete', tone.pale, [0, CHILD_STEP / 2, front + 0.21], [0.36, CHILD_STEP, 0.3], { bevel: 0.012 });
  }));
}
/** Every seat of the house at this level. A child on a seat of the adults has a step under both feet. */
export function seats(k: Kit, level: number, house: Household) {
  let i = 0;
  const small = new Set(house.sitters.filter((s) => s.role.age === 'children' && s.seat.kind !== 'stool').map((s) => s.seat));
  for (const group of Object.keys(SEATS) as Group[]) for (const [from, all] of SEATS[group]) for (const s of all) { i++; if (from <= level) seat(k, s, i, small.has(s)); }
  for (const s of Object.values(VISITS)) seat(k, s, i++, false);
}

/** A bowl of fruit, a book, a plate: what lies on a table. */
function bowl(k: Kit, x: number, y: number, z: number, fruit: number) {
  k.rod('paint', tone.linen, [x, y, z], [x, y + 0.07, z], 0.07, 0.15, 18);
  for (let i = 0; i < 5; i++) k.add('cloth', i % 2 ? fruit : tone.honey, new T.SphereGeometry(0.042, 9, 7).translate(x + Math.cos(i * 1.26) * 0.07, y + 0.095, z + Math.sin(i * 1.26) * 0.07));
}
export function pendant(k: Kit, x: number, y: number, z: number, ceiling: number, power: number, color: number = hue.warm, wide = 0.24) {
  k.part('pendant', () => {
    k.rod('rubber', 0x1d1c1b, [x, y + 0.2, z], [x, ceiling, z], 0.008, 0.008, 5);
    k.rod('paint', tone.clay, [x, y, z], [x, y + 0.2, z], wide, 0.05, 20, false);
    k.rod('lamp', new T.Color(color).multiplyScalar(4.5 * power), [x, y + 0.012, z], [x, y + 0.05, z], wide * 0.55, wide * 0.4, 16);
  });
}
/** Lamp with a shade on a foot. */
function shade(k: Kit, x: number, y: number, z: number, high: number, power: number) {
  k.part('lamp', () => {
    k.rod('steel', tone.iron, [x, y, z], [x, y + 0.02, z], 0.09, 0.08, 14);
    k.rod('steel', tone.iron, [x, y + 0.02, z], [x, y + high, z], 0.01, 0.01, 6);
    k.rod('lamp', new T.Color(0xffc98a).multiplyScalar(0.25 + 2 * power), [x, y + high - 0.12, z], [x, y + high + 0.1, z], 0.13, 0.08, 16);
  });
}
/** Leaves that hang or stand: broad ones, each its own way. `dry`: nobody waters them. */
export function plant(k: Kit, x: number, y: number, z: number, size: number, i: number, dry: boolean, hangs = false) {
  const n = 7, green = [tone.leaf, 0x5c9143, 0x2f6b4a, 0x7ba04a][i % 4]!, color = dry ? 0x8c7a45 : green;
  for (let q = 0; q < n; q++) {
    const a = (q / n) * 6.283 + i, up = hangs ? -0.6 - 0.5 * chance(i, q) : dry ? 0.1 : 0.55 + 0.6 * chance(i, q), long = size * (0.7 + 0.5 * chance(i, q + 9));
    const leaf = new T.SphereGeometry(1, 7, 5).scale(long * 0.17, long * 0.03, long * 0.5).translate(0, 0, long * 0.5).rotateX(-up).rotateY(a).translate(x, y, z);
    k.add('cloth', color, leaf);
  }
  if (!hangs && !dry && i % 3 === 0) for (let q = 0; q < 4; q++) k.add('cloth', [0xd9603a, 0xe2b03c, 0xc65a8a][i % 2 + (q % 2)]!, new T.SphereGeometry(size * 0.07, 8, 6).translate(x + (chance(i, q) - 0.5) * size * 0.8, y + size * (0.7 + 0.25 * chance(q, i)), z + (chance(q, i + 3) - 0.5) * size * 0.4));
}
/** Boxes of plants. The left hand side of whoever waters keeps its place for the can. */
export function planters(k: Kit, level: number, dry: boolean) {
  PLANTERS.forEach((p, n) => {
    if (p.level > level) return;
    const y = FLOORS[p.floor], { deep, top, reach } = PLANTER, front = p.z + deep / 2;
    k.part('planter', () => {
      k.box('concrete', p.floor ? tone.plaster : tone.wood, [p.x, y + top / 2, p.z], [p.wide, top, deep], { bevel: 0.02 });
      for (const s of [0.18, 0.44]) k.box('concrete', tone.dark, [p.x, y + s, front + 0.006], [p.wide, 0.03, 0.012], { bevel: 0 });
      k.box('concrete', 0x3a2a1e, [p.x, y + top + 0.004, p.z], [p.wide - 0.08, 0.012, deep - 0.08], { bevel: 0 });
      // The can stands on a small shelf, on the right hand side of its post.
      k.box('concrete', tone.pale, [p.x + 0.13, y + CAN.stand - 0.012, front + reach - CAN.ahead], [0.2, 0.02, 0.24], { bevel: 0.006 });
      k.rod('concrete', tone.dark, [p.x + 0.13, y + top, front + reach - CAN.ahead], [p.x + 0.13, y + CAN.stand - 0.02, front + reach - CAN.ahead], 0.02, 0.02, 7);
    });
    k.part('plants', () => {
      const count = Math.round(p.wide / 0.34);
      for (let i = 0; i < count; i++) {
        const x = p.x - p.wide / 2 + ((i + 0.5) * p.wide) / count;
        if (Math.abs(x - p.x - 0.13) < 0.5) { plant(k, x, y + top + 0.01, p.z - 0.17, 0.2, i + n * 5, dry); continue; }
        plant(k, x, y + top + 0.01, p.z - 0.04, 0.42 + 0.3 * chance(i, n), i + n * 5, dry);
      }
    });
  });
}
/** A small tree in its pot. */
export function tree(k: Kit, x: number, y: number, z: number, high: number, i: number, dry: boolean) {
  k.part('plants', () => {
    k.rod('concrete', tone.clay, [x, y, z], [x, y + 0.42, z], 0.2, 0.28, 18);
    k.rod('concrete', tone.dark, [x, y + 0.4, z], [x + 0.03, y + high * 0.78, z], 0.045, 0.026, 8);
    for (let q = 0; q < 5; q++) plant(k, x + (chance(i, q) - 0.5) * 0.3, y + high * (0.73 + 0.06 * q), z + (chance(q, i) - 0.5) * 0.25, 0.4, i + q, dry);
  });
}
const rug = (k: Kit, x: number, y: number, z: number, w: number, d: number, color: number) => k.part('floor', () => {
  k.box('cloth', color, [x, y + 0.0025, z], [w, 0.004, d], { bevel: 0 });
  for (const s of [-1, 1]) k.box('cloth', tone.linen, [x, y + 0.0035, z + s * (d / 2 - 0.12)], [w - 0.1, 0.003, 0.07], { bevel: 0 });
});
/** Coloured spines on a shelf. */
function books(k: Kit, x0: number, x1: number, y: number, z: number, i: number, deep = 0.17) {
  for (let x = x0, n = i; x < x1 - 0.05; n++) { const w = 0.025 + 0.03 * chance(n, 1), h = 0.19 + 0.08 * chance(n, 2); if (chance(n, 3) > 0.14) k.box('cloth', clothOf(n * 5 + (n >> 2)), [x + w / 2, y + h / 2, z], [w - 0.003, h, deep], { bevel: 0 }); x += w; }
}
const picture = (k: Kit, x: number, y: number, z: number, w: number, h: number, i: number) => {
  k.box('concrete', tone.dark, [x, y, z], [w + 0.06, h + 0.06, 0.03], { bevel: 0.008 });
  k.box('cloth', [0x3e6d86, 0xc98a4b, 0x7f9a62][i % 3]!, [x, y, z + 0.017], [w, h, 0.006], { bevel: 0 });
  k.box('cloth', [0xe3c98f, 0x7d3f2c, 0xdfe2cf][i % 3]!, [x, y - h * 0.24, z + 0.021], [w, h * 0.45, 0.006], { bevel: 0 });
  k.add('cloth', 0xf2ddb0, new T.CircleGeometry(h * 0.13, 16).translate(x + w * 0.2, y + h * 0.2, z + 0.026));
};

/** Stove, counter, sink and shelves. `served` false: the dishes stay in the sink. */
export function kitchen(k: Kit, burn: Burn, served: boolean) {
  const { x0, x1, front, top, stove, board, sink } = KITCHEN, back = -8.9, deep = front - back, mid = (front + back) / 2, w = x1 - x0;
  k.part('kitchen', () => {
    k.box('concrete', tone.dark, [(x0 + x1) / 2, 0.05, mid - 0.03], [w, 0.1, deep - 0.06], { bevel: 0 });
    for (let i = 0, n = 7; i < n; i++) {
      const x = x0 + ((i + 0.5) * w) / n, clay = Math.abs(x - stove) < 0.45;
      k.box(clay ? 'machine' : 'concrete', clay ? 0x46494c : tone.sea, [x, 0.48, mid], [w / n - 0.012, 0.76, deep], { bevel: 0.012 });
      if (clay) { lamp(k, 0xff8a3c, 0.25 + 1.4 * burn.shared * Number(served), [x, 0.46, front + 0.004], [0.4, 0.22, 0.008]); k.rod('steel', hue.steel, [x - 0.24, 0.72, front + 0.03], [x + 0.24, 0.72, front + 0.03], 0.01, 0.01, 7); }
      else k.box('steel', 0xb99a5a, [x + (i % 2 ? -0.26 : 0.26), 0.62, front + 0.008], [0.02, 0.16, 0.016], { bevel: 0.004 });
    }
    k.box('concrete', tone.pale, [(x0 + x1) / 2, top - 0.02, mid + 0.01], [w + 0.04, 0.04, deep + 0.03], { bevel: 0.01 });
    for (let i = 0; i < 26; i++) k.box('paint', [0xd8cfb8, 0xc9bfa4, 0xb7c3b4][i % 3]!, [x0 + 0.1 + (i % 13) * 0.44, top + 0.13 + Math.floor(i / 13) * 0.23, back + 0.012], [0.42, 0.21, 0.02], { bevel: 0.006 });
    // Hob, pot and hood.
    k.box('machine', 0x24272a, [stove, top + 0.006, mid + 0.02], [0.74, 0.012, 0.44], { bevel: 0 });
    for (const s of [-1, 1]) k.rod('lamp', new T.Color(0xff6a2a).multiplyScalar(served ? 0.5 + burn.shared : 0.06), [stove + s * 0.19, top + 0.013, mid], [stove + s * 0.19, top + 0.016, mid], 0.1, 0.1, 18);
    k.box('steel', 0x8a9195, [stove, 2.35, back + 0.24], [0.8, 0.14, 0.44], { bevel: 0.02 });
    k.box('steel', 0x7a8186, [stove, 2.68, back + 0.14], [0.3, 0.54, 0.24], { bevel: 0.02 });
    lamp(k, hue.warm, 3.2 * burn.shared, [stove, 2.277, back + 0.28], [0.5, 0.012, 0.1]);
    k.rod('steel', hue.steel, [sink, top, back + 0.08], [sink, top + 0.28, back + 0.08], 0.015, 0.015, 8);
    k.rod('steel', hue.steel, [sink, top + 0.28, back + 0.08], [sink, top + 0.25, back + 0.26], 0.013, 0.013, 8);
    k.box('steel', 0x9aa2a6, [sink, top + 0.004, mid + 0.03], [0.62, 0.01, 0.34], { bevel: 0 });
    k.box('steel', 0x4b5255, [sink, top + 0.011, mid + 0.03], [0.52, 0.006, 0.26], { bevel: 0 });
    // Bread, a board and knives.
    k.box('concrete', tone.wood, [board + 0.42, top + 0.015, mid - 0.07], [0.44, 0.03, 0.26], { bevel: 0.008 });
    for (const s of [-1, 1]) k.add('cloth', 0xb8793c, new T.SphereGeometry(0.075, 12, 8).scale(1.35, 0.72, 0.85).translate(board + 0.42 + s * 0.11, top + 0.075, mid - 0.07));
    for (let i = 0; i < 3; i++) k.rod('paint', [tone.linen, tone.clay, tone.honey][i]!, [board - 0.75 + i * 0.16, top, back + 0.12], [board - 0.75 + i * 0.16, top + 0.2 - i * 0.03, back + 0.12], 0.06, 0.055, 14);
    // The work left undone shows beside the sink.
    for (let i = 0; i < (served ? 2 : 9); i++) k.rod('paint', i % 3 ? tone.white : tone.sea, [sink + 0.55 + (i >= 5 ? 0.2 : 0) * (i % 2 ? 1 : 0.9), top + 0.002 + (i % 5) * 0.026, mid - 0.06 - (i >= 5 ? 0.02 : 0)], [sink + 0.55 + (i >= 5 ? 0.2 : 0) * (i % 2 ? 1 : 0.9), top + 0.022 + (i % 5) * 0.026, mid - 0.06 - (i >= 5 ? 0.02 : 0)], 0.075, 0.1, 18);
    for (const y of SHELVES.y) {
      k.box('concrete', tone.wood, [(SHELVES.x0 + stove - 0.45) / 2, y - 0.018, SHELVES.z], [stove - 0.45 - SHELVES.x0, 0.036, SHELVES.deep], { bevel: 0.008 });
      k.box('concrete', tone.wood, [(stove + 0.45 + SHELVES.x1) / 2, y - 0.018, SHELVES.z], [SHELVES.x1 - stove - 0.45, 0.036, SHELVES.deep], { bevel: 0.008 });
    }
  });
  k.part('pot', () => {
    const { ahead, radius, height } = POT, x = stove, z = KITCHEN.stand - ahead;
    k.rod('steel', 0x9c5a35, [x, top + 0.012, z], [x, top + 0.03, z], radius, radius, 22);
    k.add('steel', 0xa8643c, new T.CylinderGeometry(radius, radius, height, 24, 1, true).translate(x, top + 0.012 + height / 2, z));
    k.add('steel', 0x8a4f2d, new T.CylinderGeometry(radius - 0.008, radius - 0.008, height, 24, 1, true).scale(-1, 1, 1).translate(x, top + 0.012 + height / 2, z));
    k.add('cloth', 0xb5602c, new T.CylinderGeometry(radius - 0.01, radius - 0.01, 0.01, 24).translate(x, top + height * 0.72, z));
    for (const s of [-1, 1]) k.box('steel', 0x6e3f24, [x + s * (radius + 0.02), top + height * 0.8, z], [0.05, 0.02, 0.09], { bevel: 0.006 });
  });
  // The long table.
  const { x0: a, x1: b, z0, z1, top: h } = TABLE;
  k.part('table', () => {
    for (let i = 0; i < 4; i++) k.box('concrete', i % 2 ? tone.wood : tone.pale, [(a + b) / 2, h - 0.022, z0 + ((i + 0.5) * (z1 - z0)) / 4], [b - a, 0.044, (z1 - z0) / 4 - 0.006], { bevel: 0.01 });
    for (const x of [a + 0.13, b - 0.13]) { for (const s of [-1, 1]) k.rod('concrete', tone.dark, [x, 0, (z0 + z1) / 2 + s * 0.36], [x, h - 0.05, (z0 + z1) / 2 + s * 0.2], 0.03, 0.03, 8); k.box('concrete', tone.dark, [x, h - 0.07, (z0 + z1) / 2], [0.07, 0.05, 0.62]); }
    k.box('cloth', tone.linen, [(a + b) / 2, h + 0.002, (z0 + z1) / 2], [b - a - 0.5, 0.004, 0.22], { bevel: 0 });
    bowl(k, 3.1, h + 0.004, (z0 + z1) / 2, 0xa83d2c); bowl(k, 4.75, h + 0.004, (z0 + z1) / 2, tone.moss);
    k.rod('paint', tone.sea, [1.62, h + 0.004, (z0 + z1) / 2], [1.62, h + 0.25, (z0 + z1) / 2], 0.075, 0.04, 14);
  });
  for (const x of [2.2, 4.2]) pendant(k, x, 1.95, (z0 + z1) / 2, FLOORS[1] - 0.24, burn.shared);
}
/** A jar, a loaf, a sack: one place on the shelves of the kitchen. White: tinted for each copy. */
export function jar(k: Kit) {
  k.part('stores', () => { k.rod('paint', 0xffffff, [0, 0.002, 0], [0, 0.2, 0], 0.062, 0.066, 14); k.rod('paint', 0xb9b0a0, [0, 0.2, 0], [0, 0.235, 0], 0.05, 0.05, 12); });
}
export const jarSpots = () => {
  const out: V3[] = [], { stove } = KITCHEN;
  for (const y of SHELVES.y) for (let x = SHELVES.x0 + 0.1; x < SHELVES.x1 - 0.08; x += 0.163) if (Math.abs(x - stove) > 0.54) out.push([x, y, SHELVES.z + (out.length % 2 ? 0.06 : -0.04)]);
  return out;
};
export function waterTank(k: Kit) {
  const { x, z, radius: r, low, height: h } = WATER_TANK;
  k.part('water tank', () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.rod('steel', tone.iron, [x + s * r * 0.62, 0, z + d * r * 0.62], [x + s * r * 0.62, low, z + d * r * 0.62], 0.03, 0.03, 8);
    k.rod('paint', 0x5f7f86, [x, low, z], [x, low + h, z], r, r, 26);
    k.add('paint', 0x5f7f86, new T.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).translate(x, low + h, z));
    for (const y of [low + 0.12, low + h - 0.12]) k.rod('steel', hue.steel, [x, y, z], [x, y + 0.05, z], r + 0.012, r + 0.012, 26);
    k.box('steel', 0x2a3236, [x, low + h / 2, z + r], [0.17, h - 0.44, 0.03], { bevel: 0.01 });
    k.rod('steel', hue.steel, [x, low + 0.22, z + r - 0.04], [x, low + 0.22, z + r + 0.1], 0.02, 0.02, 8);
  });
}

/** The glow in the middle of the circle, under the void. */
export function circle(k: Kit, burn: Burn) {
  const { x, z, radius: r } = HEARTH;
  rug(k, x, 0, z - 0.1, 3.1, 2.3, 0x8a4534);
  k.part('hearth', () => {
    k.rod('concrete', tone.plaster, [x, 0.008, z], [x, 0.3, z], r * 0.92, r, 30);
    k.rod('concrete', tone.dark, [x, 0.3, z], [x, 0.325, z], r, r * 0.98, 30);
    k.rod('lamp', new T.Color(0xff8b3a).multiplyScalar(0.4 + 2.6 * burn.hearth), [x, 0.325, z], [x, 0.333, z], r * 0.7, r * 0.7, 26);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, q = r * 0.62 * Math.sqrt((i + 0.6) / 11); k.add('rock', 0x4b4038, new T.DodecahedronGeometry(0.055 + 0.025 * chance(i, 1)).translate(x + Math.cos(a) * q, 0.36, z + Math.sin(a) * q)); }
  });
}
export function corner(k: Kit, burn: Burn) {
  rug(k, 17, 0, -2, 3.9, 1.7, tone.sea);
  k.part('corner', () => {
    k.rod('concrete', tone.wood, [16.15, 0.5, -2.95], [16.15, 0.53, -2.95], 0.23, 0.23, 20); k.rod('concrete', tone.dark, [16.15, 0, -2.95], [16.15, 0.5, -2.95], 0.025, 0.025, 8); k.rod('concrete', tone.dark, [16.15, 0, -2.95], [16.15, 0.025, -2.95], 0.15, 0.13, 16);
    k.rod('paint', tone.linen, [16.1, 0.531, -2.95], [16.1, 0.65, -2.95], 0.06, 0.045, 14); k.box('cloth', tone.clay, [16.24, 0.547, -2.9], [0.13, 0.03, 0.18], { bevel: 0.004 });
    // Low shelf of books against the gable.
    k.box('concrete', tone.wood, [19.78, 0.55, -5.2], [0.3, 1.1, 1.9], { bevel: 0.012 });
    for (const y of [0.12, 0.6]) for (let i = 0; i < 24; i++) k.box('cloth', clothOf(i * 7 + (i >> 2)), [19.61, y + 0.16, -6.02 + i * 0.07], [0.06, 0.24 + 0.08 * chance(i, 4), 0.055], { bevel: 0 });
  });
  shade(k, 17.7, 0, -3.35, 1.55, burn.shared);
}

/** Beds of a home. Without linen: nobody lives there. */
export function bunks(k: Kit, level: number, house: Household, lived: boolean) {
  const taken = new Set(house.sleepers.map((s) => s.bed.x + '|' + s.bed.y));
  BUNKS.forEach(([from, xs]) => { if (from <= level) xs.forEach((x, n) => {
    const y0 = FLOORS[1], { length: l, width: w, z, post, beds } = BUNK;
    k.part('bed', () => {
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('concrete', tone.dark, [x + s * (l / 2 + 0.03), y0 + post / 2, z + d * (w / 2 - 0.03)], [0.06, post, 0.06], { bevel: 0.01 });
      for (const up of beds) {
        const y = y0 + up;
        k.box('concrete', tone.wood, [x, y - 0.17, z], [l, 0.1, w - 0.02], { bevel: 0.012 });
        k.part('bedding', () => k.box('cloth', lived ? tone.white : 0x8f8a80, [x, y - 0.06, z], [l - 0.03, 0.12, w - 0.1], { bevel: 0.04 }));
        for (const s of [-1, 1]) k.box('concrete', tone.wood, [x + s * (l / 2 + 0.015), y + 0.09, z], [0.03, 0.3, w - 0.1], { bevel: 0.008 });
        if (!lived) continue;
        // A made bed: its blanket lies flat, folded at the end of the head.
        const cloth = clothOf(n * 2 + from + (up > 1 ? 3 : 0));
        k.part('bedding', () => k.box('cloth', 0xf0eadc, [x - l / 2 + 0.24, y + 0.045, z], [0.34, 0.09, 0.52], { bevel: 0.04 }));
        if (!taken.has(x + '|' + y)) k.part('bedding', () => { k.box('cloth', cloth, [x + 0.28, y + 0.016, z], [l - 0.62, 0.035, w - 0.07], { bevel: 0.014 }); k.box('cloth', tone.linen, [x - 0.47, y + 0.036, z], [0.2, 0.03, w - 0.09], { bevel: 0.012 }); });
      }
      // Ladder at the foot of the bed.
      for (const s of [-1, 1]) k.rod('concrete', tone.pale, [x + l / 2 - 0.3 + s * 0.15, y0, z + w / 2 + 0.03], [x + l / 2 - 0.3 + s * 0.15, y0 + post - 0.05, z + w / 2 + 0.03], 0.016, 0.016, 7);
      for (let i = 0; i < 5; i++) k.rod('concrete', tone.pale, [x + l / 2 - 0.45, y0 + 0.3 + i * 0.32, z + w / 2 + 0.03], [x + l / 2 - 0.15, y0 + 0.3 + i * 0.32, z + w / 2 + 0.03], 0.013, 0.013, 6);
    });
  }); });
}
/** A blanket over somebody who sleeps, from the chest to the feet. `x` is the middle of the cover. */
export function cover(k: Kit, x: number, y: number, z: number, long: number, i: number) {
  k.part('blanket', () => {
    k.add('cloth', clothOf(i), new T.CylinderGeometry(0.36, 0.36, long, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.93, 1).translate(x, y, z));
    k.box('cloth', clothOf(i), [x, y + 0.012, z], [long, 0.024, 0.8], { bevel: 0.01 });
    k.box('cloth', tone.linen, [x - long / 2 + 0.05, y + 0.2, z], [0.16, 0.27, 0.6], { bevel: 0.07 });
  });
}
/** What makes a home of its own: rug, small table and lamp, chest, pictures and a plant. */
export function homes(k: Kit, level: number, burn: Burn) {
  const y = FLOORS[1];
  const all: readonly (readonly [level: number, x: number])[] = [[1, 17.05], [1, 3.75], [2, 22.85], [2, 27.65], [3, 33.85], [3, 38.25]];
  all.forEach(([from, x], i) => {
    if (from > level) return;
    rug(k, x, y, -2.15, 2.2, 1.5, clothOf(i + 2));
    k.part('home', () => {
      k.rod('concrete', tone.pale, [x, y + 0.44, -2.95], [x, y + 0.47, -2.95], 0.24, 0.24, 20); k.rod('concrete', tone.dark, [x, y, -2.95], [x, y + 0.44, -2.95], 0.03, 0.05, 8);
      k.box('cloth', clothOf(i), [x + 0.1, y + 0.485, -2.88], [0.16, 0.03, 0.11], { bevel: 0.004 });
    });
    k.at([0, 0, 0], 0, () => shade(k, x - 0.06, y + 0.47, -3, 0.36, burn.home));
  });
  for (const c of CHESTS) k.part('chest', () => {
    k.box('concrete', tone.wood, [c.x, y + 0.45, c.z], [0.96, 0.9, 0.42], { bevel: 0.014 });
    for (const h of [0.2, 0.45, 0.7]) { k.box('concrete', tone.pale, [c.x, y + h, c.z + 0.214], [0.88, 0.21, 0.012], { bevel: 0.004 }); for (const s of [-1, 1]) k.rod('steel', 0xb99a5a, [c.x + s * 0.24, y + h, c.z + 0.22], [c.x + s * 0.24, y + h, c.z + 0.24], 0.014, 0.014, 8); }
    books(k, c.x + 0.2, c.x + 0.44, y + 0.901, c.z - 0.1, Math.round(c.x));
    k.rod('paint', tone.clay, [c.x - 0.38, y + 0.901, c.z - 0.1], [c.x - 0.38, y + 1.06, c.z - 0.1], 0.05, 0.065, 12);
    plant(k, c.x - 0.38, y + 1.05, c.z - 0.1, 0.22, 2, false);
  });
}

/** The floor of the children: low table, telescope, cradles, linen and a box of toys. */
export function nursery(k: Kit, burn: Burn, cradles: number, playing: boolean, served: boolean) {
  const y = FLOORS[2], { x0, x1, z0, z1, top } = PLAY;
  rug(k, 6.3, y, -2, 3.6, 2.3, tone.honey);
  k.part('play table', () => {
    k.box('concrete', tone.pale, [(x0 + x1) / 2, y + top - 0.018, (z0 + z1) / 2], [x1 - x0, 0.036, z1 - z0], { bevel: 0.012 });
    for (const x of [x0 + 0.08, x1 - 0.08]) for (const z of [z0 + 0.08, z1 - 0.08]) k.rod('concrete', tone.clay, [x, y, z], [x, y + top - 0.036, z], 0.022, 0.026, 8);
    for (const [i, x] of [5.15, 5.85].entries()) { k.box('cloth', 0xf2ecdc, [x + 0.02, y + top + 0.002, z0 + 0.36], [0.28, 0.003, 0.2], { bevel: 0 }); k.box('cloth', clothOf(i + 1), [x + 0.02, y + top + 0.0045, z0 + 0.38], [0.12, 0.003, 0.09], { bevel: 0 }); }
    for (let i = 0; i < 5; i++) k.rod('paint', clothOf(i), [5.42 + i * 0.03, y + top + 0.007, z1 - 0.18], [5.44 + i * 0.03, y + top + 0.007, z1 - 0.06], 0.005, 0.005, 5);
  });
  k.part('toys', () => {
    // With no child in the world the blocks stay in their box.
    k.box('concrete', tone.wood, [4.62, y + 0.15, -3.5], [0.5, 0.3, 0.36], { bevel: 0.014 });
    for (let i = 0; i < (playing ? 4 : 12); i++) k.box('paint', clothOf(i), [4.46 + (i % 4) * 0.105, y + 0.31 + Math.floor(i / 8) * 0.075, -3.6 + (Math.floor(i / 4) % 2) * 0.12], [0.07, 0.07, 0.07], { rot: [0, chance(i, 2), 0], bevel: 0.008 });
    // Telescope on its foot, turned to the sky.
    for (let q = 0; q < 3; q++) { const a = 0.5 + q * 2.094; k.rod('concrete', tone.dark, [8.95 + Math.cos(a) * 0.22, y, -2.0 + Math.sin(a) * 0.22], [8.95, y + 0.86, -2.0], 0.014, 0.014, 7); }
    k.rod('paint', 0xb48a3a, [8.86, y + 0.82, -2.24], [9.12, y + 1.16, -1.52], 0.035, 0.06, 14);
    k.rod('steel', tone.iron, [8.835, y + 0.785, -2.31], [8.86, y + 0.82, -2.24], 0.024, 0.024, 10);
  });
  CRADLES.x.forEach((x, i) => {
    const { z, half, rim } = CRADLES;
    k.part('cradle', () => {
      for (const s of [-1, 1]) { k.add('concrete', tone.wood, new T.TorusGeometry(0.42, 0.018, 6, 14, 1.2).rotateZ(-Math.PI / 2 - 0.6).translate(x, y + 0.44, z + s * 0.2)); k.rod('concrete', tone.wood, [x + s * 0.3, y + 0.1, z], [x + s * 0.3, y + rim - 0.3, z], 0.018, 0.018, 7); }
      k.box('concrete', tone.pale, [x, y + rim - 0.3, z], [0.78, 0.03, half * 2 - 0.04], { bevel: 0.01 });
      for (const s of [-1, 1]) { k.box('concrete', tone.pale, [x, y + rim - 0.15, z + s * (half - 0.02)], [0.8, 0.28, 0.025], { bevel: 0.01 }); k.box('concrete', tone.pale, [x + s * 0.39, y + rim - 0.13, z], [0.025, 0.32, half * 2 - 0.04], { bevel: 0.01 }); }
      k.box('cloth', tone.white, [x, y + rim - 0.255, z], [0.72, 0.06, half * 2 - 0.12], { bevel: 0.02 });
      if (i < cradles) {
        // Somebody new, wrapped up to the chin.
        k.add('cloth', clothOf(i + 1), new T.SphereGeometry(1, 16, 10).scale(0.2, 0.085, 0.12).translate(x + 0.06, y + rim - 0.16, z));
        k.add('cloth', 0xc98f72, new T.SphereGeometry(0.058, 14, 10).translate(x - 0.19, y + rim - 0.15, z));
        k.add('cloth', tone.linen, new T.SphereGeometry(0.063, 14, 7, 0, Math.PI * 2, 0, 1.5).rotateZ(1.1).translate(x - 0.195, y + rim - 0.15, z));
      } else k.box('cloth', tone.linen, [x + 0.08, y + rim - 0.215, z], [0.42, 0.02, 0.36], { bevel: 0.006 });
    });
  });
  k.part('linen', () => {
    k.box('concrete', tone.wood, [LINEN.x, y + 0.5, LINEN.z], [1.7, 1, 0.4], { bevel: 0.014 });
    for (const h of [0.27, 0.62]) k.box('concrete', tone.dark, [LINEN.x, y + h, LINEN.z + 0.19], [1.58, 0.26, 0.03], { bevel: 0 });
    for (let i = 0; i < 6; i++) k.box('cloth', i % 2 ? tone.white : clothOf(i), [LINEN.x - 0.6 + i * 0.24, y + 0.25 + (i % 2) * 0.35, LINEN.z + 0.2], [0.2, 0.16, 0.04], { bevel: 0.012 });
    for (let i = 0; i < (served ? 2 : 7); i++) k.box('cloth', [tone.white, tone.linen, tone.sea][i % 3]!, [LINEN.x + 0.6, y + 1.02 + i * 0.045, LINEN.z], [0.34, 0.042, 0.28], { rot: [0, served ? 0 : (chance(i, 7) - 0.5) * 0.7, 0], bevel: 0.012 });
  });
  // Drawings on the wall, and paper stars over the table.
  k.part('house', () => { for (let i = 0; i < 6; i++) { const x = 8.05 + (i % 3) * 0.42, h = y + 1.12 + Math.floor(i / 3) * 0.44; k.box('cloth', 0xf0ead8, [x, h, -8.94], [0.32, 0.34, 0.01], { bevel: 0 }); k.add('cloth', clothOf(i), new T.CircleGeometry(0.08, 5 + i).translate(x, h, -8.933)); } });
  pendant(k, 6.2, y + 2.35, -2, roofAt(6.2) - 0.1, burn.home, 0xffd9a0, 0.2);
}

/** Cupboard of the services, open: somebody works on the pipes behind its door. */
export function services(k: Kit, burn: Burn, waits: boolean) {
  const { x, z, front } = SERVICES;
  k.part('services', () => {
    k.box('machine', 0x59646a, [x, 1.05, z], [1.1, 2.1, front - z - 0.02], { bevel: 0.02 });
    k.box('steel', 0x23292d, [x, 1.2, front - 0.02], [0.84, 1.3, 0.02], { bevel: 0 });
    for (const [i, c] of [0xa3492a, 0x4f7f98, 0xc08a2c].entries()) k.rod('paint', c, [x - 0.28 + i * 0.28, 0.6, front - 0.005], [x - 0.28 + i * 0.28, 1.8, front - 0.005], 0.022, 0.022, 9);
    lamp(k, waits ? 0xffa53a : 0x7fe0a0, 1 + 2 * burn.marker, [x + 0.34, 1.95, front - 0.016], [0.05, 0.05, 0.02]);
    k.box('machine', 0x6a767c, [x - 0.66, 1.05, front + 0.14], [0.03, 1.9, 0.5], { bevel: 0.01 });
    // A box of tools on the floor.
    k.box('paint', tone.clay, [x + 0.86, 0.14, front + 0.1], [0.42, 0.26, 0.22], { bevel: 0.016 }); k.rod('steel', hue.steel, [x + 0.72, 0.33, front + 0.1], [x + 1, 0.33, front + 0.1], 0.012, 0.012, 7);
  });
}

/** What the glazed wing adds on the ground: a garden with its paths and its trees. */
export function garden(k: Kit, burn: Burn, dry: boolean) {
  rug(k, 24, 0, -2.4, 3.6, 1.5, 0x5d7a4e);
  for (const [x, z, h, i] of [[30.45, -2.2, 5, 1], [30.45, -6.6, 5, 4], [21, -1.7, 1.7, 7], [27.1, -1.6, 1.9, 10]] as const) tree(k, x, 0, z, h, i, dry);
  k.part('garden', () => {
    // A low bed of flowers beside the path, and lights in the ground.
    k.box('rock', 0x6b6257, [29.4, 0.12, -4], [0.7, 0.24, 1.5], { bevel: 0.05 });
    for (const [i, x] of [22.2, 24.4, 26.6, 28.4].entries()) k.rod('lamp', new T.Color(0xffd9a0).multiplyScalar(0.3 + 2.4 * Math.max(burn.shared, burn.marker)), [x, 0.001, -6.35 - (i % 2) * 0.02], [x, 0.012, -6.35 - (i % 2) * 0.02], 0.05, 0.05, 12);
  });
  k.part('plants', () => { for (let i = 0; i < 6; i++) plant(k, 29.25 + (i % 2) * 0.3, 0.24, -4.55 + Math.floor(i / 2) * 0.5, 0.34, i * 3, dry); });
  for (const x of [23.5, 28]) pendant(k, x, 2.15, -3.2, FLOORS[1] - 0.24, burn.shared, hue.warm, 0.2);
}
/** Ground floor of the last wing: games and laundry. Unserved, the baskets are full. */
export function commonRoom(k: Kit, burn: Burn, served: boolean) {
  const { x, z, radius: r, top } = GAMES;
  rug(k, x, 0, z, 2.8, 2.3, tone.plum);
  k.part('games table', () => {
    k.rod('concrete', tone.wood, [x, top - 0.04, z], [x, top, z], r, r, 30); k.rod('concrete', tone.dark, [x, 0.03, z], [x, top - 0.04, z], 0.05, 0.06, 10); k.rod('concrete', tone.dark, [x, 0.008, z], [x, 0.04, z], 0.26, 0.2, 18);
    k.box('concrete', tone.linen, [x, top + 0.008, z], [0.4, 0.016, 0.4], { bevel: 0.004 });
    for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) k.box('concrete', tone.dark, [x - 0.15 + (i % 4) * 0.1, top + 0.018, z - 0.15 + (i >> 2) * 0.1], [0.1, 0.004, 0.1], { bevel: 0 });
    for (let i = 0; i < 6; i++) k.rod('paint', i % 2 ? tone.clay : tone.sea, [x - 0.15 + ((i * 3) % 4) * 0.1, top + 0.02, z - 0.15 + ((i * 5) % 4) * 0.1], [x - 0.15 + ((i * 3) % 4) * 0.1, top + 0.06, z - 0.15 + ((i * 5) % 4) * 0.1], 0.022, 0.014, 10);
  });
  pendant(k, x, 1.95, z, FLOORS[1] - 0.24, burn.shared);
  k.part('laundry', () => {
    for (const [i, at] of LAUNDRY.x.entries()) {
      const mid = LAUNDRY.front - 0.34;
      k.box('paint', 0xcfd3cf, [at, 0.5, mid], [0.9, 1, 0.66], { bevel: 0.03 });
      k.add('steel', hue.steel, new T.TorusGeometry(0.25, 0.03, 8, 26).translate(at, 0.48, LAUNDRY.front + 0.002));
      k.add('machine', 0x20272c, new T.CircleGeometry(0.23, 24).translate(at, 0.48, LAUNDRY.front + 0.003));
      lamp(k, 0x8fe0ff, served && i < 2 ? 1.6 : 0.1, [at + 0.3, 0.88, LAUNDRY.front + 0.004], [0.1, 0.04, 0.008]);
    }
    const { x: at, front } = LAUNDRY.table;
    k.box('concrete', tone.pale, [at, 0.87, front - 0.33], [1.5, 0.05, 0.66], { bevel: 0.012 });
    for (const s of [-1, 1]) k.box('concrete', tone.wood, [at + s * 0.66, 0.42, front - 0.33], [0.06, 0.85, 0.56], { bevel: 0.01 });
    for (let i = 0; i < (served ? 6 : 3); i++) k.box('cloth', clothOf(i), [at - 0.45 + (i % 2) * 0.9, 0.915 + (i >> 1) * 0.045, front - 0.46], [0.32, 0.042, 0.26], { bevel: 0.014 });
    // Baskets: tidy, or heaped.
    for (const s of [-0.35, 0.35]) { k.rod('concrete', 0xa98453, [at + s, 0.02, front - 0.34], [at + s, 0.36, front - 0.34], 0.2, 0.25, 16); if (!served) for (let i = 0; i < 5; i++) k.add('cloth', clothOf(i + 2), new T.SphereGeometry(1, 9, 7).scale(0.15, 0.07, 0.13).translate(at + s + (chance(i, 3) - 0.5) * 0.16, 0.4 + i * 0.045, front - 0.34)); }
  });
  tree(k, 41.2, 0, -2.4, 1.9, 5, !served);
  // A bowl of fish on a stand: somebody comes to look at it.
  k.part('garden', () => {
    k.box('concrete', tone.wood, [40.75, 0.4, -4.2], [0.5, 0.8, 1], { bevel: 0.014 });
    k.box('glass', 0x9fd6e6, [40.75, 1.1, -4.2], [0.44, 0.58, 0.94], { bevel: 0 });
    lamp(k, 0x6fd0ea, 0.3 + burn.marker, [40.75, 0.83, -4.2], [0.4, 0.03, 0.9]);
    for (let i = 0; i < 5; i++) k.add('cloth', i % 2 ? 0xe2893a : 0xe8d9b0, new T.SphereGeometry(1, 8, 6).scale(0.02, 0.025, 0.055).translate(40.65 + chance(i, 2) * 0.2, 0.98 + i * 0.08, -4.55 + chance(i, 5) * 0.7));
  });
}
/** Planted roof: pergola, bench, and the lights that ships steer by. */
export function terrace(k: Kit, burn: Burn, dry: boolean) {
  const y = FLOORS[2];
  k.part('pergola', () => {
    for (const x of [31.6, 35]) for (const z of [-0.5, -3.9]) k.box('concrete', tone.wood, [x, y + 1.25, z], [0.1, 2.5, 0.1], { bevel: 0.012 });
    for (const z of [-0.5, -3.9]) k.box('concrete', tone.wood, [33.3, y + 2.56, z], [3.9, 0.12, 0.1], { bevel: 0.012 });
    for (let i = 0; i < 8; i++) k.box('concrete', tone.pale, [31.7 + i * 0.46, y + 2.66, -2.2], [0.06, 0.08, 4], { bevel: 0.01 });
    for (let i = 0; i < 6; i++) lamp(k, 0xffd08a, 0.5 + 3 * Math.max(burn.shared, burn.marker), [31.9 + i * 0.58, y + 2.44, -0.5], [0.05, 0.06, 0.05]);
  });
  k.part('plants', () => { for (let i = 0; i < 9; i++) plant(k, 31.8 + i * 0.4, y + 2.72, -3 + (i % 3) * 0.8, 0.5, i, dry, i % 2 === 0); });
  for (const [x, z, i] of [[41.3, -1.6, 2], [41.3, -7.2, 8]] as const) tree(k, x, y, z, 1.7, i, dry);
  k.part('beacons', () => { for (const z of [-0.35, -8.7]) { k.rod('steel', tone.iron, [41.75, y + 1.1, z], [41.75, y + 1.95, z], 0.02, 0.02, 7); k.rod('beacon', new T.Color(z > -1 ? 0xff4a2a : 0x6dffb0).multiplyScalar(4), [41.75, y + 1.95, z], [41.75, y + 2.05, z], 0.05, 0.04, 12); } });
}
export const pictures = (k: Kit) => k.part('house', () => { picture(k, 3.9, FLOORS[1] + 2.05, -8.93, 0.5, 0.4, 0); picture(k, 16.18, FLOORS[1] + 2.05, -8.93, 0.55, 0.42, 1); picture(k, 16.4, 1.75, -8.93, 0.8, 0.55, 2); });
