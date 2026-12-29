/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { refineryShift, type WheelId } from './refineryCrew';
import {
  batchAt, BATH, BELT, BENCH, bulbsAt, CELL, CELL_TOP, COLUMN_A, COLUMN_B, CUP, DECK, deckEnd, endOf, gateOf, HEADS, LAP, lampsAt, LOADER, refineryRoom, seats, shelved, shownOf,
  stationsAt, STORE, TEMPO, TOOL, toolAt, TRAY, trayAt, traysOn, TROUBLE,
} from './refineryPlan';
import { Round, WALK } from './rounds';
import { refineryPlace } from './refinery';
import { sampleRefinery } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;

describe('the refinery in metres', () => {
  it('has one bulb more at each level, and keeps where they were those it had', () => {
    expect(levels.map((l) => bulbsAt(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3]) expect(bulbsAt(l).slice(0, l - 1)).toEqual(bulbsAt(l - 1));
    for (const l of levels) { expect(bulbsAt(l).at(-1)!).toBeLessThan(stationsAt(l).fill - 1); expect(deckEnd(l)).toBeGreaterThan(bulbsAt(l).at(-1)!); }
  });
  it('grows in length and height, with the same line at its end', () => {
    levels.slice(1).forEach((l) => { expect(refineryRoom(l).length).toBeGreaterThan(refineryRoom(l - 1).length + 7); expect(refineryRoom(l).height).toBeGreaterThan(refineryRoom(l - 1).height); });
    for (const l of levels) for (const key of ['fill', 'seal', 'test', 'racker'] as const) expect(stationsAt(l)[key] - endOf(l)).toBeCloseTo(stationsAt(1)[key] - endOf(1));
  });
  it('sets the stations in the order the matter follows, and the trays stop under each of them', () => {
    for (const l of levels) {
      const s = stationsAt(l), order = [LOADER.x, BATH.x, COLUMN_A.x, bulbsAt(l)[0]!, COLUMN_B.x, s.fill, s.seal, s.test, s.racker, endOf(l) + STORE.dx, endOf(l) + BENCH.dx, gateOf(l).x];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      for (const x of [s.fill, s.seal, s.test, s.racker]) expect(((x - BELT.first) / BELT.pitch) % 1, String(x)).toBeCloseTo(0);
      expect(BELT.first + traysOn(l) * BELT.pitch).toBeCloseTo(s.racker);
    }
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the columns, the first bulb and the sign of a state on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = refineryPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[COLUMN_A.x - 0.95, COLUMN_A.z], [COLUMN_B.x + 0.8, COLUMN_B.z], [bulbsAt(1)[0]!, -8.45], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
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
    expect(first.some((w) => Math.abs(w.stops[1]!.x - endOf(1) - BENCH.dx) < 1)).toBe(true);
  });
  it('gives each wheel to one person', () => {
    for (const level of levels) { const { shift, wheels } = team(level); expect(wheels).toHaveLength(level > 1 ? 3 : 2); for (const id of wheels as WheelId[]) expect(shift.walkers.filter((w) => w.stops.some((s) => s.uses === id)), id).toHaveLength(1); }
  });
  it('gives everybody a place of their own under a lamp of their floor, reached from where the round begins', () => {
    for (const level of levels) for (const making of [false, true]) {
      const lamps = Object.entries(lampsAt(level)).map(([name, l]) => ({ ...l, floor: name === 'deck' || name === 'wing' ? DECK.y : 0 }));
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
