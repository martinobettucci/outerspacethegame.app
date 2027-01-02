/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.201, 14.237 | docs/ANIMATION.md §37 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { FoodId } from '@atg/shared';
import * as T from 'three';
import type { Chorus } from './chorus';
import {
  beatAt, BOOM, boomAt, CAN_POST, dispatchOf, DRUM, FLIGHT, flightAt, HALL, headAt, LIFT, linesAt, MIXERS, RAKE_POST, rowAt, SEEDBED, shiftOf, SICKLE_POST, STANDS, STUBBLE, TERRACE, TOWER, towersAt, VALVES, walkAt, worksHouse,
} from './farmPlan';
import { lime, melon, roofFruit, tone, tuft } from './farmShell';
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
/** Height of the glass of the great vault over a line of the floor. */
export const archOver = (z: number) => HALL.spring + Math.sqrt(HALL.radius ** 2 - (z - HALL.z) ** 2);
const boomY = (z: number) => rowAt(0).rim + BOOM.over + ((rowAt(0).z - z) * TERRACE.rise) / back;

/** The two pipes that climb along the left end of the steps. */
const RISER = { water: X0 - 0.34, feed: X0 - 0.18 } as const;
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
    pipe(k, paintOf.water, [[MIXERS[0].x, 0.44, -9.4], [MIXERS[0].x, 0.2, -9.4], [MIXERS[0].x, 0.2, -7.9], [RISER.water, 0.2, -7.9], [RISER.water, 0.2, -8.9], [RISER.water, rowAt(3).rim - 0.32, -8.9]], 0.055);
    pipe(k, paintOf.feed, [[MIXERS[1].x, 0.44, -9.4], [MIXERS[1].x, 0.2, -9.4], [MIXERS[1].x, 0.2, -8.4], [RISER.feed, 0.2, -8.4], [RISER.feed, 0.2, -8.9], [RISER.feed, rowAt(3).rim - 0.46, -8.9]], 0.055);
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
      const { rim, z } = rowAt(i), front = z + deep / 2 - 0.05, rear = z - deep / 2 + 0.05, base = i ? walkAt(i - 1).y - 0.4 : 0, start = i === SEEDBED.row ? SEEDBED.to : X0;
      k.box('concrete', i % 2 ? 0x85847a : tone.concrete, [middle, (rim + base) / 2, front], [wide, rim - base, 0.1], { bevel: 0.03 });
      k.box('concrete', 0x8d8e80, [middle, rim / 2, rear], [wide, rim, 0.1]);
      for (const x of [X0 + 0.05, X1 - 0.05]) k.box('concrete', 0xa3a392, [x, rim / 2, z], [0.1, rim, deep - 0.2]);
      k.box('steel', tone.brass, [middle, rim + 0.012, front], [wide + 0.04, 0.05, 0.14]);
      k.box('rock', paintOf.soil, [(start + X1) / 2, rim - soil - 0.2, z], [X1 - start - 0.2, 0.4, deep - 0.2], { bevel: 0 });
      if (i === SEEDBED.row) {
        k.box('concrete', 0xa3a392, [SEEDBED.to + 0.06, rim - 0.3, z], [0.08, 0.6, deep - 0.2]);
        k.box('rock', 0x3e2c1f, [(SEEDBED.from + SEEDBED.to) / 2 + 0.05, (rim - SEEDBED.soil) / 2, z], [SEEDBED.to - SEEDBED.from - 0.12, rim - SEEDBED.soil, deep - 0.2], { bevel: 0 });
      }
      // Light under each rim, on the leaves of the row below.
      lamp(k, tone.amber, 1.5 * on, [middle, rim - 0.05, front + 0.062], [wide - 0.3, 0.035, 0.014]);
      // Its lamp hangs over the middle, from three arms at the back: nothing stands in front of the plants.
      for (const x of [X0 + 0.05, middle, X1 - 0.05]) {
        k.rod('paint', paintOf.iron, [x, rim - 0.1, rear], [x, rim + OVER + 0.07, rear], 0.03, 0.03, 8);
        k.rod('paint', paintOf.iron, [x, rim + OVER + 0.07, rear], [x, rim + OVER + 0.07, z], 0.024, 0.024, 8);
      }
      k.box('paint', 0x4a5650, [middle, rim + OVER, z], [wide - 0.1, 0.09, 0.28]);
      for (let n = 0; n < 6; n++) lamp(k, GROW, 7 * on, [X0 + 0.85 + (n * (wide - 1.7)) / 5, rim + OVER - 0.055, z], [1.42, 0.025, 0.2]);
      // Water above, food for the plants below: a branch of each along the front.
      for (const [c, x, y, out] of [[paintOf.water, RISER.water, rim - 0.32, 0.075], [paintOf.feed, RISER.feed, rim - 0.46, 0.075]] as const) pipe(k, c, [[x, y, -8.9], [x, y, front + 0.05 + out], [X1 - 0.3, y, front + 0.05 + out]], 0.042);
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
  k.part('rake fork', () => {
    const x = RAKE_POST.x + RAKE.ahead, [, , z] = placeOf(RAKE_POST, ASIDE, 0, 0), { rim } = rowAt(SEEDBED.row), top = RAKE_POST.y + RAKE.fork;
    k.box('steel', hue.steel, [x, rim + 0.012, z], [0.08, 0.03, 0.44]);
    for (const s of [-0.19, 0.19]) k.rod('steel', hue.steel, [x, rim + 0.02, z + s], [x, top + 0.09, z + s], 0.014, 0.014, 7);
  });
  for (const [i, s] of STANDS.entries()) k.part('case stand ' + i, () => k.at([s.x, 0, s.z], 0, (a) => stand(a, STAND_TOP)));
}

