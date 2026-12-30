/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { FoodId } from '@atg/shared';
import * as T from 'three';
import type { Chorus } from './chorus';
import {
  BOOM, boomAt, DECK, dispatchOf, DRUM, farmRoom, headAt, linesAt, LOFT, MIXERS, rowAt, SEEDBED, shiftOf, SICKLE_POST, STANDS, STUBBLE, TERRACE, TOWER, towersAt, VALVES, beatAt, CAN_POST,
} from './farmPlan';
import { CAN } from './homeTools';
import { Kit, type V3 } from './kit';
import { hue, lamp, shadeless, stand } from './machines';
import type { Matter } from './matter';
import type { Plates } from './frame';
import { STAND_TOP } from './storeCrew';
import { ASIDE, placeOf, RAKE, WHEEL } from './tools';
import { chance, Streaks } from './water';
import { flangeOf, pipe } from './waterLine';

/** White enamel, green iron and copper: the colours of the greenhouse outside. */
export const paintOf = { enamel: 0xcfd0c0, iron: 0x3c5a45, copper: 0xa8683a, water: 0x2c7c9c, feed: 0x6f9a3c, soil: 0x33241a, harvest: 0x55803a, slab: 0x7d7f78 } as const;
/** The light under which the plants grow. */
const GROW = 0xffc9d8;
const { from: X0, to: X1, rows, near, deep, back, soil, lamp: OVER } = TERRACE, wide = X1 - X0, middle = (X0 + X1) / 2;
/** The water of the steps falls from here. The slope of the boom is the slope of the steps. */
const boomY = (z: number) => rowAt(0).rim + BOOM.over + ((rowAt(0).z - z) * TERRACE.rise) / back;

/** Both mixing tanks, and the two pipes that climb along the steps with a branch in front of each. */
export function mixers(k: Kit, plates: Plates, on: number) {
  k.part('mixing tanks', () => {
    for (const [i, { x, z }] of MIXERS.entries()) {
      const c = i ? paintOf.feed : paintOf.water;
      for (const s of [-1, 1]) for (const d of [-1, 1]) k.box('steel', 0x59636a, [x + s * 0.55, 0.35, z + d * 0.55], [0.14, 0.7, 0.14]);
      k.rod('paint', paintOf.enamel, [x, 0.7, z], [x, 3.7, z], 0.9, 0.9, 32);
      k.rod('paint', paintOf.enamel, [x, 0.42, z], [x, 0.7, z], 0.4, 0.9, 32);
      for (const y of [0.8, 2.2, 3.62]) k.rod('paint', paintOf.iron, [x, y - 0.05, z], [x, y + 0.05, z], 0.94, 0.94, 32);
      k.rod('steel', 0x8a9294, [x, 3.7, z], [x, 3.8, z], 0.5, 0.46, 24);
      // A tall sight glass shows the colour of what is mixed.
      k.box('paint', hue.dark, [x, 2.2, z + 0.88], [0.4, 2.3, 0.16]);
      k.box('gauge', new T.Color(c).multiplyScalar(0.4 + 1.6 * on), [x, 2.1, z + 0.965], [0.24, 1.9, 0.01], { bevel: 0 });
      k.box('glass', 0xbfe5ef, [x, 2.2, z + 0.985], [0.26, 2.12, 0.015], { bevel: 0 });
      plates.put(String(i + 1), [x, 3.42, z + 0.97], 0.34);
      k.box('machine', 0x46565a, [x, 4.42, z], [0.42, 0.5, 0.42], { bevel: 0.05 });
      for (const s of [-1, 1]) k.box('steel', 0x6d777b, [x + s * 0.3, 4.18, z], [0.06, 0.8, 0.3]);
    }
    pipe(k, paintOf.water, [[MIXERS[0].x, 0.44, -9.4], [MIXERS[0].x, 0.2, -9.4], [MIXERS[0].x, 0.2, -7.9], [5.86, 0.2, -7.9], [5.86, 0.2, -8.9], [5.86, rowAt(3).rim - 0.32, -8.9]], 0.055);
    pipe(k, paintOf.feed, [[MIXERS[1].x, 0.44, -9.4], [MIXERS[1].x, 0.2, -9.4], [MIXERS[1].x, 0.2, -8.4], [6.02, 0.2, -8.4], [6.02, 0.2, -8.9], [6.02, rowAt(3).rim - 0.46, -8.9]], 0.055);
    // Both come through the board where the wheel sets them.
    pipe(k, paintOf.water, [[VALVES.x - 0.5, 0.2, -7.9], [VALVES.x - 0.5, 0.2, VALVES.z - 0.12], [VALVES.x - 0.5, 1.5, VALVES.z - 0.12]], 0.05);
  });
}

