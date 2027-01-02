/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @verifies docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 */
/** @verifies docs/BACKLOG.md#O1-45 | docs/AUDIO_PLAN.md §11.2 | docs/DAT.md §14.46 | docs/DESIGN_SYSTEM_APP.md §14.67 | docs/MANUAL_PLAN.md §10.46 */
import { Mesh, MeshBasicMaterial } from 'three';
import type { PlanetDetail } from '../../../api';
import { localIndustry } from '../../../audio/locations';
import { disposeTree } from '../atelier';
import { buildStructure } from '../colonyModels';
import { siteActivity } from '../siteActivity';
import { siteLamps } from '../sky/siteLamps';
import { houseSignature, progressOf, readWorksite } from './site';
import { it, expect, vi } from 'vitest';
import { specimen } from '../../../../studies/yard/specimen';
import { ListeningDesk } from '../../../audio/listeningDesk';
import { aimMix } from '../../../audio/aimMix';
import { WorkLens } from './workLens';
import { sitePickup, monitorMix } from './microphone';
const angle = () => {
  const lens = new WorkLens(0.8, 0.75);
  lens.resize(1020, 610);
  return lens;
};
it('puts a selected machine on its projected side, nearer on the machinery shot', () => {
  const site = specimen('spaceport', 'temperate', null, 2, 1),
    lens = angle();
  const solo = () => {
    const { points, zoom } = monitorMix(site, lens, 0);
    return aimMix(points, zoom, new Set(), 5)[0]!;
  };
  const far = solo();
  expect(far.pan).toBeGreaterThan(0.1);
  lens.rig.turn(180);
  lens.resize();
  expect(solo().pan).toBeCloseTo(-far.pan);
  lens.select('machine');
  expect(solo().gain).toBeGreaterThan(far.gain);
  expect(solo().pan).toBeCloseTo(0);
  for (const height of [0.25, 0.7, 1.05]) {
    const machine = new WorkLens(0.85, height);
    machine.select('machine');
    machine.resize(850, 610);
    const now = monitorMix(site, machine, 2000);
    expect(now.points[0]?.y).toBeCloseTo(0);
    const [voice] = aimMix(now.points, now.zoom, new Set(), 5);
    expect(voice!.gain).toBeGreaterThan(far.gain * 1.65);
  }
});
it('keeps emergency fire, the crew and building work on their own side of the image', () => {
  const site = specimen('mine', 'hot', null, 2, 0.75),
    lens = angle();
  site.building.condition = {
    hp: 1,
    maxHp: 5,
    revision: 1,
    incidentAt: 0,
    repairDueAt: 80000,
    repairOre: 1,
    abandoned: false,
  };
  const on = monitorMix(site, lens, 1000);
  expect(on.points.map((p) => p.clip)).toEqual(['mine', 'fire', 'repair']);
  expect(on.points[0]?.power).toBe(0);
  expect(on.points[1]!.x).toBeLessThan(0);
  expect(on.points[2]!.x).toBeLessThan(0);
  const sealed = monitorMix({ ...site, frozenAt: 500 }, lens, 1500);
  expect(sealed.points.filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['fire']);
  const building = monitorMix(
    {
      ...site,
      load: 0,
      works: 0.88,
      building: { ...site.building, condition: undefined, status: 'constructing' },
    },
    lens,
    5000,
  );
  expect(building.points.filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['building']);
});
it('returns the listener to the latest underlying scene without late updates', () => {
  const desk = new ListeningDesk(() => {}),
    base = {},
    receiver = {},
    lens = angle();
  const map = [{ id: 'map', clip: 'farm' as const, x: 0, y: 0, power: 0.8, selected: false }];
  desk.field(base, map, 1);
  const live = sitePickup(desk, receiver);
  const field = vi.spyOn(desk, 'field');
  const site = specimen('telescope', 'hot', null, 1, 0.95);
  for (let i = 0; i < 120; i++) live.place(site, lens, i * 16);
  expect(field).toHaveBeenCalledTimes(1);
  expect(desk.ambience).toEqual(['telescope']);
  desk.field(base, [{ ...map[0]!, clip: 'warehouse' }], 1.3);
  expect(desk.ambience).toEqual(['telescope']);
  // The works end while the monitor is open: the hammers stop, the machine is heard.
  live.place({ ...site, load: 0, works: 1, building: { ...site.building, status: 'constructing' } }, lens, 5000);
  expect(field.mock.lastCall![1].filter((p) => p.power > 0).map((p) => p.clip)).toEqual(['building']);
  live.place(site, lens, 5016);
  expect(desk.ambience).toEqual(['telescope']);
  live.release();
  live.place(site, lens, 9999);
  expect(desk.ambience).toEqual(['warehouse']);
  desk.dispose();
});

