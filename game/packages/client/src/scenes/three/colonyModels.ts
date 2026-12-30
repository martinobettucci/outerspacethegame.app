/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 | docs/MANUAL_PLAN.md §10.120 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import * as T from 'three';
import { GENERIC_MINE } from '@atg/shared';
import { buildSeparator } from './architecture/genericMine';
import { build as buildWaterworks } from './architecture/waterworks';
import { build as buildDryMine } from './architecture/mine';
import { build as buildGasWell } from './architecture/gasworks';
import { build as buildFarm } from './architecture/farm';
import { isYard, type YardFit } from './architecture/yardOrders';
import { isFlight } from './architecture/flightService';
import { hasDrive } from './architecture/buildingDrive';
import { packPlot } from './jointSkin';
import { cropPlan, cropsOf, type Crop } from './crops';
import { isCivic } from './architecture/civicWork';
import { architecture } from './architecture';
import { TELESCOPE_TURN } from './architecture/telescope';
import * as solar from './architecture/solarField';
import * as wind from './architecture/windTurbine';
import type { BuildingKey, UnitKey, WorksStage } from '@atg/shared';
import { parkedMachines, planOf, siteOf, type Plan } from './works/stages';
import { isTradeSite } from '../../tradeSites';
import { Survey } from './works/survey';
import { Atelier, coat, paint as p, TAU, type XYZ } from './atelier';

/** The factories keep the ordinary foundation. Their machines stand clear of
 * its corners. The other powered plots carry a walk or a tray on the deck. */
const factories = ['smelter', 'refinery', 'crystal_extractor', 'fuelcell_plant', 'workshop'] as const;
export type Factory = (typeof factories)[number];
export const isFactory = (key: BuildingKey): key is Factory => (factories as readonly string[]).includes(key);
const ownDeck = (key: BuildingKey) => hasDrive(key) && !isFactory(key) && !isTradeSite(key);

const sides = [-1, 1];
const horizontal: XYZ = [Math.PI / 2, 0, 0];
const around = (
  n: number,
  radius: number,
  act: (x: number, z: number, angle: number, i: number) => void,
) => {
  for (let i = 0; i < n; i++) {
    const angle = (TAU * i) / n;
    act(Math.sin(angle) * radius, Math.cos(angle) * radius, angle, i);
  }
};

function beacon(a: Atelier, x: number, y: number, z: number, h = 0.18) {
  a.beam(p.frost, [x, y, z], [x, y + h, z], 0.011, 0.005);
  a.ball(p.red, [x, y + h, z], [0.017, 0.017, 0.017], true);
}

function pad(a: Atelier, accent: number, level: number, water = false, flush = false) {
  if (water) {
    // Seat the foot on the inspection deck. One wide slab at Y .084
    // supports the stays and walk without a second face at the same height.
    a.box(p.carbon, [0, .03175, 0], [.845, .0635, .845]);
    a.box(p.joint, [0, .07375, 0], [.922, .0205, .916]);
  } else {
    a.box(p.carbon, [0, 0.034, 0], [0.845, 0.059, 0.845]);
    a.box(p.slate, [0, 0.062, 0], [0.79, 0.019, 0.79]);
    a.box(p.joint, [0, 0.076, 0], [0.68, 0.016, 0.68]);
  }
  if (flush) {
    // The truck and farm trays own the corners. Recess the service markers.
    for (const side of sides) for (const sign of sides) {
      a.box(p.steel, [.368 * side, .044, .434 * sign], [.14, .037, .042]);
      a.lamp(accent, [.368 * side, .044, .456 * sign], [.093, .015, .004]);
    }
  } else for (const s of sides)
    for (const t of sides) {
      a.box(p.steel, [s * 0.365, 0.053, t * 0.365], [0.139, 0.094, 0.139]);
      a.lamp(accent, [s * 0.396, 0.104, t * 0.365], [0.024, 0.012, 0.102]);
      a.box(p.frost, [s * 0.36, 0.075, t * 0.23], [0.08, 0.031, 0.13]);
    }
  for (let i = 0; i < level; i++)
    a.lamp(p.amber, [-0.068 + i * 0.07, 0.062, water ? .462 : .425], [0.048, 0.025, 0.014]);
}

/** Service pipe, heat shields, weather shelters and foundation lights are
 * attached outside the operational volume, clear of rotating equipment. */
