/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-75 | docs/DAT.md §14.113 | docs/DESIGN_SYSTEM_APP.md §14.130 */
/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.83 | docs/DESIGN_SYSTEM_APP.md §14.100 | docs/ANIMATION.md §17 | docs/ASSET_PIPELINE.md §10 */
/** The five kinds of debris field. Each has one large centrepiece and three
 * small pieces of its own. Solar cells, slag and nozzles wear maps painted in
 * their own colours; corrugated steel and torn plating are painted pale and
 * take the worn tints; the rest wears the shipped hull maps. */
import type { XYZ } from './atelier';
import type { DebrisFamily } from '../debrisField';
import type { Skin } from './surfaces';
import { dent, WreckForge, type Chart, type Coat, type Plate } from './wreckForge';

const PI = Math.PI,
  TAU = PI * 2;
const both = [-1, 1] as const;

const pearl: Coat = { tint: 0xcfccbe, skin: 'ceramic' };
const lining: Coat = { tint: 0x59636b, skin: 'service' };
const bone: Coat = { tint: 0x79838b, skin: 'alloy' };
const dark: Coat = { tint: 0x343b41, skin: 'alloy' };
const brass: Coat = { tint: 0x9c7c4c, skin: 'alloy' };
/** Inner faces that would otherwise add a surface, and a draw, to their part. */
const backing: Coat = { tint: 0x59636b, skin: 'alloy' };
const steel = 'debris/scratched-corrugated-steel',
  plate = 'debris/torn-plating';
const ochre: Coat = { tint: 0x9a6a36, skin: steel };
const oxide: Coat = { tint: 0x7f3527, skin: steel };
const teal: Coat = { tint: 0x39625f, skin: steel };
const raw: Coat = { tint: 0x7d8489, skin: steel };
const plating: Coat = { tint: 0xe4e2da, skin: plate };
const armour: Coat = { tint: 0x6d7a74, skin: plate };
const scraped: Coat = { tint: 0x4a5257, skin: plate };
const nozzle: Coat = { tint: 0xffffff, skin: 'debris/burnt-nozzle' };
const cell: Coat = { tint: 0xffffff, skin: 'debris/solar-cells' };
const foil: Coat = { tint: 0xb08a3e, skin: 'alloy' };
const slag: Coat = { tint: 0xffffff, skin: 'debris/cooled-slag' };
/** A wing piece is one draw: its frame wears the pale joint between the
 * painted cells, under tints that give back the dark back and the foil. */
const wingBack: Coat = { tint: 0x454a4c, skin: 'debris/solar-cells' };
const wingRail: Coat = { tint: 0xe6a845, skin: 'debris/solar-cells' };
/** The painted panel holds six cells by six, joints on the sixths. */
const CELLS = 6;
const joint: Chart = () => [1 / CELLS, 1 - 1 / CELLS];
/** The painted sheet holds eight ribs: one for each fold of a wall. `from`
 * is where the piece stands on the wall, in folds. */
const RIBS = 8;
const ribbed =
  (pitch: number, from: number): Chart =>
  (p) => [(p.x / pitch + from) / RIBS, 0.5 + p.y / pitch / RIBS];
/** Cooling ribs run along a bell, heat bands around it. */
const belled: Chart = (_, uv) => [2 * uv.x, uv.y];

/** Part of a tube around X, `thick` deep, with u around it and v along it. */
const barrel =
  (radius: number, from: number, sweep: number, x: number, length: number, thick: number) =>
  (u: number, v: number, depth: number): XYZ => {
    const a = from + sweep * u,
      r = radius - thick * depth;
    return [x + length * v, r * Math.cos(a), r * Math.sin(a)];
  };
/** A flat sheet in X and Z, with real thickness. */
const leaf =
  (length: number, width: number, thick: number) =>
  (u: number, v: number, depth: number): XYZ => [(v - 0.5) * length, -thick * depth, (u - 0.5) * width];

