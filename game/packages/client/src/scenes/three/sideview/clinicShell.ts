/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 */
/** The clinic of the colony, cut in front: its curved storeys, their terraces, the entrance, and the lane in the
 * plinth. Everything here is drawn from the hub, the middle of the garden, and from the forecourt up. */
import * as T from 'three';
import { BAND, clinicRoom, DECK, ENTRANCE, FLIGHT, HOLE, HUB_Z, hubOf, LANE, LIFT, leftOf, LIP, MEDALLION, PAD, STOREYS, storeysOf, UNIT, WALL } from './clinicPlan';
import type { Marker } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import type { Stuff } from './matter';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';

/** Colours of the building seen from the colony: pearl and carbon, brass ribs, terracotta and mint. */
export const tone = { pearl: 0xe0dbd1, warm: 0xcfc6b6, carbon: 0x2b3238, brass: 0xb58a3c, terracotta: 0xb45a3c, mint: 0x7cc4ab, ice: 0xbfeaff, blue: 0x5fb4ff, amber: 0xffb765, slate: 0x5b646a, linen: 0xe9e4d8, wood: 0x9a7452, floor: 0xa39a8b } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);

const rad = (deg: number) => (deg * Math.PI) / 180;
/** A point at `r` metres and `deg` degrees round the hub. */
export const polar = (r: number, deg: number, y: number): V3 => [r * Math.sin(rad(deg)), y, -r * Math.cos(rad(deg))];
/** A length of a ring, closed on every side: from `r0` to `r1`, from `y0` to `y1`, between two angles. */
export function arc(k: Kit, stuff: Stuff, color: number | T.Color, r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, step = 4) {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step)), pos: number[] = [], nor: number[] = [];
  const quad = (p: readonly V3[], q: readonly V3[]) => {
    const [a, b, c] = p as [V3, V3, V3], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const flip = (u[1]! * w[2]! - u[2]! * w[1]!) * q[0]![0] + (u[2]! * w[0]! - u[0]! * w[2]!) * q[0]![1] + (u[0]! * w[1]! - u[1]! * w[0]!) * q[0]![2] < 0;
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]!); nor.push(...q[i]!); }
  };
  const way = (deg: number, s: number): V3 => { const [x, , z] = polar(s, deg, 0); return [x, 0, z]; }, flat = (y: number): V3[] => [[0, y, 0], [0, y, 0], [0, y, 0], [0, y, 0]];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n;
    quad([polar(r0, a, y1), polar(r1, a, y1), polar(r1, b, y1), polar(r0, b, y1)], flat(1));
    quad([polar(r0, a, y0), polar(r1, a, y0), polar(r1, b, y0), polar(r0, b, y0)], flat(-1));
    quad([polar(r1, a, y0), polar(r1, b, y0), polar(r1, b, y1), polar(r1, a, y1)], [way(a, 1), way(b, 1), way(b, 1), way(a, 1)]);
    if (r0 > 0) quad([polar(r0, a, y0), polar(r0, b, y0), polar(r0, b, y1), polar(r0, a, y1)], [way(a, -1), way(b, -1), way(b, -1), way(a, -1)]);
  }
  if (Math.abs(a1 - a0) < 359.9) for (const [deg, s] of [[a0, -Math.sign(a1 - a0)], [a1, Math.sign(a1 - a0)]] as const) {
    const [x, , z] = polar(1, deg + 90 * s, 0), q: V3 = [x, 0, z];
    quad([polar(r0, deg, y0), polar(r1, deg, y0), polar(r1, deg, y1), polar(r0, deg, y1)], [q, q, q, q]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  return k.add(stuff, color, g);
}
/** Draws `make` at `r` metres and `deg` degrees: its front, +z, looks at the hub. */
export const facingHub = (k: Kit, r: number, deg: number, y: number, make: (k: Kit) => void) => k.at(polar(r, deg, y), -rad(deg), make);

/** How far the plinth goes into the ground. */
const FOOTING = 0.12;
/** The floor of the lane and the plinth over and behind it, with the opening of the stairs. Its pictures are laid on it from above. */
export function plinth(k: Kit, level: number) {
  const { length: L, depth: D } = clinicRoom(level), hub = hubOf(level), a = hub + HOLE.from, b = hub + HOLE.to, back = LANE.back, top = 0.1;
  k.part('Floor', () => k.box('floor', 0x6d6a64, [L / 2, -0.06, back / 2], [L, 0.12, -back], { bevel: 0 }));
  k.part('house', () => {
    const slab = (x0: number, x1: number, z0: number, z1: number) => {
      k.box('concrete', tone.warm, [(x0 + x1) / 2, (LANE.clear + DECK - top) / 2, (z0 + z1) / 2], [x1 - x0, DECK - top - LANE.clear, z0 - z1], { bevel: 0 });
      k.box('floor', 0x8c887f, [(x0 + x1) / 2, DECK - top / 2, (z0 + z1) / 2], [x1 - x0, top, z0 - z1], { bevel: 0 });
    };
    slab(0, a, LIP, back); slab(b, L, LIP, back); slab(a, b, LIP, HOLE.front); slab(a, b, HOLE.back, back);
    // It goes down into the ground: no light passes under its ends.
    k.box('concrete', 0x7b776e, [L / 2, (DECK - top - FOOTING) / 2, (back - D) / 2], [L, DECK - top + FOOTING, D + back], { bevel: 0 });
    k.box('floor', 0x8c887f, [L / 2, DECK - top / 2, (back - D) / 2], [L, top, D + back], { bevel: 0 });
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}
/** What is laid in the floor: the rings of the garden, the way in, the floors of the first storey, and the lines of the lane. */
export function paintFloor(g: Marker, level: number) {
  const { length: L } = clinicRoom(level), hub = hubOf(level), mint = '#8ec5b0', pearl = '#e2ddcf', n = levelOf(level), first = STOREYS[0]!, cell = 0.09;
  const area = (color: string, x0: number, x1: number, z0: number, z1: number, inside: (u: number, v: number) => boolean) => {
    for (let z = z0; z < z1; z += cell) for (let x = x0, start: number | null = null; x <= x1 + cell; x += cell) {
      const on = x <= x1 && inside(x - hub, z + cell / 2 - HUB_Z);
      if (on && start === null) start = x; else if (!on && start !== null) { g.fill(color, start, z, x - start, cell + 0.01); start = null; }
    }
  };
  const ring = (color: string, r0: number, r1: number, half = 180) => area(color, hub - r1, hub + r1, HUB_Z - r1, HUB_Z + r1, (u, v) => { const r = Math.hypot(u, v); return r >= r0 && r <= r1 && Math.abs(Math.atan2(u, -v)) <= rad(half); });
  { const left = rad(leftOf(level, first)), right = rad(first.half); area('#b9ad98', hub - first.far, hub + first.far, HUB_Z - first.far, HUB_Z + first.far, (u, v) => { const r = Math.hypot(u, v), a = Math.atan2(u, -v); return r >= first.near && r <= first.far && a <= right && a >= -left; }); }
  ring('#50585d', 0, 6.12); ring('#d8d1c2', 0, 5.11); ring('#b58a3c', 5.02, 5.11);
  // The way in, from the edge to the garden, and the edge of the forecourt.
  g.fill('#50585d', hub - 1.8, HUB_Z + 6, 3.6, LIP - HUB_Z - 6);
  for (const s of [-1.8, 1.72]) g.fill('#b58a3c', hub + s, HUB_Z + 6.05, 0.08, LIP - HUB_Z - 6.1);
  if (n > 1) { const [u, v] = [-0.3677 * UNIT, 0.0848 * UNIT]; area('#b9ad98', hub + u - 5.5, hub + u + 5.5, HUB_Z + v - 5.5, HUB_Z + v + 0.2, (x, y) => { const r = Math.hypot(x - u, y - v); return r <= 5.4 && Math.abs(Math.atan2(x - u, v - y)) <= rad(80); }); }
  // The way of a patient in the lane, from the stairs to the shelves.
  g.line(pearl, [0, -1.78], [L, -1.78], 0.06); g.line(mint, [hub - 7, -5.2], [hub + 4.4, -5.2], 0.05);
}

/** The lane under the forecourt: its back wall, its posts, its lamps, and the edge of the plinth over it. */
export function lane(k: Kit, level: number, on: number) {
  const { length: L } = clinicRoom(level), hub = hubOf(level), n = levelOf(level), back = LANE.back;
  k.part('house', () => {
    for (let x = 0, w = L / Math.round(L / 2.05); x < L - 0.1; x += w) {
      k.box('panel', tone.warm, [x + w / 2, 1.42, back + 0.03], [w - 0.05, 2.1, 0.06], { bevel: 0.012 });
      k.box('machine', tone.carbon, [x + w / 2, 0.18, back + 0.04], [w - 0.01, 0.36, 0.08], { bevel: 0.01 });
    }
    k.box('steel', tone.brass, [L / 2, 2.5, back + 0.05], [L, 0.05, 0.1], { bevel: 0 }); k.box('paint', tone.mint, [L / 2, 0.4, back + 0.07], [L, 0.05, 0.02], { bevel: 0 });
    for (const x of [0.09, L - 0.09]) k.box('concrete', tone.warm, [x, LANE.clear / 2, (LIP + back) / 2], [0.18, LANE.clear, LIP - back - 0.08], { bevel: 0 });
    for (const u of [...(n > 1 ? [-18.4, -14.3] : []), -1.45, 5.15, 10.35, 14.75]) { k.rod('panel', tone.pearl, [hub + u, 0.12, LIP - 0.3], [hub + u, LANE.clear, LIP - 0.3], 0.13, 0.13, 18); k.rod('steel', tone.brass, [hub + u, 0, LIP - 0.3], [hub + u, 0.12, LIP - 0.3], 0.2, 0.16, 18); }
    // The edge: carbon, a line of brass, one lamp for each level under the pearl lip.
    k.box('panel', tone.pearl, [L / 2, DECK - 0.09, LIP + 0.05], [L, 0.16, 0.12], { bevel: 0.03 }); k.box('machine', tone.carbon, [L / 2, DECK - 0.23, LIP + 0.03], [L, 0.13, 0.08], { bevel: 0.01 }); k.box('steel', tone.brass, [L / 2, DECK - 0.315, LIP + 0.03], [L, 0.04, 0.09], { bevel: 0 });
    for (let i = 0; i < n; i++) lamp(k, tone.amber, 4 * on, [hub + (i - (n - 1) / 2) * 1.3, DECK - 0.23, LIP + 0.075], [0.9, 0.07, 0.012]);
    // The ends of the plinth: pearl corner blocks.
    for (const x of [0.2, L - 0.2]) k.box('panel', tone.pearl, [x, DECK / 2 - 0.12, LIP + 0.02], [0.4, DECK - 0.24, 0.2], { bevel: 0.05 });
  });
  k.part('lane lamps', () => { for (const x of laneLamps(level)) { k.box('machine', tone.carbon, [x, LANE.clear - 0.03, -6.1], [1.3, 0.06, 0.2], { bevel: 0.01 }); lamp(k, hue.warm, 6 * on, [x, LANE.clear - 0.065, -6.1], [1.16, 0.012, 0.13]); } });
}
export const laneLamps = (level: number) => [...(levelOf(level) > 1 ? [-16.4] : []), -9.6, -4.6, 2, 7.5, 12.6, 17.4].map((u) => hubOf(level) + u);

/** A rail of brass and glass along points: every terrace has one. */
export function rail(k: Kit, points: readonly V3[]) {
  k.part('house', () => points.slice(1).forEach((b, i) => {
    const a = points[i]!, dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, dz), turn = Math.atan2(-dz, dx), mid: V3 = [(a[0] + b[0]) / 2, a[1] + 0.5, (a[2] + b[2]) / 2];
    if (!i) k.rod('steel', tone.brass, a, [a[0], a[1] + 1.02, a[2]], 0.022, 0.022, 7);
    k.rod('steel', tone.brass, b, [b[0], b[1] + 1.02, b[2]], 0.022, 0.022, 7);
    k.rod('steel', tone.brass, [a[0], a[1] + 1.03, a[2]], [b[0], b[1] + 1.03, b[2]], 0.032, 0.032, 8);
    k.box('glass', 0xc9e4df, mid, [long - 0.05, 0.8, 0.014], { rot: [0, turn, 0], bevel: 0 });
  }));
}
const curve = (r: number, y: number, a0: number, a1: number) => { const n = Math.max(1, Math.round((Math.abs(a1 - a0) * r) / 72)); return Array.from({ length: n + 1 }, (_, i) => polar(r, a0 + ((a1 - a0) * i) / n, y)); };

/** The storeys of the crescent: bands of pearl, dark ends with lit panes, fins of brass, and rooms open to the garden. */
export function storeys(k: Kit, level: number, on: number) {
  const all = storeysOf(level), n = levelOf(level);
  all.forEach((s, i) => {
    const step = (2 * s.half) / s.bays, mid = (s.bays - 1) / 2, clear = s.high - BAND.high, y = s.y + (i ? 0 : 0.002), top = s.y + clear, inner = s.far - WALL, left = leftOf(level, s), openEnd = (s.open + 0.5) * step;
    k.part('house', () => {
      // Ceiling, band and the floor over it.
      arc(k, 'panel', tone.pearl, s.near - BAND.over, s.far, top, s.y + s.high - 0.02, -left, s.half, 3);
      arc(k, 'concrete', all[i + 1] ? tone.floor : tone.pearl, s.near - BAND.over, s.far, s.y + s.high - 0.02, s.y + s.high, -left, s.half, 3);
      arc(k, 'steel', tone.brass, s.near - BAND.over - 0.03, s.near - BAND.over, top + 0.04, top + 0.12, -left, s.half, 3);
      // The back wall, with a window behind each room and a door where the lift stops.
      const lifts = n > 1, door = (0.74 / inner) * (180 / Math.PI), low = 1.05, high = 2.75;
      const skin = (a: number, b: number, from: number) => arc(k, 'machine', tone.carbon, s.far - 0.02, s.far + 0.05, from, top + 0.1, a, b, 3);
      if (lifts) { skin(-left, -door, y); skin(door, s.half, y); skin(-door, door, s.y + 2.36); } else skin(-left, s.half, y);
      const wall = (a: number, b: number, from: number, to: number) => arc(k, 'panel', tone.warm, inner, s.far - 0.02, from, to, a, b, 3);
      for (let b = -mid; b <= mid; b++) {
        const c = b * step, a0 = c - step / 2, a1 = c + step / 2;
        if (a0 < -left - 0.1) continue;
        if (Math.abs(b) > s.open) { wall(a0, a1, y, top); continue; }
        if (!b && lifts) { wall(a0, -door, y, top); wall(door, a1, y, top); wall(-door, door, s.y + 2.36, top); arc(k, 'steel', tone.brass, inner - 0.05, s.far, s.y + 2.32, s.y + 2.36, -door, door); continue; }
        const w = b ? 4.4 : 7;
        wall(a0, a1, y, s.y + low); wall(a0, a1, s.y + high, top); wall(a0, c - w, s.y + low, s.y + high); wall(c + w, a1, s.y + low, s.y + high);
        arc(k, 'glass', 0xcfe6e4, s.far - 0.1, s.far - 0.08, s.y + low, s.y + high, c - w, c + w); arc(k, 'steel', tone.brass, inner - 0.03, s.far, s.y + low - 0.03, s.y + low + 0.03, c - w, c + w); arc(k, 'steel', tone.brass, inner - 0.03, s.far, s.y + high - 0.03, s.y + high + 0.03, c - w, c + w);
      }
      // Between two rooms: a low wall and glass over it, short of the front, so that people go along inside.
      for (let b = -s.open; b < s.open; b++) facingHub(k, (s.near + 1.5 + inner) / 2, (b + 0.5) * step, s.y, (q) => {
        const long = inner - s.near - 1.5;
        q.box('panel', tone.pearl, [0, 0.6, 0], [0.1, 1.2, long], { bevel: 0.02 }); q.box('steel', tone.brass, [0, 1.22, 0], [0.12, 0.04, long], { bevel: 0 }); q.box('glass', 0xcfe6e0, [0, (1.24 + clear) / 2, 0], [0.03, clear - 1.26, long], { bevel: 0 });
        q.box('steel', tone.brass, [0, clear / 2, long / 2 - 0.03], [0.1, clear, 0.06], { bevel: 0.01 });
      });
      for (const side of [-1, 1]) {
        const last = side < 0 ? left : s.half;
        // The rooms end at a full wall. Past it the bays are closed: carbon, pearl at the foot, lit panes.
        for (const deg of [openEnd * side, (last - 0.55) * side]) facingHub(k, (s.near + s.far) / 2, deg, s.y, (q) => q.box(deg * side > openEnd + 1 ? 'machine' : 'panel', deg * side > openEnd + 1 ? tone.carbon : tone.warm, [0, clear / 2 + 0.001, 0], [0.16, clear - 0.002, s.far - s.near - 0.03], { bevel: 0.01 }));
        arc(k, 'machine', tone.carbon, s.near, s.near + WALL, y, top, openEnd * side, last * side, 3);
        if (!i) arc(k, 'panel', tone.pearl, s.near - 0.05, s.near, y, s.y + s.high * 0.32, openEnd * side, last * side, 3);
        for (let b = s.open + 1; b <= mid && (b + 0.5) * step < last + 0.1; b++) {
          const c = b * step * side, w = step * 0.39, lit = (b + mid * (side + 1)) % 3 !== 1;
          arc(k, lit ? 'lamp' : 'glass', lit ? shine(tone.amber, 1.5 * on + 0.02) : 0x4d656c, s.near - 0.06, s.near - 0.005, s.y + s.high * 0.38, s.y + s.high * 0.74, c - w, c + w);
          for (const e of [-w, 0, w]) facingHub(k, s.near - 0.05, c + e, s.y + s.high * 0.56, (q) => q.box('steel', tone.brass, [0, 0, 0], [0.05, s.high * 0.38, 0.08], { bevel: 0 }));
        }
      }
    });
    k.part('house', () => { for (let b = -Math.round(left / step - 0.5) - 0.5; b <= mid + 0.5; b++) facingHub(k, s.near, b * step + (b * step < 0.1 - left ? 0.3 : b > mid ? -0.3 : 0), s.y, (q) => q.box('steel', tone.brass, [0, clear / 2 + 0.001, 0.03], [0.09, clear - 0.002, 0.26], { bevel: 0.015 })); });
    // One flat lamp under the ceiling of each room.
    k.part('house', () => { for (let b = -s.open; b <= s.open; b++) facingHub(k, s.near + (s.far - s.near) * 0.42, b * step, top, (q) => { q.box('machine', tone.carbon, [0, -0.025, 0], [1.5, 0.05, 0.42], { bevel: 0.01 }); lamp(q, 0xffeacb, 5 * on, [0, -0.056, 0], [1.38, 0.012, 0.32]); }); });
  });
  // The terraces: people walk on the first roof, and on the second one when it has rooms behind it.
  const [one, two, three] = STOREYS as readonly [typeof STOREYS[number], typeof STOREYS[number], typeof STOREYS[number]], y1 = two.y, end = one.half - 0.4, start = leftOf(level, one) - 0.4, link = 4.6;
  rail(k, curve(one.near - 0.04, y1, -start, end));
  rail(k, curve(one.far - 0.08, y1, two.half + 0.6, 93.6 - link)); rail(k, curve(one.far - 0.08, y1, 93.6 + link, end)); rail(k, curve(one.far - 0.08, y1, -two.half - 0.6, -start));
  rail(k, [polar(one.near - 0.04, -start, y1), polar((one.near + one.far) / 2, -start, y1), polar(one.far - 0.08, -start, y1)]);
  const r = FLIGHT.u / Math.sin(rad(end));
  rail(k, [polar(one.near - 0.04, end, y1), polar(r - FLIGHT.half - 0.72, end, y1), polar(r - FLIGHT.half - 0.06, end, y1)]); rail(k, [polar(r + FLIGHT.half + 0.06, end, y1), polar(one.far - 0.08, end, y1)]);
  if (n > 1) { const y2 = three.y, e = two.half - 0.5; rail(k, curve(two.near - 0.04, y2, -e, e)); for (const s of [-1, 1]) { rail(k, curve(two.far - 0.08, y2, (three.half + 0.6) * s, e * s)); rail(k, [polar(two.near - 0.04, e * s, y2), polar((two.near + two.far) / 2, e * s, y2), polar(two.far - 0.08, e * s, y2)]); } }
}

/** The plate from the first roof to the landing round. */
export const linkPlate = (k: Kit) => k.part('house', () => facingHub(k, 0.34 * UNIT - 0.14, 93.6, PAD.top - 0.05, (q) => { q.box('panel', tone.pearl, [0, 0, 0], [1.66, 0.1, 0.98], { bevel: 0.02 }); for (const s of [-1, 1]) { q.rod('steel', tone.brass, [s * 0.78, 0.05, -0.5], [s * 0.78, 1.05, -0.5], 0.02, 0.02, 7); q.rod('steel', tone.brass, [s * 0.78, 0.05, 0.5], [s * 0.78, 1.05, 0.5], 0.02, 0.02, 7); q.rod('steel', tone.brass, [s * 0.78, 1.05, -0.5], [s * 0.78, 1.05, 0.5], 0.03, 0.03, 7); } }));

/** Where a fan turns: over each handler of a roof, and over the bay. */
export const fansOf = (level: number): { at: V3; r: number }[] => [
  ...[-1, 1].map((s) => ({ at: polar(0.285 * UNIT, s * 63, 0.287 * UNIT), r: 0.026 * UNIT })),
  ...(levelOf(level) > 1 ? [-1, 1].map((s) => ({ at: polar(0.29 * UNIT, s * 22.9, 0.394 * UNIT), r: 0.021 * UNIT })) : []),
];
/** The air handlers of the roofs, with the ring in which each fan turns. */
export function handlers(k: Kit, level: number) {
  k.part('house', () => fansOf(level).forEach(({ at: [x, y, z], r }, i) => {
    const roof = STOREYS[i > 1 ? 2 : 1]!, base = roof.y + roof.high, deg = (Math.atan2(x, -z) * 180) / Math.PI, w = r * 2.3;
    facingHub(k, Math.hypot(x, z), deg, 0, (q) => {
      q.box('steel', 0x8d969a, [0, (base + y - 0.2) / 2, 0], [w, y - 0.2 - base, w * 0.94], { bevel: 0.05 }); q.box('machine', tone.carbon, [0, base + 0.09, 0], [w + 0.1, 0.18, w], { bevel: 0.03 });
      for (let j = 0; j < 4; j++) q.box('shade', 0x20282c, [0, base + 0.32 + j * 0.13, w * 0.47 + 0.004], [w * 0.8, 0.05, 0.02], { bevel: 0 });
      q.add('machine', tone.carbon, new T.CylinderGeometry(r + 0.05, r + 0.05, 0.26, 28, 1, true).translate(0, y - 0.07, 0)); q.rod('shade', 0x14191c, [0, y - 0.21, 0], [0, y - 0.19, 0], r + 0.04, r + 0.04, 24);
    });
  }));
}
/** The blades, drawn round their own middle for a fan of one metre. */
export function blades(k: Kit) {
  k.rod('machine', tone.carbon, [0, -0.06, 0], [0, 0.03, 0], 0.16, 0.13, 14);
  for (let i = 0; i < 4; i++) k.at([0, 0, 0], (i * Math.PI) / 2, (q) => q.box('steel', tone.pearl, [0.54, -0.02, 0], [0.8, 0.02, 0.26], { rot: [0.32, 0, 0], bevel: 0 }));
}

/** The way in: a pearl canopy over open doors, two blue strips and one lamp of ice, and the sign of the clinic over it. */
export function entrance(k: Kit, on: number) {
  const { r, deep, width: w, under, door } = ENTRANCE, front = -r + deep / 2, back = -r - deep / 2, near = -STOREYS[0]!.near;
  k.part('house', () => {
    k.box('panel', tone.pearl, [0, under + 0.215, -r], [w, 0.43, deep], { bevel: 0.1 }); k.box('steel', tone.brass, [0, under + 0.2, front + 0.02], [w - 0.1, 0.14, 0.05], { bevel: 0.01 });
    for (const s of [-1, 1]) {
      k.box('panel', tone.pearl, [s * 1.3, under / 2, back + 0.52], [0.5, under - 0.01, 0.98], { bevel: 0.08 }); lamp(k, tone.blue, 3.4 * on, [s * 1.3, 1.62, back + 1.03], [0.1, 2.3, 0.02]);
      // The two leaves stand open against the jambs.
      k.box('glass', 0xd0e6ec, [s * (door / 2 + 0.03), 1.3, near + 0.86], [0.02, 2.5, 0.7], { bevel: 0 }); k.box('steel', tone.brass, [s * (door / 2 + 0.03), 2.58, near + 0.86], [0.05, 0.06, 0.74], { bevel: 0 });
    }
    k.box('machine', tone.carbon, [0, under - 0.03, -r + 0.3], [1.9, 0.06, 0.3], { bevel: 0.01 }); lamp(k, tone.ice, 6 * on, [0, under - 0.066, -r + 0.3], [1.74, 0.014, 0.22]);
  });
  k.part('sign', () => {
    const { r: far, y, radius } = MEDALLION;
    medallion(k, 0, y, -far - 0.3, radius);
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [s * 0.8, STOREYS[1]!.y, -far - 0.42], [s * 0.8, y, -far - 0.42], 0.05, 0.05, 10);
    lamp(k, tone.amber, 3 * on, [0, y - radius - 0.03, -far - 0.2], [1.2, 0.04, 0.05]);
  });
}
/** The sign of the building on the colony: two capsules crossed on a carbon disc, with its brass rim. */
export function medallion(k: Kit, x: number, y: number, z: number, r: number) {
  k.rod('steel', tone.brass, [x, y, z], [x, y, z + 0.06], r, r, 36); k.rod('machine', tone.carbon, [x, y, z + 0.06], [x, y, z + 0.09], r * 0.9, r * 0.9, 36);
  for (const [s, c] of [[1, tone.terracotta], [-1, tone.pearl]] as const) {
    const dx = 0.42 * r * s, dy = 0.42 * r, at = z + 0.09 + r * (s > 0 ? 0.2 : 0.04);
    k.rod('panel', c, [x - dx, y - dy, at], [x + dx, y + dy, at], r * 0.16, r * 0.16, 18);
    for (const e of [-1, 1]) k.add('panel', c, new T.SphereGeometry(r * 0.16, 14, 10).translate(x + e * dx, y + e * dy, at));
  }
}
/** The gap between a storey and the lift behind it, closed by a small landing at each stop. */
export function landings(k: Kit, level: number) {
  const n = levelOf(level);
  if (n < 2) return;
  k.part('house', () => storeysOf(level).forEach((s, i) => {
    const back = -s.far + 0.02, front = LIFT.front + 0.02, w = 2 * LIFT.half + 0.12, mid = (back + front) / 2, deep = back - front;
    if (i) k.box('concrete', tone.floor, [0, s.y - 0.08, mid], [w, 0.16, deep], { bevel: 0 });
    k.box('panel', tone.warm, [0, s.y + 2.42, mid], [w, 0.12, deep], { bevel: 0 });
    for (const q of [-1, 1]) k.box('panel', tone.warm, [q * (w / 2 + 0.03), s.y + 1.24, mid], [0.06, 2.46, deep], { bevel: 0 });
  }));
}
