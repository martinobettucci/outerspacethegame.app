/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { expect, it, vi } from 'vitest';
import { PlanCamera } from '../scenes/three/orbit';
import { specimen } from '../../studies/yard/specimen';
import { WorkLens } from '../scenes/three/worksite/workLens';
import { GENERIC_MINE, type FoodId } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { BuildingDrive, type DriveFrame } from '../scenes/three/architecture/buildingDrive';
import { waterCycle } from '../scenes/three/architecture/waterDrive';
import { rounds } from '../scenes/three/architecture/waterShift';
import { monitorMix, sitePickup } from '../scenes/three/worksite/microphone';
import { hearing, ListeningDesk } from './listeningDesk';
import { machineParts } from './machineParts';
import { localIndustry } from './locations';

it('hears the drill at its own bearing and the winding gear only during skip travel', () => {
  const site = specimen('mine', 'temperate', 'extract:ore', 1, 1);
  const lens = new WorkLens(.8, .8);
  lens.select('machine');
  lens.resize(960, 600);
  const at = (seconds: number) => monitorMix(site, lens, 0,
    { seconds, activity: 1, engaged: 1, phase: 0, pressure: 1 }).points.filter(p => p.power > 0);
  const find = (seconds: number, part: string) => at(seconds).find(p => p.id === site.building.id + '.' + part);
  expect(find(1.5, 'drill')).toBeDefined();
  expect(find(1.5, 'cable')).toBeUndefined();
  expect(find(3.5, 'drill')!.x).not.toBeCloseTo(find(3.5, 'cable')!.x);
  expect(find(5.2, 'cable')).toBeUndefined();
  expect(find(7.5, 'cable')).toBeDefined();
  expect(find(10, 'cable')).toBeUndefined();
});

const shaft = (seconds: number, activity = 1, phase = 0): DriveFrame =>
  ({ seconds, activity, phase, pressure: activity, engaged: activity ? 1 : 0 });
const lensFor = (angle: 'machine' | 'establish') => {
  const lens = new WorkLens(.85, .8);
  lens.select(angle);
  lens.resize(904, 580);
  return lens;
};
const ore = specimen('mine', 'temperate', 'extract:ore', 3, 1);
const gas = specimen('mine', 'temperate', 'extract:deuterium', 3, 1);
const water = specimen('waterworks', 'temperate', 'heavy_water', 3, 1);
const sorter = specimen('mine', 'temperate', GENERIC_MINE.recipe, 3, 1);
const foods: FoodId[] = ['food_1', 'food_2', 'food_3'];
const field = specimen('farm', 'temperate', 'food_1', 3, 1);
field.building.lines = foods.map(recipe => ({
  recipe, startedAt: null, readyAt: null, effBatchesPerDay: 1, on: true, limiting: 'ok',
}));
const camera = { detail: 1, inspect: true, selected: true, project: (x: number, y: number) => ({ x, y }) };
const parts = (b: PlanetBuilding, t: number, a = 1) => machineParts(b, shaft(t, a), camera);
const clips = (b: PlanetBuilding, t: number) => parts(b, t).sources.map(p => p.clip);

it('follows both outlets, the wheels, the empty return and each seated gas nozzle', () => {
  const b = ore.building, g = gas.building;
  for (const t of [3, 8, 10.1, 12, 15.5]) expect(clips(b, t)).not.toContain('tyres');
  for (const t of [5, 14]) for (const plant of [b, g]) expect(clips(plant, t)).toContain('tyres');
  expect(clips(b, 5)).not.toContain('belt');
  expect(clips(b, 6)).toContain('belt');
  expect(clips(b, 7.7)).not.toContain('belt');
  expect(clips(b, 11).filter(c => c === 'belt')).toHaveLength(3);
  const x = (t: number) => parts(b, t).sources.find(p => p.clip === 'tyres')!.x;
  expect(x(4)).toBeLessThan(x(6));
  expect(x(13)).toBeGreaterThan(x(15));
  const contact = (t: number) => parts(b, t).contacts[0]!;
  for (const offset of [0, 16]) {
    expect(contact(offset + 9.3999).mark).toBe(0);
    expect(contact(offset + 9.4).mark).toBe(1);
    expect(contact(offset + 10.9).mark).toBe(0);
    expect(contact(offset + 9.4).x).toBe(offset ? .325 : .145);
    expect(clips(b, 9 + offset)).toContain('slide');
    expect(clips(b, 9.4 + offset)).not.toContain('slide');
  }
  expect(parts(g, 9.299).contacts[0]!.mark).toBe(0);
  expect(parts(g, 9.3).contacts[0]!.mark).toBe(1);
  expect(clips(g, 9.2)).not.toContain('bottle');
  expect(clips(g, 10)).toContain('bottle');
  expect(clips(g, 11)).not.toContain('bottle');
  expect(clips(g, 1).filter(c => c === 'compressor')).toHaveLength(2);
  expect(clips({ ...g, level: 2 }, 1).filter(c => c === 'compressor')).toHaveLength(1);
  expect(clips({ ...g, level: 1 }, 2)).not.toContain('relief');
  expect(clips({ ...g, level: 1 }, .55)).toContain('relief');
});

