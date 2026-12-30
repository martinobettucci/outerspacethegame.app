/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BUILDING_LEVELS, worldSky } from '@atg/shared';
import { Group } from 'three';
import { expect, it } from 'vitest';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../../api';
import { assignBerths, berthGuests, portBerths, portLoads, standingPorts } from '../berthPlan';
import type { ColonyCraft } from '../colonyCraft';
import { BuildingDrives } from './architecture/buildingDrive';
import { disposeTree } from './atelier';
import { groundCraft } from './groundCraft';
import { boardPlan, moorings, placeParcel } from './parcelLayout';
import { colonyGrid } from './planetRelief';
import { cost, measure, placements, writes } from './plantCost';
import { machine, placed } from './productionCases';
import { inhabitedLots, siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { portService } from './workingPorts';
import { dockVisit } from './worksite/dockVisit';
import { readWorksite } from './worksite/site';
import { dockMachine, machineDrive } from './worksite/mount';
import { serviceYard } from './worksite/serviceYard';
import { workYards } from './workYards';

const services = ['spaceport', 'probe_pad', 'telescope', 'obs_station'] as const;
const sky = worldSky({ id: 'flight', seed: 'flight', artificial: false, climate: 'temperate' }, 12000, 1);
function colony(buildings: PlanetBuilding[], tiles: number) {
  const world = { id: 'flight', tiles, buildings, population: 12000, popCap: 15000, planetEfficiency: 1,
    serverNowMs: 1000, probes: { built: 0, capacity: 15, maxLevel: 3, nextAt: null },
    stock: { ore: { amount: 1000 }, silicon: { amount: 1000 } },
  } as unknown as PlanetDetail;
  const motors = new BuildingDrives(world.id);
  motors.observe(world);
  return { world, motors };
}

function fullBerths(buildings: PlanetBuilding[]) {
  const ports = standingPorts(buildings);
  const docked = ports.flatMap(p => portBerths(p.level).map((hullSize,i) =>
    ({ id: p.id + '-' + i, hullCategory: i % 2 ? 'civil' : 'cargo', hullSize } as ShipView)));
  const plan = assignBerths(ports, berthGuests(docked,undefined));
  return { ports, plan, docked, ground: [], stored: [], roster: [{ place: 'dock', craft: docked }],
    loads: portLoads(plan, ports), storeId: null } satisfies ColonyCraft;
}

// Stress the four models equally, including ten copies of each unique
// building. Include the ten marine foundations and the working yard.
it.each(['mixed', 'maximum', 'occupied'])('updates forty flight services on the map (%s)', setting => {
  let tiles = 0;
  const buildings = Array.from({ length: 40 }, (_, i) => {
    const key = services[i % services.length]!, level = setting !== 'mixed' ? 3 : 1 + Math.floor(i / 4) % 3;
    return { ...specimen(key, 'temperate', null, level, 1).building, id: 'post-' + i, tileIndex: key === 'probe_pad' ? null : tiles++ };
  });
  const root = new Group(), { world, motors } = colony(buildings, tiles);
  const grid = colonyGrid(tiles), { plan, piers } = boardPlan(buildings, tiles), sea = moorings(grid, false, piers);
  const lots = inhabitedLots(world, grid.sites), yards = workYards(lots, 101), ports = portService(root, 101);
  ports.update(lots, buildings);
  root.add(yards.root);
  const craft = setting === 'occupied' ? fullBerths(buildings) : undefined;
  const steps = Array.from(plan, ([index, b]) => {
    const model = placed(b), { load, flight } = siteActivity(b, world, craft?.plan), motor = motors.get(b.id);
    if (craft && b.key === 'spaceport') expect(flight?.occupied).toBe(63);
    expect(load).toBe(1);
    placeParcel(model, grid, sea, index, false);
    const signal = utilitySignals(model, b, true), lights = siteLamps(model);
    root.add(model);
    return (at: number, still: boolean, staffed: boolean) => {
      const frame = motor?.sample(at, staffed ? load : 0, still, b, flight), power = frame?.activity ?? (staffed ? load : 0);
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
    expect(steps).toHaveLength(40);
    expect(piers).toBe(10);
    const run = update(false, true), working = measure(run, 0, root);
    const matrices = placements(root, () => run(12.75)), measured = cost(root), last = writes(root);
    const held = measure(update(true, true), 13, root);
    expect.soft(writes(root)).toBe(last);
    update(false, false)(26);
    update(false, false)(27);
    const parked = writes(root), stopped = measure(update(false, false), 28, root);
    console.info('40 ' + setting, JSON.stringify({ matrices, ...measured, working, held, stopped }));
    expect.soft(writes(root)).toBe(parked);
    expect.soft(measured.colour).toBeLessThanOrEqual(287);
    expect.soft(measured.shadow).toBeLessThanOrEqual(167);
    expect.soft(matrices).toBeLessThanOrEqual(61);
    expect.soft(measured.faces).toBeLessThanOrEqual(756740);
    expect.soft(measured.depth).toBeLessThanOrEqual(724408);
    expect.soft(working.peakBytes).toBeLessThan(4_400_000);
    expect.soft(working.peakRanges).toBeLessThanOrEqual(300);
    expect.soft(held.peakBytes + stopped.peakBytes).toBe(0);
    expect.soft(buildings.every(b => motors.get(b.id))).toBe(true);
    if (craft) {
      // Vessel batches have their own budget. Also log the whole colony
      // with all sixty berths occupied, on top of the forty buildings.
      const ships = groundCraft(root,grid,()=>{});
      ships.reconcile(craft, buildings.filter(b => b.key === 'spaceport').map(b =>
        ({ id:b.id,level:b.level,...grid.sites[b.tileIndex!]! })), [], []);
      expect(ships.moored()).toHaveLength(60);
      const power = (id: string) => motors.get(id)?.activity ?? 0;
      const all = measure(at => { run(at); ships.light(.36,power); }, 41, root);
      const scene = cost(root);
      console.info('40 plus 60 hulls', JSON.stringify({ ...scene, all }));
      expect.soft(scene.colour).toBeLessThanOrEqual(287);
      expect.soft(scene.shadow).toBeLessThanOrEqual(167);
      expect.soft(scene.faces).toBeLessThanOrEqual(756740);
      expect.soft(scene.depth).toBeLessThanOrEqual(724408);
      ships.dispose();
    }
  } finally { disposeTree(root); }
}, 30_000);

it.each(BUILDING_LEVELS)('opens one service at a time, including the rear building and yard at L%i', async level => {
  for (const key of services) {
    const b = specimen(key, 'temperate', null, level, 1).building;
    const { world, motors } = colony([b], 1), motor = motors.get(b.id);
    const craft = fullBerths([b]), site = readWorksite(world,b,1,motors,craft);
    const { load, flight } = site;
    const actor = await machine(b, 17), front = dockMachine(actor), root = new Group();
    const plot = placed(b), yard = serviceYard('temperate'), drive = machineDrive(actor, yard);
    const signal = utilitySignals(plot, b, true), light = siteLamps(plot), apron = siteLamps(yard, true);
    plot.position.set(-.48, .061, 0);
    root.add(front, plot, yard);
    const update = (both: boolean) => (at: number) => {
      const frame = motor?.sample(at, load, false, b, flight), power = frame?.activity ?? load;
      drive(at, power, false, b, sky, frame);
      if (both) {
        signal(at, sky, false, power, frame);
        light(.36, power);
        apron(.36, power);
      }
    };
    try {
      const moving = measure(update(false), 0, front), scene = measure(update(true), 13, root);
      const measured = cost(front);
      console.info(key + ' L' + level, JSON.stringify({ front: measured, moving, both: cost(root), scene }));
      expect.soft(measured.colour).toBeLessThanOrEqual(10);
      expect.soft(measured.faces).toBeLessThanOrEqual(20_000);
      if (key === 'spaceport') {
        const visit = dockVisit(root,() => {});
        visit.read(site);
        const run = update(true);
        const all = measure(at => { run(at); visit.light(.36,load); },26,root);
        console.info('quay L' + level, JSON.stringify({ ...cost(root), all }));
      }
    } finally { front.removeFromParent(); actor.dispose(); disposeTree(root); }
  }
}, 30_000);
