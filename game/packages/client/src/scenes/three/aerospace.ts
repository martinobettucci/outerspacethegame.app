/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { Atelier, coat, paint as p, TAU, randomFrom, seedOf, type XYZ } from './atelier';

import { gunAngle, revolve, transverse, vaneAngle, vertical, watchAngle } from './hullMechanism';

const signs = [-1, 1];
const roll: XYZ = [0, Math.PI * 0.5, 0];
const iron = 0x8c9393,
  titanium = 0xd6cdbc,
  copper = 0xb57b4d,
  oxide = 0x923925,
  charcoal = 0x323d45;
type Frame = [number, number, number, number, number?];
type Thruster = (x: number, y: number, z: number, r: number) => void;

/** Cable race around a run of longerons. Each bend overlaps the next to
 * avoid daylight through a junction. */
function conduit(a: Atelier, path: XYZ[], r: number, c: number) {
  for (let i = 1; i < path.length; i++) {
    a.beam(c, path[i - 1]!, path[i]!, r, r, false, 7);
    if (i < path.length - 1) a.ball(c, path[i]!, [r * 1.12, r * 1.12, r * 1.12]);
  }
}

function rivetLine(a: Atelier, x: number, y: number, z: number, n: number, step: number) {
  for (let i = 0; i < n; i++) a.drum(p.steel, [x + i * step, y, z], 0.007, 0.005, 0.006, 6);
}

/** Fenestration is a scale cue. Alternate single lit cabins with dark
 * gaps and contiguous groups looking out from a recessed observation deck. */
function cabins(
  a: Atelier,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  n: number,
  seed: string,
) {
  const rand = randomFrom(seedOf(seed));
  const s = z < 0 ? -1 : 1;
  a.box(p.joint, [x, y, z], [w, 0.014 + h, 0.017]);
  for (let i = 0; i < n; i++) {
    const t = x + w * ((i + 0.5) / n - 0.5),
      warm = rand();
    if (warm < 0.26) continue;
    a.mark('window', () => {
      a.lamp(
        warm < 0.34 ? p.ice : warm < 0.6 ? 0xffdda2 : 0xffa653,
        [t, y, z + s * 0.009],
        [(w * (0.36 + rand() * 0.45)) / n, h, 0.003],
      );
    });
  }
}

function mast(a: Atelier, x: number, y: number, z: number, h: number) {
  a.drum(p.slate, [x, y + h * 0.17, z], h * 0.085, h * 0.34, h * 0.05, 8);
  revolve(a, 'mast', [x, y, z], vertical, -0.65, 0.65, watchAngle, () => {
    a.beam(p.frost, [x, y + h * 0.34, z], [x, y + h, z], h * 0.031, h * 0.008);
    for (let j = 0; j < 3; j++) {
      const r = h * (0.185 - j * 0.046);
      a.box(j === 1 ? p.ochre : p.steel, [x, y + h * (0.37 + j * 0.148), z], [h * 0.06, h * 0.036, r * 2]);
    }
    a.ball(p.red, [x, y + h, z], [0.009, 0.008, 0.009], true);
  });
}

/** Cooled axial weapon with ceramic outer jacket, receiver, brake rings
 * and narrow power indicator. */
function driver(a: Atelier, x: number, y: number, z: number, r: number, span: number, hot: number) {
  const barrel = (c: number, at: number, end: number, base: number, tip = base, lit = false) =>
    a.beam(c, [x + at * span, y, z], [x + end * span, y, z], base * r, tip * r, lit, 12);
  barrel(p.joint, 0, 1, 0.98, 0.58);
  barrel(p.steel, 0.07, 0.29, 1.3, 1.19);
  barrel(iron, 0.32, 0.6, 1.08, 0.72);
  for (let i = 0; i < 5; i++)
    barrel(i === 0 ? copper : p.carbon, 0.14 + i * 0.033, 0.159 + i * 0.033, 1.36);
  barrel(p.carbon, 0.79, 0.96, 0.93, 1.09);
  barrel(p.steel, 0.96, 1.005, 1.09, 0.92);
  barrel(p.black, 1.005, 1.009, 0.74);
  barrel(hot, 1.009, 1.011, 0.32, 0.32, true);
  for (const s of signs) {
    a.box(p.steel, [x + span * 0.43, y + r * 0.65, z + s * r * 0.69], [span * 0.45, 0.45 * r, 0.33 * r]);
    a.lamp(hot, [x + span * 0.39, y + r * 0.885, z + s * r * 0.69], [span * 0.14, 0.06 * r, 0.16 * r]);
  }
}