it('a timed retool is silent and still on the ground and at the machine', () => {
  const { building } = specimen('mine', 'hot', 'extract:ore', 2, 1);
  building.status = 'retooling';
  building.completesAt = new Date(5000).toISOString();
  const world = { population: 350, buildings: [building], tiles: 1 } as PlanetDetail;
  const site = readWorksite(world, building, 1);
  expect(siteActivity(building, world).load).toBe(0);
  expect(site.load).toBe(0);
  const ground = localIndustry(world, [{ x: 1, y: 1, top: 1 }], 2, 2, building.id, 1000, 1);
  expect(ground.working).toBe(false);
  for (const mix of [ground.sources, monitorMix(site, angle(), 1000).points]) {
    expect(mix.map(source => source.power)).toEqual([0]);
  }
});

it('keeps retooling lamps off in inspection and through the night on the surface', () => {
  const model = buildStructure('mine', 2, 'hot', 'retooling', 'extract:ore');
  try {
    const lamps: Mesh[] = [];
    model.traverse(o => { if (o instanceof Mesh && o.name === 'lamps') lamps.push(o); });
    expect(lamps.length).toBeGreaterThan(0);
    const dark = () => lamps.every(lamp => lamp.material instanceof MeshBasicMaterial && lamp.material.color.getHex() === 0);
    expect(dark()).toBe(true);
    siteLamps(model)(1, 0);
    expect(dark()).toBe(true);
  } finally { disposeTree(model); }
});

it.each(['build', 'level'] as const)('switches off a suspended %s in both views without moving its stage', kind => {
  const { building } = specimen('mine', 'hot', 'extract:ore', 1, 1);
  building.status = 'constructing';
  building.upgradeTo = kind === 'level' ? 2 : null;
  building.completesAt = new Date(5000).toISOString();
  building.works = { kind, id: 'w', state: 'running', totalMs: 5000, doneMs: 3200,
    asOf: new Date(1000).toISOString(), prepaid: false, price: {}, taken: {}, perDay: {},
    waitingFor: [], endsAt: building.completesAt, stop: null, returns: {} };
  const world = { population: 350, buildings: [building], tiles: 1 } as PlanetDetail;
  const before = houseSignature(readWorksite(world, building, 1), 1000);
  building.works.state = 'suspended';
  building.completesAt = null;
  const site = readWorksite(world, building, 1);
  expect(houseSignature(site, 1000)).not.toBe(before);
  expect(progressOf(site, 99999)).toMatchObject({ share: 0.64, stage: 'semi', turnsAt: null });
  expect(site.works).toBe(0);
  const ground = localIndustry(world, [{ x: 1, y: 1, top: 1 }], 2, 2, building.id, 1000, 1);
  expect(ground.working).toBe(false);
  for (const mix of [ground.sources, monitorMix(site, angle(), 1000).points])
    expect(mix.every(source => source.power === 0)).toBe(true);
  const model = buildStructure('mine', 1, 'hot', 'constructing', 'extract:ore',
    { stage: 'semi', goal: building.upgradeTo, live: true, suspended: true });
  try {
    siteLamps(model)(1, 0);
    model.traverse(o => {
      if (o instanceof Mesh && o.name === 'lamps') expect(o.material.color.getHex()).toBe(0);
    });
  } finally { disposeTree(model); }
});
