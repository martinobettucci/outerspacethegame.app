/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
import * as T from 'three';
import { tone } from './fuelcellLooks';
import { COIL, DECK, deckEnd, gateOf, HOUSE, plantRoom, STAIRS, tall } from './fuelcellPlan';
import { lowHouse } from './houses';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { sideOf } from './openAir';
import { flangeOf } from './waterLine';

const both = [-1, 1] as const;
const BAY = 11.6, FRONT = -1.88, BACK = -12.65, EAVES = 6.46, AWNING = DECK.y + 3.46;
const ROOF = { from: HOUSE.x - 3.15, to: HOUSE.x + 3.15, front: HOUSE.z + 3.75, back: HOUSE.z - 3.75 };
const BALL = { x: 42.54, z: -9.32, y: tall(0.19), r: 2.1 };

/** The front of a cut is open to the eye. Drops in front of it stop at the
 * eaves too. The stair projects beyond the cut, with a hood on its landing. */
export function roofOver(x: number, z: number, level: number) {
  if (x < 0 || x > deckEnd(level)) return null;
  let y = z >= BACK ? DECK.y : 0;
  if (x < BAY && z >= BACK) y = EAVES;
  if (x >= DECK.from && z >= DECK.far - 0.6) y = AWNING;
  if (x >= ROOF.from && x <= ROOF.to && z >= ROOF.back && z <= ROOF.front) y = level > 1 ? tall(0.45) : tall(0.32);
  if (level > 2 && Math.hypot(x - COIL.x, z - COIL.z) <= 4.1) y = Math.max(y, tall(0.15));
  if (Math.hypot(x - BALL.x, z - BALL.z) < BALL.r) y = BALL.y + Math.sqrt(BALL.r ** 2 - (x - BALL.x) ** 2 - (z - BALL.z) ** 2);
  return y || null;
}

/** A square cut under the saw and the press, then a lower roof under the
 * three banks. All the services are on the far wall, clear of the lane. */
export function cut(k: Kit, level: number, on: number) {
  const room = plantRoom(level), { length: L, depth: D } = room, end = deckEnd(level), gate = gateOf(level);
  k.part('Floor', () => k.box('floor', 0x585f66, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.6, -1.72], [L + sideOf(room) * 2, 2.96, 0.06], { bevel: 0 }));
  k.part('cut', () => {
    const slab = (a: number, b: number, top: number, far: number, near: number) => {
      const w = b - a, x = (a + b) / 2;
      k.box('machine', tone.slate, [x, top - 0.14, (far + near) / 2], [w, 0.28, near - far], { bevel: 0.025 });
      k.box('steel', tone.carbon, [x, top - 0.21, near + 0.04], [w, 0.36, 0.085]);
      k.box('steel', tone.frost, [x, top - 0.065, near + 0.09], [w, 0.075, 0.02], { bevel: 0 });
      for (let p = a + 1; p < b - 0.65; p += 2.9) {
        k.box('steel', tone.joint, [p, top - 0.19, near + 0.09], [0.08, 0.32, 0.04]);
        lamp(k, hue.warm, on * 2.4, [p, top - 0.39, near - 0.18], [0.86, 0.032, 0.11]);
      }
    };
    const wall = (a: number, b: number, top: number) => {
      k.box('paint', tone.carbon, [(a + b) / 2, top / 2, BACK + 0.13], [b - a, top, 0.26]);
      for (let x = a + 0.38; x < b; x += 2.85) {
        k.girder('paint', tone.slate, [x, 0, BACK + 0.41], [x, top - 0.2, BACK + 0.41], 0.19, 0.31);
        lamp(k, hue.warm, on * 2.2, [x, top - 0.86, BACK + 0.59], [0.66, 0.055, 0.09]);
      }
      for (const y of [0.41, 2.95]) k.rod('steel', tone.brass, [a, y, BACK + 0.54], [b, y, BACK + 0.54], 0.064, 0.064, 12);
    };
    slab(0, BAY, EAVES, BACK, FRONT); slab(BAY, end, DECK.y, BACK, FRONT);
    k.box('paint', tone.slate, [BAY - 0.07, (EAVES + DECK.y) / 2, (FRONT + BACK) / 2], [0.14, EAVES - DECK.y, FRONT - BACK]);
    wall(0, BAY, EAVES); wall(BAY, gate.x - gate.width / 2, DECK.y); wall(gate.x + gate.width / 2, end, DECK.y);
    for (const [x, top] of [[0.08, EAVES], [end - 0.08, DECK.y]] as const) {
      k.box('machine', tone.slate, [x, top / 2, (BACK + FRONT) / 2], [0.16, top, FRONT - BACK]);
      k.box('panel', tone.pearl, [x, top / 2, FRONT], [0.19, top, 0.24]);
    }
    // Behind the cut the rear hall and the coil have their own solid footing.
    k.box('concrete', tone.casing, [21.72, DECK.y / 2, (BACK - 25.3) / 2], [20.4, DECK.y, BACK + 25.3]);
    if (level > 2) k.rod('concrete', tone.slate, [COIL.x, 0, COIL.z], [COIL.x, DECK.y, COIL.z], 4.16, 4.06, 36);
    for (const d of both) {
      const x = gate.x + d * (gate.width / 2 + 0.08);
      k.box('machine', tone.joint, [x, gate.height / 2, BACK + 0.29], [0.2, gate.height, 0.29]);
      for (let i = 0; i < 6; i++) k.box('paint', hue.hazard, [x, 0.27 + i * 0.46, BACK + 0.45], [0.19, 0.22, 0.04]);
    }
    k.box('steel', tone.frost, [gate.x, gate.height, BACK + 0.22], [gate.width + 0.6, 0.36, 0.36]);
    if (!on) k.ribs('steel', 0x59666a, [gate.x, gate.height / 2, BACK + 0.1], gate.width, gate.height, 0.24, 0.075);
  });
}

