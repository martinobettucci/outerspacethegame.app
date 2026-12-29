/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 */
import { BASIC_RESOURCES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { mineShift } from './mineCrew';
import { blocksOf, COLUMNS, looks, lookOf, ROWS, VEIN } from './mineLooks';
import {
  BELT, blocksLeft, CAGE, CLEAR, DUTY, FACE, FACES, galleriesOf, HEAD, LIFT_BELT, mineRoom, onBelt, onLift, POCKET, SHAFT, SKIP, skipAt, STOREY, storesAt, surfaceOf, TROUBLE,
} from './minePlan';
import { Round, WALK } from './rounds';
import { sampleMine } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;

describe('the mine in metres', () => {
  it('digs one gallery under the others at each level, and never makes a machine bigger', () => {
    for (const level of levels) {
      const floors = galleriesOf(level);
      expect(floors).toHaveLength(level);
      expect(floors.at(-1)).toBe(0);
      expect(floors[0]).toBeCloseTo(surfaceOf(level) - STOREY);
      floors.slice(1).forEach((y, i) => expect(floors[i]! - y).toBeCloseTo(STOREY));
      expect(mineRoom(level).height).toBeGreaterThan(surfaceOf(level) + HEAD.top);
      expect(mineRoom(level).length).toBe(mineRoom(1).length);
    }
  });
  it('adds a store at each level and keeps those it had; a generic mine has one for each of its twelve goods', () => {
    expect(levels.map((l) => storesAt(l, 1).length)).toEqual([2, 3, 4]);
    for (const l of [2, 3]) expect(storesAt(l, 1).slice(0, l)).toEqual(storesAt(l - 1, 1));
    const twelve = storesAt(3, 12);
    expect(twelve).toHaveLength(12);
    twelve.forEach((a, i) => twelve.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= a.width || Math.abs(a.y - b.y) >= a.height).toBe(true)));
  });
  it('keeps people and freight apart in the shaft', () => {
    expect(CAGE.z - CAGE.deep).toBeGreaterThan(SHAFT.split);
    expect(SKIP.z + SKIP.deep).toBeLessThan(SHAFT.split);
    expect(CAGE.x - CAGE.half).toBeGreaterThan(SHAFT.from);
    expect(CLEAR).toBeGreaterThan(CAGE.high);
  });
});

describe('the sign of a state', () => {
  // A phone held sideways shows the hall, and of the gallery under it what stands higher than two metres: the work lamps.
  it.each([[1440, 780, 0.2], [1152, 640, 0.2], [1920, 860, 0.2], [915, 330, 2.1]] as const)('stands in the first view of %i by %i, in the hall and in the first gallery', (w, h, seen) => {
    for (const level of levels) {
      const view = new SideView(mineRoom(level), 12, 7.6, surfaceOf(level));
      view.resize(w, h);
      const s = view.shot(), near = (s.distance - TROUBLE.z) / s.distance;
      for (const x of [TROUBLE.x - TROUBLE.hx, TROUBLE.x + TROUBLE.hx]) expect(Math.abs(x - s.x)).toBeLessThan(s.half * near);
      for (const y of [surfaceOf(level) + 0.2, surfaceOf(level) + 1, galleriesOf(level)[0]! + seen]) expect(Math.abs(y - s.eye)).toBeLessThan((s.tall / 2) * near);
    }
  });
});

describe('one clock for the skip and the belts', () => {
  it.each(levels)('level %i: serves every gallery in turn, slowly, without a jump, and is filled and emptied at rest', (level) => {
    const floors = galleriesOf(level), top = surfaceOf(level) + SKIP.dock, filled = new Set<number>();
    let was = skipAt(0, level), speed = 0, tips = 0;
    for (let i = 1; i < 60 * 200; i++) {
      const now = skipAt(i / 60, level), v = (now.y - was.y) * 60;
      expect(Math.abs(v)).toBeLessThan(1.4);
      expect(Math.abs(v - speed) * 60).toBeLessThan(2);
      expect(now.y).toBeGreaterThanOrEqual(SKIP.rests - 1e-9);
      expect(now.y).toBeLessThanOrEqual(top + 1e-9);
      if (now.load > 0) { expect(now.y).toBeCloseTo(floors[now.gallery]! + SKIP.rests); filled.add(now.gallery); }
      if (now.tip > 0) { expect(now.y).toBeCloseTo(top); if (!was.tip) tips++; }
      was = now; speed = v;
    }
    expect(filled.size).toBe(level);
    expect(tips).toBeGreaterThan(3);
  });
  it('carries the rock from under a face into the closed pocket, and from the crusher along the stores', () => {
    expect(onBelt(0).x).toBeGreaterThan(FACES[2] + 1.2);
    expect(onBelt(0).x).toBeLessThan(BELT.from);
    expect(onBelt(1).x).toBeGreaterThan(POCKET.from);
    expect(onBelt(1).x).toBeLessThan(POCKET.to);
    const end = 26;
    let last = onLift(0, end);
    expect(last.x).toBe(LIFT_BELT.from.x);
    for (let u = 0.01; u <= 1; u += 0.01) { const now = onLift(u, end); expect(now.x).toBeGreaterThan(last.x); expect(now.y).toBeGreaterThanOrEqual(last.y); last = now; }
    expect(onLift(1, end).x).toBeCloseTo(end);
    expect(onLift(1, end).y).toBeCloseTo(LIFT_BELT.y + 0.07);
  });
});

