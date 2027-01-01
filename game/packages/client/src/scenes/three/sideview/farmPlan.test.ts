/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import { farmLineLimit } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { farmShift } from './farmCrew';
import {
  BEAT, beatAt, BOOM, boomAt, DESK, dispatchOf, dosingAt, DRUM, farmRoom, FLIGHT, gateOf, headAt, levelBoard, LINE, linesAt, MIXERS, PITCH, RAKE_POST, ROSTER, rowAt, SEEDBED, SERVICE,
  shiftOf, STANDS, STUBBLE, TERRACE, TOWER, towersAt, TROUBLE, tugWay, VATS, VALVES, worksHouse,
} from './farmPlan';
import { Round, WALK } from './rounds';
import { RAKE } from './tools';
import { PERSONAL } from './traffic';

/** Every place of the floor from left to right, as a stretch of the room. */
const stretches = (level: number): [string, number, number][] => {
  const { from, to } = dispatchOf(level);
  return ([
    ['mixers', MIXERS[0].x - 1.1, MIXERS[1].x + 1.1], ['terraces', TERRACE.from, TERRACE.to], ['stairs', FLIGHT.from, FLIGHT.to], ['drum', DRUM.from, DRUM.to],
    ...linesAt(level).map((x, i) => ['line ' + i, x, x + LINE.width] as [string, number, number]),
    ['dispatch', from, to],
  ] as [string, number, number][]).sort((a, b) => a[1] - b[1]);
};

describe('the farm in metres', () => {
  it.each([1, 2, 3])('level %i: no two places meet, and all stand inside the walls', (level) => {
    const all = stretches(level), room = farmRoom(level);
    all.forEach(([name, from, to], i) => {
      expect(from, name).toBeGreaterThan(0);
      expect(to, name).toBeLessThan(room.length);
      if (i) expect(from, `${all[i - 1]![0]} then ${name}`).toBeGreaterThan(all[i - 1]![2]);
    });
    const gate = gateOf(level);
    expect(gate.x + gate.width / 2).toBeLessThan(room.length);
    expect(gate.height).toBeLessThan(worksHouse(level).under - 0.4);
    expect(BOOM.rail + 0.4).toBeLessThan(room.height - 2);
    expect(rowAt(TERRACE.rows - 1).z - TERRACE.deep / 2).toBeGreaterThan(-room.depth);
    const floor = [ROSTER.x, VALVES.x, STANDS[0].x, STANDS[1].x, TROUBLE.x, SERVICE.post.x, DESK.x, linesAt(level)[0]! + LINE.pot.x];
    expect([...floor].sort((a, b) => a - b)).toEqual(floor);
  });
  it('keeps every place of the level below, and adds a line and shelves, never larger things', () => {
    for (const level of [2, 3]) {
      const had = (l: number) => stretches(l).filter(([name]) => name !== 'dispatch');
      for (const place of had(level - 1)) expect(had(level)).toContainEqual(place);
      expect(had(level)).toHaveLength(had(level - 1).length + 1);
      expect(towersAt(level)).toEqual([...towersAt(level - 1), expect.any(Number)]);
      expect(farmRoom(level).height).toBe(farmRoom(level - 1).height);
    }
    for (const level of [1, 2, 3]) expect(linesAt(level)).toHaveLength(farmLineLimit(level));
  });
  it('gives the sower, the cutter and the containers what they need', () => {
    const { rim } = rowAt(SEEDBED.row), reach = RAKE_POST.x + RAKE.ahead + RAKE.far;
    // The tines lie on the bare earth, and never reach the plants.
    expect(RAKE_POST.y + RAKE.sand - 0.1).toBeCloseTo(rim - SEEDBED.soil + 0.05, 1);
    expect(RAKE_POST.x + RAKE.ahead + RAKE.near - 0.3).toBeGreaterThan(SEEDBED.from); expect(reach + 0.3).toBeLessThan(SEEDBED.to);
    expect(STUBBLE.to - STUBBLE.from).toBeGreaterThan(1.5);
    // The glass of a container shows over the machine in front of it.
    expect(LINE.vessels.y + LINE.vessels.height * 0.28).toBeGreaterThan(3);
    expect(levelBoard(1).x).toBeGreaterThan(linesAt(1)[0]! + LINE.width);
  });
});