it('takes each splash at the surface and counts the actual planted feet on the return walk', () => {
  for (const level of [1, 2, 3]) {
    const b = { ...water.building, level };
    let dips = 0, seats = 0, old = 0, seated = 0, steps = 0;
    for (let k = 0; k <= 48 * 35; k++) {
      const t = k / 35, q = waterCycle(shaft(t), level);
      const marks = Object.fromEntries(parts(b, t).contacts.map(p => [p.hit, p.mark]));
      if (marks.dip! > old) {
        expect(.52 - .03 * q.dip).toBeLessThanOrEqual(.495);
        expect(.52 - .03 * waterCycle(shaft(t - 1 / 35), level).dip).toBeGreaterThan(.495);
        dips++;
      }
      old = marks.dip!;
      if (marks.coupling! > seated) { expect(t % 12).toBe(5); seats++; }
      seated = marks.coupling!;
      if (marks.tread! > steps) {
        expect(marks.tread).toBe(steps + 1);
        expect(rounds(t).lift).toBeLessThan(.0002);
        steps++;
      }
    }
    expect({ steps, seats, dips }).toEqual({ steps: 72, seats: 4, dips: level < 3 ? 4 : 6 });
    expect(clips(b, 19).includes('sampler')).toBe(level < 3);
    expect(clips(b, 6).filter(c => c === 'pump')).toHaveLength(level > 1 ? 2 : 1);
    expect(clips({ ...b, recipe: 'water' }, 6)).not.toContain('return');
    expect(clips(b, 6)).toContain('draw');
    expect(clips(b, 9.1)).not.toContain('draw');
  }
});

it('projects the truck while moving, the farm in its fitted order and the separator at all twelve mouths', () => {
  expect(sorter.building).toMatchObject({ workforce: 0, workforceOptimal: 0, workforceU: null, effBatchesPerDay: GENERIC_MINE.totalPerDay });
  const lens = lensFor('machine');
  const at = () => monitorMix(ore, lens, 0, shaft(5)).points.find(p => p.clip === 'tyres')!.x;
  const before = at();
  lens.rig.turn(180); lens.resize();
  expect(at()).toBeCloseTo(-before);
  const order = [field.building.lines![1]!, field.building.lines![2]!, field.building.lines![0]!];
  const beds = parts({ ...field.building, lines: order }, 2).sources;
  expect(beds.filter(p => p.clip === 'shutter').sort((a,b) => a.x - b.x).map(p => p.id))
    .toEqual(order.map(line => field.building.id + '.' + line.recipe + '.shutter'));
  expect(beds.filter(p => p.clip === 'dose').every(p => p.id.includes('.food_1.'))).toBe(true);
  for (let i = 0; i < 12; i++) {
    const at = (turn: number) => parts(sorter.building, turn * 7.5).sources[0]!;
    const outlet = at(i / 12);
    expect(outlet.clip).toBe('separator');
    expect(outlet.x).toBeCloseTo((i - 5.5) * .064);
    const rear = machineParts(sorter.building, shaft(i * 7.5 / 12), { ...camera, inspect: false }).sources[0]!;
    expect(rear.x).toBeCloseTo(.322 * Math.sin(i * Math.PI / 6));
    expect(outlet.weight!).toBeGreaterThan(at((i + .5) / 12).weight!);
  }
});

