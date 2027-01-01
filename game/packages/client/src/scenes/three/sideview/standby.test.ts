/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.181 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.181 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { sampleExtractor, sampleFoundry, sampleClinic, sampleFarm, sampleFuelcell, sampleMarket, sampleMine, sampleProbe, sampleRefinery, sampleRoom, sampleSmelter, sampleTelescope, sampleWater } from './sampleRoom';
import { sampleSolar } from './sampleSolar';
import { galleriesOf, surfaceOf } from './minePlan';
import { byDay, daylightOf, glide, lightOf, peopled, sourcesOf, standsBy, underSky } from './standby';

const mood = rooms.waterworks.mood;

describe('a room that stands by', () => {
  it('has a crew and makes nothing, whatever the cause', () => {
    for (const patch of [{ runPct: 0 }, { limiting: 'input:hydrogen' }, { limiting: 'storage_full' }]) expect(standsBy(sampleWater(1, 0, { patch }))).toBe(true);
  });
  it('keeps its lights as long as something is made, even short of an ingredient', () => {
    for (const patch of [{}, { limiting: 'input:hydrogen' }, { condition: { hp: 5, maxHp: 9 } }]) expect(standsBy(sampleWater(1, 0.02, { patch }))).toBe(false);
  });
  it('is a farm that makes nothing, not a farm with one line that lacks something', () => {
    const dry = { effBatchesPerDay: 0, limiting: 'input:sulfur' };
    expect(standsBy(sampleFarm(2, 0))).toBe(true);
    expect(standsBy(sampleFarm(2, 1, { lines: { food_2: dry } }))).toBe(false);
    for (const options of [{ workforce: 0 }, { active: false }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }]) expect(standsBy(sampleFarm(2, 0, options))).toBe(false);
  });
  it('is not a room without hands, under works, in refit or in repair: these stay as they are', () => {
    for (const options of [{ workforce: 0 }, { active: false }, { patch: { status: 'constructing', upgradeTo: 2 } }, { patch: { status: 'retooling' } }, { patch: { condition: { hp: 5, maxHp: 9, repairDueAt: 1 } } }])
      expect(standsBy(sampleWater(1, 0, options))).toBe(false);
    // A room may call itself open with nobody in it.
    expect(standsBy({ ...sampleWater(1, 0), crew: 0 })).toBe(false);
  });
  it('is never a store, a depot or a port: they make nothing', () => {
    for (const key of ['depot', 'warehouse', 'spaceport'] as const) expect(standsBy(sampleRoom(key, 1, 0.5))).toBe(false);
  });
});

describe('the fade between work and rest', () => {
  it('takes about three seconds in both ways, without a jump, and ends', () => {
    for (const [from, to] of [[1, 0], [0, 1]] as const) {
      let now: number = from, at = 0;
      for (; now !== to && at < 20; at += 0.05) { const next = glide(now, to, 0.05); expect(Math.abs(next - now)).toBeLessThan(0.07); now = next; }
      expect(now).toBe(to);
      expect(at).toBeGreaterThan(2.5);
      expect(at).toBeLessThan(5);
    }
  });
  it('gives the same place after one long step or many short ones', () => {
    let short = 1;
    for (let i = 0; i < 10; i++) short = glide(short, 0, 0.05);
    expect(short).toBeCloseTo(glide(1, 0, 0.5), 9);
  });
  it('puts the hall out before the service lamp comes up', () => {
    let last = lightOf(mood, true, 1);
    expect(last).toMatchObject({ hall: 1, wait: 0, key: mood.key, rim: mood.rim, fill: mood.fill, dust: mood.dust, low: mood.low, high: mood.high });
    for (let level = 1; level >= 0; level -= 0.01) {
      const now = lightOf(mood, true, level);
      expect(now.hall * now.wait).toBe(0);
      for (const name of ['hall', 'key', 'rim', 'around'] as const) { expect(now[name], name).toBeLessThanOrEqual(last[name]); expect(last[name] - now[name], name).toBeLessThan(0.06); }
      last = now;
    }
    const night = lightOf(mood, true, 0);
    expect(night).toMatchObject({ hall: 0, wait: 1, dust: 0 });
    expect(night.around).toBeLessThan(0.3);
  });
  it('does not touch a room without service', () => {
    for (const level of [0, 0.4, 1]) expect(lightOf(mood, false, level)).toEqual({ hall: 0, wait: 0, key: 0.4, rim: 0.35, side: 0.3, fill: 0.95, dust: 0, around: 0.8, low: 0x070c12, high: 0x04070b });
  });
});

