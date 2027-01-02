/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
import * as T from 'three';
import { paint as C } from '../atelier';
import { lowHouse } from './houses';
import type { Kit } from './kit';
import { hue, lamp } from './machines';
import { CABIN, coversAt, COLUMN_A, COLUMN_B, lampsAt, refineryRoom, ROOF_FAN, ROSTER, UNIT } from './refineryPlan';

/** The apron is continuous under the line and reaches the lip of the section. */
export function apron(k: Kit, level: number, on: number) {
  const { length: L, depth: D } = refineryRoom(level);
  k.part('Floor', () => {
    k.box('floor', 0x686967, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 });
    for (const x of [0.24, L - 0.24]) for (const z of [-1.22, -D + 1.22]) {
      k.box('machine', C.carbon, [x, 0.055, z], [0.4, 0.11, 1.5]);
      lamp(k, level === 3 ? 0x9a5cff : C.blue, on * 2.4, [x, 0.12, z], [0.16, 0.026, 1.23]);
    }
    for (let x = 1.5; x < L - 1; x += 3.2) {
      // Drain slots beside the walk, flush with the apron.
      k.box('steel', C.carbon, [x, 0.003, -1.18], [1.32, 0.006, 0.22], { bevel: 0 });
      for (let j = -5; j <= 5; j++) k.box('steel', C.steel, [x + 0.11 * j, 0.007, -1.18], [0.06, 0.004, 0.21], { bevel: 0 });
    }
  });
}

/** Cut the near wall under the roof, with the workbench, duty board and desk inside.
 * The upper block, windows, blue cap, fan and mast keep the map proportions. */
export function cabin(k: Kit, on: number) {
  const { from, back, over } = CABIN, x = from + 0.14 * UNIT, z = back + 0.1 * UNIT;
  lowHouse(k, CABIN, { wall: C.slate, roof: C.pearl, frame: C.frost, dark: C.carbon, trim: C.brass, light: C.amber, on }, [
    { x0: from + 0.46, x1: from + 2.13, y0: 1.2, y1: 2.83 },
    { x0: from + 5.36, x1: from + 8.52, y0: 1.18, y1: 2.83 },
  ], ['glass', 'open']);
  k.part('roof block', () => {
    const wide = 0.2 * UNIT, deep = 0.14 * UNIT, top = over + 0.07 * UNIT;
    k.box('panel', C.pearl, [x, (top + over) / 2, z], [wide, top - over, deep]);
    k.box('paint', C.cobalt, [x, top + 0.006 * UNIT, z], [0.22 * UNIT, 0.012 * UNIT, 0.16 * UNIT]);
    lamp(k, C.ochre, 1.4 * on, [x, over + 0.04 * UNIT, z + deep / 2 + 0.046], [0.16 * UNIT, 0.026 * UNIT, 0.096]);
    for (const s of [-1, 1]) lamp(k, C.ochre, on, [x + s * (wide / 2 + 0.046), over + 0.04 * UNIT, z], [0.096, 0.026 * UNIT, 0.1 * UNIT]);
    for (let i = -4; i <= 4; i++) k.box('steel', C.slate, [x + i * 0.48, over + 0.04 * UNIT, z + deep / 2 + 0.1], [0.04, 0.027 * UNIT, 0.026], { bevel: 0 });
    k.rod('steel', C.frost, [x - 0.07 * UNIT, top, z - 1.2], [x - 0.07 * UNIT, over + 0.17 * UNIT, z - 1.2], 0.096, 0.048, 12);
    const f = ROOF_FAN;
    k.box('machine', C.steel, [f.x, over + 0.48, f.z], [2.16, 0.96, 2.16]);
    k.rod('machine', C.joint, [f.x, over + 0.96, f.z], [f.x, f.y - 0.155, f.z], 0.77, 0.77, 20);
  });
}

/** Separate roofs above the feed, bath, filling and pump posts. The glass ends at
 * the working lane. Its cantilevers leave the sight lines to the stocks open. */