function turret(a: Atelier, x: number, y: number, z: number, r: number, bank: number) {
  a.drum(p.carbon, [x, y + r * 0.18, z], r, 0.4 * r, 0.9 * r, 14);
  revolve(a, 'gun', [x, y, z], vertical, -0.15, 0.15, gunAngle, () => {
    a.drum(p.steel, [x, y + r * 0.46, z], r * 0.8, r * 0.16, r * 0.78)
      .hull(coat.armour(iron), [
        [x - r * 0.66, y + r * 0.67, 0.23 * r, 0.59 * r, z],
        [x - r * 0.28, y + r * 0.77, 0.38 * r, 0.82 * r, z],
        [x + r * 0.62, y + r * 0.76, 0.29 * r, 0.67 * r, z],
      ]);
    a.box(oxide, [x - r * 0.32, y + r * 1.14, z], [0.42 * r, 0.06 * r, 0.64 * r]);
    for (let j = 0; j < bank; j++)
      driver(
        a,
        x + r * 0.57,
        y + 0.77 * r,
        z + (j - (bank - 1) * 0.5) * 0.49 * r,
        0.148 * r,
        1.86 * r,
        p.amber,
      );
  });
}

/** Layer armor in radial strips. Discontinuities expose the dark inner
 * pressure hull, vents, navigation lights, and machinery below. */
function belt(a: Atelier, frames: Frame[], s: number, seed: number) {
  const rand = randomFrom(seed);
  const at = (f: Frame, t: number, next: Frame): Frame => {
    const v = f.map((n, i) => (n ?? 0) + ((next[i] ?? 0) - (n ?? 0)) * t);
    return [v[0]!, v[1]!, v[2]!, v[3]!, v[4]!];
  };
  for (let j = 1; j < frames.length; j++) {
    const a0 = frames[j - 1]!,
      a1 = frames[j]!;
    const n = Math.max(1, Math.ceil((a1[0] - a0[0]) / 0.29));
    for (let i = 0; i < n; i++) {
      const left = at(a0, (i + 0.02) / n, a1),
        right = at(a0, (i + 0.982) / n, a1);
      const shift = rand() * 0.024;
      const shell = ([x, y, h, w, z = 0]: Frame, t: number): Frame => [
        x,
        y + h * 0.36,
        h * t,
        w * 0.83 + shift,
        z + w * 0.15 * s,
      ];
      a.hull(i === 1 && j === 2 ? oxide : coat.armour(rand() > 0.58 ? titanium : iron), [
        shell(left, 0.51),
        shell(at(left, 0.085, right), 0.68),
        shell(at(left, 0.92, right), 0.68),
        shell(right, 0.51),
      ]);
      const lower = ([x, y, h, w, z = 0]: Frame): Frame => [
        x,
        y - h * 0.64,
        h * 0.32,
        w * 0.79,
        z + w * 0.16 * s,
      ];
      a.hull(coat.armour(rand() > 0.74 ? p.frost : p.steel), [lower(left), lower(right)]);
      const [x, y, h, w, z = 0] = at(left, 0.5, right);
      const width = right[0] - left[0];
      if (rand() > 0.26)
        cabins(
          a,
          x,
          y - h * 0.19,
          z + s * (w + 0.001),
          width * 0.91,
          0.009,
          Math.ceil(width / 0.032),
          'berth' + j + i,
        );
      if (i % 2 === 0 && w > 0.19) {
        a.box(p.joint, [x, y + h * 1.05, z], [width * 0.52, 0.012, w * 0.55]);
        for (let l = 0; l < 6; l++)
          a.box(
            p.steel,
            [x + (l - 2.5) * width * 0.068, y + h * 1.07, z],
            [width * 0.041, 0.016, w * 0.48],
            [0, 0, 0.32],
          );
      } else if (w > 0.12) {
        for (let l = 0; l < 2; l++)
          a.box(
            l === 0 ? oxide : p.pearl,
            [x + width * 0.173 * l, y + h * 1.05, z],
            [width * (l === 0 ? 0.19 : 0.077), 0.009, w * 0.84],
          );
      }
    }
  }
}

function heatDeck(a: Atelier, x: number, y: number, z: number, len: number, w: number) {
  a.box(coat.refractory(p.slate), [x, y, z], [len, 0.036, w]).box(
    p.joint,
    [x, y + 0.024, z],
    [len * 0.96, 0.016, w * 0.92],
  );
  const pitch = len * 0.92 / 12;
  for (let i = 0; i < 12; i++) {
    const pin: XYZ = [x + (i - 5.5) * pitch, y + 0.034 + pitch * 0.45, z];
    revolve(a, 'fin', pin, transverse, 0, 0.65, vaneAngle, () =>
      a.box(coat.refractory(p.steel), pin, [pitch * 0.28, pitch * 0.81, w * 0.86], [0, 0, -0.77]));
  }
  const cheek = 0.008 + pitch * 0.45;
  for (const s of signs)
    a.box(p.brass, [x, y + 0.032 + cheek / 2, z + (w * 0.43 + 0.007) * s], [len, cheek, 0.014]);
}