it.each([1, 3600])('keeps eight voices and actually hears each family through whole strokes at ×%i', scale => {
  for (const [site, wanted] of [
    [ore, ['drill', 'cable', 'crusher', 'belt', 'slide', 'tyres']],
    [gas, ['compressor', 'fan', 'relief', 'slide', 'tyres', 'bottle']],
    [sorter, ['separator']],
    [field, ['irrigation', 'dose', 'shutter', 'tray', 'vent']],
    [water, ['channel', 'fan', 'tap', 'sampler', 'slide', 'draw', 'return']],
  ] as const) {
    const b = site.building, motor = new BuildingDrive(1 / 12);
    const planet = { buildings: [b], id: 'W', tiles: 1, population: 30 } as PlanetDetail;
    const project = (_i: number, x: number, y: number, z: number) => ({ x: 400 + x * 180, y: 300 + 110 * (z-y) });
    const plot = (zoom: number, ms: number) => localIndustry(planet, [{ x: 400, y: 300, top: 100 }],
      800, 600, b.id, ms, scale, () => motor, { zoom, project });
    const lens = lensFor('establish');
    const seen = [new Set<string>(), new Set<string>()];
    const incumbents = [new Set<string>(), new Set<string>()];
    let peak = 0;
    for (let i = 0; i <= 60 * 15; i++) {
      const t = i / 15;
      motor.sample(t, 1, false, b);
      const map = plot(4, t * 1000), siteMix = monitorMix(site, lens, t * 1000, motor);
      for (const [index, points] of [map.sources, siteMix.points].entries()) {
        const voices = hearing(points, index ? siteMix.zoom : 4, incumbents[index]!, index === 1).voices;
        incumbents[index] = new Set(voices.map(v => v.id));
        peak = Math.max(peak, voices.length);
        for (const v of voices) if (v.gain > .03) seen[index]!.add(v.clip);
      }
    }
    expect(peak).toBeLessThanOrEqual(8);
    for (const [i, actual] of seen.entries()) {
      for (const clip of wanted) expect(actual.has(clip), b.recipe + '/' + i + '/' + clip).toBe(true);
      if (b.key === 'waterworks') expect(actual.has('pump')).toBe(i === 1);
    }
    const distant = plot(.5, 60_000);
    expect(distant.sources.every(v => v.clip === b.key)).toBe(true);
    expect(distant.contacts).toEqual([]);
    expect(distant.follow).toBe(false);
    motor.sample(60, 0, false, b);
    motor.sample(61, 0, false, b);
    expect(plot(4, 61000).sources.some(v => v.power > 0)).toBe(false);
    expect(monitorMix(site, lens, 61000, motor).contacts).toEqual([]);
  }
});

it('keeps the motor live under a held picture, without another strike or a catch-up', () => {
  const motor = new BuildingDrive(0), sink = { play: vi.fn(), stop: vi.fn(), prime: vi.fn() };
  const desk = new ListeningDesk(() => {}, () => {}, sink);
  const mic = sitePickup(desk, {}), lens = lensFor('machine');
  desk.enable(true);
  const frame = (t: number, power = 1, reduce = false) => mic.place(ore, lens, t * 1000,
    motor.sample(t, power, reduce, ore.building));
  for (let i = 0; i <= 96; i++) frame(i / 10);
  expect(sink.play).not.toHaveBeenCalled();
  frame(9.7);
  expect(sink.play).toHaveBeenCalledTimes(1);
  const seconds = motor.seconds;
  motor.still = true;
  frame(10); frame(10.2, 0); frame(10.6, 0);
  const braking = machineParts(ore.building, motor, camera).sources[0]!;
  expect(braking.rate!).toBeLessThan(1);
  expect(braking.power).toBeCloseTo(.44);
  frame(11.2, 0);
  expect(machineParts(ore.building, motor, camera).sources).toEqual([]);
  motor.still = false;
  frame(11.3, 1, true); frame(12, 1, true);
  expect(machineParts(ore.building, motor, camera).sources.length).toBeGreaterThan(0);
  expect(motor.seconds).toBe(seconds);
  frame(150);
  expect(motor.seconds).toBe(seconds);
  expect(sink.play).toHaveBeenCalledTimes(1);
  mic.release();
  desk.dispose();
});

