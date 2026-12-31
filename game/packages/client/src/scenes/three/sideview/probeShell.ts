/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
import * as T from 'three';
import { lowHouse, type Pane } from './houses';
import type { Kit, V3 } from './kit';
import { lamp } from './machines';
import { SIDE } from './openAir';
import { BOOSTER, CONTROL, COOLER, CRADLE, CRANE, GALLERY, HOUSE, MAST, PAD, probeRoom, RAMP, SECOND, SPHERES, STAIRS, storeHouse, tall, TOWER, TRACK, UNIT } from './probePlan';
import { levelOf } from './sidePlan';
import { shine, tone } from './workshopLooks';

const RED = 0xff3a2a, SLATE = 0x47535e, FROST = 0xa5abb2, STEEL = 0x68737d, JOINT = 0x1d1f22;
/** The lamps at the corners of the building, by level, as on the colony. */
const CORNER = [tone.ice, 0x6fd8d0, 0x9a5cff] as const;

/** The deck under everything, its rail on the side of the land, the lamps of its corners, and the closed underside. */
export function deck(k: Kit, level: number, on: number) {
  const { length: L, depth: D } = probeRoom(level), z = -D + 0.14, corner = CORNER[levelOf(level) - 1]!;
  k.part('deck rail', () => {
    k.box('machine', tone.carbon, [L / 2, 0.13, z], [L - 0.1, 0.26, 0.16], { bevel: 0.02 });
    for (let i = 0, n = Math.round(L / 1.9); i <= n; i++) k.rod('steel', tone.brass, [0.12 + (i * (L - 0.24)) / n, 0.2, z], [0.12 + (i * (L - 0.24)) / n, 1.06, z], 0.024, 0.024, 8);
    for (const y of [0.62, 1.06]) k.rod('steel', tone.brass, [0.1, y, z], [L - 0.1, y, z], y > 1 ? 0.032 : 0.02, y > 1 ? 0.032 : 0.02, 8);
  });
  for (const [i, x] of [0.5, 13.6, 26.2, L - 0.6].entries()) k.part('corner lamp ' + (i + 1), () => {
    k.box('machine', tone.carbon, [x, 0.75, z + 0.24], [0.26, 1.5, 0.22], { bevel: 0.03 }); k.box('panel', SLATE, [x, 1.54, z + 0.24], [1.1, 0.1, 0.26], { bevel: 0.02 });
    lamp(k, corner, 4.2 * on, [x, 1.66, z + 0.24], [0.96, 0.12, 0.14]);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

const look = (on: number) => ({ wall: 0x8d8a82, frame: tone.pearl, roof: tone.carbon, dark: tone.carbon, trim: tone.brass, light: tone.amber, on });
const pane = (x0: number, x1: number): Pane => ({ x0, x1, y0: 1.75, y1: 3.15 });
/** The control house with its cupola, its antenna and, from the second level, its spheres of frost. The store house. */
export function houses(k: Kit, level: number, on: number) {
  const n = levelOf(level), store = storeHouse(level);
  lowHouse(k, { ...HOUSE, ...CONTROL }, look(on), [pane(1, 4.9), pane(9.4, 12.2)], ['wall', 'open']);
  lowHouse(k, { ...HOUSE, ...store }, look(on), [pane(37.9, 39.9), ...(n > 1 ? [pane(43.6, 48.8)] : []), ...(n > 2 ? [pane(53.6, 57.2)] : [])], ['open', 'wall']);
  k.part('house', () => {
    // As on the colony: a glass case under a pearl lid, and the antenna with its red light.
    const y = CONTROL.over, x = 4.2, z = -5.2, w = 0.1 * UNIT, h = 0.035 * UNIT, d = 0.07 * UNIT;
    k.box('machine', tone.carbon, [x, y + 0.05, z], [w + 0.4, 0.12, d + 0.4], { bevel: 0.02 }); k.box('glass', 0xbfe6f0, [x, y + 0.1 + h / 2, z], [w, h, d], { bevel: 0 }); lamp(k, tone.amber, 0.25 + 1.2 * on, [x, y + 0.24, z], [w - 0.3, 0.16, d - 0.3]);
    for (const s of [-1, 1]) for (const f of [-1, 1]) k.box('steel', tone.brass, [x + (s * w) / 2, y + 0.1 + h / 2, z + (f * d) / 2], [0.06, h, 0.06], { bevel: 0.01 });
    k.box('panel', tone.pearl, [x, y + 0.1 + h + 0.06, z], [0.112 * UNIT, 0.12, 0.082 * UNIT], { bevel: 0.03 });
    const high = y + tall(0.303) - tall(0.16); k.box('machine', tone.carbon, [1.1, y + 0.08, -4.8], [0.4, 0.18, 0.4], { bevel: 0.02 }); k.rod('steel', STEEL, [1.1, y + 0.1, -4.8], [1.1, high, -4.8], 0.06, 0.025, 10); k.rod('beacon', shine(RED, 3), [1.1, high, -4.8], [1.1, high + 0.14, -4.8], 0.08, 0.06, 12);
    k.box('panel', FROST, [6.7, y + 0.3, -5.4], [1.5, 0.62, 1.1], { bevel: 0.03 }); for (let i = 0; i < 6; i++) k.box('shade', 0x101418, [6.7, y + 0.1 + i * 0.08, -4.845], [1.2, 0.035, 0.02], { bevel: 0 });
    k.box('panel', FROST, [37.6, store.over + 0.34, -5.6], [2, 0.7, 1.4], { bevel: 0.03 }); for (let i = 0; i < 6; i++) k.box('shade', 0x101418, [37.6, store.over + 0.12 + i * 0.09, -4.895], [1.7, 0.04, 0.02], { bevel: 0 });
  });
  if (n > 1) k.part('frost spheres', () => {
    const { x: X, z, radius: r } = SPHERES, y = CONTROL.over, mid = y + 0.28 + r;
    for (const x of X) {
      k.rod('machine', tone.carbon, [x, y, z], [x, y + 0.36, z], 0.032 * UNIT, 0.026 * UNIT, 28); k.add('panel', 0xdfeaee, new T.SphereGeometry(r, 36, 24).translate(x, mid, z)); k.add('steel', tone.brass, new T.TorusGeometry(r + 0.01, 0.045, 8, 44).rotateX(Math.PI / 2).translate(x, mid, z));
      k.rod('steel', 0x8a9498, [x, mid + r - 0.04, z], [x, mid + r + 0.24, z], 0.07, 0.07, 14);
    }
    // Their main goes over to the tower.
    k.hose('paint', tone.brass, [[X[0], mid + r + 0.2, z], [X[0] + 0.5, mid + r + 0.32, z], [X[1], mid + r + 0.3, z], [12, mid + r + 0.24, z - 1.4], [12.7, mid + r + 0.12, TOWER.z + 0.75], [TOWER.x - TOWER.half - 0.26, mid + r + 0.1, TOWER.z + 0.7]], 0.075, 40, 10); k.rod('steel', 0x8a9498, [TOWER.x - TOWER.half - 0.3, mid + r + 0.1, TOWER.z + 0.7], [TOWER.x - TOWER.half - 0.175, mid + r + 0.1, TOWER.z + 0.7], 0.11, 0.11, 16);
  });
}

/** A booster of the model: joint, pearl barrel, three bands, four ribs. `bare`: only its ribs. */
function booster(k: Kit, { x, z, r, from, top, bare }: { x: number; z: number; r: number; from: number; top: number; bare: boolean }) {
  const band = (y: number, c: number) => k.rod('steel', c, [x, y, z], [x, y + 0.18, z], r + 0.045, r + 0.045, 44), low = from + 0.4;
  k.rod('machine', JOINT, [x, PAD.top, z], [x, low, z], r * 0.72, r * 0.42, 30);
  if (bare) {
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; k.rod('steel', 0x9aa3a6, [x + Math.cos(a) * r, low, z + Math.sin(a) * r], [x + Math.cos(a) * r, top, z + Math.sin(a) * r], 0.035, 0.035, 8); }
    for (let i = 0; i <= 5; i++) k.add('steel', tone.brass, new T.TorusGeometry(r, 0.04, 8, 40).rotateX(Math.PI / 2).translate(x, low + ((top - low) * i) / 5, z));
    return;
  }
  k.rod('panel', tone.pearl, [x, low, z], [x, top, z], r, r, 48);
  band(low + 0.12, tone.brass); band((low + top) / 2, tone.carbon); band(top - 0.24, tone.brass);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; k.rod('steel', FROST, [x + Math.cos(a) * r, low + 0.3, z + Math.sin(a) * r], [x + Math.cos(a) * r, top - 0.3, z + Math.sin(a) * r], 0.05, 0.05, 8); }
}

/** The round table on its two stairs, its boosters, the trench under it, the rails and the kerb of the ramp lamps. */
export function pad(k: Kit, level: number, { bare, on }: { bare: boolean; on: number }) {
  const { x, z, radius: r, top } = PAD;
  k.part('launch pad', () => {
    k.rod('concrete', 0x8b8780, [x, 0, z], [x, top - 0.22, z], r - 0.12, r - 0.12, 64); k.rod('machine', tone.carbon, [x, top - 0.22, z], [x, top - 0.1, z], r, r, 64); k.rod('concrete', FROST, [x, top - 0.1, z], [x, top, z], r - 0.02, r - 0.1, 64);
    k.add('steel', tone.brass, new T.TorusGeometry(0.078 * UNIT, 0.05, 8, 64).rotateX(Math.PI / 2).translate(x, top, z)); k.rod('shade', 0x0b0d0f, [x, top, z], [x, top + 0.02, z], 0.07 * UNIT, 0.07 * UNIT, 44);
    // Hold-down clamps lean on the foot of the booster.
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, at = (q: number, y: number): V3 => [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; k.box('machine', tone.carbon, at(0.088 * UNIT, top + 0.28), [0.45, 0.6, 0.36], { rot: [0, -a, 0], bevel: 0.03 }); k.rod('paint', tone.ochre, at(0.098 * UNIT, top + 0.56), at(BOOSTER.radius + 0.07, tall(0.228)), 0.09, 0.07, 12); }
    // Lit panels under the rim, seen between the stairs.
    for (const d of [-0.32, 0, 0.32]) { const s = Math.sin(d), c = Math.cos(d); lamp(k, tone.amber, 0.2 + 2.4 * on, [x + s * (r - 0.1), 0.42, z + c * (r - 0.1)], [0.5, 0.16, 0.05]); }
    for (const turn of STAIRS.turns) k.at([x, 0, z], turn, (a) => stairs(a, on));
    booster(k, { x, z, r: BOOSTER.radius, from: BOOSTER.from, top: BOOSTER.top, bare });
    k.rod('machine', tone.carbon, [x, BOOSTER.top, z], [x, BOOSTER.top + 0.16, z], BOOSTER.radius, BOOSTER.radius * 0.94, 44);
    if (levelOf(level) > 1) {
      const { nose } = SECOND; booster(k, { x: SECOND.x, z: SECOND.z, r: SECOND.radius, from: SECOND.from, top: nose, bare: false });
      k.rod('panel', tone.pearl, [SECOND.x, nose, SECOND.z], [SECOND.x, SECOND.top, SECOND.z], SECOND.radius, 0.12, 40); k.rod('steel', tone.brass, [SECOND.x, SECOND.top, SECOND.z], [SECOND.x, SECOND.top + 0.08, SECOND.z], 0.12, 0.05, 18);
    }
  });
  trench(k, on);
  k.part('pad rails', () => {
    const { from, to, z: mid, gauge } = TRACK;
    for (const s of [-1, 1]) { k.box('steel', 0x8a9498, [(from + to) / 2, 0.05, mid + s * gauge], [to - from, 0.1, 0.09], { bevel: 0.015 }); for (const e of [from + 0.1, to - 0.1]) k.box('paint', tone.ochre, [e, 0.16, mid + s * gauge], [0.18, 0.32, 0.2], { bevel: 0.03 }); }
    for (let t = from + 0.6; t < to; t += 1.1) k.box('machine', JOINT, [t, 0.015, mid], [0.22, 0.03, 2 * gauge + 0.4], { bevel: 0.005 });
  });
  k.part('pad trolley', () => trolley(k, on));
  k.part('ramp kerb', () => { k.box('concrete', 0x77746d, [RAMP.x, 0.17, RAMP.z - 0.14], [RAMP.wide + 1.3, 0.34, 0.15], { bevel: 0.03 }); k.box('steel', tone.brass, [RAMP.x, 0.345, RAMP.z - 0.14], [RAMP.wide + 1.2, 0.02, 0.1], { bevel: 0 }); });
}
/** One flight, from the rim of the table down along +z of its own frame. */
function stairs(a: Kit, on: number) {
  const { from, count, run, half } = STAIRS, rise = PAD.top / count, end = from + (count - 1) * run;
  for (let i = 1; i < count; i++) { const z = from + (i - 0.5) * run, y = PAD.top - i * rise; a.box('concrete', 0x9a968c, [0, y / 2, z], [2 * half - 0.1, y, run], { bevel: 0.01 }); a.box('steel', tone.brass, [0, y - 0.015, z + run / 2 - 0.02], [2 * half - 0.12, 0.03, 0.05], { bevel: 0 }); }
  for (const s of [-1, 1]) {
    const x = s * half, top: V3 = [x, PAD.top, from + 0.1], low: V3 = [x, 0.14, end + 0.05];
    a.rod('machine', tone.carbon, top, low, 0.08, 0.08, 6);
    for (const [y, r] of [[0.96, 0.032], [0.5, 0.02]] as const) a.rod('steel', tone.brass, [x, PAD.top + y, from + 0.1], [x, y + 0.14, end + 0.05], r, r, 8);
    for (let i = 0; i <= 2; i++) { const t = i / 2, z = from + 0.1 + (end - from - 0.05) * t, y = PAD.top + (0.14 - PAD.top) * t; a.rod('steel', tone.brass, [x, y, z], [x, y + 0.96, z], 0.028, 0.028, 8); lamp(a, tone.amber, 0.2 + 3 * on, [x + s * 0.02, y + 0.12, z + 0.06], [0.12, 0.09, 0.12]); }
  }
}
/** The flame trench in the cut ground, right under the pad: its slanted walls, and the glow at its end. */
function trench(k: Kit, on: number) {
  const { x } = PAD, wide = 3.1, low = 1.05, top = -0.38, foot = -2.05, z = 0.17;
  k.part('flame trench', () => {
    const shape = (points: [number, number][], stuff: 'concrete' | 'shade' | 'lamp', ink: T.ColorRepresentation, deep: number, front: number) => k.add(stuff, ink as number, new T.ExtrudeGeometry(new T.Shape(points.map(([a, b]) => new T.Vector2(a, b))), { depth: deep, bevelEnabled: false }).translate(0, 0, front - deep));
    shape([[x - wide - 0.7, top], [x - low - 0.75, foot - 0.32], [x + low + 0.75, foot - 0.32], [x + wide + 0.7, top]], 'concrete', 0x807c74, 0.1, z);
    shape([[x - wide, top], [x - low, foot], [x + low, foot], [x + wide, top]], 'shade', 0x15110e, 0.02, z + 0.02);
    // The deflector: a dark wedge that parts the flame, and the light left on it.
    shape([[x - 0.9, top], [x - 0.12, foot + 0.35], [x + 0.12, foot + 0.35], [x + 0.9, top]], 'concrete', 0x3a332d, 0.03, z + 0.05);
    for (const s of [-1, 1]) { lamp(k, tone.amber, 0.25 + 3 * on, [x + s * 0.55, foot + 0.08, z + 0.04], [0.7, 0.07, 0.03]); k.box('steel', tone.brass, [x + s * (wide + low) / 2, (top + foot) / 2, z + 0.03], [0.05, Math.hypot(wide - low, top - foot) * 0.92, 0.03], { rot: [0, 0, -s * Math.atan2(wide - low, top - foot)], bevel: 0 }); }
    k.box('steel', tone.ochre, [x, top + 0.02, z + 0.02], [2 * wide + 0.4, 0.05, 0.06], { bevel: 0.01 });
  });
}
/** It waits on its rails with its empty saddle: the probe that is ready already stands on the pad. */
function trolley(k: Kit, on: number) {
  const { cart: x, z, gauge } = TRACK;
  for (const s of [-1, 1]) for (const e of [-0.95, 0.95]) k.rod('machine', JOINT, [x + e, 0.3, z + s * gauge - 0.05], [x + e, 0.3, z + s * gauge + 0.05], 0.2, 0.2, 22);
  k.box('machine', tone.carbon, [x, 0.46, z], [2.9, 0.18, 1.06], { bevel: 0.04 }); k.box('panel', tone.pearl, [x, 0.6, z], [2.6, 0.1, 0.94], { bevel: 0.03 });
  for (const e of [-0.85, 0.85]) { k.box('paint', tone.ochre, [x + e, 0.74, z], [0.2, 0.2, 0.9], { bevel: 0.03 }); for (const s of [-1, 1]) k.box('paint', tone.ochre, [x + e, 0.94, z + s * 0.38], [0.2, 0.34, 0.12], { bevel: 0.03 }); k.box('rubber', JOINT, [x + e, 0.86, z], [0.22, 0.05, 0.6], { bevel: 0.01 }); }
  for (const e of [-1, 1]) { k.box('panel', FROST, [x + e * 1.36, 0.82, z + 0.2], [0.24, 0.42, 0.4], { bevel: 0.03 }); lamp(k, tone.amber, 0.2 + 2.4 * on, [x + e * 1.3, 0.47, z + 0.54], [0.18, 0.07, 0.02]); }
}

/** The ribbed tower of the model, its crane, the fixed rails of its two arms, and the two galleries. `lost`: the lower arm is broken. */
export function serviceTower(k: Kit, on: number, lost: boolean) {
  const { x, z, half: h, foot, base, top, arms, rails } = TOWER, face = 0.062 * UNIT, floor = (i: number) => tall(0.13 + i * 0.105);
  k.part('service tower', () => {
    k.box('concrete', 0x9c978c, [x, base / 2, z], [2 * foot, base, 2 * foot], { bevel: 0.05 }); k.box('machine', tone.carbon, [x, (base + top) / 2, z], [0.1 * UNIT, top - base, 0.1 * UNIT], { bevel: 0.02 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.girder('paint', SLATE, [x + a * face, base, z + b * face], [x + a * face, top, z + b * face], 0.2, 0.2);
    for (let i = 0; i < 7; i++) k.box(i % 3 ? 'machine' : 'steel', i % 3 ? SLATE : tone.brass, [x, floor(i), z], [2 * h, 0.21, 2 * h], { bevel: 0.03 });
    for (let i = 0; i < 6; i++) {
      const y = tall(0.1825 + i * 0.105), w = 0.098 * UNIT, tallness = 0.076 * UNIT, p = 0.06 * UNIT;
      if (i % 2) { k.box('panel', tone.pearl, [x, y, z + p], [w, tallness, 0.2], { bevel: 0.03 }); lamp(k, tone.amber, 0.25 + 2 * on, [x, y + 0.18, z + p + 0.105], [0.9, 0.24, 0.02]); k.rod('steel', STEEL, [x + p, y - 0.62, z - 0.75], [x + p, y + 0.62, z + 0.75], 0.07, 0.07, 8); }
      else { k.box('panel', tone.pearl, [x + p, y, z], [0.2, tallness, w], { bevel: 0.03 }); lamp(k, tone.amber, 0.25 + 2 * on, [x + p + 0.105, y + 0.18, z], [0.02, 0.24, 0.9]); k.rod('steel', STEEL, [x - 0.75, y - 0.62, z + p], [x + 0.75, y + 0.62, z + p], 0.07, 0.07, 8); }
    }
    // Mains climb the left side.
    for (const [s, c] of [[0, tone.brass], [0.24, tone.cobalt], [0.46, tone.mint]] as const) k.rod('paint', c, [x - h - 0.1, base, z + 0.7 - s], [x - h - 0.1, top - 0.4, z + 0.7 - s], 0.07, 0.07, 12);
    // Each arm is a pair of rails: its head slides between them.
    arms.forEach((y, i) => { const end = lost && !i ? x + h + 0.7 : rails; for (const s of [-1, 1]) k.box('machine', SLATE, [(x + h - 0.2 + end) / 2, y, z + s * 0.2], [end - x - h + 0.2, 0.2, 0.1], { bevel: 0.02 }); k.box('machine', tone.carbon, [x + h + 0.12, y - 0.2, z], [0.4, 0.24, 0.56], { bevel: 0.03 }); if (!lost || i) k.box('steel', tone.brass, [end - 0.06, y - 0.12, z], [0.1, 0.08, 0.5], { bevel: 0.01 }); });
    crane(k, on);
  });
  k.part('tower galleries', () => {
    const { from, to, back, front, floors, canopy } = GALLERY, mid = (from + to) / 2, wide = to - from, deep = front - back, c = (front + back) / 2;
    for (const [i, y] of [...floors, canopy].entries()) {
      k.box(i === 2 ? 'panel' : 'machine', i === 2 ? tone.pearl : SLATE, [mid, y - 0.08, c], [wide, 0.16, deep], { bevel: 0.02 }); k.box('steel', tone.ochre, [mid, y - 0.08, front + 0.012], [wide, 0.09, 0.03], { bevel: 0 });
      for (const s of [-1, 1]) k.rod('steel', STEEL, [mid + s * (wide / 2 - 0.12), y - 0.16, front - 0.25], [mid + s * (wide / 2 - 0.12), y - 1.05, back + 0.02], 0.06, 0.06, 8);
      lamp(k, tone.amber, 0.2 + 3 * on, [mid + 0.2, y - 0.185, c + 0.3], [0.7, 0.04, 0.12]);
      // The door that leads to the lift of the tower.
      const low = i ? floors[i - 1]! : 0; if (i) { k.box('machine', tone.carbon, [13.98, low + 1.02, back - 0.005], [0.96, 2.04, 0.08], { bevel: 0.02 }); lamp(k, tone.amber, 0.12 + 0.75 * on, [13.98, low + 1, back + 0.04], [0.74, 1.86, 0.02]); }
      if (i === 2) continue;
      for (const h of [0.55, 1.05]) { k.rod('steel', tone.brass, [from + 0.05, y + h, front - 0.05], [to - 0.05, y + h, front - 0.05], 0.028, 0.028, 8); for (const s of [from + 0.05, to - 0.05]) k.rod('steel', tone.brass, [s, y + h, back], [s, y + h, front - 0.05], 0.028, 0.028, 8); }
      for (let j = 1; j < 4; j++) k.rod('steel', tone.brass, [from + 0.05 + (j * (wide - 0.1)) / 4, y, front - 0.05], [from + 0.05 + (j * (wide - 0.1)) / 4, y + 1.05, front - 0.05], 0.024, 0.024, 8);
    }
    // The two front posts carry both floors and the roof.
    for (const s of [from + 0.05, to - 0.05]) k.box('paint', tone.carbon, [s, (floors[0] + canopy) / 2, front - 0.05], [0.1, canopy - floors[0], 0.1], { bevel: 0.015 });
  });
}
/** The segmented beam over the pad, on its turning head. */
function crane(k: Kit, on: number) {
  const { x, z } = TOWER, { y, from, to } = CRANE, c = (dx: number, h: number, s = 0): V3 => [x + dx * UNIT, tall(h), z + s * UNIT];
  k.rod('steel', tone.brass, c(0, 0.767), c(0, 0.803), 0.058 * UNIT, 0.058 * UNIT, 44); k.box('machine', tone.carbon, c(0, 0.825), [0.12 * UNIT, 0.06 * UNIT, 0.085 * UNIT], { bevel: 0.05 });
  k.box('panel', tone.pearl, [(from + to) / 2, y, z], [to - from, 0.044 * UNIT, 0.05 * UNIT], { bevel: 0.05 }); for (let i = 0; i < 7; i++) k.box('machine', tone.carbon, c(0.09 + i * 0.056, 0.83), [0.13, 0.05 * UNIT, 0.056 * UNIT], { bevel: 0.015 });
  for (const s of [-0.018, 0.018]) { k.rod('machine', JOINT, c(0.07, 0.805, s), c(0.455, 0.805, s), 0.06, 0.06, 10); k.rod('steel', STEEL, c(0.055, 0.71, s * 1.3), c(0.24, 0.808, s * 1.3), 0.1, 0.1, 10); }
  k.box('machine', SLATE, c(-0.135, 0.825), [0.07 * UNIT, 0.07 * UNIT, 0.09 * UNIT], { bevel: 0.06 });
  k.rod('steel', STEEL, c(0, 0.85), c(0, 0.9), 0.09, 0.07, 10); k.rod('steel', tone.brass, c(0, 0.896), c(0.43, 0.853), 0.045, 0.045, 8); k.rod('steel', tone.brass, c(0, 0.896), c(-0.13, 0.86), 0.045, 0.045, 8);
  k.rod('beacon', shine(RED, 3), c(0, 0.9), c(0, 0.913), 0.1, 0.07, 14); k.box('beacon', shine(RED, 2.4), [to + 0.02, y, z], [0.06, 0.18, 0.45], { bevel: 0 });
  // The cabin of whoever drives it.
  k.box('glass', 0x9fc4d4, c(0.15, 0.79, 0.055), [1.05, 0.67, 0.67], { bevel: 0 }); k.box('panel', tone.pearl, c(0.15, 0.816, 0.055), [1.17, 0.12, 0.78], { bevel: 0.03 }); k.box('machine', tone.carbon, c(0.15, 0.766, 0.055), [1.1, 0.08, 0.72], { bevel: 0.02 }); lamp(k, tone.amber, 0.2 + 1.8 * on, c(0.15, 0.782, 0.055), [0.7, 0.2, 0.5]);
}

/** Power and cooling, behind the pad. */
export function cooler(k: Kit, on: number) {
  const { x, z, width: w, depth: d } = COOLER;
  k.part('cooler', () => { k.box('machine', tone.carbon, [x, 0.37, z], [w, 0.74, d], { bevel: 0.05 }); for (let i = 0; i < 5; i++) k.box('panel', FROST, [x - 0.82 + i * 0.41, 0.98, z], [0.12, 0.52, d - 0.15], { bevel: 0.02 }); lamp(k, tone.ice, 0.2 + 2.2 * on, [x, 0.4, z + d / 2 + 0.01], [1.2, 0.12, 0.03]); });
}

/** Level three: the tall dark post at the right of the pad. Its arm holds the probe by the collar. */
export function mast(k: Kit, on: number) {
  const { x, z, half, top, arm: y } = MAST, dx = CRADLE.x - x, dz = CRADLE.z - z, far = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  k.part('umbilical mast', () => {
    k.rod('concrete', 0x9c978c, [x, 0, z], [x, 0.58, z], 0.065 * UNIT, 0.055 * UNIT, 40);
    // Its own frame looks at the probe.
    k.at([x, 0, z], yaw, (a) => {
      a.box('machine', tone.carbon, [0, (0.56 + top) / 2, 0], [2 * half, top - 0.56, 2 * half], { bevel: 0.05 }); for (const h of [0.2, 0.32, 0.56]) a.box('steel', tone.brass, [0, tall(h), 0], [0.07 * UNIT, 0.18, 0.07 * UNIT], { bevel: 0.03 });
      a.box('panel', tone.pearl, [0, y, (far - 2.05) / 2], [0.55, 0.46, far - 0.95], { bevel: 0.04 }); for (let i = 0; i < 4; i++) a.box('machine', tone.carbon, [0, y, 1.05 + i * 0.85], [0.64, 0.54, 0.12], { bevel: 0.015 });
      a.box('machine', SLATE, [0, y, -1.1], [0.9, 0.75, 0.75], { bevel: 0.05 });
      // The fork stands at both sides of the collar. The hose stays near the post: a wing folds past it.
      a.box('paint', tone.ochre, [0, y, far - 1.42], [1.9, 0.42, 0.3], { bevel: 0.04 }); for (const s of [-1, 1]) { a.box('steel', 0xc2c8c8, [s * 0.86, y, far - 0.78], [0.16, 0.34, 1.1], { bevel: 0.03 }); a.box('rubber', JOINT, [s * 0.8, y, far - 0.42], [0.05, 0.3, 0.34], { bevel: 0.01 }); }
      a.hose('paint', tone.brass, [[half, top - 0.5, 0.1], [half + 0.35, top - 0.9, 0.45], [half + 0.3, y + 1, 0.7], [0.32, y + 0.36, 1.7], [0.3, y + 0.24, far - 1.8]], 0.08, 34, 10); a.rod('steel', tone.brass, [0, top - 0.06, 0], [0, y + 0.3, -1.05], 0.045, 0.045, 8);
    });
    for (const [h, tallness] of [[0.26, 1.05], [0.39, 0.5]] as const) lamp(k, tone.amber, 0.25 + 1.6 * on, [x - 0.1, tall(h), z + half * 1.36], [0.32, tallness, 0.05]);
    k.rod('beacon', shine(RED, 3), [x, top, z], [x, top + 0.14, z], 0.14, 0.09, 14);
  });
}
