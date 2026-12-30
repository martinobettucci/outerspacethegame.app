/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import { CHASSIS_COST, OVERHAUL_COST } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { COUCH_JOBS } from '../../../interior/workshop';
import { openRoom } from './roomCheck';
import { rooms } from './rooms';
import { Round, WALK } from './rounds';
import { sampleWorkshop } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';
import { workshopPlace } from './workshop';
import { workshopShift } from './workshopCrew';
import {
  ARM, bars, bayEnd, BENCH, benchAt, benchesAt, BINS, boxOf, careAt, CARRY, CONSOLE, COUCH, couchesAt, CRANE, CRANE_LAP, craneAt, deskAt, gateOf, glassOf, HOME, jointsOf, lampsAt, lapOf, MOVED,
  PIECES, PLATE, ROUND, shelved, shownOf, tailOf, TOOL_ARM, troubleAt, workshopRoom,
} from './workshopPlan';

const levels = [1, 2, 3] as const, HERTZ = 50;

describe('the workshop in metres', () => {
  it('has one couch more at each level, and keeps where they were those it had', () => {
    expect(levels.map((l) => couchesAt(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3]) expect(couchesAt(l).slice(0, l - 1)).toEqual(couchesAt(l - 1));
    expect(levels.map((l) => benchesAt(l).length)).toEqual([0, 2, 3]);
  });
  it('grows in length and height, with stocks, couches, desk, benches and gate in this order', () => {
    levels.slice(1).forEach((l) => { expect(workshopRoom(l).length).toBeGreaterThan(workshopRoom(l - 1).length + 5); expect(workshopRoom(l).height).toBeGreaterThan(workshopRoom(l - 1).height); });
    for (const l of levels) {
      const order = [bars.at(-1)!.x, shelved[0]!.x, ...couchesAt(l), deskAt(l).x, ...benchesAt(l), gateOf(l).x, workshopRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      const g = glassOf(l), door = gateOf(l);
      expect(g.x + g.width / 2).toBeLessThan(door.x - door.width / 2 - 1);
    }
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows a couch, the desk with its lamps and the sign of a state on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = workshopPlace(level), view = new SideView(room, start, narrow), site = troubleAt(level), couch = couchesAt(level).at(-1)!;
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[couch - COUCH.half, COUCH.z], [couch + COUCH.half, COUCH.z], [site.x - site.hx, site.z], [site.x + site.hx, site.z], [deskAt(level).x + 1.1, deskAt(level).z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('the work on a body at rest', () => {
  it('lays plates and boards in the shares of the cost', () => {
    const count = (list: readonly number[], good: string) => list.filter((i) => PIECES[i]!.good === good).length;
    expect(count(MOVED.build, 'steel') / count(MOVED.build, 'silicon')).toBeCloseTo(CHASSIS_COST.steel_l! / CHASSIS_COST.silicon!);
    expect(count(MOVED.overhaul, 'steel') / count(MOVED.overhaul, 'silicon')).toBeCloseTo(OVERHAUL_COST.steel_l! / OVERHAUL_COST.silicon!);
    for (const job of ['build', 'apart'] as const) expect([...MOVED[job]].sort()).toEqual(PIECES.map((_, i) => i));
  });
  // The heights of the plan are those of the real person: each piece lies on the body, and none in it.
  it('lays every piece on the body as it really lies', () => {
    const scene = openRoom(rooms.workshop.build, sampleWorkshop(1, 1));
    scene.root.updateMatrixWorld(true);
    const hold = scene.root.children.find((o) => o.name === 'Sleeper')!, x = couchesAt(1)[0]!, ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), gaps: string[] = [];
    /** Highest point of the body under a rectangle. */
    const top = (cx: number, cz: number) => {
      let high = 0;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { ray.set(new T.Vector3(x + cx + (i / 8) * PLATE.length, 3, COUCH.z + cz + (j / 8) * PLATE.width), down); high = Math.max(high, ray.intersectObject(hold, true)[0]?.point.y ?? 0); }
      return high;
    };
    for (const piece of PIECES) { const gap = piece.y - top(piece.x, piece.z); if (gap < -0.006 || gap > 0.012) gaps.push(`${piece.x} ${piece.z}: ${(piece.y - gap).toFixed(3)}, not ${piece.y}`); }
    expect(gaps).toEqual([]);
  });
  it.each(COUCH_JOBS)('%s: goes slowly, without a jump, and ends each lap where the next one begins', (job) => {
    const lap = lapOf(job), all = Array.from({ length: Math.ceil(lap * HERTZ) + 1 }, (_, i) => careAt(job, i / HERTZ));
    all.slice(1).forEach((b, i) => { const a = all[i]!; expect(Math.hypot(...b.tip.map((v, k) => v - a.tip[k]!)) * HERTZ).toBeLessThan(1.6); expect(Math.abs(b.hood - a.hood) * HERTZ).toBeLessThan(0.8); });
    expect(careAt(job, lap - 1e-6).tip.map((v) => +v.toFixed(3))).toEqual(HOME);
    // What changes without a hand changes under the closed hood.
    all.slice(1).forEach((b, i) => b.pieces.forEach((s, k) => { const was = all[i]!.pieces[k]!; if (s !== was && s !== 'held' && was !== 'held') expect(b.hood).toBe(1); }));
  });
  it.each(COUCH_JOBS)('%s: takes and lays each piece where it lies, and moves sideways only above everything', (job) => {
    const lap = lapOf(job), taken = new Set<number>();
    let was = careAt(job, 0);
    for (let t = 1 / HERTZ; t < lap; t += 1 / HERTZ) {
      const now = careAt(job, t);
      if (Math.hypot(now.tip[0] - was.tip[0], now.tip[2] - was.tip[2]) > 1e-6) expect(now.tip[1]).toBeCloseTo(CARRY);
      now.pieces.forEach((s, i) => {
        if (s === was.pieces[i] || now.hood === 1) return;
        const box = boxOf(PIECES[i]!), piece = PIECES[i]!, fromBox = job === 'apart' ? s !== 'held' : s === 'held', at = fromBox ? box : [piece.x, piece.y + PLATE.thick, COUCH.z + piece.z];
        taken.add(i);
        expect(Math.hypot(...now.tip.map((v, k) => v - at[k]!)), `${i} ${s} at ${t.toFixed(1)}`).toBeLessThan(0.02);
      });
      was = now;
    }
    expect([...taken].sort()).toEqual([...MOVED[job]].sort());
  });
  it('never stretches a bar, on the couch as on the bench', () => {
    const far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!)), tips = COUCH_JOBS.flatMap((job) => Array.from({ length: 200 }, (_, i) => careAt(job, (i / 200) * lapOf(job)).tip));
    for (const tip of tips) { const j = jointsOf(ARM, tip); expect(far(j.shoulder, j.elbow)).toBeCloseTo(ARM.upper); expect(far(j.elbow, j.wrist)).toBeCloseTo(ARM.fore); }
    for (const high of [1.19, 1.85]) for (let t = 0; t < ROUND.lap; t += 0.2) { const b = benchAt(t), j = jointsOf(TOOL_ARM, [b.x, BENCH.top + high + ROUND.gap, BENCH.z + b.z]); expect(far(j.elbow, j.wrist)).toBeCloseTo(TOOL_ARM.fore); }
  });
  it('keeps the sorted boxes and the console off the couch', () => {
    expect(BINS.z + BINS.depth / 2).toBeLessThan(COUCH.z - COUCH.deep - 0.1);
    expect(CONSOLE.z - CONSOLE.depth / 2).toBeGreaterThan(COUCH.z + COUCH.deep);
  });
});

describe('the crane behind the benches', () => {
  it('moves along its beam only with its hook up, and ends where it begins', () => {
    const all = Array.from({ length: CRANE_LAP * HERTZ + 1 }, (_, i) => craneAt(i / HERTZ));
    all.slice(1).forEach((b, i) => { const a = all[i]!; if (Math.abs(b.x - a.x) > 1e-6) expect(b.drop).toBeLessThan(1e-3); expect(Math.abs(b.x - a.x) * HERTZ).toBeLessThan(1.7); if (a.full !== b.full) expect(b.drop).toBeGreaterThan(0.99); });
    expect(all.at(-1)!.x).toBeCloseTo(all[0]!.x);
    expect(Math.min(...all.map((c) => c.x))).toBeGreaterThan(CRANE.from);
    expect(Math.max(...all.map((c) => c.x))).toBeLessThan(CRANE.to);
  });
});

describe('what the racks hold', () => {
  it('keeps one thing on show as long as something is left, and never more than its places', () => {
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 15))).toEqual([0, 1, 8, 15, 15]);
    for (const all of [bars, shelved]) expect(new Set(all.map((p) => `${p.x.toFixed(2)} ${p.y}`)).size).toBe(all.length);
  });
});

describe('the shift of the workshop', () => {
  const team = (level: number, seed = 'a', pace = 1) => workshopShift(level, seed, sampleWorkshop(level, pace).workshop!).walkers;
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) expect(team(level).length).toBeGreaterThanOrEqual(crewShown(sampleWorkshop(level, 1).crew, level));
    expect(team(2)).toEqual(team(2));
    expect(team(2)).not.toEqual(team(2, 'b'));
  });
  it('shows in the first six somebody beside the body, at the desk, with a case and at the shelves', () => {
    for (const level of levels) {
      const first = team(level).slice(0, 6), deeds = first.flatMap((w) => w.stops.map((s) => s.deed)), beside = (w: (typeof first)[number]) => w.stops.some((s) => s.touch && Math.abs(s.x - couchesAt(level)[0]!) < 1.3);
      for (const deed of ['work', 'lift', 'drop', 'read']) expect(deeds, deed).toContain(deed);
      expect(first.filter(beside)).toHaveLength(2);
      expect(first.some((w) => w.stops.some((s) => s.touch && Math.abs(s.x - deskAt(level).x) < 0.6))).toBe(true);
    }
  });
  it('never puts a tool in a hand beside a body: both hands lie flat on the console', () => {
    for (const level of levels) for (const w of team(level)) for (const s of w.stops) if (s.deed === 'work') { expect(s.touch).toMatchObject({ flat: true }); expect(s.uses).toBeUndefined(); }
  });
  it('gives everybody a place of their own under a lamp of their lane, reached from where the round begins', () => {
    for (const level of levels) {
      const { front, back } = lampsAt(level), places = team(level).map((w) => {
        const from = w.gather![0]!, end = w.gather!.at(-1)!, start = w.stops[0]!, rear = start.z < -10;
        expect([from.x, from.z]).toEqual([start.x, start.z]);
        expect(start.uses ?? start.touch ?? start.load).toBeUndefined();
        expect(Math.min(...(rear ? [back] : front).map((l) => Math.abs(end.x - l.x)))).toBeLessThan(6.5);
        return end;
      });
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * PERSONAL)));
    }
  });
  it('sets a case down where it is taken next, on rounds of at least half a minute', () => {
    for (const { stops, pace } of team(3)) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
  it('leaves the desk, the gate and the tail their own places', () => {
    for (const level of levels) { expect(deskAt(level).x - 1.15).toBeGreaterThan(bayEnd(level)); expect(gateOf(level).x - gateOf(level).width / 2).toBeGreaterThan(tailOf(level)); }
  });
});
