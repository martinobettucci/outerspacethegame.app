/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { Box3, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { GENERATOR_KEYS, WORKS_SHARES, powerSummary, worldSky, type GeneratorKey } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail } from '../../api';
import { skyDrive } from './architecture/skyDrive';
import { disposeTree } from './atelier';
import { productionClearance, productionVolumes, type Volume } from './productionCheck';
import { machine, placed } from './productionCases';
import { monitorMix } from './worksite/microphone';
import { dockMachine, machineDrive } from './worksite/mount';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';
import { WorkLens } from './worksite/workLens';

const build = (key: GeneratorKey, level: number) => specimen(key, 'temperate', null, level, 1).building;
const skyAt = (t: number, scale: number) => worldSky({
  id: 'outside', seed: 'outside', climate: 'temperate', artificial: false,
}, t * 1000, scale);

function checkPose(parts: Volume[], turns: Record<string, number>) {
  const corner = new Vector3(), live = new Vector3(), by = new Vector3(), pivot = new Vector3();
  const checked = new Set<string>();
  for (const { part, box, sweep } of parts) {
    if (!part.mobile) continue;
    const pos = part.geometry.getAttribute('position'), angle = turns[part.name];
    if (sweep?.kind === 'turn' && angle !== undefined) {
      checked.add(part.name);
      by.set(...sweep.axis);
      pivot.set(...sweep.pivot);
    }
    for (let i = 0; i < part.count; i++) {
      live.fromBufferAttribute(pos, i + part.first);
      if (!box.containsPoint(live)) throw new Error('left sweep ' + part.name);
      if (angle === undefined) continue;
      corner.fromArray(part.rest!, i * 3).sub(pivot).applyAxisAngle(by, angle).add(pivot);
      if (corner.distanceTo(live) > 1e-6) throw new Error('outside phase ' + part.name);
    }
  }
  expect([...checked].sort()).toEqual(Object.keys(turns).sort());
}

for (const key of GENERATOR_KEYS) it.each([1, 2, 3])(
  'checks the whole ' + key + ' sweep and matches its actual map bearings at L%i', async level => {
    const b = build(key, level), plot = placed(b), actor = await machine(b);
    const rear = skyDrive(plot)!, base = actor.group.children[0]!, berth = dockMachine(actor);
    try {
      expect(productionClearance(base)).toEqual([]);
      const bodies = productionVolumes(base);
      for (const v of bodies) v.box.expandByScalar(1e-6);
      // A gap and two different kinds of pause cannot accrue turns.
      // Compare every vertex on the shafts, including the driving pins.
      for (let k = 0; k <= 92; k++) {
        const t = k * .137 + (k >= 55 ? 2 : 0), sky = skyAt(t, 3600);
        // Night can fall while a picture is held. On resuming, the
        // table parks on the very first reading, with zero elapsed time.
        const angle = k >= 23 && k <= 25 ? -.2 : (k - 13) * .062;
        const sun = new Vector3(Math.cos(angle), Math.sin(angle), -.43).normalize();
        sky.sun = { x: sun.x, y: sun.y, z: sun.z, height: sun.y };
        sky.wind = { heading: k * .16, speed: k % 7 === 0 ? .34 : .95 };
        sky.weather = k >= 33 && k < 41 ? 'thunderstorm' : 'clear';
        const held = k >= 22 && k < 24, load = k >= 56 && k < 63 ? 0 : 1;
        rear(t, sky, load, held);
        actor.tick(t, load, held, sky);
        const turns: Record<string, number> = {};
        if (key === 'wind_turbine') {
          const shaft = plot.getObjectByName('wheel')!.rotation.z;
          turns['gears/slow'] = turns['brake/disc'] = shaft;
          turns['gears/fast'] = turns['alternator/magnets'] = -2 * shaft;
          turns['yaw/ring'] = plot.getObjectByName('yaw-head')!.rotation.y;
          turns['pitch/lever'] = -plot.getObjectByName('blade-0')!.rotation.x;
          if (level >= 2) turns['radiator/fan'] = 2 * shaft;
        } else {
          const n = new Vector3(0, 1, 0).applyQuaternion(plot.getObjectByName('sun-table')!.quaternion);
          turns['traverse/quadrant'] = Math.asin(-n.x);
          turns['tilt/quadrant'] = Math.asin(n.z);
        }
        checkPose(bodies, turns);
      }
      const bounds = new Box3().setFromObject(berth, true);
      expect(bounds.min.y).toBeCloseTo(.078, 6);
      expect(bounds.max.y).toBeLessThan(.92);
    } finally { disposeTree(plot); actor.dispose(); }
  }, 20_000);

