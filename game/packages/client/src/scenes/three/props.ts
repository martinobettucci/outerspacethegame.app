/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 | docs/DESIGN_SYSTEM_APP.md §14.136 | docs/MANUAL_PLAN.md §10.119 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DESIGN_SYSTEM_APP.md §14.133 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 | docs/ASSET_PIPELINE.md §10 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { holdExtension } from './fixtures/holdExtension';
import { makePlanToken } from './planToken';
import {routerCradle,repairCradle} from './fixtures/spares';
import { isGenerator, PLAN_DESIGNS, BUILDINGS, GEAR, RESOURCES, type ResourceId } from '@atg/shared';
import { Atelier, paint as p, randomFrom, seedOf, type XYZ } from './atelier';

import { build as canister } from './fixtures/canisters';
import { build as packed } from './fixtures/remedies';
import { build as forge } from './fixtures/foundry';
import { build as plate } from './fixtures/shroud';
import { build as reservoir } from './fixtures/reservoir';
import { build as bond } from './fixtures/bond';
import { build as drive } from './fixtures/drive';
import { build as optics } from './fixtures/observatory';
import { build as recovery } from './fixtures/recovery';
import { build as habitat } from './fixtures/habitat';
import { build as gyro } from './fixtures/gyro';
import { build as probeCradle } from './fixtures/probeCradle';
import { build as beacon } from './fixtures/beacon';

const ores: Partial<Record<ResourceId, [number, number]>> = {
  ore: [0x874732, 0xe29b62],
  lithium: [0xc36d93, 0xffcbcf],
  phosphor: [0xe25b37, 0xff9951],
  sulfur: [0xba9e14, 0xffef45],
  silicon: [0x6357a8, 0xcbc8fc],
  uranium: [0x426837, 0xaffc46],
  carbon: [0x27323d, 0x6a7283],
  crystal_hot: [0xcf301e, 0xff9632],
  crystal_cold: [0x0577be, 0x89faff],
  crystal_temperate: [0x098350, 0x52ffa6],
  crystal_nox: [0x742ab8, 0xff69fa],
};
const tanks: Partial<Record<ResourceId, number>> = {
  fuel_cold: p.blue,
  fuel_hot: p.terra,
  fuel_gas: p.plasma,
};

const fluids: Partial<Record<ResourceId, number>> = {
  oxygen: 0,
  hydrogen: 1,
  deuterium: 2,
  water: 3,
  heavy_water: 4,
};

function cylinder(a: Atelier, x: number, y: number, z: number, r: number, h: number, c: number) {
  a.drum(c, [x, y, z], r, h).drum(c, [x, y + h * 0.54, z], r, h * 0.08, 0.55 * r);
  for (const s of [-1, 1]) {
    a.drum(p.slate, [x, y + h * 0.47 * s, z], r * 1.03, h * 0.085).drum(
      p.frost,
      [x, y + h * 0.365 * s, z],
      r * 1.03,
      h * 0.04,
    );
  }
  a.drum(p.steel, [x, y + h * 0.62, z], r * 0.54, h * 0.1).drum(
    p.joint,
    [x, y + h * 0.69, z],
    r * 0.43,
    h * 0.04,
  );
  a.lamp(p.amber, [x, y, z + r], [r * 0.24, h * 0.51, r * 0.055]);
}

/** Keyed safety-couplers distinguish the temperature and plasma classes,
 * even with greyscale vision. Star-fuel is lined and thermally isolated. */
