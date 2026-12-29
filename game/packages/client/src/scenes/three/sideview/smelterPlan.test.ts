/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
import { roomCrewSize } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import type { SmelterJob } from '../../../interior/smelter';
import { Round, WALK } from './rounds';
import { smelterShift, tugWay } from './smelterCrew';
import {
  BAY, bayAt, BENCH, BURNER, CAST, CHARGE, DECK, DESK, DUTY, FEEDS, FURNACE, furnaceRadius, gateOf, GLAZED, heatAt, HOIST, KNOCK, LADLE, ladleAt, LAUNDER, launderY, lineClock,
  linesAt, lipAt, MOULD, mouldsAt, RACK, racksAt, SKIP_LAP, skipAt, smelterRoom, STANDS, TROUBLE, TUG, TUNDISH, WING,
} from './smelterPlan';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, jobs = ['steel_l', 'steel_h', 'burn'] as const satisfies readonly SmelterJob[];
const times = (lap: number, step = 0.02) => Array.from({ length: Math.round(lap / step) + 1 }, (_, i) => i * step);

describe('the smelter in metres', () => {
  it('adds a casting line and a tier of racks at each level, and never makes a machine bigger', () => {
    for (const level of levels) {
      expect(linesAt(level)).toHaveLength(level);
      expect(racksAt(level)).toHaveLength(level + 1);
      expect(smelterRoom(level).length - smelterRoom(1).length).toBeCloseTo((level - 1) * WING);
      expect([smelterRoom(level).height, smelterRoom(level).depth]).toEqual([smelterRoom(1).height, smelterRoom(1).depth]);
      const inBay = (l: number) => racksAt(l).map((r) => [+(r.x - bayAt(l)).toFixed(3), r.y]);
      if (level > 1) { expect(linesAt(level).slice(0, -1)).toEqual(linesAt(level - 1)); expect(inBay(level).slice(0, -1)).toEqual(inBay(level - 1)); }
      const gate = gateOf(level);
      expect(gate.x + gate.width / 2).toBeLessThan(smelterRoom(level).length);
      expect(bayAt(level) + BAY).toBeCloseTo(smelterRoom(level).length);
    }
  });
  it('puts the furnace in the middle of the first picture, with what goes in, the burner and the place of every trouble', () => {
    for (const level of levels) for (const [w, h] of [[1440, 780], [1152, 610]] as const) {
      const view = new SideView(smelterRoom(level), 14.6, 14.6);
      view.resize(w, h);
      const { half } = view.shot(), a = view.x - half, b = view.x + half;
      expect(Math.abs(FURNACE.x - view.x)).toBeLessThan(half * 0.35);
      for (const x of [FURNACE.x - 2.3, FURNACE.x + 2.3, TROUBLE.x + TROUBLE.hx, BURNER.from, DESK.x]) { expect(x, `${x} at ${w}`).toBeGreaterThan(a); expect(x, `${x} at ${w}`).toBeLessThan(b); }
      if (w === 1440) expect(FEEDS[0].x).toBeGreaterThan(a);
    }
    // On a screen that shows less than ten metres the furnace and the trouble are still there.
    const narrow = new SideView(smelterRoom(1), 14.6, 18.6);
    narrow.resize(601, 330);
    const s = narrow.shot();
    expect(TROUBLE.x - TROUBLE.hx).toBeLessThan(narrow.x + s.half);
    expect(FURNACE.x).toBeGreaterThan(narrow.x - s.half);
    expect(GLAZED.x + GLAZED.width / 2).toBeLessThan(FURNACE.x - 2.3);
  });
});

describe('the hoist', () => {
  it('is filled at the foot, tipped at the top, and goes round without a jump', () => {
    let last = skipAt(0);
    for (const t of times(SKIP_LAP * 2)) {
      const s = skipAt(t);
      expect(Math.hypot(s.x - last.x, s.y - last.y)).toBeLessThan(0.05);
      if (s.tip > 0) expect(s.way).toBe(1);
      if (s.fills) expect(s.way).toBe(0);
      if (s.falls) expect(s.tip).toBeGreaterThan(0.3);
      if (s.bell > 0) expect(s.load).toBeLessThan(0.02);
      last = s;
    }
    expect(skipAt(HOIST.fill).load).toBe(1);
  });
  it('passes clear of the furnace and of the box that fills it, and lets everything fall inside the throat', () => {
    const half = HOIST.side / 2;
    for (const t of times(SKIP_LAP)) {
      const { x, y, tip } = skipAt(t), r = tip > 0 ? half * Math.SQRT2 : half;
      for (let h = Math.max(0, y - r); h <= y + r; h += 0.1) expect(x + (tip > 0 ? Math.sqrt(Math.max(0, r * r - (h - y) ** 2)) : r), `at ${y.toFixed(2)}`).toBeLessThan(FURNACE.x - (h > FURNACE.hopper.rim ? 0 : furnaceRadius(h)) - 0.004);
      expect(x - half).toBeGreaterThan(CHARGE.to + 0.02);
    }
    // The edge over which it slides, at the end of the tip.
    const a = HOIST.tip, edge = { x: HOIST.high.x + half * Math.sin(a) + half * Math.cos(a), y: HOIST.high.y + half * Math.cos(a) - half * Math.sin(a) };
    expect(edge.x).toBeGreaterThan(FURNACE.x - FURNACE.throat);
    expect(edge.y).toBeGreaterThan(FURNACE.hopper.rim);
  });
});

