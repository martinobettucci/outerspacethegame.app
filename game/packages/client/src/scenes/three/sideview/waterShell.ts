/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
import * as T from 'three';
import type { Plates } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { SIDE } from './openAir';
import { levelOf } from './sidePlan';
import { flangeOf, tone } from './waterLine';
import { BEND, KIOSK, lampOf, MAIN, PUMPS, ROOFS, tall, UNIT, waterRoom, type Tank } from './waterPlan';

const carbon = 0x2f373c;

/** The terrace under everything, its rail on the side of the land and the four lamps of its corners. */
export function terrace(k: Kit, level: number, on: number) {
  const { length: L, depth: D } = waterRoom(level), z = -D + 0.14, corner = levelOf(level) > 2 ? 0x9a5cff : 0xd1ffff;
  k.part('Floor', () => k.box('floor', 0x64686a, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 }));
  k.part('deck rail', () => {
    k.box('machine', carbon, [L / 2, 0.13, z], [L - 0.1, 0.26, 0.16], { bevel: 0.02 });
    for (let i = 0, n = Math.round(L / 1.9); i <= n; i++) k.rod('steel', tone.brass, [0.12 + (i * (L - 0.24)) / n, 0.2, z], [0.12 + (i * (L - 0.24)) / n, 1.06, z], 0.024, 0.024, 8);
    for (const y of [0.62, 1.06]) k.rod('steel', tone.brass, [0.1, y, z], [L - 0.1, y, z], y > 1 ? 0.032 : 0.02, y > 1 ? 0.032 : 0.02, 8);
  });
  for (const [i, x] of [0.9, 12.2, 31.4, L - 0.9].entries()) k.part('corner lamp ' + (i + 1), () => {
    k.box('machine', carbon, [x, 0.75, z + 0.32], [1.3, 1.5, 0.36], { bevel: 0.04 }); lamp(k, corner, 4.2 * on, [x, 1.56, z + 0.32], [1.1, 0.12, 0.24]);
  });
  // The view must not find the light of the sky under the slab.
  k.part('underside', () => k.box('shade', 0x0a0d10, [L / 2, -1.3, -1.72], [L + SIDE * 2, 2.36, 0.06], { bevel: 0 }));
}

/** The small roofs over the analysis bench and over the pump desk, each on two posts behind it. */
export function roofs(k: Kit, on: number) {
  for (const [i, r] of ROOFS.entries()) k.part('small roof ' + (i + 1), () => {
    const mid = (r.from + r.to) / 2, wide = r.to - r.from, deep = r.front - r.back, z = (r.front + r.back) / 2;
    k.box('panel', 0x47535e, [mid, (r.under + r.over) / 2, z], [wide, r.over - r.under, deep], { bevel: 0.03 });
    k.box('steel', tone.brass, [mid, r.over - 0.04, r.front + 0.012], [wide, 0.05, 0.03], { bevel: 0 });
    for (const x of [r.from + 0.1, r.to - 0.1]) { k.girder('paint', carbon, [x, 0, r.posts], [x, r.under, r.posts], 0.12, 0.12); k.rod('paint', carbon, [x, r.under - 0.62, r.posts], [x, r.under, r.posts + 0.75], 0.035, 0.035, 8); }
    lamp(k, hue.warm, 3 * on, [mid, r.under - 0.02, r.front - 0.5], [wide - 0.5, 0.035, 0.1]);
  });
}

/** Parts of a tank over its foot: green below, dark blue above, open at the top. */
export const levelOfTank = (t: Tank) => ({ low: t.foot + t.height * 0.25, high: t.height * 0.61, face: t.z + t.radius + 0.19, top: t.foot + t.height });
/** A round band with a hole in it: what turns inside does not touch it. */
const ring = (k: Kit, color: number, [x, y, z]: V3, inner: number, thick: number, half: number, stuff: 'steel' | 'paint' = 'steel') =>
  k.add(stuff, color, new T.LatheGeometry(([[inner, half], [inner, -half], [inner + thick, -half], [inner + thick, half], [inner, half]] as const).map(([a, h]) => new T.Vector2(a, h)), 40).translate(x, y, z));