function starFuel(a: Atelier, id: ResourceId, color: number) {
  const n = id === 'fuel_cold' ? 6 : id === 'fuel_hot' ? 8 : 4;
  const light = n === 6 ? p.ice : n === 8 ? p.amber : 0xc795ff;
  const radius = n === 4 ? 0.54 : 0.64;
  cylinder(a, 0, 0, 0, radius, 1.52, color);
  for (let i = 0; i < n; i++) {
    const t = (i * Math.PI * 2) / n;
    const at = (r: number, y: number): XYZ => [r * Math.cos(t), y, r * Math.sin(t)];
    const rot: XYZ = [0, -t, 0];
    const c = i % 2 ? p.steel : p.pearl;
    a.box(c, at(radius, -0.04), [0.158, 1.29, 0.155], rot)
      .box(p.joint, at(radius + 0.086, -0.01), [0.023, 0.94, 0.096], rot)
      .lamp(light, at(radius + 0.1, 0.261), [0.011, 0.287, 0.04], rot);
    for (const s of [-1, 1]) {
      a.box(p.brass, at(radius + 0.07, 0.476 * s), [0.076, 0.105, 0.169], rot).beam(
        p.black,
        at(radius + 0.117, 0.476 * s),
        at(radius + 0.084, 0.476 * s),
        0.029,
      );
      a.beam(c, at(radius, 0.622 * s), at(radius - 0.16, 0.846 * s), 0.082, 0.035);
    }
    if (n === 4) {
      const conduit = t + Math.PI * 0.25;
      const side: XYZ = [0.626 * Math.cos(conduit), 0, 0.626 * Math.sin(conduit)];
      cylinder(a, side[0], 0, side[2], 0.163, 1.19, p.slate);
      a.drum(light, [side[0], 0.83, side[2]], 0.087, 0.025, 0.077, 12, undefined, true);
    }
  }
  for (const s of [-1, 1]) {
    a.hoop(p.slate, [0, s * 0.778, 0], radius - 0.031, 0.055);
    a.hoop(light, [0, s * 0.622, 0], radius + 0.012, 0.018, undefined, true);
    if (n === 8) for (let i = 0; i < 5; i++) a.hoop(p.steel, [0, s * (0.064 + 0.052 * i), 0], 0.65, 0.016);
  }
  a.drum(p.steel, [0, 1.06, 0], 0.301, 0.079, 0.297, n)
    .drum(p.black, [0, 1.1, 0], 0.214, 0.062, 0.214, n)
    .hoop(p.brass, [0, 1.14, 0], 0.158, 0.032)
    .drum(light, [0, 1.142, 0], 0.106, 0.013, 0.106, n, undefined, true);
}

function fuelCells(a: Atelier) {
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.38 : -0.38,
      z = i < 2 ? -0.38 : 0.38;
    cylinder(a, x, 0, z, 0.33, 1.3, p.ochre);
    a.hoop(p.lime, [x, 0.73, z], 0.17, 0.029, undefined, true).drum(
      p.steel,
      [x, 0.935, z],
      0.13,
      0.052,
      0.09,
      6,
    );
    for (let j = 0; j < 4; j++) {
      const u = x + Math.cos(j * Math.PI * 0.5) * 0.331,
        v = z + Math.sin(j * Math.PI * 0.5) * 0.331;
      a.beam(p.carbon, [u, -0.45, v], [u, 0.45, v], 0.024);
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [-1, 1])
      a.box(p.steel, [s * 0.73, 0, z * 0.73], [0.092, 1.42, 0.092]).drum(
        p.brass,
        [s * 0.73, 0.747, z * 0.73],
        0.049,
        0.061,
        0.041,
        6,
      );
    for (const y of [-0.54, 0.48])
      a.box(p.slate, [0, y, s * 0.74], [1.56, 0.11, 0.092]).box(
        p.slate,
        [s * 0.74, y, 0],
        [0.092, 0.11, 1.56],
      );
    a.box(p.black, [0.74 * s, 0.024, 0], [0.048, 0.328, 0.522]);
    for (let j = 0; j < 4; j++)
      a.lamp(j === 0 ? p.amber : p.lime, [0.765 * s, 0.024, j * 0.108 - 0.16], [0.008, 0.2, 0.05]);
    a.beam(p.steel, [0, 0.705, s * 0.665], [0, 0.946, s * 0.45], 0.057);
  }
  a.beam(p.carbon, [0, 0.946, -0.476], [0, 0.946, 0.476], 0.094, 0.094, false, 14);
  a.box(p.slate, [0, -0.69, 0], [1.6, 0.18, 1.6]);
}

