/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { paint as p } from '../atelier';
import { steps } from './clinicStairs';
import {
  DECK, DEPTH, EDGES, FAN, FLIGHT, FURNACE, HALL, HEAD, LENGTH, MAST, MID, PIPE,
  PORTAL, SKID, SOFFIT, TAP, TEETH, TOWER, UNIT, VENTS, Y,
} from './foundryPlan';
import type { Kit, V3 } from './kit';
import { hue, lamp } from './machines';
import { lattice } from './yardShell';

/** The crew floor is open on the cut. The deck above is continuous except
 * for the well of the actual stair. Its sides are in section all the way
 * to the ground beyond the ends, even at a grazing angle. */
export function foundation(k: Kit, side: number, on: number) {
  const mid = LENGTH / 2, z = FLIGHT.z, low = FLIGHT.x - 0.06, high = HEAD + 0.02;
  k.part('underside', () => k.box('shade', 0x10151b, [mid, -1.3, -1.74], [LENGTH + side * 2, 2.36, 0.07], { bevel: 0 }));
  k.part('house', () => {
    k.box('floor', 0x808180, [mid, -0.06, -5.7], [LENGTH, 0.12, 11.4], { bevel: 0 });
    k.box('concrete', p.slate, [mid, SOFFIT / 2, -(11 + DEPTH) / 2], [LENGTH, SOFFIT, DEPTH - 11]);
    // The terrace stands on cut ground on both sides. Carry the rock
    // through the near edge of the yard so an oblique ray never sees air.
    for (const x of [-side / 2, LENGTH + side / 2])
      k.box('rock', 0x554735, [x, (DECK - 0.175) / 2, -0.57], [side, DECK + 0.055, 1.18], { bevel: 0 });
    for (const x of [0.18, LENGTH - 0.18]) k.box('machine', p.carbon, [x, SOFFIT / 2, -5.5], [0.36, SOFFIT, 11]);
    // The lines of the wall behind the desk and the stores.
    for (let i = 0; i < 15; i++) {
      const x = (i + 0.5) * LENGTH / 15;
      k.box('panel', i % 2 ? 0x948c7e : 0x80796f, [x, 1.7, -10.87], [LENGTH / 15 - 0.035, 3.38, 0.26]);
      k.box('steel', p.slate, [x, 1.7, -10.67], [0.12, 3.38, 0.14]);
      k.box('paint', p.brass, [x, 0.31, -10.59], [0.16, 0.58, 0.04]);
    }
    for (const y of [0.42, 0.63, 2.9]) k.rod('steel', y < 1 ? p.steel : p.brass, [0.3, y, -10.44], [LENGTH - 0.3, y, -10.44], 0.07);
    const slab = (x0: number, x1: number, z0: number, z1: number) => {
      const x = (x0 + x1) / 2, midZ = (z0 + z1) / 2;
      k.box('machine', p.carbon, [x, SOFFIT + 0.12, midZ], [x1 - x0, 0.24, z1 - z0], { bevel: 0 });
      k.box('floor', 0x56595d, [x, DECK - 0.05, midZ], [x1 - x0, 0.1, z1 - z0], { bevel: 0 });
    };
    slab(0, low, -DEPTH, 0); slab(high, LENGTH, -DEPTH, 0);
    slab(low, high, -DEPTH, z - 0.75); slab(low, high, z + 0.75, 0);
    k.box('steel', p.joint, [mid, DECK - 0.17, -0.07], [LENGTH, 0.32, 0.17]);
    for (let i = 0; i < 24; i++) {
      const x = (i + 0.5) * LENGTH / 24;
      k.box('paint', i % 3 ? p.steel : p.ochre, [x, DECK - 0.17, 0.025], [1.32, 0.18, 0.026]);
      for (const end of [-0.56, 0.56]) k.rod('steel', p.carbon, [x + end, DECK - 0.17, 0.038], [x + end, DECK - 0.17, 0.055], 0.042, 0.04, 6);
    }
    // Only the two corner posts stand on the cut. At a shallow angle
    // an intermediate post there would hide a whole desk.
    for (const x of [0.2, LENGTH - 0.2]) {
      k.box('machine', p.carbon, [x, SOFFIT / 2, -0.31], [0.32, SOFFIT, 0.51]);
      for (const y of [0.23, SOFFIT - 0.23]) k.box('steel', p.slate, [x, y, -0.31], [0.52, 0.46, 0.61]);
      k.box('paint', p.brass, [x, 0.68, -0.04], [0.34, 0.36, 0.04]);
      for (const s of [-1, 1]) k.girder('steel', p.steel, [x, 2.64, -0.4], [x + s * 0.64, SOFFIT - 0.09, -0.4], 0.14, 0.15);
    }
    for (const x of [6.9, 15.18, 23.28, 31.25]) {
      k.box('machine', p.carbon, [x, SOFFIT / 2, -8.7], [0.37, SOFFIT, 0.41]);
      for (const y of [0.23, SOFFIT - 0.23]) k.box('steel', p.slate, [x, y, -8.7], [0.51, 0.46, 0.61]);
      for (const s of [-1, 1]) k.girder('steel', p.steel, [x, 2.64, -8.7], [x + s * 0.84, SOFFIT - 0.09, -8.7], 0.14, 0.15);
    }
    // Guard rails protect the opening, with a way out at the top.
    for (const side of [-1, 1]) {
      const t = z + side * 0.8;
      for (const h of [0.5, 1.03]) k.rod('paint', p.ochre, [low, DECK + h, t], [high, DECK + h, t], 0.034);
      for (let i = 0; i <= 4; i++) {
        const x = low + (high - low) * i / 4;
        k.rod('steel', p.brass, [x, DECK, t], [x, DECK + 1.04, t], 0.032);
      }
    }
    for (const h of [0.5, 1.03]) k.rod('paint', p.ochre, [low, DECK + h, z - 0.8], [low, DECK + h, z + 0.8], 0.034);
  });
  k.at([FLIGHT.x, 0, FLIGHT.z], FLIGHT.yaw, q => steps(q, FLIGHT, on));
}

