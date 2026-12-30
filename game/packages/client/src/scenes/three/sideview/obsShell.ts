/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.225 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { bankAtHorizon } from './frame';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { CHART, DOME, LOST, obsRoom, onDome, PETALS, RAD, ROWS, SEAMS, SLIT, SPIRES, wingsAt } from './obsPlan';
import { levelOf } from './sidePlan';
import { shine, tone } from './workshopLooks';

const { x: X, z: Z, radius: R, track } = DOME, D = obsRoom(1).depth, FRONT = -0.35;
/** A window of a back wall. */
interface Light { x0: number; x1: number; y0: number; y1: number }
/** One band of windows for each wing, over the machines. */
export const LIGHTS: readonly Light[] = [{ x0: 1.6, x1: 3.9, y0: 2.6, y1: 3.9 }, { x0: 28.6, x1: 30.1, y0: 1.5, y1: 3.9 }, { x0: 31.6, x1: 36.2, y0: 2.7, y1: 4.3 }, { x0: 42.4, x1: 49.2, y0: 4.5, y1: 5.3 }];
/** Turns the flat of a panel out of the ball of the dome. */
const outward = (deg: number, el: number): V3 => {
  const nx = Math.sin(deg * RAD) * Math.cos(el * RAD), ny = Math.sin(el * RAD), nz = Math.cos(deg * RAD) * Math.cos(el * RAD), h = Math.hypot(nx, nz);
  return [Math.atan2(-ny, nz), Math.asin(nx), Math.atan2((ny * nx) / h, nz / h)];
};
const across = 2 * R * Math.tan(15 * RAD);

/** One petal of the shell: pearl outside, its dark lining and a brass edge inside. Placed by its middle. */
export function petal(k: Kit, at: V3, rot: V3, inward: V3, width: number, height: number) {
  k.box('panel', tone.pearl, at, [width, height, 0.12], { rot, bevel: 0.02 });
  k.box('panel', 0x46525c, [at[0] + inward[0] * 0.08, at[1] + inward[1] * 0.08, at[2] + inward[2] * 0.08], [width * 0.84, height * 0.84, 0.07], { rot, bevel: 0.015 });
}
function petals(k: Kit, bare: boolean, lost: boolean) {
  for (let s = 0; s < SEAMS.length - 1; s++) for (let row = 0; row < PETALS; row++) {
    const mid = SEAMS[s]! + 15, el = (ROWS[row]! + ROWS[row + 1]!) / 2, w = across * Math.cos(el * RAD) * 0.94, h = R * (ROWS[row + 1]! - ROWS[row]!) * RAD * 0.95, rot = outward(mid, el), at = onDome(mid, el, R * 0.985);
    if (s === SLIT || bare || (lost && s === LOST && row === 0)) { if (!bare) k.box('glass', 0xc6dfe6, at, [w, h, 0.02], { rot, bevel: 0 }); continue; }
    const c = onDome(mid, el, 1);
    petal(k, at, rot, [X - c[0], track - c[1], Z - c[2]], w, h);
  }
}

/** Walls, roofs, the drum, its brass track and the ribs. All of it is one part, `house`: its pieces are let into each other.
 * `bare`: ribs without petals. `lost`: one petal is missing. */
