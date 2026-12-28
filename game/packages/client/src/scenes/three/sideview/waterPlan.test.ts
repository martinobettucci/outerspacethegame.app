/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { Round, WALK } from './rounds';
import { PERSONAL } from './traffic';
import { waterShift } from './waterCrew';
import {
  ARM, BASIN, basinShare, bayOf, BEAM, beamAngle, BEDS, BRIDGE, CHANNEL, FEED, FEEDS, gateOf, levelBoard, loadingAt, METER, pumpsAt, samplingAt, TANK, tanksAt, towerTop, waterRoom,
} from './waterPlan';

describe('the water hall in metres', () => {
  it.each([1, 2, 3])('level %i stands inside its walls', (level) => {
    const room = waterRoom(level), top = room.height;
    for (const x of tanksAt(level)) {
      expect(x + TANK.width / 2).toBeLessThan(bayOf(level) - 2.6);
      expect(TANK.height).toBeLessThan(top - 2);
    }
    for (const p of pumpsAt(level)) for (const t of tanksAt(level)) expect(Math.abs(p - t)).toBeGreaterThan(BEAM.arm + TANK.width / 2);
    for (const x of pumpsAt(level)) expect(x + BEAM.arm + 0.6).toBeLessThan(room.length);
    expect(towerTop(level) + 0.45).toBeLessThan(top);
    expect(CHANNEL.y + 2).toBeLessThan(top);
    const gate = gateOf(level);
    expect(gate.x + gate.width / 2).toBeLessThan(room.length);
    expect(gate.height).toBeLessThan(top);
    expect(levelBoard(level).x).toBeLessThan(room.length);
    expect(BASIN.far - 0.5).toBeGreaterThan(-room.depth);
  });
  it('keeps what the level below had, and adds a machine that is seen', () => {
    for (const level of [2, 3]) {
      const was = level - 1;
      expect(waterRoom(level).length).toBeGreaterThan(waterRoom(was).length);
      expect(waterRoom(level).height).toBeGreaterThan(waterRoom(was).height);
      expect(tanksAt(level).slice(0, tanksAt(was).length)).toEqual(tanksAt(was));
      expect(tanksAt(level)).toHaveLength(tanksAt(was).length + 1);
      expect(pumpsAt(level).slice(0, pumpsAt(was).length)).toEqual(pumpsAt(was));
      expect(towerTop(level)).toBeGreaterThan(towerTop(was));
    }
    expect([1, 2, 3].map((l) => pumpsAt(l).length)).toEqual([1, 2, 2]);
    // The flow meter comes with the last wing.
    expect(METER.x).toBeGreaterThan(waterRoom(2).length - 8.4);
  });
  it('lets the water fall from the channel to the main without climbing before the pumps', () => {
    expect(CHANNEL.y).toBeGreaterThan(BASIN.low);
    expect(CHANNEL.end).toBeGreaterThan(BASIN.from);
    expect(BASIN.low).toBeGreaterThan(BEDS.water);
    expect(BEDS.water).toBeGreaterThan(BEDS.sand);
    expect(BEDS.water).toBeLessThan(BEDS.rim);
    expect(pumpsAt(1)[0]).toBeGreaterThan(BEDS.drained.to);
    expect(tanksAt(1)[0]).toBeGreaterThan(pumpsAt(1)[0]!);
    expect(FEEDS.every((f) => f.x < BASIN.from && FEED.height < CHANNEL.y)).toBe(true);
  });
});

describe('one clock for every machine', () => {
  const lap = 48, steps = lap * 60;
  it('comes back to the same place, without a jump or a jerk', () => {
    for (const read of [beamAngle, (t: number) => samplingAt(t).x, (t: number) => samplingAt(t).down, (t: number) => loadingAt(t).down, (t: number) => loadingAt(t).draw]) {
      let speed = 0, most = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / 60, now = (read(t + 1 / 60) - read(t)) * 60;
        if (i) most = Math.max(most, Math.abs(now - speed) * 60);
        speed = now;
        expect(read(t + lap)).toBeCloseTo(read(t), 6);
      }
      expect(most).toBeLessThan(8);
    }
  });
  it('dips the probe only where the bridge stands, and at both ends', () => {
    const ends = new Set<number>();
    for (let i = 0; i < steps; i++) {
      const t = i / 60, a = samplingAt(t), b = samplingAt(t + 1 / 60);
      if (a.down > 0) { expect(b.x).toBeCloseTo(a.x, 9); ends.add(a.x); }
      expect(a.x - 0.36).toBeGreaterThan(BEDS.wet.from);
      expect(a.x + 0.36).toBeLessThan(BEDS.wet.to);
    }
    expect([...ends].sort()).toEqual([BRIDGE.from, BRIDGE.to]);
  });
  it('lets nothing through the arm before it is closed on the wagon', () => {
    let drawn = 0;
    for (let i = 0; i < ARM.lap * 60; i++) {
      const { down, draw } = loadingAt(i / 60);
      if (draw > 0) { expect(down).toBe(1); drawn++; }
    }
    expect(drawn / 60).toBeGreaterThan(5);
  });
  it('fills the basin with the pace, and leaves a little in it at rest', () => {
    const at = [0, 0.25, 0.5, 1].map(basinShare);
    expect(at[0]).toBeGreaterThan(0.05);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(at).size).toBe(4);
    expect(basinShare(9)).toBe(at[3]);
    expect(at[3]).toBeLessThan(1);
  });
});

describe('the shift of the water plant', () => {
  it('has its own habits in each building, and the three tools come first', () => {
    const team = waterShift(3, 'a', false);
    expect(team.walkers).toEqual(waterShift(3, 'a', false).walkers);
    expect(team.walkers).not.toEqual(waterShift(3, 'b', false).walkers);
    const first = team.walkers.slice(0, 5).flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'valve', 'rake', 'hose', 'lift', 'drop', 'read']) expect(first, deed).toContain(deed);
    expect(new Set(team.walkers.flatMap((w) => w.stops.flatMap((s) => s.uses ?? [])))).toEqual(new Set(['feed valve', 'rake', 'lance']));
    expect(team.drivers).toHaveLength(1);
  });
  it('leaves the way to the lamp free of whoever never leaves their post', () => {
    for (const level of [1, 2, 3]) {
      const { walkers, wait } = waterShift(level, 'a', false), posts = walkers.filter((w) => w.talk).map((w) => w.stops[0]!);
      expect(posts.length).toBeGreaterThan(1);
      for (const post of posts) for (const way of wait!.ways) expect(Math.abs(post.z - way)).toBeGreaterThan(PERSONAL);
    }
  });
  it('gives each tool to one person only', () => {
    for (const level of [1, 2, 3]) for (const tool of ['feed valve', 'rake', 'lance'])
      expect(waterShift(level, 'a', false).walkers.filter((w) => w.stops.some((s) => s.uses === tool)), tool).toHaveLength(1);
  });
  it('adds people with the size of the hall, on rounds longer than a minute', () => {
    const teams = [1, 2, 3].map((level) => waterShift(level, 'a', false).walkers);
    expect(teams[1]!.length - teams[0]!.length).toBeGreaterThanOrEqual(6);
    expect(teams[2]!.length - teams[1]!.length).toBeGreaterThanOrEqual(6);
    for (const w of teams[2]!) if (w.stops.length > 1) expect(new Round(w.stops, w.pace ?? WALK).lap).toBeGreaterThan(50);
  });
  it('sets the sample case down where it takes it next', () => {
    for (const { stops } of waterShift(1, 'a', false).walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
    }
  });
});