function shelter(a: Atelier, climate: string, water = false) {
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const x = -0.242 + i * 0.121;
      a.box(p.steel, [x, 0.036, s * 0.421], [0.097, 0.037, 0.011]);
      a.box(p.joint, [x, 0.036, s * 0.428], [0.081, 0.018, 0.004]);
    }
    const c = climate === 'hot' ? p.brass : climate === 'poison' ? p.mint : p.frost;
    a.beam(p.carbon, [s * 0.426, 0.059, -0.32], [s * 0.426, 0.059, 0.32], 0.013);
    for (let i = 0; i < 5; i++)
      a.drum(c, [s * 0.426, 0.059, -0.3 + 0.15 * i], 0.016, 0.016, 0.016, 8, horizontal);
    // At water the front is a staffed walkway and the rear carries guy
    // wires. Fasten the climate kit to the otherwise clear rear service bay.
    if (water) {
      const x = s < 0 ? -.396 : -.074, z = -.405;
      a.box(p.slate, [x, .093, z], [.09, .018, .087]);
      if (climate === 'hot') {
        a.beam(p.slate, [x, .102, z], [x, .208, z], .006);
        a.box(p.cobalt, [x, .212, z], [.105, .01, .098], [-.16, 0, 0]);
        for (const d of [-.032, 0, .032])
          a.box(p.glass, [x + d, .219, z], [.028, .005, .092], [-.16, 0, 0]);
      } else if (climate === 'cold') {
        a.box(p.pearl, [x, .11, z], [.087, .016, .092]);
        for (const d of [-.024, 0, .024])
          a.drum(0x9abdd1, [x + d, .088, z - .047], .001, .042, .006, 5);
      } else if (climate === 'poison') {
        a.drum(p.slate, [x, .129, z], .036, .06, .022, 8);
        a.drum(p.ochre, [x, .164, z], .022, .026, .022);
        a.drum(p.steel, [x, .183, z], .016, .016, .029, 8);
        a.lamp(p.lime, [x, .195, z], [.01, .008, .01]);
      } else {
        a.beam(p.steel, [x, .1, z], [x, .16, z], .006, .004);
        a.lamp(p.amber, [x, .16, z], [.019, .01, .015]);
      }
      continue;
    }
    for (const t of sides) {
      const x = s * 0.367,
        z = t * 0.36;
      if (climate === 'hot') {
        a.beam(p.slate, [x, 0.105, z], [x, 0.219, z], 0.007);
        const angle: XYZ = [0.16 * t, 0, -0.38 * s];
        a.box(p.cobalt, [x, 0.223, z], [0.169, 0.012, 0.14], angle);
        for (let i = -1; i <= 1; i++)
          a.box(p.glass, [x + 0.041 * i, 0.232 - 0.016 * i * s, z], [0.037, 0.005, 0.135], angle);
      } else if (climate === 'cold') {
        a.box(p.pearl, [x, 0.108, z], [0.092, 0.018, 0.123]);
        for (let j = 0; j < 4; j++)
          a.drum(0x9abdd1, [s * (0.33 + j * 0.014), 0.078, t * 0.433], 0.0004, 0.05 + j * 0.006, 0.006, 5);
      } else if (climate === 'poison') {
        a.drum(p.slate, [x, 0.128, z], 0.047, 0.062, 0.025, 8);
        a.drum(p.ochre, [x, 0.155, z], 0.022, 0.034, 0.023);
        a.drum(p.steel, [x, 0.182, z], 0.033, 0.026, 0.014, 8);
        a.ball(p.lime, [x, 0.199, z], [0.007, 0.008, 0.007], true);
      } else {
        a.beam(p.slate, [x, 0.099, z], [x, 0.145, z], 0.006, 0.003);
        a.box(p.frost, [x, 0.146, z], [0.024, 0.008, 0.011]);
        a.lamp(p.amber, [x, 0.141, z], [0.022, 0.003, 0.009]);
      }
    }
  }
}