export function shell(k: Kit, level: number, { bare, lost, on }: { bare: boolean; lost: boolean; on: number }) {
  const n = levelOf(level), wings = wingsAt(n), { length: L } = obsRoom(n);
  k.part('house', () => {
    for (const [i, [a, b, h]] of wings.entries()) {
      const { x0, x1, y0, y1 } = LIGHTS[i]!, z = -D - 0.1, wall = i ? 0x8f8c84 : 0x99948a;
      const piece = (p: number, q: number, low: number, high: number) => k.box('concrete', wall, [(p + q) / 2, (low + high) / 2, z], [q - p, high - low, 0.2], { bevel: 0 });
      piece(a, x0, 0, h); piece(x1, b, 0, h); piece(x0, x1, 0, y0); piece(x0, x1, y1, h);
      k.box('glass', 0xc6dfe6, [(x0 + x1) / 2, (y0 + y1) / 2, z], [x1 - x0, y1 - y0, 0.02], { bevel: 0 });
      for (const y of [y0, y1]) k.box('steel', tone.brass, [(x0 + x1) / 2, y, -D + 0.01], [x1 - x0 + 0.12, 0.05, 0.06], { bevel: 0.01 });
      for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.3))) k.box('steel', tone.carbon, [x, (y0 + y1) / 2, -D + 0.01], [0.05, y1 - y0, 0.05], { bevel: 0.008 });
      // A dark skirting, and a brass line at the height of the track.
      k.box('panel', tone.carbon, [(a + b) / 2, 0.35, -D + 0.015], [b - a, 0.7, 0.03], { bevel: 0 });
      k.box('steel', tone.brass, [(a + b) / 2, h - 0.34, -D + 0.02], [b - a, 0.05, 0.04], { bevel: 0.008 });
      // The roof: pearl with a brass edge, its beams under it, dark where it is cut.
      k.box('panel', tone.pearl, [(a + b) / 2, h + 0.2, (-D + FRONT) / 2 - 0.1], [b - a, 0.16, D + FRONT + 0.2], { bevel: 0.02 });
      k.box('concrete', 0x6b6f70, [(a + b) / 2, h + 0.06, (-D + FRONT) / 2 - 0.1], [b - a, 0.12, D + FRONT + 0.2], { bevel: 0 });
      k.box('shade', 0x1d2228, [(a + b) / 2, h + 0.14, FRONT + 0.06], [b - a, 0.34, 0.12], { bevel: 0.02 });
      k.box('steel', tone.brass, [(a + b) / 2, h + 0.33, FRONT + 0.05], [b - a, 0.05, 0.1], { bevel: 0.01 });
      for (let x = a + 1.3; x < b - 0.4; x += 2.6) k.box('paint', tone.carbon, [x, h - 0.1, (-D + FRONT) / 2], [0.12, 0.2, D + FRONT], { bevel: 0.015 });
    }
    // Side walls: the ends of the building, then beside the drum, behind the dome.
    const end = wings.at(-1)![2], side = (x: number, h: number, z0: number, z1: number, low = 0) => k.box('concrete', 0x86837b, [x, (low + h) / 2, (z0 + z1) / 2], [0.2, h - low, z1 - z0], { bevel: 0 });
    side(-0.1, wings[0]![2] + 0.28, -D - 0.2, FRONT); side(L + 0.1, end + 0.28, -D - 0.2, FRONT);
    side(X - R - 0.02, wings[0]![2], -D, Z); side(X + R + 0.02, wings[1]![2], -D, Z);
    // One roof is higher than the next: its step, and a post at the cut.
    wings.slice(2).forEach(([a, , h], i) => { side(a, h, -D, FRONT, wings[i + 1]![2]); k.girder('paint', tone.carbon, [a, 0, -D + 0.24], [a, h, -D + 0.24], 0.24, 0.24); });
    for (const [x, h] of [[X - R, wings[0]![2]], [X + R, wings[1]![2]]] as const) k.box('paint', tone.carbon, [x, h - 0.17, (Z + FRONT) / 2], [0.3, 0.34, FRONT - Z], { bevel: 0.03 });

    // The drum. Under the slit it is a tall window.
    for (let s = 0; s < SEAMS.length - 1; s++) {
      const mid = SEAMS[s]! + 15, yaw = mid * RAD, r = R + 0.06, at = (y: number, out = 0): V3 => [X + Math.sin(yaw) * (r + out) * 0.985, y, Z + Math.cos(yaw) * (r + out) * 0.985], rot: V3 = [0, yaw, 0], w = across * 1.03;
      if (s === SLIT) {
        k.box('panel', tone.pearl, at(0.55), [w, 1.1, 0.2], { rot, bevel: 0 }); k.box('glass', 0xc6dfe6, at(2.35), [w, 2.5, 0.02], { rot, bevel: 0 });
        k.box('steel', tone.brass, at(1.13), [w, 0.06, 0.24], { rot, bevel: 0.01 });
        continue;
      }
      k.box('panel', tone.pearl, at(track / 2), [w, track, 0.2], { rot, bevel: 0 });
      k.box('panel', tone.carbon, at(0.6, -0.13), [w * 0.92, 1.05, 0.06], { rot, bevel: 0.02 });
      k.box('steel', tone.brass, at(1.18, -0.13), [w * 0.92, 0.05, 0.07], { rot, bevel: 0.01 });
      k.box('shade', 0x14191e, at(2.5, -0.12), [w * 0.62, 0.5, 0.06], { rot, bevel: 0.02 });
      k.box('lamp', shine(tone.amber, 0.1 + 2.1 * on), at(2.5, -0.155), [w * 0.52, 0.18, 0.01], { rot, bevel: 0 });
    }
    // The track: brass over steel, cut at both ends like the rest of the building.
    const half = (r: number, tube: number, y: number) => new T.TorusGeometry(r, tube, 10, 56, Math.PI).rotateX(-Math.PI / 2).translate(X, y, Z);
    k.add('steel', 0x7d8588, half(R - 0.02, 0.15, track - 0.06)); k.add('steel', tone.brass, half(R - 0.1, 0.09, track + 0.09));
    for (const s of [-1, 1]) { k.box('steel', tone.brass, [X + s * (R - 0.04), track, Z + 0.03], [0.42, 0.34, 0.1], { bevel: 0.02 }); k.girder('paint', tone.carbon, [X + s * R, 0, Z + 0.02], [X + s * R, track - 0.1, Z + 0.02], 0.26, 0.26); }
    // Ribs of brass. From the second level they go on up to a hoop.
    for (const [j, seam] of SEAMS.entries()) {
      const edge = j === 0 || j === SEAMS.length - 1, rows = n > 1 && !edge ? 3 : 2, thick = edge ? 0.13 : 0.08;
      for (let i = 0; i < rows; i++) {
        const cut = [0, 1, 2, 3].map((q) => onDome(seam, ROWS[i]! + ((ROWS[i + 1]! - ROWS[i]!) * q) / 3));
        cut.slice(1).forEach((p, q) => k.rod('steel', tone.brass, cut[q]!, p, thick, thick, 12));
      }
    }
    for (let s = 0; s < SEAMS.length - 1; s++) k.rod('steel', tone.brass, onDome(SEAMS[s]!, ROWS[2]), onDome(SEAMS[s + 1]!, ROWS[2]), 0.05, 0.05, 10);
    if (n > 1) for (let s = 1; s < SEAMS.length - 2; s++) k.rod('steel', 0x8a9498, onDome(SEAMS[s]!, ROWS[3]), onDome(SEAMS[s + 1]!, ROWS[3]), 0.06, 0.06, 10);
    petals(k, bare, lost);
    // The clear panes of the crown keep the rain out.
    if (!bare) for (let s = 0; s < SEAMS.length - 1; s++) {
      const mid = SEAMS[s]! + 15, el = (ROWS[2] + ROWS[3]) / 2;
      k.box('glass', 0xd6e8ec, onDome(mid, el, R * 0.985), [across * Math.cos(el * RAD) * 0.96, R * 24 * RAD * 0.97, 0.015], { rot: outward(mid, el), bevel: 0 });
    }
    if (n > 1) for (const s of [-1, 1]) gantry(k, s);
    spires(k, n);
  });
}

