/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { addCollars } from './collars';
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { buildTracker } from './tracker';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { buildBattleship, buildLiner, buildCourier, buildFighter } from './aerospace';
import { buildFreighter, addRegistry } from './freighters';
import { exhaust } from './exhaust';
import { addFittings } from './outfitting';
import { Atelier, coat, halo, paint as p, type XYZ } from './atelier';
import { finishHull, mountHull } from './hullMechanism';
import { HullDrive } from './hullDrive';
import { landingSet } from './hullKeel';

export type HullAppearance = {
  hullCategory: string;
  hullSize: string | null;
  upgrades?: Record<string, number>;
  accessories?: readonly string[];
  engineType?: string | null;
  probeLevel?: number;
  crusader?: { docks: Record<'s' | 'm' | 'l', number> } | null;
  status?: string;
};

export function hullSignature(ship: HullAppearance) {
  return JSON.stringify([
    ship.hullCategory,
    ship.hullSize,
    ship.engineType,
    ship.probeLevel,
    ship.crusader?.docks,
    ship.upgrades,
    ship.accessories,
  ]);
}

function drive(
  a: Atelier,
  x: number,
  y: number,
  z: number,
  r: number,
  plasma: number,
  fine: boolean,
) {
  const aft: XYZ = [x, y, z];
  a.beam(coat.refractory(p.slate), [x + 3.2 * r, y, z], aft, r * 0.82, r, false, 12);
  a.beam(fine ? coat.refractory(p.slate) : p.joint, aft, [x - r * 0.18, y, z], r * 0.85, r * 0.93, false, 12);
  a.beam(
    p.joint,
    [x - r * 0.18, y, z],
    [x - r * 0.25, y, z],
    r * 0.74,
    r * 0.74,
    false,
    12,
  );
  a.beam(
    p.carbon,
    [x - r * 0.25, y, z],
    [x - r * 0.34, y, z],
    r * 0.44,
    r * 0.42,
    false,
    10,
  );
  if (!fine) return;
  for (let i = 0; i < 18; i++) {
    const theta = (i * Math.PI) / 9;
    const t = (dx: number, rr: number): XYZ => [
      x + dx * r,
      y + Math.cos(theta) * rr * r,
      z + Math.sin(theta) * rr * r,
    ];
    a.beam(
      i % 3 === 0 ? p.brass : coat.refractory(p.steel),
      t(-0.34, 0.87),
      t(0.77, 0.981),
      r * 0.072,
      r * 0.093,
      false,
      6,
    );
    a.box(coat.refractory(p.slate), t(-0.15, 0.84), [r * 0.73, r * 0.158, r * 0.18], [theta, 0, 0]);
    if (i % 3 === 1) a.beam(plasma, t(-0.29, 0.87), t(0.076, 0.94), r * 0.031, r * 0.021, true);
  }
  for (const s of [-1, 1])
    a.beam(p.steel, [x - 0.31 * r, y, z + s * 0.868 * r], [x + 2.36 * r, y, z + s * 0.9 * r], r * 0.08);
  for (let i = 0; i < 5; i++) {
    a.hoop(
      i === 1 ? plasma : p.frost,
      [x + (0.18 + i * 0.38) * r, y, z],
      r * (0.96 - i * 0.019),
      r * 0.068,
      [0, Math.PI / 2, 0],
      i === 1,
    );
  }
  for (let i = 0; i < 10; i++) {
    const theta = (i * Math.PI) / 5;
    a.box(
      coat.refractory(p.steel),
      [x + 1.8 * r, y + Math.cos(theta) * 0.9 * r, z + Math.sin(theta) * 0.9 * r],
      [1.35 * r, 0.17 * r, 0.22 * r],
      [theta, 0, 0],
    );
  }
}

/** Bow is +X. Engines and panels are paired explicitly, never mirrored via
 * negative scales. Chart models keep the identifying shapes without rivets. */