describe('the real lights of a hall with doors', () => {
  const at3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z), white = new T.Color(0xffffff);
  // Written out, so that it stays a hall when the buildings of the colony change.
  const scene: Parameters<typeof sourcesOf>[0] = {
    pools: [at3(2, 8, -3), at3(8, 8, -3), at3(14, 8, -3)], glows: [{ at: at3(5, 2, -2), color: 0xffe0b4, power: 30 }, { at: at3(11, 2, -2), color: 0xffe0b4, power: 50 }],
    shafts: [{ at: at3(2, 8, -3), color: white, power: 1, spread: 0.5 }, { at: at3(8, 8, -3), color: white, power: 1, spread: 0.5 }],
    openings: [{ at: at3(16, 3, -4), color: white, half: new T.Vector2(2, 2.5), way: at3(0, -0.5, 1), power: 40 }],
    service: { at: at3(4, 4.5, -2), color: 0xffc27a, power: 60 },
  };
  const total = (list: readonly { power: number }[]) => list.reduce((n, l) => n + l.power, 0);
  it('are those of the hall at work', () => {
    const at = sourcesOf(scene, lightOf(mood, true, 1));
    expect([at.pools.length, at.glows.length, at.shafts.length, at.openings.length]).toEqual([scene.pools.length, scene.glows.length, scene.shafts.length, scene.openings.length]);
    expect(at.pools.every((p) => p.power === 88)).toBe(true);
    expect(total(at.glows)).toBeCloseTo(total(scene.glows));
    expect(total(at.openings)).toBeCloseTo(total(scene.openings));
  });
  it('are one service lamp once the line stands', () => {
    const at = sourcesOf(scene, lightOf(mood, true, 0));
    for (const list of [at.pools, at.glows, at.shafts]) { expect(list).toHaveLength(1); expect(list[0]!.power).toBeGreaterThan(0); }
    expect(at.openings).toEqual([]);
    expect(at.pools[0]!.at).toBe(scene.service!.at);
    // Over the heads, far under the lamps of the hall.
    expect(at.pools[0]!.at.y).toBeGreaterThan(3);
    expect(at.pools[0]!.at.y).toBeLessThan(6);
  });
  it('are less and less in between, with nothing left of the hall when the lamp comes up', () => {
    const half = sourcesOf(scene, lightOf(mood, true, 0.6)), late = sourcesOf(scene, lightOf(mood, true, 0.2));
    expect(total(half.shafts)).toBeGreaterThan(0);
    expect(total(half.shafts)).toBeLessThan(total(scene.shafts));
    expect(late.pools).toHaveLength(1);
    expect(late.pools[0]!.power).toBeLessThan(sourcesOf(scene, lightOf(mood, true, 0)).pools[0]!.power);
  });
});

