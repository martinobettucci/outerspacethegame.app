/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** The square of the market, its two arcades with their galleries, and the roofs over the stalls. The tower is in
 * `marketTower.ts`. Sizes and colours are those of the building on the colony (`architecture/market.ts`). */
import * as T from 'three';
import type { Marker } from './frame';
import type { Kit, V3 } from './kit';
import { rail } from './labShell';
import { hue, lamp } from './machines';
import { ARCADE, atWing, countersAt, DAIS, DESKS, FLIGHT, flightsOf, GALLERY, GLOBE, has, HOIST, KIOSK, LIFT, marketRoom, MIDDLE, PENT, PYLON, SCALES, sides, tall, TENT, UNIT, type Side, type Vault } from './marketPlan';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';

/** Colours of the building seen from the colony: pearl, cobalt and brass, black at the portal, and its awnings. */
export const tone = { pearl: 0xe0dbd1, warm: 0xcfc6b6, carbon: 0x2b3238, black: 0x14181c, brass: 0xb58a3c, cobalt: 0x2f62a8, terra: 0xb45a3c, mint: 0x7cc4ab, ochre: 0xc9912f, slate: 0x5b646a, ice: 0xbfeaff, amber: 0xffb765, plasma: 0xa05cff, blue: 0x45c8ff, red: 0xff3524 } as const;
export const shine = (c: number, power: number) => new T.Color(c).multiplyScalar(power);
/** The vault of each counter, in the order of the colony. */
export const awnings = [tone.terra, tone.mint, tone.ochre] as const;
/** The neon of each wing: under its gallery, then on its glazed room. */
const neon = { [-1]: [tone.plasma, tone.blue], [1]: [tone.blue, tone.plasma] } as const satisfies Record<Side, readonly [number, number]>;

/** Part of an oval ring that stands up, drawn in short bars. Angles from the right, upwards. */
export function bow(k: Kit, stuff: 'steel' | 'panel' | 'paint', color: number, [x, y, z]: V3, rx: number, ry: number, thick: number, from: number, to: number, n = 18) {
  const at = (i: number): V3 => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z]; };
  for (let i = 0; i < n; i++) k.rod(stuff, color, at(i), at(i + 1), thick, thick, 12);
}
export const arc = (k: Kit, stuff: 'steel' | 'panel' | 'paint', color: number, at: V3, radius: number, thick: number, from: number, to: number, n = 18) => bow(k, stuff, color, at, radius, radius, thick, from, to, n);

/** The paving: joints, the rings of the steps round the globe, the place of each counter and the four shafts of its lifts. */
export function paving(g: Marker, level: number) {
  const { length: L, depth: D } = marketRoom(level), joint = '#343a3f', brass = '#a5834a', pearl = '#b9b3a4', cobalt = '#3f6fae', hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
  for (let x = 1.6; x < L; x += 1.6) g.line(joint, [x, -D], [x, 0], 0.028);
  for (let z = -1.6; z > -D; z -= 1.6) g.line(joint, [0, z], [L, z], 0.018);
  for (const [r, color, w] of [[GLOBE.square, '#59636a', 0.34], [0.142 * UNIT, brass, 0.14], [0.132 * UNIT, joint, 0.06], [0.09 * UNIT, brass, 0.06]] as const) g.ring(color, GLOBE.x, GLOBE.z, r, w);
  countersAt(level).forEach((x, i) => {
    g.frame(hex(awnings[i]!), x - 3.3, -10.9, 6.6, 5.6, 0.07); g.ring(pearl, x, SCALES.z, 1.1, 0.06);
    for (const s of [-1, 1]) for (const z of [LIFT.front, LIFT.back]) g.fill('#07090b', x + s * SCALES.arm - LIFT.x - 0.05, z - LIFT.z - 0.03, 2 * LIFT.x + 0.1, 2 * LIFT.z + 0.06);
  });
  if (has(level).floor) for (const r of [2.3, 2.75]) g.ring(r < 2.5 ? brass : cobalt, DAIS.x, DAIS.z, r, 0.09);
  if (has(level).hoist) g.ring(cobalt, HOIST.x, HOIST.z, 1.6, 0.1);
}

