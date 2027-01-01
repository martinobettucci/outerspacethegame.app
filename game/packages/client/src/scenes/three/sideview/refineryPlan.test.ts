/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { refineryShift, type WheelId } from './refineryCrew';
import {
  batchAt, BATH, BELT, BENCH, BENCH_X, BULB, bulbsAt, CELL, CELL_TOP, COLUMN_A, COLUMN_B, CUP, DECK, FILL_LINE, FLARE, HEADS, LAP, lampsAt, levelBoard, LOADER, refineryRoom, seats, shelved, shownOf,
  roofOver, stationsAt, STORE, TEMPO, TOOL, toolAt, TRAY, trayAt, traysOn, TROUBLE,
} from './refineryPlan';
import { Round, type Stop, WALK } from './rounds';
import { PERSON } from './people';
import { refineryPlace } from './refinery';
import { sampleRefinery } from './sampleRoom';
import { PERSONAL, Traffic } from './traffic';
import { screens } from './refineryCheck';
import { SideView } from './view';

const levels = [1, 2, 3] as const;

describe('the refinery in metres', () => {
  it('has one bulb more at each level, and keeps where they were those it had', () => {
    expect(levels.map((l) => bulbsAt(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3]) expect(bulbsAt(l).slice(0, l - 1)).toEqual(bulbsAt(l - 1));
    for (const l of levels) {
      expect(bulbsAt(l)[0]! - BULB.radius).toBeGreaterThan(FILL_LINE + STORE.dx + STORE.width / 2);
      expect(levelBoard(l).x).toBeGreaterThan(bulbsAt(l).at(-1)! + BULB.radius);
    }
  });
  it('adds just the tank pitch to the apron and keeps the same working line', () => {
    levels.slice(1).forEach((l) => expect(refineryRoom(l).length - refineryRoom(l - 1).length).toBeCloseTo(BULB.pitch));
    for (const l of levels) expect(stationsAt(l)).toEqual(stationsAt(1));
  });
  it('sets the stations in the order the matter follows, and the trays stop under each of them', () => {
    for (const l of levels) {
      const s = stationsAt(l), order = [BENCH_X, LOADER.x, BATH.x, COLUMN_A.x, s.fill, s.seal, COLUMN_B.x, s.test, s.racker, FILL_LINE + STORE.dx, ...bulbsAt(l), levelBoard(l).x];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      for (const x of [s.fill, s.seal, s.test, s.racker]) expect(((x - BELT.first) / BELT.pitch) % 1, String(x)).toBeCloseTo(0);
      expect(BELT.first + traysOn(l) * BELT.pitch).toBeCloseTo(s.racker);
    }
  });
});

describe('the first view, the climb and the wide view', () => {
  it.each(screens)('shows both drums, the bath, the heads and the barrier clear of the panel on %i by %i', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = refineryPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const project = (x: number, y: number, z: number) => {
        const s = view.shot(), k = s.distance / (s.distance - z);
        return { x: w / 2 + (x - s.x) * k * h / s.tall, y: h / 2 - (s.eye + (y - s.eye) * k - s.middle) * h / s.tall };
      };
      for (const edge of [-1, 1]) for (const [x, y, z] of [
        [COLUMN_A.x + edge * COLUMN_A.radius, 2.2, COLUMN_A.z], [COLUMN_B.x + edge * COLUMN_B.radius, 2.2, COLUMN_B.z],
        [BATH.x + edge * BATH.width / 2, BATH.level, BATH.z + BATH.depth / 2],
        [stationsAt(level).fill + edge * 0.6, HEADS.down, BELT.z], [TROUBLE.x + edge * TROUBLE.hx, 0.85, TROUBLE.z + TROUBLE.hz],
      ] as const) {
        const at = project(x, y, z);
        expect(at.x, 'left ' + x).toBeGreaterThan(10);
        expect(at.x, 'right ' + x).toBeLessThan(w - aside - 10);
        expect(at.y).toBeGreaterThan(0);
        expect(at.y).toBeLessThan(h);
      }
      const tips = [[COLUMN_A.x, COLUMN_A.header + 0.29, COLUMN_A.z], [COLUMN_B.x, COLUMN_B.header + 0.29, COLUMN_B.z]];
      if (level > 2) tips.push([FLARE.x, FLARE.crown, FLARE.z], [COLUMN_A.x, COLUMN_A.beacon + 0.17, COLUMN_A.z], [COLUMN_B.x, COLUMN_B.beacon + 0.17, COLUMN_B.z]);
      // The visit goes to the top, clears the keys beside the flare and comes down one step to show the galleries.
      for (let i = 0; i < 4; i++) view.key('ArrowUp');
      if (level === 3) view.key('ArrowRight');
      view.key('ArrowDown');
      for (const [x, y, z] of tips) {
        const tip = project(x!, y!, z!);
        expect(tip.x).toBeGreaterThan(15);
        expect(tip.x).toBeLessThan(w - aside - 15);
        expect(tip.y).toBeGreaterThan(92);
        expect(tip.y).toBeLessThan(h);
      }
      for (const [x, y, z] of tips) {
        view.home(); view.x = x!; view.settle();
        for (let i = 0; i < 4; i++) view.key('ArrowUp');
        const crown = project(x!, y!, z!);
        expect(crown.y, 'climb ' + y).toBeGreaterThan(92);
        expect(crown.y).toBeLessThan(h);
        expect(crown.x).toBeLessThan(w - aside);
        view.near(view.min);
        expect(project(x!, y!, z!).y, 'wide ' + y).toBeGreaterThan(62);
      }
    }
  });
});