/** Each commodity has its own material palette and large silhouette. A supply
 * can be recognised by packaging even at the small size used by a stock row. */
export function buildSupply(id: ResourceId) {
  const a = new Atelier(24, 0.71),
    rand = randomFrom(seedOf(id));
  const color = tanks[id],
    mineral = ores[id];
  if (mineral) {
    const crystal = RESOURCES[id].tier === 'crystal';
    for (let i = 0; i < 8; i++) {
      const radius = 0.24 + rand() * 0.4;
      a.rock(
        i % 2 ? p.slate : p.steel,
        [(rand() - 0.5) * 1.25, -0.27, (rand() - 0.5) * 1.1],
        [radius, radius * 0.65, radius * 0.86],
        [rand(), rand(), rand()],
        3,
      );
    }
    if (crystal) {
      for (let i = 0; i < 6; i++) {
        const t = i * Math.PI * 0.4,
          x = Math.cos(t) * 0.5,
          z = Math.sin(t) * 0.5;
        const h = i === 0 ? 1.64 : 0.63 + rand() * 0.54,
          d = i === 0 ? 0.025 : 0.47;
        const base: XYZ = [x * 0.6, -0.15, z * 0.6],
          tip: XYZ = [x * (1 + d), h * 0.77, z * (1 + d)];
        a.beam(mineral[0], base, tip, 0.31, 0.225, false, 5)
          .beam(mineral[1], tip, [x * (1 + 1.4 * d), h, z * (1 + 1.4 * d)], 0.226, 0.012, false, 5)
          .beam(
            mineral[1],
            [base[0], 0.1, base[2] + 0.245],
            [tip[0], tip[1], tip[2] + 0.21],
            0.023,
            0.014,
            true,
          );
      }
    } else
      for (let i = 0; i < 42; i++) {
        const radius = i < 10 ? 0.26 + rand() * 0.31 : 0.05 + rand() * 0.19;
        const theta = i * 2.399;
        const spread = i === 0 ? 0 : i < 10 ? 0.4 + rand() * 0.17 : 0.46 + rand() * 0.26;
        const center: XYZ = [
          Math.cos(theta) * spread,
          i === 0 ? 0.37 : rand() * 0.44 - 0.035,
          Math.sin(theta) * spread,
        ];
        a.rock(
          i % 3 ? mineral[0] : mineral[1],
          center,
          [radius, radius * (0.73 + rand()), radius * 0.9],
          [rand(), rand(), rand()],
          i < 10 ? 5 : 2,
        );
      }
  } else if (fluids[id] !== undefined) {
    cradle(a);
    canister(fluids[id], 1, false, a);
  } else if (color) {
    starFuel(a, id, color);
  } else if (id === 'fuel_cells') {
    fuelCells(a);
  } else if (id.startsWith('food') || id.startsWith('med')) {
    cradle(a);
    packed(id.startsWith('food') ? 0 : 1, Number(id.slice(-1)), false, a);
  } else if (id === 'junk') {
    for (let i = 0; i < 15; i++) {
      const c = i % 4 === 0 ? p.ochre : i % 3 === 0 ? p.slate : i % 2 ? p.steel : p.brass;
      const x = rand() * 1.35 - 0.67,
        y = rand() * 0.45,
        z = rand() * 1.16 - 0.58;
      a.box(
        c,
        [x, y, z],
        [0.16 + 0.42 * rand(), 0.14 + 0.15 * rand(), 0.16 + 0.3 * rand()],
        [rand(), rand(), rand()],
      ).beam(c, [x, y, z], [x + 0.33 * (rand() - 0.5), y + 0.32, z + 0.33 * (rand() - 0.5)], 0.044, 0.033);
    }
    for (let i = 0; i < 8; i++)
      a.hull(i % 2 ? p.steel : p.brass, [
        [-0.56 + rand() * 0.4, rand() * 0.75, 0.09, 0.24, rand() - 0.5],
        [0.64, rand() * 0.7, 0.13, 0.16, rand() - 0.5],
      ]);
    for (let i = 0; i < 4; i++)
      a.hoop(
        i % 2 ? p.terra : p.frost,
        [rand() - 0.48, rand() * 0.8, rand() - 0.4],
        0.38,
        0.08,
        [rand(), rand(), rand()],
        false,
        Math.PI * 1.74,
      );
  } else {
    const c =
      id === 'gold' ? 0xffb21c : id === 'steel_h' ? p.steel : id === 'aluminium' ? p.pearl : p.frost;
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3 - j; i++) {
        const z = (i - (2 - j) * 0.5) * 0.49;
        a.hull(c, [
          [-0.89, j * 0.3, 0.12, 0.19, z],
          [-0.8, j * 0.3, 0.145, 0.23, z],
          [0.8, j * 0.3, 0.145, 0.23, z],
          [0.89, j * 0.3, 0.12, 0.19, z],
        ]);
      }
    const stripe =
      id === 'steel_h' ? p.terra : id === 'steel_l' ? p.amber : id === 'gold' ? p.brass : p.slate;
    for (const s of [-1, 1]) {
      a.box(p.carbon, [s * 0.54, -0.208, 0], [0.188, 0.13, 1.62]);
      for (let j = 0; j < 3; j++) {
        const end = (3 - j) * 0.245;
        for (const z of [-1, 1]) {
          a.box(stripe, [s * 0.54, 0.299 * j, z * end], [0.107, 0.304, 0.033]);
          a.box(stripe, [s * 0.54, 0.299 * j + 0.15, z * (end - 0.12)], [0.107, 0.028, 0.256]);
          if (!j) a.box(p.steel, [s * 0.54, 0.018, z * (end + 0.02)], [0.151, 0.113, 0.044]);
        }
      }
      a.box(p.carbon, [s * 0.91, 0, 0.49], [0.018, 0.123, 0.27]);
      for (let j = 0; j < 6; j++)
        a.box(j % 3 ? p.frost : stripe, [s * 0.921, 0, 0.386 + j * 0.04], [0.009, 0.095, 0.013]);
    }
  }
  return a.finish(id);
}