function commandTower(a: Atelier, x: number, y: number) {
  // A buried flight deck with a projecting, armoured observation brow.
  a.hull(coat.armour(p.slate), [
    [x - 0.46, y - 0.018, 0.18, 0.27],
    [x - 0.26, y + 0.08, 0.25, 0.312],
    [x + 0.23, y + 0.042, 0.19, 0.243],
    [x + 0.61, y - 0.031, 0.073, 0.12],
  ]);
  for (let i = 0; i < 3; i++) {
    const h = y + 0.137 + i * 0.081,
      w = 0.268 - i * 0.021;
    a.hull(i === 1 ? p.steel : iron, [
      [x - 0.4 + i * 0.04, h, 0.034, w * 0.73],
      [x - 0.16 + i * 0.031, h, 0.052, w],
      [x + 0.22 - i * 0.066, h, 0.032, w * 0.87],
    ]);
    for (const s of signs)
      cabins(a, x - 0.066 - i * 0.023, h - 0.009, (w - 0.006) * s, 0.244, 0.011, 11, 'flag' + i);
  }
  a.hull(p.carbon, [
    [x - 0.31, y + 0.328, 0.06, 0.21],
    [x - 0.03, y + 0.366, 0.092, 0.234],
    [x + 0.15, y + 0.387, 0.046, 0.255],
  ]);
  const bridge = y + 0.406;
  a.hull(p.frost, [
    [x - 0.34, bridge + 0.051, 0.024, 0.178],
    [x - 0.021, bridge + 0.067, 0.038, 0.31],
    [x + 0.192, bridge + 0.033, 0.018, 0.283],
  ]);
  a.hull(p.glass, [
    [x - 0.15, bridge, 0.04, 0.22],
    [x + 0.167, bridge, 0.023, 0.276],
  ]);
  a.mark('window', () => {
    for (let i = -9; i <= 9; i++)
      a.lamp(i % 6 ? p.ice : p.amber, [x + 0.168, bridge, i * 0.026], [0.006, 0.011, 0.019]);
  });
  a.box(oxide, [x - 0.09, bridge + 0.104, 0], [0.13, 0.018, 0.31]);
  mast(a, x - 0.174, bridge + 0.092, 0.01, 0.305);
  for (const s of signs) {
    a.ball(p.frost, [x - 0.14, bridge + 0.09, s * 0.141], [0.05, 0.047, 0.049]);
    a.beam(
      p.slate,
      [x - 0.33, bridge - 0.028, s * 0.163],
      [x - 0.33, bridge + 0.17, s * 0.219],
      0.018,
      0.009,
    );
    a.box(p.steel, [x - 0.16, bridge + 0.116, s * 0.195], [0.098, 0.023, 0.071]);
    a.beam(iron, [x - 0.3, y + 0.064, s * 0.227], [x - 0.204, bridge, s * 0.218], 0.029, 0.018);
  }
  a.beam(p.brass, [x - 0.202, bridge + 0.136, 0], [x - 0.25, bridge + 0.324, 0], 0.014, 0.003);
}

