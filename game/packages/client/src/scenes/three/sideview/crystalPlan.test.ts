/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { cuts } from '../architecture/factoryCycles';
import { crystalShift } from './crystalCrew';
import {
  ageOf, ARMS, armAt, armsOf, baysOf, beamAt, BED, breakOf, crystalRoom, DUTY, dutyAt, FALL, FLOCK, flockOf, gateOf, HELD, hex, JOIN, laidIn, LAP, leanOf, lifeOf, LINK, MOUND, pieceAt,
  ROLLS, rollsAt, SIZES, SORTER, SPIRES, spiresOf, strokeAt, TROUBLE, WASHER, WING, type ArmPose,
} from './crystalPlan';
import type { V3 } from './kit';
import { Round, WALK } from './rounds';
import { sampleExtractor } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, caps = CRYSTAL_RESOURCES.map((r) => cuts[r].cap), lefts = [1, 0.7, 0.4, 0.1, 0.01];
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Shortest distance between two segments, by small steps: enough for bars a metre long. */
const apart = (a: V3, b: V3, c: V3, d: V3) => {
  let best = Infinity;
  const at = (p: V3, q: V3, u: number): V3 => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) best = Math.min(best, far(at(a, b, i / 12), at(c, d, j / 12)));
  return best;
};
const bars = (p: ArmPose): [V3, V3, number][] => [[p.shoulder, p.elbow, 0.13], [p.elbow, p.wrist, 0.11], [p.wrist, p.mouth, 0.09]];
/** The axis of a spire, from the rock to the end of its point. */
const spireLine = (i: number, left: number, cap: number): [V3, V3] => { const s = SPIRES[i]!, [bx, by, bz] = breakOf(s, left, cap), [lx, lz] = leanOf(s), h = s.tall * cap; return [[BED.x + s.x, MOUND.top, BED.z + s.z], [bx + lx * h, by + h, bz + lz * h]]; };