function cradle(a: Atelier, enhanced = false) {
  const metal = enhanced ? p.brass : p.frost,
    trim = enhanced ? p.amber : p.blue;
  a.box(p.joint, [0, -0.52, 0], [1.61, 0.26, 1.19]);
  for (const s of [-1, 1]) {
    a.box(metal, [0, -0.43, s * 0.565], [1.75, 0.2, 0.13])
      .box(p.carbon, [0, -0.45, s * 0.636], [1.36, 0.1, 0.015])
      .lamp(trim, [0.12, -0.45, s * 0.648], [0.94, 0.035, 0.015]);
    for (const z of [-1, 1])
      a.drum(p.slate, [s * 0.76, -0.32, z * 0.565], 0.068, 0.06, 0.062, 6)
        .box(p.steel, [s * 0.82, -0.57, z * 0.49], [0.15, 0.185, 0.27])
        .box(p.black, [s * 0.899, -0.56, z * 0.49], [0.007, 0.086, 0.2])
        .drum(p.frost, [s * 0.76, -0.28, z * 0.565], 0.031, 0.03, 0.016, 8);
    for (let i = 0; i < 5; i++)
      a.box(i === 2 ? p.terra : p.steel, [s * 0.811, -0.47, i * 0.12 - 0.24], [0.035, 0.13, 0.06]);
  }
}

