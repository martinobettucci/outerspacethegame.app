/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { worldSky } from '@atg/shared';
import { BufferAttribute, Group, InstancedMesh, Points } from 'three';
import { expect, it } from 'vitest';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { civicAt } from './architecture/civicWork';
import { assembly, civicCases, civicKeys, civicPlant, civicWorld } from './civicCases';
import { inspectionProject, projectEffects } from './civicEffects';
import { quayDeck } from './quayDeck';
import { buildStructure } from './colonyModels';
import { colonyGrid } from './planetRelief';
import { cost, measure, placements, writes } from './plantCost';
import { inhabitedLots, siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { portService } from './workingPorts';
import { workYards } from './workYards';
import { equipment } from './worksite/equipment';
import { dockMachine, machineDrive } from './worksite/mount';
import { serviceYard } from './worksite/serviceYard';
import { mechanismFor } from './worksite/site';

const sky = worldSky({ id: 'civic', seed: 'civic', artificial: false, climate: 'temperate' }, 12000, 1);

// Stress the machinery itself. Repeat each site with its own local work,
// even though only one of each kind can stand on a real world.
it.each(['mixed', ...civicKeys] as const)('measures forty level three plots · %s', mix => {
  const root = new Group(), grid = colonyGrid(40), motors = new BuildingDrives('civic');
  const lots = Array.from({ length: 40 }, (_, tileIndex) => ({
    ...civicPlant(mix === 'mixed' ? civicKeys[tileIndex % civicKeys.length]! : mix),
    id: 'civic-' + tileIndex, tileIndex,
  }));
  motors.reconcile(lots, lots.length);
  const sites = lots.flatMap(b => inhabitedLots(civicWorld(b), grid.sites));
  const yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites, lots);
  root.add(yards.root);
  const steps = lots.map(b => {
    const { load, civic } = siteActivity(b, civicWorld(b));
    expect(load).toBe(1);
    const model = buildStructure(b.key, b.level), plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x, 0, plot.z);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), motor = motors.get(b.id);
    root.add(model);
    return (at: number, still: boolean, powered: boolean) => {
      const rate = powered ? load : 0;
      const frame = motor?.sample(at, rate, still, b, undefined, undefined, powered ? civic : undefined), power = frame?.activity ?? rate;
      lights(.36, power);
      signal(at, sky, still, power, frame);
    };
  });
  const update = (still: boolean, powered: boolean) => (at: number) => {
    yards.tick(at, still);
    ports.tick(at, still);
    for (const step of steps) step(at, still, powered);
  };
  try {
    const run = update(false, true), working = measure(run, 0, root);
    const matrices = placements(root, () => run(12.75));
    const measured = cost(root), last = writes(root), held = measure(update(true, true), 13, root);
    const fixed = writes(root) - last;
    update(false, false)(26);
    update(false, false)(27);
    const parked = writes(root), stopped = measure(update(false, false), 28, root);
    console.info('Civic plots', JSON.stringify({ mix, matrices, ...measured, working, held, stopped }));
    expect(fixed).toBe(0);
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

it.each(civicCases)('measures an open $key L$level with rear pad and yard', async ({ key, level }) => {
  const b = civicPlant(key, level), motors = new BuildingDrives('civic');
  motors.reconcile([b], 1);
  const motor = motors.get(b.id), root = new Group();
  const w = civicWorld(b);
  if (b.key === 'artificial_planet_yard') w.orders = [assembly(b,8)];
  const { civic } = siteActivity(b, w);
  const actor = (await equipment[mechanismFor(b)]())(12, undefined, level, 'temperate');
  const berth = dockMachine(actor), yard = serviceYard('temperate'), drive = machineDrive(actor, yard);
  const model = buildStructure(key, level), project = inspectionProject(model,12,key);
  const signal = utilitySignals(model, b, true), lights = siteLamps(model), rail = motor && siteLamps(yard, true);
  root.add(berth, yard, model);
  const run = (at: number) => {
    const work = civic && civicAt(civic, w.serverNowMs + Math.round(1000 * at));
    const frame = motor?.sample(at, 1, false, b, undefined, undefined, work), power = frame?.activity ?? 1;
    project?.tick(frame,false);
    drive(at, power, false, b, sky, frame);
    lights(.36, power);
    rail?.(.36, power);
    signal(at, sky, false, power, frame);
  };
  try {
    // Register the lazily fitted overhead buffers before timing them.
    run(0);
    const timing = measure(run, 0, root), front = cost(berth);
    const total = cost(root), extra = projectTransfers(root, () => run(12.8));
    total.colour += extra.clouds;
    console.info('Civic open', JSON.stringify({ key, level, front, total, timing, extra }));
    expect(front.colour).toBeLessThanOrEqual(10);
    expect(front.faces).toBeLessThanOrEqual(20000);
    expect(timing.peakBytes).toBeGreaterThan(0);
  } finally { actor.dispose(); disposeTree(model); disposeTree(yard); }
}, 30_000);

// The two high projects have their own instance buffers. Count a full
// changed buffer even when only part of its capacity is in use.
function projectTransfers(root: Group, step: () => void) {
  const versions = new Map<BufferAttribute,number>();
  root.traverse(o => {
    if (o instanceof InstancedMesh)
      for (const attr of [o.instanceMatrix,o.instanceColor]) if (attr) versions.set(attr,attr.version);
  });
  step();
  let bytes = 0, arrays = 0, clouds = 0, points = 0;
  for (const [a,v] of versions) if (a.version !== v) {
    arrays++;
    bytes += a.array.byteLength;
  }
  root.traverseVisible(o => {
    if (o instanceof Points) { clouds++; points += o.geometry.getAttribute('position').count; }
  });
  return { bytes, arrays, clouds, points };
}

it('counts two high projects and a full shore in a forty-site stress scene', () => {
  const root = new Group(), grid = colonyGrid(39), motors = new BuildingDrives('headland');
  const lots = Array.from({ length: 40 }, (_, i) => ({
    ...civicPlant(civicKeys[i < 37 ? i % 3 : i - 34]!), id: 'shore-' + i, tileIndex: i === 39 ? null : i,
  }));
  motors.reconcile(lots,39);
  const sites = lots.flatMap(b => inhabitedLots(civicWorld(b), grid.sites));
  const yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites,lots);
  root.add(yards.root);
  const steps = lots.map(b => {
    const w = civicWorld(b), motor = motors.get(b.id)!;
    if (b.key === 'artificial_planet_yard') w.orders = [assembly(b,8)];
    const { civic } = siteActivity(b,w);
    if (b.tileIndex === null) {
      const quay = quayDeck({ plots: 3, works: null, climate: 'temperate', link: { x: .34, z0: -1.08, z1: -.55 } });
      root.add(quay.group);
      return (at: number, still: boolean) => {
        const f = motor.sample(at,1,still,b,undefined,undefined,civic);
        quay.tick(at, { shaft: f.seconds, still, night: .36, power: f.activity });
      };
    }
    const model = buildStructure(b.key,3), signal = utilitySignals(model,b,true), lights = siteLamps(model);
    const plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x,0,plot.z);
    const high = civic?.piece && projectEffects(model,707,civic.piece);
    root.add(model);
    return (at: number, still: boolean) => {
      const work = civicAt(civic!, w.serverNowMs + Math.round(1000 * at));
      const f = motor.sample(at,work.load,still,b,undefined,undefined,work);
      lights(.36,f.activity);
      signal(at,sky,still,f.activity,f);
      high?.(f,still);
    };
  });
  const update = (still: boolean) => (at: number) => {
    yards.tick(at,still);
    ports.tick(at,still);
    for (const step of steps) step(at,still);
  };
  try {
    const run = update(false), working = measure(run,0,root);
    const matrices = placements(root, () => run(12.75));
    const extra = projectTransfers(root, () => run(12.8));
    const measured = cost(root), held = measure(update(true),13,root);
    const idle = projectTransfers(root, () => update(true)(26));
    console.info('Civic headland', JSON.stringify({ matrices, ...measured, extra, working, held }));
    expect(matrices).toBeLessThanOrEqual(61);
    expect(measured.colour + extra.clouds).toBeLessThanOrEqual(287);
    expect(measured.shadow).toBeLessThanOrEqual(167);
    expect(measured.faces).toBeLessThanOrEqual(756740);
    expect(measured.depth).toBeLessThanOrEqual(724408);
    expect(extra.points).toBeGreaterThan(0);
    expect(extra.bytes).toBeGreaterThan(0);
    expect(working.peakBytes + extra.bytes).toBeLessThan(4_400_000);
    expect(working.peakRanges + extra.arrays).toBeLessThanOrEqual(300);
    expect(held.peakBytes + idle.bytes).toBe(0);
  } finally { disposeTree(root); }
},30_000);