export function buildVessel(ship: HullAppearance, fine = true, live = false) {
  const { hullCategory: cat, hullSize: size, upgrades = {}, accessories = [] } = ship;
  const rank = size === 'l' ? 3 : size === 'm' ? 2 : 1;
  const a = new Atelier(fine ? 28 : 8, 0.83);
  const c = cat === 'combat' ? p.terra : cat === 'cargo' ? p.ochre : cat === 'civil' ? p.mint : p.amber;
  const plasma = ship.engineType === 'hot' ? p.amber : ship.engineType === 'gas' ? p.plasma : p.blue;
  if (cat === 'probe' && fine) {
    const grade = ship.probeLevel === 3 ? 3 : ship.probeLevel === 2 ? 2 : 1;
    const tracker = buildTracker(grade);
    const nozzle = grade === 1 ? 0.036 : grade === 2 ? 0.083 : 0.09;
    const offset = grade === 1 ? -0.6 : grade === 2 ? -0.725 : -0.825;
    const location: XYZ = [offset, 0, 0];
    if (live) tracker.add(exhaust(location, nozzle, plasma, 0, true));
    return tracker;
  }
  const engines: { point: XYZ; r: number }[] = [];
  const engine = (x: number, y: number, z: number, r: number) => {
    a.mark('fire', () => drive(a, x, y, z, r, plasma, fine));
    engines.push({ point: [x - r * 0.346, y, z], r });
  };
  if (fine && cat === 'combat' && rank === 3) {
    buildBattleship(a, engine);
  } else if (fine && cat === 'combat') {
    buildFighter(a, engine, rank === 2);
  } else if (cat === 'cargo') {
    buildFreighter(a, engine, rank, fine, upgrades, accessories);
  } else if (fine && cat === 'civil') {
    buildLiner(a, engine, rank);
  } else if (fine && cat === 'personal') {
    buildCourier(a, engine);
  } else if (cat === 'probe') {
    const level = ship.probeLevel ?? 1;
    a.beam(p.brass, [-0.66, 0, 0], [0.74, 0, 0], 0.32, 0.37, false, 8);
    a.beam(p.pearl, [0.55, 0, 0], [0.98, 0, 0], 0.2, 0.73, false, 20);
    a.beam(p.glass, [0.985, 0, 0], [1.015, 0, 0], 0.64, 0.65, false, 20);
    a.beam(p.frost, [0.97, 0, 0], [1.43, 0, 0], 0.065);
    a.ball(p.ice, [1.45, 0, 0], [0.12, 0.12, 0.12], true);
    for (const s of [-1, 1]) {
      a.box(p.steel, [0, 0, 1.1 * s], [0.14, 0.11, 2]);
      for (let j = 0; j < 3; j++) {
        const z = s * (0.87 + 0.53 * j);
        a.box(p.frost, [0, 0, z], [1.36, 0.065, 0.51]);
        a.box(p.cobalt, [0, 0, z], [1.28, 0.071, 0.46]);
      }
      if (level === 3) a.beam(p.terra, [-0.95, 0, 0.4 * s], [-0.25, 0, 0.4 * s], 0.18);
    }
    engine(-0.98, 0, 0, level === 1 ? 0.14 : 0.21);
  } else if (cat === 'personal') {
    a.hull(p.pearl, [
      [-1.4, 0, 0.14, 0.56],
      [-0.42, 0, 0.31, 0.64],
      [1.3, 0, 0.18, 0.28],
      [2, 0.04, 0.05, 0.11],
    ]);
    a.hull(p.glass, [
      [-0.55, 0.18, 0.07, 0.29],
      [0.22, 0.19, 0.26, 0.38],
      [1.43, 0.14, 0.04, 0.14],
    ]);
    a.hull(p.ochre, [
      [-1.6, 0.15, 0.15, 0.08],
      [-0.56, 0.31, 0.09, 0.15],
      [0.06, 0.39, 0.035, 0.15],
    ]);
    for (const s of [-1, 1]) {
      a.hull(p.brass, [
        [-1.95, 0.32, 0.045, 0.02, s * 1.65],
        [-1.06, 0, 0.11, 0.52, s * 0.94],
        [0.85, -0.055, 0.084, 0.11, s * 0.42],
      ]);
      a.hull(p.pearl, [
        [-1.74, 0.34, 0.065, 0.025, s * 1.58],
        [-0.98, 0.09, 0.07, 0.49, s * 0.92],
        [0.9, -0.03, 0.095, 0.075, s * 0.42],
      ]);
      a.beam(p.amber, [-1.81, 0.34, s * 1.6], [0.88, -0.055, s * 0.48], 0.026, 0.018, true);
      engine(-1.54, 0, s * 0.5, 0.23);
    }
    a.hoop(p.ochre, [-0.68, 0, 0], 0.73, 0.058, [0, Math.PI / 2, 0]);
    a.hoop(p.ice, [-0.65, 0, 0], 0.72, 0.013, [0, Math.PI / 2, 0], true);
  } else if (cat === 'civil') {
    a.hull(p.pearl, [
      [-1.88, 0, 0.2, 0.39],
      [-1.26, 0, 0.47, 0.62],
      [1.14, 0, 0.38, 0.54],
      [1.86, 0.02, 0.21, 0.33],
      [2, 0.06, 0.085, 0.16],
    ]);
    a.hull(p.glass, [
      [0.75, 0.28, 0.05, 0.38],
      [1.25, 0.25, 0.13, 0.47],
      [1.9, 0.12, 0.04, 0.31],
    ]);
    a.hull(p.mint, [
      [-1.97, 0.18, 0.04, 0.065],
      [-1.37, 0.54, 0.11, 0.1],
      [0.85, 0.38, 0.05, 0.12],
    ]);
    for (const s of [-1, 1]) {
      a.hull(p.mint, [
        [-1.85, 0.04, 0.055, 0.12, s * 1.02],
        [-0.97, 0, 0.16, 0.46, s * 0.77],
        [1.05, 0, 0.11, 0.09, s * 0.56],
      ]);
      engine(-1.91, 0.055, s * 0.81, 0.24);
      for (let i = 0; i < (fine ? 13 : 4); i++) {
        const x = -1.22 + i * (fine ? 0.18 : 0.57);
        a.mark('window', () => a.lamp(p.blue, [x, 0.144, s * (0.617 - (x + 1.22) * 0.032)], [0.42, 0.06, 0.045]));
      }
    }
    for (let i = 0; i < rank; i++) {
      const x = -1.15 + i * 0.54;
      a.hoop(p.steel, [x, 0, 0], 0.72, 0.069, [0, Math.PI / 2, 0]);
      a.hoop(p.blue, [x + 0.06, 0, 0], 0.72, 0.022, [0, Math.PI / 2, 0], true);
    }
    engine(-2, 0, 0, 0.37);
  } else {
    // Interceptor, twin rail frigate or flying fortress.
    const large = rank === 3,
      w = large ? 0.94 : rank === 2 ? 0.56 : 0.35;
    a.hull(p.slate, [
      [-1.9, 0, 0.22, w * 0.8],
      [-1.19, 0.02, 0.39, w],
      [0.58, 0, 0.32, w * 0.79],
      [2.17, -0.04, 0.088, 0.12],
    ]);
    a.hull(p.frost, [
      [-1.83, 0.12, 0.08, w * 0.94],
      [-0.88, 0.23, 0.21, w * 0.955],
      [0.83, 0.19, 0.09, w * 0.62],
      [2.12, 0.01, 0.054, 0.13],
    ]);
    a.hull(p.glass, [
      [0.02, 0.37, 0.075, 0.21],
      [0.51, 0.35, 0.17, 0.23],
      [1.38, 0.13, 0.057, 0.12],
    ]);
    a.hull(c, [
      [-1.66, 0.25, 0.12, 0.11],
      [-1.2, 0.395, 0.065, 0.13],
      [0.15, 0.42, 0.019, 0.08],
    ]);
    for (const s of [-1, 1]) {
      const span = large ? 1.18 : rank === 2 ? 1.38 : 1.75;
      a.hull(p.steel, [
        [-1.86, 0.07, 0.08, 0.152, s * span],
        [-1.17, 0.01, 0.117, span * 0.58, s * span * 0.69],
        [1.18, 0, 0.09, 0.09, s * w * 0.62],
      ]);
      a.hull(c, [
        [-1.95, 0.08, 0.058, 0.082, s * span],
        [-1.37, 0.08, 0.095, 0.17, s * (span - 0.14)],
        [0.67, 0.08, 0.056, 0.06, s * w],
      ]);
      a.box(p.steel, [-1.33, 0.37, s * 0.48], [0.66, 0.59, 0.096], [s * 0.38, 0, -0.44]);
      a.lamp(p.red, [-1.5, 0.638, s * 0.581], [0.2, 0.04, 0.05]);
      engine(-2.02, 0.02, s * (large ? 0.77 : 0.43), large ? 0.35 : 0.255);
      if (rank >= 2) {
        a.hull(p.frost, [
          [-1.55, 0.13, 0.125, 0.11, s * span],
          [-0.72, 0.09, 0.26, 0.23, s * 0.99],
          [1.65, 0.03, 0.105, 0.115, s * 0.75],
        ]);
        a.beam(p.carbon, [1.26, 0.08, s * 0.76], [2.07, 0.08, s * 0.76], 0.064);
        a.lamp(p.red, [2.08, 0.08, s * 0.76], [0.04, 0.05, 0.055]);
      }
      if (large)
        for (let i = 0; i < 6; i++) {
          const x = -1.38 + i * 0.38;
          a.box(i % 2 ? p.steel : p.frost, [x, 0.37, s * 0.63], [0.33, 0.24, 0.31]);
          a.lamp(p.amber, [x, 0.38, s * 0.79], [0.225, 0.07, 0.03]);
          a.drum(p.slate, [x, 0.56, s * 0.6], 0.11, 0.19, 0.09, 8);
        }
    }
    if (large) {
      a.box(p.steel, [-0.59, 0.61, 0], [0.65, 0.5, 0.62]);
      a.box(p.terra, [-0.55, 0.91, 0], [0.7, 0.16, 0.74]);
      a.lamp(p.blue, [-0.19, 0.87, 0], [0.02, 0.066, 0.57]);
      a.beam(p.frost, [-0.71, 0.9, 0], [-0.71, 1.31, 0], 0.023);
      engine(-2.15, 0, 0, 0.39);
    }
  }

  if (cat !== 'probe' && cat !== 'cargo') {
    for (const s of [-1, 1]) {
      a.lamp(s > 0 ? p.red : p.mint, [-1.47, 0.15, s * 0.69], [0.085, 0.072, 0.077]);
      if (fine && cat === 'combat' && rank === 1)
        for (let i = 0; i < 7; i++) {
          const x = -1.48 + i * 0.117;
          a.box(p.carbon, [x, 0.305, s * 0.24], [0.067, 0.06, 0.21], [0, s * 0.15, 0.15]);
        }
    }
  }

  if (cat === 'cargo' && fine)
    for (const s of [-1, 1]) {
      if (rank === 1) a.box(p.slate, [0.82, 0.045, 0.387 + s * 0.699], [1.389, 0.305, 0.14]);
      if (rank === 2) a.box(p.ochre, [0.348, 0.04, s * 0.545], [0.74, 0.163, 0.082]);
      if (rank === 3) a.box(p.slate, [0.284, 0.347, 0.825 * s], [0.662, 0.162, 0.046]);
    }
  if (!fine && cat !== 'probe' && cat !== 'personal') {
    // At chart scale the watch is a single strip on the actual bridge.
    const bridge: XYZ = cat === 'civil' ? [1.32, .38, 0]
      : cat === 'combat' ? [.51, .515, 0]
      : rank === 1 ? [1.72, .136, -.666] : [2.42, .445, 0];
    if (cat !== 'cargo' || rank !== 2)
      a.mark('window', () => a.lamp(p.ice, bridge, [.042, .055, .36]));
  }
  if (fine) landingSet(a, cat, size);
  const result = finishHull(a, cat + '-' + (size ?? ''), fine);
  addFittings(result, ship, fine);
  if (fine && cat === 'combat' && rank === 3) result.add(addCollars(ship.crusader?.docks));
  if (fine && cat === 'cargo') addRegistry(result, rank);
  for (const { point, r } of engines) {
    if (live) {
      result.add(exhaust(point, r, plasma, (point[2] + point[1]) * 13.73, fine));
    } else if (fine) {
      // The quay fits the whole thermal envelope, even after cooling.
      // Keep that clearance constant. Only residual heat lights the bell.
      const glow = halo(plasma, 4.36 * r, 0);
      glow.position.set(...point);
      glow.visible = false;
      glow.userData.burn = (_time: number, heat: number) => {
        glow.visible = heat > 0;
        glow.material.opacity = .49 * heat;
      };
      result.add(glow);
    }
  }
  return result;
}

/** A catalogue plate or a reserve exhibit has no operating systems.
 * The technical plate shows the full span of a solar instrument. */
export function exhibitVessel(ship: HullAppearance) {
  const model = buildVessel(ship);
  const rest = new HullDrive().sample({ hullCategory: ship.hullCategory }, 0, 0, true);
  mountHull(model)({ ...rest, deployment: ship.hullCategory === 'probe' ? 1 : 0 });
  return model;
}