it('detects a pin advanced within its row, a loose brake, an extended blade and a bent tracking arm', async () => {
  for (const [key, id, fault] of [
    ['wind_turbine', 'gears/fast', 'gears/slow'],
    ['wind_turbine', 'brake/disc', 'loose brake/disc'],
    ['wind_turbine', 'radiator/fan', 'radiator@'],
    ['solar_field', 'traverse/quadrant', 'traverse@'],
  ] as const) {
    const actor = await machine(build(key, 3)), base = actor.group.children[0]!;
    try {
      expect(productionClearance(base)).toEqual([]);
      const group = productionVolumes(base).filter(v => v.part.name === id);
      const target = id === 'gears/fast' ? group.find(v => Math.abs(v.rest.max.z - v.rest.min.z - .088) < 1e-6)!
        : id === 'brake/disc' ? group.find(v => v.rest.max.z - v.rest.min.z > .18)!
          : id === 'radiator/fan' ? group[1]! : group[0]!;
      const xyz = target.part.rest!;
      if (id === 'gears/fast') {
        const at = new Vector3(), turn = target.sweep!;
        if (turn.kind !== 'turn') throw new Error('missing pinion');
        const axis = new Vector3(...turn.axis), pivot = new Vector3(...turn.pivot);
        for (let k = 0; k < xyz.length; k += 3)
          at.fromArray(xyz, k).sub(pivot).applyAxisAngle(axis, .04).add(pivot).toArray(xyz, k);
      } else if (id === 'brake/disc') {
        for (let j = 2; j < xyz.length; j += 3) if (xyz[j]! < 0) xyz[j] = xyz[j]! + .001;
      } else xyz[0] = xyz[0]! + .17;
      expect(productionClearance(base).some(s => s.includes(fault)), id).toBe(true);
    } finally { actor.dispose(); }
  }
});

it.each([1, 3600])('holds the transmission, fuel output and sound through works and stops at ×%i', async scale => {
  const start = 2_000_000_000_000, length = 86_400_000 / scale;
  const lens = new WorkLens(.92, .8);
  lens.select('machine');
  lens.resize(756, 152);
  for (const key of GENERATOR_KEYS) for (const level of [1, 2, 3] as const) {
    const b = build(key, level);
    const power = powerSummary({
      placementStop: null,
      day: [{ sunMinutes: 144, weather: 'clear', windSpeed: .8, fromMinute: 0, toMinute: 1440 }],
      sites: [{ buildingId: b.id, key, level, stop: null }],
    });
    const world = { id: 'W', population: 350, climate: 'temperate', power } as unknown as PlanetDetail;
    const site = readWorksite(world, b, scale), actor = await machine(b);
    const drive = machineDrive(actor, new Group());
    const rig = dockMachine(actor);
    try {
      const lamps: MeshBasicMaterial[] = [];
      rig.traverse(o => { if (o instanceof Mesh && o.name === 'lamps' && o.material instanceof MeshBasicMaterial) lamps.push(o.material); });
      const lit = () => lamps.some(m => m.visible && m.color.getHex() !== 0);
      const surfaces = productionVolumes(actor.group.children[0]!).filter(v => v.part.mobile);
      const state = () => surfaces.map(({ part: p }) =>
        p.geometry.getAttribute('position').array.slice(3 * p.first, 3 * (p.first + p.count)));
      const sound = (s: typeof site) => monitorMix(s, lens, start).points.filter(v => v.power > 0).map(v => v.clip);
      expect(b.workforce).toBe(0);
      expect(site.load).toBeGreaterThan(0);
      expect(sound(site)).toEqual([key]);
      drive(0, site.load, false, b, skyAt(0, scale));
      drive(.1, site.load, false, b, skyAt(.1, scale));
      const working = state();
      drive(.2, site.load, true, b, skyAt(.2, scale));
      expect(state()).toEqual(working);
      expect(lit()).toBe(true);
      const damage = { hp: 0, maxHp: 100 } as PlanetBuilding['condition'];
      for (const stopped of [{ ...b, runPct: 0 }, { ...b, condition: damage }]) {
        const reading = readWorksite(world, stopped, scale);
        expect(reading.load).toBe(0);
        drive(.3, reading.load, false, stopped, skyAt(.3, scale));
        expect(state()).toEqual(working);
        expect(lit()).toBe(false);
      }
      power.sites[0]!.stop = 'storage_full';
      const full = readWorksite(world, b, scale);
      expect(full.load).toBe(0);
      expect(sound(full)).toEqual([]);
      expect(siteSignature(full)).toBe(siteSignature(site));
      drive(.4, full.load, false, b, skyAt(.4, scale));
      expect(state()).toEqual(working);
      for (const status of ['constructing', 'demolishing'] as const) {
        const order = { ...b, status, startedAt: new Date(start).toISOString(), completesAt: new Date(start + length).toISOString() };
        const reading = readWorksite(world, order, scale);
        expect(sound(reading)).toEqual(['building']);
        expect(reading.load).toBe(0);
        drive(.5, reading.load, false, order, skyAt(.5, scale));
        for (const edge of Object.values(WORKS_SHARES)) {
          const at = start + length * (status === 'constructing' ? edge : 1 - edge);
          for (const t of [at - 1, at + 1])
            expect(equipped(reading, t)).toBe(progressOf(reading, t).stage === 'semi');
        }
        expect(state()).toEqual(working);
        expect(lit()).toBe(false);
      }
      drive(10, site.load, false, b, skyAt(10, scale));
      expect(lit()).toBe(true);
      drive(10.1, site.load, false, b, skyAt(10.1, scale));
      expect(state()).not.toEqual(working);
    } finally { actor.dispose(); }
  }
}, 15_000);