describe('one clock for the cup, the trays and the heads', () => {
  const all = Array.from({ length: LAP * 200 + 1 }, (_, i) => ({ t: i / 200, ...batchAt(i / 200) }));
  it('goes slowly, without a jump, and ends each lap where the next one begins', () => {
    for (const key of ['x', 'y', 'head', 'press', 'test'] as const) {
      expect(all.at(-1)![key]).toBeCloseTo(all[0]![key]);
      all.slice(1).forEach((b, i) => expect(Math.abs(b[key] - all[i]![key]) * 200 * TEMPO, key).toBeLessThan(2.7));
    }
    expect(batchAt(-1)).toEqual(batchAt(LAP - 1));
  });
  it('moves the cup sideways only when it hangs over every rim', () => {
    for (const b of all) if (Math.abs(b.x - LOADER.x) > 0.02 && Math.abs(b.x - BATH.x) > 0.02) expect(b.y).toBeGreaterThan(BATH.rim + 0.05);
    expect(CUP.up).toBeGreaterThan(LOADER.rim);
  });
  it('dissolves the crystal under the liquor, and brings the cup back empty', () => {
    // Out of the hopper it is whole, over the bath it is whole, and it shrinks only while it is dipped.
    for (const b of all) if (b.size > 0 && b.size < 1) expect(b.x < LOADER.x + 0.01 ? b.y < LOADER.rim : b.y < BATH.level).toBe(true);
    expect(batchAt(4).size).toBe(1);
    expect(batchAt(9.3).size).toBe(0);
    expect(batchAt(11).size).toBe(0);
  });
  it('pours only in the cells that stand under the heads', () => {
    for (const l of levels) {
      const n = traysOn(l), s = stationsAt(l);
      let filled = 0;
      for (const b of all) {
        const trays = Array.from({ length: n }, (_, i) => trayAt(i, l, b.t)), here = trays.find((t) => Math.abs(t.x - s.fill) < 0.01);
        if (b.fill > 0 && b.fill < 1) { filled++; expect(b.head).toBeGreaterThan(0.99); expect(here!.charge).toBeCloseTo(b.fill); expect(b.step).toBe(1); }
        // The trays move while every head, press and arm is away from them.
        if (b.step > 0 && b.step < 1) for (const k of ['head', 'press', 'test'] as const) expect(b[k]).toBe(0);
        for (const t of trays) { if (t.x < s.fill - 0.02) expect(t.charge).toBe(0); if (t.x > s.fill + 0.02) expect(t.charge).toBe(1); if (t.sealed) expect(t.charge).toBe(1); if (t.x > s.seal + 0.02) expect(t.sealed).toBe(true); }
      }
      expect(filled).toBeGreaterThan(300);
    }
  });
  it('hands each tray over to the next place without a jump, lap after lap', () => {
    for (let i = 0; i + 1 < traysOn(1); i++) { const a = trayAt(i, 1, LAP - 1e-6), b = trayAt(i + 1, 1, LAP); expect(a.x).toBeCloseTo(b.x); expect(a.charge).toBe(b.charge); expect(a.sealed).toBe(b.sealed); }
  });
  it('keeps the heads over the cells, two of them or four', () => {
    expect(HEADS.down).toBeGreaterThan(CELL_TOP);
    for (const n of [2, 4]) { const at = seats(n); expect(at).toHaveLength(n); expect(Math.max(...at) + CELL.radius).toBeLessThan(TRAY.width / 2); at.slice(1).forEach((x, i) => expect(x - at[i]!).toBeGreaterThan(2 * CELL.radius)); }
  });
  it('works at the bench along the article, down only', () => {
    let was = toolAt(0);
    for (let t = 0; t <= TOOL.lap; t += 0.01) { const now = toolAt(t); if (Math.abs(now.x - was.x) > 1e-6) expect(now.down).toBeGreaterThan(0.99); expect(Math.abs(now.x)).toBeLessThanOrEqual(TOOL.reach + 1e-9); was = now; }
    expect(toolAt(TOOL.lap).x).toBeCloseTo(toolAt(0).x);
  });
});

