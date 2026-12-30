/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §17 */
import { BUILDING_LEVELS, PART_LOOPS, type PartSound } from '@atg/shared';
import { expect, it } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import { BuildingDrive } from '../scenes/three/architecture/buildingDrive';
import { flightKeys, type FlightKey } from '../scenes/three/architecture/flightService';
import { machineSweeps } from '../scenes/three/architecture/motionPlan';
import { disposeTree } from '../scenes/three/atelier';
import { machine, placed } from '../scenes/three/productionCases';
import { aimMix } from './aimMix';
import { siteVoices } from './locations';
import { machineParts } from './machineParts';

const quiet = 'The operator remains at the desk and has no separate motor.';
type Voice = PartSound | typeof quiet;
const links: Record<FlightKey, [RegExp, Voice][]> = {
  spaceport: [
    [/^portDesk\/worker$/, quiet], [/^(watch|watchWheel\/ring)$/, 'wheel'],
    [/^(portDish--?1|smallArm-[01])$/, 'vent'],
    [/^(bridge-[2-5]|(small|medium|large)Gates\/head-[0-5])$/, 'slide'],
  ],
  probe_pad: [
    [/^padDesk\/worker$/, quiet], [/^(hinges\/panel--?1|wing-[0-2])$/, 'vent'],
    [/^(umbilical-0\.(33|46)|spreader|probeOptics|lensRail\/lens)$/, 'sampler'],
    [/^(anchor-|tankLock\/jaw-)-?1$/, 'slide'],
  ],
  telescope: [
    [/^skyDesk\/worker$/, quiet], [/^(pivot|skyRing\/drive|weatherDisc\/wheel)$/, 'wheel'],
    [/^(dishPitch|weatherBowl|scanBowl)$/, 'vent'],
    [/^(skyFocus|focusBed\/slide|scanHead\/reader)$/, 'sampler'],
  ],
  obs_station: [
    [/^aimDesk\/worker$/, quiet], [/^(pivot|aimRule\/needle|longFeed\/feed)$/, 'wheel'],
    [/^sightPitch$/, 'vent'], [/^shutter--?1$/, 'shutter'], [/^spire-(225|270)$/, 'slide'],
    [/^(spire-180|baseline\/gauge)$/, 'sampler'],
  ],
};

const at = { x: 0, y: 0, selected: true };
function listen(key: FlightKey, level: number, inspect: boolean, occupied = 63, grade = level) {
  const b = specimen(key, 'temperate', null, level, 1).building, motor = new BuildingDrive(0);
  const camera = { ...at, inspect, detail: 1, aim: at,
    project: (x: number, y: number, z: number, house?: boolean) => ({ x: x + (house && inspect ? -.5 : .25), y: y - z * .5 }) };
  const read = (time: number, load = 1, still = false, guests = occupied, ready = grade) => {
    motor.sample(time, load, still, b, { occupied: guests, grade: ready, load });
    return machineParts(b, motor, camera).sources;
  };
  read(0);
  return { b, motor, camera, read };
}

it.each(flightKeys)('accounts for every joint of the %s on both mounts with existing recordings', async key => {
  const matched = new Set<RegExp>(), clips = new Set<string>();
  for (const level of BUILDING_LEVELS) {
    const b = specimen(key, 'temperate', null, level, 1).building, plot = placed(b), cut = await machine(b);
    try {
      for (const model of [plot, cut.group]) {
        const { read } = listen(key, level, model === cut.group);
        const heard = new Set<string>(), joints = new Set<string>();
        model.traverse(o => {
          if (o.name === 'pivot') joints.add('pivot');
          for (const name of machineSweeps(o)?.keys() ?? []) joints.add(name);
        });
        expect(joints.size).toBeGreaterThan(1);
        for (let k = 1; k <= 40; k++) {
          const sources = read(k/4);
          expect(new Set(sources.map(s => s.id)).size).toBe(sources.length);
          for (const s of sources) {
            heard.add(s.clip);
            clips.add(s.clip);
            expect(s.weight! > 0 && s.power > 0 && Number.isFinite(s.x + s.y + s.rate!)).toBe(true);
          }
        }
        for (const name of joints) {
          const matches = links[key].filter(([re]) => re.test(name));
          expect(matches, key + ' L' + level + ' ' + name).toHaveLength(1);
          const [re, clip] = matches[0]!;
          matched.add(re);
          if (clip !== quiet) expect(heard, name).toContain(clip);
        }
      }
    } finally { disposeTree(plot); cut.dispose(); }
  }
  for (const [pattern] of links[key]) expect(matched, String(pattern)).toContain(pattern);
  for (const clip of clips) {
    expect(PART_LOOPS).toContain(clip);
    expect(links[key].some(([,use]) => use === clip)).toBe(true);
  }
}, 30_000);