/** Separate recoil cradles, mirrored lift arms and one coolant manifold. */
function broadside(a: Atelier, grade: number) {
  a.drum(p.slate, [0, -0.27, 0], 0.51, 0.17)
    .drum(p.steel, [0, -0.16, 0], 0.46, 0.06)
    .hoop(p.ochre, [0, -0.15, 0], 0.44, 0.029)
    .hull(p.slate, [
      [-0.81, 0.16, 0.23, 0.49],
      [-0.62, 0.21, 0.33, 0.655],
      [-0.14, 0.21, 0.32, 0.61],
      [0.06, 0.1, 0.21, 0.59],
    ]);
  for (const s of [-1, 1]) {
    a.drum(p.steel, [-0.3, 0.25, 0.637 * s], 0.226, 0.115, 0.193, 16, [Math.PI / 2, 0, 0])
      .drum(p.black, [-0.3, 0.25, 0.706 * s], 0.145, 0.044, 0.154, 16, [Math.PI / 2, 0, 0])
      .drum(p.terra, [-0.3, 0.25, 0.73 * s], 0.087, 0.047, 0.095, 6, [Math.PI / 2, 0, 0])
      .beam(p.ochre, [-0.12, 0.1, 0.582 * s], [0.25, 0.25, 0.582 * s], 0.05)
      .beam(p.steel, [0.24, 0.245, 0.582 * s], [0.46, 0.39, 0.582 * s], 0.027);
    for (let i = 0; i < 6; i++)
      a.box(p.joint, [-0.751 + i * 0.055, 0.191, 0.58 * s], [0.029, 0.3, 0.06], [0, 0, -0.145]);
    a.box(p.frost, [-0.472, 0.532, 0.354 * s], [0.48, 0.073, 0.416], [0, 0, 0.027]);
  }
  a.box(p.carbon, [-0.42, 0.527, 0], [0.462, 0.204, 0.259]).lamp(
    p.amber,
    [-0.18, 0.54, 0],
    [0.019, 0.087, 0.199],
  );
  for (let i = 0; i < grade; i++) {
    const z = (i - (grade - 1) * 0.5) * 0.406;
    const point = (u: number): XYZ => [u, 0.283 + 0.213 * u, z];
    const jacket = (t: number, d: number, r: number, c: number, end = r) =>
      a.beam(c, point(t), point(t + d), r, end, false, 16);
    jacket(-0.11, 1.19, 0.106, p.carbon);
    jacket(-0.06, 0.334, 0.194, p.steel, 0.157);
    jacket(0.245, 0.251, 0.15, p.pearl, 0.137);
    jacket(0.42, 0.053, 0.147, p.ochre);
    jacket(0.77, 0.052, 0.13, p.steel);
    jacket(0.93, 0.191, 0.154, p.frost, 0.126);
    jacket(1.115, 0.026, 0.097, p.black);
    a.beam(grade === 3 ? p.blue : p.amber, point(1.138), point(1.144), 0.064, 0.064, true, 12);
    for (let j = 0; j < 4; j++) jacket(0.509 + j * 0.05, 0.023, 0.131, p.slate);
    for (const s of [-1, 1])
      a.box(p.joint, [1.011, 0.511, z + s * 0.132], [0.089, 0.046, 0.026], [0, 0, 0.21]);
  }
}

const protection: Record<string, number> = {
  armor_l2: 0,
  armor_l3: 0,
  ballast_shielding: 1,
  flare_dampers: 2,
  metamorphic_hull: 3,
  solar_sails: 4,
  hull_patch_kit: 5,
};
const fabrication: Record<string, number> = {
  arc_furnace: 0,
  smelting_run: 1,
  heat_recycler: 2,
  electrolysis_vat: 3,
  electrolyzer: 4,
  electrolyzer_l2: 4,
  bilge_purifier: 5,
  fab_bay: 6,
};
const injection: Record<string, number> = {
  fuel_l2: 0,
  fuel_l3: 4,
  advanced_refueling_system: 1,
  cell_cracker: 2,
  cell_decompressor: 3,
};
const handling: Record<string, number> = { cargo_netting: 0, haggler_matrix: 1, cryo_larder: 2 };