/** The walks between the rows, and the three flights that join them at the right end. */
export function walks(k: Kit, on: number) {
  k.part('terraces', () => {
    for (let i = 0; i < rows - 1; i++) {
      const { y, near: front, far, z } = walkAt(i), end = FLIGHT.from - 0.01, mid = (X0 + end) / 2, long = end - X0, rail = front - 0.05;
      k.box('steel', 0x5b6a60, [mid, y - 0.05, z], [long, 0.1, front - far - 0.01], { bevel: 0.012 });
      k.box('concrete', 0x6f7069, [mid, (y - 0.1 + rowAt(i).rim) / 2, rail], [long, y - 0.1 - rowAt(i).rim, 0.08], { bevel: 0.01 });
      // One brass rail in front, thin enough to see the row behind it.
      const n = 6;
      for (let j = 0; j <= n; j++) { const x = X0 + 0.04 + (j * (long - 0.1)) / n; k.rod('steel', tone.brass, [x, y - 0.02, rail], [x, y + 1, rail], 0.02, 0.02, 8); }
      for (const h of [0.52, 1]) k.rod('steel', tone.brass, [X0 + 0.04, y + h, rail], [end - 0.02, y + h, rail], h > 0.9 ? 0.028 : 0.014, h > 0.9 ? 0.028 : 0.014, 8);
      for (const h of [0.52, 1]) k.rod('steel', tone.brass, [X0 + 0.04, y + h, rail], [X0 + 0.04, y + h, far + 0.14], 0.018, 0.018, 8);
    }
  });
  k.part('flight', () => {
    const { from, to, x: cx } = FLIGHT, side = (to - from) / 2;
    for (let i = 0; i < rows - 1; i++) {
      const { z, y = 0, run, rise, count: n } = flightAt(i), top = y + n * rise, w = walkAt(i), end = z - n * run, long = Math.hypot(n * run, n * rise);
      for (let j = 0; j < n; j++) k.box('steel', j % 2 ? 0x68737d : 0x5c6770, [cx, y + (j + 1) * rise - 0.02, z - (j + 0.5) * run], [side * 2 - 0.12, 0.04, run - 0.02], { bevel: 0.006 });
      k.box('steel', 0x5b6a60, [cx, top - 0.05, (end + w.far) / 2 - 0.004], [side * 2, 0.1, end - w.far], { bevel: 0.012 });
      for (const s of [-1, 1]) {
        const px = cx + s * (side - 0.03);
        k.box('paint', tone.carbon, [px, y + (n * rise) / 2 - 0.02, z - (n * run) / 2 + 0.03], [0.05, 0.18, long - 0.3], { rot: [Math.atan2(rise, run), 0, 0], bevel: 0.01 });
        // Yellow rails, as in the picture of the building.
        for (const j of [0, 3, n - 1]) k.rod('paint', hue.hazard, [px, y + (j + 1) * rise - 0.08, z - (j + 0.5) * run], [px, y + (j + 1) * rise + 0.95, z - (j + 0.5) * run], 0.02, 0.02, 8);
        k.rod('paint', hue.hazard, [px, y + rise + 0.95, z - 0.5 * run], [px, top + 0.95, z - (n - 0.5) * run], 0.03, 0.03, 10);
      }
      // The outer side of the landing is closed. Its two legs stand on the floor.
      const ox = to - 0.03;
      for (const pz of [end - 0.06, w.far + 0.06]) k.rod('paint', hue.hazard, [ox, top - 0.02, pz], [ox, top + 0.95, pz], 0.02, 0.02, 8);
      for (const h of [0.5, 0.95]) k.rod('paint', hue.hazard, [ox, top + h, end + 0.13], [ox, top + h, w.far + 0.06], h > 0.9 ? 0.03 : 0.016, h > 0.9 ? 0.03 : 0.016, 8);
      // A short gate of rail between the flight and the rail of the walk, on its open side.
      k.rod('paint', hue.hazard, [from + 0.03, top + 0.95, end + 0.13], [from + 0.03, top + 0.95, w.near - 0.05], 0.03, 0.03, 8);
      for (const lx of [from + 0.1, to - 0.1]) k.rod('paint', tone.carbon, [lx, 0, w.far + 0.12], [lx, top - 0.1, w.far + 0.12], 0.05, 0.05, 10);
      if (i === rows - 2) for (const h of [0.5, 0.95]) k.rod('paint', hue.hazard, [from + 0.03, top + h, w.far + 0.04], [ox, top + h, w.far + 0.04], 0.02, 0.02, 8);
      for (let j = 1; j < n; j += 2) lamp(k, tone.amber, 0.3 + 1.6 * on, [cx, y + (j + 1) * rise - 0.055, z - j * run + 0.006], [0.6, 0.018, 0.012]);
    }
  });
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
interface Fruit { x: number; z: number; row: number; large: boolean; size: number }
/** The fruit along the front of one row. None where somebody sows, waters or cuts. */
export function fruitOf(row: number): Fruit[] {
  const out: Fruit[] = [], { z } = rowAt(row), free = (x: number, r: number) => row > 0 || (x - r > SEEDBED.to + 0.1 && Math.abs(x - CAN_POST.x - 0.13) > 0.45 + r && (x + r < STUBBLE.from - 0.1 || x - r > STUBBLE.to + 0.1));
  for (let i = 0, x = X0 + 0.75 + (row % 2) * 0.55; x < X1 - 0.5; i++, x += 1.7) {
    if (free(x, 0.5)) out.push({ x, z: z + 0.25, row, large: true, size: 0.88 + 0.2 * chance(i + row * 20, 7) });
    for (const d of [0.66, 0.85, 1.04]) { const px = x + d, n = out.length; if (px < X1 - 0.25 && free(px, 0.15)) out.push({ x: px, z: z + (d === 0.85 ? 0.27 : 0.46), row, large: false, size: 0.8 + 0.5 * chance(n + row * 40, 8) }); }
  }
  return out;
}
/** Leaves fill the front of the rows round the fruit. */
const leaves = (fruit: readonly Fruit[]) => Array.from({ length: rows }, (_, row) => {
  const { rim, z } = rowAt(row), out: T.Matrix4[] = [];
  for (let x = X0 + 0.42, n = row * 100; x < X1 - 0.35; x += 0.24) {
    n++;
    const pz = z + 0.1 + 0.2 * chance(n, 3), low = row === 0 && (x < SEEDBED.to + 0.35 || Math.abs(x - CAN_POST.x - 0.13) < 0.7 || (x > STUBBLE.from - 0.35 && x < STUBBLE.to + 0.35));
    if (low || fruit.some((f) => f.row === row && Math.abs(f.x - x) < (f.large ? 0.42 * f.size : 0) && f.large)) continue;
    out.push(new T.Matrix4().compose(new T.Vector3(x, rim - soil - 0.004, pz), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), chance(n, 4) * 6.28), new T.Vector3().setScalar(0.9 + 0.4 * chance(n, 5))));
  }
  return out;
}).flat();
/** The steps bear the crops of the foods of this farm, one after the other from the bottom. The front
 * of each row bears the fruit of the building: large ones, and small ones between them. */