describe('what the racks hold', () => {
  it('keeps one thing on show as long as something is left, and never more than its places', () => {
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 12))).toEqual([0, 1, 6, 12, 12]);
    expect(new Set(shelved.map((p) => `${p.x.toFixed(2)} ${p.y} ${p.z}`)).size).toBe(shelved.length);
  });
});

describe('the shift of the refinery', () => {
  const team = (level: number, making = false, seed = 'a') => refineryShift(level, seed, making);
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const making of [false, true]) expect(team(level, making).shift.walkers.length).toBeGreaterThanOrEqual(crewShown(sampleRefinery(level, 1).crew, level));
    expect(team(2).shift.walkers).toEqual(team(2).shift.walkers);
    expect(team(2).shift.walkers).not.toEqual(team(2, false, 'b').shift.walkers);
  });
  it('shows the jobs of a refinery in the first six: the desk, the cases, the filling, a valve and a column', () => {
    const first = team(1, true).shift.walkers.slice(0, 6), deeds = first.flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'lift', 'drop', 'valve', 'read']) expect(deeds, deed).toContain(deed);
    expect(first.some((w) => w.stops[0]!.y === DECK.y)).toBe(true);
    expect(first.some((w) => Math.abs(w.stops[1]!.x - BENCH_X) < 1)).toBe(true);
  });
  it('shelters the bench, the filling line and every job and waiting spot at ground level', () => {
    for (const level of levels) {
      const roof = (x: number, z: number) => expect(roofOver(x, z, level) ?? 0, x + ', ' + z).toBeGreaterThan(2.6);
      for (const edge of [-1, 0, 1]) roof(BENCH_X + edge * BENCH.width / 2, BENCH.z);
      const s = stationsAt(level);
      for (let x = s.fill - 0.7; x <= s.racker + 0.7; x += 0.2) for (const edge of [-1, 1]) roof(x, BELT.z + edge * BELT.half);
      for (const making of [false, true]) for (const w of team(level, making).shift.walkers) {
        for (const p of [...w.stops, ...(w.gather ?? [])]) if (!p.y) roof(p.x, p.z);
      }
    }
  });
  it.each(levels)('level %i: everyone who leaves work reaches the duty lamp within 45 seconds', (level) => {
    for (const making of [false, true]) for (const time of [0, 7.5, 15, 22.5, 23, 31, 39, 48, 57]) {
      const { shift } = team(level, making), traffic = new Traffic(shift, shift.walkers.length);
      for (let t = 0; t < time; t += 2) traffic.tick(Math.min(2, time - t));
      traffic.rest(true);
      for (let i = 0; i < 450; i++) traffic.tick(0.1);
      for (const p of traffic.people) if (p.gather) {
        const to = p.gather.at(-1)!;
        expect(p.deed).toBe('stand');
        expect(Math.hypot(p.x - to.x, p.y - (to.y ?? 0), p.z - to.z)).toBeLessThan(0.005);
      }
    }
  }, 30_000);
  it('gives each wheel to one person', () => {
    for (const level of levels) { const { shift, wheels } = team(level); expect(wheels).toHaveLength(level > 1 ? 3 : 2); for (const id of wheels as WheelId[]) expect(shift.walkers.filter((w) => w.stops.some((s) => s.uses === id)), id).toHaveLength(1); }
  });
  it('gives everybody a place of their own under a lamp of their floor, reached from where the round begins', () => {
    for (const level of levels) for (const making of [false, true]) {
      const lamps = Object.values(lampsAt(level));
      const { walkers } = team(level, making).shift, places = walkers.filter((w) => w.gather).map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.y, from.z]).toEqual([start!.x, start!.y, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(Math.min(...lamps.filter((l) => l.floor === (end.y ?? 0)).map((l) => Math.hypot(end.x - l.x, end.z - l.z)))).toBeLessThan(8);
        return end;
      });
      // Whoever works at the bench stays there: an order does not wait for the line.
      expect(walkers.length - places.length).toBe(making ? 1 : 0);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => { if ((a.y ?? 0) === (b.y ?? 0)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * PERSONAL); }));
    }
  });
  it('keeps the paths apart regardless of where each worker starts the round', () => {
    // Each straight leg lies in this box. A round closes, the walk to the lamp ends there.
    const legs = (path: readonly Stop[]) => path.slice(1).map((b, i) => {
      const a = path[i]!, span = (x: number, y: number) => [Math.min(x, y), Math.max(x, y)] as const;
      const [bottom, top] = span(a.y ?? 0, b.y ?? 0);
      return [span(a.x, b.x), [bottom, top + PERSON], span(a.z, b.z)] as const;
    });
    for (const level of levels) for (const making of [false, true]) {
      const paths = team(level, making).shift.walkers.map(w => [...legs([...w.stops, w.stops[0]!]), ...legs(w.gather ?? [])]);
      for (const [i, path] of paths.entries()) for (let j = i + 1; j < paths.length; j++) {
        let nearest = Infinity;
        for (const a of path) for (const b of paths[j]!) {
          const gap = a.map(([lo, hi], axis) => Math.max(0, b[axis]![0] - hi, lo - b[axis]![1]));
          nearest = Math.min(nearest, Math.hypot(...gap));
        }
        expect(nearest, `level ${level}, workers ${i} and ${j}`).toBeGreaterThan(PERSONAL);
      }
    }
  });
  it('never sends anybody past the place where another one waits', () => {
    for (const level of levels) {
      const ways = team(level).shift.walkers.map((w) => ({ y: w.stops[0]!.y ?? 0, from: w.stops[0]!.x, to: w.gather!.at(-1)!.x }));
      ways.forEach((a, i) => ways.forEach((b, j) => { if (i !== j && a.y === b.y) expect(b.to > Math.min(a.from, a.to) - 0.5 && b.to < Math.max(a.from, a.to) + 0.5, `${a.from} to ${a.to} meets ${b.to}`).toBe(false); }));
    }
  });
  it('sets a case down where it is taken next, on rounds of at least half a minute', () => {
    for (const { stops, pace } of team(3).shift.walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
});