export function buildBattleship(a: Atelier, engine: Thruster) {
  // Full-scale Crusader. Deep split prow, exposed keel, braced landing
  // cavities and point batteries read at several hundred metres.
  const spines: Frame[] = [
    [-2.15, 0, 0.24, 0.52],
    [-1.59, 0, 0.39, 0.66],
    [-0.81, 0, 0.456, 0.62],
    [0.15, -0.01, 0.36, 0.48],
    [1.27, -0.06, 0.22, 0.314],
    [2.43, -0.109, 0.115, 0.134],
  ];
  a.hull(p.carbon, spines);
  a.hull(coat.armour(p.slate), [
    [-1.89, -0.29, 0.21, 0.33],
    [-0.89, -0.27, 0.32, 0.46],
    [0.82, -0.21, 0.17, 0.27],
    [2.43, -0.18, 0.047, 0.117],
  ]);
  a.hull(coat.armour(iron), [
    [0.26, 0.17, 0.065, 0.37],
    [0.65, 0.18, 0.118, 0.41],
    [2.39, -0.046, 0.075, 0.14],
    [2.51, -0.092, 0.047, 0.12],
  ]);
  a.hull(oxide, [
    [0.51, 0.27, 0.04, 0.065],
    [1.19, 0.176, 0.027, 0.063],
    [2.283, 0.042, 0.022, 0.031],
  ]);
  for (const s of signs) {
    const frames: Frame[] = [
      [-2.12, -0.04, 0.223, 0.275, s * 0.81],
      [-1.46, 0, 0.322, 0.392, s * 0.813],
      [-0.44, -0.055, 0.279, 0.346, s * 0.71],
      [0.32, -0.064, 0.264, 0.307, s * 0.664],
      [1.71, -0.11, 0.214, 0.215, s * 0.615],
      [2.33, -0.148, 0.127, 0.148, s * 0.585],
    ];
    a.hull(p.carbon, frames);
    belt(a, frames, s, 3807);
    for (let j = 0; j < 4; j++) {
      const z = s * (0.38 + j * 0.048);
      conduit(
        a,
        [
          [-1.77, 0.256, z],
          [-0.94, 0.369, z],
          [-0.23, 0.29, z],
          [0.76, 0.126, z],
          [1.94, 0.012, z],
        ],
        j === 1 ? 0.017 : 0.01,
        j === 1 ? copper : p.steel,
      );
    }
    for (let k = 0; k < 4; k++) {
      const x = -1.52 + k * 0.424;
      a.hull(p.slate, [
        [x - 0.128, 0.155, 0.067, 0.175, s * 0.59],
        [x - 0.075, 0.244, 0.125, 0.18, s * 0.59],
        [x + 0.117, 0.262, 0.064, 0.125, s * 0.59],
      ]);
      // The rear plinths share the same crown, despite the sloping deck.
      a.drum(p.slate, [x, 0.326, s * 0.609], 0.117, 0.054, 0.108, 12);
      turret(a, x, 0.353, s * 0.609, 0.123 - k * 0.003, 2);
    }
    driver(a, 2.25, -0.138, s * 0.605, 0.067, 0.53, 0xff8840);
    driver(a, 2.234, -0.204, s * 0.544, 0.029, 0.324, 0x68e4ff);
    for (let i = 0; i < 4; i++) {
      const x = 0.29 + i * 0.338;
      const base = 0.236 - i * 0.016;
      a.drum(p.slate, [x, base - 0.043, s * 0.623], 0.081, 0.086, 0.076, 10);
      turret(a, x, base, s * 0.623, 0.078, 2);
      a.drum(p.slate, [x - 0.08, base - 0.043, s * 0.79], 0.016, 0.122, 0.01, 8);
      mast(a, x - 0.08, base + 0.018, s * 0.79, 0.104);
    }
    for (let i = 0; i < 5; i++) {
      const k = i * 0.27;
      a.hull(i === 3 ? p.terra : p.frost, [
        [0.28 + k, 0.22 - k * 0.15, 0.063, 0.078, s * 0.242],
        [0.537 + k, 0.18 - k * 0.15, 0.057, 0.086, s * 0.223],
      ]);
      rivetLine(a, 0.35 + k, 0.285 - k * 0.15, s * 0.268, 4, 0.037);
    }
    // Sponson flight bay with gantry ribs and paired approach lamps.
    a.hull(p.joint, [
      [-1.79, -0.08, 0.082, 0.132, s * 1.03],
      [-1.31, -0.064, 0.166, 0.185, s * 1.083],
      [-0.56, -0.11, 0.107, 0.079, s * 1.0],
    ]);
    a.box(p.joint, [-1.236, -0.044, s * 1.207], [0.652, 0.171, 0.09]);
    if (s < 0)
      for (let i = 0; i < 9; i++) {
        a.box(iron, [-1.53 + i * 0.073, -0.044, s * 1.251], [0.016, 0.163, 0.023], [0, 0, -0.27]);
        a.lamp(i % 3 ? p.blue : p.amber, [-1.53 + i * 0.073, -0.108, s * 1.27], [0.028, 0.009, 0.006]);
      }
    for (let i = 0; i < 2; i++) a.box(iron, [-1.225, -0.13 + i * 0.184, s * 1.215], [0.779, 0.027, 0.15]);
    for (let i = 0; i < 2; i++) {
      const j = i * 0.253;
      a.hull(i === 0 ? iron : oxide, [
        [-2.32 - j / 3, 0.16 + j, 0.09, 0.04, s * (0.903 + j * 0.33)],
        [-2.125, 0.19 + j, 0.135, 0.051, s * (0.895 + j * 0.33)],
        [-1.597, 0.192 + j * 0.33, 0.064, 0.024, s * 0.8],
      ]);
    }
    engine(-2.405, 0.005, s * 0.788, 0.297);
    engine(-2.226, -0.229, s * 1.031, 0.127);
    engine(-2.335, 0.153, s * 0.238, 0.214);
    a.lamp(s === 1 ? p.red : p.blue, [-1.58, 0.129, s * 1.13], [0.066, 0.015, 0.025]);
  }
  engine(-2.36, -0.229, 0, 0.262);
  heatDeck(a, -1.647, 0.395, 0, 0.694, 0.61);
  heatDeck(a, 0.264, 0.347, 0, 0.323, 0.499);
  turret(a, 0.717, 0.298, 0, 0.147, 3);
  turret(a, 1.23, 0.213, 0, 0.116, 3);
  turret(a, 1.777, 0.117, 0, 0.092, 2);
  commandTower(a, -0.681, 0.387);
}