export function valveBoard(k: Kit, on: number) {
  const { x, z, post } = VALVES;
  k.part('valve board', () => {
    for (const s of [-0.78, 0.78]) k.girder('paint', hue.dark, [x + s, 0, z], [x + s, 2.2, z], 0.12, 0.14);
    k.box('panel', 0x4a5f50, [x, 1.45, z], [1.72, 1.5, 0.1]);
    for (let j = 0; j < rows; j++) {
      const y = 1.98 - j * 0.34, c = j % 2 ? paintOf.feed : paintOf.water;
      k.rod('paint', c, [x - 0.72, y, z + 0.13], [x + 0.72, y, z + 0.13], 0.035, 0.035, 10);
      k.add('paint', paintOf.copper, new T.TorusGeometry(0.1, 0.018, 6, 16).translate(x - 0.3, y, z + 0.2));
      k.rod('paint', paintOf.enamel, [x + 0.12, y, z + 0.13], [x + 0.12, y, z + 0.22], 0.11, 0.11, 18);
      k.box('paint', 0xc8381c, [x + 0.12, y + 0.03, z + 0.225], [0.012, 0.09, 0.006], { bevel: 0, rot: [0, 0, 0.5 - j * 0.4] });
      lamp(k, 0x7dffba, 4 * on, [x + 0.52, y + 0.1, z + 0.075], [0.16, 0.05, 0.03]);
    }
    lamp(k, hue.warm, 3 * on, [x, 2.22, z + 0.12], [1.3, 0.04, 0.05]);
  });
  k.part('valve spindle', () => {
    const at = [post.x + Math.sin(post.face) * WHEEL.ahead, post.z + Math.cos(post.face) * WHEEL.ahead] as const;
    k.rod('machine', paintOf.iron, [at[0], 0, at[1]], [at[0], 0.62, at[1]], 0.16, 0.12, 18);
    k.rod('steel', hue.steel, [at[0], 0.62, at[1]], [at[0], WHEEL.height - 0.03, at[1]], 0.026, 0.026, 10);
    k.rod('paint', paintOf.water, [at[0], 0.2, at[1]], [at[0], 0.2, VALVES.z - 0.3], 0.06, 0.06, 12);
  });
}

