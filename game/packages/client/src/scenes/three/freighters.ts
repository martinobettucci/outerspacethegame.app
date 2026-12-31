/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { Atelier, coat, paint as p, type XYZ } from './atelier';

import { revolve, transverse, vaneAngle, vertical } from './hullMechanism';

type Drive = (x: number, y: number, z: number, r: number) => void;
type Yard = {
  a: Atelier;
  drive: Drive;
  fine: boolean;
  armor: number;
  fuel: number;
  engine: number;
  racks: number;
  extension: number;
};
const sides = [-1, 1];
const yellow = 0xdf8b26,
  clay = 0xa5522d,
  honey = 0xc7904c,
  grey = 0x9ca5a6,
  deep = 0x33465a;
const containers = [0xc69746, 0x405e79, 0x934135, 0x8e9792, 0x35615c, 0x924e35, 0x4e6478, 0x8b734c];
const turn: XYZ = [0, Math.PI * 0.5, 0];

/** Buckles, cable bridges, hull seams and lifting handles. */
function brace(a: Atelier, x: number, y: number, z: number, w: number, h: number, r: number) {
  for (const s of sides) {
    a.box(p.joint, [x + s * w * 0.5, y, z], [r * 4, r * 2, r * 4]);
    a.beam(p.steel, [x + s * w * 0.5, y, z], [x + s * w * 0.36, y + h, z], r, r, false, 8);
  }
  a.box(grey, [x, y + h, z], [w * 0.77, r * 1.83, r * 2]);
}
function intake(a: Atelier, x: number, y: number, z: number, w: number, h: number) {
  a.box(p.joint, [x, y, z], [0.03, h, w]);
  for (let i = 0; i < 6; i++)
    a.box(p.steel, [x + 0.021, y + h * (i * 0.15 - 0.36), z], [0.022, h * 0.045, w * 0.87], [0, 0, -0.4]);
}
function vent(a: Atelier, x: number, y: number, z: number, w: number, len: number) {
  a.box(p.joint, [x, y, z], [len, 0.032, w]);
  // The end plates carry the transverse pins, face against face.
  for (const s of sides)
    a.box(p.steel, [x, y + 0.034, z + s * w * 0.4825], [len, 0.036, w * 0.035]);
  for (let i = 0; i < 7; i++) {
    const pin: XYZ = [x + len * (i * 0.137 - 0.411), y + 0.045, z];
    revolve(a, 'fin', pin, transverse, 0, 0.65, vaneAngle, () =>
      a.box(grey, pin, [len * 0.044, 0.041, w * 0.93], [0, 0, -0.75]));
  }
}
function stripes(a: Atelier, x: number, y: number, z: number, len: number, color: number = yellow) {
  for (let j = 0; j < 5; j++)
    a.box(
      j % 2 ? p.joint : color,
      [x + (j - 2) * len * 0.179, y, z],
      [len * 0.141, len * 0.245, 0.009],
      [0, 0, -0.54],
    );
}
function pipes(a: Atelier, c: number, r: number, ...pts: XYZ[]) {
  for (let i = 1; i < pts.length; i++) a.beam(c, pts[i - 1]!, pts[i]!, r, r, false, 8);
}
function locker(a: Atelier, x: number, y: number, z: number, w: number, h: number, s: number) {
  a.box(p.joint, [x, y, z], [w, h, 0.035]);
  a.box(grey, [x, y, z + s * 0.021], [w * 0.93, h * 0.89, 0.022]);
  for (const k of sides) a.box(p.slate, [x + k * w * 0.37, y, z + s * 0.037], [0.012, h * 0.65, 0.015]);
  a.lamp(0xe8c288, [x, y + h * 0.32, z + s * 0.034], [w * 0.24, 0.01, 0.004]);
}

/** A replaceable stern cap. Grades change the dimensions and tank casings,
 * leaving other couplings in the same position. */
