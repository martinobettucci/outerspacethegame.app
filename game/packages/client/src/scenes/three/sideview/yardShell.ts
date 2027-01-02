/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 */
/** The place of the shipyard: a deck of concrete under the sky, the yard at its foot, the control house, the two
 * cranes and the tanks. The shapes and the colours are those of the building on the colony. */
import type { Plates } from './frame';
import { lowHouse } from './houses';
import type { Kit, V3 } from './kit';
import type { Stuff } from './matter';
import { hue, lamp, screen } from './machines';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { tone } from './workshopLooks';
import { canopyOf, CRANE, DECK, HOUSE, jibMast, PLANS, PORTAL, railOf, SLIP, stepOf, sternOf, tailOf, tanksOf, TOWER, towerOf, WALL, yardRoom } from './yardPlan';

export const look = { slab: 0x6f7170, dark: 0x2a2f34, carbon: 0x1c2024, steel: 0x3a4249, amber: 0xffb547, ice: 0xbff4ff, violet: 0xa05cff } as const;
/** The strips of light change with the third level, as on the colony. */
const stripOf = (level: number) => (levelOf(level) > 2 ? look.violet : look.ice);

/** Four long bars and their zigzag. `w`: width of the square, between the middles of the bars. */
export function lattice(k: Kit, stuff: Stuff, colour: number, a: V3, b: V3, w: number, bays: number, bar = 0.07) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, long = Math.hypot(...d), up = Math.abs(d[1]) > long * 0.9;
  // Two directions across the bar: level, and square to it.
  const p: V3 = up ? [1, 0, 0] : [-d[2] / Math.hypot(d[0], d[2]), 0, d[0] / Math.hypot(d[0], d[2])], q: V3 = up ? [0, 0, 1] : [0, 1, 0];
  const at = (u: number, s: number, t: number): V3 => [0, 1, 2].map((i) => a[i]! + d[i]! * u + ((p[i]! * s + q[i]! * t) * w) / 2) as unknown as V3, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  corners.forEach(([s, t], i) => {
    const [s1, t1] = corners[(i + 1) % 4]!;
    k.rod(stuff, colour, at(0, s, t), at(1, s, t), bar, bar, 6);
    for (let j = 0; j < bays; j++) { const [c, e] = j % 2 ? [[s1, t1], [s, t]] as const : [[s, t], [s1, t1]] as const; k.rod(stuff, colour, at(j / bays, c[0], c[1]), at((j + 1) / bays, e[0], e[1]), bar * 0.55, bar * 0.55, 5, false); }
  });
}

