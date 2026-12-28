/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/MOVEMENTS.md §§30–31 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.143, 14.145 */
import { describe, expect, it } from 'vitest';
import { Box3, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { GENERATOR_KEYS, powerSummary, type SkyPicture, type GeneratorKey } from '@atg/shared';
import { partsOf } from './jointSkin';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { skyDrive } from './architecture/skyDrive';
import { siteActivity } from './siteActivity';
import { PLOT, SLAB } from './works/sorting';
import { siteLamps } from './sky/siteLamps';
import { mechanismFor, houseSignature, readWorksite } from './worksite/site';
import { utilitySignals } from './surfaceSignals';
import { equipment } from './worksite/equipment';
import { dockMachine, equipmentBounds, deckY, rigX } from './worksite/mount';
import type { PlanetBuilding, PlanetDetail } from '../../api';

function sky(angle: number, wind: number, storm = false): SkyPicture {
  const x = Math.cos(angle), y = Math.sin(angle), z = -.47 * y, v = new Vector3(x, y, z).normalize();
  return { hour: 12, weather: storm ? 'blizzard' : 'clear', parts: [], ground: { wet: 0, snow: 0 },
    sun: { x: v.x, y: v.y, z: v.z, height: v.y }, wind: { heading: angle, speed: wind } };
}
const pose = (model: Group) => {
  const a: number[] = [];
  model.updateMatrixWorld(true);
  model.traverse(o => { if (o instanceof Mesh) a.push(...o.matrixWorld.elements); });
  return a;
};
const cover = (model: Group, key: GeneratorKey) => {
  const box = new Box3().setFromObject(model, true);
  expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), model.name).toBeLessThan(PLOT);
  const moving = model.getObjectByName(key === 'solar_field' ? 'sun-table' : 'yaw-head')!;
  expect(new Box3().setFromObject(moving, true).min.y).toBeGreaterThan(SLAB);
};