/** A ladder along the cut of the dome, and the platform where it ends. */
function gantry(k: Kit, s: number) {
  const at = (el: number, r: number, z = 0): V3 => [X + s * Math.cos(el * RAD) * r, track + Math.sin(el * RAD) * r, Z + 0.24 + z], r = R + 0.16, steps = 13;
  for (const z of [0, 0.42]) for (let i = 0; i < 4; i++) k.rod('steel', 0x8a9498, at(i * 11.5, r, z), at((i + 1) * 11.5, r, z), 0.03, 0.03, 8);
  for (let i = 0; i <= steps; i++) k.rod('steel', 0xc3c9cb, at((i * 46) / steps, r), at((i * 46) / steps, r, 0.42), 0.018, 0.018, 7);
  for (const el of [2, 23, 45]) k.rod('paint', tone.carbon, at(el, R, -0.24), at(el, r, 0.02), 0.04, 0.04, 8);
  const [px, py] = at(48, r), x = px - s * 0.5;
  k.box('steel', 0x59646a, [x, py, Z + 0.4], [1.3, 0.06, 0.66], { bevel: 0.01 });
  for (const d of [-0.62, 0.62]) k.rod('steel', 0x8a9498, [x + d, py, Z + 0.7], [x + d, py + 1, Z + 0.7], 0.022, 0.022, 8);
  for (const h of [0.5, 1]) k.rod('steel', tone.brass, [x - 0.62, py + h, Z + 0.7], [x + 0.62, py + h, Z + 0.7], 0.022, 0.022, 8);
}