/** The floor of the yard, the body of the deck and its dark top. Their pictures are laid on them from above. */
export function ground(k: Kit, level: number) {
  const { length: L, depth: D } = yardRoom(level), step = stepOf(level);
  k.part('Floor', () => { k.box('floor', 0x6b6a66, [L / 2, -0.06, WALL.room / 2 - 0.1], [L, 0.12, -WALL.room + 0.2], { bevel: 0 }); });
  k.part('deck', () => {
    for (const [x0, x1, z] of [[0, step, WALL.slip], [step, L, WALL.room]] as const) {
      k.box('concrete', look.slab, [(x0 + x1) / 2, (DECK - 0.14) / 2, (z - D) / 2], [x1 - x0, DECK - 0.14, z + D], { bevel: 0 });
      k.box('floor', look.dark, [(x0 + x1) / 2, DECK - 0.07, (z - D) / 2 + 0.05], [x1 - x0, 0.14, z + D + 0.1], { bevel: 0 });
    }
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

/** The face of the deck, its corner blocks with their strips, its rail, and the rails and keel beams of the slip.
 * `gap`: where the holder of the portal hangs over the edge. */
export function deck(k: Kit, plates: Plates, level: number, on: number, gap: number) {
  const { length: L, depth: D } = yardRoom(level), step = stepOf(level), n = levelOf(level), stern = sternOf(level), strip = stripOf(level), wall = WALL.slip;
  k.part('deck', () => {
    // Piers, a hatched lip, and one, two or three amber lamps on the edge that the viewer sees: the level.
    for (let x = 13.6; x < step - 0.6; x += 3.9) k.box('concrete', 0x5d6062, [x, 1, wall + 0.09], [0.55, 2, 0.18], { bevel: 0.03 });
    for (let x = step + 1.4; x < L; x += 3.9) k.box('concrete', 0x5d6062, [x, 1, WALL.room + 0.09], [0.55, 2, 0.18], { bevel: 0.03 });
    k.box('machine', look.carbon, [step / 2, DECK - 0.16, wall + 0.1], [step, 0.3, 0.12], { bevel: 0.02 });
    k.box('machine', look.carbon, [(step + L) / 2, DECK - 0.16, WALL.room + 0.1], [L - step, 0.3, 0.12], { bevel: 0.02 });
    k.box('machine', look.carbon, [step + 0.06, DECK - 0.16, (wall + WALL.room) / 2], [0.12, 0.3, wall - WALL.room], { bevel: 0.02 });
    for (let i = 0; i < n; i++) lamp(k, look.amber, 4 * on, [16.95 + i * 1.95, DECK - 0.16, wall + 0.17], [1.5, 0.17, 0.02]);
    // Lamps of the foot of the wall.
    for (let x = 15.6; x < step - 1; x += 7.8) { k.box('machine', look.carbon, [x, 1.72, wall + 0.22], [0.9, 0.12, 0.26], { bevel: 0.02 }); lamp(k, hue.warm, 5 * on, [x, 1.65, wall + 0.24], [0.78, 0.03, 0.16]); }
    for (let x = step + 3.4; x < L; x += 7.8) { k.box('machine', look.carbon, [x, 1.72, WALL.room + 0.22], [0.9, 0.12, 0.26], { bevel: 0.02 }); lamp(k, hue.warm, 5 * on, [x, 1.65, WALL.room + 0.24], [0.78, 0.03, 0.16]); }
  });
  plates.put('SLIP 0' + n, [22.9 + (n - 1) * 0.65, 1.2, wall + 0.02], 0.7, { ink: '#e4c680' });
  // The corner blocks of the model, each with its strip of light.
  for (const [x, z, y] of [[0.5, wall + 0.42, 0], [L - 0.5, WALL.room + 0.42, 0], [0.7, -D + 0.6, DECK], [L - 0.7, -D + 0.6, DECK]] as const) k.part('deck', () => {
    k.box('machine', look.carbon, [x, y + (y ? 0.35 : (DECK + 0.3) / 2), z], [0.9, y ? 0.7 : DECK + 0.3, 0.8], { bevel: 0.05 });
    lamp(k, strip, 4.5 * on, [x, y + (y ? 0.72 : DECK + 0.32), z + 0.1], [0.74, 0.06, 0.4]); lamp(k, strip, 4 * on, [x, y + (y ? 0.5 : DECK + 0.05), z + 0.405], [0.66, 0.12, 0.02]);
  });
  // A rail along the edge, open where the plates come in.
  k.part('deck rail', () => {
    const run = (x0: number, x1: number, z: number) => {
      if (x1 - x0 < 0.6) return;
      for (let i = 0, m = Math.max(1, Math.round((x1 - x0) / 1.9)); i <= m; i++) k.rod('paint', hue.hazard, [x0 + ((x1 - x0) * i) / m, DECK, z], [x0 + ((x1 - x0) * i) / m, DECK + 1.05, z], 0.022, 0.022, 6);
      for (const y of [0.55, 1.05]) k.rod('paint', hue.hazard, [x0, DECK + y, z], [x1, DECK + y, z], 0.02, 0.02, 6);
    };
    run(7, gap - 1.5, wall - 0.2); run(gap + 1.5, step - 0.2, wall - 0.2); run(step + 0.2, L - 1.1, WALL.room - 0.2);
    for (const z of [wall - 0.3, WALL.room - 0.1]) k.rod('paint', hue.hazard, [step - 0.2, DECK, z], [step - 0.2, DECK + 1.05, z], 0.022, 0.022, 6);
    for (const y of [0.55, 1.05]) k.rod('paint', hue.hazard, [step - 0.2, DECK + y, wall - 0.2], [step - 0.2, DECK + y, WALL.room - 0.2], 0.02, 0.02, 6);
    // The ladder up to the deck past the stern, where neither the portal nor its plates ever come.
    const up = tailOf(level) - 1.4;
    for (const s of [-0.24, 0.24]) k.rod('paint', hue.hazard, [up + s, 0, wall + 0.34], [up + s, DECK + 1.05, wall + 0.34], 0.028, 0.028, 7);
    for (let i = 1; i < 8; i++) k.rod('steel', 0x9aa3a7, [up - 0.24, i * 0.29, wall + 0.34], [up + 0.24, i * 0.29, wall + 0.34], 0.018, 0.018, 6);
  });
  // The rails of the portal, and the two dark beams under the hull.
  k.part('rails', () => {
    // Long enough at the bow for the first plate of the smallest hull.
    const start = SLIP.bow - 5.2, end = stern + 2.88, mid = (start + end) / 2, long = end - start;
    for (const z of [PORTAL.front, PORTAL.back]) { k.box('steel', 0x8a9196, [mid, DECK + 0.03, z], [long, 0.06, 0.14], { bevel: 0.01 }); for (const s of [-1, 1]) k.box('paint', tone.red, [mid + s * (long / 2 - 0.12), DECK + 0.32, z], [0.24, 0.64, 0.5]); }
    for (const s of [-1, 1]) k.box('machine', look.carbon, [(SLIP.bow + stern) / 2, DECK + 0.13, SLIP.z + s * 1.75], [stern - SLIP.bow + 1.6, 0.26, 0.5], { bevel: 0.02 });
  });
}

/** The control house at the left end of the deck: black below, pale above, its windows lit. The second level sets a storey on it,
 * the third a dish. */
export function controlHouse(k: Kit, level: number, on: number) {
  const { from, to, back, front, over, under } = HOUSE, n = levelOf(level), mid = (from + to) / 2, z = (back + front) / 2, wide = to - from;
  lowHouse(k, HOUSE, { wall: 0x59646b, frame: 0x2b3136, roof: tone.pearl, dark: look.carbon, trim: tone.brass, light: look.amber, on }, [{ x0: from + 0.6, x1: to - 0.6, y0: 1.35, y1: 2.45 }], ['glass', 'glass']);
  k.part('plan desk', () => {
    const { x, z: q, width: w, depth: d, top } = PLANS;
    k.box('paint', 0x24353a, [x, top - 0.035, q], [w, 0.07, d], { bevel: 0.015 });
    for (const s of [-1, 0, 1]) k.box('machine', 0x46565a, [x + s * (w / 2 - 0.2), (top - 0.07) / 2, q - 0.08], [0.18, top - 0.07, d - 0.24]);
    // Rolled plans at the back of the desk, and the screens that hang over it.
    for (let i = 0; i < 3; i++) { const u = x - 1.4 + i * 1.4; screen(k, [0x5fd8ff, 0xffb14a, 0x74ffc0][i]!, 1.4 * on, [u, 1.62, q - 0.3], 0.95, 0.56, i + 3); k.box('steel', look.steel, [u, 1.2, q - 0.33], [0.07, 0.44, 0.05]); k.rod('panel', 0xe9e4d4, [u - 0.34, top + 0.035, q - 0.24], [u + 0.36, top + 0.035, q - 0.24], 0.035, 0.035, 9); }
  });
  k.part('house', () => {
    const y = over, high = n > 1 ? 1.75 : 0.5, w = n > 1 ? wide - 0.9 : 2.6;
    if (n > 1) {
      // The storey of the second level: a pale case on a black band, lit all round.
      k.box('machine', look.carbon, [mid, y + 0.3, z], [w, 0.6, 3.6], { bevel: 0.03 });
      k.box('glass', 0xffd79a, [mid, y + 1, z], [w - 0.12, 0.84, 3.48], { bevel: 0 }); lamp(k, look.amber, 1.5 * on, [mid, y + 1, z + 1.6], [w - 0.4, 0.7, 0.02]);
      for (let i = 0; i <= 4; i++) k.box('machine', look.carbon, [mid - w / 2 + 0.05 + (i * (w - 0.1)) / 4, y + 1, z + 1.76], [0.1, 0.84, 0.08], { bevel: 0.01 });
      for (const s of [-1, 1]) for (const q of [-1.2, 1.76]) k.box('machine', look.carbon, [mid + s * (w / 2 - 0.05), y + 1, z + q], [0.1, 0.84, 0.1], { bevel: 0.01 });
      k.box('panel', tone.pearl, [mid, y + 1.59, z], [w + 0.5, 0.32, 4.1], { bevel: 0.05 });
    } else k.box('panel', tone.pearl, [mid - 0.8, y + 0.25, z - 0.4], [w, 0.5, 1.9], { bevel: 0.05 });
    // An aerial at every level, the dish at the third.
    k.rod('steel', 0x9aa3a7, [from + 1, y + high, z - 1], [from + 1, y + high + 1.7, z - 1], 0.03, 0.015, 7);
    if (n > 2) {
      const at: V3 = [mid + 0.7, y + high + 1.55, z + 0.2];
      k.rod('machine', look.carbon, [at[0], y + high, at[2] - 0.2], [at[0], at[1] - 0.1, at[2] - 0.2], 0.11, 0.08, 12);
      // Three rings of a bowl, turned to the sky over the slip.
      const way: V3 = [0.42, 0.62, 0.66], p = (d: number): V3 => [at[0] + way[0] * d, at[1] + way[1] * d, at[2] + way[2] * d];
      k.rod('panel', tone.pearl, p(0), p(0.12), 0.3, 0.72, 26, false); k.rod('panel', tone.pearl, p(0.12), p(0.34), 0.72, 1.05, 26, false); k.rod('steel', tone.brass, p(0.33), p(0.38), 1.07, 1.07, 26, false); k.rod('panel', tone.pearl, p(-0.04), p(0.02), 0.32, 0.32, 20);
      k.rod('steel', look.steel, p(0), p(0.7), 0.03, 0.03, 7); k.rod('machine', look.carbon, p(0.7), p(0.86), 0.09, 0.07, 12);
    }
  });
}

/** Head of a crane: its pivot of ochre, its pale cab with a lit window, the jib, the counterweight and the stays. */
function craneHead(k: Kit, [x, y, z]: V3, way: readonly [number, number], reach: number, w: number, on: number, tip: number) {
  const at = (d: number, h: number, side = 0): V3 => [x + way[0] * d - way[1] * side, y + h, z + way[1] * d + way[0] * side], turn: V3 = [0, Math.atan2(-way[1], way[0]), 0];
  k.rod('paint', tone.ochre, [x, y - 0.75, z], [x, y - 0.1, z], 0.95, 0.95, 20);
  lattice(k, 'machine', look.steel, at(-0.6, w / 2), at(reach, w / 2), w, Math.round(reach / 1.15), 0.055);
  lattice(k, 'machine', look.steel, at(-0.6, w / 2), at(-4.6, w / 2), w, 3, 0.055);
  k.box('machine', look.carbon, at(-4.2, -0.35), [1.5, 1.5, 1.35], { rot: turn, bevel: 0.05 });
  k.box('panel', tone.pearl, at(1.5, -0.85, 1.05), [1.5, 1.35, 1], { rot: turn, bevel: 0.05 }); lamp(k, look.amber, 3 * on, at(1.5, -0.72, 1.56), [1.1, 0.6, 0.02]);
  k.rod('paint', tone.ochre, at(0, w), at(0, w + tip), 0.24, 0.12, 10);
  for (const d of [reach * 0.7, -4]) k.rod('steel', 0x8d9498, at(0, w + tip - 0.08), at(d, w), 0.03, 0.03, 6);
}
/** The jib crane on the right: its rail is the lower side of its jib, over the bays and the slip. */
export function jibCrane(k: Kit, level: number, on: number) {
  const x = jibMast(level), y = railOf(level), { z, from } = CRANE;
  k.part('jib crane', () => {
    k.box('concrete', 0x5d6062, [x, 0.45, z], [1.6, 0.9, 1.5], { bevel: 0.05 }); lamp(k, stripOf(level), 4 * on, [x, 0.72, z + 0.755], [1, 0.1, 0.02]);
    for (let i = 0; i < 5; i++) k.box('paint', i % 2 ? hue.hazard : hue.dark, [x - 0.64 + i * 0.32, 0.12, z + 0.757], [0.32, 0.16, 0.014], { bevel: 0 });
    lattice(k, 'machine', look.steel, [x, 0.9, z], [x, y - 0.7, z], 1.05, Math.round(y / 1.15), 0.075);
    craneHead(k, [x, y, z], [-1, 0], x - from, 0.9, on, 2.1);
  });
}
/** The tower crane at the back on the left. Its jib turns in over the slip and carries the lamps that light it. */
export function towerCrane(k: Kit, level: number, on: number) {
  const { x, z, reach } = TOWER, y = DECK + towerOf(level), s = Math.SQRT1_2;
  k.part('tower crane', () => {
    k.box('concrete', 0x5d6062, [x, DECK + 0.4, z], [2.1, 0.8, 2.1], { bevel: 0.05 });
    lattice(k, 'machine', look.steel, [x, DECK + 0.8, z], [x, y - 0.7, z], 1.3, Math.round(towerOf(level) / 1.35), 0.09);
    craneHead(k, [x, y, z], [s, s], reach, 1, on, 2.5);
    for (const d of [reach * 0.45, reach * 0.72, reach - 0.8]) { const at: V3 = [x + s * d, y - 0.32, z + s * d]; k.box('machine', look.carbon, at, [0.9, 0.34, 0.7], { bevel: 0.03 }); lamp(k, hue.white, 9 * on, [at[0], at[1] - 0.18, at[2]], [0.74, 0.03, 0.54]); }
    if (levelOf(level) > 2) lamp(k, 0xff3a2a, 7 * on, [x, y + 3.65, z], [0.3, 0.3, 0.3], 'beacon');
  });
}

/** The small roof over the bench, the white tanks, and the pipes that run from them along the foot of the deck. */
export function services(k: Kit, level: number, on: number) {
  const c = canopyOf(level), mid = (c.from + c.to) / 2, z = (c.back + c.front) / 2, wide = c.to - c.from, t = tailOf(level), wall = WALL.slip, step = stepOf(level);
  k.part('bench roof', () => {
    for (const x of [c.from + 1.05, c.to - 0.12]) { k.box('steel', look.carbon, [x, 0.04, c.back + 0.2], [0.36, 0.08, 0.36]); k.box('paint', tone.ochre, [x, c.under / 2, c.back + 0.2], [0.16, c.under, 0.16], { bevel: 0.02 }); k.rod('paint', tone.ochre, [x, c.under - 1, c.back + 0.26], [x, c.under - 0.05, c.back + 1.5], 0.045, 0.045, 8); k.box('steel', look.steel, [x, c.under - 0.07, z], [0.12, 0.14, c.front - c.back], { bevel: 0.01 }); }
    k.box('panel', 0x59646b, [mid, (c.under + c.over) / 2, z], [wide, c.over - c.under, c.front - c.back], { bevel: 0.03 });
    k.box('steel', tone.brass, [mid, c.over - 0.03, c.front + 0.01], [wide, 0.05, 0.03], { bevel: 0 });
    for (const s of [-1, 1]) lamp(k, hue.warm, 5 * on, [mid + s * wide * 0.24, c.under - 0.02, c.front - 0.9], [1.1, 0.04, 0.12]);
  });
  k.part('tank', () => {
    for (const { x, z: q, radius: r, height: h } of tanksOf(level)) {
      for (let i = 0; i < 3; i++) { const a = 0.5 + (i * Math.PI * 2) / 3; k.box('machine', look.carbon, [x + Math.cos(a) * r * 0.7, 0.16, q + Math.sin(a) * r * 0.7], [0.16, 0.32, 0.16]); }
      k.rod('panel', 0xd9d5c6, [x, 0.3, q], [x, h - 0.35, q], r, r, 26); k.rod('steel', tone.brass, [x, h - 0.35, q], [x, h - 0.05, q], r, r * 0.55, 26); k.rod('steel', tone.brass, [x, h - 0.05, q], [x, h + 0.12, q], 0.14, 0.12, 12);
      for (const y of [0.75, 1.7, 2.65]) k.rod('steel', 0x9a7a4c, [x, y, q], [x, y + 0.05, q], r + 0.015, r + 0.015, 26, false);
    }
  });
  k.part('pipes', () => {
    const last = tanksOf(level).at(-1)!, q = WALL.room + 0.43;
    for (const [i, c0] of [0x3d7f63, tone.ochre].entries()) {
      const y = 0.34 + i * 0.3, r = 0.1 - i * 0.02;
      // Behind the tanks into the deck, and out of it again along its foot, from the ladder to the bays.
      k.rod('paint', c0, [step + 0.02, y, q], [last.x, y, q], r, r, 10); k.rod('paint', c0, [t - 2, y, wall + 0.01], [t - 2, y, wall + 0.34], r, r, 10); k.rod('paint', c0, [14.4, y, wall + 0.34], [t - 2, y, wall + 0.34], r, r, 10);
      k.rod('paint', c0, [14.4, y, wall + 0.34], [14.4, 0, wall + 0.34], r, r, 10);
      for (let x = 16.6; x < t - 2.2; x += 3.9) k.box('steel', look.carbon, [x, (y - r) / 2 + 0.02, wall + 0.34], [0.12, y - r + 0.04, 0.3]);
      for (const { x, z: back, radius } of tanksOf(level)) k.rod('paint', c0, [x + (i ? 0.2 : -0.2), y, q], [x + (i ? 0.2 : -0.2), y, back - radius - 0.005], r * 0.8, r * 0.8, 10);
    }
  });
}