export function tank(k: Kit, plates: Plates, t: Tank, n: number, on: number) {
  const { x, z, radius: r, foot, height: h } = t, { low, high, face, top } = levelOfTank(t), split = foot + h * 0.46, pane = face - 0.1;
  k.part('tank ' + n, () => {
    k.rod('machine', carbon, [x, 0.02, z], [x, foot, z], r + 0.2, r + 0.2, 32);
    // Over the water a wall with a thickness: from above one looks into it.
    k.rod('paint', 0x1c5a4c, [x, foot, z], [x, split, z], r, r, 40, false);
    k.rod('paint', 0x17405f, [x, split, z], [x, top - 0.55, z], r, r, 40, false);
    ring(k, 0x17405f, [x, top - 0.3, z], r - 0.07, 0.07, 0.3, 'paint');
    k.rod('shade', 0x0a1c26, [x, top - 0.62, z], [x, top - 0.55, z], r - 0.02, r - 0.02, 32);
    for (const y of [foot + h * 0.05, split, top - 0.08]) ring(k, tone.brass, [x, y, z], r, 0.07, 0.08);
    // The level tube, on a dark back.
    k.box('machine', 0x14191d, [x, low + high / 2, pane - 0.02], [0.44, high + 0.24, 0.18], { bevel: 0.02 });
    for (const y of [low - 0.07, low + high + 0.07]) k.box('steel', tone.brass, [x, y, pane + 0.06], [0.48, 0.12, 0.18], { bevel: 0.02 });
    // The motor of the stirrer, on a beam from rim to rim.
    const beam = top + 0.62;
    for (const s of [-1, 1]) k.box('steel', 0x5c676b, [x + s * (r - 0.02), top + 0.27, z], [0.12, 0.66, 0.3]);
    k.box('steel', 0x5c676b, [x, beam, z], [r * 2 + 0.08, 0.14, 0.3]);
    k.box('paint', tone.ivory, [x, beam + 0.27, z], [0.56, 0.42, 0.5], { bevel: 0.05 }); k.rod('machine', carbon, [x, top + 0.45, z], [x, beam, z], 0.12, 0.12, 14);
    if (t.front) {
      // The pale hoop over a front tank, across its corner as on the colony.
      const w = 1.8 * Math.SQRT1_2, y = tall(0.19), m = 14, p = (a: number): V3 => [x + w * Math.cos(a), y + 1.8 * Math.sin(a), z - w * Math.cos(a)];
      for (const s of [-1, 1]) k.rod('paint', tone.ivory, [x + s * w, 0, z - s * w], [x + s * w, y, z - s * w], 0.15, 0.15, 12);
      k.hose('paint', tone.ivory, Array.from({ length: m + 1 }, (_, i) => p((Math.PI * i) / m)), 0.15, 30, 10);
    }
  });
  k.part('tank lamp ' + n, () => {
    const l = lampOf(t);
    k.rod('machine', hue.dark, [l.x, l.y - 0.07, z], [l.x, l.y, z], 0.15, 0.15, 14);
    k.rod('lamp', new T.Color(0x5cf1a0).multiplyScalar(on * 1.4 + 0.05), [l.x, l.y, z], [l.x, l.y + 0.2, z], 0.12, 0.09, 16);
  });
  plates.put(String(n), [x - r * 0.42, split - h * 0.17, z + r * 0.92 + 0.03], 0.3);
}

/** A well that waits for its tank: a lid on its ring, without a lamp. */
export function capped(k: Kit, wells: readonly Tank[]) {
  for (const [i, { x, z }] of wells.entries()) k.part('capped well ' + (i + 1), () => {
    k.rod('machine', carbon, [x, 0.01, z], [x, 0.29, z], 0.087 * UNIT, 0.087 * UNIT, 32); k.rod('steel', tone.brass, [x, 0.29, z], [x, 0.43, z], 0.06 * UNIT, 0.055 * UNIT, 32);
    for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4; k.rod('steel', hue.steel, [x + 1.32 * Math.cos(a), 0.29, z + 1.32 * Math.sin(a)], [x + 1.32 * Math.cos(a), 0.36, z + 1.32 * Math.sin(a)], 0.06, 0.06, 6); }
  });
}

/** Two pipes that take the heavy water back for a second pass. For the other recipe both flanges are blind. */
export function returnBend(k: Kit, heavy: boolean) {
  const { x, z, radius, top } = BEND, violet = 0x7d58b8;
  k.part('return bend', () => {
    for (const s of [-radius, radius]) {
      k.box('concrete', tone.slab, [x + s, 0.16, z], [0.56, 0.32, 0.5]);
      flangeOf(k, [x + s, 0.4, z], [0, 1, 0], 0.27);
      if (heavy) { k.rod('paint', violet, [x + s, 0.32, z], [x + s, top, z], 0.18, 0.18, 20); for (const y of [1.6, 3.4]) flangeOf(k, [x + s, y, z], [0, 1, 0], 0.25); }
      else k.rod('paint', hue.hazard, [x + s, 0.43, z], [x + s, 0.56, z], 0.2, 0.12, 18);
    }
    if (heavy) k.add('paint', violet, new T.TorusGeometry(radius, 0.18, 12, 26, Math.PI).translate(x, top, z));
  });
}