/** Four planted steps under their lamps. A strip is bare for the sower and one is being cut. */
export function terraces(k: Kit, on: number) {
  k.part('terraces', () => {
    for (let i = 0; i < rows; i++) {
      const { rim, z } = rowAt(i), front = z + deep / 2 - 0.05, rear = z - deep / 2 + 0.05, base = i ? rowAt(i - 1).rim - 0.5 : 0, end = i === SEEDBED.row ? SEEDBED.from : X1;
      k.box('concrete', i % 2 ? 0xa9a996 : 0xb7b7a4, [middle, (rim + base) / 2, front], [wide, rim - base, 0.1], { bevel: 0.03 });
      k.box('concrete', 0x8d8e80, [middle, rim / 2, rear], [wide, rim, 0.1]);
      for (const x of [X0 + 0.05, X1 - 0.05]) k.box('concrete', 0xa3a392, [x, rim / 2, z], [0.1, rim, deep - 0.2]);
      k.box('paint', paintOf.iron, [middle, rim + 0.012, front], [wide + 0.04, 0.05, 0.14]);
      k.box('rock', paintOf.soil, [(X0 + end) / 2, rim - soil - 0.2, z], [end - X0 - 0.2, 0.4, deep - 0.2], { bevel: 0 });
      if (i === SEEDBED.row) {
        k.box('concrete', 0xa3a392, [SEEDBED.from - 0.06, rim - 0.3, z], [0.08, 0.6, deep - 0.2]);
        k.box('rock', 0x3e2c1f, [(SEEDBED.from + X1) / 2 - 0.05, rim - SEEDBED.soil - 0.15, z], [X1 - SEEDBED.from - 0.14, 0.3, deep - 0.2], { bevel: 0 });
      }
      // Its lamp hangs over the middle, from three arms at the back: nothing stands in front of the plants.
      for (const x of [X0 + 0.05, middle, X1 - 0.05]) {
        k.rod('paint', paintOf.iron, [x, rim - 0.1, rear], [x, rim + OVER + 0.07, rear], 0.03, 0.03, 8);
        k.rod('paint', paintOf.iron, [x, rim + OVER + 0.07, rear], [x, rim + OVER + 0.07, z], 0.024, 0.024, 8);
      }
      k.box('paint', 0x4a5650, [middle, rim + OVER, z], [wide - 0.1, 0.09, 0.28]);
      for (let n = 0; n < 6; n++) lamp(k, GROW, 7 * on, [X0 + 0.85 + (n * (wide - 1.7)) / 5, rim + OVER - 0.055, z], [1.42, 0.025, 0.2]);
      // Water above, food for the plants below: a branch of each along the front.
      for (const [c, x, y, out] of [[paintOf.water, 5.86, rim - 0.32, 0.075], [paintOf.feed, 6.02, rim - 0.46, 0.075]] as const) pipe(k, c, [[x, y, -8.9], [x, y, front + 0.05 + out], [X1 - 0.3, y, front + 0.05 + out]], 0.042);
      for (let x = X0 + 1.2; x < X1 - 0.6; x += 1.6) k.box('steel', 0x7d878a, [x, rim - 0.39, front + 0.1], [0.05, 0.3, 0.12]);
    }
    // The can stands on a shelf of the first step.
    const [sx, , sz] = placeOf(CAN_POST, ASIDE, 0, CAN.ahead);
    k.box('steel', 0x8a9294, [sx, CAN.stand - 0.014, sz], [0.24, 0.024, 0.26], { bevel: 0.006 });
    k.rod('steel', 0x8a9294, [sx, rowAt(0).rim - 0.1, near + 0.02], [sx, CAN.stand - 0.026, sz + 0.05], 0.015, 0.015, 7);
  });
  k.part('sickle post', () => {
    const [x, , z] = placeOf(SICKLE_POST, ASIDE, 0, 0.72);
    k.rod('machine', paintOf.iron, [x, 0, z], [x, 0.08, z], 0.16, 0.14, 16);
    k.rod('steel', hue.steel, [x, 0.08, z], [x, 0.97, z], 0.026, 0.026, 10);
  });
  const { from, to, y, near: front, far, post } = DECK, mid = (from + to) / 2, { rim } = rowAt(SEEDBED.row);
  k.part('sowing walk', () => {
    k.box('steel', 0x5b6a60, [mid, y - 0.05, (front + far) / 2], [to - from, 0.1, front - far]);
    for (const x of [from + 0.12, to - 0.12]) for (const z of [front - 0.12, far + 0.12]) k.girder('paint', 0x55665b, [x, 0, z], [x, y - 0.1, z], 0.12, 0.12);
    for (const h of [0.52, 1.02]) k.rod('paint', hue.hazard, [from + 0.05, y + h, front - 0.05], [to - 0.05, y + h, front - 0.05], 0.024, 0.024, 8);
    for (const x of [from + 0.05, mid, to - 0.05]) k.rod('paint', hue.hazard, [x, y, front - 0.05], [x, y + 1.02, front - 0.05], 0.024, 0.024, 8);
    for (const x of [mid - 0.2, mid + 0.2]) k.rod('steel', 0x8a9294, [x, 0, front + 0.1], [x, y + 0.02, front + 0.1], 0.025, 0.025, 7);
    for (let h = 0.28; h < y; h += 0.28) k.rod('steel', 0x8a9294, [mid - 0.2, h, front + 0.1], [mid + 0.2, h, front + 0.1], 0.016, 0.016, 6);
  });
  k.part('rake fork', () => {
    const x = post.x - RAKE.ahead, [, , z] = placeOf(post, ASIDE, 0, 0), top = y + RAKE.fork;
    k.box('steel', hue.steel, [x, rim + 0.012, z], [0.08, 0.03, 0.44]);
    for (const s of [-0.19, 0.19]) k.rod('steel', hue.steel, [x, rim + 0.02, z + s], [x, top + 0.09, z + s], 0.014, 0.014, 7);
  });
  for (const [i, s] of STANDS.entries()) k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** One plant of each food, drawn from its foot. The first is the usual one, the second one is cut. */
const plants: Record<FoodId, (k: Kit) => void> = {
  food_1: (k) => {
    for (const [i, [x, z, lean]] of ([[-0.05, 0.02, -0.16], [0.03, -0.04, 0.05], [0.06, 0.05, 0.2]] as const).entries()) {
      const top: V3 = [x + lean * 0.3, 0.38 + 0.03 * i, z];
      k.rod('paint', 0x8a9a3c, [x, 0, z], top, 0.009, 0.006, 5, false);
      k.rod('paint', 0xd8a838, top, [top[0] + lean * 0.12, top[1] + 0.13, z], 0.02, 0.026, 6);
      k.rod('paint', 0xe4bd58, [top[0] + lean * 0.12, top[1] + 0.13, z], [top[0] + lean * 0.16, top[1] + 0.17, z], 0.026, 0.004, 6);
    }
  },
  food_2: (k) => {
    k.rod('paint', 0x4e7a34, [0, 0, 0], [0, 0.26, 0], 0.012, 0.01, 5, false);
    for (const [x, y, z, r] of [[-0.05, 0.22, 0, 0.1], [0.06, 0.3, -0.02, 0.1], [0, 0.4, 0.02, 0.08]] as const) k.add('paint', 0x3f7a35, new T.IcosahedronGeometry(r, 0).translate(x, y, z));
    for (const [x, y, z] of [[-0.1, 0.17, 0.08], [0.09, 0.22, 0.09], [0.01, 0.31, 0.11], [-0.07, 0.36, 0.07]] as const) k.add('paint', 0xc9301f, new T.IcosahedronGeometry(0.036, 1).translate(x, y, z));
  },
  food_3: (k) => {
    k.box('paint', paintOf.enamel, [0, 0.06, 0], [0.25, 0.08, 0.3], { bevel: 0.012 });
    k.box('paint', 0x3fae7c, [0, 0.105, 0], [0.21, 0.02, 0.26], { bevel: 0 });
    for (const [x, z, r] of [[-0.05, 0.06, 0.05], [0.05, -0.05, 0.055], [0.04, 0.08, 0.035], [-0.05, -0.07, 0.04]] as const) k.add('paint', 0x66d69a, new T.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, 0.12, z));
  },
};
/** The steps bear the crops of the foods of this farm, one after the other from the bottom. */
export function crops(m: Matter, root: T.Group, foods: readonly FoodId[]) {
  const places = new Map<FoodId, T.Matrix4[]>(), stubble: T.Matrix4[] = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  for (let i = 0, n = 0; i < rows; i++) {
    const food = foods[i % foods.length]!, { rim, z } = rowAt(i), own = places.get(food) ?? [], step = 0.31, end = i === SEEDBED.row ? SEEDBED.from - 0.3 : X1 - 0.28;
    for (let x = X0 + 0.32; x < end; x += step) for (const d of [-0.36, 0, 0.38]) {
      n++;
      const tray = food === 'food_3', jitter = tray ? 0 : 0.05, px = x + (chance(n, 1) - 0.5) * jitter, pz = z + d + (chance(n, 2) - 0.5) * jitter, y = rim - soil - 0.005;
      const at = new T.Matrix4().compose(new T.Vector3(px, y, pz), q.setFromAxisAngle(up, tray ? 0 : chance(n, 3) * 6.28), new T.Vector3().setScalar(tray ? 1 : 0.85 + 0.25 * chance(n, 4)));
      if (i === 0 && px > STUBBLE.from - 0.1 && px < STUBBLE.to + 0.1) stubble.push(at);
      // The can comes down here.
      else if (i || d < 0.3 || Math.abs(px - CAN_POST.x - 0.13) > 0.4) own.push(at);
    }
    places.set(food, own);
  }
  for (const [food, at] of places) { const k = new Kit(); k.part('crops', () => plants[food](k)); root.add(m.copies(k, 'Crops ' + food, at)); }
  const cut = new Kit();
  cut.part('crops', () => { for (const [x, z] of [[-0.05, 0.02], [0.03, -0.04], [0.06, 0.05]] as const) cut.rod('paint', 0x9aa04c, [x, 0, z], [x, 0.09, z], 0.009, 0.008, 5); });
  root.add(m.copies(cut, 'Stubble', stubble));
}