describe('the lamps of a mine that stands', () => {
  it('burn on every floor, one each, and only then', () => {
    for (const level of [1, 2, 3]) {
      const scene = openRoom(rooms.mine.build, sampleMine(level, 1)), rest = sourcesOf(scene, lightOf(rooms.mine.mood, true, 0)), work = sourcesOf(scene, lightOf(rooms.mine.mood, true, 1));
      for (const list of [rest.pools, rest.shafts]) expect(list.map((l) => Math.floor(l.at.y / 4.4)).sort()).toEqual([...galleriesOf(level), surfaceOf(level)].map((y) => Math.round(y / 4.4)).sort());
      expect(rest.openings).toEqual([]);
      // As many real lights as the finest pictures draw: five over the work, four near the walls.
      expect(work.pools.length).toBeLessThanOrEqual(5);
      expect(work.glows.length).toBeLessThanOrEqual(4);
    }
  });
  it('need a crew and an output of nothing', () => {
    expect(standsBy(sampleMine(1, 0))).toBe(true);
    for (const plan of [sampleMine(1, 0.02), sampleMine(1, 0, { workforce: 0 }), sampleMine(1, 0, { patch: { status: 'retooling' } })]) expect(standsBy(plan)).toBe(false);
  });
});

describe('the lamps of a smelter that stands', () => {
  it('burn over the furnace floor, over its deck and over each line, while it casts nothing and while it burns nothing', () => {
    for (const job of ['steel_l', 'carbon'] as const) for (const level of [1, 2, 3]) {
      const rest = sourcesOf(openRoom(rooms.smelter.build, sampleSmelter(level, 1, { job })), lightOf(rooms.smelter.mood, true, 0));
      for (const list of [rest.pools, rest.shafts]) expect(list).toHaveLength(level + 2);
      // As many as the finest pictures draw.
      expect(rest.pools.length).toBeLessThanOrEqual(5);
      expect(rest.openings).toEqual([]);
      expect(standsBy(sampleSmelter(level, 0, { job }))).toBe(true);
    }
    for (const plan of [sampleSmelter(1, 0.02), sampleSmelter(1, 0, { workforce: 0 }), sampleSmelter(1, 0, { patch: { status: 'retooling' } })]) expect(standsBy(plan)).toBe(false);
  });
});

describe('a place in the open', () => {
  const { mood: air } = rooms.telescope, at = (daylight: number, options: Parameters<typeof sampleTelescope>[1] = {}) => sampleTelescope(1, { outside: { daylight, fall: null }, ...options });
  it('keeps the light of its sky when service stops, and only its lamps go out', () => {
    for (const day of [0, 0.5, 1]) {
      const [open, shut] = [at(day), at(day, { workforce: 0 })].map((plan) => byDay(lightOf(air, plan.active && plan.crew > 0, 1, underSky(plan)), air.keyColor, daylightOf(plan)));
      expect(shut).toEqual({ ...open, hall: 0 });
      expect(open!.hall).toBe(1);
    }
    const scene = openRoom(rooms.telescope.build, at(1, { active: false })), dark = sourcesOf(scene, lightOf(air, false, 1, true));
    expect([...dark.pools, ...dark.glows].every((l) => l.power === 0)).toBe(true); expect([...dark.shafts, ...dark.openings]).toEqual([]);
  });
  it('has the very hour of its world, darker at night than by day', () => {
    for (const day of [0, 0.3, 1]) expect(daylightOf(at(day))).toBe(day);
    const key = (day: number) => byDay(lightOf(air, true, 1, true), air.keyColor, day).key;
    expect(key(0)).toBeLessThan(key(0.5)); expect(key(0.5)).toBeLessThan(key(1));
  });
  it('is a rule of the telescope alone, and its picture goes on for the rain, not for an empty calm sky', () => {
    for (const key of ['depot', 'warehouse', 'spaceport', 'residential', 'mine'] as const) expect(underSky(sampleRoom(key, 1, 0.5)), key).toBe(false);
    expect(peopled(at(1))).toBe(true); expect(peopled(at(1, { workforce: 0 }))).toBe(false);
    expect(peopled(at(1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'snow', strength: 0.2 } } }))).toBe(true);
  });
});