describe('one law for every machine', () => {
  const reads: [string, number, (t: number) => number][] = [['row', BEAT, (t) => shiftOf(beatAt(t).steps)], ['tool', BEAT, (t) => beatAt(t).down], ['arm', BEAT * 4, (t) => dosingAt(t).x], ['dip', BEAT * 4, (t) => dosingAt(t).down],
    ['boom', BOOM.lap, (t) => boomAt(t).x], ['head x', TOWER.lap, (t) => headAt(t).x], ['head y', TOWER.lap, (t) => headAt(t).y]];
  it.each(reads)('%s comes back to its place, without a jump or a jerk', (name, lap, read) => {
    let speed = 0, most = 0;
    for (let i = 0; i <= lap * 60; i++) {
      const t = i / 60;
      let step = read(t + 1 / 60) - read(t);
      // The row is closed: one place further is the same picture.
      if (name === 'row' && step < -0.5) step += 1;
      const now = step * 60;
      if (i) most = Math.max(most, Math.abs(now - speed) * 60);
      speed = now;
      if (name === 'row') expect(Math.abs(Math.sin((read(t + lap) - read(t)) * Math.PI))).toBeLessThan(1e-6);
      else expect(read(t + lap)).toBeCloseTo(read(t), 6);
    }
    expect(most).toBeLessThan(8);
  });
  it('brings a tool down only on what stands still', () => {
    for (let i = 0; i < BEAT * 4 * 60; i++) {
      const t = i / 60, u = t + 1 / 60;
      if (beatAt(t).down > 0.001) expect(beatAt(u).steps).toBeCloseTo(beatAt(t).steps, 9);
      if (dosingAt(t).down > 0.001) { expect(dosingAt(u).x).toBeCloseTo(dosingAt(t).x, 9); expect(VATS.at.some((x) => Math.abs(x - dosingAt(t).x) < 1e-9)).toBe(true); }
    }
    expect(PITCH).toBeLessThanOrEqual(0.5);
  });
  it('keeps the boom between the ends of the steps and the head before its shelves', () => {
    for (let t = 0; t < BOOM.lap; t += 0.1) { const { x } = boomAt(t); expect(x).toBeGreaterThan(TERRACE.from + 0.5); expect(x).toBeLessThan(TERRACE.to - 0.5); }
    for (let t = 0; t < TOWER.lap; t += 0.1) for (const v of Object.values(headAt(t))) { expect(v).toBeGreaterThan(-1e-6); expect(v).toBeLessThan(1 + 1e-6); }
  });
});

describe('the shift of the farm', () => {
  const run = (level: number) => Array.from({ length: farmLineLimit(level) }, () => 'line' as const);
  it('has its own habits in each building, and every trade comes first', () => {
    const team = farmShift(3, 'a', run(3), false);
    expect(team.walkers).toEqual(farmShift(3, 'a', run(3), false).walkers);
    expect(team.walkers).not.toEqual(farmShift(3, 'b', run(3), false).walkers);
    const first = farmShift(1, 'a', run(1), false).walkers.slice(0, 11);
    // Sowing, tending, cutting, cooking, packing, carrying, watching the desk.
    expect(new Set(first.flatMap((w) => w.stops.flatMap((s) => s.uses ?? [])))).toEqual(new Set(['rake', 'can', 'sickle', 'ladle', 'feed valve']));
    const deeds = first.flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'lift', 'drop', 'read', 'signal'] as const) expect(deeds, deed).toContain(deed);
  });
  it('leaves the ways to the lamp free of whoever never leaves their post', () => {
    for (const level of [1, 2, 3]) {
      const lines = run(level).map((_, i) => (i ? 'refit' as const : 'line' as const)), { walkers, wait } = farmShift(level, 'a', lines, false), posts = walkers.filter((w) => w.talk || w.site).map((w) => w.stops[0]!);
      expect(posts.length).toBeGreaterThan(1);
      for (const post of posts) for (const way of wait!.ways) expect(Math.abs(post.z - way)).toBeGreaterThan(PERSONAL);
    }
  });
  it('gives each tool to one person only, and none to a line that has no machine', () => {
    for (const level of [1, 2, 3]) for (const tool of ['feed valve', 'rake', 'can', 'sickle', 'ladle'])
      expect(farmShift(level, 'a', run(level), false).walkers.filter((w) => w.stops.some((s) => s.uses === tool)), tool).toHaveLength(1);
    const { walkers } = farmShift(1, 'a', ['refit'], false);
    expect(walkers.some((w) => w.stops.some((s) => s.uses === 'ladle'))).toBe(false);
    expect(walkers.filter((w) => w.site)).toHaveLength(2);
    expect(farmShift(3, 'a', ['line', 'free', 'free'], false).walkers.filter((w) => w.site)).toHaveLength(0);
  });
  it('adds people with the size of the hall, on rounds longer than a minute', () => {
    const teams = [1, 2, 3].map((level) => farmShift(level, 'a', run(level), false).walkers);
    for (const [i, need] of [11, 17, 23].entries()) expect(teams[i]!.length).toBeGreaterThanOrEqual(need);
    for (const w of teams[2]!) if (w.stops.length > 1) expect(new Round(w.stops, w.pace ?? WALK).lap).toBeGreaterThan(50);
  });
  it('sets the harvest case down where it takes it next, and the tug down at dispatch', () => {
    for (const level of [1, 2, 3]) {
      const { walkers, drivers } = farmShift(level, 'a', run(level), false);
      for (const { stops } of walkers) { const held = stops.filter((s) => s.load); held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); }); }
      expect(drivers).toHaveLength(1);
      expect(tugWay(level)).toBeGreaterThan(25);
    }
  });
});