/** From the steps into the washing drum, then the main that takes the harvest past every line. */
export function harvest(k: Kit, level: number) {
  const { from, to, y, z, radius } = DRUM, mid = (from + to) / 2, last = linesAt(level).at(-1)! - 0.2;
  k.part('harvest chute', () => {
    const a: V3 = [15.95, 3.3, z], b: V3 = [from - 0.12, 2.72, z], tilt = Math.atan2(b[1] - a[1], b[0] - a[0]), long = Math.hypot(b[0] - a[0], b[1] - a[1]), at: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z];
    k.box('steel', 0x8a9691, at, [long, 0.05, 0.66], { rot: [0, 0, tilt] });
    for (const s of [-1, 1]) k.box('paint', paintOf.iron, [at[0], at[1] + 0.12, z + s * 0.35], [long, 0.26, 0.05], { rot: [0, 0, tilt] });
    for (const x of [16.7, 18.5]) k.girder('paint', 0x55665b, [x, 0, z], [x, a[1] + (x - a[0]) * Math.tan(tilt) - 0.03, z], 0.14, 0.14);
    // Cut heads on their way.
    for (let i = 0; i < 26; i++) {
      const u = 0.05 + 0.9 * chance(i, 1), x = a[0] + (b[0] - a[0]) * u;
      k.add('paint', [0xd8a838, 0x5d9440, 0xc9301f][i % 3]!, new T.IcosahedronGeometry(0.05 + 0.02 * chance(i, 2), 0).translate(x, a[1] + (b[1] - a[1]) * u + 0.08, z + (chance(i, 3) - 0.5) * 0.5));
    }
  });
  k.part('drum cradle', () => {
    for (const x of [from + 0.35, to - 0.35]) {
      for (const s of [-1, 1]) {
        k.box('steel', 0x59636a, [x, 0.04, z + s * 0.95], [0.32, 0.08, 0.34]); k.girder('paint', paintOf.iron, [x, 0.06, z + s * 0.94], [x, 1.62, z + s * 0.55], 0.16, 0.16);
        k.rod('machine', hue.dark, [x - 0.1, 1.62, z + s * 0.5], [x + 0.1, 1.62, z + s * 0.5], 0.09, 0.09, 14);
      }
      k.girder('paint', paintOf.iron, [x, 0.7, z - 0.8], [x, 0.7, z + 0.8], 0.16, 0.12);
    }
    k.box('steel', 0x7e8b88, [mid, 1.18, z], [to - from - 0.95, 0.06, 1.1]);
    for (const s of [-1, 1]) k.box('steel', 0x7e8b88, [mid, 1.32, z + s * 0.55], [to - from - 0.95, 0.3, 0.05]);
    k.box('machine', 0x46565a, [to + 0.02, 0.5, z + 0.3], [0.5, 0.6, 0.5], { bevel: 0.05 });
    // Spray bar over the drum.
    pipe(k, paintOf.water, [[to + 0.12, 0.8, z + 0.3], [to + 0.12, y + radius + 0.3, z + 0.3], [to + 0.12, y + radius + 0.3, z], [from + 0.3, y + radius + 0.3, z]], 0.045);
    for (let x = from + 0.5; x < to; x += 0.5) k.rod('paint', paintOf.copper, [x, y + radius + 0.27, z], [x, y + radius + 0.17, z], 0.03, 0.05, 8);
  });
  const run = -12.7, high = 6.1;
  k.part('harvest main', () => {
    k.rod('steel', 0x8a9691, [to + 0.24, y, z], [to + 0.5, y, z], 0.42, 0.18, 24);
    pipe(k, paintOf.harvest, [[to + 0.45, y, z], [to + 0.72, y, z], [to + 0.72, high, z], [to + 0.72, high, run], [last, high, run]], 0.15);
    for (let x = to + 2; x < last; x += 2.6) { flangeOf(k, [x, high, run], [1, 0, 0], 0.21); if (level < 3 || Math.abs(x - LOFT.x) > 2.4) k.rod('steel', 0x59636a, [x + 0.2, high, run], [x + 0.2, farmRoom(level).height - 0.3, run], 0.02, 0.02, 6); }
  });
}
export const HARVEST_MAIN = { y: 6.1, z: -12.7, radius: 0.15 } as const;

