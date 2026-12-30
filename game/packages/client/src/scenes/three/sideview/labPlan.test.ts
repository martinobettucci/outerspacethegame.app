/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { labPlace } from './lab';
import { labShift } from './labCrew';
import {
  batchAt, bayAt, BELT, BENCH, CONTROL, CORE, DOSER, endOf, gateOf, glassOf, headAt, HOOP, hoopAt, JARS, jarred, labRoom, lampsAt, LAP, linesOf, NOZZLE, packAt, placeAt, RACK, REACTOR, reactorAt, shelved, shownOf,
  TABLE, TANK, TEMPO, TRAY, trayAt, TROUBLE, TUBE, tubeAt, turnAt, wheelsAt,
} from './labPlan';
import { Round, WALK } from './rounds';
import { sampleLab } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;

describe('the lab in metres', () => {
  it('adds a line and a window at each level, and keeps where they were those it had', () => {
    for (const l of levels) expect(linesOf(l)).toHaveLength(l);
    for (const l of [2, 3]) { expect(glassOf(l).slice(0, l - 1)).toEqual(glassOf(l - 1)); expect(wheelsAt(l).slice(0, l)).toEqual(wheelsAt(l - 1)); expect(labRoom(l).length).toBeCloseTo(labRoom(l - 1).length + 7.6); expect(labRoom(l).height).toBeGreaterThan(labRoom(l - 1).height); }
    const decks = linesOf(3).map((i) => reactorAt(i).deck);
    expect([...decks].sort((a, b) => a - b)).toEqual(decks);
    for (const l of levels) for (const i of linesOf(l)) expect(headAt(i) + 1).toBeLessThan(labRoom(l).height - 1.5);
  });
  it('sets the machines in the order that the matter follows', () => {
    for (const l of levels) {
      const e = endOf(l), lines = linesOf(l).flatMap((i) => [bayAt(i) + DOSER.cup, reactorAt(i).x, bayAt(i) + TABLE.dx]), order = [TANK.x, JARS.x, CORE.x, ...lines, e + CONTROL.dx, e + BELT.dx, e + RACK.dx, e + BENCH.dx, gateOf(l).x];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the jars, the first reactor and the sign of a state on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = labPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[JARS.x, JARS.z], [reactorAt(0).x + REACTOR.radius, REACTOR.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('one clock for the cup, the reactor, the table and the trays', () => {
  const all = Array.from({ length: LAP * 200 + 1 }, (_, i) => ({ t: i / 200, ...batchAt(i / 200) }));
  it('goes slowly, without a jump, and ends each lap where the next one begins', () => {
    const metres = { cup: headAt(2) - DOSER.low, head: NOZZLE.up - NOZZLE.down, press: 0.42, level: 1.72, dose: 0.13 } as const;
    for (const key of ['cup', 'head', 'press', 'level', 'dose'] as const) {
      expect(all.at(-1)![key]).toBeCloseTo(all[0]![key]);
      all.slice(1).forEach((b, i) => expect(Math.abs(b[key] - all[i]![key]) * metres[key] * 200 * TEMPO, key).toBeLessThan(2));
    }
    expect(batchAt(-1)).toEqual({ ...batchAt(LAP - 1), laps: -1 });
  });
  it('weighs only while the cup is on its balance, and empties it only in the closed head', () => {
    let was = all[0]!;
    for (const b of all) {
      if (b.dose > was.dose) expect(b.cup).toBe(0);
      if (b.dose < was.dose) expect(b.cup).toBe(1);
      if (b.weighs) expect(b.cup).toBe(0);
      was = b;
    }
    expect(Math.max(...all.map((b) => b.dose))).toBe(1);
  });
  it('turns the table one way only, one place a lap, with every head away from the packs', () => {
    for (let t = 0; t < 40; t += 0.05) expect(turnAt(t + 0.05)).toBeGreaterThanOrEqual(turnAt(t) - 1e-9);
    expect(turnAt(LAP * 3) - turnAt(LAP * 2)).toBeCloseTo((Math.PI * 2) / TABLE.places);
    for (const b of all) if (b.step > 0 && b.step < 1) expect([b.head, b.press, b.fill === 0 || b.fill === 1]).toEqual([0, 0, true]);
  });
  it('fills a pack under the head alone, then closes it under the press, and changes it only at the back', () => {
    const seen = Array.from({ length: LAP * TABLE.places * 20 }, (_, i) => packAt(0, i / 20));
    seen.slice(1).forEach((b, i) => {
      const a = seen[i]!;
      if (b.charge > a.charge) expect(b.at).toBeCloseTo(TABLE.fill);
      if (b.sealed && !a.sealed) expect(b.at).toBeCloseTo(TABLE.press);
      if (b.charge < a.charge || (a.sealed && !b.sealed)) expect(placeAt(b.at).z).toBeLessThan(-0.6);
      if (b.sealed) expect(b.charge).toBe(1);
    });
    // A lap later each pack is where the next one was, as full and as closed.
    for (let i = 0; i < TABLE.places; i++) { const a = packAt(i, 2 * LAP - 1e-6), b = packAt(i, 2 * LAP); expect(b.charge).toBe(a.charge); expect(b.sealed).toBe(a.sealed); expect(placeAt(b.at).x).toBeCloseTo(placeAt(a.at).x, 4); }
  });
  it('hands each tray over to the next place without a jump, inside its two hoods at both ends', () => {
    for (const l of levels) {
      for (let i = 0; i + 1 < BELT.trays; i++) expect(trayAt(i, l, LAP - 1e-6)).toBeCloseTo(trayAt(i + 1, l, LAP));
      expect(trayAt(0, l, 0) - TRAY.width / 2).toBeGreaterThan(endOf(l) + 4.1);
      expect(trayAt(BELT.trays - 1, l, LAP - 1e-6) + TRAY.width / 2).toBeLessThan(endOf(l) + 8.9);
    }
  });
  it('sends one capsule a lap from each housing, and none ever meets another', () => {
    for (const l of levels) for (let t = 0; t < LAP; t += 0.05) {
      const there = linesOf(l).flatMap((i) => tubeAt(i, l, t) ?? []);
      for (const x of there) expect(x).toBeLessThanOrEqual(endOf(l) + TUBE.end);
      there.slice(1).forEach((x, i) => expect(x - there[i]!).toBeGreaterThan(1));
    }
    expect(tubeAt(0, 3, LAP - 0.01)).toBeNull();
  });
  it('takes the hoop along the article and back, clear of the ends of its rails', () => {
    for (let t = 0; t <= HOOP; t += 0.01) { expect(Math.abs(hoopAt(t))).toBeLessThanOrEqual(BENCH.reach + 1e-9); expect(Math.abs(hoopAt(t + 0.01) - hoopAt(t)) * 100).toBeLessThan(0.8); }
    expect(hoopAt(HOOP)).toBeCloseTo(hoopAt(0));
  });
});

describe('what the racks hold', () => {
  it('keeps one thing on show as long as something is left, and never more than its places', () => {
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 12))).toEqual([0, 1, 6, 12, 12]);
    for (const all of [shelved, jarred]) expect(new Set(all.map((p) => `${p.x.toFixed(2)} ${p.y} ${p.z}`)).size).toBe(all.length);
  });
});

describe('the shift of the lab', () => {
  const team = (level: number, making = false, seed = 'a') => labShift(level, seed, making);
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const making of [false, true]) expect(team(level, making).walkers.length).toBeGreaterThanOrEqual(crewShown(sampleLab(level, 1).crew, level));
    expect(team(2).walkers).toEqual(team(2).walkers);
    expect(team(2).walkers).not.toEqual(team(2, false, 'b').walkers);
  });
  it('comes to a wheel from straight behind it: a body that still turns would have its arms across its chest', () => {
    for (const level of levels) for (const { stops } of team(level).walkers) stops.forEach((stop, i) => {
      if (stop.deed !== 'valve') return;
      for (const other of [stops[i - 2]!, stops[i - 1]!, stops[i + 1]!, stops[(i + 2) % stops.length]!]) {
        expect(other.x, `level ${level}, stop ${i}`).toBeCloseTo(stop.x, 5);
        expect(other.z, `level ${level}, stop ${i}`).toBeCloseTo(stop.z + 0.42, 5);
      }
    });
  });
  it('shows the jobs of a lab in the first six: weighing, reading a result, loading, and a reactor', () => {
    const first = team(1, true).walkers.slice(0, 6), near = (x: number, z: number) => first.some((w) => w.stops.some((s) => s.touch && Math.abs(s.x - x) < 1 && Math.abs(s.z - z) < 1));
    for (const deed of ['work', 'lift', 'drop', 'read']) expect(first.flatMap((w) => w.stops.map((s) => s.deed)), deed).toContain(deed);
    expect(near(bayAt(0) + 1.1, DOSER.ledge + 0.4)).toBe(true);
    expect(near(endOf(1) + CONTROL.dx, CONTROL.z + 0.8)).toBe(true);
  });
  it('gives each wheel to one person', () => {
    for (const level of levels) for (const i of wheelsAt(level).keys()) expect(team(level).walkers.filter((w) => w.stops.some((s) => s.uses === 'line ' + i)), String(i)).toHaveLength(1);
  });
  it('gives everybody a place of their own under a lamp of their aisle, reached from where the round begins', () => {
    for (const level of levels) for (const making of [false, true]) {
      const { front, back } = lampsAt(level), { walkers } = team(level, making), places = walkers.filter((w) => w.gather).map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.z]).toEqual([start!.x, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(Math.min(...(end.z > -6 ? front : back).map((l) => Math.hypot(end.x - l.x, end.z - l.z)))).toBeLessThan(8);
        return end;
      });
      expect(walkers.length - places.length).toBe(making ? 1 : 0);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * PERSONAL)));
    }
  });
  it('never sends anybody past the place where another one of the same aisle waits', () => {
    for (const level of levels) {
      const ways = team(level).walkers.map((w) => ({ back: w.stops[0]!.z < -7, from: w.stops[0]!.x, to: w.gather!.at(-1)!.x }));
      ways.forEach((a, i) => ways.forEach((b, j) => { if (i !== j && a.back === b.back) expect(b.to > Math.min(a.from, a.to) - 0.3 && b.to < Math.max(a.from, a.to) + 0.3, `${a.from} to ${a.to} meets ${b.to}`).toBe(false); }));
    }
  });
  it('sets a case down where it is taken next, on rounds of at least half a minute', () => {
    for (const { stops, pace } of team(3).walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
});