/** An arc of a hull frame: a web and an inner flange. */
function rib(k: WreckForge, x: number, radius: number, from: number, sweep: number, coat: Coat, steps = 9) {
  for (const [depth, width] of [[0.2, 0.07], [0.045, 0.2]] as const) {
    const r = depth > 0.1 ? radius : radius - 0.12;
    for (let i = 0; i < steps; i++) {
      const a = from + (sweep * (i + 0.5)) / steps,
        chord = (2 * r * Math.sin(Math.abs(sweep) / steps / 2)) + 0.02;
      k.box([width, depth, chord], coat, [x, r * Math.cos(a), r * Math.sin(a)], [a, 0, 0]);
    }
  }
}

function hullCentre(k: WreckForge) {
  // The back is broken near one end and the frames lean toward the break.
  k.warp = (v) => {
    const bend = Math.max(0, v.x - 0.55);
    v.y -= bend * bend * 0.17;
    v.z += bend * bend * 0.1 + 0.05 * Math.sin(v.x * 2.1);
    v.x += v.y * 0.07 * Math.sin(v.x * 1.3 + 0.6);
  };
  k.box([4.6, 0.26, 0.34], bone, [0, -1.18, 0]);
  k.box([4.4, 0.05, 0.62], dark, [0, -1.04, 0]);
  const frames: [number, number, number][] = [
    [-2.05, 1.7, 3.9], [-1.45, 1.35, 4.4], [-0.85, 1.75, 4.05],
    [-0.2, 2.1, 3.1], [0.45, 1.6, 2.5], [1.1, 2.3, 1.95], [1.75, 2.5, 1.3],
  ];
  for (const [x, from, sweep] of frames) rib(k, x, 1.2, from, sweep, bone);
  for (const a of [2.35, 2.9, 3.55, 4.2])
    k.box([3.1 + 0.5 * Math.sin(a * 5), 0.06, 0.09], dark, [-0.65, 1.16 * Math.cos(a), 1.16 * Math.sin(a)], [a, 0, 0]);
  k.skin(barrel(1.36, 3.35, 1.95, -2.35, 2.75, 0.07), [8, 11], plating, lining, 11, 0.45);
  k.skin(barrel(1.36, 1.55, 1.15, -2.2, 1.6, 0.07), [5, 6], plating, lining, 29, 0.5);
  k.skin(barrel(1.35, 2.6, 0.75, 0.35, 1.7, 0.07), [4, 7], plating, lining, 47, 0.6);
  // One deck still hangs across the frames.
  k.skin((u, v, d) => [-2.0 + 2.6 * v, -0.42 - 0.07 * d - 0.25 * v * v, -0.95 + 1.75 * u], [5, 8], lining, dark, 71, 0.5);
  k.bar([-1.4, -1.05, -0.5], [-1.35, -0.45, -0.55], 0.08, bone).bar([-0.2, -1.05, 0.4], [-0.15, -0.5, 0.45], 0.08, bone);
  k.hose([[0.5, -0.7, 0.3], [1.1, -0.45, 0.55], [1.5, -0.95, 0.9], [1.9, -0.6, 1.0]], 0.035, dark);
  k.hose([[0.3, -0.75, -0.3], [0.9, -0.95, -0.6], [1.5, -0.6, -0.55]], 0.045, brass, 8);
  k.warp = undefined;
  k.burn([2.2, -1.2, 0.2], 1.9).burn([0.5, 0.6, -0.9], 0.9);
}
function hullRibPiece(k: WreckForge) {
  k.warp = dent(0.03, 2.4, 1.1);
  for (const x of [-0.24, 0.24]) rib(k, x, 0.86, 2.3 + x * 0.5, 1.5 - x, bone, 5);
  k.skin(barrel(0.98, 2.5, 1.1, -0.42, 0.75, 0.045), [4, 3], pearl, lining, 5, 0.35);
}
function hullPlatePiece(k: WreckForge) {
  k.warp = (v) => {
    v.y += 0.22 * v.x * v.x - 0.3 * v.z * v.x;
  };
  k.skin(leaf(1.35, 1.0, 0.05), [5, 6], plating, lining, 83, 0.5);
  for (const z of [-0.22, 0.2]) k.box([0.95, 0.09, 0.05], bone, [-0.05, -0.1, z]);
}
function hullBulkheadPiece(k: WreckForge) {
  k.warp = dent(0.035, 2, 4);
  k.sheet(
    [[-0.5, -0.62], [0.42, -0.62], [0.55, -0.3], [0.34, 0.04], [0.52, 0.3], [0.2, 0.62], [-0.18, 0.5], [-0.5, 0.62]],
    0.06, lining, [0, 0, 0], [0, 0, 0],
    [[-0.22, -0.4], [0.14, -0.4], [0.14, 0.12], [-0.04, 0.24], [-0.22, 0.12]],
  );
  k.box([0.06, 1.0, 0.12], bone, [-0.38, 0, 0.05]).box([0.7, 0.06, 0.12], bone, [0, -0.54, 0.05]);
}