/** Shelves of young plants under their own lamps, and the rails of the head that waters them. */
export function nurseries(k: Kit, level: number, on: number) {
  const { wide: w, z, deep: d, shelves, low, rise, head } = TOWER, top = low + shelves * rise;
  for (const x of towersAt(level)) k.part('nursery', () => {
    for (const s of [-1, 1]) for (const e of [-1, 1]) k.girder('paint', paintOf.iron, [x + s * (w / 2 - 0.06), 0, z + e * (d / 2 - 0.06)], [x + s * (w / 2 - 0.06), top + 0.1, z + e * (d / 2 - 0.06)], 0.1, 0.1);
    for (let i = 0; i <= shelves; i++) {
      const y = low + i * rise;
      k.box('steel', 0x7e8b88, [x, y - 0.04, z], [w - 0.02, 0.06, d - 0.02]);
      if (i < shelves) { k.box('paint', paintOf.enamel, [x, y + 0.05, z], [w - 0.3, 0.12, d - 0.2]); k.box('rock', paintOf.soil, [x, y + 0.115, z], [w - 0.38, 0.02, d - 0.28], { bevel: 0 }); }
      if (i) lamp(k, GROW, 6 * on, [x, y - 0.085, z], [w - 0.5, 0.025, 0.5]);
    }
    for (const y of [0.1, top + 0.22]) {
      k.rod('steel', hue.steel, [x - w / 2 + 0.05, y, head], [x + w / 2 - 0.05, y, head], 0.05, 0.05, 10);
      for (const s of [-1, 1]) k.box('steel', 0x6d777b, [x + s * (w / 2 - 0.06), y, (head + z + d / 2) / 2], [0.07, 0.07, head - z - d / 2 + 0.12]);
    }
  });
}
export function seedlings(m: Matter, root: T.Group, level: number) {
  const k = new Kit(), at: T.Matrix4[] = [], { wide: w, z, shelves, low, rise } = TOWER;
  k.part('seedlings', () => { k.rod('paint', 0x5d9440, [0, 0, 0], [0, 0.1, 0], 0.008, 0.006, 5, false); for (const s of [-1, 1]) k.box('paint', 0x74b04e, [s * 0.04, 0.11, 0], [0.09, 0.012, 0.05], { rot: [0, 0, s * 0.5], bevel: 0 }); });
  let n = 0;
  for (const x of towersAt(level)) for (let i = 0; i < shelves; i++) for (let u = -w / 2 + 0.32; u < w / 2 - 0.25; u += 0.22) for (const d of [-0.32, 0, 0.32]) {
    n++;
    // The higher the shelf, the older the plants.
    at.push(new T.Matrix4().compose(new T.Vector3(x + u, low + i * rise + 0.12, z + d), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), chance(n, 3) * 6.28), new T.Vector3().setScalar(0.9 + i * 0.5 + 0.3 * chance(n, 4))));
  }
  if (at.length) root.add(m.copies(k, 'Seedlings', at));
}
/** Two dosing tanks of the third level, on their legs. */
export function loft(k: Kit, plates: Plates, on: number) {
  const { x, y, z } = LOFT;
  k.part('dosing tanks', () => {
    for (const s of [-1, 1]) for (const d of [-1, 1]) k.girder('paint', paintOf.iron, [x + s * 1.75, 0, z + d * 0.75], [x + s * 1.75, y - 0.12, z + d * 0.75], 0.2, 0.2);
    for (const h of [2.4, 4.8]) for (const s of [-1, 1]) k.rod('steel', 0x7e8b88, [x + s * 1.75, h, z - 0.75], [x + s * 1.75, h + 1.6, z + 0.75], 0.03, 0.03, 7);
    k.box('steel', 0x5b6a60, [x, y - 0.06, z], [3.9, 0.12, 1.8]);
    for (const [i, s] of [-1, 1].entries()) {
      const c = i ? 0xb8a03c : 0x6c7fa8;
      k.rod('paint', paintOf.enamel, [x + s * 0.92, y, z], [x + s * 0.92, y + 2.5, z], 0.78, 0.78, 28);
      k.rod('paint', c, [x + s * 0.92, y + 2.5, z], [x + s * 0.92, y + 2.9, z], 0.78, 0.3, 28);
      for (const h of [0.3, 2.2]) k.rod('paint', c, [x + s * 0.92, y + h, z], [x + s * 0.92, y + h + 0.1, z], 0.82, 0.82, 28);
      k.box('gauge', new T.Color(c).multiplyScalar(0.4 + 1.8 * on), [x + s * 0.92, y + 1.25, z + 0.79], [0.18, 1.5, 0.05], { bevel: 0 });
      plates.put(String(i + 3), [x + s * 0.92, y + 2.05, z + 0.83], 0.3);
      pipe(k, c, [[x + s * 0.4, y - 0.12, z + 0.4], [x + s * 0.4, 6.98, z + 0.4], [x + s * 0.4, 6.98, TOWER.z], [x + s * 0.4, 6.68, TOWER.z]], 0.05);
    }
  });
}