describe('Live equipment on a single plot', () => {
  it.each(GENERATOR_KEYS)('%s follows delivery, with no paid shift', key => {
    const site = { id: 'a', key, level: 1, workforce: 0, workforceOptimal: 0, status: 'active', runPct: 100 } as PlanetBuilding;
    const world = { population: 50, planetEfficiency: 0, power: powerSummary({ placementStop: null,
      day: [{ sunMinutes: 144, weather: 'cloudy', windSpeed: .8, fromMinute: 0, toMinute: 1440 }],
      sites: [{ buildingId: 'a', key, level: 1, stop: null }] }) } as unknown as PlanetDetail;
    expect(siteActivity(site, world).load).toBeCloseTo(key === 'solar_field' ? .28 : .8);
    world.power!.sites[0]!.stop = 'storage_full';
    expect(siteActivity(site, world).load).toBe(0);
    expect(siteActivity(site, { ...world, power: undefined }).load).toBe(0);
  });

  it.each(GENERATOR_KEYS)('%s stays on the plot at every level, including feathering and still poses', key => {
    for (const climate of ['temperate', 'hot', 'cold', 'poison']) for (const level of [1, 2, 3]) {
      const model = buildStructure(key, level, climate);
      try {
        const run = skyDrive(model)!;
        const before = pose(model);
        for (let t = 0; t <= 160; t++) {
          const frame = sky(t * Math.PI / 40, .9, t > 105);
          run(t * .1, frame, 1, false);
          if (!(t % 4)) cover(model, key);
        }
        const held = pose(model);
        expect(held).not.toEqual(before);
        run(17, sky(4, .9), 1, true);
        expect(pose(model)).toEqual(held);
        run(18, sky(.5, .2), 0, false);
        expect(pose(model)).toEqual(held);
        const off = siteLamps(model);
        off(1, 0);
        model.traverse(o => {
          if (o instanceof Mesh && o.name === 'lamps') expect(o.material.color.getHex()).toBe(0);
        });
      } finally { disposeTree(model); }
    }
  }, 30000);

  it('keeps every pitched foil beyond the nacelle, over the stays and inside the turning circle', () => {
    for (const level of [1, 2, 3]) {
      const model = buildStructure('wind_turbine', level);
      try {
        const head = model.getObjectByName('yaw-head')!, wheel = head.getObjectByName('wheel')!;
        const tip = new Vector3();
        const arms = wheel.children.filter(arm => arm.name.startsWith('spar-'));
        expect(arms).toHaveLength(2 + level);
        let back = Infinity, bottom = Infinity, outside = 0, sector = 0;
        for (const arm of arms) {
          const blade = arm.children[0]!;
          blade.traverse(o => {
            if (!(o instanceof Mesh)) return;
            const vertices = o.geometry.attributes.position;
            for (let i = 0; i < vertices.count; i++) {
              tip.fromBufferAttribute(vertices, i);
              // Pitch around local X preserves the transverse radius. Take
              // its entire circle, then the wheel's full turn and any yaw.
              const r = Math.hypot(tip.y, tip.z);
              back = Math.min(back, wheel.position.z - r);
              bottom = Math.min(bottom, head.position.y - Math.hypot(tip.x, r));
              outside = Math.max(outside, Math.hypot(tip.x, wheel.position.z + r));
              sector = Math.max(sector, Math.atan2(r, tip.x));
            }
          });
        }
        expect(back).toBeGreaterThan(.093);
        expect(bottom).toBeGreaterThan(level === 1 ? .213 : .38);
        expect(outside).toBeLessThan(PLOT);
        expect(sector).toBeLessThan(Math.PI / arms.length);
      } finally { disposeTree(model); }
    }
  });

  it.each(['cold', 'hot', 'temperate'])('keeps the working glass blue over a %s foundation', climate => {
    const model = buildStructure('solar_field', 3, climate);
    try {
      let panes = 0, blue = 0;
      model.getObjectByName('sun-table')!.traverse(o => {
        if (!(o instanceof Mesh)) return;
        const { position, normal, color } = o.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          if (normal.getY(i) < .99 || Math.abs(position.getY(i) - .104) > .0001) continue;
          panes++;
          if (color.getZ(i) > color.getX(i) * 2) blue++;
        }
      });
      expect(panes).toBeGreaterThan(100);
      expect(blue / panes).toBeGreaterThan(.95);
    } finally { disposeTree(model); }
  });

  it('keeps the inclined frame clear of the post, stays and converter boxes in every azimuth', () => {
    for (const level of [1, 2, 3]) {
      const model = buildStructure('solar_field', level);
      try {
        const table = model.getObjectByName('sun-table')!, vertex = new Vector3();
        let lower = Infinity, free = Infinity, reach = 0;
        // A frame point a above the bearing and r across drops at most r.
        // On the descending side its horizontal offset is at least a once
        // below the bearing. The central drive pin is seated in that bearing.
        table.traverse(o => {
          if (!(o instanceof Mesh)) return;
          const vertices = o.geometry.attributes.position;
          for (let i = 0; i < vertices.count; i++) {
            vertex.fromBufferAttribute(vertices, i);
            reach = Math.max(reach, vertex.length());
            const radius = Math.hypot(vertex.x, vertex.z);
            if (radius < .05) continue;
            const y = table.position.y - radius;
            lower = Math.min(lower, y);
            const stay = y > .29 || level === 1 ? 0 : .052 + (.29 - y) * .75;
            free = Math.min(free, vertex.y - Math.max(.049, stay));
          }
        });
        expect(reach).toBeLessThan(PLOT);
        expect(lower).toBeGreaterThan(.213);
        expect(free).toBeGreaterThan(0);
      } finally { disposeTree(model); }
    }
  });

  it.each(GENERATOR_KEYS)('%s keeps its bearings and loses all light when the owner stops it', key => {
    const b = { id: 'm', key, level: 2, status: 'active', runPct: 100 } as PlanetBuilding;
    const site = readWorksite({ name: 'W', population: 50 } as PlanetDetail, b, 1);
    expect(houseSignature({ ...site, load: 1 }, 0)).toEqual(houseSignature({ ...site, load: 0 }, 0));
    const model = buildStructure(key, 2, 'hot');
    try {
      const deliver = utilitySignals(model, b, true);
      const halos = model.children.filter(p => p.name === 'radiance');
      expect(halos).toHaveLength(2);
      deliver(0, sky(.7, .8), false, .6);
      deliver(.1, sky(.8, .8), false, .6);
      const on = pose(model);
      deliver(.2, sky(4.5, .2), false, 0);
      expect(halos.every(h => !h.visible)).toBe(true);
      expect(pose(model)).toEqual(on);
      deliver(10, sky(1, .6), false, .8);
      expect(halos.every(h => h.visible)).toBe(true);
      expect(pose(model)).toEqual(on);
      deliver(10.1, sky(1, .6), false, .8);
      expect(pose(model)).not.toEqual(on);
    } finally { disposeTree(model); }
  });

  it('parks the tracker progressively at the horizon, before the night hold', () => {
    const model = buildStructure('solar_field', 3);
    try {
      const run = skyDrive(model)!, table = model.getObjectByName('sun-table')!;
      for (let t = 0; t <= 200; t++)
        run(t * .1, sky(Math.PI - .14 * (1 - t / 201), .15), 1, false);
      const dusk = table.quaternion.clone();
      run(20.1, sky(Math.PI + .001, .15), 1, false);
      expect(table.quaternion.angleTo(dusk)).toBeLessThan(.02);
    } finally { disposeTree(model); }
  });

  it('points at the sun, then lies flat in storms and stays still at night', () => {
    for (const level of [1, 2, 3]) {
      const model = buildStructure('solar_field', level);
      try {
        const run = skyDrive(model)!, table = model.getObjectByName('sun-table')!;
        const normal = () => new Vector3(0, 1, 0).applyQuaternion(table.quaternion);
        const day = sky(.57, .3);
        run(0, day, 1, false);
        expect(normal().distanceTo(new Vector3(day.sun.x, day.sun.y, day.sun.z))).toBeLessThan(.001);
        for (let i = 1; i < 50; i++) run(i / 10, sky(.75, .9, true), 1, false);
        expect(normal().y).toBeCloseTo(1, 5);
        run(5, sky(4, .4), 1, false);
        const dark = pose(model);
        run(6, sky(5, .9), 1, false);
        expect(pose(model)).toEqual(dark);
      } finally { disposeTree(model); }
    }
  });

  it('faces into the wind, integrates real speed and feathers without a stalled shaft', () => {
    for (const level of [1, 2, 3]) {
      const model = buildStructure('wind_turbine', level);
      try {
        const run = skyDrive(model)!, head = model.getObjectByName('yaw-head')!;
        const wheel = head.getObjectByName('wheel')!, blade = head.getObjectByName('blade-0')!;
        run(0, sky(0, .2), 1, false);
        expect(new Vector3(0, 0, 1).applyQuaternion(head.quaternion).x).toBeCloseTo(-1);
        const home = wheel.rotation.z, pitch = blade.rotation.x;
        run(.1, sky(0, .2), 1, false);
        const step = wheel.rotation.z - home;
        run(.2, sky(0, .8), 1, false);
        expect((wheel.rotation.z - home - step) / step).toBeCloseTo(4);
        const start = wheel.rotation.z;
        for (let i = 3; i <= 30; i++) run(.1 * i, sky(-1.6, .9, true), 1, false);
        expect(Math.abs(wheel.rotation.z - start)).toBeGreaterThan(1);
        expect(blade.rotation.x - pitch).toBeGreaterThan(1);
        expect(new Vector3(0, 0, 1).applyQuaternion(head.quaternion).z).toBeGreaterThan(.99);
      } finally { disposeTree(model); }
    }
  });

  it.each(GENERATOR_KEYS)('gives %s a distinct inspection machine at each level, within the yard', async key => {
    const create = await equipment[mechanismFor({ key, recipe: null })]();
    const counts = new Set<number>();
    for (const level of [1, 2, 3]) {
      const actor = create(7, undefined, level), group = dockMachine(actor);
      let batches = 0, triangles = 0;
      group.traverse(o => {
        if (o instanceof Mesh) {
          batches++;
          triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
        }
      });
      counts.add(triangles);
      expect(batches).toBeLessThanOrEqual(10);
      expect(triangles).toBeLessThanOrEqual(20000);
      for (let i = 0; i < 30; i++) {
        actor.tick(i * .15, .95, false, sky(i * .2, .95, i > 18));
        const bounds = equipmentBounds(group);
        expect(bounds.min.y).toBeGreaterThanOrEqual(deckY - .012);
        expect(Math.max(bounds.max.x - rigX, rigX - bounds.min.x, bounds.max.z, -bounds.min.z)).toBeLessThan(.476);
      }
      const lights: MeshBasicMaterial[] = [];
      group.traverse(o => {
        if (o instanceof Mesh && o.name === 'lamps') {
          expect(o.material).toBeInstanceOf(MeshBasicMaterial);
          lights.push(o.material);
        }
      });
      expect(lights.length).toBeGreaterThan(0);
      // These bearings turn the actual vertices in a fixed material batch.
      const surface = () => partsOf(actor.group).filter(p => p.mobile).map(p =>
        p.geometry.getAttribute('position').array.slice(3 * p.first, 3 * (p.first + p.count)));
      const ready = surface();
      expect(ready.length).toBeGreaterThan(0);
      actor.tick(7, 0, false, sky(.42, .95));
      expect(surface()).toEqual(ready);
      for (const lamp of lights) expect(lamp.color.getHex()).toBe(0);
      actor.tick(8, 1, true, sky(.6, .95));
      expect(surface()).toEqual(ready);
      for (const lamp of lights) expect(lamp.color.getHex()).not.toBe(0);
      actor.tick(20, 1, false, sky(.6, .95));
      expect(surface()).toEqual(ready);
      actor.tick(20.1, 1, false, sky(.6, .95));
      expect(surface()).not.toEqual(ready);
      actor.dispose();
    }
    expect(counts.size).toBe(3);
  });
});