function tank({ a, fine, fuel }: Yard, x: number, y: number, z: number, r: number) {
  const width = r * (fuel === 3 ? 1.32 : fuel === 2 ? 1.12 : 0.9),
    height = r * (0.43 + 0.23 * fuel);
  const c = fuel === 1 ? honey : fuel === 2 ? 0xa66042 : 0x9eadb8;
  a.hull(c, [
    [x - r, y, height * 0.5, width * 0.64, z],
    [x - 0.67 * r, y, height, width, z],
    [x + r * 0.62, y, height * 0.84, width * 0.86, z],
    [x + r, y, height * 0.24, width * 0.67, z],
  ]);
  if (!fine) return;
  for (let i = 0; i < fuel + 1; i++) {
    const dx = (i / fuel - 0.5) * r * 1.21;
    a.hull(i % 2 ? p.slate : p.brass, [
      [x + dx - 0.06 * r, y, height * 1.045, width * 1.04, z],
      [x + dx + 0.06 * r, y, height * 1.045, width * 1.04, z],
    ]);
  }
  for (const s of sides) {
    const zz = z + s * width * 0.91;
    pipes(
      a,
      p.steel,
      r * 0.105,
      [x - r * 0.76, y - height * 0.4, zz],
      [x - r * 0.7, y, zz],
      [x + r * 0.61, y, zz],
      [x + r * 0.79, y - height * 0.65, zz],
    );
    a.lamp(fuel === 1 ? p.amber : p.blue, [x, y + 0.05, zz + s * 0.028], [r * 0.64, 0.018, 0.021]);
  }
  a.drum(p.slate, [x, y + height * 0.942, z], r * 0.25, r * 0.16, r * 0.22, 12);
  if (fuel === 3)
    for (const s of sides)
      a.box(
        p.steel,
        [x - r * 0.24, y + height * 0.93, z + s * r * 0.47],
        [r * 0.8, r * 0.31, r * 0.099],
        [s * 0.22, 0, -0.1],
      );
}

/** Tug. The pilot cabin, long freight vault, powerplant and saddle tank
 * have independent axes. The drawbar is visible between cabin and vault. */
