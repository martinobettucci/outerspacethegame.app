/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import { CRYSTAL_RESOURCES } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { Atelier } from '../atelier';
import { build } from '../architecture/crystalExtractor';
import { cuts } from '../architecture/factoryCycles';
import { crystalShift } from './crystalCrew';
import {
  ageOf, ALOFT, ARMS, armAt, armsOf, baysOf, beamAt, BED, BENCH, breakOf, CABIN, CHUTE, COLUMN, COOLANT, crownOf, crystalRoom, deep, DESK, DISH, DUTY, dutyAt, FLOCK, flockOf, GALLERY, gateOf, goodsAt, HEART, HELD, hex, JOIN,
  laidIn, LAP, leanOf, lifeOf, MOUND, outside, pieceAt, POST_CORNERS, RACK, ROLLS, rollsAt, roofOver, ROOTS, rootsLit, ROSTER, sightAt, SIZES, SORTER, SPIRES, spiresOf, STAIRS, STANDS, STORE, strokeAt, tall, TOWERS, TRAY, TROUBLE, UNIT, valvePost,
  VIOLET, WASHER, WING, WRAP, type ArmPose,
} from './crystalPlan';
import { extractorPlace } from './extractor';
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
const bars = (p: ArmPose): [V3, V3, number][] => [[p.shoulder, p.elbow, 0.56], [p.elbow, p.wrist, 0.44], [p.wrist, p.mouth, 0.41]];
/** The axis of a spire, from the rock to the end of its point. */
const spireLine = (i: number, left: number, cap: number): [V3, V3] => { const s = SPIRES[i]!, [bx, by, bz] = breakOf(s, left, cap), [lx, lz] = leanOf(s), h = s.tall * cap; return [[BED.x + s.x, MOUND.top, BED.z + s.z], [bx + lx * h, by + h, bz + lz * h]]; };

/** Everything that the building of the colony is made of, as it asks for it: name of the shape, place, size. */
function model(level: number) {
  const seen: { shape: string; at: readonly number[]; size: readonly number[] }[] = [], kit = new Atelier();
  for (const shape of ['drum', 'box', 'beam', 'ball', 'lamp'] as const) {
    const real = (kit[shape] as (...a: unknown[]) => unknown).bind(kit);
    (kit as unknown as Record<string, unknown>)[shape] = (...a: unknown[]) => { seen.push({ shape, at: a[1] as number[], size: [a[2], a[3], a[4]].flat().filter((v) => typeof v === 'number') as number[] }); return real(...a); };
  }
  build(level, kit);
  return seen;
}
const close = (a: readonly number[], b: readonly number[], by = 0.35) => a.every((v, i) => Math.abs(v - b[i]!) < by);

