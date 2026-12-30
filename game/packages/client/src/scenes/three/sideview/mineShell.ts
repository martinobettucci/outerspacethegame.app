/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
import * as T from 'three';
import type { ResourceId } from '@atg/shared';
import { rock } from './frame';
import { yard } from './homesShell';
import { Kit, type V3 } from './kit';
import { hue, lamp } from './machines';
import type { Matter } from './matter';
import { lookOf } from './mineLooks';
import { AIR, BRACES, CLEAR, DUTY, FACE, FACES, galleriesOf, GATE, LENGTH, PROPS, SHAFT, STOREY, surfaceOf, WALL } from './minePlan';
import { vista } from './port';
import type { Stage } from './stage';
import { chance } from './water';

const DEPTH = 9.5, HALL = { from: 10.4, high: 7 } as const;
/** Metres of ground and sky past each end of the mine. Nothing hides the end of the picture here. */
export const SIDES = { ground: 46, sky: 130 } as const;
/** From the soil down, one bed over another. */
const BEDS = [0x4a3b2c, 0x3a3431, 0x33302f, 0x2b2c30, 0x26282d, 0x222429] as const;

/** A wall of broken rock that never comes out of its plane by more than a line: people and belts pass in front of it. */
function crag(k: Kit, [x0, x1, y0, y1]: readonly [number, number, number, number], z: number, deep: number, color: number, seed: number, step = 0.62) {
  const nx = Math.max(1, Math.round((x1 - x0) / step)), ny = Math.max(1, Math.round((y1 - y0) / step)), pos: number[] = [];
  const at = (i: number, j: number): V3 => {
    const n = i * 57 + j * 131 + seed, edge = i === 0 || j === 0 || i === nx || j === ny;
    return [x0 + ((x1 - x0) * i) / nx + (edge ? 0 : (chance(n, 1) - 0.5) * step * 0.7), y0 + ((y1 - y0) * j) / ny + (edge ? 0 : (chance(n, 2) - 0.5) * step * 0.7), z - deep * chance(n, 3)];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const p of chance(i * 13 + j, seed) > 0.5 ? [a, b, c, a, c, d] : [a, b, d, b, c, d]) pos.push(...p);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  k.add('rock', color, g);
}