describe('a place in the open: the water plant', () => {
  const at = (day: number, options: Parameters<typeof sampleWater>[2] = {}) => sampleWater(1, 1, { outside: { daylight: day, fall: null }, ...options });
  it('lives by the hour of its world, and only its lamps go out with its service', () => {
    for (const day of [0, 0.3, 1]) {
      expect(daylightOf(at(day))).toBe(day);
      const [open, shut] = [at(day), at(day, { workforce: 0 })].map((plan) => byDay(lightOf(mood, plan.active && plan.crew > 0, 1, underSky(plan)), mood.keyColor, daylightOf(plan)));
      expect(shut).toEqual({ ...open, hall: 0 }); expect(open!.hall).toBe(1);
    }
  });
  it('has two lamps while its line stands: one by the pump desk, one along the canal', () => {
    const scene = openRoom(rooms.waterworks.build, at(0)), rest = sourcesOf(scene, lightOf(mood, true, 0, true)), work = sourcesOf(scene, lightOf(mood, true, 1, true));
    expect(rest.pools.map((l) => l.at.y > 8)).toEqual([false, true]);
    expect(work.pools).toHaveLength(3);
    expect(work.openings).toEqual([]);
  });
  it('goes on with its picture for the rain, not for an empty calm sky', () => {
    expect(underSky(at(1))).toBe(true); expect(peopled(at(1))).toBe(true); expect(peopled(at(1, { workforce: 0 }))).toBe(false);
    expect(peopled(at(1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'rain', strength: 0.3 } } }))).toBe(true);
  });
});
describe('a place in the open: the clinic', () => {
  const { mood: air } = rooms.clinic, at = (daylight: number, options: Parameters<typeof sampleClinic>[2] = {}) => sampleClinic(1, 0.5, { outside: { daylight, fall: null }, ...options });
  it('keeps the light of its sky when service stops, and only its lamps go out', () => {
    for (const day of [0, 0.5, 1]) {
      const [open, shut] = [at(day), at(day, { workforce: 0 })].map((plan) => byDay(lightOf(air, plan.active && plan.crew > 0, 1, underSky(plan)), air.keyColor, daylightOf(plan)));
      expect(shut).toEqual({ ...open, hall: 0 }); expect(open!.hall).toBe(1); expect(daylightOf(at(day))).toBe(day);
    }
    const scene = openRoom(rooms.clinic.build, at(1, { active: false })), dark = sourcesOf(scene, lightOf(air, false, 1, true));
    expect([...dark.pools, ...dark.glows].every((l) => l.power === 0)).toBe(true); expect([...dark.shafts, ...dark.openings]).toEqual([]);
  });
  it('goes on for the rain over an empty clinic, not for an empty calm sky', () => {
    expect(peopled(at(1))).toBe(true); expect(peopled(at(1, { workforce: 0 }))).toBe(false);
    expect(peopled(at(1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'snow', strength: 0.2 } } }))).toBe(true);
  });
});

describe('a place in the open: the crystal extractor', () => {
  const { mood: air } = rooms.crystal_extractor, at = (day: number, options: Parameters<typeof sampleExtractor>[2] = {}) => sampleExtractor(3, 1, { outside: { daylight: day, fall: null }, ...options });
  it('lives by the hour of its world, and only its lamps go out with its service', () => {
    for (const day of [0, 0.3, 1]) {
      expect(daylightOf(at(day))).toBe(day);
      const [open, shut] = [at(day), at(day, { workforce: 0 })].map((plan) => byDay(lightOf(air, plan.active && plan.crew > 0, 1, underSky(plan)), air.keyColor, daylightOf(plan)));
      expect(shut).toEqual({ ...open, hall: 0 }); expect(open!.hall).toBe(1);
    }
  });
  it('loses the light of its deposit at a stop, and has a lamp for each place where somebody waits', () => {
    const scene = openRoom(rooms.crystal_extractor.build, at(0)), rest = sourcesOf(scene, lightOf(air, true, 0, true)), work = sourcesOf(scene, lightOf(air, true, 1, true));
    expect(Math.max(...work.glows.map((l) => l.power))).toBeGreaterThan(60); expect(Math.max(...rest.glows.map((l) => l.power))).toBeLessThan(20);
    // One of them is up on the gallery.
    expect(rest.pools.filter((l) => l.at.y > 5)).toHaveLength(1); expect(work.openings).toEqual([]);
  });
  it('goes on with its picture for the rain, not for an empty calm sky', () => {
    expect(underSky(at(1))).toBe(true); expect(peopled(at(1))).toBe(true); expect(peopled(at(1, { workforce: 0 }))).toBe(false);
    expect(peopled(at(1, { workforce: 0, outside: { daylight: 1, fall: { kind: 'rain', strength: 0.3 } } }))).toBe(true);
  });
});