export function crops(m: Matter, root: T.Group, foods: readonly FoodId[]) {
  const places = new Map<FoodId, T.Matrix4[]>(), fruit: Fruit[] = [], stubble: T.Matrix4[] = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  for (let i = 0, n = 0; i < rows; i++) {
    const food = foods[i % foods.length]!, { rim, z } = rowAt(i), own = places.get(food) ?? [], step = 0.31, end = X1 - 0.28, start = i === SEEDBED.row ? SEEDBED.to + 0.3 : X0 + 0.32, big = fruitOf(i);
    fruit.push(...big);
    for (let x = start; x < end; x += step) for (const d of [-0.36, 0, 0.38]) {
      n++;
      const tray = food === 'food_3', jitter = tray ? 0 : 0.05, px = x + (chance(n, 1) - 0.5) * jitter, pz = z + d + (chance(n, 2) - 0.5) * jitter, y = rim - soil - 0.005;
      const at = new T.Matrix4().compose(new T.Vector3(px, y, pz), q.setFromAxisAngle(up, tray ? 0 : chance(n, 3) * 6.28), new T.Vector3().setScalar(tray ? 1 : 0.85 + 0.25 * chance(n, 4)));
      if (i === 0 && px > STUBBLE.from - 0.1 && px < STUBBLE.to + 0.1) stubble.push(at);
      // The fruit has the front of the row, and the can comes down there.
      else if (d < 0.3 && (d < -0.3 || big.every((f) => !f.large || Math.abs(f.x - px) > 0.56 * f.size))) own.push(at);
    }
    places.set(food, own);
  }
  for (const [food, at] of places) { const k = new Kit(); k.part('crops', () => plants[food](k)); root.add(m.copies(k, 'Crops ' + food, at)); }
  const place = (f: Fruit, n: number) => new T.Matrix4().compose(new T.Vector3(f.x, rowAt(f.row).rim - soil - 0.005, f.z), q.setFromAxisAngle(up, (chance(n, 6) - 0.5) * (f.large ? 0.9 : 6)), new T.Vector3().setScalar(f.size));
  const roof = roofFruit(), large = fruit.filter((f) => f.large).map(place), small = fruit.filter((f) => !f.large).map(place);
  for (const [name, draw, at] of [['Fruit large', melon, [...large, ...roof.large]], ['Fruit small', lime, [...small, ...roof.small]], ['Leaves', tuft, [...leaves(fruit), ...roof.leaves]]] as const) { const k = new Kit(); k.part('crops', () => draw(k)); root.add(m.copies(k, name, at)); }
  const cut = new Kit();
  cut.part('crops', () => { for (const [x, z] of [[-0.05, 0.02], [0.03, -0.04], [0.06, 0.05]] as const) cut.rod('paint', 0x9aa04c, [x, 0, z], [x, 0.09, z], 0.009, 0.008, 5); });
  root.add(m.copies(cut, 'Stubble', stubble));
}

