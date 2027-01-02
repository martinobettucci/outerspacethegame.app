/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { Atelier } from '../atelier';
import { build } from '../architecture/waterworks';
import { Round, WALK as PACE } from './rounds';
import { PERSONAL } from './traffic';
import { waterPlace } from './water';
import { waterShift } from './waterCrew';
import {
  ARM, BAY, BEND, BRIDGE, CANAL, canalShare, cappedAt, crownOf, DESK, FEED, FEEDS, FRONT, KIOSK, levelBoard, loadingAt, MAIN, MAST, METER, netAt, NETS, outside, PIERS, PLINTH, PUMPS, REAR,
  RISER, ROOFS, roofOver, ROSTER, samplingAt, SCREEN, SERVICE, STAIRS, tall, tanksAt, UNIT, VALVES, vaneAt, WALK, WASH, waterRoom,
} from './waterPlan';
import { SideView } from './view';

const levels = [1, 2, 3] as const, HEAD = 2.05;
/** Everything that the building of the colony is made of, as it asks for it: name of the shape, place, size. */
function model(level: number) {
  const seen: { shape: string; at: readonly number[]; size: readonly number[] }[] = [], kit = new Atelier();
  for (const shape of ['drum', 'box', 'beam'] as const) {
    const real = (kit[shape] as (...a: unknown[]) => unknown).bind(kit);
    (kit as unknown as Record<string, unknown>)[shape] = (...a: unknown[]) => { seen.push({ shape, at: a[1] as number[], size: (Array.isArray(a[2]) ? a[2] : [a[2]]).concat(a[3] ?? []) as number[] }); return real(...a); };
  }
  build(level, kit);
  return seen;
}

describe('the size of the water plant', () => {
  it.each(levels)('level %i: has the tanks of the building of the colony, each at its place', (level) => {
    // A tank is a drum of glass of a radius of its own row.
    const drums = model(level).filter((s) => s.shape === 'drum'), row = (r: number, h: number) => drums.filter((d) => d.size[0] === r && d.size[1] === h).map((d) => outside(d.at[0]!)).sort((a, b) => a - b);
    const ours = (front: boolean) => tanksAt(level).filter((t) => t.front === front).map((t) => t.x).sort((a, b) => a - b);
    for (const [front, r, h] of [[false, 0.092, 0.19], [true, 0.075, 0.11]] as const) {
      const there = row(r, h), here = ours(front);
      expect(here).toHaveLength(there.length);
      here.forEach((x, i) => expect(x).toBeCloseTo(there[i]!, 6));
      const t = front ? FRONT : REAR;
      expect(t.radius).toBeCloseTo(r * UNIT, 6); expect(t.height).toBeCloseTo(h * UNIT, 6);
    }
    expect(tanksAt(level)).toHaveLength([2, 4, 5][level - 1]!);
    // Capped wells wait where the next tanks come.
    expect(cappedAt(level).map((t) => t.x)).toEqual(row(0.087, 0.016));
    expect(cappedAt(level)).toHaveLength([2, 1, 0][level - 1]!);
  });
  it.each(levels)('level %i: has its piers, its channel, its nets and its mast', (level) => {
    const all = model(level), piers = all.filter((s) => s.shape === 'box' && s.size[0] === 0.045 && s.size[1] === 0.34);
    expect(piers).toHaveLength(8);
    expect([...new Set(piers.map((p) => outside(p.at[0]!).toFixed(3)))]).toEqual(PIERS.map((x) => x.toFixed(3)));
    const slab = all.find((s) => s.shape === 'box' && s.size[0] === 0.9 && s.size[1] === 0.03)!;
    expect(CANAL.to - CANAL.from).toBeCloseTo(slab.size[0]! * UNIT); expect(CANAL.under).toBeCloseTo(tall(slab.at[1]! - 0.015));
    const post = all.filter((s) => s.shape === 'beam' && s.at[1] === 0.087 && s.at[2] === -0.34).map((s) => outside(s.at[0]!));
    for (const x of NETS.x) for (const s of [-1, 1]) expect(post.some((p) => Math.abs(p - x - s * NETS.half) < 1e-6)).toBe(true);
    const lamp = 0.5 + 0.13 * level;
    expect(crownOf(level) - PLINTH.y).toBeCloseTo(tall(lamp)); expect(MAST.x).toBeCloseTo(outside(-0.22));
    expect(waterRoom(level).height).toBeGreaterThan(crownOf(level) + 1);
  });
  it('lets a person pass under its arches and stand on its walkway', () => {
    expect(CANAL.under).toBeGreaterThan(3 * 1.75);
    expect(PIERS[1]! - PIERS[0]!).toBeGreaterThan(5);
    expect(KIOSK.over).toBeGreaterThan(HEAD);
    expect(WALK.y).toBeLessThan(CANAL.rail + 0.05);
    expect(STAIRS.count * STAIRS.rise).toBeCloseTo(WALK.y);
    expect(STAIRS.rise).toBeLessThan(0.215);
    // The bridge passes over the rails and never over the walkway.
    expect(CANAL.z - CANAL.half).toBeGreaterThan(WALK.near);
  });
});