export function shelters(k: Kit, level: number, on: number) {
  for (const { from, to, front, back, under, over, posts } of coversAt(level)) k.part('cover', () => {
    const x = (from + to) / 2, z = (front + back) / 2, deep = front - back;
    k.box('glass', 0x8baab4, [x, over - 0.023, z], [to - from, 0.046, deep], { bevel: 0 });
    for (const at of [front - 0.04, back + 0.04]) {
      k.box('machine', C.slate, [x, (over + under) / 2, at], [to - from, over - under, 0.08], { bevel: 0.014 });
      k.box('steel', C.brass, [x, under + 0.035, at + 0.04], [to - from, 0.032, 0.021], { bevel: 0 });
    }
    for (const at of posts) {
      const foot = back + 0.105;
      k.girder('machine', C.carbon, [at, 0, foot], [at, under, foot], 0.14, 0.14);
      k.girder('steel', C.slate, [at, under + 0.06, back], [at, under + 0.06, front], 0.12, 0.12);
      k.rod('steel', C.brass, [at, under - 0.72, foot], [at, under, foot + 2.15], 0.041, 0.041, 9);
    }
    for (let i = 0, n = Math.ceil((to - from) / 2.85); i < n; i++) {
      const cx = from + (i + 0.5) * (to - from) / n;
      k.box('steel', C.frost, [cx, over - 0.048, z], [0.052, 0.058, deep], { bevel: 0 });
      lamp(k, C.amber, 3.4 * on, [cx, under + 0.064, z + 0.1], [1.32, 0.047, 0.12]);
    }
  });
}

/** A brass tag for each person shown on duty, on the frame below the roster screen. */
export function tags(k: Kit, count: number) {
  const { x, z } = ROSTER;
  k.part('duty board', () => {
    k.box('machine', C.carbon, [x, 0.6, z + 0.13], [1.04, 0.71, 0.06]);
    for (let i = 0; i < count; i++) {
      const cx = x + (i % 6 - 2.5) * 0.157, cy = 0.84 - Math.floor(i / 6) * 0.162;
      k.box('steel', C.brass, [cx, cy, z + 0.177], [0.114, 0.13, 0.032], { bevel: 0.006 });
      k.box('panel', C.pearl, [cx, cy - 0.015, z + 0.198], [0.082, 0.067, 0.01], { bevel: 0 });
      k.rod('machine', C.joint, [cx, cy + 0.042, z + 0.175], [cx, cy + 0.042, z + 0.21], 0.012, 0.012, 7);
    }
    for (const s of [-1, 1]) k.rod('rubber', C.joint, [x + s * 0.41, 0.067, z], [x + s * 0.49, 0.067, z], 0.067, 0.067, 10);
  });
}

/** Each duty light hangs from a roof or from a post of its own gallery. */
export function dutyLights(k: Kit, level: number) {
  for (const [name, l] of Object.entries(lampsAt(level))) k.part('pendant', () => {
    const { x, z, floor } = l, y = floor + l.y;
    if (floor) {
      const c = name === 'wing' ? COLUMN_B : COLUMN_A;
      const edge = name === 'upper' ? [c.x - 1.86, c.z + 1.47] : name === 'deck' ? [c.x - 0.31, c.z - 2.29] : [c.x - 1.52, c.z - 1.3];
      const px = edge[0]!, pz = edge[1]!;
      k.rod('machine', C.slate, [px, floor, pz], [px, y + 0.27, pz], 0.052, 0.04, 9);
      k.rod('steel', C.brass, [px, y + 0.27, pz], [x, y + 0.27, z], 0.036, 0.036, 9);
    }
    const top = floor ? y + 0.27 : name === 'cabin' ? CABIN.under : coversAt(level).find((c) => x >= c.from && x <= c.to)!.under;
    k.rod('machine', C.slate, [x, y + 0.13, z], [x, top, z], 0.049, 0.04, 9);
    k.rod('paint', hue.hazard, [x, y - 0.05, z], [x, y + 0.17, z], 0.32, 0.11, 16, false);
    k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, y - 0.05, z], [x, y - 0.026, z], 0.28, 0.28, 16);
  });
}