/** Lays the plan of a building on a kit, its moving part on another. */
function layPlan(key: BuildingKey, level: number, recipe: string | null | undefined, a: Atelier, rotor: Atelier, crops?: readonly Crop[], fit?: YardFit) {
  if (isYard(key)) return architecture[key](level, a, recipe, fit);
  if (key === 'waterworks') return buildWaterworks(level, a, recipe);
  if (key === 'mine' && recipe === GENERIC_MINE.recipe) return buildSeparator(a, rotor);
  if (key === 'mine') {
    const resource = recipe?.slice(8) || 'ore';
    if (['hydrogen', 'oxygen', 'deuterium'].includes(resource)) return buildGasWell(level, a, resource);
    return buildDryMine(level, a, resource);
  }
  if (key === 'farm') return buildFarm(level, a, crops);
  if (key === 'residential' || key === 'depot' || key === 'warehouse') return architecture[key](level, a);
  if (key === 'telescope' || key === 'obs_station') return architecture[key](level, a, rotor);
  if (key === 'spaceport' || key === 'probe_pad') return architecture[key](level, a);
  if (isFactory(key) || isTradeSite(key)) return architecture[key](level, a, recipe);
  return architecture[key](level, a);
}

/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142
 * What a building under works shows besides its status. */
export interface WorksLook {
  stage: WorksStage;
  /** Level that the works will reach, when the standing one stays. */
  goal?: number | null;
  /** The view moves the crane and the digger itself. */
  live?: boolean;
  /** Keep completed pieces visible, with all work lights off. */
  suspended?: boolean;
}
const plans = new Map<string, Plan>();
/** The sorted pieces of a design. They do not depend on the climate. */
export function surveyed(key: BuildingKey, level: number, recipe?: string | null, crops?: readonly Crop[]) {
  if (key === 'farm') crops ??= cropsOf({ key, recipe: recipe ?? null });
  const id = [key, level, key === 'mine' || key === 'waterworks' || key === 'lab' || isFactory(key) || key === 'shipyard' ? recipe : cropPlan(crops)].join('/');
  let plan = plans.get(id);
  if (!plan) {
    const kit = new Survey(16, 3.55);
    layPlan(key, level, recipe, kit, kit, crops);
    if (key === 'solar_field') solar.parked(level, kit);
    if (key === 'wind_turbine') wind.parked(level, kit);
    // An upgrade retains the old plan whole. Supply the dry plant, so
    // neither the operator nor a streak of lit water gets cast into it.
    const pieces = hasDrive(key)
      ? kit.pieces.filter(p => p.named !== 'detail' && !p.lit)
      : kit.pieces;
    plans.set(id, (plan = planOf(pieces)));
  }
  return plan;
}
function buildWorks(key: BuildingKey, level: number, climate: string, status: string, recipe: string | null | undefined, look: WorksLook, crops?: readonly Crop[]) {
  const stage = look.stage as Exclude<WorksStage, 'finished'>, a = new Atelier(16, 3.55, climate, undefined, isYard(key) || isCivic(key));
  const goal = surveyed(key, look.goal ?? level, recipe, crops), kept = look.goal ? surveyed(key, level, recipe, crops) : null;
  const site = siteOf({ stage, goal, kept, demolishing: status === 'demolishing', colour: p.pearl });
  if (kept) {
    // Keep the installed base under the new frame. Its service
    // lamps come back with the plant, never with the works crew.
    const base = isCivic(key) ? new Survey(16) : a;
    pad(base, p.amber, level, ownDeck(key), ownDeck(key) && key !== 'waterworks');
    shelter(base, climate, ownDeck(key));
    if (base instanceof Survey) for (const piece of base.pieces) if (!piece.lit) piece.lay(a);
  }
  for (const piece of site.pieces) piece.lay(a);
  if (!look.live) for (const piece of parkedMachines(site.machines, stage)) piece.lay(a);
  const model = a.finish(key + '-' + stage);
  model.userData.machines = site.machines;
  model.userData.stage = stage;
  model.traverse((m) => {
    if (m instanceof T.Mesh && m.name === 'lamps') m.material.color.setScalar(look.suspended ? 0 : 0.29);
  });
  return model;
}