/** The closed crates of packed food roll past the gate. Both ends of their row are inside a housing. */
export const CRATE = { pitch: 0.55, long: 0.42, tall: 0.34 } as const;
export function dispatchBelt(k: Kit, plates: Plates, level: number, on: number) {
  const { from, to } = dispatchOf(level), y = 0.8, z = -8.4, w = 0.52;
  k.part('dispatch belt', () => {
    k.box('rubber', 0x23282a, [(from + to) / 2, y - 0.03, z], [to - from - 0.2, 0.06, w], { bevel: 0.01 });
    for (const s of [-1, 1]) k.box('paint', paintOf.iron, [(from + to) / 2, y - 0.02, z + s * (w / 2 + 0.05)], [to - from - 0.2, 0.18, 0.06]);
    for (let x = from + 1.6; x < to - 1.4; x += 1.5) for (const s of [-1, 1]) k.box('steel', 0x6d777b, [x, (y - 0.1) / 2, z + s * (w / 2 + 0.05)], [0.08, y - 0.1, 0.08]);
    // Open on the side of the belt: the walls stop above and below it.
    for (const [a, b, open] of [[from, from + 1.5, 1], [to - 1.5, to, -1]] as const) {
      const mid = (a + b) / 2, side = open > 0 ? b : a, blind = open > 0 ? a : b;
      for (const s of [-1, 1]) k.box('panel', 0x51685a, [mid, 0.95, z + s * 0.5], [b - a, 1.9, 0.08]);
      k.box('panel', 0x51685a, [mid, 1.94, z], [b - a, 0.08, 1.08]);
      k.box('panel', 0x51685a, [blind - open * -0.04, 0.95, z], [0.08, 1.9, 0.92]);
      k.box('panel', 0x51685a, [side - open * 0.04, 1.62, z], [0.08, 0.56, 0.92]);
      lamp(k, open > 0 ? hue.warm : hue.cool, 4 * on, [mid, 1.74, z + 0.55], [0.9, 0.05, 0.03]);
      for (let i = 0; i < 5; i++) k.box('paint', i % 2 ? hue.hazard : hue.dark, [a + 0.15 + (i * (b - a - 0.3)) / 4, 0.16, z + 0.55], [0.28, 0.2, 0.02], { bevel: 0 });
    }
  });
  plates.put('→', [to - 0.75, 1.2, z + 0.545], 0.5);
}

