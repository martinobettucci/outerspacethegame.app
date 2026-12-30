/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import { worldSky } from '@atg/shared';
import { Group } from 'three';
import { expect, it } from 'vitest';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { colonyGrid } from './planetRelief';
import { cost, measure, placements, writes } from './plantCost';
import { inhabitedLots, siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { articles, loaded, productionOrders, yardCases, yardPlant, yardWorld } from './yardCases';
import { yardKeys, type YardKey } from './architecture/yardOrders';
import { portService } from './workingPorts';
import { workYards } from './workYards';
import { equipment } from './worksite/equipment';
import { dockMachine, machineDrive } from './worksite/mount';
import { serviceYard } from './worksite/serviceYard';
import { mechanismFor } from './worksite/site';
import { sectionOf } from './yardModels';

const sky = worldSky({ id: 'yard', seed: 'yard', artificial: false, climate: 'temperate' }, 12000, 1);
// A mixed colony can hide an expensive bearing. Also fill all forty
// plots with one type. Engage the medium rollers and the two-ring request.
it.each(['mixed', ...yardKeys] as const)('moves forty top-level sites with lamps, signals and traffic · %s', mix => {
  const root = new Group();
  const lots = Array.from({ length: 40 }, (_, tileIndex) => {
    const key: YardKey = mix === 'mixed' ? yardKeys[tileIndex % yardKeys.length]! : mix;
    const recipe = key === 'shipyard' ? 'engine_cold' : null;
    return { ...yardPlant(key, 3, recipe), tileIndex, id: 'lot-' + tileIndex };
  });
  const orders = lots.flatMap(b => mix === 'shipyard' ? [
    productionOrders(b).find(o => o.subject?.category === 'combat' && o.subject.size === 'm')!,
    articles(b).find(o => o.subject?.name === 'gyro_stabilizers_enhanced')!,
  ] : loaded(b));
  const world = { ...yardWorld(lots[0]!), buildings: lots, orders };
  const grid = colonyGrid(lots.length), motors = new BuildingDrives(world.id);
  motors.reconcile(lots, lots.length);
  const sites = inhabitedLots(world, grid.sites), yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites, lots);
  root.add(yards.root);
  const steps = lots.map(b => {
    const { load, yard } = siteActivity(b, world);
    expect(load).toBe(1);
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe, undefined, undefined, yard?.fit), plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x, 0, plot.z);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), motor = motors.get(b.id);
    root.add(model);
    return (at: number, still: boolean, staffed: boolean) => {
      const frame = motor?.sample(at, staffed ? load : 0, still, b, undefined, yard), power = frame?.activity ?? (staffed ? load : 0);
      lights(.36, power);
      signal(at, sky, still, power, frame);
    };
  });
  const update = (still: boolean, staffed: boolean) => (at: number) => {
    yards.tick(at, still);
    ports.tick(at, still);
    for (const step of steps) step(at, still, staffed);
  };
  try {
    const run = update(false, true), working = measure(run, 0, root);
    const matrices = placements(root, () => run(12.75));
    const measured = cost(root), last = writes(root), held = measure(update(true, true), 13, root);
    expect(writes(root)).toBe(last);
    update(false, false)(26);
    update(false, false)(27);
    const parked = writes(root), stopped = measure(update(false, false), 28, root);
    console.info('40 plots', JSON.stringify({ mix, matrices, ...measured, dark: cost(root), working, held, stopped }));
    expect(writes(root)).toBe(parked);
    expect(matrices).toBeLessThanOrEqual(61);
    expect(measured.colour).toBeLessThanOrEqual(287);
    expect(measured.shadow).toBeLessThanOrEqual(167);
    expect(measured.faces).toBeLessThanOrEqual(756740);
    expect(measured.depth).toBeLessThanOrEqual(724408);
    expect(working.peakBytes).toBeLessThan(4_400_000);
    expect(working.peakRanges).toBeLessThanOrEqual(300);
    expect(held.peakBytes + stopped.peakBytes).toBe(0);
    expect(lots.every(b => motors.get(b.id))).toBe(true);
  } finally { disposeTree(root); }
}, 30_000);

it('opens one building at a time with the whole back, berth and yard', async () => {
  for (const { key, recipe, level } of yardCases) {
    const b = yardPlant(key, level, recipe), motors = new BuildingDrives('yard');
    motors.reconcile([b], 1);
    const motor = motors.get(b.id), root = new Group();
    const reading = siteActivity(b, yardWorld(b)).yard!;
    const actor = (await equipment[mechanismFor(b)]())(12, undefined, level, 'temperate', recipe, reading.fit);
    const berth = dockMachine(actor), yard = serviceYard('temperate'), drive = machineDrive(actor, yard);
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe, undefined, undefined, reading.fit);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), rail = motor && siteLamps(yard, true);
    root.add(berth, yard, model);
    const run = (at: number) => {
      const frame = motor?.sample(at, 1, false, b, undefined, reading), power = frame?.activity ?? 1;
      drive(at, power, false, b, sky, frame);
      lights(.36, power);
      rail?.(.36, power);
      signal(at, sky, false, power, frame);
    };
    try {
      const timing = measure(run, 0, root), front = cost(berth);
      console.info('Open', JSON.stringify({ key, recipe, level, front, total: cost(root), timing }));
      expect(front.colour).toBeLessThanOrEqual(10);
      expect(front.faces).toBeLessThanOrEqual(20000);
      expect(timing.peakBytes).toBeGreaterThan(0);
    } finally { actor.dispose(); disposeTree(model); disposeTree(yard); }
  }
}, 30_000);

it('fits every combination of main seat and equipment on the open floor', async () => {
  let cases = 0, faces = 0, colour = 0, shadow = 0, depth = 0;
  for (const { key, recipe, level } of yardCases) {
    const b = yardPlant(key, level, recipe);
    const main = [[], ...productionOrders(b).map(job => [job])];
    const secondary = key === 'weapon_foundry' ? [[]] : [[], ...articles(b).map(job => [job])];
    for (const item of main) for (const fitting of secondary) {
      const actor = await sectionOf(b, yardWorld(b, [...item, ...fitting]));
      try {
        const berth = dockMachine(actor);
        actor.tick(0, 1, false);
        const price = cost(berth);
        cases++;
        faces = Math.max(faces, price.faces);
        colour = Math.max(colour, price.colour);
        shadow = Math.max(shadow, price.shadow);
        depth = Math.max(depth, price.depth);
        expect(price.faces).toBeLessThanOrEqual(20_000);
        expect(price.colour).toBeLessThanOrEqual(10);
      } finally { actor.dispose(); }
    }
  }
  console.info('Fittings', JSON.stringify({ cases, faces, colour, shadow, depth }));
}, 60_000);