it.each([[352, 255], [976, 492]])('keeps the working parts in earshot with the camera turned at %i × %i', (width, height) => {
  for (const [site, expected] of [
    [ore, ['drill', 'cable', 'jaw0', 'jaw1', 'slide0', 'slide1', 'tyres']],
    [gas, ['compressor', 'cooler', 'fan0', 'relief0', 'hose', 'tyres', 'bottle']],
    [field, foods.flatMap(food => [food, food + '.shutter', food + '.tray']).concat(['food_3.dose0'])],
    [water, ['fan0', 'pump0', 'pump1', 'channel', 'return', 'sampler', 'draw']],
  ] as const) {
    const b = site.building, lens = lensFor('machine'), motor = new BuildingDrive(7 / 12);
    lens.resize(width, height);
    lens.key('ArrowUp');
    lens.key('ArrowLeft');
    const heard = new Set<string>();
    let keeping = new Set<string>();
    for (let k = 0; k < 75 * 10; k++) {
      const t = k / 10;
      const frame = motor.sample(t, .64, false, b);
      const mix = monitorMix(site, lens, t * 1000, frame);
      const selected = hearing(mix.points, mix.zoom, keeping, true).voices;
      keeping = new Set(selected.map(v => v.id));
      for (const v of selected)
        if (v.gain > .03) heard.add(v.id.slice(b.id.length + 1));
    }
    expect(expected.filter(part => !heard.has(part)), b.recipe + ' at ' + width).toEqual([]);
  }
});

it('takes the pitch of each leg from the distance travelled per second', () => {
  const pitch = (b: PlanetBuilding, id: string, t: number) =>
    parts(b, t).sources.find(p => p.id === b.id + '.' + id)!.rate!;
  const out = pitch(ore.building, 'tyres', 5.5);
  const back = pitch(ore.building, 'tyres', 13.75);
  const other = pitch(ore.building, 'tyres', 21.5);
  expect((out - .74) / (back - .74)).toBeCloseTo(3.5 / 5);
  expect((out - .74) / (other - .74)).toBeCloseTo(.39 / .57);
  expect(pitch(ore.building, 'tyres', 29.75)).toBeCloseTo(1);
  expect(pitch(ore.building, 'belt', 11)).toBeLessThan(pitch(ore.building, 'belt', 6.25));
  expect(pitch(ore.building, 'belt0', 12)).toBeLessThan(pitch(ore.building, 'belt0', 8.7));
  expect(pitch(water.building, 'sampler', 7.5)).toBeLessThan(pitch(water.building, 'sampler', 16.5));
});

it('hears the three products and a moving part of each in the narrow plot recording', () => {
  const w = 775, h = 312, b = field.building, rig = new PlanCamera({ zoom: 4.5, maxZoom: 4.5 });
  rig.resize(w, h, 148 / Math.SQRT2);
  const planet = { buildings: [b], id: 'W', tiles: 1, population: 35 } as PlanetDetail;
  const project = (_i: number, x: number, y: number, z: number) => rig.project(x, z, y);
  const zoom = 4.5 * 1.38;
  const motor = new BuildingDrive(7 / 60), heard = new Set<string>();
  let keeping = new Set<string>();
  for (let k = 0; k < 25 * 8; k++) {
    motor.sample(k / 8, Math.sqrt(.12), false, b);
    const map = localIndustry(planet, [{ ...rig.project(0, 0), top: 0 }], w, h, b.id,
      125 * k, 1, () => motor, { zoom, project });
    const voices = hearing(map.sources, zoom, keeping, false).voices;
    keeping = new Set(voices.map(v => v.id));
    if (k >= 8) for (const voice of voices) if (voice.gain > .02) heard.add(voice.id);
  }
  for (const food of foods) {
    const id = b.id + '.' + food;
    expect(heard.has(id), id).toBe(true);
    expect([...heard].some(part => part.startsWith(id + '.')), id).toBe(true);
  }
});