/** Three inclined roof lights on four pale piers. Each lower pair of
 * openings has a clear cylindrical sweep in front of its grille. */
export function castingRoof(k: Kit, level: number, on: number) {
  const { near, far, eave, pitch, rise } = HALL, z = (near + far) / 2;
  k.part('casting hall', () => {
    k.box('panel', p.carbon, [TEETH[1]!, DECK + 4.12, far], [pitch * 3, 8.24, 0.3]);
    for (const x of EDGES) {
      k.box('panel', p.pearl, [x, DECK + 4.2, near], [0.78, 8.4, 0.84], { bevel: 0.085 });
      k.box('machine', p.steel, [x, DECK + 4.26, near + 0.44], [0.26, 7.32, 0.07]);
      k.box('steel', p.brass, [x, DECK + 0.66, near], [1.04, 1.32, 1.08]);
      for (const y of [1.52, 6.62, 8.04]) for (const s of [-1, 1])
        k.rod('steel', p.steel, [x + s * 0.28, DECK + y, near + 0.45], [x + s * 0.28, DECK + y, near + 0.53], 0.068, 0.068, 6);
      for (const y of [1.52, 6.62, 8.04]) k.box('steel', p.slate, [x, DECK + y, near], [0.9, 0.26, 0.93]);
      for (const s of [-1, 1]) k.girder('steel', p.steel, [x, eave - 1.54, near], [x + s * 1.21, eave, near], 0.27, 0.26);
    }
    for (const x of TEETH) {
      k.box('shade', p.black, [x, DECK + 4.12, near - 1.24], [pitch - 0.45, 7.9, 0.18]);
      for (let i = 0; i < 16; i++) {
        k.box('steel', p.slate, [x, DECK + 0.61 + i * 0.44, near - 1.11], [pitch - 0.65, 0.18, 0.1]);
      }
      for (const y of VENTS) for (const s of [-1, 1]) k.rod('steel', p.brass, [x + s * 1.7, y, near], [x + s * 1.94, y, near], 0.12);
      lamp(k, p.amber, 3.1 * on, [x, eave - 1.08, near - 0.19], [2.78, 0.37, 0.26]);
      const a = x - pitch / 2, b = a + pitch, h = pitch * Math.tan(rise);
      k.box('machine', p.slate, [x, eave - 0.13, z], [pitch, 0.36, near - far + 0.88]);
      k.box('panel', p.pearl, [x, eave + 0.25 + h / 2, z], [pitch / Math.cos(rise), 0.21, near - far + 0.76], { rot: [0, 0, rise] });
      k.box('glass', 0xbcdcef, [b - 0.12, eave + h / 2, z], [0.18, h, near - far]);
      for (let j = 0; j < 5; j++) {
        const u = (j + 0.5) / 5;
        k.box('glass', 0x6da8bc, [a + u * pitch, eave + 0.04 + u * h / 2, near], [pitch / 5 - 0.035, 0.04 + u * h, 0.11]);
        k.girder('steel', p.carbon, [a + u * pitch, eave, near + 0.08], [a + u * pitch, eave + 0.25 + u * h, near + 0.08], 0.085, 0.075);
        k.box('paint', p.slate, [x, eave + 0.39 + h / 2, far + j * 1.65], [pitch / Math.cos(rise), 0.12, 0.09], { rot: [0, 0, rise] });
      }
      k.girder('paint', p.terra, [a, eave + 0.24, near + 0.51], [b, eave + 0.24 + h, near + 0.51], 0.2, 0.22);
      lamp(k, p.amber, 2.8 * on, [x, eave + 0.085, near + 0.51], [pitch - 0.38, 0.088, 0.13]);
      for (const v of [z, near - 0.5]) lamp(k, hue.warm, 4 * on, [x, eave - 0.34, v], [1.2, 0.07, 0.33]);
    }
    if (level >= 2) {
      const { x, z: t, pivot } = TOWER;
      k.box('machine', p.carbon, [x, eave + 3.6, t], [4.32, 7.2, 4.05]);
      for (const s of [-1, 1]) k.box('panel', p.pearl, [x + s * 1.98, eave + 3.64, t], [0.35, 7.3, 4.3]);
      k.box('glass', 0x59aacd, [x, eave + 5.2, t + 2.1], [3.58, 1.3, 0.23]);
      for (let j = -2; j <= 2; j++) k.box('steel', p.slate, [x + j * 0.77, eave + 5.2, t + 2.24], [0.08, 1.3, 0.1]);
      lamp(k, p.blue, 2.5 * on, [x, eave + 5.82, t + 2.29], [3.47, 0.12, 0.06]);
      lamp(k, p.amber, 3 * on, [x, eave + 4.21, t + 2.15], [3.19, 0.27, 0.16]);
      k.rod('steel', p.slate, [x, eave + 7, t], [x, pivot, t], 1.36, 1.03, 24);
    }
    if (level >= 3) {
      const { x, y, z: v, radius: r } = FAN;
      k.box('machine', p.steel, [x, (eave + y + 3.44) / 2, v - 2.26], [5.32, y + 3.44 - eave, 3.08]);
      k.rod('shade', p.black, [x, y, v - 0.98], [x, y, v - 0.22], r, r, 32);
      k.rod('steel', p.brass, [x, y, v - 0.26], [x, y, v - 0.2], r + 0.05, r + 0.05, 32);
      k.rod('shade', p.black, [x, y, v - 0.2], [x, y, v - 0.18], r - 0.14, r - 0.14, 32);
      k.rod('steel', p.frost, [MAST.x, eave, MAST.z], [MAST.x, MAST.top - 0.33, MAST.z], 0.18, 0.08, 12);
      lamp(k, p.red, 4 * on, [MAST.x, MAST.top - 0.18, MAST.z], [0.32, 0.36, 0.32]);
    }
  });
}