export const HARVEST_MAIN = { y: 6.05, z: -14.6, radius: 0.15 } as const;
/** From the steps into the washing drum, then the main that takes the harvest past every line. */
export function harvest(k: Kit, level: number) {
  const { from, to, y, z, radius } = DRUM, mid = (from + to) / 2, last = linesAt(level).at(-1)! - 0.2;
  k.part('harvest lift', () => {
    // A closed screw takes the cut heads from the second stand up to the chute.
    const { x, low, high } = LIFT, a: V3 = [x, low.y, low.z], b: V3 = [x, high.y, high.z];
    k.box('panel', paintOf.iron, [x, 0.5, low.z + 0.05], [0.8, 0.9, 0.7], { bevel: 0.04 });
    for (const s of [-1, 1]) k.box('steel', 0x8a9691, [x + s * 0.4, 1.12, low.z + 0.05], [0.04, 0.4, 0.86], { rot: [0, 0, s * -0.3] });
    for (const s of [-1, 1]) k.box('steel', 0x8a9691, [x, 1.12, low.z + 0.05 + s * 0.38], [0.8, 0.4, 0.04], { rot: [s * 0.3, 0, 0] });
    k.rod('paint', paintOf.harvest, a, b, 0.24, 0.24, 20);
    for (const u of [0.25, 0.5, 0.75]) k.rod('steel', tone.brass, [x, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], [x, a[1] + (b[1] - a[1]) * (u + 0.03), a[2] + (b[2] - a[2]) * (u + 0.03)], 0.28, 0.28, 20);
    k.box('machine', 0x46565a, [x, high.y + 0.1, high.z - 0.2], [0.6, 0.62, 0.6], { bevel: 0.05 });
    for (const u of [0.45, 0.95]) for (const s of [-1, 1]) k.rod('paint', 0x55665b, [x + s * 0.34, 0, a[2] + (b[2] - a[2]) * u], [x + s * 0.2, a[1] + (b[1] - a[1]) * u - 0.1, a[2] + (b[2] - a[2]) * u], 0.05, 0.05, 8);
  });
  k.part('harvest lift', () => {
    const a: V3 = [LIFT.x + 0.3, 3.3, z], b: V3 = [from - 0.12, 2.72, z], tilt = Math.atan2(b[1] - a[1], b[0] - a[0]), long = Math.hypot(b[0] - a[0], b[1] - a[1]), at: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z];
    k.box('steel', 0x8a9691, at, [long, 0.05, 0.66], { rot: [0, 0, tilt] });
    for (const s of [-1, 1]) k.box('paint', paintOf.iron, [at[0], at[1] + 0.12, z + s * 0.35], [long, 0.26, 0.05], { rot: [0, 0, tilt] });
    // Cut heads on their way.
    for (let i = 0; i < 14; i++) {
      const u = 0.05 + 0.9 * chance(i, 1), x = a[0] + (b[0] - a[0]) * u;
      k.add('paint', [tone.lime, 0x5d9440, tone.mint][i % 3]!, new T.IcosahedronGeometry(0.05 + 0.02 * chance(i, 2), 0).translate(x, a[1] + (b[1] - a[1]) * u + 0.08, z + (chance(i, 3) - 0.5) * 0.5));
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
  const { y: high, z: run } = HARVEST_MAIN, roof = worksHouse(level).under;
  k.part('harvest main', () => {
    k.rod('steel', 0x8a9691, [to + 0.24, y, z], [to + 0.5, y, z], 0.42, 0.18, 24);
    pipe(k, paintOf.harvest, [[to + 0.45, y, z], [to + 0.72, y, z], [to + 0.72, high, z], [to + 0.72, high, run], [last, high, run]], 0.15);
    for (let x = to + 2; x < last; x += 2.6) { flangeOf(k, [x, high, run], [1, 0, 0], 0.21); if (x > worksHouse(level).from + 0.4) k.rod('steel', 0x59636a, [x + 0.2, high, run], [x + 0.2, roof - 0.05, run], 0.02, 0.02, 6); }
  });
}

/** Shelves of young plants under their own lamps, and the rails of the head that waters them. */
export function nurseries(k: Kit, level: number, on: number) {
  const { wide: w, z, deep: d, shelves, low, rise, head } = TOWER, top = low + shelves * rise;
  for (const x of towersAt(level)) k.part('nursery', () => k.at([0, TOWER.base, 0], 0, () => {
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
  }));
}
export function seedlings(m: Matter, root: T.Group, level: number) {
  const k = new Kit(), at: T.Matrix4[] = [], { wide: w, z, shelves, low, rise } = TOWER;
  k.part('seedlings', () => { k.rod('paint', 0x5d9440, [0, 0, 0], [0, 0.1, 0], 0.008, 0.006, 5, false); for (const s of [-1, 1]) k.box('paint', 0x74b04e, [s * 0.04, 0.11, 0], [0.09, 0.012, 0.05], { rot: [0, 0, s * 0.5], bevel: 0 }); });
  let n = 0;
  for (const x of towersAt(level)) for (let i = 0; i < shelves; i++) for (let u = -w / 2 + 0.32; u < w / 2 - 0.25; u += 0.22) for (const d of [-0.32, 0, 0.32]) {
    n++;
    // The higher the shelf, the older the plants.
    at.push(new T.Matrix4().compose(new T.Vector3(x + u, TOWER.base + low + i * rise + 0.12, z + d), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), chance(n, 3) * 6.28), new T.Vector3().setScalar(0.9 + i * 0.4 + 0.3 * chance(n, 4))));
  }
  if (at.length) root.add(m.copies(k, 'Seedlings', at));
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
  const a = -6.75, b = -15.4, z = BOOM.z;
  k.girder('paint', 0x68737d, [0, boomY(a), a], [0, boomY(b), b], 0.2, 0.14);
  for (const h of [-9.4, -12.7]) k.rod('steel', 0x8a9294, [0, boomY(h) + 0.08, h], [0, BOOM.rail - 0.24, z + Math.sign(h - z) * 0.3], 0.025, 0.025, 8);
  k.box('machine', 0x46565a, [0, BOOM.rail - 0.2, z], [0.7, 0.16, 0.7]);
  for (let i = 0; i < 17; i++) { const p = a - 0.3 - i * 0.5; k.rod('paint', paintOf.copper, [0, boomY(p) - 0.08, p], [0, boomY(p) - 0.2, p], 0.02, 0.045, 8); }
});
export function boomRail(k: Kit) {
  k.part('boom rail', () => k.girder('steel', 0x6d777b, [BOOM.from - 0.8, BOOM.rail, BOOM.z], [BOOM.to + 0.8, BOOM.rail, BOOM.z], 0.2, 0.16));
  // Held by the glass bars of the vault: a lamp and a rail hang the same way.
  k.part('pendant', () => { for (const x of [BOOM.from - 0.5, middle, BOOM.to + 0.5]) k.rod('steel', 0x59636a, [x, BOOM.rail + 0.1, BOOM.z], [x, archOver(BOOM.z) - 0.06, BOOM.z], 0.03, 0.03, 8); });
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
    mast.position.y = TOWER.base;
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
    heard.motor('boom', 'slide', [x, boomY(-9.4), -9.4], heard.speed('boom', x), 0.42, 0.3);
    const spin = clock * 2.1, roll = clock * 0.62;
    for (const s of stirs) s.rotation.y = spin;
    heard.motor('stirrers', 'room/stir', [(MIXERS[0].x + MIXERS[1].x) / 2, 4.3, MIXERS[0].z], heard.speed('stirrers', spin), 2.1, 0.16);
    drum.rotation.x = -roll;
    heard.motor('drum', 'room/wash', [drum.position.x, DRUM.y, DRUM.z], heard.speed('drum', roll), 0.62, 0.34);
    const h = headAt(clock);
    heads.forEach(({ x: at, mast, head }, i) => {
      mast.position.x = head.position.x = at - reach + 2 * reach * h.x;
      head.position.y = TOWER.base + TOWER.low + 0.42 + (TOWER.shelves - 1) * TOWER.rise * h.y;
      heard.motor('head-' + i, 'tray', [mast.position.x, head.position.y, TOWER.head], heard.speed('head-' + i, head.position.x + head.position.y), 0.6, 0.26);
    });
    const steps = beatAt(clock).steps;
    crates.position.x = shiftOf(steps) * CRATE.pitch;
    heard.motor('dispatch', 'belt', [(from + to) / 2, 0.8, -8.4], heard.speed('dispatch', steps * CRATE.pitch), 1.2, 0.3);
    if (now > 0 && runs) heard.voice({ id: 'rain', clip: 'room/leaves', at: [x, rowAt(1).rim, -9.8], power: 0.42 * Math.sqrt(now) });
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