/** The ground cut open: beds of rock round the mine, and the floors between its galleries. */
export function* ground(stage: Stage, root: T.Group, level: number) {
  const { matter: m } = stage, S = surfaceOf(level), out = SIDES.ground, L = LENGTH, k = new Kit();
  k.part('rock', () => {
    // Both sides, bed after bed, then everything under the lowest floor.
    for (let y = S, i = 0; y > -16; i++) {
      const low = Math.max(-16, y - (i ? 2.9 : 1.3)), bed = BEDS[Math.min(i, BEDS.length - 1)]!;
      if (y > -0.3) { const foot = Math.max(low, -0.3); rock(k, -out, -0.42, foot, y, -0.7, 5 + i, bed); rock(k, L + 0.42, L + out, foot, y, -0.7, 27 + i, bed); }
      if (low < -0.3) rock(k, -out, L + out, low, Math.min(y, -0.3), -0.7, 53 + i, bed);
      y = low;
    }
  });
  const around = m.mesh(k, 'Rock');
  around.traverse((o) => { o.castShadow = false; });
  root.add(around);
  yield;
  const mine = new Kit();
  mine.part('rock', () => {
    for (const [i, y] of galleriesOf(level).entries()) {
      const bed = BEDS[Math.min(i + 1, BEDS.length - 1)]!, top = y + CLEAR, next = y + STOREY - 0.14;
      // The lowest slab meets the cut rock at -0.30 m. The other slabs
      // rest on the ceiling of the gallery below.
      const slab = y === 0 ? 0.3 : 0.18;
      for (const [a, b, near, far] of [[SHAFT.to, L + 0.43, 0, 7.5], [-0.43, SHAFT.from, 0, 7.5], ...(y > 0 ? [] : [[SHAFT.from, SHAFT.to, 0, -SHAFT.front] as const])] as const) mine.box('rock', 0x4c4a48, [(a + b) / 2, y - slab / 2, -(near + far) / 2], [b - a, slab, far - near], { bevel: 0 });
      crag(mine, [SHAFT.to, L, y, top], WALL, 0.34, 0x4a4643, 11 + i * 7);
      // The floor above: its cut side, then its lower face. It stops at the shaft.
      mine.box('rock', bed, [(SHAFT.to + 0.1 + L) / 2, (top + next) / 2, -3.95], [L - SHAFT.to - 0.1, next - top, 7.1], { bevel: 0.05 });
      mine.box('rock', 0x3b3836, [L + 0.21, (y + next) / 2, -3.75], [0.42, next - y, 7.4], { bevel: 0.03 });
      mine.box('rock', 0x3b3836, [-0.21, (y + next) / 2, -3.75], [0.42, next - y, 7.4], { bevel: 0.03 });
      // Beside the shaft the rock comes forward: only a place to stand is left there.
      mine.box('rock', 0x423e3b, [1.2, (y + next) / 2, -5.2], [2.38, next - y, 4.5], { bevel: 0.06 });
    }
    // Two broken walls side by side leave a slit seen at a slant: solid rock stands behind all of them.
    mine.box('rock', 0x2c2a28, [L / 2, (S - 0.7) / 2, WALL - 0.42], [L + 0.84, S + 0.5, 0.08], { bevel: 0 });
    // The shaft goes on a little under the lowest floor.
    mine.box('rock', 0x2c2a28, [SHAFT.x, -0.5, -5.2], [SHAFT.to - SHAFT.from, 0.18, 4.6], { bevel: 0 });
    for (const x of [SHAFT.from - 0.1, SHAFT.to + 0.1]) mine.box('rock', 0x2c2a28, [x, -0.385, -5.2], [0.2, 0.41, 4.7], { bevel: 0 });
    crag(mine, [SHAFT.from, SHAFT.to, -0.5, S - 0.15], WALL, 0.3, 0x3a3735, 91);
    mine.box('concrete', 0x5f5e58, [1.2, S - 0.07, -5.2], [2.38, 0.14, 4.5], { bevel: 0 });
  });
  // The cut itself, right at the front: thin landings, so that the shaft shows over its whole depth.
  mine.part('landing', () => {
    for (const y of [...galleriesOf(level).slice(0, -1), S]) {
      const [a, b] = y === S ? [-0.3, SHAFT.to + 0.2] : [SHAFT.from, SHAFT.to];
      mine.box('steel', 0x59636a, [(a + b) / 2, y - 0.07, -1.47], [b - a, 0.1, 2.9], { bevel: 0.01 });
      // Return the underside only across the clear span of the shaft.
      // The two ends of the landing already rest on the rock.
      if (y === S) mine.box('steel', 0x59636a, [SHAFT.x, y - 0.2, -1.47], [SHAFT.to - SHAFT.from, 0.16, 2.9], { bevel: 0 });
      mine.box('paint', hue.hazard, [(a + b) / 2, y - 0.08, -0.005], [b - a, 0.12, 0.03], { bevel: 0 });
    }
  });
  root.add(m.mesh(mine, 'Galleries'));
  yield;
}