describe('the size of the extractor, against the building of the colony', () => {
  it.each(levels)('level %i: has its spires, each at its place, as tall and as thick', (level) => {
    // A spire is a drum of six sides whose foot is 0.78 of its shoulder.
    const feet = model(level).filter((s) => s.shape === 'drum' && s.size.length >= 3 && s.at[1]! > 0.24 && Math.abs(s.size[0]! / s.size[2]! - 0.78) < 1e-6);
    expect(feet).toHaveLength(spiresOf(level).length);
    spiresOf(level).forEach((s, i) => {
      const [lx, lz] = leanOf(s), size = feet[i]!.size, long = size[1]! / 0.58 * UNIT;
      expect(s.r).toBeCloseTo(size[2]! * UNIT, 6);
      expect(Math.hypot(lx, 1, lz) * s.tall).toBeCloseTo(long, 1);
      const mid = 0.29 * s.tall;
      expect(close([BED.x + s.x + lx * mid, MOUND.top + mid, BED.z + s.z + lz * mid], [outside(feet[i]!.at[0]!), tall(feet[i]!.at[1]!), deep(feet[i]!.at[2]!)]), 'spire ' + i).toBe(true);
    });
    expect(Math.max(...spiresOf(level).map((s) => MOUND.top + s.tall))).toBeCloseTo(tall([0.6, 0.72, 0.9][level - 1]!), 5);
  });
  it.each(levels)('level %i: has its arms, posts, tanks, towers and dish, and no more', (level) => {
    const all = model(level), at = (s: { at: readonly number[] }) => [outside(s.at[0]!), deep(s.at[2]!)] as const;
    const pins = all.filter((s) => s.shape === 'ball' && s.size[0] === 0.026).map(at);
    expect(armsOf(level).map((a) => [a.x, a.z])).toHaveLength(pins.length);
    armsOf(level).forEach((a, i) => expect(close([a.x, a.z], pins[i]!, 1e-6)).toBe(true));
    const elbows = all.filter((s) => s.shape === 'ball' && s.size[0] === 0.022).map((s) => tall(s.at[1]!));
    armsOf(level).forEach((a, i) => expect(armAt(a, 1, 0.4).elbow[1]).toBeCloseTo(elbows[i]!, 6));
    const tanks = all.filter((s) => s.shape === 'drum' && s.size[0] === 0.042).map(at);
    expect(tanks).toHaveLength([1, 2, 2][level - 1]!);
    COOLANT.slice(0, tanks.length).forEach((t, i) => expect(close([t.x, t.z], tanks[i]!, 1e-6)).toBe(true));
    expect(COLUMN.r).toBeCloseTo(0.042 * UNIT);
    const roofs = all.filter((s) => s.shape === 'box' && s.size[1] === 0.02 && s.size[0] === s.size[2] && s.size[0]! > 0.1);
    expect(roofs).toHaveLength([1, 2, 2][level - 1]!);
    TOWERS.slice(0, roofs.length).forEach((t, i) => { expect(close([t.x, t.z], at(roofs[i]!), 1e-6)).toBe(true); expect(t.top).toBeCloseTo(tall(roofs[i]!.at[1]! - 0.01), 6); expect(t.wide).toBeCloseTo(roofs[i]!.size[0]! * UNIT, 6); });
    const violet = all.filter((s) => s.shape === 'lamp' && s.size[0] === 0.016 && s.size[1] === 0.03);
    expect(violet).toHaveLength(level > 2 ? POST_CORNERS.length : 0);
    violet.forEach((v) => { const [x, z] = at(v), turn = Math.atan2(z - BED.z, x - BED.x); expect(POST_CORNERS.some((c) => Math.abs(Math.sin((c - turn) / 2)) < 1e-3)).toBe(true); expect(tall(v.at[1]!)).toBeCloseTo(VIOLET.lamp, 6); });
    const dish = all.filter((s) => s.shape === 'drum' && s.size[0] === 0.012 && s.size[2] === 0.05);
    expect(dish).toHaveLength(level > 2 ? 1 : 0);
    if (dish[0]) expect([DISH.y, DISH.r]).toEqual([expect.closeTo(tall(dish[0].at[1]!)), expect.closeTo(0.05 * UNIT)]);
    // The highest thing of the model is the crown of the place. The camera climbs to it, see the last test.
    const top = Math.max(...all.filter((s) => s.shape === 'lamp' || s.shape === 'ball').map((s) => tall(s.at[1]!)), MOUND.top + Math.max(...spiresOf(level).map((s) => s.tall)));
    expect(crownOf(level)).toBeGreaterThanOrEqual(top);
  });
  it('keeps the tray in front and the cabin on the right, at their places', () => {
    const all = model(1), tray = all.find((s) => s.shape === 'box' && s.size[0] === 0.56 && s.size[1] === 0.05)!, cabin = all.find((s) => s.shape === 'box' && s.size[0] === 0.16 && s.size[1] === 0.09)!;
    expect([TRAY.from, TRAY.to]).toEqual([expect.closeTo(outside(tray.at[0]! - 0.28)), expect.closeTo(outside(tray.at[0]! + 0.28))]);
    // The rollers lie in the tray, from end to end of what works on them.
    for (const x of [ROLLS.from, ROLLS.to]) { expect(x).toBeGreaterThan(TRAY.from); expect(x).toBeLessThan(TRAY.to); }
    expect(Math.abs(ROLLS.z - deep(tray.at[2]!))).toBeLessThan(0.085 * UNIT);
    expect([CABIN.from, CABIN.to, CABIN.back, CABIN.front]).toEqual([outside(0.26), outside(0.42), deep(0.19), deep(0.37)].map((v) => expect.closeTo(v)));
    expect(Math.abs(CABIN.over - tall(cabin.at[1]! + 0.061))).toBeLessThan(0.7);
  });
  it('is far taller than a person', () => {
    for (const level of levels) expect(MOUND.top + Math.max(...spiresOf(level).map((s) => s.tall))).toBeGreaterThan(8 * 1.78);
    expect(armAt(ARMS[0]!, 1, 0.4).elbow[1]).toBeGreaterThan(6 * 1.78);
    expect(BED.deck).toBeGreaterThan(1.9 * 1.78);
  });
});