it.each([false,true])('keeps quiet at a stop and at the ends of each stroke (section %s)', inspect => {
  const ids = (sources: ReturnType<ReturnType<typeof listen>['read']>) => sources.map(s => s.id.slice(s.id.lastIndexOf('.') + 1));
  const port = listen('spaceport',3,inspect);
  expect(ids(port.read(0)).filter(s => s.startsWith('berth-'))).toHaveLength(0);
  expect(ids(port.read(1)).filter(s => s.startsWith('berth-'))).toHaveLength(6);
  expect(ids(port.read(1.5,1,false,4)).filter(s => s.startsWith('berth-'))).toEqual(['berth-2']);
  expect(ids(port.read(2,1,false,0)).sort()).toEqual(['portDish--1','portDish-1','watch']);
  expect(ids(port.read(3,1,false,63)).filter(s => s.startsWith('berth-'))).toHaveLength(6);
  const pad = listen('probe_pad',3,inspect);
  expect(pad.read(0)).toEqual([]);
  expect(ids(pad.read(1))).toEqual(expect.arrayContaining(['spreader','anchor','lens']));
  expect(ids(pad.read(1.25,1,false,0,2))).not.toContain('anchor');
  const basic = ids(pad.read(1.5,1,false,0,1));
  expect(basic).toContain('spreader');
  expect(basic).not.toContain('lens');
  expect(basic).not.toContain('anchor');
  const sky = listen('telescope',3,inspect);
  expect(ids(sky.read(0))).not.toContain('scan');
  expect(ids(sky.read(1))).toContain('scan');
  expect(ids(sky.read(3))).not.toContain('focus');
  const obs = listen('obs_station',3,inspect);
  expect(ids(obs.read(1))).toContain('sight');
  expect(ids(obs.read(3))).not.toContain('sight');
  expect(ids(obs.read(4))).not.toContain('spire');
});

it.each(flightKeys)('uses the %s duty even under Still and cuts a stale motor on crew loss', key => {
  for (const inspect of [false,true]) {
    const { b, motor, camera, read } = listen(key,3,inspect);
    const working = read(1,.4);
    expect(working.length).toBeGreaterThan(1);
    expect(read(1.5,.4,true)).toEqual(working);
    expect(working.every(s => s.motor === .4)).toBe(true);
    const hear = (duty: number, scale: number) => siteVoices(b,true,duty,false,at,at,1000,scale,motor,camera);
    expect(hear(.4,1)).toEqual(hear(.4,3600));
    const heard = hear(.4,1);
    expect(heard.contacts).toEqual([]);
    expect(heard.sources).toHaveLength(working.length + 1);
    const mix = aimMix(heard.sources,4,new Set(),99);
    expect(mix.length).toBeGreaterThan(1);
    expect(mix.length).toBeLessThanOrEqual(8);
    expect(hear(0,1).sources.every(s => s.power === 0)).toBe(true);
    expect(machineParts(b,motor,{ ...camera, detail: 0 }).sources).toEqual([]);
    expect(read(2,0,true)).toEqual([]);
  }
});

it.each(flightKeys)('uses the %s service or its measured shaft, counting damage exactly once', key => {
  const { b, motor, read } = listen(key, 1, false);
  const ambient = () => siteVoices(b, true, .8, false, at, at, 0, 1).sources[0]!.power;
  const clear = ambient();
  b.condition = { revision: 1, incidentAt: null, hp: 100, maxHp: 200, abandoned: false, repairDueAt: null, repairOre: 2 };
  expect(ambient()).toBeLessThan(clear);
  read(1, .4);
  for (const shaft of [.4, motor]) {
    const current = siteVoices(b, true, .4, false, at, at, 0, 1, shaft).sources[0]!;
    expect(current.power).toBeCloseTo(.88 * .4);
    expect(current.rate).toBeCloseTo(.86 + .16 * .4);
  }
});