const drawBoom = (k: Kit) => k.part('boom', () => {
  const a = -6.75, b = -13.5, z = BOOM.z;
  k.girder('paint', paintOf.enamel, [0, boomY(a), a], [0, boomY(b), b], 0.2, 0.14);
  for (const h of [-9.2, -11.1]) k.rod('steel', 0x8a9294, [0, boomY(h) + 0.08, h], [0, BOOM.rail - 0.24, z + Math.sign(h - z) * 0.3], 0.025, 0.025, 8);
  k.box('machine', 0x46565a, [0, BOOM.rail - 0.2, z], [0.7, 0.16, 0.7]);
  for (let i = 0; i < 13; i++) { const p = a - 0.3 - i * 0.5; k.rod('paint', paintOf.copper, [0, boomY(p) - 0.08, p], [0, boomY(p) - 0.2, p], 0.02, 0.045, 8); }
});
export function boomRail(k: Kit, height: number) {
  k.part('boom rail', () => {
    k.girder('steel', 0x6d777b, [BOOM.from - 0.8, BOOM.rail, BOOM.z], [BOOM.to + 0.8, BOOM.rail, BOOM.z], 0.2, 0.16);
    for (const x of [BOOM.from - 0.5, 10.4, BOOM.to + 0.5]) k.rod('steel', 0x59636a, [x, BOOM.rail + 0.1, BOOM.z], [x, height - 0.05, BOOM.z], 0.03, 0.03, 8);
  });
}

