/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { describe, expect, it } from 'vitest';
import { BufferAttribute, Mesh, Vector3 } from 'three';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { waterDrive } from './architecture/waterDrive';
import { partsOf } from './jointSkin';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { specimen } from '../../../studies/yard/specimen';
import { localIndustry } from '../../audio/locations';
import { hearing } from '../../audio/listeningDesk';
import { WorkLens } from './worksite/workLens';
import { monitorMix } from './worksite/microphone';
import { readWorksite, siteSignature, houseSignature, mechanismFor } from './worksite/site';
import { siteActivity } from './siteActivity';
import { buildStructure } from './colonyModels';
import { disposeTree } from './atelier';

const plant = { ...specimen('waterworks', 'temperate', 'water', 1, 1).building, effBatchesPerDay: 10 };
const world = { id: 'W', buildings: [plant], tiles: 1, population: 1000, climate: 'temperate' } as PlanetDetail;
const condition = { revision: 1, hp: 4, maxHp: 8, incidentAt: null, abandoned: false, repairDueAt: null, repairOre: 2 };

describe('Water on the colony and the inspection table', () => {
  it('uses the actual line, whole under damage as its output is, even when a host job runs', () => {
    const load = (b: Partial<PlanetBuilding> = {}, p: Partial<PlanetDetail> = {}) => {
      const reading = { ...world, ...p }, site = { ...plant, ...b };
      const a = siteActivity(site, reading).load;
      expect(readWorksite(reading, site, 1).load).toBe(a);
      return a;
    };
    expect(load()).toBe(1);
    expect(load({ effBatchesPerDay: 2.5 })).toBe(.5);
    // Damage takes nothing from the output until the site is lost: the machines tell the same.
    for (const hp of [1, 4]) {
      expect(load({ condition: { ...condition, hp } })).toBe(1);
      expect(load({ level: 2, condition: { ...condition, hp }, effBatchesPerDay: 5 })).toBe(.5);
    }
    for (const patch of [{ hp: 0 }, { abandoned: true }, { repairDueAt: 0 }])
      expect(load({ condition: { ...condition, ...patch } })).toBe(0);
    // A confirmed absence must override even a stale positive reading of production.
    for (const patch of [{ workforce: 0, limiting: 'no_team' }, { workforceU: 0, limiting: 'no_team' },
      { runPct: 0 }, { effBatchesPerDay: 0 },
      { effBatchesPerDay: null }, { effBatchesPerDay: NaN }, { limiting: 'paused' }])
      expect(load(patch, { machining: [{ status: 'running', hostId: plant.id }] } as PlanetDetail)).toBe(0);
    expect(load({}, { population: 0 })).toBe(0);
    expect(load({}, { hibernation: { mode: 'sealed', sealedMs: 200 } } as PlanetDetail)).toBe(0);
    const works = readWorksite(world, { ...plant, status: 'constructing', completesAt: '2027-01-01' }, 1);
    expect(works.works).toBe(1);
    expect(works.load).toBe(0);
  });

  it('changes the front tools with the level and the welded shapes with the recipe, never with the load', () => {
    const site = readWorksite(world, plant, 1);
    expect(mechanismFor(plant)).not.toBe(mechanismFor({ key: 'depot', recipe: null }));
    expect(siteSignature(site)).not.toEqual(siteSignature({ ...site, building: { ...plant, level: 2 } }));
    expect(houseSignature(site, 0)).toBe(houseSignature({ ...site, load: 0 }, 0));
    const sizes = new Set<number>();
    for (const level of [1, 2, 3]) for (const recipe of ['water', 'heavy_water']) {
      const m = buildStructure(plant.key, level, 'temperate', 'active', recipe);
      let count = 0;
      m.traverse(o => { if (o instanceof Mesh) count += o.geometry.getAttribute('position').count; });
      sizes.add(count);
      disposeTree(m);
    }
    expect(sizes.size).toBe(6);
  });

  it('keeps the ears at the same motor through a stop, even close enough to lift a quiet source', () => {
    const lens = new WorkLens(.8, .7);
    lens.select('machine');
    lens.resize(900, 600);
    const site = readWorksite(world, plant, 3600);
    const sound = (level: number) => {
      const p = monitorMix(site, lens, 1, level).points;
      const q = localIndustry(world, [{ x: 1, y: 1, top: 0 }], 2, 2, plant.id, 0, 3600, () => level).sources;
      expect(p).toHaveLength(1);
      expect(q[0]?.power).toBe(p[0]?.power);
      expect(q[0]?.rate).toBe(p[0]?.rate);
      return hearing(p, 4, new Set(), true).voices[0]?.gain ?? 0;
    };
    expect(sound(0)).toBe(0);
    expect(sound(.05)).toBeLessThan(sound(1) * .2);
    expect(sound(.5)).toBeGreaterThan(sound(.05));
  });
});