describe('a place in the open: the probe pad', () => {
  const { mood: air } = rooms.probe_pad, at = (height: number, options: Parameters<typeof sampleProbe>[1] = {}) => sampleProbe(1, { sky: { height, parts: [] } as never, ...options });
  it('keeps the light of its sky when service stops, and only its lamps go out', () => {
    for (const height of [-1, 0.05, 1]) {
      const [open, shut] = [at(height), at(height, { workforce: 0 })].map((plan) => byDay(lightOf(air, plan.active && plan.crew > 0, 1, underSky(plan)), air.keyColor, daylightOf(plan)));
      expect(shut).toEqual({ ...open, hall: 0 }); expect(open!.hall).toBe(1);
    }
    const scene = openRoom(rooms.probe_pad.build, at(1, { active: false })), dark = sourcesOf(scene, lightOf(air, false, 1, true));
    expect([...dark.pools, ...dark.glows].every((l) => l.power === 0)).toBe(true); expect([...dark.shafts, ...dark.openings]).toEqual([]);
  });
  it('is darker at night than by day', () => {
    const key = (height: number) => { const plan = at(height); return byDay(lightOf(air, true, 1, underSky(plan)), air.keyColor, daylightOf(plan)).key; };
    expect(daylightOf(at(-1))).toBe(0); expect(daylightOf(at(1))).toBe(1); expect(key(-1)).toBeLessThan(key(1));
  });
  it('is no rule of a room under a roof, and its picture goes on for the rain, not for an empty calm sky', () => {
    for (const key of ['depot', 'warehouse', 'spaceport', 'residential', 'mine'] as const) expect(underSky(sampleRoom(key, 1, 0.5)), key).toBe(false);
    expect(underSky(at(1))).toBe(true); expect(peopled(at(1))).toBe(true); expect(peopled(at(1, { workforce: 0 }))).toBe(false);
    expect(peopled(at(1, { workforce: 0, sky: { height: 1, parts: [{ weather: 'snowfall', strength: 0.4 }] } as never }))).toBe(true);
  });
});

describe('the light over the square of the market', () => {
  const at = (daylight: number, workforce = 100, fall: { kind: 'snow'; strength: number } | null = null) => sampleMarket(2, [], { workforce, outside: { daylight, fall } });
  it('is the one of the hour, whoever serves, and the snow goes on when nobody does', () => {
    for (const day of [0, 0.3, 1]) for (const crew of [100, 0]) expect(daylightOf(at(day, crew))).toBe(day);
    expect(underSky(at(1))).toBe(true);
    expect(peopled(at(1))).toBe(true); expect(peopled(at(1, 0))).toBe(false); expect(peopled(at(1, 0, { kind: 'snow', strength: 0.2 }))).toBe(true);
  });
  it('never stands by: a day without a trade is lit and staffed', () => { expect(standsBy(at(1))).toBe(false); });
});

