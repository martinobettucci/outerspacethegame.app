/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { researchPlace } from './research';
import { researchTeam } from './researchCrew';
import {
  ARC, bandAt, BENCH, CENTER, COLD, COMPARE, DRAWING, DUTY, halfAt, HEADS, heightAt, INDEX, lampsAt, LENS, levelBoard, litOf, MONOLITHS, onArc, piers, POLISH, PYRAMID,
  researchRoom, SAMPLES, SCAFFOLDS, SEAT, TABLE, TOWER, TROUBLE, WALKWAY, WALL, windowsAt,
} from './researchPlan';
import { Round, WALK } from './rounds';
import { sampleResearch } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
const teamOf = (level: number, options: NonNullable<Parameters<typeof sampleResearch>[1]> = {}) => {
  const plan = sampleResearch(level, options);
  return { plan, ...researchTeam(level, plan.id, !!plan.research.bench?.making, plan.crew, plan.folk) };
};
const waysOf = (walkers: ReturnType<typeof teamOf>['shift']['walkers']) => walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return Array.from({ length: Math.max(1, Math.min(2000, Math.ceil(r.lap * 4))) }, (_, i) => r.at(i / 4)); });

describe('the research center in metres', () => {
  it('goes from the duty board to the bench, the table, the drawing, the seats and the level plate', () => {
    for (const l of levels) {
      const order = [DUTY.x, BENCH.x, SAMPLES[0].x, SAMPLES[1].x, CENTER.x, DRAWING.x, ...SEAT.x, POLISH.x, ...(l > 1 ? [...TOWER.x, ...COLD.x] : []), ...(l > 2 ? [COMPARE.x] : []), levelBoard(l).x, researchRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });
  it('adds a length of hall and its instruments at each level, and moves nothing', () => {
    for (const l of [2, 3]) {
      expect(researchRoom(l).length).toBeGreaterThan(researchRoom(l - 1).length + 5);
      expect(researchRoom(l).height).toBe(researchRoom(l - 1).height);
      expect(windowsAt(l).slice(0, windowsAt(l - 1).length)).toEqual(windowsAt(l - 1));
      expect(lampsAt(l).slice(0, lampsAt(l - 1).length)).toEqual(lampsAt(l - 1));
    }
    expect(Math.min(...TOWER.x) - TOWER.width / 2).toBeGreaterThan(researchRoom(1).length);
    expect(Math.min(...MONOLITHS.map((m) => m.x))).toBeGreaterThan(researchRoom(2).length);
  });
  it('is the crescent of the colony: piers and windows by turns, lower towards both ends', () => {
    const high = piers.map((p) => p.height);
    expect(high[3]).toBe(Math.max(...high));
    expect([high[2]! - high[1]!, high[1]! - high[0]!].every((d) => d > 0)).toBe(true);
    expect(high.at(-1)).toBeCloseTo(high[0]!);
    const crescent = windowsAt(1), all = [...piers.map((p) => ({ a: p.x - WALL.pier / 2, b: p.x + WALL.pier / 2 })), ...crescent.map((w) => ({ a: w.x - w.width / 2, b: w.x + w.width / 2 }))].sort((p, q) => p.a - q.a);
    all.slice(1).forEach((p, i) => expect(p.a).toBeGreaterThan(all[i]!.b));
    // Each window keeps a lintel under the brass of its neighbours.
    crescent.forEach((w) => { expect(w.height).toBeLessThan(Math.max(...piers.filter((p) => Math.abs(p.x - w.x) < 3).map((p) => p.height))); expect(w.height).toBeGreaterThan(WALL.sill + 2.5); });
  });
  it('hangs the pyramid of the colony, point down, over the middle of the table', () => {
    expect(heightAt(PYRAMID.low)).toBeCloseTo(PYRAMID.tip);
    expect(heightAt(PYRAMID.high)).toBeLessThan(researchRoom(1).height - 1);
    expect(halfAt(PYRAMID.high)).toBeGreaterThan(8 * halfAt(PYRAMID.low));
    expect(CENTER.z - halfAt(PYRAMID.high)).toBeGreaterThan(WALL.front + 1);
    expect(PYRAMID.tip).toBeGreaterThan(LENS.beam + 2);
    // A band stays just outside the pane from the bottom of its way to the top.
    for (const u of [0, 0.5, 1]) { const { y, out } = bandAt(u), at = PYRAMID.low + (y - PYRAMID.tip) / PYRAMID.scale; expect(out - halfAt(at)).toBeCloseTo(0.011 * PYRAMID.scale, 5); }
    expect(bandAt(1).y).toBeLessThan(heightAt(PYRAMID.high));
  });
  it('brings the lens over the sample in front, never on it, and the heads over the lens', () => {
    expect(LENS.low - LENS.travel).toBeGreaterThan(TABLE.top + 0.35);
    expect(LENS.post).toBeGreaterThan(TABLE.radius + 0.15);
    expect(INDEX.z - INDEX.depth / 2).toBeGreaterThan(CENTER.z + TABLE.radius);
    expect(HEADS.low).toBeGreaterThan(LENS.beam + 0.2);
    expect(HEADS.y).toBeLessThan(PYRAMID.tip - 0.8);
    expect(Math.hypot(LENS.post, TABLE.samples)).toBeGreaterThan(HEADS.reach + 0.5);
  });
  it('keeps the arc and the walkways inside the hall, over every head', () => {
    for (let i = -10; i <= 10; i++) { const [x, y, z] = onArc((ARC.half * i) / 10); expect(z).toBeGreaterThan(WALL.front + 0.3); expect(z).toBeLessThan(-1); expect(y).toBeLessThan(researchRoom(3).height - 2); expect(Math.hypot(x - CENTER.x, z - CENTER.z)).toBeGreaterThan(halfAt(0.6) * 1.4); }
    expect(WALKWAY.y).toBeGreaterThan(3); expect(WALKWAY.to).toBeLessThan(-8);
    for (const x of WALKWAY.x) expect(piers.some((p) => Math.abs(p.x - x) < 0.01)).toBe(true);
    for (const x of lampsAt(3)) expect(Math.abs(x - CENTER.x)).toBeGreaterThan(5);
  });
  it('lights desks for the share of the service', () => {
    expect([0, 0.01, 0.5, 0.9, 1].map((s) => litOf(s, 4))).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the table, the pyramid and the place of a trouble on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = researchPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), k = (z: number) => s.distance / (s.distance - z), at = (x: number, z: number) => w / 2 + ((x - s.x) * k(z) * h) / s.tall, up = (y: number, z: number) => 0.5 + (s.eye + (y - s.eye) * k(z) - s.middle) / s.tall;
      for (const [x, z] of [[CENTER.x - TABLE.radius, CENTER.z], [CENTER.x + TABLE.radius, CENTER.z], [CENTER.x + 3.2, CENTER.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
      // The point of the pyramid and its first tier are in the picture on every screen.
      expect(up(heightAt(0.42), CENTER.z)).toBeLessThan(1);
      if (h > 600) expect(up(heightAt(0.6), CENTER.z)).toBeLessThan(1);
    }
  });
});

describe('the people of the center', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) { const { plan, hands, shift, roles } = teamOf(level); expect(hands).toBe(crewShown(plan.crew, level)); expect(shift.walkers).toHaveLength(hands); expect(roles).toHaveLength(hands); }
    expect(teamOf(2).shift).toEqual(teamOf(2).shift);
    expect(teamOf(2).shift).not.toEqual(teamOf(2, { id: 'b' }).shift);
  });
  it('keeps the table and the talk over the drawing with the smallest crews', () => {
    const { walkers } = teamOf(1).shift;
    expect(walkers[0]!.stops.some((s) => s.touch)).toBe(true);
    expect(walkers.slice(1, 3).map((w) => w.talk?.side)).toEqual([0, 1]);
    expect(walkers[1]!.talk!.seed).toBe(walkers[2]!.talk!.seed);
    // They read, sit, fetch a case and clean a lens.
    const deeds = new Set(walkers.flatMap((w) => w.stops.map((s) => s.deed)));
    for (const deed of ['read', 'sit', 'lift', 'drop', 'work'] as const) expect(deeds, deed).toContain(deed);
    expect(walkers.some((w) => w.stops.some((s) => s.touch?.quiet))).toBe(true);
  });
  it('dresses them as scientists and engineers, never in a costume of another trade', () => {
    const { roles } = teamOf(3);
    expect(new Set(roles.map((r) => r.dress))).toEqual(new Set(['apron', 'trade']));
    expect(new Set(roles.map((r) => r.age))).toEqual(new Set(['actives']));
  });
  it('lets nobody stand in the sweep of a machine or in the place of a trouble', () => {
    for (const level of levels) for (const item of ['', 'survey_suite']) waysOf(teamOf(level, { item }).shift.walkers).forEach((way, i) => {
      for (const p of way) {
        const who = `${level} ${item}: ${i} at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`;
        // The lens, the carousel and the heads stay over the table.
        expect(Math.hypot(p.x - CENTER.x, p.z - CENTER.z), who).toBeGreaterThan(TABLE.radius + 0.4);
        for (const s of [-1, 1]) expect(Math.hypot(p.x - CENTER.x - s * LENS.post, p.z - LENS.z), who).toBeGreaterThan(0.5);
        expect(Math.abs(p.x - TROUBLE.x) < TROUBLE.hx + 0.5 && Math.abs(p.z - TROUBLE.z) < TROUBLE.hz + 0.5, who).toBe(false);
        // A drawer comes out in front of its tower.
        const out = TOWER.z + TOWER.depth / 2 + TOWER.drawer.travel + 0.45;
        for (const x of TOWER.x) expect(Math.abs(p.x - x) < TOWER.width / 2 + 0.2 && p.z < out, who).toBe(false);
      }
    });
    // Nor does a site scaffold stand in the pyramid.
    for (const s of SCAFFOLDS) expect(s.z).toBeLessThan(CENTER.z - halfAt(0.4));
  });
  it('draws the way of each one clear of every other way', () => {
    for (const level of levels) for (const item of ['', 'survey_suite']) {
      const ways = waysOf(teamOf(level, { item }).shift.walkers).map((way) => ({ way, x: [Math.min(...way.map((p) => p.x)), Math.max(...way.map((p) => p.x))], z: [Math.min(...way.map((p) => p.z)), Math.max(...way.map((p) => p.z))] }));
      const gap = (a: number[], b: number[]) => Math.max(0, a[0]! - b[1]!, b[0]! - a[1]!);
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => {
        // Far apart as a whole: no need to look at each step.
        let near = Math.hypot(gap(a.x, b.x), gap(a.z, b.z));
        if (near > PERSONAL) return;
        near = Infinity;
        for (const p of a.way) for (const q of b.way) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z));
        expect(near, `${level} ${item}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL);
      }));
    }
  });
});