/** Steel sets, lamps and signs of each gallery. */
export function gallery(k: Kit, y: number, n: number, seams: readonly ResourceId[], tagged: boolean, on: number) {
  k.at([0, y, 0], 0, () => {
    k.part('set', () => {
      for (const x of PROPS) {
        k.box('paint', 0x5b6a70, [x, 1.6, -0.45], [0.13, 3.2, 0.14]); k.box('paint', 0x5b6a70, [x, 1.6, -7.04], [0.16, 3.2, 0.16]);
        k.girder('paint', 0x5b6a70, [x, 3.27, -0.4], [x, 3.27, -7.1], 0.24, 0.18);
        k.box('steel', hue.dark, [x, 0.03, -0.45], [0.26, 0.06, 0.26]);
        // Boards between the sets hold the roof.
        for (let i = 0; i < 5; i++) k.box('concrete', 0x7a5c38, [x + 0.42, 3.385, -1.05 - i * 1.4], [0.62, 0.03, 0.24], { bevel: 0.004 });
      }
      for (const x of BRACES) { k.rod('steel', hue.dark, [x, 0, -4.93], [x, 0.06, -4.93], 0.075, 0.075, 14); k.rod('steel', 0xaab2b4, [x, 0.06, -4.93], [x, 1.7, -4.93], 0.06, 0.06, 14); k.rod('steel', 0xd0d6d6, [x, 1.7, -4.93], [x, 3.3, -4.93], 0.045, 0.045, 14); k.rod('paint', hue.hazard, [x, 1.62, -4.93], [x, 1.76, -4.93], 0.085, 0.085, 14); k.box('concrete', 0x7a5c38, [x, 3.35, -4.93], [1.1, 0.1, 0.3]); }
    });
    k.part('gallery lamp', () => {
      k.rod('rubber', 0x1c1f22, [SHAFT.to + 0.3, 3.36, -3.1], [LENGTH - 0.4, 3.36, -3.1], 0.02, 0.02, 5);
      for (const x of [9, 14, 19, 24, 28.9]) { k.box('machine', 0x3b454b, [x, 3.33, -3.1], [0.66, 0.12, 0.2]); lamp(k, hue.warm, 7 * on, [x, 3.262, -3.1], [0.56, 0.02, 0.14]); }
    });
    k.part('air gauge', () => {
      for (const x of AIR) {
        k.box('steel', hue.dark, [x, 0.03, -5.35], [0.3, 0.06, 0.3]); k.rod('paint', 0x4f6066, [x, 0.06, -5.35], [x, 1.42, -5.35], 0.035, 0.035, 9);
        k.box('machine', 0x46565a, [x, 1.6, -5.35], [0.38, 0.4, 0.16]); lamp(k, 0x7affbb, 1.6 * on, [x, 1.64, -5.265], [0.26, 0.16, 0.01]); k.rod('steel', 0x9aa3a6, [x, 1.8, -5.35], [x, 2.16, -5.35], 0.02, 0.05, 9);
      }
    });
    // Bare rock behind each face, with the marks that the cutters left in it.
    FACES.forEach((x, i) => k.part('seam', () => {
      const { stone } = lookOf(seams[i % seams.length]!), dark = new T.Color(stone).multiplyScalar(0.36).getHex();
      k.box('rock', dark, [x, (FACE.low + FACE.high) / 2, WALL - 0.02], [FACE.width + 0.2, FACE.high - FACE.low + 0.16, 0.09], { bevel: 0.02 });
      for (let j = 0; j < 11; j++) k.box('shade', 0x0f1011, [x - 1.7 + j * 0.34, FACE.low + 0.5 + 1.1 * chance(j + n * 5, i), WALL + 0.028], [0.03, 0.5, 0.012], { rot: [0, 0, 0.5], bevel: 0 });
      // Works change what is cut here: a red tag hangs on each face.
      if (tagged) { k.box('paint', 0xc8381c, [x, 2, FACE.front + 0.1], [0.44, 0.62, 0.02], { bevel: 0 }); k.box('paint', 0xf0e8d8, [x, 2.02, FACE.front + 0.115], [0.3, 0.1, 0.01], { bevel: 0 }); }
    }));
    k.part('gallery duty lamp', () => {
      const { x, z } = DUTY.gallery, h = DUTY.y;
      k.rod('machine', hue.dark, [x, h + 0.12, z], [x, 3.38, z], 0.03, 0.03, 8); k.rod('paint', hue.hazard, [x, h - 0.05, z], [x, h + 0.14, z], 0.3, 0.12, 20, false);
      k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, h - 0.04, z], [x, h - 0.01, z], 0.26, 0.26, 20);
    });
  });
}