/** A recessed pilot canopy, load bearing frame, and tint strips. */
function canopy(a: Atelier, x: number, y: number, z: number, length: number, width: number, trim: number) {
  const at = (u: number, v: number, t: number): XYZ => [x + length * u, y + width * v, z + t * width];
  const frames: Frame[] = [
    [x, y, 0.04 * width, width * 0.52, z],
    [x + 0.186 * length, y + 0.23 * width, 0.51 * width, width * 0.81, z],
    [x + 0.5 * length, y + 0.27 * width, 0.55 * width, width * 0.94, z],
    [x + length, y, 0.105 * width, width * 0.46, z],
  ];
  a.hull(p.glass, frames);
  for (const s of signs) {
    a.mark('window', () =>
      a.beam(p.ice, at(0.22, 0.458, 0.806 * s), at(0.43, 0.524, 0.893 * s), 0.007, 0.009, true));
    conduit(
      a,
      [
        at(0.01, 0.08, 0.54 * s),
        at(0.19, 0.44, 0.786 * s),
        at(0.5, 0.53, 0.9 * s),
        at(0.996, 0.03, 0.44 * s),
      ],
      width * 0.052,
      trim,
    );
    conduit(
      a,
      [at(0.12, 0.06, 0.65 * s), at(0.46, 0.13, s), at(0.96, 0, 0.5 * s)],
      width * 0.055,
      p.steel,
    );
    a.beam(iron, at(0.445, 0.11, s * 0.96), at(0.5, 0.79, s * 0.56), 0.013);
  }
  a.beam(iron, at(0.5, 0.79, -0.56), at(0.5, 0.79, 0.56), 0.013);
  a.beam(p.steel, at(0.175, 0.73, 0), at(0.514, 0.835, 0), 0.014);
  a.beam(iron, at(0.51, 0.835, 0), at(0.989, 0.11, 0), 0.014);
}

/** Interceptor and frigate use independent split booms, spine fins, an
 * outboard field drive and twin recessed cannons. */