/** The spires of the colony, one over each wing of guidance. Their red tips burn as they do outside. */
function spires(k: Kit, level: number) {
  const wings = wingsAt(level);
  SPIRES.slice(0, level).forEach(({ x, z, tip }, i) => {
    const base = wings[i + 1]![2] + 0.27, y1 = base + (tip - base) * 0.45, y2 = base + (tip - base) * 0.78;
    k.rod('machine', tone.carbon, [x, base, z], [x, base + 0.3, z], 0.4, 0.28, 24);
    k.rod('panel', tone.pearl, [x, base + 0.3, z], [x, y1, z], 0.2, 0.16, 20); k.rod('steel', tone.brass, [x, y1, z], [x, y1 + 0.12, z], 0.24, 0.2, 20);
    k.rod('panel', 0xe8ecea, [x, y1 + 0.12, z], [x, y2, z], 0.12, 0.1, 16); k.rod('steel', tone.brass, [x, y2, z], [x, y2 + 0.1, z], 0.16, 0.13, 16);
    k.rod('steel', 0x9aa3a6, [x, y2 + 0.1, z], [x, tip - 0.1, z], 0.05, 0.03, 10);
    k.rod('beacon', shine(0xff3a2a, 3), [x, tip - 0.1, z], [x, tip, z], 0.06, 0.05, 12);
  });
}

/** Ground round the station: its path, the lamps along it, and the low blocks of the colony far behind. */
export function grounds(k: Kit, L: number, climate: RoomPlan['climate'], lights: number, side: number) {
  const ground = { temperate: 0x5d6b45, cold: 0x9fabb0, hot: 0x9c7a50, poison: 0x66683f }[climate as string] ?? 0x6b6a5a;
  k.part('yard', () => {
    bankAtHorizon(k, L, D, side, ground);
    k.box('rock', ground, [L / 2, -0.12, -D - 37.2], [L + 2 * side, 0.12, 74], { bevel: 0 });
    for (const [a, b] of [[-46, -0.2], [L + 0.2, L + 46]] as const) k.box('rock', ground, [(a + b) / 2, -0.12, -D / 2 - 0.15], [b - a, 0.12, D + 0.2], { bevel: 0 });
    // A slab for the hulls that the station guides, and the lamps at its edge.
    k.box('concrete', 0x7f7c74, [X, -0.08, -D - 13], [26, 0.06, 13], { bevel: 0 });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = X - 12 + i * 3; k.rod('steel', hue.dark, [x, -0.05, -D - 13 + s * 6.2], [x, 0.24, -D - 13 + s * 6.2], 0.05, 0.05, 7); lamp(k, 0x9fdcff, 0.4 + 5 * lights, [x, 0.3, -D - 13 + s * 6.2], [0.16, 0.12, 0.16]); }
    for (let i = 0; i < 11; i++) {
      const x = -42 + i * 11.5 + ((i * 7) % 5), z = -D - 30 - ((i * 11) % 17), w = 5 + ((i * 3) % 5), h = 2.2 + ((i * 5) % 4) * 0.7;
      k.box('concrete', [0x9a968c, 0x8a8c88, 0xa8a296][i % 3]!, [x, h / 2, z], [w, h, 4.6], { bevel: 0.04 }); k.box('panel', tone.pearl, [x, h + 0.08, z], [w + 0.3, 0.16, 4.9], { bevel: 0.03 });
      for (let q = 0; q < 3; q++) lamp(k, 0xffc27a, 0.12 + 2.2 * lights * ((i + q) % 3 ? 1 : 0.15), [x - w * 0.3 + q * w * 0.3, h * 0.55, z + 2.32], [0.7, 0.5, 0.02]);
    }
  });
}

/** The wall chart behind the desks: this world in the middle, its rings and its winds. It shows no ship and no count. */
export function wallChart(k: Kit, on: number) {
  const { x, y, z, width: w, height: h } = CHART, front = z + 0.05;
  k.part('wall chart', () => {
    k.box('machine', tone.carbon, [x, y, z], [w, h, 0.1], { bevel: 0.03 }); k.box('shade', 0x0d1a22, [x, y, front], [w - 0.2, h - 0.2, 0.012], { bevel: 0 });
    for (const s of [-1, 1]) k.box('steel', tone.brass, [x, y + s * (h / 2 - 0.05), front + 0.01], [w - 0.1, 0.03, 0.02], { bevel: 0 });
    for (const r of [0.34, 0.68, 1.02]) k.add('gauge', shine(0x6fd8c0, 0.12 + 0.75 * on), new T.TorusGeometry(r, 0.008, 4, 56).translate(x, y, front + 0.016));
    for (const s of [-1, 1]) { lamp(k, 0x6fd8c0, 0.1 + 0.5 * on, [x + s * 1.3, y, front + 0.014], [2.3, 0.01, 0.006], 'gauge'); lamp(k, 0x6fd8c0, 0.1 + 0.5 * on, [x, y + s * 0.62, front + 0.014], [0.01, 1.1, 0.006], 'gauge'); }
    k.add('gauge', shine(tone.ice, 0.2 + 1.3 * on), new T.CircleGeometry(0.09, 24).translate(x, y, front + 0.014));
  });
}
