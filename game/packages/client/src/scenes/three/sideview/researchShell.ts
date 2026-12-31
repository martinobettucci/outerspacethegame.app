/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The hall of a research center: the crescent of piers and windows, the roof, and the world outside. */
import * as T from 'three';
import type { Weather } from '../../../interior/obs';
import type { RoomPlan } from '../../../interior/roomPlan';
import { bankAtHorizon } from './frame';
import type { Kit } from './kit';
import { lamp } from './machines';
import { CENTER, piers, researchRoom, TIER, WALKWAY, WALL, wallHigh, windowsAt } from './researchPlan';
import { levelOf } from './sidePlan';
import { chance, Streaks } from './water';
import { shine, tone } from './workshopLooks';

const D = researchRoom(1).depth, H = researchRoom(1).height, BACK = -D - 0.1;
const DARK = 0x39434d, SLATE = 0x46525c;

/** One archive pier: two columns of drawers with a slit of amber between them, under a cap of brass. */
function pier(k: Kit, x: number, h: number, on: number) {
  const w = WALL.pier, deep = WALL.front + D, z = WALL.front;
  k.box('panel', tone.pearl, [x, h / 2, z - deep / 2], [w, h, deep], { bevel: 0.04 });
  k.box('machine', SLATE, [x, 0.24, z + 0.012], [w - 0.06, 0.48, 0.03], { bevel: 0.01 });
  k.box('steel', tone.brass, [x, h + 0.05, z - deep / 2 + 0.02], [w + 0.08, 0.1, deep + 0.06], { bevel: 0.02 });
  lamp(k, tone.amber, 0.12 + 2.2 * on, [x, h * 0.55, z + 0.012], [0.1, h * 0.66, 0.02]);
  const rows = Math.floor((h - 1.1) / 0.5);
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const y = 0.86 + i * 0.5, at = x + s * 0.62;
    k.box('panel', (i * 5 + (s > 0 ? 2 : 0)) % 7 ? 0xc6c3ba : 0xa9b0b2, [at, y, z + 0.012], [0.98, 0.43, 0.034], { bevel: 0.012 });
    k.box('steel', tone.brass, [at, y - 0.08, z + 0.04], [0.26, 0.03, 0.03], { bevel: 0.006 }); k.box('shade', 0x2a3036, [at, y + 0.08, z + 0.032], [0.36, 0.1, 0.006], { bevel: 0 });
  }
}
/** The second tier of level two, set back over the three highest piers. */
function tier(k: Kit, x: number, h: number, on: number) {
  const z = TIER.front, deep = z + D, y = h + 0.1 + TIER.height / 2;
  k.box('panel', 0xcfcac0, [x, y, z - deep / 2], [WALL.pier - 0.2, TIER.height, deep], { bevel: 0.03 }); k.box('paint', tone.carbon, [x, y + TIER.height / 2 + 0.05, z - deep / 2], [WALL.pier - 0.06, 0.1, deep + 0.08], { bevel: 0.02 });
  lamp(k, tone.amber, 0.12 + 2.2 * on, [x, y + 0.62, z + 0.012], [1.7, 0.1, 0.02]);
  for (const s of [-1, 0, 1]) for (const d of [-0.42, 0.1]) { k.box('panel', 0xaeb3b3, [x + s * 0.68, y + d - 0.06, z + 0.012], [0.62, 0.43, 0.034], { bevel: 0.012 }); k.box('steel', tone.brass, [x + s * 0.68, y + d - 0.14, z + 0.04], [0.2, 0.03, 0.03], { bevel: 0.006 }); }
}
/** A walkway that leaves the wall towards the pyramid, high over every head. */
function walkway(k: Kit, x: number, on: number) {
  const { y, from, to, width: w } = WALKWAY, long = to - from, mid = (from + to) / 2;
  k.box('panel', tone.pearl, [x, y, mid], [w, 0.12, long], { bevel: 0.02 }); k.girder('steel', tone.brass, [x, y - 1.3, from + 0.02], [x, y - 0.1, to - 0.5], 0.16, 0.12);
  lamp(k, tone.amber, 0.1 + 1.8 * on, [x, y - 0.068, mid], [0.06, 0.012, long - 0.6]);
  for (const s of [-1, 1]) {
    for (const h of [0.5, 1]) k.rod('steel', 0x8a9498, [x + s * (w / 2 - 0.05), y + h, from], [x + s * (w / 2 - 0.05), y + h, to - 0.08], 0.02, 0.02, 7);
    for (let z = from + 0.4; z < to; z += 0.85) k.rod('steel', 0x8a9498, [x + s * (w / 2 - 0.05), y + 0.05, z], [x + s * (w / 2 - 0.05), y + 1, z], 0.02, 0.02, 7);
  }
  k.box('machine', tone.carbon, [x, y + 0.45, to - 0.22], [w - 0.06, 0.78, 0.34], { bevel: 0.03 }); lamp(k, tone.ice, 0.1 + 1.1 * on, [x, y + 0.6, to - 0.044], [w - 0.3, 0.1, 0.01], 'gauge');
}