function tug(yard: Yard) {
  const { a, drive, fine, engine, armor, racks } = yard;
  const z = 0.387,
    pilot = -0.666;
  const c = engine === 1 ? deep : engine === 2 ? 0x267d80 : 0x9a9e9a;
  // Rectangular forward cargo doors inside a double crash cage.
  a.hull(p.carbon, [
    [-0.67, 0, 0.454, 0.54, z],
    [-0.424, 0, 0.605, 0.593, z],
    [2.021, 0, 0.605, 0.593, z],
    [2.14, 0, 0.555, 0.537, z],
  ]);
  const pitch = 0.806 / 8;
  const siding = coat.freight(0xa4502b, -0.009 - 3.5 * pitch, pitch);
  a.box(siding, [0.82, 0, z], [2.42, 1.094, 1.22]);
  a.box(p.joint, [2.131, 0, z], [0.045, 1.063, 1.017]);
  for (const s of sides) {
    const zz = z + s * 0.242;
    const leaf = () => a.box(armor === 3 ? coat.armour(p.slate) : coat.freight(0xad592f, zz, pitch),
      [2.18, 0, zz], [0.044, 0.938, 0.46]);
    if (fine) {
      for (const k of sides)
        a.box(p.steel, [2.165, k * 0.482, z + s * 0.465], [0.066, 0.026, 0.064]);
      revolve(a, 'door', [2.165, 0, z + s * 0.465], vertical, s > 0 ? -1.14 : 0, s < 0 ? 1.14 : 0, f => -s * 1.14 * f.freight, () => {
        leaf();
        for (let j = 0; j < 6; j++)
          a.box(armor === 3 ? p.steel : clay, [2.207, 0.124 * j - 0.31, zz], [0.014, 0.06, 0.372]);
        for (const k of sides) {
          a.beam(grey, [2.235, -0.43, zz + k * 0.143], [2.235, 0.43, zz + k * 0.143], 0.014);
          for (let i = 0; i < 3; i++)
            a.box(p.steel, [2.226, i * 0.381 - 0.381, zz + k * 0.143], [0.052, 0.062, 0.054]);
        }
      });
      a.lamp(p.blue, [2.165, -0.497, z + s * 0.368], [0.024, 0.022, 0.126]);
      a.lamp(p.amber, [2.166, 0.497, z + s * 0.368], [0.022, 0.028, 0.074]);
    } else leaf();
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.009 + i * 0.806;
    a.box(armor < 3 ? coat.freight(yellow, x - 3.5 * pitch, pitch) : coat.armour(grey), [x, 0.581, z], [0.774, 0.09, 0.826]);
    if (fine) {
      brace(a, x, 0.631, z, 0.281, 0.087, 0.024);
      a.box(honey, [x, 0.632, z + 0.29], [0.671, 0.011, 0.061]);
      for (const s of sides) {
        const zz = z + s * 0.624;
        const rib = coat.freight(0x924626, x - 3.5 * pitch, pitch);
        for (let j = 0; j < 8; j++)
          a.box(rib, [x - 0.344 + j * 0.099, 0, zz], [0.044, 0.867, 0.027]);
        for (const sy of sides)
          a.box(
            armor >= 2 ? grey : p.slate,
            [x, 0.489 * sy, zz],
            [0.763, armor >= 2 ? 0.144 : 0.078, 0.083],
          );
        if (armor >= 2)
          a.box(
            coat.armour(armor === 3 ? p.frost : grey),
            [x, 0.011, zz + s * 0.067],
            [0.75, armor === 3 ? 0.836 : 0.44, 0.096],
          );
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.413 + i * 0.81;
    a.box(p.steel, [x, 0, z], [0.051, 1.283, 1.363]);
    if (fine && i < 3)
      for (const s of sides) stripes(a, x + 0.149, -0.361, z + s * (armor === 1 ? 0.647 : 0.753), 0.192);
  }
  if (yard.extension) {
    // The tug carries through-containers under its offset forward hold.
    for (const side of sides) {
      bank(yard, side, 0.78, -0.615, z + side * 0.288, 2.376, 0.535, yard.extension, 3, 0.322);
    }
  } else if (racks > 0) {
    a.box(p.slate, [0.66, -0.724, z], [2.522, 0.2, 1.014]);
    for (let i = 0; i < 4; i++) {
      const x = -0.28 + 0.624 * i;
      a.box(coat.freight(containers[i]!, x, 0.082), [x, -0.774, z], [0.6, 0.234, 1.042]);
    }
  }
  // Bridge offset to port with an uninterrupted view over the load.
  a.hull(p.joint, [
    [-1.661, 0.04, 0.32, 0.271, pilot],
    [-0.252, 0.186, 0.33, 0.449, pilot],
    [1.3, 0.155, 0.265, 0.368, pilot],
    [1.663, 0.09, 0.148, 0.23, pilot],
  ]);
  a.hull(grey, [
    [-1.32, 0.15, 0.265, 0.302, pilot],
    [0.443, 0.223, 0.348, 0.417, pilot],
    [1.227, 0.153, 0.326, 0.385, pilot],
    [1.69, 0.097, 0.14, 0.245, pilot],
  ]);
  a.hull(p.glass, [
    [0.732, 0.3, 0.135, 0.439, pilot],
    [1.181, 0.267, 0.154, 0.404, pilot],
    [1.627, 0.155, 0.082, 0.307, pilot],
    [1.716, 0.136, 0.049, 0.223, pilot],
  ]);
  a.hull(deep, [
    [-0.733, 0.453, 0.078, 0.316, pilot],
    [0.53, 0.492, 0.112, 0.31, pilot],
    [1.141, 0.406, 0.058, 0.253, pilot],
  ]);
  a.box(p.slate, [-0.179, 0.053, -0.259], [0.61, 0.305, 0.352]);
  if (fine) {
    for (const s of sides) {
      for (let i = 0; i < 3; i++) locker(a, -0.435 + i * 0.325, 0.2, pilot + 0.414 * s, 0.294, 0.284, s);
      for (let i = 0; i < 3; i++)
        a.beam(
          p.steel,
          [0.882 + 0.273 * i, 0.422 - 0.05 * i, pilot + s * (0.393 - i * 0.037)],
          [0.994 + 0.273 * i, 0.163 - 0.05 * i, pilot + s * (0.437 - i * 0.045)],
          0.019,
        );
      a.mark('window', () => {
        a.beam(p.ice, [0.868, 0.321, pilot + s * 0.433], [1.19, 0.284, pilot + s * 0.406], 0.011, 0.009, true);
        a.lamp(p.ice, [1.706, 0.051, pilot + s * 0.152], [0.039, 0.014, 0.089]);
      });
    }
    a.beam(p.steel, [1.59, 0.281, pilot], [1.733, 0.094, pilot], 0.018);
    a.drum(p.carbon, [0.658, 0.592, pilot], 0.12, 0.084, 0.093, 16);
    a.drum(p.red, [0.658, 0.635, pilot], 0.079, 0.024, 0.069, 14, undefined, true);
    for (const s of sides) {
      a.beam(
        p.steel,
        [-0.243, 0.538, pilot + s * 0.194],
        [-0.443, 0.886 + s * 0.086, pilot + s * 0.273],
        0.023,
        0.008,
      );
      a.ball(p.lime, [-0.443, 0.886 + s * 0.086, pilot + s * 0.273], [0.017, 0.017, 0.017], true);
    }
  }
  // Twin-chambered cast drive shroud. Auxiliary jets straddle the load.
  tank(yard, -1.147, 0.403, pilot, 0.385);
  a.hull(c, [
    [-1.964, 0, 0.414, 0.495, z],
    [-1.742, 0.028, 0.577, 0.676, z],
    [-1.077, 0.074, 0.634, 0.676, z],
    [-0.683, 0.08, 0.56, 0.63, z],
    [-0.448, 0.01, 0.392, 0.6, z],
  ]);
  for (const sy of sides) drive(-2.223, sy * 0.266, z, 0.245);
  drive(-1.999, 0.034, pilot, 0.293);
  if (!fine) return;
  vent(a, -1.264, 0.704, z, 0.364, 0.481);
  for (const s of sides) {
    const zz = z + 0.667 * s;
    a.beam(p.steel, [-1.412, 0.027, zz], [-1.412, 0.027, zz + s * 0.095], 0.28, 0.236, false, 18);
    a.beam(
      p.joint,
      [-1.412, 0.027, zz + s * 0.094],
      [-1.412, 0.027, zz + s * 0.124],
      0.21,
      0.19,
      false,
      18,
    );
    a.beam(
      engine === 3 ? p.red : p.blue,
      [-1.412, 0.027, zz + s * 0.125],
      [-1.412, 0.027, zz + s * 0.146],
      0.119,
      0.09,
      true,
      18,
    );
    for (let i = 0; i < 4; i++) a.lamp(p.blue, [-0.728, -0.148 + i * 0.094, zz], [0.143, 0.019, 0.019]);
    pipes(
      a,
      p.carbon,
      0.042,
      [-1.841, -0.02, zz],
      [-1.832, -0.419, zz],
      [-1.57, -0.654, zz],
      [-1.213, -0.61, zz],
      [-1.042, -0.293, zz],
    );
    for (let i = 0; i < engine; i++)
      a.box(p.steel, [-1.448 + i * 0.194, 0.543, z + s * 0.486], [0.084, 0.178, 0.354], [s * 0.622, 0, 0]);
  }
}

/** A pair of independently supported load frames. A visible door is an
 * exterior panel of the rack, unrelated to the server's packing unit. */
function bank(
  yard: Yard,
  s: number,
  x: number,
  top: number,
  z: number,
  length: number,
  width: number,
  rows: number,
  bays: number,
  step: number,
) {
  const { a, armor, fine } = yard;
  const dx = length / bays;
  const h = step * rows,
    edge = z + s * width * 0.5,
    front = x + 0.5 * length;
  a.box(p.joint, [x, top - h * 0.5, z], [length, h, width]);
  for (let i = 0; i < bays; i++) {
    const xx = x - length * 0.5 + dx * (i + 0.5);
    for (let j = 0; j < rows; j++) {
      const y = top - step * (j + 0.5);
      const c = containers[(i * 3 + j * 5 + (s > 0 ? 0 : 3)) % containers.length]!;
      if (!fine) {
        a.box(c, [xx, y, z], [dx * 0.977, step * 0.94, width + 0.026]);
        continue;
      }
      const sheet = coat.freight(c, xx - dx * 3.5 * 0.117, dx * 0.117);
      a.box(sheet, [xx, y, z], [dx - 0.018, step - 0.012, width + 0.024]);
      for (let k = 0; k < 8; k++)
        a.box(sheet, [xx + dx * (k - 3.5) * 0.117, y, edge + 0.014 * s], [dx * 0.047, step * 0.85, 0.013]);
      if ((j + 3 * i) % 4 === 1) {
        a.box(grey, [xx - 0.028, y, edge + 0.023 * s], [dx * 0.35, step * 0.204, 0.006]);
        a.box(p.joint, [xx + dx * 0.224, y, edge + 0.024 * s], [dx * 0.15, step * 0.39, 0.006]);
      }
      if (i === bays - 1) {
        for (const half of sides) {
          const zz = z + half * 0.248 * width;
          a.box(sheet, [front + 0.01, y, zz], [0.032, step - 0.018, width * 0.487]);
          for (const k of sides)
            a.box(grey, [front + 0.027, y, zz + k * 0.151 * width], [0.012, step * 0.82, 0.009]);
          a.box(p.steel, [front + 0.032, y - 0.038, zz], [0.014, 0.011, width * 0.24]);
        }
      }
    }
    if (fine) {
      const zz = edge + 0.043 * s;
      a.box(p.carbon, [xx + dx * 0.5, top - h * 0.5, zz], [0.024, h + 0.072, 0.057]);
      if (armor >= 2) a.box(coat.armour(grey), [xx, top - h, zz], [dx - 0.017, 0.116, 0.077]);
      if (armor === 3)
        a.box(coat.armour(p.steel), [xx + dx * 0.5, top - h * 0.5, zz + 0.027 * s], [0.111, h - 0.15, 0.095]);
      if (i % 2 === 0) a.lamp(p.amber, [xx, top + 0.018, zz], [0.061, 0.014, 0.025]);
    }
  }
  for (const height of [top, top - h]) {
    a.box(p.slate, [x, height, z], [length + 0.109, 0.073, width + 0.106]);
    a.box(honey, [x, height, edge + s * 0.059], [length + 0.072, 0.023, 0.032]);
    if (fine)
      for (const d of sides)
        a.box(p.steel, [front + 0.056, height, z + width * d * 0.462], [0.022, 0.094, 0.084]);
  }
  if (fine && armor > 1) {
    for (const sy of sides)
      a.box(
        coat.armour(grey),
        [front + 0.067, top - h * 0.5, z + sy * width * 0.41],
        [0.048, h - 0.012, armor === 3 ? 0.168 : 0.076],
      );
    if (armor === 3)
      for (let i = 0; i < rows; i++) {
        a.lamp(
          p.lime,
          [front + 0.093, top - step * (i + 0.5), z + s * width * 0.41],
          [0.006, 0.015, 0.037],
        );
      }
  }
}
function runner(yard: Yard) {
  const { a, drive, armor, engine, fine, racks } = yard;
  // Shoulder engines sit above an extensible, underslung load.
  a.hull(p.carbon, [
    [-2.15, 0.016, 0.287, 0.36],
    [-1.49, 0.051, 0.417, 0.477],
    [0.975, -0.012, 0.424, 0.443],
    [2.179, -0.107, 0.351, 0.291],
  ]);
  a.hull(yellow, [
    [-1.616, 0.059, 0.418, 0.421],
    [-0.747, 0.157, 0.45, 0.471],
    [0.692, 0.137, 0.506, 0.502],
    [1.028, 0.084, 0.44, 0.47],
    [2.26, -0.036, 0.327, 0.316],
  ]);
  a.hull(honey, [
    [-1.401, 0.482, 0.082, 0.305],
    [0.644, 0.564, 0.091, 0.336],
    [1.154, 0.368, 0.087, 0.344],
    [1.989, 0.236, 0.081, 0.244],
  ]);
  a.hull(clay, [
    [0.95, 0.016, 0.306, 0.484],
    [2.133, -0.061, 0.288, 0.352],
    [2.319, -0.074, 0.243, 0.291],
  ]);
  a.hull(p.glass, [
    [1.31, 0.102, 0.107, 0.46],
    [2.117, 0.027, 0.103, 0.365],
    [2.349, -0.022, 0.079, 0.297],
  ]);
  a.hull(armor >= 3 ? coat.armour(p.steel) : yellow, [
    [1.294, 0.211, 0.079, 0.451],
    [2.141, 0.135, 0.074, 0.37],
    [2.366, 0.05, 0.041, 0.301],
  ]);
  a.hull(armor >= 2 ? coat.armour(grey) : honey, [
    [0.92, -0.251, 0.146, 0.476],
    [2.185, -0.218, 0.183, 0.367],
    [2.362, -0.165, 0.108, 0.307],
  ]);
  a.mark('window', () => a.lamp(p.blue, [2.356, -0.06, 0], [0.022, 0.036, 0.414]));
  const c = engine === 1 ? honey : engine === 2 ? 0xa66957 : grey;
  tank(yard, -1.774, 0.242, 0, 0.478);
  for (const s of sides) {
    const zz = 1.189 * s;
    bank(yard, s, 0.262, -0.416, s * 0.224, 2.526, 0.369, 1 + Math.min(2, racks) + yard.extension, 5, 0.188);
    a.hull(p.slate, [
      [-1.39, 0.11, 0.14, 0.587, s * 0.781],
      [-1.148, 0.137, 0.199, 0.572, s * 0.786],
      [-0.643, 0.166, 0.218, 0.534, s * 0.797],
      [-0.381, 0.169, 0.106, 0.5, s * 0.812],
    ]);
    a.box(armor >= 3 ? grey : clay, [-0.859, 0.289, 0.703 * s], [0.635, 0.19, 0.587]);
    a.hull(c, [
      [-1.902, 0.108, 0.27, 0.249, zz],
      [-1.413, 0.119, 0.356, 0.309, zz],
      [-0.177, 0.085, 0.452, 0.354, zz],
      [0.152, 0.031, 0.41, 0.328, zz],
      [0.363, -0.074, 0.229, 0.305, zz],
    ]);
    drive(-2.082, 0.131, zz, 0.234 + 0.023 * engine);
    if (!fine) continue;
    intake(a, 0.362, -0.047, zz, 0.48, 0.39);
    a.lamp(engine === 2 ? p.lime : p.amber, [0.39, 0.162, zz], [0.015, 0.024, 0.314]);
    a.box(p.slate, [-0.681, 0.085, zz + s * 0.329], [0.812, 0.151, 0.078]);
    stripes(a, -0.736, 0.083, zz + s * 0.371, 0.366);
    for (let i = 0; i < engine; i++)
      a.box(
        engine === 1 ? yellow : p.steel,
        [-0.443 - 0.282 * i, 0.505 - i * 0.018, zz],
        [0.209, 0.09 + 0.025 * engine, 0.439],
        [0, 0, 0.16],
      );
    if (engine > 1) {
      a.lamp(p.blue, [-0.85, 0.349, zz + s * 0.285], [1.169, 0.018, 0.024], [0, 0, 0.09]);
      a.box(deep, [-1.468, -0.247, zz + s * 0.19], [0.577, 0.462, 0.093], [s * 0.38, 0.08, -0.32]);
    }
    for (let i = 0; i < 4; i++)
      a.box(p.carbon, [-1.298 + i * 0.274, 0.427 + i * 0.032, zz], [0.044, 0.095, 0.513], [0, 0, 0.086]);
    a.lamp(s > 0 ? p.red : p.lime, [-1.434, 0.088, zz + s * 0.307], [0.12, 0.021, 0.022]);
    for (let j = 0; j < 3; j++) {
      const x = 0.033 + j * 0.352;
      a.box(armor === 1 ? yellow : coat.armour(grey), [x, 0.052, s * 0.503], [0.326, 0.412, 0.071], [0, 0.029 * s, 0]);
      a.box(armor === 1 ? clay : p.steel, [x, 0.038, s * 0.543], [0.33, 0.056, 0.016], [0, 0, -0.12]);
      if (armor > 1) locker(a, x, 0.062, 0.541 * s, 0.266, 0.292, s);
    }
    for (let j = 0; j < 5; j++)
      a.box(
        p.steel,
        [1.34 + 0.188 * j, 0.09 - 0.021 * j, s * (0.459 - j * 0.022)],
        [0.028, 0.211, 0.028],
        [0.014, 0, -0.266],
      );
    for (let j = 0; j < 4; j++)
      a.lamp(
        j === 1 ? p.amber : p.red,
        [1.516 + 0.14 * j, -0.179 - 0.011 * j, s * (0.426 - j * 0.017)],
        [0.082, 0.021, 0.017],
      );
    if (armor === 3 && s > 0)
      for (let i = 0; i < 5; i++)
        a.box(grey, [-1.123 + i * 0.398, 0.642, 0], [0.382, 0.061, 0.699], [0, 0, 0.053]);
    pipes(
      a,
      p.brass,
      0.023,
      [-1.963, 0.103, s * 0.398],
      [-1.297, 0.113, s * 0.471],
      [-0.928, 0.335, s * 0.625],
      [-0.792, 0.335, s * 1.133],
    );
  }
  if (!fine) return;
  vent(a, 0.236, armor === 3 ? 0.688 : 0.648, 0, 0.402, 0.589);
  for (let i = 0; i < 6; i++)
    a.lamp(i % 3 ? p.ice : p.amber, [2.351, 0.018, (i - 2.5) * 0.082], [0.02, 0.014, 0.066]);
  for (const s of sides)
    a.beam(p.steel, [-1.243, 0.521, s * 0.172], [-1.521, 0.894, s * 0.226], 0.023, 0.008);
  a.ball(p.lime, [-1.521, 0.894, 0.226], [0.021, 0.021, 0.021], true);
}

/** Heavy carrier. The four thrusters are outboard of the rack width.
 * External jib arms lift the cargo through a central longitudinal well. */
function carrier(yard: Yard) {
  const { a, fine, drive, armor, engine, racks } = yard;
  const c = engine === 1 ? grey : engine === 2 ? 0xa35f49 : 0x25736e;
  // Girder and aft manifold.
  a.hull(p.carbon, [
    [-2.014, 0.133, 0.351, 0.54],
    [-1.533, 0.139, 0.54, 0.812],
    [-1.149, 0.139, 0.463, 0.817],
    [-0.842, 0.284, 0.174, 0.531],
    [1.989, 0.231, 0.158, 0.296],
  ]);
  a.hull(0xb1793f, [
    [-1.956, 0.22, 0.306, 0.598],
    [-1.628, 0.271, 0.479, 0.827],
    [-1.266, 0.253, 0.401, 0.845],
    [-0.97, 0.325, 0.167, 0.724],
  ]);
  tank(yard, -1.482, 0.686, 0, 0.346);
  for (const s of sides) {
    const z = s * 0.493;
    bank(yard, s, 0.321, 0.254, z, 2.911, 0.669, 4 + Math.min(2, Math.ceil(racks / 2)) + 2 * yard.extension, 6, 0.219);
    a.box(p.carbon, [0.27, 0.342, z], [3.154, 0.186, 0.642]);
    a.box(p.steel, [0.244, 0.407, z + s * 0.24], [3.331, 0.103, 0.182]);
    a.box(honey, [0.286, 0.427, z - s * 0.116], [3.241, 0.162, 0.384]);
    for (const sy of sides) {
      const y = 0.126 + sy * 0.716,
        zz = s * 1.022;
      a.beam(p.slate, [-1.505, 0.129, s * 0.279], [-1.599, y, zz], 0.237, 0.177, false, 8);
      a.beam(
        armor === 1 ? honey : p.steel,
        [-1.536, 0.151 + sy * 0.29, s * 0.641],
        [-1.608, y, zz],
        0.254,
        0.223,
        false,
        8,
      );
      a.hull(c, [
        [-2.157, y, 0.213, 0.232, zz],
        [-1.896, y, 0.271, 0.278, zz],
        [-1.561, y, 0.262, 0.275, zz],
        [-1.387, y, 0.194, 0.219, zz],
      ]);
      drive(-2.282, y, zz, 0.171 + engine * 0.027);
      if (!fine) continue;
      intake(a, -1.388, y, zz, 0.304, 0.294);
      for (let j = 0; j < engine; j++)
        a.box(p.steel, [-2.013 + j * 0.183, y, zz], [0.058, 0.503, 0.529], [s * sy * 0.763, 0, 0]);
      a.lamp(engine === 3 ? p.amber : p.blue, [-1.786, y + 0.023, zz + s * 0.281], [0.208, 0.024, 0.021]);
      if (engine >= 2)
        a.box(
          c,
          [-1.914, y + sy * 0.261, zz + s * 0.05],
          [0.346, 0.117, 0.244],
          [s * sy * 0.36, 0, -0.12],
        );
      pipes(
        a,
        p.brass,
        0.026,
        [-1.367, 0.277, s * 0.759],
        [-1.368, 0.116 + 0.511 * sy, s * 0.911],
        [-1.651, y, zz],
      );
    }
    if (!fine) continue;
    for (let i = 0; i < 8; i++) {
      a.box(yellow, [-0.918 + i * 0.349, 0.514, z - s * 0.118], [0.332, 0.042, 0.298]);
      a.box(p.slate, [-0.906 + i * 0.349, 0.463, z + s * 0.199], [0.249, 0.03, 0.146]);
    }
    for (let i = 0; i < 3; i++) {
      const x = -0.682 + 0.872 * i,
        zz = z + s * 0.165;
      a.drum(p.steel, [x, 0.495, zz], 0.097, 0.098, 0.079, 10);
      revolve(a, 'jib', [x, 0.548, zz], vertical, -0.7, 0.7, f => -s * 0.7 * f.crane, () => {
        a.drum(yellow, [x, 0.559, zz], 0.074, 0.03, 0.068, 10);
        const n: XYZ = [x - 0.111, 0.711, zz + 0.035 * s];
        a.beam(p.slate, [x, 0.608, zz], n, 0.053, 0.041);
        a.beam(honey, n, [x + 0.162, 0.761, zz + 0.042 * s], 0.044, 0.037);
        a.beam(
          p.carbon,
          [x + 0.162, 0.761, zz + 0.042 * s],
          [x + 0.209, 0.665, zz + 0.042 * s],
          0.036,
          0.022,
        );
        a.beam(
          p.steel,
          [x + 0.014, 0.588, zz + 0.012 * s],
          [x + 0.051, 0.719, zz + 0.048 * s],
          0.022,
          0.018,
        );
        a.beam(p.steel, [x + 0.162, 0.719, zz + 0.042 * s], [x + 0.162, 0.588, zz + 0.042 * s], 0.005);
        a.lamp(p.amber, [x - 0.111, 0.751, zz + 0.035 * s], [0.041, 0.014, 0.025]);
      });
    }
    for (let i = 0; i < 14; i++) {
      const xx = -0.902 + i * 0.191;
      a.box(p.steel, [xx, 0.351, 0.824 * s], [0.012, 0.154, 0.015]);
      a.lamp(i % 3 ? p.ice : p.amber, [xx, 0.361, 0.828 * s], [0.056, 0.016, 0.009]);
    }
    a.beam(p.steel, [-1.79, -0.08, 0.713 * s], [-1.977, -0.48, s * 1.37], 0.019, 0.008);
    a.ball(s > 0 ? p.red : p.lime, [-1.977, -0.48, s * 1.37], [0.014, 0.014, 0.014], true);
  }
  // Cantilevered command deck with curved laminated glazing.
  a.hull(grey, [
    [1.637, 0.222, 0.242, 0.292],
    [1.84, 0.216, 0.316, 0.421],
    [2.127, 0.295, 0.168, 0.363],
  ]);
  a.hull(p.joint, [
    [1.685, 0.47, 0.105, 0.569],
    [1.82, 0.461, 0.123, 0.952],
    [2.108, 0.458, 0.127, 0.953],
    [2.318, 0.452, 0.094, 0.609],
    [2.399, 0.423, 0.064, 0.242],
  ]);
  a.hull(p.glass, [
    [1.837, 0.483, 0.064, 0.961],
    [2.128, 0.48, 0.071, 0.962],
    [2.332, 0.463, 0.061, 0.612],
    [2.414, 0.428, 0.037, 0.24],
  ]);
  a.hull(coat.cladding(p.pearl), [
    [1.674, 0.561, 0.051, 0.568],
    [1.817, 0.574, 0.084, 0.962],
    [2.13, 0.572, 0.084, 0.965],
    [2.352, 0.533, 0.052, 0.615],
    [2.421, 0.476, 0.031, 0.239],
  ]);
  if (!fine) return;
  for (const s of sides) {
    const z = 0.39 * s;
    a.hull(grey, [
      [1.82, 0.648, 0.019, 0.168, z],
      [1.913, 0.686, 0.076, 0.183, z],
      [2.125, 0.674, 0.056, 0.152, z],
      [2.266, 0.619, 0.023, 0.129, z],
    ]);
    a.lamp(p.red, [2.258, 0.629, z], [0.034, 0.017, 0.106]);
    for (let i = 0; i < 5; i++)
      a.box(p.slate, [1.887 + i * 0.057, 0.493, s * 0.961], [0.013, 0.16, 0.017]);
    a.mark('window', () => {
      for (let i = 0; i < 7; i++)
        a.lamp(
          i === 3 ? p.amber : p.blue,
          [2.409 - 0.0127 * i, 0.435 + i * 0.003, s * (0.259 + 0.055 * i)],
          [0.016, 0.031, 0.041],
          [0, -s * 0.241, 0],
        );
      for (let i = 0; i < 6; i++)
        a.lamp(
          p.ice,
          [2.336 - i * 0.035, 0.453, s * (0.618 + 0.058 * i)],
          [0.016, 0.03, 0.043],
          [0, -s * 0.52, 0],
        );
    });
    for (let j = 0; j < 5; j++) a.box(p.slate, [2.127, 0.197 + 0.039 * j, s * 0.236], [0.03, 0.013, 0.21]);
  }
  vent(a, 1.968, 0.65, 0, 0.269, 0.352);
  a.mark('window', () => {
    for (let i = 0; i < 10; i++)
      a.lamp(i % 5 ? p.blue : p.amber, [2.416, 0.431, -0.213 + i * 0.047], [0.017, 0.027, 0.039]);
  });
}

/** One manufacturer stamp per vessel. Vector type on a coated metal
 * placard follows the hull and its light, including in the turntable. */
export function addRegistry(root: T.Group, rank: number) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('canvas');
  el.width = 768;
  el.height = 160;
  const ctx = el.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = rank === 2 ? '#b46929' : '#202b32';
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = '#c2b190';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 756, 148);
  ctx.fillStyle = '#efe5c3';
  ctx.font = 'italic 900 91px sans-serif';
  ctx.fillText('C • TRANS', 32, 114);
  ctx.fillStyle = '#f8b43d';
  ctx.fillRect(550, 26, 180, 108);
  ctx.fillStyle = '#232b2e';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('0' + rank, 585, 109);
  const texture = new T.CanvasTexture(el);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const plate = new T.MeshStandardMaterial({ map: texture, roughness: 0.46, metalness: 0.37 });
  for (const s of sides) {
    const w = rank === 1 ? 1.372 : rank === 2 ? 0.722 : 0.62;
    const label = new T.Mesh(new T.PlaneGeometry(w, w / 4.8), plate);
    if (rank === 1) label.position.set(0.82, 0.045, 0.387 + s * 1.015 * 0.759);
    else if (rank === 2) label.position.set(0.348, 0.04, s * 0.587);
    else label.position.set(0.284, 0.347, 0.849 * s);
    label.rotation.y = s === 1 ? 0 : Math.PI;
    label.receiveShadow = true;
    root.add(label);
  }
}

export function buildFreighter(
  a: Atelier,
  drive: Drive,
  rank: number,
  fine: boolean,
  levels: Record<string, number>,
  accessories: readonly string[],
) {
  const yard = {
    a,
    drive,
    fine,
    armor: levels.armor || 1,
    fuel: levels.fuel || 1,
    engine: levels.engine || 1,
    extension: levels.cargo === 1 || levels.cargo === 2 ? levels.cargo : 0,
    racks: accessories.filter((k) =>
      ['cargo_netting', 'berth_module', 'ore_hopper'].includes(k.replace(/_enhanced$/, '')),
    ).length,
  };
  if (rank === 1) tug(yard);
  else if (rank === 2) runner(yard);
  else carrier(yard);
}