describe('the water plant in metres', () => {
  it.each(levels)('level %i: goes from what comes in to what leaves, and stands clear', (level) => {
    const order = [ROSTER.x, FEEDS[0].x, VALVES.x, FEEDS[1].x, RISER.x, ...tanksAt(level).filter((t) => !t.front).map((t) => t.x).sort((a, b) => a - b), METER.x, BAY, levelBoard.x];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order.at(-1)).toBeLessThan(waterRoom(level).length);
    expect(PLINTH.far).toBeGreaterThan(-waterRoom(level).depth);
    // Each round tank stays between its piers, and none of them meets another.
    const tanks = tanksAt(level);
    for (const t of tanks.filter((t) => !t.front)) for (const p of PIERS) expect(Math.abs(t.x - p)).toBeGreaterThan(t.radius + 0.4);
    for (const [i, a] of tanks.entries()) for (const b of tanks.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius + 0.3);
    for (const t of tanks) expect(t.foot + t.height).toBeLessThan(CANAL.under - 1.5);
    for (const f of FEEDS) expect(f.x + FEED.width / 2).toBeLessThan(RISER.x);
    expect(PUMPS.x + PUMPS.wide / 2).toBeLessThan(WASH.rack);
    expect(BEND.z).toBeGreaterThan(MAIN.z);
  });
  it('keeps what the level below had, and adds a tank and a stage that are seen', () => {
    for (const level of [2, 3]) {
      for (const t of tanksAt(level - 1)) expect(tanksAt(level)).toContainEqual(t);
      expect(crownOf(level)).toBeGreaterThan(crownOf(level - 1) + 2);
      expect(waterRoom(level).length).toBe(waterRoom(1).length);
    }
    // At the first level the arch on the left is empty.
    expect(tanksAt(1).some((t) => t.x < PIERS[1]!)).toBe(false);
  });
  it('keeps the rain off its desks, and off nothing else on the terrace', () => {
    expect(roofOver(DESK.x, DESK.z + 0.8)).toBe(ROOFS[1]!.over); expect(roofOver(ROOFS[0]!.from + 0.1, -5.6)).toBe(ROOFS[0]!.over);
    expect(roofOver(outside(0), REAR.z)).toBe(CANAL.rail); expect(roofOver(20, WALK.line)).toBe(WALK.y); expect(roofOver(KIOSK.x, KIOSK.z)).toBe(KIOSK.over);
    for (const [x, z] of [[2, -3], [18, -3], [25, -5], [36, -9], [40, -14]] as const) expect(roofOver(x, z)).toBeNull();
    for (const r of ROOFS) expect(r.under).toBeGreaterThan(HEAD + 0.5);
  });
});