export function buildFighter(a: Atelier, engine: Thruster, frigate: boolean) {
  const w = frigate ? 0.51 : 0.364,
    span = frigate ? 1.13 : 1.757;
  const main: Frame[] = [
    [-1.88, 0.01, 0.256, w * 0.74],
    [-1.28, 0.04, 0.39, w],
    [-0.103, 0.026, 0.29, w * 0.88],
    [0.94, 0.035, 0.221, w * 0.72],
    [2.25, -0.032, 0.053, 0.105],
  ];
  a.hull(coat.armour(p.slate), main);
  a.hull(coat.armour(p.frost), [
    [-1.59, 0.189, 0.154, w * 0.95],
    [-1.04, 0.24, 0.209, w * 1.016],
    [-0.224, 0.226, 0.139, w * 0.895],
    [0.935, 0.12, 0.166, w * 0.737],
    [2.074, 0.039, 0.037, 0.091],
  ]);
  a.hull(oxide, [
    [-0.067, 0.309, 0.06, 0.084],
    [1.2, 0.198, 0.062, 0.083],
    [2.121, 0.064, 0.023, 0.039],
  ]);
  a.hull(coat.armour(iron), [
    [0.94, -0.081, 0.11, 0.286],
    [1.76, -0.065, 0.076, 0.172],
    [2.33, -0.011, 0.052, 0.096],
  ]);
  canopy(a, -0.08, 0.314, 0, 1.43, frigate ? 0.312 : 0.249, p.steel);
  heatDeck(a, -0.86, 0.435, 0, 0.49, 0.43);
  for (const s of signs) {
    const z = span * s;
    // A pressure joint, lower wing plane and a separate sweep of ceramic.
    a.hull(p.slate, [
      [-1.917, 0.173, 0.06, z * s * 0.083, z],
      [-1.173, 0.02, 0.094, span * 0.571, z * 0.668],
      [1.21, -0.087, 0.072, 0.118, s * w * 0.86],
    ]);
    a.hull(iron, [
      [-1.83, 0.235, 0.047, 0.07, z],
      [-1.063, 0.107, 0.081, span * 0.548, z * 0.62],
      [1.03, -0.034, 0.095, 0.089, s * w],
    ]);
    a.hull(oxide, [
      [-1.888, 0.237, 0.045, 0.099, z],
      [-1.509, 0.158, 0.085, 0.169, z * 0.88],
      [0.717, 0.022, 0.059, 0.046, s * (w + 0.025)],
    ]);
    a.hull(coat.armour(p.steel), [
      [-1.984, 0.061, 0.071, 0.061, z * 0.762],
      [-1.362, 0.037, 0.164, 0.18, z * 0.632],
      [1.67, -0.08, 0.054, 0.107, s * w * 0.79],
    ]);
    const mount = frigate ? 0.86 : 0.558;
    const nacelle: Frame[] = [
      [-1.94, 0.024, 0.219, 0.222, s * mount],
      [-1.38, 0.043, 0.303, 0.288, s * mount],
      [-0.81, 0.036, 0.241, 0.224, s * (mount - 0.036)],
      [0.32, 0.035, 0.128, 0.132, s * (w + 0.09)],
    ];
    a.hull(p.carbon, nacelle);
    belt(a, nacelle, s, 31);
    engine(-2.154, 0.017, s * mount, 0.247);
    if (frigate) {
      const rail: Frame[] = [
        [-1.22, -0.078, 0.231, 0.227, s * 0.963],
        [-0.31, -0.015, 0.266, 0.241, s * 0.964],
        [1.06, -0.064, 0.197, 0.173, s * 0.781],
        [1.673, -0.109, 0.147, 0.147, s * 0.732],
      ];
      a.hull(p.slate, rail);
      belt(a, rail, s, 71);
      turret(a, -0.55, 0.238, s * 0.99, 0.129, 2);
      driver(a, 1.53, -0.11, s * 0.74, 0.08, 0.82, p.amber);
      a.drum(p.slate, [-1, 0.383, s * 0.84], 0.026, 0.182, 0.018, 8);
      mast(a, -1, 0.474, s * 0.84, 0.221);
    } else {
      driver(a, -1.906, 0.19, z, 0.069, 1.319, p.red);
      driver(a, 0.85, -0.038, s * 0.304, 0.054, 0.874, p.blue);
    }
    const fin = (ox: number, dy: number, c: number) =>
      a.hull(c, [
        [-1.84 + ox, 0.627 + dy, 0.073, 0.035, s * (mount + 0.202)],
        [-1.514 + ox, 0.497 + dy, 0.318, 0.053, s * (mount + 0.135)],
        [-0.79 + ox, 0.199 + dy, 0.084, 0.056, s * mount],
      ]);
    fin(0, 0, p.steel);
    fin(0.096, -0.026, oxide);
    a.lamp(s === 1 ? p.red : p.blue, [-1.735, 0.705, s * (mount + 0.21)], [0.109, 0.021, 0.063]);
    for (let i = 0; i < 3; i++)
      conduit(
        a,
        [
          [-1.77, 0.16, s * (mount - 0.128 - i * 0.042)],
          [-1.06, 0.228, s * (mount - 0.141 - i * 0.042)],
          [-0.28, 0.176, s * (mount - 0.178 - i * 0.038)],
        ],
        0.016,
        i === 0 ? p.brass : p.slate,
      );
    a.beam(p.steel, [1.22, 0.056, s * 0.21], [2.07, 0.009, s * 0.119], 0.027, 0.023);
  }
  engine(-2.017, -0.057, 0, 0.314);
}