export function buildStructure(
  key: BuildingKey,
  level = 1,
  climate = 'temperate',
  status = 'active',
  recipe?: string | null,
  look?: WorksLook,
  /** The foods of a farm. */
  crops?: readonly Crop[],
  fit?: YardFit,
) {
  if (key === 'farm') crops ??= cropsOf({ key, recipe: recipe ?? null });
  const stage = look?.stage ?? (status === 'constructing' || status === 'demolishing' ? 'semi' : 'finished');
  if (stage !== 'finished') return buildWorks(key, level, climate, status, recipe, { ...look, stage }, crops);
  const panels = key === 'residential' ? 'habitat-ceramic' : key === 'warehouse' ? 'freight-steel' : undefined;
  const a = new Atelier(16, 3.55, climate, panels, isFlight(key) || isYard(key) || isCivic(key)),
    rotor = new Atelier(16, 3.55, climate);
  const accent =
    status === 'demolishing'
      ? p.red
      : status !== 'active'
        ? p.amber
        : level === 3
          ? p.plasma
          : level === 2
            ? p.mint
            : p.blue;
  if (hasDrive(key)) a.mark('foundation', () => pad(a, accent, level, ownDeck(key), ownDeck(key) && key !== 'waterworks'));
  else pad(a, accent, level);
  const line = layPlan(key, level, recipe, a, rotor, crops, fit);
  if (hasDrive(key)) a.mark('climate', () => shelter(a, climate, ownDeck(key)));
  else shelter(a, climate);
  const model = a.finish(key + '-L' + level);
  if (key === 'solar_field' || key === 'wind_turbine') {
    model.userData.skyMachine = true;
    const drive = key === 'solar_field' ? solar : wind;
    const joint = drive.assembly(level, rotor);
    if (key === 'solar_field' && status !== 'active') joint.quaternion.identity();
    model.add(joint);
  }
  // The frame already casts the shadow of each recessed window. Keep
  // the glass reflective without making the whole aperture opaque.
  if (isFlight(key) || isYard(key) || isCivic(key)) for (const batch of model.children)
    if (batch.userData.skin === 'glass') batch.castShadow = false;
  const mobile = rotor.finish('pivot', recipe === GENERIC_MINE.recipe || isFlight(key));
  if (mobile.children.length) {
    mobile.userData.angularSpeed = status === 'active' ? (key === 'telescope' ? TELESCOPE_TURN : 0.26) : 0;
    mobile.userData.axis = 'y';
    model.add(mobile);
  }
  if (line) {
    packPlot(model);
    line.attach(model, crops);
  }
  if (status !== 'active')
    model.traverse((m) => {
      if (m instanceof T.Mesh && m.name === 'lamps') {
        if (line) m.userData.workingLevel = m.material.color.r;
        m.material.color.setScalar(line || status === 'retooling' || status === 'unpowered' ? 0 : status === 'idle' ? 0.29 : 1.04);
      }
    });
  return model;
}