/** The hall over the galleries: open to the shaft on its left, a gate at its right end. */
export function hall(k: Kit, S: number, lit: boolean, on: number) {
  const { from, high } = HALL, L = LENGTH, z = -DEPTH, gate = { a: GATE.x - GATE.width / 2, b: GATE.x + GATE.width / 2 };
  k.at([0, S, 0], 0, () => {
    k.part('hall', () => {
      const wall = (a: number, b: number, y0: number, y1: number) => k.ribs('paint', 0x6a6355, [(a + b) / 2, (y0 + y1) / 2, z], b - a, y1 - y0, 0.62, 0.09);
      for (const [a, b] of [[from, gate.a], [gate.b, L]] as const) { k.box('concrete', 0x57534a, [(a + b) / 2, 1.1, z - 0.1], [b - a, 2.2, 0.5], { bevel: 0.03 }); wall(a, b, 2.2, high - 0.2); }
      wall(gate.a, gate.b, GATE.height, high - 0.2);
      k.box('concrete', 0x4d4b45, [L + 0.21, high / 2, z / 2 - 0.1], [0.42, high, DEPTH - 0.2], { bevel: 0.03 });
      for (let x = from; x < L + 0.1; x += 5.6) {
        if (x > gate.a - 0.4 && x < gate.b + 0.4) continue;
        k.girder('paint', 0x3f4a50, [x, 0, z + 0.32], [x, high - 0.4, z + 0.32], 0.36, 0.34);
      }
      k.girder('paint', 0x3f4a50, [from, 0, -0.5], [from, high - 0.4, -0.5], 0.3, 0.3);
      for (let x = from; x < L + 0.1; x += 5.65) k.girder('paint', 0x36424b, [x, high - 0.42, -0.4], [x, high - 0.42, z + 0.1], 0.5, 0.28);
      for (const q of [-0.5, -3.4, -6.4, -9.1]) k.girder('paint', 0x2f3a42, [from - 0.6, high - 0.08, q], [L + 0.4, high - 0.08, q], 0.2, 0.16);
      for (const s of [gate.a, gate.b]) for (let j = 0; j < 5; j++) k.box('paint', j % 2 ? hue.hazard : hue.dark, [s, 0.34 + j * 0.68, z + 0.16], [0.24, 0.68, 0.1], { bevel: 0 });
      if (!lit) k.ribs('steel', 0x59666a, [GATE.x, GATE.height / 2, z], GATE.width, GATE.height, 0.24, 0.075);
      // The lamp under which the hall waits.
      const { x, z: q } = DUTY.hall, h = DUTY.y;
      k.rod('machine', hue.dark, [x, h + 0.14, q], [x, high - 0.1, q], 0.02, 0.02, 7); k.rod('paint', hue.hazard, [x, h - 0.08, q], [x, h + 0.16, q], 0.36, 0.14, 20, false);
      k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [x, h - 0.06, q], [x, h - 0.03, q], 0.31, 0.31, 20);
      lamp(k, 0xff4a2a, 3 * on, [from, 2.4, -0.33], [0.1, 0.1, 0.02], 'standby');
    });
  });
}
/** The roof lets the key light in: it throws no shadow. */
export function roof(m: Matter, S: number) {
  const k = new Kit();
  k.part('hall', () => k.box('panel', 0x5a3b2c, [(HALL.from + LENGTH) / 2 - 0.2, S + HALL.high + 0.08, -DEPTH / 2], [LENGTH - HALL.from + 1.4, 0.14, DEPTH + 0.5], { bevel: 0.02 }));
  const g = m.mesh(k, 'Roof');
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

/** Floor of the hall and of the yard in front of the shaft, with its painted lines. */
export function floor(k: Kit, S: number) {
  k.part('rock', () => {
    k.box('floor', 0x5c5a54, [(SHAFT.to + 0.2 + LENGTH) / 2, S - 0.07, -DEPTH / 2 - 0.1], [LENGTH - SHAFT.to - 0.2, 0.14, DEPTH + 0.2], { bevel: 0 });
    k.box('floor', 0x5c5a54, [2.7, S - 0.07, -8.5], [6.2, 0.14, 2.4], { bevel: 0 });
  });
}

/** The colony outside, on the ground of the hall, and the sky over it, down to the horizon and up over the headframe. */
export function outside(stage: Stage, root: T.Group, S: number, lights: number) {
  const k = new Kit(), top = 62;
  k.at([0, S, 0], 0, () => yard(k, LENGTH, stage.climate, lights));
  const out = stage.matter.mesh(k, 'Yard'), sky = vista(stage.matter, LENGTH, DEPTH, stage, SIDES.sky), { height } = sky.geometry.parameters;
  out.traverse((o) => { o.castShadow = false; });
  sky.scale.y = top / height;
  sky.position.y = S - 1.5 + top / 2;
  root.add(out, sky);
}