describe('the faces', () => {
  it('knows the look of every resource that leaves the ground, each different', () => {
    expect(Object.keys(looks).sort()).toEqual([...BASIC_RESOURCES].sort());
    expect(new Set(BASIC_RESOURCES.map((r) => `${lookOf(r).stone} ${lookOf(r).vein}`)).size).toBe(BASIC_RESOURCES.length);
  });
  it('shrinks towards its heart, never empties before the deposit, and is bare once it is dry', () => {
    const all = COLUMNS * ROWS, counts = [1, 0.8, 0.5, 0.2, 0.001, 0].map((left) => blocksLeft(left, all));
    expect(counts).toEqual([all, 26, 16, 6, 1, 0]);
    const places = blocksOf('deposit', 0.1);
    expect(places).toHaveLength(all);
    const far = (from: number, to: number) => places.slice(from, to).reduce((n, m) => n + Math.abs(m.elements[12]!), 0) / (to - from);
    expect(far(0, 8)).toBeLessThan(far(24, 32) - 0.5);
    for (const m of places) { expect(Math.abs(m.elements[12]!)).toBeLessThan(FACE.width / 2); expect(m.elements[13]).toBeGreaterThan(FACE.low); expect(m.elements[13]).toBeLessThan(FACE.high); }
    expect(blocksOf('trace', 0.1)).toHaveLength(VEIN);
    expect(blocksOf('none', 0.1)).toHaveLength(0);
  });
});

describe('the shift of the mine', () => {
  const team = (level: number, well = false) => mineShift(level, 'a', well, 1);
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) expect(team(level).shift.walkers).toHaveLength(crewShown(sampleMine(level, 1).crew, level));
    expect(team(2).shift.walkers).toEqual(team(2).shift.walkers);
    expect(team(2).shift.walkers).not.toEqual(mineShift(2, 'b', false, 1).shift.walkers);
    const first = team(1).shift.walkers.slice(0, 6).flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'hose', 'valve', 'read']) expect(first, deed).toContain(deed);
  });
  it('gives every face one worker with a tool of their own: a drill at a seam, a wheel at a well', () => {
    for (const level of levels) for (const well of [false, true]) {
      const { tools, shift } = team(level, well);
      expect(tools.filter((t) => t.id !== 'gate')).toHaveLength(3 * level);
      expect(tools.filter((t) => t.id !== 'gate').every((t) => t.kind === (well ? 'valve' : 'drill'))).toBe(true);
      for (const t of tools) expect(shift.walkers.filter((w) => w.stops.some((s) => s.uses === t.id)), t.id).toHaveLength(1);
    }
  });
  it('sends one person down in the cage and brings them back, and leaves everybody else on their floor', () => {
    for (const level of levels) {
      const { shift, rider } = team(level);
      shift.walkers.forEach((w, i) => {
        const floors = new Set(w.stops.map((s) => s.y));
        expect(floors.size, String(i)).toBe(i === rider ? 2 : 1);
        expect(!!w.lift).toBe(i === rider);
      });
      expect(new Set(shift.walkers[rider]!.stops.map((s) => s.y))).toEqual(new Set([surfaceOf(level), 0]));
    }
  });
  it('gives each of them a place of their own under the lamp of their floor, reached from where the round begins', () => {
    for (const level of levels) for (const well of [false, true]) {
      const S = surfaceOf(level), places = team(level, well).shift.walkers.map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.y, from.z]).toEqual([start!.x, start!.y, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(w.stops[0]!.carry).toBeFalsy();
        const lamp = end.y === S ? DUTY.hall : DUTY.gallery;
        expect(Math.hypot(end.x - lamp.x, end.z - lamp.z)).toBeLessThan(8);
        return end;
      });
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => { if (a.y === b.y) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2 * PERSONAL); }));
    }
  });
  it('sets the case of samples down where it is taken next, on rounds longer than half a minute', () => {
    for (const { stops, pace } of team(3).shift.walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
});