describe('one clock for every machine, and the wind apart from it', () => {
  const lap = 48, steps = lap * 60;
  it('comes back to the same place, without a jump or a jerk', () => {
    for (const read of [(t: number) => samplingAt(t).x, (t: number) => samplingAt(t).down, (t: number) => loadingAt(t).down, (t: number) => loadingAt(t).draw]) {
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
  it('dips the probe only where the bridge stands, at both ends, clear of the screen', () => {
    const ends = new Set<number>();
    for (let i = 0; i < steps; i++) {
      const t = i / 60, a = samplingAt(t), b = samplingAt(t + 1 / 60);
      if (a.down > 0) { expect(b.x).toBeCloseTo(a.x, 9); ends.add(+a.x.toFixed(6)); }
      expect(a.x - 0.85).toBeGreaterThan(SCREEN.to - 0.3);
      expect(a.x + 0.85).toBeLessThan(CANAL.to);
    }
    expect([...ends].sort((a, b) => a - b)).toEqual([+BRIDGE.from.toFixed(6), +BRIDGE.to.toFixed(6)]);
  });
  it('lets nothing through the arm before it is closed on the wagon', () => {
    let drawn = 0;
    for (let i = 0; i < ARM.lap * 60; i++) {
      const { down, draw } = loadingAt(i / 60);
      if (draw > 0) { expect(down).toBe(1); drawn++; }
    }
    expect(drawn / 60).toBeGreaterThan(5);
  });
  it('fills the canal with the pace, and leaves a little in it at rest', () => {
    const at = [0, 0.25, 0.5, 1].map(canalShare);
    expect(at[0]).toBeGreaterThan(0.05);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(at).size).toBe(4);
    expect(canalShare(9)).toBe(at[3]);
    expect(at[3]).toBeLessThan(1);
  });
  it('moves the sails by three degrees and the nets by a few centimetres, slower than once in four seconds', () => {
    for (let t = 0; t < 30; t += 0.1) { expect(Math.abs(vaneAt(t, 2, 1))).toBeLessThanOrEqual(T.MathUtils.degToRad(3) + 1e-9); expect(Math.abs(netAt(t, 1) - 1) * NETS.belly).toBeLessThan(0.08); }
    expect(vaneAt(6, 0, 0)).toBeCloseTo(vaneAt(0, 0, 0)); expect(netAt(5, 0)).toBeCloseTo(netAt(0, 0));
  });
});

describe('the first view', () => {
  it.each(levels.flatMap((l) => [[1920, 860, 345], [1440, 780, 345], [1152, 610, 314]].map(([w, h, aside]) => [l, w!, h!, aside!] as const)))('level %i at %i × %i: shows the terrace, the tanks and the canal over them', (level, w, h, aside) => {
    const { room, start, narrow } = waterPlace(level), view = new SideView(room, start, narrow);
    view.aside = aside; view.resize(w, h);
    const s = view.shot(), on = (x: number, y: number, z: number) => { const k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; };
    // The arch of the middle whole, with its tank under it and the canal above.
    for (const [x, y, z] of [[PIERS[1]!, 0.3, CANAL.z], [PIERS[2]!, CANAL.rail, CANAL.z], [DESK.x, 1, DESK.z], [outside(0), 2, REAR.z]] as const) { const [px, py] = on(x, y, z); expect(px).toBeGreaterThan(0); expect(px).toBeLessThan(w - aside); expect(py).toBeGreaterThan(92); expect(py).toBeLessThan(h); }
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
  it('has somebody for each place that a full crew may fill', () => {
    for (const level of levels) { const { walkers, drivers } = waterShift(level, 'a', false); expect(walkers.length + drivers.length).toBe(crewShown(6, level)); }
  });
  it('leaves the way to the lamp free of whoever never leaves their post', () => {
    for (const level of [2, 3]) {
      const { walkers, wait } = waterShift(level, 'a', false), posts = walkers.filter((w) => w.talk).map((w) => w.stops[0]!).filter((s) => !s.y);
      expect(posts.length).toBeGreaterThan(1);
      for (const post of posts) for (const way of wait!.ways) expect(Math.abs(post.z - way)).toBeGreaterThan(PERSONAL);
    }
  });
  it('gives each tool to one person only', () => {
    for (const level of levels) for (const tool of ['feed valve', 'rake', 'lance'])
      expect(waterShift(level, 'a', false).walkers.filter((w) => w.stops.some((s) => s.uses === tool)), tool).toHaveLength(1);
  });
  it('keeps everybody on the walkway in a stretch of their own, and only one of them on the stair', () => {
    for (const level of levels) {
      const up = waterShift(level, 'a', false).walkers.filter((w) => w.stops.some((s) => s.y)), spans = up.filter((w) => !w.talk).map((w) => w.stops.filter((s) => s.y).map((s) => s.x)).map((xs) => [Math.min(...xs), Math.max(...xs)] as const);
      const pair = up.filter((w) => w.talk).map((w) => w.stops[0]!.x);
      if (pair.length) spans.push([Math.min(...pair), Math.max(...pair)]);
      spans.sort((a, b) => a[0] - b[0]);
      spans.forEach(([a, b], i) => { expect(a).toBeGreaterThan(WALK.from + 0.4); expect(b).toBeLessThanOrEqual(WALK.to); if (i) expect(a - spans[i - 1]![1]).toBeGreaterThan(PERSONAL); });
      expect(up.filter((w) => w.stops.some((s) => !s.y))).toHaveLength(1);
      expect(up.filter((w) => w.stairs)).toHaveLength(1);
      for (const w of up) for (const s of w.stops) if (s.y) { expect(s.z).toBeLessThan(WALK.near - 0.3); expect(s.z).toBeGreaterThan(WALK.far + 0.3); }
      // Nobody can stop in the middle of a step.
      const { stops } = up.find((w) => w.stairs)!;
      stops.forEach((s, i) => { const next = stops[(i + 1) % stops.length]!; if ((s.y ?? 0) !== (next.y ?? 0)) expect([s.exact, next.exact]).toEqual([true, true]); });
    }
  });
  it('adds people with the level, on rounds longer than half a minute', () => {
    const teams = levels.map((level) => waterShift(level, 'a', false).walkers);
    expect(teams[1]!.length - teams[0]!.length).toBeGreaterThanOrEqual(6);
    expect(teams[2]!.length - teams[1]!.length).toBeGreaterThanOrEqual(6);
    for (const w of teams[2]!) if (w.stops.length > 1) expect(new Round(w.stops, w.pace ?? PACE).lap).toBeGreaterThan(40);
  });
  it('sets the sample case down where it takes it next', () => {
    for (const { stops } of waterShift(1, 'a', false).walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
    }
  });
  it('lights the way from beside the pump desk', () => { expect(Math.abs(SERVICE.lamp.x - DESK.x)).toBeLessThan(1.5); });
});