describe('molten metal', () => {
  it('runs downwards from the furnace to the last spout, over every ladle', () => {
    for (const level of levels) {
      const at = linesAt(level);
      expect(launderY(LAUNDER.bend, level)).toBeLessThan(LAUNDER.y);
      at.forEach((x, i) => { if (i) expect(launderY(x, level)).toBeLessThan(launderY(at[i - 1]!, level)); expect(launderY(x, level)).toBeGreaterThan(LAUNDER.spout.y); });
      expect(LAUNDER.spout.y).toBeGreaterThan(LADLE.y + LADLE.rim + 0.1);
    }
  });
  it('never falls on nothing: a ladle, a tundish or a mould is under each stream', () => {
    let pours = 0, fills = 0;
    for (const level of levels) for (const [i] of linesAt(level).entries()) for (const t of times(CAST * 2)) {
      const c = lineClock(t, i, level), l = ladleAt(c), lip = lipAt(l);
      if (l.fills) { fills++; expect(l.way).toBe(0); expect(l.tilt).toBe(0); }
      if (l.pours) {
        pours++;
        expect(l.way).toBe(1);
        expect(lip.x).toBeGreaterThan(TUNDISH.from + 0.1);
        expect(lip.x).toBeLessThan(TUNDISH.to - 0.3);
        expect(lip.y).toBeGreaterThan(TUNDISH.rim);
        // A mould stands under the tundish, and stays there.
        expect(mouldsAt(c) % 1).toBeCloseTo(0, 6);
      }
      if (l.tilt > 0) expect(l.way).toBe(1);
    }
    expect(Math.min(pours, fills)).toBeGreaterThan(500);
    const under = LADLE.way + 0.9;
    expect(Math.abs(MOULD.first - under)).toBeLessThan(MOULD.pitch / 2);
  });
  it('goes round without a jump: what is poured is what was filled', () => {
    let last = ladleAt(0), step = mouldsAt(0);
    for (const t of times(CAST * 2)) {
      const l = ladleAt(t), n = mouldsAt(t);
      expect(Math.abs(l.x - last.x)).toBeLessThan(0.05);
      expect(Math.abs(l.tilt - last.tilt)).toBeLessThan(0.03);
      expect(Math.abs(l.level - last.level)).toBeLessThan(0.02);
      expect(n - step).toBeGreaterThanOrEqual(0);
      expect(n - step).toBeLessThan(0.03);
      last = l; step = n;
    }
    expect(mouldsAt(CAST) - mouldsAt(0)).toBeCloseTo(1);
  });
  it('is white in the first mould and cold before the last one ends inside the closed box', () => {
    const places = Array.from({ length: MOULD.shown }, (_, i) => heatAt(i));
    expect(places[0]).toBe(1);
    places.slice(1).forEach((h, i) => expect(h).toBeLessThan(places[i]!));
    expect(places.at(-1)).toBe(0);
    expect(MOULD.first + MOULD.pitch * (MOULD.shown - 1)).toBeGreaterThan(KNOCK.from);
  });
});