export function buildLiner(a: Atelier, engine: Thruster, rank: number) {
  const shape: Frame[] = [
    [-2.116, 0.01, 0.24, 0.387],
    [-1.523, 0, 0.397, 0.516],
    [-0.935, 0.018, 0.485, 0.604],
    [0.79, 0.019, 0.434, 0.518],
    [1.62, 0.04, 0.358, 0.426],
    [2.04, 0.012, 0.207, 0.317],
    [2.24, -0.05, 0.082, 0.148],
  ];
  a.hull(p.carbon, shape);
  for (const [height, h, c] of [
    [0.341, 0.152, titanium],
    [0.14, 0.038, p.brass],
    [-0.074, 0.095, 0x346766],
    [-0.296, 0.113, iron],
  ] as const) {
    a.hull(
      c === titanium ? coat.cladding(c) : c,
      shape.map(([x, y, r, w]) => [x, y + height * r * 2, h * r * 2, w * 1.026]),
    );
  }
  canopy(a, 0.907, 0.353, 0, 1.119, 0.369, p.brass);
  a.hull(p.mint, [
    [-2.226, 0.665, 0.047, 0.079],
    [-1.771, 0.413, 0.303, 0.112],
    [-0.713, 0.448, 0.081, 0.167],
    [1.178, 0.353, 0.054, 0.096],
  ]);
  for (const s of signs) {
    const z = s * (0.863 + rank * 0.052);
    for (let i = 1; i < shape.length - 1; i++) {
      const left = shape[i - 1]!,
        right = shape[i]!;
      const width = right[0] - left[0];
      for (let j = 0; j < 4; j++) {
        const d = (j + 0.5) / 4;
        const x = left[0] + width * d,
          side = left[3] + d * (right[3] - left[3]);
        for (const y of [0.23, 0.066, -0.193])
          cabins(
            a,
            x,
            y,
            side * s,
            0.25 * width,
            0.019,
            Math.max(3, Math.floor(width * 7)),
            'liner' + i + j + y,
          );
      }
    }
    a.hull(p.mint, [
      [-2.32, 0.197, 0.074, 0.04, z * 1.26],
      [-1.62, 0.063, 0.151, 0.426, z * 0.899],
      [-0.319, 0.008, 0.176, 0.315, z * 0.778],
      [1.669, 0.035, 0.031, 0.067, z * 0.442],
    ]);
    a.hull(p.pearl, [
      [-2.085, 0.183, 0.091, 0.18, z],
      [-1.58, 0.173, 0.176, 0.191, z],
      [-0.53, 0.129, 0.114, 0.181, z * 0.811],
      [1.172, 0.092, 0.032, 0.069, z * 0.54],
    ]);
    a.hull(p.glass, [
      [-2.13, 0.061, 0.116, 0.169, z],
      [-1.3, 0.141, 0.067, 0.2, z * 0.978],
      [-0.471, 0.079, 0.049, 0.153, z * 0.875],
    ]);
    conduit(
      a,
      [
        [-2.178, 0.236, z * 1.14],
        [-1.44, 0.24, z * 1.16],
        [-0.471, 0.154, z * 0.983],
        [0.49, 0.117, z * 0.724],
      ],
      0.021,
      p.brass,
    );
    // A slim heat exchanger aft of the rings, on each nacelle.
    a.box(p.joint, [-1.69, 0.337, z], [0.475, 0.077, 0.182]);
    for (const end of signs)
      a.box(p.steel, [-1.69, 0.392, z + end * 0.08725], [0.475, 0.033, 0.0075]);
    for (let vane = 0; vane < 7; vane++) {
      const pin: XYZ = [-1.88 + 0.063 * vane, 0.403, z];
      revolve(a, 'fin', pin, transverse, 0, 0.65, vaneAngle, () =>
        a.box(titanium, pin, [0.022, 0.046, 0.167], [0, 0, -0.84]));
    }
    engine(-2.249, 0.063, z, 0.209);
    a.lamp(p.amber, [-1.104, 0.175, z * 1.157], [0.18, 0.013, 0.012]);
  }
  for (let i = 0; i < rank; i++) {
    const x = -1.071 + i * 0.574;
    a.hoop(p.slate, [x, 0, 0], 0.78, 0.089, roll);
    for (const s of signs) {
      a.hoop(titanium, [x + s * 0.069, 0, 0], 0.784, 0.046, roll);
      a.hoop(p.brass, [x + s * 0.032, 0, 0], 0.861, 0.016, roll);
    }
    for (let j = 0; j < 28; j++) {
      const t = (TAU * j) / 28;
      const at = (radius: number): XYZ => [x, Math.cos(t) * radius, Math.sin(t) * radius];
      a.box(j % 5 === 1 ? p.mint : p.frost, at(0.86), [0.199, 0.045, 0.14], [t, 0, 0]);
      a.lamp(j % 6 === 0 ? p.blue : p.amber, at(0.885), [0.106, 0.013, 0.023], [t, 0, 0]);
      if (j % 4 === 0) a.beam(p.steel, at(0.44), at(0.749), 0.049, 0.021);
    }
  }
  mast(a, 0.395, 0.457, 0, 0.214);
  engine(-2.316, -0.072, 0, 0.311);
}

/** A diplomatic courier with forward-swept gold strakes, induction hoops
 * and a high visibility canopy. It carries no offensive fittings. */