/** Everything that follows the pace of the farm as a whole. */
export function bedMotion(m: Matter, root: T.Group, heard: Chorus, level: number) {
  const make = (name: string, draw: (k: Kit) => void) => { const k = new Kit(); draw(k); const o = shadeless(m.mesh(k, name)); root.add(o); return o; };
  const boom = make('Water boom', drawBoom);
  const stirs = MIXERS.map(({ x, z }) => { const o = make('Stirrer', (k) => k.part('stirrer', () => { k.rod('steel', 0xb8c0c0, [0, 3.81, 0], [0, 4.16, 0], 0.05, 0.05, 12); for (const a of [0, Math.PI / 2]) k.box('paint', hue.hazard, [0, 3.98, 0], [0.34, 0.06, 0.05], { rot: [0, a, 0] }); })); o.position.set(x, 0, z); return o; });
  const drum = make('Drum', (k) => k.part('drum', () => {
    const half = (DRUM.to - DRUM.from) / 2, r = DRUM.radius;
    k.add('mesh', 0x9aa8a4, new T.CylinderGeometry(r - 0.05, r - 0.05, half * 2, 36, 1, true).rotateZ(Math.PI / 2));
    for (const x of [-half, -half + 0.35, 0, half - 0.35, half]) k.add('steel', 0x8a9691, new T.TorusGeometry(r - 0.05, 0.035, 6, 36).rotateY(Math.PI / 2).translate(x, 0, 0));
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.box('steel', i ? 0x7e8b88 : hue.hazard, [0, Math.cos(a) * (r - 0.1), Math.sin(a) * (r - 0.1)], [half * 2 - 0.08, 0.05, 0.05], { rot: [-a, 0, 0] }); }
  }));
  drum.position.set((DRUM.from + DRUM.to) / 2, DRUM.y, DRUM.z);
  const reach = TOWER.wide / 2 - 0.5, top = TOWER.low + TOWER.shelves * TOWER.rise;
  const heads = towersAt(level).map((x) => {
    const mast = make('Nursery mast', (k) => k.part('mast', () => { for (const s of [-1, 1]) k.rod('steel', 0x8a9294, [s * 0.12, 0.2, TOWER.head], [s * 0.12, top + 0.12, TOWER.head], 0.025, 0.025, 8); for (const y of [0.2, top + 0.12]) k.box('machine', 0x46565a, [0, y + (y < 1 ? 0.02 : -0.02), TOWER.head], [0.4, 0.08, 0.14]); }));
    const head = make('Nursery head', (k) => k.part('head', () => {
      for (const s of [-1, 1]) k.box('machine', 0x46565a, [s * 0.22, 0, TOWER.head], [0.12, 0.24, 0.16]);
      k.box('machine', 0x46565a, [0, 0, TOWER.head - 0.14], [0.56, 0.2, 0.1]);
      k.rod('paint', paintOf.water, [0, 0, TOWER.head - 0.19], [0, 0, TOWER.head - 0.42], 0.04, 0.03, 10);
      k.rod('paint', paintOf.copper, [-0.22, 0, TOWER.head - 0.42], [0.22, 0, TOWER.head - 0.42], 0.024, 0.024, 8);
    }));
    return { x, mast, head };
  });
  const { from, to } = dispatchOf(level), first = from + 0.6, count = Math.floor((to - 0.45 - CRATE.pitch - first) / CRATE.pitch) + 1, crate = new Kit();
  crate.part('crate', () => {
    crate.box('paint', 0xffffff, [0, CRATE.tall / 2, 0], [CRATE.long, CRATE.tall, 0.42], { bevel: 0.03 });
    for (const x of [-0.12, 0.12]) crate.box('rubber', 0x2a2a2a, [x, CRATE.tall / 2, 0], [0.04, CRATE.tall + 0.012, 0.432], { bevel: 0 });
    crate.box('cloth', 0xe8e2cf, [0, 0.18, 0.213], [0.15, 0.12, 0.006], { bevel: 0 });
  });
  const crates = shadeless(m.copies(crate, 'Dispatch crates', Array.from({ length: count }, (_, i) => new T.Matrix4().makeTranslation(first + i * CRATE.pitch, 0.802, -8.4)), Array.from({ length: count }, () => 0x7d8f6a)));
  root.add(crates);
  const rain = new Streaks(150, 0x86d2ee, [0.012, 0.17, 0.012]), mist = new Streaks(24 * heads.length, 0x86d2ee, [0.01, 0.012, 0.12]), still = new T.Quaternion();
  root.add(rain.mesh, ...(heads.length ? [mist.mesh] : []));
  return (clock: number, now: number) => {
    const { x, runs } = boomAt(clock);
    boom.position.x = x;
    heard.motor('boom', 'slide', [x, boomY(-9.2), -9.2], heard.speed('boom', x), 0.42, 0.3);
    const spin = clock * 2.1, roll = clock * 0.62;
    for (const s of stirs) s.rotation.y = spin;
    heard.motor('stirrers', 'room/stir', [(MIXERS[0].x + MIXERS[1].x) / 2, 4.3, MIXERS[0].z], heard.speed('stirrers', spin), 2.1, 0.16);
    drum.rotation.x = -roll;
    heard.motor('drum', 'room/wash', [drum.position.x, DRUM.y, DRUM.z], heard.speed('drum', roll), 0.62, 0.34);
    const h = headAt(clock);
    heads.forEach(({ x: at, mast, head }, i) => {
      mast.position.x = head.position.x = at - reach + 2 * reach * h.x;
      head.position.y = TOWER.low + 0.75 + (TOWER.shelves - 1) * TOWER.rise * h.y;
      heard.motor('head-' + i, 'tray', [mast.position.x, head.position.y, TOWER.head], heard.speed('head-' + i, head.position.x + head.position.y), 0.6, 0.26);
    });
    const steps = beatAt(clock).steps;
    crates.position.x = shiftOf(steps) * CRATE.pitch;
    heard.motor('dispatch', 'belt', [(from + to) / 2, 0.8, -8.4], heard.speed('dispatch', steps * CRATE.pitch), 1.2, 0.3);
    if (now > 0 && runs) heard.voice({ id: 'rain', clip: 'room/leaves', at: [x, rowAt(1).rim, -9.2], power: 0.42 * Math.sqrt(now) });
    rain.set((i, p, q) => {
      q.copy(still);
      // Clear of the lamps in the middle of each step.
      const row = i % rows, side = chance(i, 1) < 0.5 ? -1 : 1, z = rowAt(row).z + side * (0.24 + 0.36 * chance(i, 2)), high = boomY(z) - 0.32, low = rowAt(row).rim + 0.2, u = (chance(i, 3) + clock * 1.5) % 1;
      p.set(x + (chance(i, 4) - 0.5) * 0.24 * (0.3 + u), high - (high - low) * u, z);
      return now > 0 && runs && chance(i, 5) < 0.35 + 0.65 * now ? 1 : 0;
    });
    mist.set((i, p, q) => {
      q.copy(still);
      const { head } = heads[Math.floor(i / 24)]!, u = (chance(i, 3) + clock * 1.8) % 1;
      p.set(head.position.x + (chance(i, 1) - 0.5) * 0.42, head.position.y - 0.34 * u * u, TOWER.head - 0.46 - 0.55 * u);
      return now > 0 ? 1 : 0;
    });
  };
}