describe('the extractor in metres', () => {
  it('adds spires, an arm and a bay at each level, and moves nothing of what it had', () => {
    expect(levels.map((l) => spiresOf(l).length)).toEqual([5, 9, 12]);
    expect(levels.map((l) => armsOf(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3]) {
      expect(spiresOf(l).slice(0, spiresOf(l - 1).length)).toEqual(spiresOf(l - 1));
      expect(armsOf(l).slice(0, l - 1)).toEqual(armsOf(l - 1));
      expect(baysOf(l).slice(0, l - 1)).toEqual(baysOf(l - 1));
      expect(crystalRoom(l).length - crystalRoom(l - 1).length).toBeCloseTo(WING);
      expect(crystalRoom(l).height).toBeGreaterThan(crystalRoom(l - 1).height);
    }
    for (const l of levels) expect(gateOf(l).x - gateOf(l).width / 2).toBeGreaterThan(baysOf(l).at(-1)! + WING - 0.1);
    // From the left to the right, as the crystal goes.
    const order = [ROSTER.x, CHUTE.to[0], WASHER.from, WASHER.to, SORTER.from, SORTER.to, STAIRS.x, CABIN.from, CABIN.to, JOIN];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('keeps every spire on its rock, inside the rim that shakes', () => {
    for (const s of SPIRES) expect(Math.hypot(s.x, s.z) + s.r * 0.9).toBeLessThan(MOUND.r);
    expect(hex(BED.inner, 0)).toBeGreaterThan(MOUND.r + 2 * BED.shake);
  });
  it('turns a corner of the bed to the viewer, as the building does', () => {
    expect(hex(3, Math.PI / 2)).toBeCloseTo(3);
    expect(hex(3, 0)).toBeCloseTo(3 * Math.cos(Math.PI / 6));
  });
  it('has a stair that somebody can climb, up to the gallery at the height of the bed', () => {
    expect(STAIRS.count * STAIRS.rise).toBeCloseTo(GALLERY.y);
    expect(STAIRS.rise).toBeLessThan(0.215);
    expect(STAIRS.z - STAIRS.count * STAIRS.run).toBeCloseTo(GALLERY.front);
    expect(Math.abs(GALLERY.y - BED.deck)).toBeLessThan(0.1);
    // Clear of the bed all along.
    for (let x = GALLERY.from; x <= GALLERY.to; x += 0.1) { const dx = x - BED.x, dz = GALLERY.back - BED.z; expect(Math.hypot(dx, dz)).toBeGreaterThan(hex(BED.outer, Math.atan2(dz, dx)) + 0.2); }
  });
  it('covers whoever works with their hands, and nothing of the sky over the spires', () => {
    for (const level of levels) {
      for (const w of crystalShift(level, 'a').shift.walkers) for (const s of w.stops) if (s.touch || s.uses || s.load) expect(roofOver(s.x, s.z, level), `${s.deed} at ${s.x} ${s.z}`).toBeGreaterThan(2.3);
      const goods = goodsAt(level);
      for (const [x, z] of [[goods.x, goods.z], [DESK.x, DESK.z], [(WASHER.from + WASHER.to) / 2, ROLLS.z], ...baysOf(level).flatMap((x0) => [[x0 + BENCH.x, BENCH.z], [x0 + RACK.x, RACK.z], [x0 + WRAP.x, WRAP.z], ...STANDS.map((s) => [x0 + s.x, s.z])])] as [number, number][]) expect(roofOver(x, z, level), `${x} ${z}`).toBeGreaterThan(2.3);
      expect(roofOver(crystalRoom(level).length / 2, -0.9, level)).toBeNull();
    }
    expect(roofOver(sightAt(1).x, sightAt(1).z, 1)).toBeNull();
    expect(roofOver(valvePost.x, valvePost.z, 1)).toBeGreaterThan(2.5);
    expect(STORE.z).toBeLessThan(RACK.z);
  });
});

describe('the roots in the cut ground', () => {
  it('are lit as the deposit is full, all of them at the start and none at its end', () => {
    expect([0, 0.001, 0.5, 1].map(rootsLit)).toEqual([0, 1, Math.round(ROOTS.length / 2), ROOTS.length]);
    for (let left = 0; left < 1; left += 0.05) expect(rootsLit(left + 0.05)).toBeGreaterThanOrEqual(rootsLit(left));
  });
});

describe('an arm', () => {
  const steps = Array.from({ length: 11 }, (_, i) => i / 10);
  it('has bars of one length whatever the height of its spire, and ends its beam on the face of the crystal', () => {
    for (const arm of ARMS) {
      const first = armAt(arm, 1, 0.4);
      for (const cap of caps) for (const left of lefts) for (const turn of [0, arm.aside / 2, arm.aside]) {
        const p = armAt(arm, left, cap, turn);
        for (const [a, b] of [['shoulder', 'elbow'], ['elbow', 'wrist'], ['wrist', 'mouth']] as const) expect(far(p[a], p[b])).toBeCloseTo(far(first[a], first[b]));
        // The beam is as long as an arm of a person at the least, and never longer than the reach of the arm.
        expect(far(p.mouth, p.face)).toBeGreaterThan(0.8);
        expect(far(p.mouth, p.face)).toBeLessThan(11);
        if (turn) continue;
        const s = SPIRES[arm.spire]!, [x, y, z] = breakOf(s, left, cap);
        expect(Math.hypot(p.face[0] - x, p.face[2] - z)).toBeCloseTo(s.r * 1.1);
        expect(Math.abs(p.face[1] - y)).toBeLessThan(0.7);
      }
    }
  });
  it('never cuts the heart of the cluster, at any level', () => {
    for (const level of levels) { const tallest = spiresOf(level).reduce((n, s, i, all) => (s.tall > all[n]!.tall ? i : n), 0); expect(HEART[level - 1]).toBe(tallest); for (const a of armsOf(level)) expect(a.spire).not.toBe(tallest); }
  });
  it('cuts a spire that its level has', () => { ARMS.forEach((a, i) => expect(spiresOf(i + 1)[a.spire]).toBeDefined()); });
  it('touches no spire, no other arm, no mast and nothing on the ground over its whole sweep', () => {
    const masts: [V3, V3, number][] = [
      ...TOWERS.map((t): [V3, V3, number] => [[t.x, 0, t.z], [t.x, t.top + 3, t.z], t.wide * 0.72]), [[DISH.x, 15, DISH.z], [DISH.x, DISH.lamp, DISH.z], DISH.r * 1.5],
      ...COOLANT.map((c): [V3, V3, number] => [[c.x, 0, c.z], [c.x, 6.6, c.z], COLUMN.r + 0.2]), ...POST_CORNERS.map((c): [V3, V3, number] => { const x = BED.x + Math.cos(c) * VIOLET.r, z = BED.z + Math.sin(c) * VIOLET.r; return [[x, 0, z], [x, VIOLET.lamp + 0.6, z], 0.4]; }),
    ];
    for (const cap of caps) for (const left of lefts) for (const k of steps) {
      const poses = ARMS.map((a) => armAt(a, left, cap, a.aside * k));
      poses.forEach((p, n) => {
        for (const [i, [a, b, r]] of bars(p).entries()) {
          SPIRES.forEach((s, j) => { const [c, d] = spireLine(j, left, cap); expect(apart(a, b, c, d), `arm ${n}, spire ${j}, left ${left}, turn ${k}`).toBeGreaterThan(r + s.r * 1.08 + 0.02); });
          masts.forEach(([c, d, o], j) => expect(apart(a, b, c, d), `arm ${n}, mast ${j}, turn ${k}`).toBeGreaterThan(r + o + 0.05));
          // The two bars that sweep over people stay far over the heads on the gallery.
          if (i) expect(Math.min(a[1], b[1]) - r).toBeGreaterThan(GALLERY.y + 2.6);
          poses.slice(n + 1).forEach((q) => { for (const [c, d, o] of bars(q)) expect(apart(a, b, c, d), `arms, turn ${k}`).toBeGreaterThan(r + o + 0.05); });
        }
      });
    }
  }, 60_000);
  it('lets its beam cross nothing on its way, and nowhere near the crew', () => {
    for (const cap of caps) for (const left of lefts) ARMS.forEach((arm, n) => {
      const { mouth, face } = armAt(arm, left, cap);
      SPIRES.forEach((s, i) => { if (i === arm.spire) return; const [c, d] = spireLine(i, left, cap); expect(apart(mouth, face, c, d), `beam ${n}, spire ${i}, left ${left}, cap ${cap}`).toBeGreaterThan(s.r * cuts.crystal_cold.slim); });
      for (const p of [mouth, face]) { expect(Math.hypot(p[0] - BED.x, p[2] - BED.z)).toBeLessThan(BED.outer + 1); expect(p[2]).toBeLessThan(GALLERY.back - 1.2); }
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
  const riding = (p: { x: number; z: number }) => Math.hypot(p.x - BED.x, p.z - BED.z);
  const path = (n: number, size: number, step = 1 / 60) => { const from = breakOf(SPIRES[ARMS[n]!.spire]!, 0.7, 0.4), out = []; for (let t = 0; t < lifeOf(ARMS[n]!, size); t += step) out.push(pieceAt(ARMS[n]!, size, t, from)); return out; };
  it('goes from its spire to the closed drawer of its size, without a jump, and is clean when it leaves the washer', () => {
    for (const n of [0, 1, 2]) for (const size of [0, 1, 2]) {
      const way = path(n, size), end = way.at(-1)!;
      way.forEach((p, i) => { expect(p.shown).toBe(true); if (i) { const q = way[i - 1]!, v = far([p.x, p.y, p.z], [q.x, q.y, q.z]) * 60; expect(v, `arm ${n}, size ${size}, step ${i}`).toBeLessThan(p.falls || q.falls ? 17 : 2.2); } });
      expect(end.x).toBe(SIZES[size]!.gap);
      expect(end.y).toBeLessThan(ROLLS.top - 0.3);
      for (const p of way.filter((q) => q.z === ROLLS.z)) { if (p.x < WASHER.from) expect(p.washed).toBe(0); if (p.x > WASHER.to) expect(p.washed).toBe(1); }
      expect(pieceAt(ARMS[n]!, size, lifeOf(ARMS[n]!, size), [0, 0, 0]).shown).toBe(false);
      expect(pieceAt(ARMS[n]!, size, -0.01, [0, 0, 0]).shown).toBe(false);
    }
  });
  it('falls clear of every spire, rides between the rims of the bed and leaves it by the chute', () => {
    for (const cap of caps) for (const left of lefts) ARMS.forEach((arm, n) => SIZES.forEach(({ r, long }, size) => {
      const from = breakOf(SPIRES[arm.spire]!, left, cap);
      for (let t = 0; t < lifeOf(arm, size); t += 0.05) {
        const p = pieceAt(arm, size, t, from), at: V3 = [p.x, p.y, p.z];
        if (t < arm.fall) SPIRES.forEach((s, i) => { const [a, b] = spireLine(i, left, cap); if (i !== arm.spire) expect(apart(at, at, a, b), `arm ${n}, spire ${i}, ${t.toFixed(2)} s, left ${left}`).toBeGreaterThan(s.r + r); });
        else if (p.rides) { const d = riding(p), a = Math.atan2(p.z - BED.z, p.x - BED.x); expect(d - long / 2).toBeGreaterThan(hex(BED.inner, a) - 0.1); expect(d + long / 2).toBeLessThan(hex(BED.outer, a)); }
      }
    }));
  });
  it('falls as a stone does, and never floats down from a full deposit', () => {
    for (const arm of ARMS) for (const cap of caps) { const h = breakOf(SPIRES[arm.spire]!, 1, cap)[1] - BED.deck; expect(arm.fall).toBeLessThan(1.4 * Math.sqrt((2 * h) / 9.81)); expect(arm.fall).toBeGreaterThan(0.8 * Math.sqrt((2 * h) / 9.81)); }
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
  it('keeps everybody off the bed', () => {
    for (const level of levels) for (const w of team(level).shift.walkers) for (const s of [...w.stops, ...w.gather!]) expect(Math.hypot(s.x - BED.x, s.z - BED.z)).toBeGreaterThan(hex(BED.outer, Math.atan2(s.z - BED.z, s.x - BED.x)) + 0.5);
  });
  it('gives each of them a place of their own under a lamp, reached from where the round begins, across nobody', () => {
    for (const level of levels) {
      const walkers = team(level).shift.walkers, ends = walkers.map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.y ?? 0, from.z]).toEqual([start!.x, start!.y ?? 0, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(start!.carry).toBeFalsy();
        const lamp = end.y ? Math.hypot(end.x - ALOFT.x, end.z - ALOFT.z) : Math.min(...dutyAt(level).map((x) => Math.hypot(end.x - x, end.z - DUTY.z)));
        expect(lamp).toBeLessThan(4.5);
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
      const view = new SideView(crystalRoom(level), extractorPlace(level).start, extractorPlace(level).narrow);
      view.resize(w, h);
      const s = view.shot(), near = (s.distance - TROUBLE.z) / s.distance;
      for (const x of [TROUBLE.x - TROUBLE.hx, TROUBLE.x + TROUBLE.hx]) expect(Math.abs(x - s.x)).toBeLessThan(s.half * near);
      for (const y of [0.3, 1.2]) expect(Math.abs(y - s.eye)).toBeLessThan((s.tall / 2) * near + Math.abs(s.middle - s.eye));
    }
  });
});

describe('the first view and the climb', () => {
  const at = (view: SideView, [x, y, z]: readonly [number, number, number]) => { const s = view.shot(), k = s.distance / (s.distance - z); return { u: ((x - s.x) * k) / s.half, v: (s.eye + (y - s.eye) * k - s.middle) / (s.tall / 2) }; };
  it.each([[1440, 780], [1152, 640], [1920, 860], [1024, 640]] as const)('shows the foot of the spires, an arm on its crystal and the washing at %i by %i', (w, h) => {
    for (const level of levels) {
      const { room, start, narrow } = extractorPlace(level), view = new SideView(room, start, narrow), arm = armAt(ARMS[0]!, 0.8, 0.4);
      view.resize(w, h);
      for (const [name, p] of [['foot', [BED.x, MOUND.top + 0.6, BED.z + 3]], ['mouth', arm.mouth], ['face', arm.face], ['elbow', arm.elbow], ['washing', [WASHER.from, 0.9, ROLLS.z]], ['washing end', [WASHER.to, 0.9, ROLLS.z]]] as [string, V3][]) {
        const { u, v } = at(view, p);
        expect(Math.abs(u), `${name}, level ${level}`).toBeLessThan(0.96);
        expect(Math.abs(v), `${name}, level ${level}`).toBeLessThan(0.98);
      }
      // No low roof hides the foot of the spires from the first eye.
      const s = view.shot(), from = [s.x, s.eye, s.distance] as const, foot = [BED.x, MOUND.top + 0.9, BED.z + 3] as const;
      for (let z = -0.5; z > -11; z -= 0.1) { const k = (from[2] - z) / (from[2] - foot[2]), x = from[0] + (foot[0] - from[0]) * k, y = from[1] + (foot[1] - from[1]) * k; expect(y).toBeGreaterThan(roofOver(x, z, level) ?? 0); }
    }
  });
  it.each(levels)('level %i: climbs to the top of the highest thing, and shows the whole place at the smallest zoom', (level) => {
    const { room, start, narrow } = extractorPlace(level), view = new SideView(room, start, narrow), top = crownOf(level), tallest = spiresOf(level).reduce((a, b) => (b.tall > a.tall ? b : a));
    const [lx, lz] = tallest.lean, point = [BED.x + tallest.x + lx * tallest.tall, MOUND.top + tallest.tall, BED.z + tallest.z + lz * tallest.tall] as const;
    for (const [w, h] of [[1440, 780], [915, 330], [1920, 860], [390, 700]] as const) {
      view.resize(w, h); view.home();
      // From the first view and from as close as the player can come.
      for (const zoom of [view.zoom, (view.zoom + view.max) / 2, view.max]) {
        view.zoom = zoom; view.lift = 1; view.settle();
        expect(at(view, point).v).toBeLessThan(0.98);
        for (const t of TOWERS) expect(at(view, [t.x, top, t.z]).v).toBeLessThan(0.98);
      }
      view.home(); for (let i = 0; i < 6; i++) view.key('ArrowUp');
      expect(view.lift).toBe(1);
      view.home(); view.zoom = view.min; view.settle();
      expect(at(view, point).v).toBeLessThan(0.96);
      // The point stands in the upper part of the picture: the sky is no empty half of it.
      if (level > 1) expect(Math.max(at(view, point).v, ...TOWERS.map((t) => at(view, [t.x, top, t.z]).v))).toBeGreaterThan(0.76);
    }
  });
});