/** Everything that holds the building. The windows have glass: weather is seen and never comes in. */
export function shell(k: Kit, level: number, on: number) {
  const n = levelOf(level), { length: L } = researchRoom(n), windows = [...windowsAt(n)].sort((a, b) => a.x - b.x);
  k.part('house', () => {
    const piece = (a: number, b: number, low: number, high: number) => { if (b - a > 0.01 && high - low > 0.01) k.box('concrete', DARK, [(a + b) / 2, (low + high) / 2, BACK], [b - a, high - low, 0.2], { bevel: 0 }); };
    let x = 0;
    for (const { x: at, width, height } of windows) {
      const a = at - width / 2, b = at + width / 2, tall = height - WALL.sill, mid = (height + WALL.sill) / 2;
      piece(x, a, 0, H); piece(a, b, 0, WALL.sill); piece(a, b, height, H); x = b;
      k.box('glass', 0xc6dfe6, [at, mid, BACK], [width + 0.02, tall + 0.02, 0.02], { bevel: 0 });
      k.box('panel', tone.pearl, [at, WALL.sill / 2, -D + 0.16], [width + 0.02, WALL.sill, 0.32], { bevel: 0.02 }); k.box('steel', tone.brass, [at, WALL.sill + 0.025, -D + 0.18], [width + 0.02, 0.05, 0.4], { bevel: 0.01 });
      for (const s of [-1, 0, 1]) k.box('steel', tone.carbon, [at + s * (width / 2 - 0.03), mid, -D + 0.02], [0.06, tall, 0.08], { bevel: 0.008 });
      for (let y = WALL.sill + 1.55; y < height - 0.4; y += 1.55) k.box('steel', tone.carbon, [at, y, -D + 0.02], [width, 0.05, 0.07], { bevel: 0.008 });
      // The lintel follows the crescent.
      const top = at < 30 ? wallHigh((at - CENTER.x) / WALL.pitch) : height + 0.7;
      k.box('panel', tone.pearl, [at, (height + top) / 2, -D + 0.22], [width + 0.02, top - height, 0.44], { bevel: 0.02 }); k.box('steel', tone.brass, [at, top + 0.04, -D + 0.24], [width + 0.02, 0.08, 0.5], { bevel: 0.012 });
    }
    piece(x, L, 0, H);
    piers.forEach((p) => pier(k, p.x, p.height, on));
    if (n > 1) { for (const i of TIER.over) tier(k, piers[i]!.x, piers[i]!.height, on); for (const w of WALKWAY.x) walkway(k, w, on); }
    // Past the crescent: a pearl dado with a brass line, and thin pilasters up to the roof.
    for (const [a, b] of (n > 1 ? [[30.4, 38.8], [41.2, L]] : [[30.4, L]]) as [number, number][]) { k.box('panel', tone.pearl, [(a + b) / 2, 1.3, -D + 0.05], [b - a, 2.6, 0.1], { bevel: 0.02 }); k.box('steel', tone.brass, [(a + b) / 2, 2.64, -D + 0.07], [b - a, 0.07, 0.14], { bevel: 0.01 }); }
    for (let p = 31.4; p < L; p += 3.7) if (!windows.some((w) => Math.abs(w.x - p) < w.width / 2 + 0.3)) k.box('paint', SLATE, [p, H / 2, -D + 0.12], [0.34, H, 0.24], { bevel: 0.03 });
    // The roof: ribs across the hall, and a ring of brass over the pyramid.
    k.box('panel', 0x20272d, [L / 2, H + 0.05, -D / 2], [L, 0.1, D], { bevel: 0 });
    for (let p = 1.2; p < L; p += 4.6) k.girder('paint', 0x313c45, [p, H - 0.32, -0.6], [p, H - 0.32, -D], 0.6, 0.26);
    for (const z of [-3.2, -11.8]) k.girder('paint', 0x2b353d, [0, H - 0.76, z], [L, H - 0.76, z], 0.28, 0.2);
    k.add('steel', tone.brass, new T.TorusGeometry(3.9, 0.07, 8, 64).rotateX(Math.PI / 2).translate(CENTER.x, H - 1.05, CENTER.z)); k.add('lamp', shine(tone.amber, 0.1 + 1.6 * on), new T.TorusGeometry(3.72, 0.04, 6, 64).rotateX(Math.PI / 2).translate(CENTER.x, H - 1.05, CENTER.z));
    for (const s of [-1, 1]) k.rod('steel', tone.brass, [CENTER.x + s * 3.9, H - 1.05, CENTER.z], [CENTER.x + s * 3.9, H - 0.05, CENTER.z], 0.03, 0.03, 8);
  });
}