describe('the refinery on its open apron', () => {
  const { mood: air } = rooms.refinery;
  it('keeps the light of the sky when service stops, at every hour and level', () => {
    for (const level of [1, 2, 3]) for (const daylight of [0, 0.3, 1]) {
      const both = [100, 0].map((workforce) => {
        const plan = sampleRefinery(level, 1, { workforce, outside: { daylight, fall: null } });
        expect(underSky(plan)).toBe(true);
        expect(daylightOf(plan)).toBe(daylight);
        expect(peopled(plan)).toBe(!!workforce);
        return byDay(lightOf(air, plan.active, 1, underSky(plan)), air.keyColor, daylightOf(plan));
      });
      expect(both[1]).toEqual({ ...both[0], hall: 0 });
    }
  });
  it('keeps falling weather alive in an empty works', () => {
    for (const kind of ['rain', 'snow', 'dust'] as const) {
      expect(peopled(sampleRefinery(3, 0, { workforce: 0, outside: { daylight: 0, fall: { kind, strength: 0.7 } } }))).toBe(true);
    }
  });
});

describe('the sky over the fuel cell plant', () => {
  it.each([0, 0.3, 1])('keeps the light of the world at %s through a stop and the end of the shift', (daylight) => {
    const air = rooms.fuelcell_plant.mood, outside = { daylight, fall: null };
    const light = (pace: number, workforce: number) => {
      const plan = sampleFuelcell(2, pace, { workforce, outside });
      return byDay(lightOf(air, plan.crew > 0, standsBy(plan) ? 0 : 1, underSky(plan)), air.keyColor, daylightOf(plan));
    };
    const running = light(1, 100);
    expect(running).toEqual(byDay(lightOf(air, true, 1), air.keyColor, daylight));
    expect(light(0, 100)).toEqual({ ...running, hall: 0, wait: 1 });
    expect(light(0, 0)).toEqual({ ...running, hall: 0, wait: 0 });
  });
});

describe('the foundry yard', () => {
  it('keeps the light of the sky when empty and has duty lamps on both floors while waiting', () => {
    const mood = rooms.weapon_foundry.mood;
    for (const daylight of [0, 0.4, 1]) {
      const outside = { daylight, fall: { kind: 'rain' as const, strength: 1 } };
      const a = sampleFoundry(2, { outside }), b = sampleFoundry(2, { outside, workforce: 0 });
      expect(underSky(b)).toBe(true);
      expect(peopled(b)).toBe(true);
      const sun = (plan: typeof a) => byDay(lightOf(mood, plan.active, 1, underSky(plan)), mood.keyColor, daylightOf(plan));
      expect(sun(a).key).toBe(sun(b).key);
      expect(sun(b).hall).toBe(0);
    }
    const plan = sampleFoundry(3, { item: null });
    expect(standsBy(plan)).toBe(true);
    const rest = sourcesOf(openRoom(rooms.weapon_foundry.build, plan), { hall: 0, wait: 1 });
    expect(rest.pools.some(p => p.at.y > 4)).toBe(true);
    expect(rest.pools.some(p => p.at.y < 4)).toBe(true);
    expect(standsBy(sampleFoundry(1, { item: null, workforce: 0 }))).toBe(false);
  });
});

describe('the light over the solar field', () => {
  it.each([0, 6, 12])('keeps the light of the sky at hour %i even with the breaker open', hour => {
    const air = rooms.solar_field.mood;
    const lamps = (stop: 'paused' | null) => {
      const plan = sampleSolar(2, { hour, stop, wind: 0 });
      expect(underSky(plan)).toBe(true);
      expect(plan.crew).toBe(0);
      expect(peopled(plan)).toBe(!stop);
      return byDay(lightOf(air, plan.active, standsBy(plan) ? 0 : 1, underSky(plan)), air.keyColor, daylightOf(plan));
    };
    expect(lamps('paused')).toEqual({ ...lamps(null), hall: 0, wait: 1 });
    expect(peopled(sampleSolar(2, { hour, stop: 'paused', wind: 0, weather: 'rain' }))).toBe(true);
  });
});
