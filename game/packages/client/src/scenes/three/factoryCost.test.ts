/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.184 */
import { ALL_BUILDING_KEYS, BUILDINGS, CRYSTAL_RESOURCES, recipesForBuilding, worldSky, type BuildingKey } from '@atg/shared';
import { Group } from 'three';
import { expect, it } from 'vitest';
import type { PlanetDetail } from '../../api';
import { specimen } from '../../../studies/yard/specimen';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { colonyGrid } from './planetRelief';
import { cost, measure, placements, transfers, writes } from './plantCost';
import { inhabitedLots, siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { portService } from './workingPorts';
import { workYards } from './workYards';

const factories: BuildingKey[] = ['smelter', 'refinery', 'crystal_extractor', 'fuelcell_plant', 'workshop'];
/** Eight of each factory: every recipe, every kind of order, every level. */
function lots() {
  return Array.from({ length: 40 }, (_, tileIndex) => {
    const key = factories[tileIndex % 5]!, turn = Math.floor(tileIndex / 5), level = 1 + turn % 3;
    const list = key === 'crystal_extractor' ? CRYSTAL_RESOURCES.map(id => 'extract:' + id)
      : key === 'workshop' ? [null] : recipesForBuilding(key).map(r => r.id);
    return { ...specimen(key, 'temperate', list[turn % list.length]!, level, 1).building, tileIndex, id: 'lot-' + tileIndex,
      effBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel?.[level - 1] ?? null };
  });
}

it('moves forty factories within the phone ceilings of the colony', () => {
  expect(factories.every(key => ALL_BUILDING_KEYS.includes(key))).toBe(true);
  const buildings = lots(), root = new Group();
  const kinds = ['ship', 'item', 'vehicle'];
  const world = { id: 'mixed', buildings, population: 12000, planetEfficiency: 1, popCap: 15000, serverNowMs: 1000,
    machining: buildings.filter(b => b.key === 'workshop').map((b, i) => ({ id: b.id, hostId: b.id, status: 'running', kind: kinds[i % 3] })),
  } as unknown as PlanetDetail;
  const grid = colonyGrid(buildings.length), motors = new BuildingDrives(world.id);
  motors.reconcile(buildings, buildings.length);
  motors.observe(world as never);
  const sky = worldSky({ id: world.id, seed: world.id, artificial: false, climate: 'temperate' }, 12000, 1);
  const sites = inhabitedLots(world, grid.sites), yards = workYards(sites, 101), ports = portService(root, 101);
  ports.update(sites, buildings);
  root.add(yards.root);
  const steps = buildings.map(b => {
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
    const matrices = placements(root, () => run(12.75)), changes = transfers(root, () => run(12.8));
    const measured = cost(root), last = writes(root), held = measure(update(true, true), 13, root);
    expect(writes(root)).toBe(last);
    update(false, false)(26);
    update(false, false)(27);
    const parked = writes(root), stopped = measure(update(false, false), 28, root);
    console.info('40 factories', JSON.stringify({ matrices, changes, ...measured, dark: cost(root), working, held, stopped }));
    expect(writes(root)).toBe(parked);
    // The ceilings of the forty mixed plots, stores and mines included.
    expect(measured.colour).toBeLessThanOrEqual(287);
    expect(measured.shadow).toBeLessThanOrEqual(167);
    expect(matrices).toBeLessThanOrEqual(61);
    expect(measured.faces).toBeLessThanOrEqual(756740);
    expect(measured.depth).toBeLessThanOrEqual(724408);
    expect(working.peakBytes).toBeLessThan(4_400_000);
    expect(working.peakRanges).toBeLessThanOrEqual(300);
    expect(held.peakBytes + stopped.peakBytes).toBe(0);
    expect(buildings.every(b => motors.get(b.id))).toBe(true);
  } finally { disposeTree(root); }
}, 30_000);