/** The control house at the stair head and the pearl sphere on its right.
 * Front cut through the instruments. The amber panes remain in the back wall. */
export function house(k: Kit, level: number, on: number) {
  const { x, z, width, depth } = HOUSE, { y } = DECK, face = z + depth / 2;
  k.at([0, y, 0], 0, () => {
    lowHouse(k, { from: x - width / 2, to: x + width / 2, back: z - depth / 2, front: face, under: 6, over: 6.6, wall: 0.22 },
      { wall: tone.carbon, frame: tone.slate, roof: tone.pearl, dark: tone.joint, trim: tone.brass, light: hue.warm, on }, [], ['glass', 'glass']);
    k.part('control house', () => {
      k.box('panel', tone.pearl, [x, 1.65, z - 2.91], [4.8, 2.7, 0.54]);
      k.box('panel', tone.joint, [x, 1.35, z - 2.69], [1.5, 2.4, 0.18]);
      lamp(k, hue.cool, 3 * on, [x, 2.76, z - 2.68], [1.2, 0.18, 0.12]);
      k.box('paint', tone.pane, [x, 4.35, z - 3.04], [4.5, 1.5, 0.24]);
      for (const d of both) {
        lamp(k, hue.warm, 2.3 * on, [x + d * 1.05, 4.35, z - 2.9], [1.2, 1.02, 0.12]);
        k.box('panel', tone.pearl, [x + d * 2.33, 1.65, z], [0.53, 2.7, 6]);
        for (const a of [-1.8, 0, 1.8]) lamp(k, hue.warm, 2 * on, [x + d * 2.48, 4.35, z + a], [0.12, 1.02, 1.05]);
      }
      for (const d of [-1.7, 0, 1.7]) {
        k.box('machine', tone.casing, [x + d, 0.56, face - 0.54], [1.5, 1.12, 0.94]);
        k.box('paint', tone.joint, [x + d, 1.52, face - 0.56], [1.34, 0.82, 0.16]);
        lamp(k, hue.cool, on, [x + d, 1.52, face - 0.46], [1.17, 0.65, 0.05]);
        for (const b of both) lamp(k, hue.warm, on * 3, [x + d + b * 0.48, 1.12, face - 0.26], [0.12, 0.045, 0.05]);
      }
    });
  });
  if (level === 1) k.rod('steel', tone.frost, [x, HOUSE.top, z], [x, tall(0.32), z], 1.5, 1.32, 24);
  if (level > 1) k.part('circuit storey', () => {
    k.box('machine', tone.carbon, [x, tall(0.355), z], [5.1, 3.3, 6.3], { bevel: 0.06 });
    k.box('panel', tone.pearl, [x, tall(0.42), z], [5.85, 0.6, 7.05], { bevel: 0.05 });
    k.box('paint', tone.pane, [x, tall(0.355), z + 3.17], [4.5, 2.4, 0.24]);
    k.box('panel', tone.mint, [x, tall(0.433), z], [4.2, 0.18, 5.1]);
    [5.1, 3.3, 4.5].forEach((w, i) => {
      const at = tall(0.33 + i * 0.025);
      lamp(k, hue.warm, on * 2.7, [x, at, z + 3.32], [w * 0.8, 0.21, 0.12]);
      for (const d of both) lamp(k, hue.warm, on * 2.7, [x + d * 2.55, at, z], [0.12, 0.21, w]);
      k.box('steel', tone.brass, [x + (i - 1) * 1.2, tall(0.437), z], [0.18, 0.12, 4.5]);
    });
    for (const a of both) for (const b of both) k.box('machine', tone.joint, [x + a * 0.9, tall(0.443), z + b * 1.35], [1.05, 0.42, 1.2]);
  });
  k.part('accumulator', () => {
    const { x, y, z, r } = BALL;
    k.rod('machine', tone.carbon, [x, tall(0.08), z], [x, tall(0.14), z], 1.65, 1.35, 22);
    k.add('panel', tone.pearl, new T.SphereGeometry(r, 36, 24).translate(x, y, z));
    k.rod('steel', tone.brass, [x, y - 0.18, z], [x, y + 0.18, z], 2.16, 2.16, 36);
    for (const d of both) k.rod('steel', d > 0 ? tone.brass : tone.frost, [HOUSE.x + 2.86, DECK.y + 0.55, z + d * 0.35], [x, DECK.y + 0.55, z + d * 0.35], 0.17, 0.17, 14);
  });
}