/** Deployable batteries and tracked vehicles have no building footprint. */
export function buildUnit(key: UnitKey, level: number) {
  const a = new Atelier(16, 3.8),
    cupola = new Atelier(16, 3.8),
    launcher = new Atelier(16, 3.8);
  const tank = key.startsWith('tank'),
    heavy = key === 'turret_heavy',
    orbital = key === 'cannon';
  const air = key === 'tank_antiair',
    dual = key === 'tank_combined';
  const color = dual ? 0xb28449 : air ? 0x58728a : orbital ? 0xccc6b6 : heavy ? 0xa35036 : 0x728078;
  const trim = level === 3 ? p.ochre : level === 2 ? p.frost : p.steel;
  if (tank) {
    // Separate drive plates, raised idlers and return links.
    for (const s of sides) {
      a.box(p.joint, [0, 0.111, s * 0.237], [0.822, 0.189, 0.151]);
      for (let j = 0; j < 7; j++) {
        const x = -0.348 + j * 0.116,
          y = j === 0 || j === 6 ? 0.119 : 0.083;
        a.drum(p.carbon, [x, y, s * 0.237], 0.078, 0.154, 0.078, 16, horizontal);
        a.drum(p.steel, [x, y, s * 0.311], 0.057, 0.012, 0.05, 12, horizontal);
        a.drum(color, [x, y, s * 0.32], 0.023, 0.013, 0.021, 8, horizontal);
      }
      for (let i = 0; i < 16; i++) {
        const x = -0.377 + 0.05 * i;
        a.box(p.slate, [x, 0.211, s * 0.237], [0.043, 0.021, 0.164]);
        if (i > 0 && i < 15) a.box(p.slate, [x, 0.01, s * 0.237], [0.043, 0.021, 0.164]);
      }
      for (let j = 0; j < 6; j++) {
        const x = -0.339 + j * 0.134;
        a.box(coat.armour(color), [x, 0.25, s * 0.249], [0.127, 0.059, 0.172]);
        a.box(j === 1 ? trim : color, [x, 0.201, s * 0.327], [0.121, 0.091, 0.028], [0.14 * s, 0, 0]);
        if (level >= 2)
          a.box(j === 1 ? trim : p.slate, [x, 0.174, s * 0.346], [0.092, 0.047, 0.021], [0.2 * s, 0, 0]);
      }
      a.box(p.carbon, [0.394, 0.242, s * 0.226], [0.069, 0.061, 0.099]);
      a.lamp(p.ice, [0.43, 0.246, s * 0.226], [0.009, 0.028, 0.068]);
      a.lamp(p.red, [-0.417, 0.237, s * 0.225], [0.011, 0.023, 0.052]);
      a.drum(p.steel, [-0.418, 0.183, s * 0.121], 0.038, 0.117, 0.037, 16, [0, 0, Math.PI / 2]);
      a.drum(p.joint, [-0.48, 0.183, s * 0.121], 0.028, 0.01, 0.028, 16, [0, 0, Math.PI / 2]);
    }
    a.hull(coat.armour(color), [
      [-0.415, 0.19, 0.09, 0.19],
      [-0.26, 0.196, 0.12, 0.233],
      [0.176, 0.19, 0.126, 0.23],
      [0.464, 0.152, 0.04, 0.196],
    ]);
    for (let i = 0; i < 7; i++)
      a.box(p.joint, [-0.369 + 0.02 * i, 0.305, 0], [0.012, 0.013, 0.275], [0, 0, -0.22]);
    a.box(p.glass, [0.301, 0.258, 0], [0.074, 0.042, 0.192], [0, 0, -0.25]);
    a.box(trim, [0.284, 0.284, 0], [0.1, 0.015, 0.213], [0, 0, -0.25]);
  } else {
    a.drum(p.joint, [0, 0.044, 0], 0.415, 0.079, 0.394, 12);
    a.drum(p.slate, [0, 0.154, 0], 0.386, 0.205, 0.251, 12);
    a.hoop(p.ochre, [0, 0.096, 0], 0.393, 0.014);
    around(6, 0.377, (x, z, theta, i) => {
      a.beam(p.carbon, [x, 0.065, z], [x * 0.45, 0.297, z * 0.45], 0.048, 0.041);
      a.box(coat.armour(color), [x, 0.105, z], [0.142, 0.177, 0.125], [-0.325, theta, 0]);
      a.box(trim, [x, 0.194, z], [0.112, 0.022, 0.097], [0, theta, 0]);
      a.beam(p.steel, [x, 0.185, z], [x * 0.65, 0.261, z * 0.65], 0.024);
      a.lamp(i % 2 ? p.amber : p.ice, [x * 1.17, 0.094, z * 1.17], [0.065, 0.017, 0.031], [0, theta, 0]);
      if (heavy || orbital) {
        a.beam(p.carbon, [x * 0.79, 0.101, z * 0.79], [x * 1.235, 0.046, z * 1.235], 0.067, 0.057);
        a.drum(p.slate, [x * 1.24, 0.037, z * 1.24], 0.065, 0.055, 0.052, 8);
      }
    });
    a.drum(p.carbon, [0, 0.257, 0], 0.263, 0.059, 0.236, 16);
    around(12, 0.259, (x, z, t) => a.box(p.steel, [x, 0.257, z], [0.073, 0.04, 0.025], [0, t, 0]));
  }
  const height = tank ? 0.304 : 0.284;
  a.drum(p.joint, [0, height, 0], 0.22, 0.024, 0.218, 24);
  cupola.drum(p.carbon, [0, 0.026, 0], 0.209, 0.057, 0.207, 24);
  cupola.hoop(trim, [0, 0.045, 0], 0.205, 0.008);
  cupola.hull(coat.armour(color), [
    [-0.269, 0.128, 0.071, 0.139],
    [-0.16, 0.144, 0.101, 0.21],
    [0.058, 0.132, 0.096, 0.226],
    [0.197, 0.115, 0.056, 0.141],
  ]);
  for (const s of sides) {
    cupola.box(coat.armour(p.slate), [-0.034, 0.137, 0.203 * s], [0.246, 0.112, 0.054], [0.11 * s, 0, 0]);
    cupola.drum(trim, [0.083, 0.144, 0.222 * s], 0.065, 0.046, 0.065, 16, horizontal);
    cupola.drum(p.joint, [0.083, 0.144, 0.248 * s], 0.04, 0.012, 0.04, 12, horizontal);
    cupola.drum(color, [0.083, 0.144, 0.258 * s], 0.03, 0.012, 0.026, 8, horizontal);
    cupola.lamp(p.amber, [-0.178, 0.157, 0.211 * s], [0.044, 0.021, 0.009]);
    if (air || dual || orbital) {
      const tilt: XYZ = [0, 0, air ? 0.39 : 0.22];
      cupola.box(p.carbon, [-0.113, 0.216, s * 0.223], [0.25, 0.105, 0.099], tilt);
      cupola.box(color, [-0.122, 0.259, s * 0.223], [0.237, 0.03, 0.111], tilt);
      for (const d of sides)
        cupola.beam(
          p.slate,
          [-0.19, 0.203, s * 0.223 + d * 0.024],
          [0.021, 0.247, s * 0.223 + d * 0.024],
          0.022,
        );
    }
    if (level > 1)
      for (let j = 0; j < level; j++)
        cupola.box(trim, [-0.166 + j * 0.043, 0.11, s * 0.235], [0.032, 0.094, 0.03], [0, 0, -0.25]);
  }
  cupola.drum(p.joint, [-0.09, 0.244, 0], 0.102, 0.024, 0.105, 16);
  cupola.drum(color, [-0.09, 0.263, 0], 0.094, 0.019, 0.082, 16);
  cupola.box(p.carbon, [-0.063, 0.296, 0.026], [0.093, 0.049, 0.107]);
  cupola.lamp(p.blue, [-0.014, 0.297, 0.026], [0.008, 0.022, 0.078]);
  beacon(cupola, -0.207, 0.184, -0.09, 0.2);
  if (air || dual || orbital) {
    cupola.beam(p.steel, [-0.173, 0.21, 0.091], [-0.173, 0.386, 0.091], 0.016);
    cupola.box(p.glass, [-0.171, 0.38, 0.091], [0.048, 0.089, 0.224], [0, 0, -0.39]);
    for (let i = 0; i < 3; i++)
      cupola.lamp(p.ice, [-0.15, 0.374, 0.019 + 0.026 * i], [0.012, 0.029, 0.009], [0, 0, -0.39]);
  }
  const length = orbital ? 0.8 : air ? 0.52 : tank ? 0.68 : heavy ? 0.57 : 0.48;
  const count = air ? 2 : heavy && level === 2 ? 2 : dual ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * 0.154;
    const gauge =
      (heavy ? 0.059 : orbital ? 0.069 : air ? 0.028 : dual && i ? 0.026 : 0.038) + 0.003 * level;
    const pipe = (c: number, from: number, to: number, r: number, end = r, lit = false) =>
      launcher.beam(c, [length * from, 0, z], [length * to, 0, z], gauge * r, gauge * end, lit, 14);
    pipe(p.joint, 0, 1, 0.95, 0.76);
    pipe(p.steel, 0, 0.33, 1.22, 1);
    pipe(color, 0.068, 0.37, 1.45, 1.23);
    pipe(p.steel, 0.37, 0.45, 1.11);
    for (let j = 0; j < 4 + level; j++) {
      const n = 0.458 + 0.055 * j;
      pipe(j === 0 ? trim : p.carbon, n, n + 0.032, 1.074);
    }
    if (orbital || level > 1)
      for (const d of sides) {
        launcher.box(
          trim,
          [length * 0.58, d * gauge * 0.79, z],
          [length * 0.41, gauge * 0.62, gauge * 0.73],
        );
        launcher.lamp(
          orbital ? p.plasma : p.blue,
          [length * 0.58, d * gauge * 1.105, z],
          [length * 0.39, 0.006, gauge * 0.31],
        );
      }
    pipe(p.steel, 0.788, 0.886, 0.84);
    pipe(trim, 0.878, 0.904, 1.03);
    pipe(p.carbon, 0.903, 0.989, 1.12, 1.05);
    pipe(p.steel, 0.99, 1.01, 1.034);
    pipe(p.black, 1.011, 1.014, 0.777);
    pipe(orbital ? p.plasma : p.amber, 1.014, 1.016, 0.36, 0.36, true);
  }
  const model = a.finish(key + '-L' + level);
  const turret = cupola.finish('turret');
  turret.position.y = height;
  const barrel = launcher.finish('barrel');
  barrel.position.set(0.085, 0.144, 0);
  barrel.rotation.z = orbital ? 1.06 : air ? 0.74 : key === 'tank_ground' ? 0.108 : 0.41;
  const tip = new T.Object3D();
  tip.position.set(length * 1.016, 0, 0);
  tip.name = 'muzzle';
  barrel.add(tip);
  turret.add(barrel);
  model.add(turret);
  return model;
}