/** A freight container with corrugated walls. `walls` lists what is left. */
function container(k: WreckForge, [l, h, w]: XYZ, livery: Coat, walls: string) {
  const x = l / 2, y = h / 2, z = w / 2, post = 0.1;
  for (const sy of both) for (const sz of both) k.box([l, post, post], raw, [0, sy * y, sz * z]);
  for (const sx of both) {
    for (const sz of both) k.box([post, h, post], raw, [sx * x, 0, sz * z]);
    for (const sy of both) {
      k.box([post, post, w], raw, [sx * x, sy * y, 0]);
      for (const sz of both) k.box([0.17, 0.15, 0.16], dark, [sx * x, sy * y, sz * z]);
    }
  }
  const folds = Math.round(l / 0.21);
  const wall = (side: number, coat: Coat) => {
    const pitch = l / folds;
    k.box([l, h, 0.03], coat, [0, 0, side * (z - 0.03)], undefined, ribbed(pitch, folds / 2));
    for (let i = 0; i < folds; i++)
      k.box([0.09, h - 0.12, 0.05], coat, [-x + (l * (i + 0.5)) / folds, 0, side * z], undefined, ribbed(pitch, i + 0.5));
  };
  if (walls.includes('n')) wall(-1, livery);
  if (walls.includes('s')) wall(1, livery);
  if (walls.includes('f')) k.box([l, 0.05, w], lining, [0, -y + 0.03, 0]);
  if (walls.includes('e')) k.box([0.04, h, w], livery, [-x, 0, 0]);
}
/** The same ribs and corner castings as a ruptured box. Two intact
 * roofs, paired doors, locking bars and pale bands make a closed stack. */
function closedContainers(k: WreckForge) {
  const length = 4, height = 1.1, width = 1.38;
  const x = length / 2, y = height / 2, z = width / 2;
  for (const tier of both) {
    const paint = tier > 0 ? ochre : teal;
    k.at([tier * -0.13, tier * (y + 0.1), 0]);
    container(k, [length, height, width], paint, 'nsfe');
    k.box([length, 0.06, width], paint, [0, y - 0.03, 0]);
    for (const side of both) {
      k.box([0.08, height, z - 0.035], paint, [x, 0, side * z / 2]);
      k.box([0.08, height, 0.065], pearl, [x + 0.055, 0, side * z * 0.36]);
      k.box([0.045, 0.085, 0.23], dark, [x + 0.11, -0.1, side * z * 0.48]);
      const band = x * 0.7 * side;
      for (const face of both)
        k.box([0.18, height, 0.06], pearl, [band, 0, face * (z + 0.04)]);
      k.box([0.18, 0.055, width], pearl, [band, y + 0.012, 0]);
    }
  }
}