describe('the shift of the smelter', () => {
  const team = (level: number, job: SmelterJob = 'steel_l') => smelterShift(level, 'a', job);
  const all = levels.flatMap((level) => jobs.map((job) => [level, job] as const));
  it.each(all)('level %i, %s: has a job for everybody at full crew, and its own habits in each building', (level, job) => {
    const { shift } = team(level, job);
    expect(shift.walkers.length + shift.drivers.length).toBe(roomCrewSize(6, level));
    expect(team(level, job)).toEqual(team(level, job));
    expect(shift.walkers).not.toEqual(smelterShift(level, 'b', job).shift.walkers);
    for (const { stops, pace } of shift.walkers) expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
  });
  it('charges, watches, taps, casts, moves and minds the desk while it makes steel', () => {
    const { shift, tools } = team(1), deeds = shift.walkers.slice(0, 5).flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'hose', 'valve', 'read']) expect(deeds, deed).toContain(deed);
    expect(tools.map((t) => t.id).sort()).toEqual(['charge', 'lance', 'pour-24']);
    expect(team(3).tools).toHaveLength(5);
    for (const level of levels) for (const t of team(level).tools) expect(team(level).shift.walkers.filter((w) => w.stops.some((s) => s.uses === t.id)), t.id).toHaveLength(1);
    expect(shift.drivers).toHaveLength(1);
  });
  it('casts nothing while a stock burns: no lance, no pouring wheel, no tug, and people at the burner', () => {
    for (const level of levels) {
      const { shift, tools } = team(level, 'burn');
      expect(tools.map((t) => t.id)).toEqual(['charge']);
      expect(shift.drivers).toHaveLength(0);
      expect(shift.walkers.slice(0, 2).some((w) => w.stops.every((s) => Math.abs(s.x - BURNER.window.x) < 1))).toBe(true);
      expect(shift.walkers.every((w) => w.stops.every((s) => (s.y ?? 0) === 0))).toBe(true);
    }
  });
  it.each(all)('level %i, %s: nobody stands under a load, in the way of a ladle or on the lane of the tug', (level, job) => {
    const lanes = [
      { a: HOIST.low.x - 0.6, b: FURNACE.x + 2.95, from: -13.2, to: -8.9 },
      ...linesAt(level).map((x) => ({ a: x - 0.75, b: x + KNOCK.to, from: -13, to: -10 + LADLE.side + 0.1 })),
      { a: bayAt(level) + TUG.x - 1.2, b: bayAt(level) + TUG.x + 1.2, from: -40, to: TUG.z + 0.85 + 0.4 },
    ];
    for (const { stops, gather } of team(level, job).shift.walkers) for (const list of [stops, gather!]) list.forEach((s, i) => {
      const e = list[(i + 1) % list.length]!;
      for (let k = 0; k <= 1; k += 0.05) { const x = s.x + (e.x - s.x) * k, z = s.z + (e.z - s.z) * k; for (const l of lanes) if ((s.y ?? 0) === 0) expect(x > l.a && x < l.b && z > l.from && z < l.to, `${x.toFixed(1)} ${z.toFixed(1)}`).toBe(false); }
      if (s.y) { expect(s.x).toBeGreaterThan(DECK.from + 0.3); expect(s.x).toBeLessThan(DECK.to - 0.3); expect(s.z).toBeLessThan(DECK.near - 0.2); }
    });
  });
  it.each(all)('level %i, %s: each of them has a place of their own under a lamp, reached from where the round begins', (level, job) => {
    const lamps = [DUTY.hall, ...linesAt(level).map((x) => ({ x: x + DUTY.line.x, z: DUTY.line.z }))];
    const places = team(level, job).shift.walkers.map((w) => {
      const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
      expect([from.x, from.y ?? 0, from.z]).toEqual([start!.x, start!.y ?? 0, start!.z]);
      expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
      expect(start!.carry).toBeFalsy();
      expect(Math.min(...(end.y ? [DUTY.deck] : lamps).map((l) => Math.hypot(end.x - l.x, end.z - l.z)))).toBeLessThan(6.6);
      return end;
    });
    places.forEach((a, i) => places.slice(i + 1).forEach((b) => { if ((a.y ?? 0) === (b.y ?? 0)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.x} ${b.x}`).toBeGreaterThan(1.9 * PERSONAL); }));
  });
  it.each(all)('level %i, %s: the ways of two people never come close', (level, job) => {
    const walk = (list: readonly { x: number; z: number; y?: number }[], closed: boolean) => list.flatMap((s, i) => { const e = list[(i + 1) % list.length]!; return !closed && i === list.length - 1 ? [] : Array.from({ length: 12 }, (_, k) => ({ x: s.x + ((e.x - s.x) * k) / 11, z: s.z + ((e.z - s.z) * k) / 11, y: s.y ?? 0 })); });
    const ways = team(level, job).shift.walkers.map((w) => [...walk(w.stops, true), ...walk(w.gather!, false)]);
    ways.forEach((a, i) => ways.slice(i + 1).forEach((b, k) => {
      const near = Math.min(...a.map((p) => Math.min(...b.map((q) => (Math.abs(p.y - q.y) < 0.1 ? Math.hypot(p.x - q.x, p.z - q.z) : 9)))));
      expect(near, `${i} and ${i + 1 + k}: ${near.toFixed(2)} m`).toBeGreaterThan(0.68);
    }));
  });
  it('drives the bundle out through the gate, backs in empty, and reaches the shed with a whole tug', () => {
    for (const level of levels) {
      const way = tugWay(level), gate = gateOf(level), D = smelterRoom(level).depth;
      expect(way.tags).toEqual(['load', 'go', 'unload', 'go']);
      expect(way.end.z).toBeCloseTo(TUG.z);
      expect(way.pose(2).z).toBeLessThan(-D - 3);
      expect(Math.abs(way.pose(0).x - gate.x)).toBeLessThan(gate.width / 2 - 1);
      expect(TUG.z - 2.5).toBeGreaterThan(-D);
    }
  });
  it('carries the sample from stand to stand and leaves room at the bench', () => {
    const carrier = team(1).shift.walkers.find((w) => w.stops.some((s) => s.load))!, held = carrier.stops.filter((s) => s.load);
    held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
    expect(new Set(held.map((s) => s.load![0]))).toEqual(new Set(STANDS.map((s) => linesAt(1)[0]! + s)));
    expect(BENCH.x + 1).toBeLessThan(linesAt(1)[0]! + 1);
    expect(RACK.half * 2).toBeLessThan(TUG.x - 1.75);
  });
});
