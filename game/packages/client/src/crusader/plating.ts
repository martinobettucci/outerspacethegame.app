/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import * as T from 'three';
import { paint as p, TAU } from '../scenes/three/atelier';
import { Kit } from '../scenes/three/sideview/kit';
import { levels } from './layout';

export const sides = [-1, 1] as const;
const bare = { bevel: 0 };
const copper = 0xbd683c;
const bone = 0xcac1ab;
const rust = 0x843622;
const dark = 0x242c38;
export const light = (ink: number, power = 2.2) => new T.Color(ink).multiplyScalar(power);

/** A strake cut to the plan in X,Z. The upper faces of all three prows
 * carry equipment. The lower sheets recede towards the armoured belly. */
function strake(k: Kit, colour: number, top: number, depth: number, outline: number[][]) {
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x!, -z!)));
  const sheet = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  sheet.rotateX(-Math.PI / 2).translate(0, top - depth, 0);
  k.add('panel', colour, sheet);
}

function rail(k: Kit, x: number, y: number, z: number, length: number) {
  for (const rise of [0.48, 1.04]) k.rod('steel', bone, [x, y + rise, z], [x + length, y + rise, z], 0.058, 0.058, 6);
  for (let j = 0; j <= length; j += 3)
    k.box('paint', j % 12 ? p.steel : p.ochre, [x + j, y + 0.51, z], [0.09, 1.02, 0.11], bare);
}

/** Plated pressure hull. No surface tile extends beyond the knuckles of
 * the fork. The two dark slots alongside the bridge are open to the keel. */
export function plating() {
  const k = new Kit();
  k.part('keel', () => {
    strake(k, dark, -2, 12, [[-89, -35], [24, -33], [85, -19], [125, -6], [129, 0],
      [125, 6], [85, 19], [24, 33], [-89, 35]]);
    strake(k, p.slate, -14, 4, [[-83, -23], [-16, -24], [91, -5], [118, 0], [91, 5], [-16, 24], [-83, 23]]);
    strake(k, p.carbon, -18, 3.2, [[-74, -9], [18, -10], [92, 0], [18, 10], [-74, 9]]);
    strake(k, p.steel, 0, 3.4, [[-89, -20], [75, -20], [126, -10], [136, -4], [136, 4], [126, 10], [75, 20], [-89, 20]]);
    // The spine rises above the recessed power and coolant lines.
    k.box('shade', dark, [-3, 2.83, 0], [172, 5.66, 34], { bevel: 0.55 });
    k.box('steel', p.slate, [-3, 5.78, 0], [172, 0.24, 34]);
    k.box('machine', p.steel, [-3, 6.15, 0], [171.9, 0.5, 33.8]);
    for (let i = 0; i < 17; i++) {
      const x = -83 + i * 10;
      k.box('panel', i % 4 === 3 ? 0x899096 : 0x78838a, [x, 6.45, 0], [9.94, 0.1, 25.3]);
    }
    for (const s of sides) {
      const apron = s > 0, y = apron ? levels.port : levels.industry;
      const outside = [[-89, 20.25], [-89, 40], [-82, 49.5], [64, 49.5], [84, 48], [99, 40],
        [115, 34], [122, 30], [122, 25], [111, 21], [83, 17.5]];
      strake(k, dark, -9, 4.5, [[-87, 22], [-86, 39], [-77, 46], [51, 46], [99, 34], [112, 28],
        [73, 20], [-23, 18]].map(([x, z]) => [x!, s * z!]));
      strake(k, p.slate, 0, 9, outside.map(([x, z]) => [x!, s * z!]));
      // Stepped flight and industrial decks with a continuous flashing at their foot.
      k.box('shade', dark, [-2, (y - 0.3) / 2, 35 * s], [172, y - 0.3, 27.8]);
      for (let i = 0; i < 20; i++) {
        const x = -83.7 + 8.6 * i;
        k.box('panel', apron ? (i % 3 ? 0x647382 : p.steel) : 0x59646b,
          [x, y - 0.15, s * 35], [8.52, 0.3, 27.7]);
        // Each armour skirt has its own lap plate and recessed warning line.
        k.box('shade', dark, [x, -5, s * 49.5], [8.46, 7.8, 0.46]);
        k.box('panel', i === 4 || i === 15 ? rust : i % 3 ? 0x859097 : 0x606d79,
          [x, -2.9, s * 50], [8.23, 4.4, 0.91], { rot: [-0.15 * s, 0, 0], bevel: 0.24 });
        k.box('steel', p.joint, [x, -6.73, s * 50], [6.8, 1.83, 0.65]);
        for (let b = -2; b <= 2; b++)
          k.box('paint', b ? p.steel : copper, [x + b * 1.18, -6.72, s * 50.39], [0.62, 1.38, 0.24], { rot: [0, 0, 0.24] });
        k.box('lamp', light(i % 5 === 0 ? p.amber : p.ice), [x, -0.51, s * 49.72], [3.7, 0.16, 0.13], bare);
        k.box('steel', p.steel, [x, -9.32, s * 47], [7.6, 0.7, 4.7]);
        k.box('machine', p.carbon, [x, 2.79, 17 * s], [7.2, 4.86, 0.44]);
        k.box('lamp', light(p.amber, 1.5), [x + 2.3, 4.7, 17.27 * s], [1.32, 0.21, 0.12], bare);
      }
      if (!apron) {
        for (const z of [-41, -29]) for (const x of [-31, -23, -15]) {
          k.box('tiles', dark, [x, y + 0.11, z], [7.6, 0.22, 10.5]);
          for (const edge of sides) {
            k.box('paint', p.ochre, [x + edge * 3.64, y + 0.25, z], [0.2, 0.06, 10.45], bare);
            k.box('steel', p.steel, [x, y + 0.38, z + edge * 4.93], [6.9, 0.32, 0.51]);
          }
        }
      }
      // Two service trenches. Separate longitudinal rails and periodic overbridges.
      for (let i = 0; i < 4; i++) {
        const z = s * (17.95 + i * 0.79), r = i % 2 ? 0.24 : 0.32;
        k.rod('steel', i === 1 ? copper : p.steel, [-88, 0.44, z], [81, 0.44, z], r, r, 8);
        for (let j = 0; j < 11; j++) {
          const x = -84 + j * 16;
          k.rod('paint', j % 3 ? p.slate : p.ochre, [x, 0.44, z], [x + 0.3, 0.44, z], r + 0.06, r + 0.06, 8);
        }
      }
      for (const x of [-82, -58, -34, -10, 14, 38, 62, 79]) {
        k.box('machine', p.slate, [x, 3.27, s * 19.1], [3.9, 4.7, 3.85], { bevel: 0.26 });
        k.box('panel', x === 14 ? rust : p.frost, [x, 5.97, s * 19], [4.1, 0.7, 4.15]);
        for (let j = 0; j < 4; j++)
          k.box('steel', p.steel, [x, 6.35, s * (17.45 + j)], [3.99, 0.14, 0.35]);
      }
      // A sealed promenade and outer handrail. Level and unobstructed under the feet.
      k.box('tiles', 0x38414a, [-3, 6.45, 14.54 * s], [171.8, 0.1, 3.72], bare);
      for (const z of [12.79, 15.65]) k.box('paint', p.ochre, [-3, 6.508, z * s], [170, 0.016, 0.11], bare);
      for (let i = 0; i < 7; i++) rail(k, -79 + i * 24, 6.5, s * 16.27, 18);
      for (let j = 0; j < 41; j++)
        k.box('paint', bone, [-83 + j * 4, 6.512, s * 15.34], [1.46, 0.024, 0.08], bare);
      k.box('steel', p.joint, [-2, y + 0.16, s * 48.48], [168, 0.32, 0.45]);
      for (let j = 0; j < 17; j++)
        k.box('lamp', light(s > 0 ? p.red : p.blue), [-81 + j * 10, y + 0.38, s * 48.48], [1.22, 0.12, 0.25], bare);
      // The forward spurs end in recessed axial tubes, well ahead of the mounts.
      for (let i = 0; i < 2; i++) {
        const z = (26 + i * 4) * s, r = i ? 1.16 : 1.58;
        k.rod('steel', p.joint, [107, -2, z], [124, -2, z], r, r, 14);
        k.rod('paint', p.slate, [109, -2, z], [116, -2, z], r * 1.2, r * 1.2, 14);
        k.rod('steel', copper, [119, -2, z], [122, -2, z], r * 1.14, r * 1.14, 14);
        k.rod('lamp', light(p.blue), [124, -2, z], [124.06, -2, z], r / 2, r / 2, 14);
      }
      for (let i = 0; i < 6; i++)
        k.box('panel', i === 2 ? rust : p.steel, [110 + i * 1.66, 0.42, 28.1 * s], [1.38, 0.84, 10 - i * 0.97]);
    }
  });
  return k;
}