function cargoCentre(k: WreckForge) {
  k.at([-0.35, 0.1, 0.2], [0.12, 0.32, 0.1]);
  // The box swelled from inside before one side gave way.
  k.warp = (v) => {
    const swell = 0.13 * Math.max(0, Math.cos(v.x * 0.75));
    v.y *= 1 + swell;
    v.z *= 1 + swell * 0.8;
  };
  container(k, [3.5, 1.35, 1.35], ochre, 'nfe');
  // Roof and near side, peeled outward.
  k.skin((u, v, d) => {
    const a = 1.55 * v * v;
    return [-1.7 + 2.9 * u, 0.7 + 1.0 * Math.sin(a) * v - 0.04 * d, -0.6 + 1.25 * v * Math.cos(a * 0.8) - 0.04 * d];
  }, [11, 6], ochre, lining, 13, 0.4);
  k.skin((u, v, d) => [-1.5 + 2.7 * u, -0.66 - 0.55 * v * v - 0.04 * d, 0.7 + 0.95 * v], [10, 5], ochre, lining, 37, 0.5);
  for (const [s, angle] of [[-1, 1.15], [1, 0.5]] as const) {
    k.at([1.42, 0.02, 0.2 + s * 0.66 - 0.55], [0.12, 0.32 - s * angle, 0.1]);
    k.box([0.06, 1.2, 0.62], ochre, [0.05, 0, -s * 0.31]);
    for (const z of [0.16, 0.44]) k.box([0.05, 1.28, 0.05], bone, [0.1, 0, -s * z]);
  }
  k.warp = dent(0.07, 1.7, 2.4);
  k.at([0.75, -1.05, -0.95], [0.5, -0.75, -0.42]);
  container(k, [2.35, 1.05, 1.05], teal, 'nsf');
  k.box([2.3, 0.04, 1.0], teal, [0.06, 0.5, 0.05], [0.09, 0, 0.05]);
  k.warp = undefined;
  // Part of the load is still inside.
  k.at([-0.35, 0.1, 0.2], [0.12, 0.32, 0.1]);
  for (const [x, y, z, a] of [[-1.05, -0.42, 0.1, 0], [-0.45, -0.4, -0.15, 0.4], [0.25, -0.35, 0.25, 1.1], [0.8, -0.1, 0.75, 0.7]] as const)
    k.put(cask(), a > 1 ? oxide : brass, [x, y, z], [a, 0, a * 0.6]);
  for (const [x, z] of [[-0.75, 0.42], [-0.1, 0.5]] as const) k.box([0.42, 0.42, 0.42], raw, [x, -0.4, z], [0, x, 0]);
  k.at([0, 0, 0]);
  k.burn([0.4, 0.3, 0.7], 1.25).burn([1.7, -1.4, -1.6], 0.7);
}
const cask = () => {
  const k = new WreckForge();
  k.drum(0.2, 0.2, 0.5, brass, [0, 0, 0], 10);
  for (const x of [-0.12, 0.12]) k.drum(0.22, 0.22, 0.04, brass, [x, 0, 0], 10);
  return k.finish(1)[0]!.geometry.rotateZ(PI / 2);
};
function cargoCaskPiece(k: WreckForge) {
  k.put(cask(), oxide, [0, 0.05, 0]);
  k.put(cask(), ochre, [0.44, -0.08, 0.1], [0.5, 0, 0.35]);
  k.box([0.95, 0.05, 0.6], raw, [0.15, -0.32, 0.04], [0, 0.1, 0.08]);
  k.bar([-0.3, 0.12, 0.24], [0.62, 0.02, 0.36], 0.035, raw);
}
function cargoDoorPiece(k: WreckForge) {
  k.warp = (v) => { v.z += 0.2 * v.x * v.x + 0.12 * v.y; };
  for (let i = 0; i < 6; i++)
    k.box([0.13, 1.05, 0.05], ochre, [-0.45 + i * 0.18, 0, i % 2 ? 0.035 : 0], undefined, ribbed(0.18, i + 0.5));
  for (const y of both) k.box([1.12, 0.1, 0.1], raw, [0, y * 0.54, 0.02]);
  for (const x of [-0.25, 0.2]) k.box([0.04, 1.2, 0.05], raw, [x, 0, 0.09]);
}
function cargoCratePiece(k: WreckForge) {
  k.warp = dent(0.05, 2.6, 0.7);
  container(k, [0.95, 0.6, 0.6], oxide, 'nf');
}