describe('the extractor in metres', () => {
  it('adds spires, an arm and a bay at each level, and moves nothing of what it had', () => {
    expect(levels.map((l) => spiresOf(l).length)).toEqual([5, 9, 12]);
    expect(levels.map((l) => armsOf(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3]) {
      expect(spiresOf(l).slice(0, spiresOf(l - 1).length)).toEqual(spiresOf(l - 1));
      expect(armsOf(l).slice(0, l - 1)).toEqual(armsOf(l - 1));
      expect(baysOf(l).slice(0, l - 1)).toEqual(baysOf(l - 1));
      expect(crystalRoom(l).length - crystalRoom(l - 1).length).toBeCloseTo(WING);
      expect(crystalRoom(l).height).toBe(crystalRoom(1).height);
    }
    for (const l of levels) { expect(gateOf(l).x - gateOf(l).width / 2).toBeGreaterThan(baysOf(l).at(-1)! + WING - 0.1); expect(SORTER.to).toBeLessThan(JOIN); }
  });
  it('keeps every spire in the rock and clear of the others, whatever is left', () => {
    for (const cap of caps) for (const left of lefts) SPIRES.forEach((a, i) => {
      expect(Math.hypot(a.x, a.z) + a.r * 1.08).toBeLessThan(MOUND.r - 0.1);
      const [p, q] = spireLine(i, left, cap);
      SPIRES.slice(i + 1).forEach((b, k) => { const [c, d] = spireLine(i + 1 + k, left, cap); expect(apart(p, q, c, d), `${i} ${i + 1 + k}`).toBeGreaterThan((a.r + b.r) * 1.1); });
    });
  });
  it('puts the corners of the bed along the room', () => {
    expect(hex(3, 0)).toBeCloseTo(3);
    expect(hex(3, Math.PI)).toBeCloseTo(3);
    expect(hex(3, Math.PI / 6)).toBeCloseTo(3 * Math.cos(Math.PI / 6));
    expect(hex(BED.inner, Math.PI / 6)).toBeGreaterThan(MOUND.r + 2 * BED.shake);
  });
});

describe('an arm', () => {
  it('has bars of one length whatever the height of its spire, and ends its beam on the face of the crystal', () => {
    for (const arm of ARMS) for (const cap of caps) for (const left of lefts) for (const turn of [0, arm.aside / 2, arm.aside]) {
      const p = armAt(arm, left, cap, turn);
      expect(far(p.shoulder, p.elbow)).toBeCloseTo(LINK.upper);
      expect(far(p.elbow, p.wrist)).toBeCloseTo(LINK.fore);
      expect(far(p.wrist, p.mouth)).toBeCloseTo(LINK.head);
      expect(far(p.mouth, p.face)).toBeCloseTo(LINK.gap);
      if (turn) continue;
      const s = SPIRES[arm.spire]!, [x, y, z] = breakOf(s, left, cap);
      expect(Math.hypot(p.face[0] - x, p.face[2] - z)).toBeCloseTo(s.r * 1.1);
      expect(Math.abs(p.face[1] - y)).toBeLessThan(0.2);
    }
  });
  it('touches no spire, no other arm and not the bed, from its line to where it stands aside', () => {
    for (const cap of caps) for (const left of lefts) for (let k = 0; k <= 1; k += 0.25) {
      const poses = ARMS.map((a) => armAt(a, left, cap, a.aside * k));
      poses.forEach((p, n) => {
        for (const [a, b, r] of bars(p)) {
          expect(Math.min(a[1], b[1]) - r).toBeGreaterThan(BED.deck + 0.4);
          SPIRES.forEach((s, i) => { const [c, d] = spireLine(i, left, cap); expect(apart(a, b, c, d), `arm ${n}, spire ${i}, left ${left}, turn ${k}`).toBeGreaterThan(r + s.r * 1.08 + 0.02); });
          poses.slice(n + 1).forEach((q) => { for (const [c, d, o] of bars(q)) expect(apart(a, b, c, d), `arms, turn ${k}`).toBeGreaterThan(r + o + 0.05); });
        }
      });
    }
  });
  it('lets its beam cross nothing on its way, and nowhere near the crew', () => {
    for (const cap of caps) for (const left of lefts) ARMS.forEach((arm, n) => {
      const { mouth, face } = armAt(arm, left, cap);
      SPIRES.forEach((s, i) => { if (i === arm.spire) return; const [c, d] = spireLine(i, left, cap); expect(apart(mouth, face, c, d), `beam ${n}, spire ${i}`).toBeGreaterThan(s.r * 1.08 + 0.04); });
      for (const p of [mouth, face]) { expect(Math.hypot(p[0] - BED.x, p[2] - BED.z)).toBeLessThan(BED.outer); expect(p[2]).toBeLessThan(-6); }
    });
  });
  it('opens its beam once in a stroke, only on its line, and closes it before it leaves', () => {
    let was = 0, opens = 0;
    for (let t = 0; t <= LAP; t += 0.01) {
      const beam = beamAt(t);
      if (beam > 0) expect(strokeAt(t)).toBeGreaterThan(0.999);
      if (was === 0 && beam > 0) opens++;
      was = beam;
    }
    expect(opens).toBe(1);
    expect([strokeAt(0), strokeAt(LAP), beamAt(0), beamAt(LAP)]).toEqual([0, 0, 0, 0]);
    // Even three arms together open less than twice a second.
    expect(ARMS.length / LAP).toBeLessThan(2);
  });
});

describe('a piece', () => {
  const path = (n: number, size: number, step = 1 / 60) => { const from = breakOf(SPIRES[ARMS[n]!.spire]!, 0.7, 0.4), out = []; for (let t = 0; t < lifeOf(ARMS[n]!, size); t += step) out.push(pieceAt(ARMS[n]!, size, t, from)); return out; };
  it('goes from its spire to the closed drawer of its size, without a jump, and is clean when it leaves the washer', () => {
    for (const n of [0, 1, 2]) for (const size of [0, 1, 2]) {
      const way = path(n, size), end = way.at(-1)!;
      way.forEach((p, i) => { expect(p.shown).toBe(true); if (i) { const q = way[i - 1]!, v = far([p.x, p.y, p.z], [q.x, q.y, q.z]) * 60; expect(v, `arm ${n}, size ${size}, step ${i}`).toBeLessThan(p.falls || q.falls ? 9 : 2.2); } });
      expect(end.x).toBe(SIZES[size]!.gap);
      expect(end.y).toBeLessThan(ROLLS.top - 0.3);
      for (const p of way) { if (p.x < WASHER.from) expect(p.washed).toBe(0); if (p.x > WASHER.to) expect(p.washed).toBe(1); }
      expect(pieceAt(ARMS[n]!, size, lifeOf(ARMS[n]!, size), [0, 0, 0]).shown).toBe(false);
      expect(pieceAt(ARMS[n]!, size, -0.01, [0, 0, 0]).shown).toBe(false);
    }
  });
  it('falls clear of every spire and rides between the rims of the bed', () => {
    for (const cap of caps) for (const left of lefts) ARMS.forEach((arm, n) => SIZES.forEach(({ r, long }, size) => {
      const from = breakOf(SPIRES[arm.spire]!, left, cap);
      for (let t = 0; t < lifeOf(arm, size); t += 0.05) {
        const p = pieceAt(arm, size, t, from), at: V3 = [p.x, p.y, p.z];
        if (t < FALL) SPIRES.forEach((s, i) => { const [a, b] = spireLine(i, left, cap); expect(apart(at, at, a, b), `arm ${n}, spire ${i}, ${t.toFixed(2)} s, left ${left}`).toBeGreaterThan(s.r + (i === arm.spire ? r * 0.8 : r)); });
        else if (p.y > BED.deck && p.x < BED.x + BED.ride - 0.05) { const d = Math.hypot(p.x - BED.x, p.z - BED.z), a = Math.atan2(p.z - BED.z, p.x - BED.x); expect(d - long / 2).toBeGreaterThan(hex(BED.inner, a)); expect(d + long / 2).toBeLessThan(hex(BED.outer, a)); }
      }
    }));
  });
  it('falls as a stone does, and never floats down from a full deposit', () => {
    for (const arm of ARMS) { const h = breakOf(SPIRES[arm.spire]!, 1, 0.3)[1] - BED.deck; expect(FALL).toBeLessThan(1.4 * Math.sqrt((2 * h) / 9.81)); }
  });
  it('is stopped by no gap that is not its own', () => {
    for (const [i, s] of SIZES.entries()) { expect(s.wide).toBeGreaterThan(2.16 * s.r); if (i) expect(SIZES[i - 1]!.wide).toBeLessThan(2.25 * s.r); expect(s.long).toBeLessThan(2 * ROLLS.half - 0.2); }
    const rolls = rollsAt();
    for (const x of rolls) for (const s of SIZES) expect(Math.abs(x - s.gap)).toBeGreaterThan(s.wide / 2);
    expect(rolls.length).toBeGreaterThan(50);
  });
  it('never catches up with another, at any level', () => {
    for (const level of levels) {
      const flock = flockOf(level), from = armsOf(level).map((a) => breakOf(SPIRES[a.spire]!, 0.7, 0.4));
      expect(flock).toHaveLength(3 * level * FLOCK);
      let most = 0;
      for (let clock = 0; clock < FLOCK * LAP; clock += 0.1) {
        const all = flock.map((f) => ({ ...pieceAt(ARMS[f.arm]!, f.size, ageOf(clock, f, level), from[f.arm]!), r: SIZES[f.size]!.long / 2 })).filter((p) => p.shown);
        most = Math.max(most, all.length);
        all.forEach((p, i) => all.slice(i + 1).forEach((q) => expect(far([p.x, p.y, p.z], [q.x, q.y, q.z]), `level ${level}, ${clock.toFixed(1)} s`).toBeGreaterThan(p.r + q.r)));
      }
      expect(most).toBeGreaterThan(2 * level);
    }
  });
});

describe('what is stored', () => {
  it('fills the racks with the share of the store, and never shows an empty rack over a stock', () => {
    expect([0, 0.001, 0.5, 1].map(laidIn)).toEqual([0, 1, HELD / 2, HELD]);
  });
});

describe('the shift of the extractor', () => {
  const team = (level: number) => crystalShift(level, 'a');
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) expect(team(level).shift.walkers).toHaveLength(crewShown(sampleExtractor(level, 1).crew, level));
    expect(team(2).shift.walkers).toEqual(team(2).shift.walkers);
    expect(team(2).shift.walkers).not.toEqual(crystalShift(2, 'b').shift.walkers);
    const first = team(1).shift.walkers.slice(0, 6).flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'hose', 'valve', 'read']) expect(first, deed).toContain(deed);
  });
  it('gives every arm one person to aim it, behind a visor of their own', () => {
    for (const level of levels) {
      const { tools, shift } = team(level);
      expect(tools.filter((t) => t.kind === 'sight')).toHaveLength(level);
      for (const t of tools) expect(shift.walkers.filter((w) => w.stops.some((s) => s.uses === t.id)), t.id).toHaveLength(1);
    }
  });
  it('keeps everybody off the bed and out of the reach of every beam', () => {
    for (const level of levels) for (const w of team(level).shift.walkers) for (const s of [...w.stops, ...w.gather!]) expect(Math.hypot(s.x - BED.x, s.z - BED.z)).toBeGreaterThan(BED.outer + 0.5);
  });
  it('gives each of them a place of their own under a lamp, reached from where the round begins, across nobody', () => {
    for (const level of levels) {
      const walkers = team(level).shift.walkers, ends = walkers.map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.z]).toEqual([start!.x, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(start!.carry).toBeFalsy();
        expect(Math.min(...dutyAt(level).map((x) => Math.hypot(end.x - x, end.z - DUTY.z)))).toBeLessThan(8);
        return end;
      });
      ends.forEach((a, i) => ends.slice(i + 1).forEach((b, k) => expect(Math.hypot(a.x - b.x, a.z - b.z), `${i} ${i + 1 + k}`).toBeGreaterThan(2 * PERSONAL)));
      // Nobody has rules of the way here: the ways of two people never come near each other.
      const legs = walkers.map((w) => [w.stops, w.gather!].flatMap((all, g) => all.flatMap((a, i) => (g && i === all.length - 1 ? [] : [[a, all[(i + 1) % all.length]!] as const]))));
      legs.forEach((mine, i) => legs.slice(i + 1).forEach((other, k) => { for (const [a, b] of mine) for (const [c, d] of other) expect(apart([a.x, 0, a.z], [b.x, 0, b.z], [c.x, 0, c.z], [d.x, 0, d.z]), `${i} and ${i + 1 + k} of level ${level}`).toBeGreaterThan(PERSONAL); }));
    }
  });
  it('sets a case down where it is taken next, on rounds longer than half a minute', () => {
    for (const { stops, pace } of team(3).shift.walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
});

describe('the sign of a state', () => {
  it.each([[1440, 780], [1152, 640], [1920, 860], [915, 330]] as const)('stands in the first view of %i by %i', (w, h) => {
    for (const level of levels) {
      const view = new SideView(crystalRoom(level), 10.6, 9.6);
      view.resize(w, h);
      const s = view.shot(), near = (s.distance - TROUBLE.z) / s.distance;
      for (const x of [TROUBLE.x - TROUBLE.hx, TROUBLE.x + TROUBLE.hx]) expect(Math.abs(x - s.x)).toBeLessThan(s.half * near);
      for (const y of [0.3, 1.2]) expect(Math.abs(y - s.eye)).toBeLessThan((s.tall / 2) * near + Math.abs(s.middle - s.eye));
    }
  });
});