/** The slab of the square and its low lamps along the cut. */
export function square(k: Kit, level: number, on: number) {
  const { length: L, depth: D } = marketRoom(level);
  k.part('Floor', () => k.box('floor', 0x555b60, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  for (const x of [0.45, 10.6, 27.1, L - 0.45]) k.part('low lamp', () => {
    k.rod('machine', tone.carbon, [x, 0, -0.75], [x, 0.7, -0.75], 0.12, 0.11, 16); k.rod('lamp', shine(tone.amber, 4 * on), [x, 0.7, -0.75], [x, 0.86, -0.75], 0.09, 0.09, 16); k.rod('steel', tone.brass, [x, 0.86, -0.75], [x, 0.91, -0.75], 0.13, 0.12, 16);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

/** A box of a wing, between two distances from the middle. */
const span = (k: Kit, stuff: 'panel' | 'machine' | 'glass' | 'steel' | 'paint', color: number, side: Side, [a, b]: readonly [number, number], [y0, y1]: readonly [number, number], [z0, z1]: readonly [number, number], bevel = 0.03) =>
  k.box(stuff, color, [atWing(side, (a + b) / 2), (y0 + y1) / 2, (z0 + z1) / 2], [b - a, y1 - y0, Math.abs(z1 - z0)], { bevel });
/** A lit window between brass bars, on a wall that looks at the square. */
function pane(k: Kit, x: number, y: number, z: number, w: number, h: number, power: number, bars = 3) {
  k.box('panel', tone.black, [x, y, z + 0.02], [w + 0.24, h + 0.24, 0.06], { bevel: 0.02 }); lamp(k, tone.amber, power, [x, y, z + 0.055], [w, h, 0.02]);
  for (let i = 0; i <= bars; i++) k.box('steel', tone.brass, [x - w / 2 + (i * w) / bars, y, z + 0.075], [0.05, h + 0.08, 0.05], { bevel: 0 });
  for (const s of [-1, 1]) k.box('steel', tone.brass, [x, y + (s * h) / 2, z + 0.075], [w + 0.1, 0.05, 0.05], { bevel: 0 });
}

/** The ground arcades, at every level: brass columns, horseshoe arches, lit windows, coloured desks, and a kiosk at each end. */
export function arcades(k: Kit, on: number) {
  const { from, to, front, edge, wall, back, under, top, columns, bays } = ARCADE;
  for (const s of sides) {
    k.part('house', () => {
      span(k, 'panel', 0x39434b, s, [from, to], [0, under], [wall, back]); span(k, 'panel', tone.slate, s, [from, to], [under, top], [edge - 0.36, back], 0.02);
      span(k, 'panel', tone.pearl, s, [from + 0.3, to], [top - 0.76, top - 0.005], [edge + 0.08, edge - 0.36], 0.03);
      span(k, 'steel', tone.brass, s, [from + 0.3, to], [under - 0.45, under - 0.02], [front + 0.13, front - 0.13], 0.02);
      span(k, 'machine', tone.carbon, s, [from, to], [0, 0.5], [wall + 0.06, wall], 0.01);
      for (const off of columns) { const x = atWing(s, off); k.rod('steel', tone.brass, [x, 0.34, front], [x, under - 0.4, front], 0.17, 0.15, 18); k.box('machine', tone.carbon, [x, 0.17, front], [0.52, 0.34, 0.52], { bevel: 0.03 }); k.rod('steel', 0x8d6a2a, [x, 2.95, front], [x, 3.13, front], 0.23, 0.23, 18); }
      bays.forEach((off, i) => {
        const x = atWing(s, off);
        arc(k, 'steel', tone.brass, [x, 3.05, front], 1.66, 0.1, 0, Math.PI, 16);
        pane(k, x, tall(0.198), wall, 0.075 * UNIT, 0.024 * UNIT, 2.6 * on, 4);
        // Under each window: a glazed case let into the wall.
        k.box('panel', tone.cobalt, [x, 1.75, wall + 0.02], [2.5, 1.9, 0.06], { bevel: 0.02 }); k.box('panel', i % 2 ? 0x24466f : 0x2a527f, [x, 1.75, wall + 0.06], [2.2, 1.6, 0.04], { bevel: 0.01 });
      });
      lamp(k, tone.amber, 2.4 * on, [atWing(s, 5.5), under - 0.04, -15.5], [1.6, 0.05, 0.12]);
      for (const off of bays) lamp(k, tone.amber, 2.4 * on, [atWing(s, off), under - 0.04, -15.7], [1.8, 0.05, 0.12]);
    });
    DESKS.bays.forEach((bay, i) => k.part('arcade desk', () => {
      const x = atWing(s, bays[bay]!), { z, depth: d, width: w, top: h } = DESKS, color = awnings[i]!;
      k.box('paint', tone.carbon, [x, 0.06, z], [w - 0.16, 0.12, d - 0.12]); k.box('panel', color, [x, 0.53, z], [w - 0.06, 0.84, d - 0.06], { bevel: 0.04 }); k.box('panel', tone.pearl, [x, h - 0.035, z], [w, 0.07, d], { bevel: 0.02 });
      for (const u of [-0.72, 0, 0.72]) k.box('steel', tone.brass, [x + u, 0.53, z + d / 2 - 0.02], [0.04, 0.7, 0.03], { bevel: 0 });
    }));
    k.part('kiosk', () => {
      const { off, half, front: f, back: b, top: h } = KIOSK, x = atWing(s, off);
      span(k, 'panel', tone.cobalt, s, [off - half, off + half], [0.12, h - 0.36], [f - 0.12, b]); span(k, 'machine', tone.carbon, s, [off - half + 0.06, off + half - 0.06], [0, 0.12], [f - 0.18, b + 0.06]); span(k, 'panel', tone.pearl, s, [off - half - 0.1, off + half + 0.1], [h - 0.36, h], [f, b - 0.05], 0.05);
      pane(k, x, tall(0.13), f - 0.13, 0.06 * UNIT, 0.54, 3 * on, 2);
    });
  }
}

/** The outside stair of each gallery, with its landing on the edge of the slab. */
function flights(k: Kit, level: number) {
  for (const { side, stairs: { x, z, count: n, run, rise } } of flightsOf(level)) k.part('flight', () => {
    const w = FLIGHT.wide / 2, y = ARCADE.top, along = (i: number) => x - side * i * run, slope = Math.atan2(n * rise, -side * n * run), long = Math.hypot(n * run, n * rise), end = along(n), out = end - side * FLIGHT.landing;
    for (let i = 0; i < n; i++) k.box('steel', i % 2 ? 0x59636b : 0x4c565e, [along(i + 0.5), (i + 1) * rise - 0.02, z], [run + 0.015, 0.04, 2 * w - 0.08], { bevel: 0.006 });
    for (const s of [-1, 1]) {
      const h = z + s * (w - 0.02);
      k.box('paint', tone.carbon, [x - (side * n * run) / 2, (n * rise) / 2 - 0.04, h], [long - 0.8, 0.2, 0.04], { rot: [0, 0, slope], bevel: 0.01 });
      for (let i = 0; i < n; i += 4) k.rod('steel', tone.brass, [along(i + 0.5), (i + 1) * rise - 0.02, h], [along(i + 0.5), (i + 1) * rise + 1, h], 0.022, 0.022, 7);
      for (const up of [0.5, 1]) k.rod('steel', tone.brass, [along(0.5), rise + up, h], [end, y + up, h], up > 0.9 ? 0.034 : 0.018, up > 0.9 ? 0.034 : 0.018, 8);
    }
    // The landing reaches the slab behind it. Two props carry it.
    k.box('panel', tone.slate, [(end + out) / 2, y - 0.07, (z + w + ARCADE.edge + 0.08) / 2], [FLIGHT.landing, 0.14, z + w - ARCADE.edge - 0.08], { bevel: 0.01 });
    rail(k, y, [end, z + w - 0.02], [out + side * 0.04, z + w - 0.02]); rail(k, y, [out + side * 0.04, z + w - 0.02], [out + side * 0.04, ARCADE.edge + 0.1]);
    for (const q of [end - side * 0.1, out + side * 0.1]) k.rod('steel', tone.slate, [q, 0, z + w - 0.1], [q, y - 0.14, z + w - 0.1], 0.06, 0.06, 12);
  });
}

/** The upper floors of the two wings, from the second level. */
export function galleries(k: Kit, level: number, on: number) {
  const n = levelOf(level), { from, to, columns, front, eaves, wall, under, top } = GALLERY, y = ARCADE.top;
  if (n < 2) return;
  flights(k, level);
  for (const s of sides) {
    k.part('house', () => {
      span(k, 'panel', tone.cobalt, s, [from, to], [y, under], [wall, ARCADE.back + 0.1]); span(k, 'panel', tone.pearl, s, [from - 0.15, to + 0.15], [under, top], [eaves, ARCADE.back], 0.05);
      for (const off of columns) { const x = atWing(s, off); k.rod('steel', tone.brass, [x, y, front], [x, under, front], 0.13, 0.11, 16); k.rod('machine', tone.carbon, [x, y, front], [x, y + 0.2, front], 0.24, 0.2, 16); }
      columns.slice(1).forEach((off, i) => { const x = atWing(s, (off + columns[i]!) / 2); bow(k, 'steel', tone.brass, [x, tall(0.34), front], 1.99, 0.046 * UNIT, 0.09, 0, Math.PI, 16); lamp(k, tone.amber, 2.6 * on, [x, under - 0.04, -16.3], [2.2, 0.05, 0.12]); });
      // One long lit window, as outside.
      const mid = (from + to) / 2, wide = 0.46 * UNIT; pane(k, atWing(s, mid), tall(0.345), wall, wide, 0.022 * UNIT, 2.6 * on, 18);
      for (let i = 0; i < 4; i++) k.box('panel', 0x24466f, [atWing(s, mid + (i - 1.5) * 3.6), y + 0.75, wall + 0.03], [3.2, 1.1, 0.05], { bevel: 0.015 });
      lamp(k, neon[s][0], 6 * on, [atWing(s, 14.25), tall(0.262), ARCADE.edge + 0.095], [0.5 * UNIT, 0.16, 0.03]);
    });
    k.part('house', () => {
      const z = ARCADE.edge - 0.12, gate = [FLIGHT.top - FLIGHT.landing, FLIGHT.top], lift = n > 2 && s < 0 ? [3.95, 5.45] : null, stops = [ARCADE.from + 0.1, ...(lift ?? []), ...gate, ARCADE.to - 0.1];
      for (let i = 0; i < stops.length; i += 2) if (stops[i + 1]! - stops[i]! > 0.2) rail(k, y, [atWing(s, stops[i]!), z], [atWing(s, stops[i + 1]!), z]);
      rail(k, y, [atWing(s, ARCADE.to - 0.1), z], [atWing(s, ARCADE.to - 0.1), ARCADE.back + 0.1]);
    });
    if (n < 3) continue;
    k.part('house', () => {
      const p = PENT, mid = (p.from + p.to) / 2 + 0.15;
      span(k, 'panel', tone.cobalt, s, [p.from + 0.45, p.to], [top, p.under], [p.front - 0.5, p.back]); span(k, 'glass', 0xa9cfe0, s, [p.from + 0.45, p.to], [top + 0.1, p.under], [p.front, p.front - 0.03], 0); span(k, 'panel', tone.pearl, s, [p.from, p.to + 0.45], [p.under, p.top], [p.eaves, p.back - 0.2], 0.05);
      for (let i = 0; i <= 6; i++) k.box('steel', tone.brass, [atWing(s, p.from + 0.45 + (i * (p.to - p.from - 0.45)) / 6), (top + p.under) / 2, p.front], [0.09, p.under - top, 0.09], { bevel: 0.01 });
      span(k, 'machine', tone.carbon, s, [p.from + 0.45, p.to], [top, top + 0.2], [p.front + 0.04, p.front - 0.08], 0.01); lamp(k, tone.amber, 1.6 * on, [atWing(s, mid), p.under - 0.5, p.front - 0.47], [p.to - p.from - 1.4, 0.4, 0.02]);
      lamp(k, neon[s][1], 6 * on, [atWing(s, mid), tall(0.48), p.eaves + 0.015], [0.31 * UNIT, 0.16, 0.03]);
    });
    k.part('house', () => { const [a, b, c] = PYLON.low, [d, e, f] = PYLON.high; k.rod('panel', tone.pearl, [atWing(s, a), b, c], [atWing(s, d), e, f], 0.48, 0.14, 10); k.rod('machine', tone.carbon, [atWing(s, a), ARCADE.top, c], [atWing(s, a), ARCADE.top + 0.35, c], 0.8, 0.6, 12); });
  }
  if (n > 2) for (const s of sides) k.part('ice lamp', () => {
    const x = MIDDLE + s * 2.6, y1 = tall(0.315), z = GLOBE.z;
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.24, z], 0.24, 0.18, 16); k.rod('steel', tone.brass, [x, 0.24, z], [x, y1 - 0.2, z], 0.06, 0.04, 12); k.add('lamp', shine(tone.ice, 5 * on), new T.OctahedronGeometry(0.21).translate(x, y1, z));
  });
}

/** A striped roof on four brass posts: cloth in an odd number of bands, a brass bow at both ends, and its short valance. */
export function canopy(k: Kit, name: string, { x, half, spring, rise, front, back }: Vault, color: number, power: number, posts: readonly (readonly [number, number])[] = [-1, 1].flatMap((s) => [[x + s * (half - 0.1), front - 0.2], [x + s * (half - 0.1), back + 0.2]] as const)) {
  const n = half > 3 ? 11 : 7, at = (i: number) => { const a = Math.PI - (i * Math.PI) / n; return [x + Math.cos(a) * half, spring + Math.sin(a) * rise] as const; }, mid = (front + back) / 2, deep = front - back;
  k.part(name, () => {
    for (let i = 0; i < n; i++) {
      const [ax, ay] = at(i), [bx, by] = at(i + 1), long = Math.hypot(bx - ax, by - ay), rot: V3 = [0, 0, Math.atan2(by - ay, bx - ax)], ink = i % 2 ? tone.pearl : color, cx = (ax + bx) / 2, cy = (ay + by) / 2;
      k.box('cloth', ink, [cx, cy - 0.025, mid], [long + 0.02, 0.05, deep], { rot, bevel: 0 });
      k.box('cloth', ink, [cx, cy - 0.17, front + 0.03], [long + 0.03, 0.34, 0.03], { rot, bevel: 0 });
    }
    for (const z of [front - 0.2, mid, back + 0.2]) bow(k, 'steel', tone.brass, [x, spring - 0.05, z], half - 0.1, rise - 0.05, 0.055, 0, Math.PI, 18);
    for (const s of [-1, 1]) k.box('steel', tone.brass, [x + s * (half - 0.1), spring - 0.08, mid], [0.1, 0.12, deep - 0.3], { bevel: 0.01 });
    for (const [px, pz] of posts) { k.rod('steel', tone.brass, [px, 0.12, pz], [px, spring - 0.06, pz], 0.07, 0.06, 14); k.rod('machine', tone.carbon, [px, 0, pz], [px, 0.12, pz], 0.17, 0.14, 16); }
    // Its lamps hang from the ridge.
    for (const z of half > 3 ? [front - 1.6, back + 1.9] : [mid]) { const y = spring + rise - 0.62; k.rod('steel', tone.carbon, [x, y + 0.1, z], [x, spring + rise - 0.06, z], 0.014, 0.014, 6); k.rod('paint', tone.brass, [x, y, z], [x, y + 0.13, z], 0.26, 0.1, 20, false); k.rod('lamp', shine(hue.warm, 7 * power), [x, y - 0.005, z], [x, y + 0.02, z], 0.2, 0.2, 20); }
  });
}
export const tent = (k: Kit, power: number) => canopy(k, 'tent', TENT, tone.cobalt, power);