function engineCentre(k: WreckForge) {
  // Bell, cracked open on one side, then throat, turbine casing and torn intake.
  const bell: [number, number][] = [[-2.55, 1.32], [-2.2, 1.22], [-1.8, 1.05], [-1.4, 0.82], [-1.05, 0.56], [-0.85, 0.44]];
  k.warp = (v) => { if (v.x < -1.4) v.y *= 1 - 0.1 * (-1.4 - v.x); };
  k.lathe(bell, nozzle, 20, 5.0, 0.4, belled);
  k.lathe([...bell].reverse().map(([x, r]) => [x, r - 0.07] as const), nozzle, 20, 5.0, 0.4, belled);
  for (const [x, r] of [[-2.2, 1.24], [-1.62, 0.97]] as const)
    k.lathe([[x - 0.05, r], [x - 0.05, r + 0.07], [x + 0.05, r + 0.05], [x + 0.05, r]], bone, 20, 4.9, 0.45);
  k.warp = undefined;
  k.lathe([[-0.9, 0.42], [-0.7, 0.5], [-0.55, 0.72], [-0.3, 0.86], [1.05, 0.86], [1.2, 0.8]], bone, 18);
  for (const x of [-0.25, 0.2, 0.65, 1.05]) k.lathe([[x - 0.06, 0.86], [x - 0.06, 0.96], [x + 0.06, 0.96], [x + 0.06, 0.86]], dark, 18);
  k.skin(barrel(1.12, 0.5, 3.7, -0.35, 1.7, 0.06), [11, 6], nozzle, dark, 19, 0.55);
  // The compressor stands bare where the casing blew away.
  k.drum(0.3, 0.24, 1.5, dark, [1.7, 0, 0], 10);
  for (const [x, r] of [[1.35, 0.76], [1.75, 0.68], [2.1, 0.58]] as const) {
    k.drum(r * 0.62, r * 0.62, 0.1, bone, [x, 0, 0], 12);
    for (let i = 0; i < 12; i++) {
      if ((i * 5 + Math.round(x * 10)) % 7 === 0) continue;
      const a = (TAU * i) / 12, m = r * 0.8;
      k.box([0.16, r * 0.42, 0.035], brass, [x, m * Math.cos(a), m * Math.sin(a)], [a, 0.5, 0]);
    }
  }
  for (const a of [0.7, 2.4, 3.6, 5.2]) {
    const c = Math.cos(a), s = Math.sin(a);
    k.hose([[-0.8, 0.55 * c, 0.55 * s], [-0.4, 1.05 * c, 1.05 * s], [0.5, 1.08 * c, 1.08 * s], [1.2, 1.0 * c, 1.12 * s], [1.5 + 0.3 * s, 1.25 * c, 1.3 * s]], 0.055, brass, 11);
  }
  k.box([0.62, 0.42, 0.5], dark, [0.3, 1.12, 0.1], [0.1, 0, 0]).drum(0.17, 0.17, 0.62, bone, [0.3, 1.42, 0.1], 10);
  // Torn thrust frame.
  for (const [y, z] of [[0.9, 0.7], [-0.95, 0.65], [-0.8, -0.85]] as const) {
    k.bar([0.9, y * 0.95, z * 0.95], [2.1, y * 1.45, z * 1.35], 0.11, bone);
    k.bar([0.2, y * 1.1, z * 1.1], [2.1, y * 1.45, z * 1.35], 0.07, dark);
  }
  k.bar([2.1, -1.38, 0.88], [2.1, -1.16, -1.15], 0.11, bone);
  k.burn([-2.4, 0.4, 1.0], 1.3).burn([1.9, 0.6, 0], 0.9);
}
function enginePetalPiece(k: WreckForge) {
  k.skin((u, v, d) => {
    const a = 1.35 * (u - 0.5), r = 0.62 + 0.5 * v * v - 0.05 * d;
    return [0.95 * (v - 0.5), r * Math.cos(a) - 0.8, r * Math.sin(a) * (1 + 0.15 * v)];
  }, [6, 6], nozzle, nozzle, 23, 0.4);
  for (const x of [-0.24, 0.16]) k.bar([x, 0.0 + x * 0.22, -0.36], [x, 0.0 + x * 0.22, 0.36], 0.06, nozzle);
}
function engineRotorPiece(k: WreckForge) {
  k.warp = (v) => { v.x += 0.1 * v.y * v.z; };
  k.drum(0.34, 0.34, 0.12, bone, [0, 0, 0], 12).drum(0.13, 0.1, 0.5, bone, [0.08, 0, 0], 8);
  for (let i = 0; i < 11; i++) {
    if (i === 3 || i === 7) continue;
    const a = (TAU * i) / 11;
    k.box([0.15, 0.34, 0.04], brass, [0, 0.48 * Math.cos(a), 0.48 * Math.sin(a)], [a, 0.55, 0]);
  }
}
function enginePumpPiece(k: WreckForge) {
  k.drum(0.24, 0.24, 0.5, dark, [0, 0, 0], 10).drum(0.3, 0.3, 0.07, bone, [-0.24, 0, 0], 10).drum(0.3, 0.3, 0.07, bone, [0.24, 0, 0], 10);
  k.hose([[0.2, 0.1, 0], [0.5, 0.22, 0.05], [0.62, 0.5, 0.2], [0.5, 0.75, 0.42]], 0.075, brass, 7, 6);
  k.hose([[-0.2, -0.12, 0], [-0.52, -0.2, -0.1], [-0.72, 0.05, -0.3]], 0.06, bone, 6);
}