/** A bolted installation sled for each module. Radars, coils, winches, tanks
 * and armor all have different interfaces. Gold rails indicate enhanced stock. */
export function buildGear(key: string) {
  const gear = GEAR[key];
  if (!gear) throw new Error('Unknown equipment: ' + key);
  if (gear.design)
    return makePlanToken(
      PLAN_DESIGNS.findIndex((k) => k === gear.design),
      BUILDINGS[gear.design].tier,
      isGenerator(gear.design) ? gear.design : undefined,
    );
  const a = new Atelier(24, 0.71),
    k = key.replace(/_enhanced$/, ''),
    enhanced = key !== k;
  const grade = k.endsWith('_l3') ? 3 : k.endsWith('_l2') ? 2 : 1;
  cradle(a, enhanced);
  const grab: Record<string, number> = {
    mooring_winch: 0,
    kedge_winch: 1,
    docking_clamps: 2,
    salvage_grapnel: 3,
    harvest_rig: 4,
    junk_collector: 5,
    claim_rig: 2,
    ore_hopper: 3,
  };
  const life: Record<string, number> = {
    berth_module: 0,
    colonizer: 1,
    hydroponic_run: 2,
    vivarium: 3,
    cryo_stasis_pod: 4,
    med_synth: 5,
    apothecary_still: 5,
  };
  if(k==='salvo_router')routerCradle(a)
  else if(k==='repair_cassette')repairCradle(a)
  else if (k === 'gyro_stabilizers') gyro(enhanced, a);
  else if (k === 'probe_cradle') probeCradle(enhanced, a);
  else if (k === 'beacon_transponder') beacon(enhanced, a);
  else if (gear.slot === 'cargo' && gear.kind === 'upgrade') holdExtension(a, grade);
  else if (gear.slot === 'obs' || k === 'stargate_caller') {
    const variation =
      k === 'signal_mirror'
        ? 0
        : k === 'deep_scan_pulse'
          ? 1
          : k === 'survey_suite'
            ? 2
            : k === 'stargate_caller'
              ? 4
              : 3;
    optics(variation, grade, enhanced, a);
  } else if (grab[k] !== undefined) {
    recovery(grab[k], k === 'claim_rig' ? 3 : k === 'ore_hopper' ? 2 : grade, enhanced, a);
  } else if (life[k] !== undefined) {
    habitat(life[k], k === 'apothecary_still' ? 3 : grade, enhanced, a);
  } else if (gear.slot === 'weapon') {
    broadside(a, grade);
  } else if (gear.slot === 'engine' || k === 'ram_scoop') {
    const drives: Record<string, number> = {
      escape_thrusters: 1,
      trim_vanes: 2,
      gravity_sling: 3,
      course_optimizer: 4,
      jump_primer: 5,
      ram_scoop: 6,
    };
    drive(drives[k] ?? 0, grade, enhanced, a);
  } else if (protection[k] !== undefined) {
    plate(protection[k], grade, enhanced, a);
  } else if (fabrication[k] !== undefined) {
    forge(fabrication[k], grade, enhanced, a);
  } else if (injection[k] !== undefined) {
    reservoir(injection[k], grade, enhanced, a);
  } else if (handling[k] !== undefined) {
    bond(handling[k], grade, enhanced, a);
  } else throw new Error('Missing fixture for ' + key);
  if (enhanced)
    for (const s of [-1, 1]) a.hoop(p.amber, [s * 0.62, -0.23, 0], 0.54, 0.027, [0, Math.PI / 2, 0], true);
  return a.finish(key);
}