/** A cluster of main and vernier engines with common plumbing. */
export const bells: [number, number, number][] = [[-4.5, 0, 5], ...sides.flatMap((s): [number, number, number][] =>
  [[1.7, s * 9.5, 4.1], [-1.4, s * 24.7, 6], [-5.1, s * 35, 2.75]])];

export function drive(k: Kit) {
  k.box('shade', dark, [-91.5, -0.5, 0], [5, 18, 77], { bevel: 1.2 });
  for (const [y, z, r] of bells) {
    const aft = -114.8;
    k.rod('machine', p.steel, [-94, y, z], [aft + 6.2, y, z], r * 0.88, r * 1.07, 18);
    k.rod('tiles', dark, [aft + 7, y, z], [aft, y, z], r, r * 1.17, 18);
    for (let j = 0; j < 4; j++) {
      const x = -100 - j * 4.5;
      k.rod('steel', j === 1 ? copper : p.slate, [x, y, z], [x - 0.9, y, z], r * 1.11, r * 1.11, 18);
    }
    for (let j = 0; j < 16; j++) {
      const a = TAU * j / 16, c = Math.cos(a) * r, b = Math.sin(a) * r;
      k.rod('steel', j % 4 === 0 ? copper : p.frost, [-102, y + c, z + b],
        [aft, y + c * 1.16, z + b * 1.16], r * 0.055, r * 0.074, 6);
    }
    k.rod('paint', p.joint, [aft, y, z], [aft - 0.18, y, z], r * 0.87, r * 0.93, 18);
  }
  for (const s of sides) {
    // Tall heat exchangers run lengthwise above the engine room.
    k.box('tiles', p.carbon, [-100, 8, s * 22], [15.8, 1.4, 28]);
    for (let j = 0; j < 14; j++) {
      const z = (9 + j * 2) * s;
      k.box('steel', j % 4 === 1 ? copper : p.steel, [-100, 10.36, z], [14, 3.26, 0.4],
        { rot: [0, 0, -0.09], bevel: 0.1 });
      k.box('paint', p.frost, [-100, 11.96, z], [14, 0.22, 0.49], { rot: [0, 0, -0.09] });
    }
  }
}