/** A lattice mast along X with square corners. */
function mast(k: WreckForge, length: number, half: number, bays: number, coat: Coat) {
  for (const y of both) for (const z of both) k.box([length, 0.055, 0.055], coat, [0, y * half, z * half]);
  for (let i = 0; i <= bays; i++) {
    const x = -length / 2 + (length * i) / bays;
    for (const s of both) {
      k.box([0.045, half * 2, 0.045], coat, [x, 0, s * half]).box([0.045, 0.045, half * 2], coat, [x, s * half, 0]);
      if (i < bays) k.bar([x, -half * s, s * half], [x + length / bays, half * s, s * half], 0.035, coat);
    }
  }
}
/** Solar cells in a frame, with some of them shattered away. */
function array(
  k: WreckForge,
  columns: number,
  rows: number,
  size: number,
  lost: (c: number, r: number) => boolean,
  { back = dark, rail = foil, chart }: { back?: Coat; rail?: Coat; chart?: Chart } = {},
) {
  const l = columns * size, w = rows * size, side = size * 0.88;
  k.box([l, 0.03, w], back, [0, -0.03, 0], undefined, chart);
  for (const z of both) k.box([l + 0.08, 0.09, 0.07], rail, [0, 0, (z * w) / 2], undefined, chart);
  for (let c = 0; c <= columns; c++) k.box([0.035, 0.075, w], rail, [-l / 2 + c * size, 0, 0], undefined, chart);
  for (let c = 0; c < columns; c++)
    for (let r = 0; r < rows; r++) {
      if (lost(c, r)) continue;
      // Each cell takes one of the painted cells, whole, cracked or holed.
      const picked = (c * 7 + r * 11 + columns) % (CELLS * CELLS),
        i = picked % CELLS,
        j = Math.floor(picked / CELLS);
      k.box([side, 0.03, side], cell, [-l / 2 + (c + 0.5) * size, 0.012, -w / 2 + (r + 0.5) * size], undefined, (p) => [
        (i + 0.5 + (0.97 * p.x) / side) / CELLS,
        (j + 0.5 - (0.97 * p.z) / side) / CELLS,
      ]);
    }
}
function dish(k: WreckForge, radius: number, turn: number, start: number, sides: number) {
  const profile = [0, 0.25, 0.5, 0.75, 1].map((t) => [0.42 * radius * t * t, radius * Math.max(0.02, t)] as const);
  k.lathe(profile, pearl, sides, turn, start);
  k.lathe([...profile].reverse().map(([x, r]) => [x - 0.05, r] as const), backing, sides, turn, start);
}
function solarCentre(k: WreckForge) {
  k.box([0.95, 0.95, 0.95], foil, [0, 0, 0]);
  for (const s of both) k.box([0.72, 0.72, 0.06], backing, [0, 0, s * 0.49]).box([0.72, 0.06, 0.72], backing, [0, s * 0.49, 0]);
  k.drum(0.16, 0.16, 5.0, bone, [0.05, 0, 0], 8);
  // One wing is folded, the other lost its end.
  k.warp = (v) => {
    const fold = Math.max(0, -v.x - 1.45);
    v.y += fold * 0.75;
    v.x += fold * 0.3;
    v.y += 0.05 * Math.sin(v.z * 3 + v.x * 2);
  };
  k.at([-1.72, 0, 0]);
  array(k, 6, 4, 0.37, (c, r) => (c * 3 + r * 5) % 11 === 0 || (c === 0 && r > 1));
  k.warp = (v) => { v.y -= 0.12 * Math.max(0, v.x - 0.7) ** 2 + 0.05 * v.z; };
  k.at([1.45, 0, 0], [0.35, 0, 0]);
  array(k, 4, 4, 0.37, (c, r) => c * 2 + r > 7 || (c === 1 && r === 0));
  k.warp = undefined;
  k.at([0.1, 0.95, 0.15], [0, 0, PI / 2]);
  mast(k, 1.1, 0.13, 3, bone);
  k.at([0.25, 1.62, 0.25], [0.2, -0.5, 1.05]);
  dish(k, 0.98, 4.7, 0.6, 18);
  for (const a of [1.2, 3.2, 4.9]) k.bar([0.25, 0.72 * Math.cos(a), 0.72 * Math.sin(a)], [0.95, 0, 0], 0.04, bone);
  k.drum(0.12, 0.06, 0.2, brass, [0.98, 0, 0], 8);
  k.at([0, 0, 0]);
  k.hose([[0.4, -0.45, 0.2], [0.9, -0.8, 0.4], [1.2, -0.55, 0.8], [1.7, -0.9, 0.9]], 0.03, dark, 9);
  k.hose([[-0.3, -0.45, -0.3], [-0.5, -0.95, -0.5], [-1.0, -0.9, -0.4]], 0.03, foil, 8);
  k.burn([2.3, 0, 0.5], 1.0).burn([0.2, -0.4, 0.5], 0.6);
}
function solarCellPiece(k: WreckForge) {
  k.warp = (v) => { v.y += 0.3 * v.x * Math.abs(v.x) + 0.1 * v.z; };
  array(k, 4, 3, 0.31, (c, r) => c + r > 4 || (c === 0 && r === 0), { back: wingBack, rail: wingRail, chart: joint });
}
function solarMastPiece(k: WreckForge) {
  k.warp = (v) => { v.y += 0.24 * v.x * v.x; v.z += 0.1 * v.x; };
  mast(k, 1.5, 0.13, 4, bone);
}
function solarDishPiece(k: WreckForge) {
  dish(k, 0.72, 2.7, 0.3, 9);
  k.bar([0.1, 0.4, 0.2], [0.55, 0.05, 0.1], 0.045, bone).drum(0.1, 0.05, 0.2, brass, [0.6, 0.04, 0.1], 7);
}