export function buildCourier(a: Atelier, engine: Thruster) {
  a.hull(p.slate, [
    [-1.661, 0.024, 0.185, 0.36],
    [-0.834, 0, 0.298, 0.559],
    [0.545, 0, 0.219, 0.393],
    [2.074, 0.12, 0.068, 0.126],
  ]);
  a.hull(titanium, [
    [-1.485, 0.073, 0.131, 0.59],
    [-0.32, 0.048, 0.347, 0.617],
    [1.297, 0.03, 0.184, 0.324],
    [2.131, 0.109, 0.046, 0.09],
  ]);
  a.hull(p.brass, [
    [-1.86, 0.046, 0.089, 0.08],
    [-0.972, 0.388, 0.133, 0.154],
    [0.057, 0.398, 0.034, 0.073],
  ]);
  canopy(a, -0.405, 0.293, 0, 1.63, 0.346, p.brass);
  for (const s of signs) {
    a.hull(p.brass, [
      [-2.115, 0.526, 0.044, 0.032, s * 1.673],
      [-1.06, 0, 0.117, 0.502, s * 0.976],
      [0.889, -0.05, 0.094, 0.116, s * 0.417],
    ]);
    a.hull(titanium, [
      [-2.014, 0.547, 0.048, 0.031, s * 1.634],
      [-0.941, 0.091, 0.114, 0.463, s * 0.927],
      [1.122, 0.023, 0.089, 0.089, s * 0.368],
    ]);
    a.hull(iron, [
      [-1.85, 0.102, 0.136, 0.181, s * 0.528],
      [-0.997, 0.113, 0.237, 0.238, s * 0.633],
      [0.264, 0.041, 0.087, 0.134, s * 0.504],
    ]);
    a.hull(p.glass, [
      [-1.82, 0.5, 0.017, 0.024, s * 1.52],
      [-0.91, 0.191, 0.062, 0.141, s * 1.086],
      [0.873, 0.07, 0.07, 0.057, s * 0.532],
    ]);
    conduit(
      a,
      [
        [-2.09, 0.529, s * 1.682],
        [-0.98, 0.081, s * 1.431],
        [0.78, -0.019, s * 0.55],
        [1.711, 0.04, s * 0.239],
      ],
      0.029,
      p.brass,
    );
    conduit(
      a,
      [
        [-1.95, 0.49, s * 1.606],
        [-1.11, 0.184, s * 1.372],
        [0.61, 0.047, s * 0.58],
      ],
      0.008,
      p.pearl,
    );
    a.beam(0x82e0ff, [-1.78, 0.41, s * 1.568], [-1.298, 0.236, s * 1.467], 0.011, 0.011, true);
    for (let i = 0; i < 8; i++) {
      const x = -1.674 + 0.106 * i;
      const pin: XYZ = [x, 0.38 + 0.007 * i, s * 0.617];
      const axis: XYZ = [-s * Math.sin(0.286), 0, Math.cos(0.286)];
      const tilt: XYZ = [0, -s * 0.286, 0];
      a.box(p.slate, [x, pin[1] - 0.085, pin[2]], [0.101, 0.09, 0.208], tilt);
      for (const end of signs)
        a.box(p.steel, [x + end * axis[0] * 0.099, pin[1] - 0.015, pin[2] + end * axis[2] * 0.099],
          [0.037, 0.05, 0.01], tilt);
      revolve(a, 'fin', pin, axis, 0, 0.65, vaneAngle, () =>
        a.box(iron, pin, [0.036, 0.056, 0.188], [0, -s * 0.286, -0.69]));
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.021 + i * 0.255;
      a.hull(p.brass, [
        [x, 0.126 - i * 0.009, 0.053, 0.074, s * (0.568 - i * 0.052)],
        [x + 0.217, 0.112 - i * 0.009, 0.047, 0.051, s * (0.519 - i * 0.051)],
      ]);
    }
    a.beam(p.brass, [1.139, 0.156, s * 0.249], [1.988, 0.128, s * 0.11], 0.024, 0.016);
    a.beam(p.slate, [-0.28, -0.178, s * 0.49], [1.297, -0.04, s * 0.277], 0.092, 0.014);
    a.lamp(0xa6faff, [0.479, 0.002, s * 0.511], [0.212, 0.019, 0.012]);
    engine(-1.912, 0.073, s * 0.55, 0.233);
  }
  engine(-1.73, -0.148, 0, 0.189);
  a.hoop(p.brass, [-0.743, 0, 0], 0.78, 0.061, roll);
  a.hoop(p.steel, [-0.783, 0, 0], 0.859, 0.017, roll);
  a.hoop(p.ice, [-0.69, 0, 0], 0.773, 0.012, roll, true);
  for (let i = 0; i < 24; i++) {
    const t = (TAU * i) / 24;
    a.box(
      i % 3 === 0 ? copper : iron,
      [-0.756, 0.835 * Math.cos(t), 0.835 * Math.sin(t)],
      [0.104, 0.056, 0.073],
      [t, 0, 0],
    );
  }
}