const GROUND: Record<string, readonly [number, number]> = { temperate: [0x5d6b45, 0x4a5538], cold: [0x9fabb0, 0x7f8e97], hot: [0x9c7a50, 0x7c5d3c], poison: [0x66683f, 0x50532f] };
/** The world behind the windows: a paved walk, the low roofs of the colony and its hills. No level changes it. */
export function grounds(k: Kit, L: number, climate: RoomPlan['climate'], lights: number, side: number) {
  const [near, far] = GROUND[climate as string] ?? [0x6b6a5a, 0x55544a];
  k.part('yard', () => {
    bankAtHorizon(k, L, D, side, far);
    k.box('rock', near, [L / 2, -0.12, -D - 37.2], [L + 2 * side, 0.12, 74], { bevel: 0 });
    k.box('concrete', 0x8a877e, [CENTER.x, -0.08, -D - 11], [L + 40, 0.06, 3.2], { bevel: 0 });
    for (let i = 0; i < 12; i++) { const x = CENTER.x - 24 + i * 5.2; k.rod('steel', tone.carbon, [x, -0.06, -D - 8.9], [x, 1.1, -D - 8.9], 0.05, 0.05, 7); lamp(k, tone.amber, 0.3 + 4 * lights, [x, 1.2, -D - 8.9], [0.2, 0.2, 0.2], 'beacon'); }
    for (let i = 0; i < 26; i++) k.add('rock', i % 3 ? far : near, new T.ConeGeometry(9 + 7 * chance(i, 3), 3 + 3.4 * chance(i, 2), 5, 1).rotateY(chance(i, 4) * 3).scale(1, 1, 0.5).translate(-62 + i * 7.4 + 3 * chance(i, 1), 1.4, -D - 52 - 9 * chance(i, 5)));
    for (let i = 0; i < 10; i++) {
      const x = -34 + i * 11.8 + ((i * 7) % 4), z = -D - 27 - ((i * 11) % 13), w = 5 + ((i * 3) % 4), h = 2 + ((i * 5) % 4) * 0.6;
      k.box('concrete', [0x9a968c, 0x8a8c88, 0xa8a296][i % 3]!, [x, h / 2, z], [w, h, 4.4], { bevel: 0.04 }); k.box('panel', tone.pearl, [x, h + 0.08, z], [w + 0.3, 0.16, 4.7], { bevel: 0.03 });
      for (let q = 0; q < 3; q++) lamp(k, 0xffc27a, 0.12 + 2.2 * lights * ((i + q) % 3 ? 1 : 0.15), [x - w * 0.3 + q * w * 0.3, h * 0.55, z + 2.22], [0.7, 0.5, 0.02], 'beacon');
    }
  });
}

/** Rain, snow and dust behind the panes. The strength is that of the colony. */
export function weather(root: T.Group, L: number) {
  const count = 420, wide = L + 14, high = 9;
  const make = (color: number, size: readonly [number, number, number]) => { const s = new Streaks(count, color, size); s.mesh.name = 'Weather'; s.set(() => 0); root.add(s.mesh); return s; };
  const rain = make(0x9fc4d8, [0.012, 0.6, 0.012]), snow = make(0xe8f2f6, [0.055, 0.055, 0.055]), dust = make(0xc9a06a, [0.8, 0.03, 0.03]);
  return (w: Weather, t: number) => {
    const fall = (s: Streaks, share: number, down: number, side: number) => s.set((i, p) => {
      if (i >= count * Math.min(1, share)) return 0;
      const pace = 0.75 + 0.5 * chance(i, 4), y = (chance(i, 1) * high - t * down * pace) % high, x = (chance(i, 2) * wide + t * side * pace) % wide;
      p.set(-7 + x, (y + high) % high, -D - 0.9 - chance(i, 3) * 7);
      return 1;
    });
    fall(rain, w.rain, 14, 1.4); fall(snow, w.snow, 1.4, 0.6); fall(dust, w.dust, 0.25, 6 + 6 * w.storm);
  };
}