function slagCentre(k: WreckForge) {
  k.slag(1.12, slag, [-0.5, -0.25, 0.1], 1.7, 3, [1.35, 0.85, 1.05]);
  k.slag(0.72, slag, [1.05, -0.45, -0.55], 4.4, 2, [1.2, 0.8, 1]);
  k.slag(0.5, slag, [-1.55, 0.35, 0.75], 6.1, 2);
  const crumple = (depth: number, phase: number) => { k.warp = dent(depth, 1.7, phase); };
  crumple(0.17, 0.3);
  k.at([0.05, 0.62, 0.05], [0.24, 0.3, -0.12]).skin(leaf(3.5, 2.1, 0.09), [9, 13], armour, scraped, 7, 0.45);
  crumple(0.2, 2.2);
  k.at([0.65, 0.1, 0.55], [-0.55, -0.5, 0.35]).skin(leaf(2.9, 1.6, 0.09), [7, 11], armour, scraped, 31, 0.5);
  crumple(0.16, 4.1);
  k.at([-0.7, -0.75, -0.3], [0.4, 0.9, 0.2]).skin(leaf(2.8, 1.5, 0.09), [7, 10], armour, scraped, 59, 0.5);
  k.warp = (v) => { v.y += 0.13 * v.x * v.x - 0.1; v.z += 0.2 * Math.sin(v.x * 1.4); };
  for (const [y, z, a] of [[0.35, -0.85, 0.35], [-0.2, 0.95, -0.55]] as const) {
    k.at([0, y, z], [0, a, 0.12]);
    for (let i = 0; i < 6; i++) {
      const x = -1.75 + i * 0.6;
      k.box([0.62, 0.3, 0.05], scraped, [x + 0.3, 0, 0]);
      for (const s of both) k.box([0.62, 0.05, 0.24], scraped, [x + 0.3, s * 0.15, 0]);
    }
  }
  k.warp = undefined;
  k.at([0, 0, 0]);
  k.burn([0.3, 0.3, 0.2], 1.1).burn([-1.7, -0.6, -0.6], 0.8);
}
function slagLumpPiece(k: WreckForge) {
  k.slag(0.55, slag, [0, 0, 0], 2.6, 2, [1.25, 0.8, 1]);
  k.slag(0.26, slag, [0.5, 0.2, 0.15], 5.2, 1);
}
function slagPlatePiece(k: WreckForge) {
  k.warp = dent(0.13, 2.9, 1.9);
  k.skin(leaf(1.4, 0.95, 0.06), [6, 8], armour, scraped, 17, 0.5);
}
function slagGirderPiece(k: WreckForge) {
  k.warp = (v) => {
    const a = v.x * 1.1, y = v.y, z = v.z;
    v.y = y * Math.cos(a) - z * Math.sin(a) + 0.16 * v.x * v.x;
    v.z = y * Math.sin(a) + z * Math.cos(a);
  };
  for (let i = 0; i < 5; i++) {
    const x = -0.64 + i * 0.32;
    k.box([0.33, 0.3, 0.045], armour, [x, 0, 0]);
    for (const s of both) k.box([0.33, 0.045, 0.24], armour, [x, s * 0.15, 0]);
  }
}