/** A tapered pot, five fire doors, two brass hoops and the capped
 * chimney. The outlet runs out towards the viewer into a lined launder. */
export function furnace(k: Kit, level: number, fire: Kit) {
  const { x, z, radius: r, stack } = FURNACE;
  const radial = (d: number, y: number, a: number): V3 => [x + d * Math.sin(a), y, z + d * Math.cos(a)];
  k.part('furnace', () => {
    k.rod('machine', p.slate, [x, DECK, z], [x, Y(0.12), z], 4.05, 3.95, 32);
    k.rod('tiles', 0x4d4641, [x, Y(0.12), z], [x, Y(0.35), z], r, 2.98, 32);
    for (const y of [Y(0.15), Y(0.325)]) {
      k.rod('steel', p.brass, [x, y - 0.21, z], [x, y + 0.21, z], r + 0.09, r + 0.09, 32);
      for (let i = -7; i <= 7; i++) k.rod('steel', p.carbon, radial(r + 0.07, y, i * 0.196), radial(r + 0.15, y, i * 0.196), 0.065, 0.065, 6);
    }
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.49;
      k.at(radial(3.21, Y(0.235), a), a, q => {
        q.box('machine', p.carbon, [0, 0, 0], [1.32, 3.48, 0.36], { bevel: 0.14 });
        q.box('steel', p.brass, [0, 0, 0.18], [1.04, 2.86, 0.1]);
        q.box('shade', 0x301c16, [0, 0, 0.24], [0.98, 2.76, 0.04]);
        fire.at(radial(3.21, Y(0.235), a), a, light => {
          lamp(light, 0xff6916, 3.4, [0, 0, 0.28], [0.9, 2.65, 0.05]);
          lamp(light, p.amber, 3.1, [0, -0.2, 0.31], [0.61, 2.08, 0.024]);
        });
        for (const y of [-0.95, 0.8]) q.box('steel', p.carbon, [0, y, 0.37], [1.11, 0.055, 0.08]);
      });
      if (i < 2) k.rod('steel', p.steel, radial(3.41, Y(0.16), a + 0.245), radial(3.15, Y(0.32), a + 0.245), 0.13, 0.09, 10);
    }
    k.rod('machine', p.slate, [x, Y(0.34), z], [x, Y(0.43), z], 3.27, 1.49, 32);
    for (let i = -7; i <= 7; i++) k.rod('steel', p.steel, radial(3.29, Y(0.34), i * 0.224), radial(1.48, Y(0.43), i * 0.224), 0.07);
    k.rod('panel', p.pearl, [x, Y(0.43), z], [x, Y(0.445), z], 1.64, 1.59, 28);
    k.rod('machine', p.carbon, [x, Y(0.445), z], [x, Y(0.765), z], 1.08, 0.92, 24);
    for (const y of [Y(0.52), Y(0.66)]) k.rod('steel', p.brass, [x, y - 0.16, z], [x, y + 0.16, z], 1.16, 1.16, 24);
    k.rod('steel', p.frost, [x, Y(0.765), z], [x, stack - 0.1, z], 0.99, 1.18, 24);
    lamp(fire, p.amber, 2.3, [x, stack - 0.05, z], [1.08, 0.1, 1.08]);
    // The tie goes all the way into the pot and a shoe under the eave.
    k.girder('steel', p.steel, [x - 2.64, Y(0.36), z], [19.04, Y(0.36), z], 0.42, 0.42);
    k.box('machine', p.slate, [19.04, HALL.eave - 0.58, z], [0.46, 0.54, 0.58]);
    for (const u of [19.68, 21.3, 22.56])
      k.box('steel', p.joint, [u, Y(0.36), z], [0.12, 0.52, 0.52]);
    if (level >= 3) {
      for (const a of [-0.74, 0.68, 1.19]) k.box('tiles', p.frost, radial(3.76, Y(0.165), a), [1.46, 1.34, 0.34], { rot: [0, a, 0], bevel: 0.08 });
      k.rod('machine', p.slate, [PIPE.x, DECK, PIPE.z], [PIPE.x, PIPE.top - 0.73, PIPE.z], 0.76, 0.59, 18);
      k.rod('steel', p.brass, [PIPE.x, Y(0.485), PIPE.z], [PIPE.x, Y(0.515), PIPE.z], 0.81, 0.81, 18);
      k.rod('steel', p.frost, [PIPE.x, PIPE.top - 0.73, PIPE.z], [PIPE.x, PIPE.top, PIPE.z], 0.78, 0.84, 18);
      k.rod('panel', p.frost, [x, Y(0.44), z], [PIPE.x, Y(0.5), PIPE.z], 0.42, 0.42, 16);
    }
    // A refractory hood over the lip and a floor under the channel.
    const u = TAP.x, v = TAP.z, lip = TAP.lip, bottom = TAP.bottom;
    k.box('tiles', p.carbon, [u, lip - 0.31, v - 2.87], [1.38, 0.62, 5.84]);
    for (const s of [-1, 1]) {
      k.box('steel', p.brass, [u + s * 0.56, lip + 0.16, v - 2.87], [0.26, 0.38, 5.84]);
      // Two trunnions carry the ladle at the mouth of the tap.
      k.box('paint', 0x893e2d, [u + s * 1.02, lip - 0.39, v - 0.68], [0.26, 1.29, 0.87]);
      k.rod('steel', p.steel, [u + s * 0.81, lip, v - 0.68], [u + s * 1.24, lip, v - 0.68], 0.25, 0.25, 16);
      k.girder('steel', p.carbon, [u + s * 1.02, lip - 0.78, v - 0.68], [u + s * 0.31, DECK + 0.13, v - 1.28], 0.19, 0.19);
      k.box('machine', p.slate, [u + s * 0.31, DECK + 0.09, v - 1.28], [0.35, 0.18, 0.41]);
    }
    // Leave the bore open along the entire fall of the metal.
    const rim = (r: number, a: number, at: number): V3 => [u + r * Math.cos(a), lip + 0.06 + r * Math.sin(a), v + at];
    for (let j = 0; j < 20; j++) {
      const a = j * Math.PI / 10, b = a + Math.PI / 10;
      k.girder('tiles', 0x623725, rim(0.76, a, -0.79), rim(0.76, b, -0.79), 0.29, 1.5);
      k.girder('steel', p.joint, rim(0.79, a, -0.11), rim(0.79, b, -0.11), 0.24, 0.19);
      k.rod('steel', p.brass, rim(0.79, a, -0.01), rim(0.79, a, 0.037), 0.056, 0.056, 6);
    }
    for (const d of [1, 3.9]) k.girder('steel', p.slate, [u, DECK, v - d], [u, lip - 0.5, v - d], 0.65, 0.65);
    const end = TAP.end, start = u - 0.6, centre = (end + start) / 2;
    k.box('tiles', 0x5d5145, [centre, DECK + 0.24, v + 0.86], [end - start, 0.48, 1.12]);
    for (const s of [-1, 1]) k.box('tiles', p.carbon, [centre, bottom - 0.12, v + 0.86 + s * 0.51], [end - start, 0.36, 0.17]);
    for (let i = 0; i < 6; i++) {
      const along = start + (end - start) * i / 5;
      k.box('steel', p.brass, [along, DECK + 0.33, v + 1.47], [0.12, 0.66, 0.08]);
    }
    k.box('tiles', p.slate, [end - 0.09, bottom - 0.12, v + 0.86], [0.18, 0.45, 1.12]);
  });
}