/** A grated stair, landing and covered gauge walk. The treads and the
 * walker's foot placements use the same origin, count, rise and run. */
export function gallery(k: Kit, level: number, on: number) {
  const { x, z, count, run, rise } = STAIRS, { y, from, near, far } = DECK, to = deckEnd(level);
  const mid = (from + to) / 2, length = to - from, yellow = hue.hazard, side = 0.725;
  k.part('flight', () => {
    const guard = (a: V3, b: V3) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5);
      const at = (u: number, h: number): V3 => [a[0] + (b[0] - a[0]) * u, y + h, a[2] + (b[2] - a[2]) * u];
      for (const h of [0.51, 1]) k.rod('paint', yellow, at(0, h), at(1, h), 0.028, 0.028, 8);
      for (let i = 0; i <= n; i++) k.rod('paint', yellow, at(i / n, 0), at(i / n, 1), 0.024, 0.024, 8);
    };
    const lip = z + side + 0.05, sill = FRONT + 0.105, end = from + 2.08;
    k.box('steel', tone.casing, [(from + end) / 2, y - 0.12, (lip + sill) / 2], [end - from, 0.24, lip - sill], { bevel: 0.008 });
    guard([from, y, lip], [end, y, lip]); guard([end, y, lip], [end, y, near]);
    guard([end, y, near], [to - 0.05, y, near]); guard([to - 0.05, y, near], [to - 0.05, y, far]);
    guard([from, y, near], [from, y, far]);
    for (let i = 0; i < count; i++) {
      const p = x + (i + 0.5) * run, h = (i + 1) * rise;
      k.box('steel', i % 2 ? 0x7d848a : 0x59666e, [p, h - 0.02, z], [run + 0.015, 0.04, side * 2], { bevel: 0.006 });
      if (i % 4 === 2) lamp(k, hue.warm, 1.7 * on, [p, h - 0.032, z + side + 0.011], [0.17, 0.024, 0.018]);
    }
    for (const s of both) {
      const p = z + s * (side - 0.03), q = z + s * (side + 0.05);
      k.girder('paint', tone.carbon, [x + 0.1, 0.094, p], [from, y - 0.08, p], 0.23, 0.085);
      for (let i = 0; i < count; i += 4) {
        const a = x + (i + 0.5) * run, h = (i + 1) * rise;
        k.rod('steel', tone.frost, [a, h - 0.12, q], [a, h + 1, q], 0.026, 0.026, 8);
      }
      for (const h of [0.5, 1]) k.rod('paint', yellow, [x + 0.5 * run, rise + h, q], [from, y + h, q], 0.033, 0.033, 9);
      k.rod('paint', tone.slate, [x + 10 * run, 0, p], [x + 10 * run, 10 * rise - 0.1, p], 0.065);
    }
  });
  k.part('gauge walk', () => {
    k.box('panel', tone.slate, [mid, AWNING - 0.09, (near + far) / 2], [length, 0.18, near - far + 1.2]);
    k.box('steel', tone.brass, [mid, AWNING - 0.12, near + 0.62], [length, 0.12, 0.046]);
    k.box('panel', tone.slate, [from + 1.04, AWNING - 0.09, -0.78], [2.08, 0.18, 1.42]);
    for (let p = from + 0.16; p < to; p += 2.8) {
      k.box('paint', tone.carbon, [p, (AWNING + y) / 2, far - 0.45], [0.14, AWNING - y, 0.16]);
      lamp(k, hue.warm, on * 2, [p + 0.51, AWNING - 0.2, near - 0.2], [0.82, 0.04, 0.11]);
    }
    for (const [h, c] of [[1.3, tone.brass], [0.72, tone.frost]] as const) {
      k.rod('paint', c, [from + 0.08, y + h, far], [to - 0.25, y + h, far], 0.1, 0.1, 14);
      for (let p = from + 2; p < to - 0.5; p += 3.1) flangeOf(k, [p, y + h, far], [1, 0, 0], 0.16);
    }
    const dial = (a: number, base: number, b: number) => {
      k.rod('steel', tone.frost, [a, base + 1.36, b], [a, base + 1.54, b], 0.034);
      k.rod('machine', hue.dark, [a, base + 1.62, b], [a, base + 1.62, b + 0.12], 0.19, 0.19, 20);
      k.rod('panel', 0xefe9d4, [a, base + 1.62, b + 0.12], [a, base + 1.62, b + 0.14], 0.16, 0.16, 20);
      k.box('paint', 0xc8381c, [a + 0.032, base + 1.66, b + 0.15], [0.021, 0.13, 0.009], { rot: [0, 0, -0.6], bevel: 0 });
    };
    for (let p = from + 1.25; p < to - 0.4; p += 1.93) dial(p, y, far);
    k.box('paint', tone.slate, [23.76, 0.7, -3.86], [0.8, 1.4, 0.4]);
    k.rod('steel', tone.brass, [23.76, 0.34, -3.86], [23.76, 0.34, -7.135], 0.07);
    dial(23.76, 0, -3.86);
  });
}