type Build = (k: WreckForge) => void;
/** A small piece wears one surface, so each kind is a single draw. */
type Small = readonly [Build, Skin];
const designs: Record<DebrisFamily, { centre: Build; pieces: readonly [Small, Small, Small]; density: number }> = {
  hull: {
    centre: hullCentre,
    pieces: [[hullRibPiece, 'alloy'], [hullPlatePiece, plate], [hullBulkheadPiece, 'service']],
    density: 0.62,
  },
  cargo: {
    centre: cargoCentre,
    pieces: [[cargoCaskPiece, steel], [cargoDoorPiece, steel], [cargoCratePiece, steel]],
    density: 0.9,
  },
  engine: {
    centre: engineCentre,
    pieces: [[enginePetalPiece, 'debris/burnt-nozzle'], [engineRotorPiece, 'alloy'], [enginePumpPiece, 'alloy']],
    density: 0.8,
  },
  solar: {
    centre: solarCentre,
    pieces: [[solarCellPiece, 'debris/solar-cells'], [solarMastPiece, 'alloy'], [solarDishPiece, 'ceramic']],
    density: 0.85,
  },
  slag: {
    centre: slagCentre,
    pieces: [[slagLumpPiece, 'debris/cooled-slag'], [slagPlatePiece, plate], [slagGirderPiece, plate]],
    density: 0.6,
  },
};

export type Wreckage = { readonly centre: Plate[]; readonly pieces: readonly Plate[] };
const shelf = new Map<DebrisFamily, Wreckage>();
let closed: Plate[] | undefined;
/** The models of a family, built once and shared by every field. A renderer
 * that lets go of a geometry can upload the same one again later. */
export function wreckage(family: DebrisFamily, loaded = false): Wreckage {
  let models = shelf.get(family);
  if (!models) {
    const { centre, pieces, density } = designs[family];
    const make = (build: Build, scale: number, only?: Skin) => {
      const k = new WreckForge(only);
      build(k);
      // Loose steel keeps the rib of a wall, about 0.2 units wide.
      return k.finish(density * scale, { [steel]: 0.6 * scale });
    };
    models = {
      centre: make(centre, 1),
      pieces: pieces.map(([build, only]) => make(build, 1.3, only)[0]!),
    };
    shelf.set(family, models);
  }
  if (!loaded) return models;
  if (!closed) {
    const k = new WreckForge();
    closedContainers(k);
    closed = k.finish(1, { [steel]: 0.6 });
  }
  return { centre: closed, pieces: models.pieces };
}