/** The truss uses the crane lattice from the shipyard. The skid is a
 * permanent machine, with bare supports and no spare barrel at rest. */
export function portal(k: Kit, level: number, on: number) {
  const { left, right, low, high } = PORTAL, { z, top, half } = SKID;
  k.part('gantry', () => {
    lattice(k, 'steel', p.steel, [left, (low + high) / 2, z], [right, (low + high) / 2, z], high - low, 8, 0.116);
    k.box('paint', 0x94492d, [MID, high + 0.07, z], [right - left + 1.08, 0.25, 1.79]);
    k.box('steel', p.carbon, [MID, low - 0.18, z], [right - left + 0.89, 0.34, 1.75]);
    for (const x of [left, right]) {
      k.box('machine', p.carbon, [x, (DECK + high) / 2, z], [0.84, high - DECK, 1.23], { bevel: 0.1 });
      k.box('panel', p.steel, [x, DECK + 0.43, z], [1.41, 0.86, 1.94]);
      for (const s of [-1, 1]) {
        k.box('steel', p.slate, [x + s * 0.32, (DECK + high) / 2, z + 0.61], [0.12, high - DECK, 0.095]);
        for (const y of [0.44, 1.35, 4.8, 7.65, 10.02])
          k.rod('steel', p.steel, [x + s * 0.32, DECK + y, z + 0.64], [x + s * 0.32, DECK + y, z + 0.71], 0.066, 0.066, 6);
      }
      for (const y of [1.45, 4.71, 7.56, 9.93]) k.box('machine', p.joint, [x, DECK + y, z], [0.9, 0.31, 1.35]);
      k.box('paint', p.ochre, [x, DECK + 3.22, z], [0.94, 2.16, 1.33]);
      for (const y of [2.78, 3.68]) k.box('paint', p.black, [x, DECK + y, z], [0.98, 0.38, 1.38]);
      for (const s of [-1, 1]) k.girder('steel', p.steel, [x, low - 2.44, z + s * 0.56], [x + (x < MID ? 2 : -2), low - 0.19, z + s * 0.56], 0.26, 0.26);
      k.box('machine', p.joint, [x, high - 0.37, z], [1.28, 1.16, 1.91]);
      lamp(k, p.amber, 5 * on, [x, high - 0.44, z + 0.97], [0.68, 0.14, 0.05]);
    }
    // Feed the lamps along the front of the lattice, outside the track.
    for (let i = 0; i <= 8; i++) {
      const x = left + i * (right - left) / 8;
      k.box('steel', p.joint, [x, high - 0.06, z + 0.91], [0.37, 0.48, 0.14]);
      k.rod('steel', p.steel, [x, high, z + 0.96], [x, high, z + 1.015], 0.083, 0.083, 6);
      if (i) k.sag('rubber', p.carbon, [x - (right - left) / 8, high - 0.16, z + 0.97], [x, high - 0.16, z + 0.97], 0.31, 0.04);
    }
    for (const x of [left + 3.54, MID, right - 3.54]) lamp(k, hue.warm, 6 * on, [x, low - 0.27, z + 0.9], [1.38, 0.09, 0.08]);
    if (level >= 3) {
      const y = Y(0.59);
      k.rod('paint', p.terra, [MID - 0.41 * UNIT, y, z], [MID + 0.41 * UNIT, y, z], 0.27, 0.27, 16);
      for (let i = -5; i <= 5; i++) k.box('steel', p.steel, [MID + 2.14 * i, high + 0.41, z], [0.13, 0.54, 0.71]);
    }
  });
  k.part('skid', () => {
    k.box('machine', p.slate, [MID, DECK + 0.2, z], [half * 2, 0.4, 4.85]);
    k.box('shade', p.carbon, [MID, DECK + 0.49, z], [17.6, 0.18, 4.55]);
    for (const x of [MID - 6.88, MID, MID + 6.88]) {
      k.box('steel', p.steel, [x, DECK + 0.83, z], [2.64, 0.62, 4.07]);
      k.box('paint', p.ochre, [x, DECK + 1, z], [3.1, 0.21, 4.31]);
      for (const s of [-1, 1]) k.rod('steel', p.black, [x + s, DECK + 1, z + 2.13], [x + s, DECK + 1, z + 2.2], 0.082, 0.082, 6);
    }
    k.box('panel', p.frost, [MID, top - 0.16, z], [16.85, 0.24, 4.54]);
    k.box('shade', p.joint, [MID, top - 0.02, z], [15.56, 0.04, 4.08]);
    for (let j = -11; j <= 11; j++) k.box('paint', j % 2 ? p.ochre : p.black, [MID + 0.78 * j, DECK + 0.22, z + 2.44], [0.51, 0.26, 0.02], { rot: [0, 0, 0.45], bevel: 0 });
  });
}
