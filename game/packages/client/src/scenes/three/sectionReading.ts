/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import type { SkyPicture } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { isTradeSite } from '../../tradeSites';
import { civicFaults } from './civicEnvelope';
import { stationClearance } from './tradeEnvelope';
import { seatFaults, yardFaults } from './yardEnvelope';
import { plotOf, sectionOf } from './yardModels';
import { processPose } from './architecture/stroke';
import { BuildingDrives } from './architecture/buildingDrive';
import type { ColonyCraft } from '../colonyCraft';
import { isFlight } from './architecture/flightService';
import { flightFaults } from './flightSweep';
import { machineSweeps } from './architecture/motionPlan';
import { isFactory } from './colonyModels';
import { disposeTree } from './atelier';
import { compareShapes } from './frontDifference';
import { partsOf } from './jointSkin';
import { machine, placed } from './productionCases';
import { factoryFaults } from './factoryCheck';
import { productionClearance } from './productionCheck';
import { seedOf } from './seedOf';
import { siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { waterClearance } from './waterCheck';
import { monitorMix } from './worksite/microphone';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineDrive } from './worksite/mount';
import { equipped, mechanismFor, readWorksite } from './worksite/site';

function positions(model: Object3D, prefix = '') {
  const values: number[] = [];
  // The tracker, rotor and distributor turn as groups. Other drives move corners
  // inside welded batches. Observe each at its actual point of motion.
  if (!prefix) model.traverse(o => {
    if (!(o.name === 'pivot' && o.userData.poweredPlant) && o.name !== 'sun-table' && o.name !== 'wheel') return;
    o.updateWorldMatrix(true, false);
    values.push(...o.matrixWorld.elements);
  });
  for (const part of partsOf(model)) if (part.mobile && part.name.startsWith(prefix)) {
    const xyz = part.geometry.getAttribute('position').array;
    for (let i = 3 * part.first; i < 3 * (part.first + part.count); i++) values.push(xyz[i]!);
  }
  if (!values.length || !values.every(Number.isFinite)) throw Error('Missing or invalid working vertices');
  return values;
}

const moved = (before: number[], after: number[]) =>
  before.length !== after.length || before.some((n, i) => n !== after[i]);

function lit(model: Object3D) {
  const lamp = model.getObjectByName('lamps');
  if (!(lamp instanceof Mesh && lamp.material instanceof MeshBasicMaterial)) throw Error('Missing working lights');
  return lamp.material.color.r > 0;
}

/** Feed a saved planet and its actual sky to the inspection. Take the
 * drive twice per frame, as on a map with the site camera open. Read the
 * fitted meshes, changes of vertex position and the two lamp circuits. */
export async function sectionReading(world: PlanetDetail, b: PlanetBuilding, scale: number, sky: SkyPicture, craft?: ColonyCraft) {
  const motors = new BuildingDrives(world.id);
  motors.reconcile(world.buildings, world.tiles);
  motors.orders(world.buildings, world);
  const site = readWorksite(world, b, scale, motors, craft);
  const motor = motors.get(b.id), { load, flight, yard: order, civic } = siteActivity(b, world, craft?.plan);
  const actor = order ? await sectionOf(b, world, site.climate) : await machine(b, seedOf(b.id), site.climate);
  const rear = order ? plotOf(b, world, site.climate) : placed(b, site.climate), front = dockMachine(actor), yard = new Group();
  try {
    const match = compareShapes(rear, front);
    const base = machineSweeps(actor.group) ? actor.group : actor.group.children[0]!;
    // The whole cycle of a factory is read in its own clearance tests.
    const faults = b.key === 'waterworks' ? waterClearance(base, true) : isFactory(b.key) ? factoryFaults(base, { job: motor?.job, seconds: 2 })
      : isFlight(b.key) ? [...flightFaults(base), ...flightFaults(rear)]
      : isTradeSite(b.key) ? [...stationClearance(base), ...stationClearance(rear)]
      : civic ? [...civicFaults(base, true), ...civicFaults(rear, false)]
      : order ? [...yardFaults(base), ...seatFaults(base), ...yardFaults(rear), ...seatFaults(rear)]
      : productionClearance(base);
    const step = machineDrive(actor, yard), rearStep = utilitySignals(rear, b, load > 0), lamps = siteLamps(rear);
    const draw = (t: number, hold = false) => {
      const reading = motor?.sample(t, load, hold, b, flight, order, civic);
      rearStep(t, sky, hold, reading?.activity ?? load, reading);
      lamps(Math.max(0, -sky.sun.height), reading?.activity ?? load);
      const frame = site.drives?.get(b.id)?.sample(t, site.load, hold, b, site.flight, site.yard, site.civic);
      step(t, frame?.activity ?? site.load, hold, b, sky, frame);
    };
    const picture = () => ({
      front: positions(front), rear: positions(rear),
      rows: b.lines?.map(({ recipe }) => ({
        front: positions(front, recipe + '/'), rear: positions(rear, recipe + '/'),
      })),
    });
    for (let k = 0; k <= 10; k++) draw(k / 10);
    let at = 1;
    // Do not mistake a balance resting at its stop for a still machine.
    // Bring both bearings to the first measuring stroke at the observed
    // load, in visible steps, without changing their initial phase.
    if (isTradeSite(b.key) && motor && load > 0) {
      const first = (17.1 - processPose(motor).time % 16) % 16;
      const span = first / load;
      if (span > 2_000) throw Error('Station too slow for this reading');
      for (let second = 1; second < span; second++) draw(at + second);
      at += span;
      draw(at);
    }
    const pose = picture();
    draw(at + .133);
    const next = picture();
    draw(at + .266, true);
    const held = picture();
    const lens = new WorkLens(.92, .8);
    lens.select('machine');
    lens.resize(900, 600);
    const mix = monitorMix(site, lens, world.serverNowMs, motor);
    const live = mix.points.filter(v => v.power > 0);
    const lines = b.lines?.map(({ recipe }, i) => ({
      food: recipe,
      working: moved(pose.rows![i]!.front, next.rows![i]!.front),
      mapWorking: moved(pose.rows![i]!.rear, next.rows![i]!.rear),
      voiced: live.some(v => v.id === b.id + '.' + recipe),
    }));
    return {
      key: b.key, level: b.level, recipe: b.recipe, foods: b.lines?.map(l => l.recipe),
      mechanism: mechanismFor(b), equipped: equipped(site, world.serverNowMs), match, faults,
      load, inspection: site.load, shaft: motor?.activity ?? site.load,
      ...(flight && { flight, shafts: motor?.flight, sounds: live.map(v => v.id) }),
      ...(civic && { civic, sounds: live.map(v => v.id) }),
      ...(order && { yard: order, sounds: live.map(v => v.id) }),
      working: moved(pose.front, next.front), mapWorking: moved(pose.rear, next.rear),
      held: !moved(next.front, held.front), mapHeld: !moved(next.rear, held.rear),
      voiced: live.some(v => v.clip === b.key), lines,
      mapLights: lit(rear), machineLights: lit(front),
    };
  } finally { disposeTree(rear); actor.dispose(); }
}
