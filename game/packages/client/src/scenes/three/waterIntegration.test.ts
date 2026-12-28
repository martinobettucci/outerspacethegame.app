/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { describe, expect, it } from 'vitest';
import { Box3, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import {
  BUILDINGS, draftShift, emptyResidents, jobsOptimal, settleShift, worldSky, WORKS_SHARES,
  type IndustryState, type ShiftInput,
} from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { localIndustry } from '../../audio/locations';
import { hearing } from '../../audio/listeningDesk';
import { BuildingDrives } from './architecture/buildingDrive';
import { waterDrive } from './architecture/waterDrive';
import { disposeTree } from './atelier';
import { buildStructure, surveyed } from './colonyModels';
import { partsOf } from './jointSkin';
import { coolingX, coolingY, coolingZ } from './machinery/sectionBearings';
import { siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { utilitySignals } from './surfaceSignals';
import { equipment } from './worksite/equipment';
import { monitorMix } from './worksite/microphone';
import { dockMachine, machineDrive } from './worksite/mount';
import { equipped, mechanismFor, progressOf, readWorksite, siteSignature } from './worksite/site';
import { WorkLens } from './worksite/workLens';

// Same crew, neighbouring lines and supplies as the filmed visit. Use the
// actual shared forecast and the orders of the panel, including retraining.
function shift(): ShiftInput {
  const posts = ([1, 2, 3] as const).map((level, i): IndustryState => ({
    key: 'waterworks', buildingId: 'w' + level, level, recipe: level === 3 ? 'heavy_water' : 'water',
    workforce: [20, 48, 100][i]!, runPct: 100, baseBatchesPerDay: BUILDINGS.waterworks.batchesPerDayByLevel![i]!,
  }));
  return {
    world: {
      population: 350, residents: { ...emptyResidents(), human: { children: 64, actives: 191, seniors: 95 } },
      planetMultiplier: 1, stocks: { hydrogen: 40, oxygen: 32, water: 40, deuterium: 32, food_1: 32 },
      deposits: {},
    },
    posts, storageBaseT: 800, assigned: 168, actives: 191, attending: 0, depotBonusT: 0, repairs: [], services: [],
  };
}

function colony(input: ShiftInput) {
  const { rates } = settleShift(input);
  const buildings: PlanetBuilding[] = input.posts.map((post, tileIndex) => {
    const { effBatchesPerDay, workforceU, limiting } = rates.industries.find(i => i.buildingId === post.buildingId)!;
    return {
      ...specimen('waterworks', 'temperate', post.recipe, post.level, 1).building,
      effBatchesPerDay, workforceU, limiting, lines: null,
      key: 'waterworks', id: post.buildingId, tileIndex, workforce: post.workforce, runPct: post.runPct,
      workforceOptimal: jobsOptimal(post.key, post.level, input.world.population),
    };
  });
  return { id: 'W', buildings, tiles: 9, population: input.world.population, climate: 'temperate' } as PlanetDetail;
}

const lamp = (assembly: Group) => {
  const parts: Mesh[] = [];
  assembly.traverse(o => { if (o instanceof Mesh && o.name === 'lamps') parts.push(o); });
  expect(parts.length).toBeGreaterThan(0);
  return (parts[0]!.material as MeshBasicMaterial).color.r;
};
const feature = (model: Group, name: string) => {
  // Finishes can be welded in another order. Compare the same physical
  // feature, the bottom of the probe, the downstream shoe or the +X blade.
  const choices = partsOf(model).filter(part => part.name === name);
  const rank = (p: typeof choices[number]) => {
    const box = new Box3().setFromArray(p.rest!);
    if (name === 'probe') return -box.min.y;
    if (name === 'bridge') return box.max.z - box.min.y;
    return box.max.x;
  };
  const p = choices.sort((a, b) => rank(b) - rank(a))[0]!;
  return {
    rest: new Vector3().fromArray(p.rest!),
    point: new Vector3().fromBufferAttribute(p.geometry.getAttribute('position'), p.first),
  };
};
const corner = (model: Group, name: string) => feature(model, name).point;

// The two machines have different fan radii, bearings and bridge spans.
// Read the rotation of the blade and the fraction of travel from the skin.
function stroke(model: Group, name: string, inside: boolean) {
  const { rest, point } = feature(model, name);
  if (!name.startsWith('fan-')) {
    const delta = point.sub(rest);
    delta.x /= inside ? .16 : .25;
    return delta;
  }
  const i = name === 'fan-1' ? 1 : 0;
  const centre = inside ? new Vector3(coolingX[i], coolingY, coolingZ)
    : new Vector3(i ? .355 : .225, .229, .26);
  rest.sub(centre);
  point.sub(centre);
  const r2 = rest.x ** 2 + rest.z ** 2;
  return new Vector3((rest.x * point.x + rest.z * point.z) / r2,
    (rest.z * point.x - rest.x * point.z) / r2, point.y - rest.y);
}

describe.each([1, 3600])('The complete water line at game speed ×%i', scale => {
  it('shares actual orders, bearings, light and voice through a stop, a visit and a restart', async () => {
    const input = shift(), world = colony(input);
    const post = (p: PlanetDetail) => p.buildings.find(b => b.id === 'w3')!;
    const b = post(world), clocks = new BuildingDrives(world.id);
    clocks.reconcile(world.buildings, world.tiles);
    const motor = clocks.get(b.id)!;
    const plot = buildStructure(b.key, b.level, world.climate, 'active', b.recipe);
    const motion = utilitySignals(plot, b, true), lights = siteLamps(plot);
    const actor = (await equipment[mechanismFor(b)]())(123, undefined, b.level, world.climate, b.recipe);
    const berth = dockMachine(actor), machine = machineDrive(actor, new Group());
    const lens = new WorkLens(.92, .68);
    lens.resize(1260, 620);
    const sky = worldSky({ id: world.id, seed: world.id, climate: world.climate, artificial: false }, 7000, scale);
    const pins = world.buildings.map(() => ({ x: 1, y: 1, top: 0 }));
    let time = 0;
    function observe(p: PlanetDetail, held = false) {
      const current = post(p);
      clocks.reconcile(p.buildings, p.tiles);
      const site = readWorksite(p, current, scale, clocks);
      const load = siteActivity(current, p).load;
      expect(site.drives?.get(b.id)).toBe(motor);
      expect(site.load).toBe(load);
      expect(siteSignature(site)).toBe(siteSignature(readWorksite(world, b, scale)));
      for (let frame = 0; frame <= 35; frame++) {
        const at = time + frame / 35;
        const drive = motor.sample(at, load, held);
        motion(at, sky, held, drive.activity, drive);
        lights(.6, drive.activity);
        const before = motor.seconds;
        const next = site.drives!.get(b.id)!.sample(at, site.load, held);
        machine(at, next.activity, held, current, sky, next);
        expect(next.seconds).toBe(before);
      }
      time++;
      lens.select(time % 2 ? 'machine' : 'establish');
      const map = localIndustry(p, pins, 2, 2, b.id, time * 1000, scale, id => clocks.get(id)?.activity);
      const close = monitorMix(site, lens, time * 1000, motor.activity);
      const voice = close.points.find(one => one.id === b.id)!;
      expect(voice.power).toBe(map.sources.find(one => one.id === b.id)!.power);
      expect(voice.power).toBeCloseTo(.88 * load, 6);
      expect(hearing(close.points, close.zoom, new Set(), true).voices.length).toEqual(load ? 1 : 0);
      expect(lamp(plot) > 0).toBe(load > 0);
      expect(lamp(berth) > 0).toBe(load > 0);
      const pose = ['fan-0', 'fan-1', 'bridge', 'probe'].map(name => {
        const here = stroke(plot, name, false);
        expect(here.distanceTo(stroke(berth, name, true)), name).toBeLessThan(3e-6);
        return here;
      });
      return { load, pose };
    }
    try {
      expect(world.buildings.map(site => siteActivity(site, world).load).every(load => load > 0)).toBe(true);
      const start = observe(world);
      const off = draftShift(input, { buildingId: b.id, workforce: 0, runPct: 100 });
      const stop = observe(colony(off));
      expect(stop.load).toBe(0);
      expect(stop.pose).not.toEqual(start.pose);
      expect(observe(colony(off)).pose).toEqual(stop.pose);
      const rejoin = draftShift(off, { buildingId: b.id, workforce: b.workforce, runPct: 100 });
      const restart = observe(colony(rejoin));
      expect(restart.load).toBeGreaterThan(0);
      expect(restart.pose).not.toEqual(stop.pose);
      const pause = draftShift(rejoin, { buildingId: b.id, workforce: b.workforce, runPct: 0 });
      expect(observe(colony(pause), true)).toEqual({ load: 0, pose: restart.pose });
      expect(observe(colony(rejoin), true)).toEqual(restart);
      const empty = shift();
      empty.world.stocks.deuterium = 0;
      expect(observe(colony(empty)).load).toBe(0);
      expect(observe(world).load).toBe(start.load);
    } finally { actor.dispose(); disposeTree(plot); }
  });

  it('keeps the production off on each side of every works boundary, even with a construction crew', () => {
    const planet = colony(shift());
    const active = planet.buildings[0]!;
    const start = 2_000_000_000_000, length = 86_400_000 / scale;
    const iso = (ms: number) => new Date(ms).toISOString();
    for (const status of ['constructing', 'demolishing'] as const) {
      const site = readWorksite(planet, { ...active, status, startedAt: iso(start), completesAt: iso(start + length) }, scale);
      expect(site.works).toBe(1);
      expect(site.load).toBe(0);
      for (const edge of [WORKS_SHARES.structure, WORKS_SHARES.semi]) {
        const at = start + length * (status === 'constructing' ? edge : 1 - edge);
        const before = progressOf(site, at - 1), after = progressOf(site, at + 1);
        expect(before.stage).not.toBe(after.stage);
        for (const t of [at - 1, at + 1]) {
          const { stage, goal } = progressOf(site, t);
          expect(equipped(site, t)).toBe(stage === 'semi');
          const picture = buildStructure(active.key, active.level, 'temperate', status, active.recipe, { stage, goal });
          expect(waterDrive(picture)).toBeUndefined();
          disposeTree(picture);
        }
      }
    }
  });
});

it('keeps workers, water and lit indicators out of a standing plant being upgraded', () => {
  for (const recipe of ['water', 'heavy_water']) for (const level of [1, 2, 3]) {
    const plan = surveyed('waterworks', level, recipe);
    expect(plan.pieces.some(s => s.piece.named === 'plant')).toBe(true);
    expect(plan.pieces.filter(s => s.piece.named === 'detail' || s.piece.lit)).toHaveLength(0);
    expect(plan.pieces.some(s => Math.abs(s.piece.at.x + .036) < 1e-6 &&
      Math.abs(s.piece.at.y - .311) < 1e-6 && s.piece.shape === 'hoop')).toBe(recipe === 'heavy_water');
  }
});

it('coasts through a recipe change without losing the last fan angle on either pad', () => {
  const world = colony(shift()), b = world.buildings[1]!;
  const clocks = new BuildingDrives(world.id);
  clocks.reconcile(world.buildings, world.tiles);
  const motor = clocks.get(b.id)!;
  motor.sample(0, 1, false);
  motor.sample(1.5, 1, false);
  const old = buildStructure(b.key, b.level, world.climate, 'active', 'water');
  const next = { ...b, status: 'retooling' as const, recipe: 'heavy_water' };
  const site = readWorksite(world, next, 1, clocks);
  expect(site.load).toBe(0);
  const changing = buildStructure(next.key, next.level, world.climate, next.status, next.recipe);
  const signal = utilitySignals(changing, next, false), lights = siteLamps(changing);
  try {
    expect(lamp(changing)).toBe(0);
    for (const t of [1.5, 1.7, 2, 2.4, 3]) {
      motor.sample(t, site.load, false);
      waterDrive(old)!(motor, 0, false);
      signal(t, undefined, false, motor.activity, motor);
      lights(.4, motor.activity);
      for (const id of ['fan-0', 'fan-1', 'bridge', 'probe'])
        expect(corner(changing, id), id + ' at ' + t).toEqual(corner(old, id));
      expect(lamp(changing) > 0).toBe(t < 2.3);
      expect(changing.children.some(p => p.name === 'radiance' && p.visible)).toBe(t < 2.3);
    }
  } finally { disposeTree(changing); disposeTree(old); }
});