/** The small cabin of the pumps, with the pressure of the line on its front. */
export function kiosk(k: Kit, on: number) {
  const { x, z, width: w, depth: d, over } = KIOSK, face = z + d / 2;
  k.part('cabin', () => {
    k.box('machine', carbon, [x, 0.15, z], [w + 0.27, 0.3, d + 0.27], { bevel: 0.03 }); k.box('panel', tone.ivory, [x, 1.23, z], [w, 1.88, d], { bevel: 0.05 });
    k.box('machine', carbon, [x, over - 0.12, z], [w + 0.22, 0.24, d + 0.22], { bevel: 0.04 });
    lamp(k, hue.warm, 4 * on, [x, 2.05, face + 0.01], [w - 0.4, 0.14, 0.03]); lamp(k, hue.warm, 3 * on, [x + w / 2 + 0.01, 1.55, z], [0.03, 0.44, d - 0.5]);
    dial(k, [x, 1.2, face], 0.5, on);
    k.rod('steel', hue.steel, [x - 0.45, over, z - 0.5], [x - 0.45, over + 1.4, z - 0.5], 0.03, 0.015, 7);
    k.rod('steel', tone.brass, [x, 0.6, z - d / 2], [x, 0.6, MAIN.z + 0.18], 0.1, 0.1, 12);
  });
}
/** A round dial that faces the viewer. Its needle is apart. */
export function dial(k: Kit, [x, y, z]: V3, r: number, on: number) {
  k.rod('steel', tone.brass, [x, y, z - 0.02], [x, y, z + 0.08], r + 0.07, r + 0.07, 32); k.rod('paint', 0x142730, [x, y, z + 0.08], [x, y, z + 0.1], r, r, 32);
  for (let i = -5; i <= 5; i++) { const a = i * 0.24; k.box('lamp', new T.Color(i > 3 ? 0xffb765 : 0xb7e2e8).multiplyScalar(0.06 + 1.8 * on), [x - r * 0.84 * Math.sin(a), y + r * 0.84 * Math.cos(a), z + 0.108], [0.026, i % 5 ? 0.06 : 0.12, 0.012], { rot: [0, 0, a], bevel: 0 }); }
}

/** Where the axis of a rotor leaves the leaning top of the housing, and the way that it points. */
const LEAN = { y: Math.cos(PUMPS.lean), z: Math.sin(PUMPS.lean) };
export const rotorAt = (i: number, out: number): V3 => [PUMPS.rotors[i]!, PUMPS.y + LEAN.y * out, PUMPS.z + LEAN.z * out];
/** The housing of the pumps. Its top leans to the viewer, so that both rotors are seen from the terrace. */
export function pumps(k: Kit, plates: Plates, on: number) {
  const { x, wide, z, y, lean, radius: r } = PUMPS, rot: V3 = [lean, 0, 0], out = (d: number): V3 => [x, y + LEAN.y * d, z + LEAN.z * d];
  k.part('pump housing', () => {
    k.box('concrete', tone.slab, [x, 0.13, z], [wide + 0.5, 0.26, 2.7], { bevel: 0.05 });
    k.box('machine', carbon, [x, 0.62, z], [wide, 0.76, 2.4], { bevel: 0.05 }); k.box('machine', carbon, [x, 1.6, z - 0.88], [wide, 1.9, 0.64], { bevel: 0.05 });
    k.box('machine', carbon, out(-0.62), [wide, 1.1, 1.7], { rot, bevel: 0.03 });
    k.box('panel', tone.ivory, out(0), [0.27 * UNIT, 0.28, 2.6], { rot, bevel: 0.05 });
    for (const i of [0, 1]) {
      const turn = (g: T.BufferGeometry, d: number) => g.rotateX(lean).translate(...rotorAt(i, d));
      k.add('steel', tone.brass, turn(new T.TorusGeometry(r, 0.08, 9, 36).rotateX(Math.PI / 2), 0.2)); k.add('paint', 0x0d1215, turn(new T.CylinderGeometry(r, r, 0.04, 32), 0.15));
      k.add('steel', tone.brass, turn(new T.CylinderGeometry(0.2, 0.24, 0.1, 18), 0.2));
      plates.put('P' + (i + 1), [PUMPS.rotors[i]! - 0.72, 0.66, z + 1.225], 0.3);
      lamp(k, hue.warm, 4 * on, [PUMPS.rotors[i]! + 0.3, 0.66, z + 1.21], [1, 0.3, 0.03]);
    }
    for (let j = 0; j < 3; j++) k.box('steel', 0x8a9497, [x - 0.02, 0.44 + j * 0.2, z + 1.22], [0.9, 0.07, 0.05], { rot: [0.5, 0, 0], bevel: 0 });
    k.rod('paint', 0x9a6c35, [PUMPS.rotors[0]!, MAIN.y, z - 1.15], [PUMPS.rotors[0]!, MAIN.y, MAIN.z + 0.18], 0.2, 0.2, 14); k.rod('paint', 0x9a6c35, [PUMPS.rotors[1]!, MAIN.y, z - 1.15], [PUMPS.rotors[1]!, MAIN.y, MAIN.z + 0.18], 0.2, 0.2, 14);
  });
}