describe('Visible time belongs to a site', () => {
  it('integrates a soft start and a brake without drift, a second reader or a game clock', () => {
    for (const hz of [15, 30, 60, 120]) {
      const motor = new BuildingDrive(.125);
      motor.sample(0, 1, false);
      for (let i = 1; i <= hz; i++) {
        const a = motor.sample(i / hz, 1, false);
        const t = a.seconds;
        expect(motor.sample(i / hz, 1, false).seconds).toBe(t);
      }
      expect(motor.activity).toBe(1);
      expect(motor.seconds).toBeCloseTo(1 - .45 / 2, 8);
      motor.sample(1, 0, false);
      for (let i = 1; i <= hz; i++) motor.sample(1 + i / hz, 0, false);
      expect(motor.activity).toBe(0);
      expect(motor.seconds).toBeCloseTo(.775 + .4, 8);
    }
  });
  it('redirects from the actual speed, holds the pose under Reduce and never repays hidden time', () => {
    const m = new BuildingDrive(0);
    m.sample(0, 1, false);
    const loading = m.sample(.2, 1, false).activity;
    expect(loading).toBeGreaterThan(0);
    expect(loading).toBeLessThan(1);
    m.sample(.2, 0, false);
    expect(m.activity).toBe(loading);
    m.sample(.3, 0, false);
    expect(m.activity).toBeLessThan(loading);
    const at = m.seconds;
    m.sample(.31, .75, true);
    for (let i = 4; i <= 20; i++) m.sample(i / 10, .75, true);
    expect(m.seconds).toBe(at);
    expect(m.activity).toBe(.75);
    expect(m.sample(2.1, .75, false).seconds).toBe(at);
    expect(m.sample(5000, .75, false).seconds).toBe(at);
    expect(m.sample(5000.1, .75, false).seconds).toBeCloseTo(at + .075);
    m.sample(5000.1, Infinity, false);
    for (let i = 1; i < 10; i++) m.sample(5000.1 + i / 10, NaN, false);
    expect(m.activity).toBe(0);
  });
  it('stagger neighbours by id independently of poll order and keeps a live bearing through an upgrade', () => {
    const buildings = Array.from({ length: 16 }, (_, tileIndex) => ({ ...plant, tileIndex, id: 'm' + tileIndex }));
    const clocks = new BuildingDrives(world.id), reversed = new BuildingDrives(world.id);
    clocks.reconcile(buildings, 16);
    reversed.reconcile([...buildings].reverse(), 16);
    const old = clocks.get('m1')!;
    for (const a of buildings) {
      const x = clocks.get(a.id)!.phase;
      expect(x).toBe(reversed.get(a.id)!.phase);
      for (const b of buildings) {
        if (b.id === a.id || Math.abs(b.tileIndex % 4 - a.tileIndex % 4) > 1 ||
          Math.abs(Math.floor(b.tileIndex / 4) - Math.floor(a.tileIndex / 4)) > 1) continue;
        const d = Math.abs(x - clocks.get(b.id)!.phase);
        expect(Math.min(d, 1 - d)).toBeGreaterThanOrEqual(1 / 12 - 1e-8);
      }
    }
    clocks.reconcile(buildings.slice(1).map(b => ({ ...b, level: 2 })), 16);
    expect(clocks.get('m0')).toBeUndefined();
    expect(clocks.get('m1')).toBe(old);
  });
});

it('lets a slow visible screen finish a start and a stop while hidden time never counts', () => {
  const stations = new BuildingDrives(world.id);
  stations.reconcile([plant], 1);
  const drive = stations.get(plant.id)!;
  // A slow frame on a busy display still supplies the whole visible interval.
  drive.sample(2, 1, false);
  drive.sample(2.5, 1, false);
  expect(drive.activity).toBe(1);
  expect(drive.seconds).toBeCloseTo(.275);
  stations.suspend();
  drive.sample(3, 0, false);
  expect(drive.seconds).toBeCloseTo(.275);
  drive.sample(3.4, 0, true);
  expect(drive.activity).toBeCloseTo(.5);
  drive.sample(3.9, 0, true);
  expect(drive.activity).toBe(0);
  expect(drive.seconds).toBeCloseTo(.275);
});

it('holds the same gust on the map when the inspection takes a still and lets the voice slow down', () => {
  const motor = new BuildingDrive(1 / 12);
  const model = buildStructure('waterworks', 3);
  const run = waterDrive(model)!;
  const vane = partsOf(model).find(p => p.name === 'vane-1-2')!;
  const attr = vane.geometry.getAttribute('position') as BufferAttribute;
  const point = () => new Vector3().fromBufferAttribute(attr, vane.first);
  try {
    motor.sample(0, 1, false);
    run(motor.sample(1, 1, false), .1, false);
    const before = point(), stamp = attr.version;
    motor.still = true;
    run(motor.sample(1.1, 0, false), .7, true); // site
    run(motor.sample(2, 0, false), .9, false); // map
    expect(motor.activity).toBe(0);
    expect(point()).toEqual(before);
    expect(attr.version).toBe(stamp);
    motor.still = false;
    run(motor.sample(2.1, 0, false), .8, false);
    expect(attr.version).toBeGreaterThan(stamp);
  } finally { disposeTree(model); }
});
