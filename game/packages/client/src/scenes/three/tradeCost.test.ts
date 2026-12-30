/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { worldSky } from '@atg/shared';
import { Group } from 'three';
import { expect, it } from 'vitest';
import type { PlanetDetail } from '../../api';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { colonyGrid } from './planetRelief';
import { cost, measure, placements, writes } from './plantCost';
import { inhabitedLots, siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { medicines, tradeCases, tradeKeys, tradePlant } from './tradeCases';
import { portService } from './workingPorts';
import { workYards } from './workYards';
import { equipment } from './worksite/equipment';
import { dockMachine, machineDrive } from './worksite/mount';
import { serviceYard } from './worksite/serviceYard';
import { mechanismFor } from './worksite/site';

const sky = worldSky({ id: 'trade', seed: 'trade', artificial: false, climate: 'temperate' }, 12000, 1);
const lots = Array.from({ length: 40 }, (_, tileIndex) => {
  const key = tradeKeys[tileIndex % tradeKeys.length]!;
  const recipe = key === 'lab' ? medicines[tileIndex % medicines.length]! : null;
  return { ...tradePlant(key, recipe, 3), tileIndex, id: 'lot-' + tileIndex };
});

it('moves eight of each site at the top level, including the yards, signals, lamps and port traffic', () => {
  const root = new Group();
  const world = { id: 'trade', buildings: lots, population: 12000, planetEfficiency: 1, popCap: 15000,
    serverNowMs: 1000, machining: [] } as unknown as PlanetDetail;
  const grid = colonyGrid(lots.length), motors = new BuildingDrives(world.id);
  motors.reconcile(lots, lots.length);
  const sites = inhabitedLots(world, grid.sites), yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites, lots);
  root.add(yards.root);
  const steps = lots.map(b => {
    const load = siteActivity(b, world).load;
    expect(load, b.key).toBe(1);
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe), plot = grid.sites[b.tileIndex]!;
    model.position.set(plot.x, 0, plot.z);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), motor = motors.get(b.id);
    root.add(model);
    return (at: number, still: boolean, staffed: boolean) => {
      const frame = motor?.sample(at, staffed ? load : 0, still, b), power = frame?.activity ?? (staffed ? load : 0);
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
    console.info('40 plots', JSON.stringify({ matrices, ...measured, dark: cost(root), working, held, stopped }));
    expect(writes(root)).toBe(parked);
    expect(measured.colour).toBeLessThanOrEqual(287);
    expect(measured.shadow).toBeLessThanOrEqual(167);
    expect(matrices).toBeLessThanOrEqual(61);
    expect(measured.faces).toBeLessThanOrEqual(756740);
    expect(measured.depth).toBeLessThanOrEqual(724408);
    expect(working.peakBytes).toBeLessThan(4_400_000);
    expect(working.peakRanges).toBeLessThanOrEqual(300);
    expect(held.peakBytes + stopped.peakBytes).toBe(0);
    expect(lots.every(b => motors.get(b.id))).toBe(true);
  } finally { disposeTree(root); }
}, 30_000);

it('opens one building at a time with the whole back, berth and yard', async () => {
  for (const { key, recipe, level } of tradeCases) {
    const b = tradePlant(key, recipe, level), motors = new BuildingDrives('trade');
    motors.reconcile([b], 1);
    const motor = motors.get(b.id), root = new Group();
    const actor = (await equipment[mechanismFor(b)]())(12, undefined, level, 'temperate', recipe);
    const berth = dockMachine(actor), yard = serviceYard('temperate'), drive = machineDrive(actor, yard);
    const model = buildStructure(b.key, b.level, 'temperate', b.status, b.recipe);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model), rail = motor && siteLamps(yard, true);
    root.add(berth, yard, model);
    const run = (at: number) => {
      const frame = motor?.sample(at, 1, false, b), power = frame?.activity ?? 1;
      drive(at, power, false, b, sky, frame);
      lights(.36, power);
      rail?.(.36, power);
      signal(at, sky, false, power, frame);
    };
    try {
      const timing = measure(run, 0, root), front = cost(berth);
      console.info('Open', JSON.stringify({ key, recipe, level, front, total: cost(root), timing }));
      expect.soft(front.colour).toBeLessThanOrEqual(10);
      expect.soft(front.faces).toBeLessThanOrEqual(20000);
      expect.soft(motor).toBeDefined();
    } finally { actor.dispose(); disposeTree(model); disposeTree(yard); }
  }
}, 30_000);
