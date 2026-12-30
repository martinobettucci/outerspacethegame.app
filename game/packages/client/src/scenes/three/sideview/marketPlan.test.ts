/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { marketPlace } from './market';
import { marketTeam } from './marketCrew';
import {
  advance, ARCH, benchesAt, COLUMN, COUNTER, countersAt, DAIS, gapsOf, goodAt, LAP, LEAN, leanAt, LECTERN, levelBoard, LIFT, marketRoom, platesAt, PORTAL, REST, ROSTRUM, SCALES, stands, TOWER, TROUBLE, turnsAt, WAIT, WAY,
} from './marketPlan';
import { Round, WALK } from './rounds';
import { busySlots, sampleLots, sampleMarket, type SampleSlot } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, full = ['l', 'l', 'm', 'm', 's'] as const;
type Options = Parameters<typeof sampleMarket>[2];
const teamOf = (level: number, slots: readonly SampleSlot[] = busySlots(level), options: Options = {}) => { const plan = sampleMarket(level, slots, { hulls: full, ...options }); return { plan, facts: plan.market!, ...marketTeam(level, plan.id, plan.market!, plan.crew, plan.folk) }; };
const pair: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 60 }, spent: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 100 }, sealed: SampleSlot = { lot: sampleLots.unit, endsAt: '2030-01-01T00:00:00Z' };

describe('the market in metres', () => {
  it('follows the way of a crew from the quay: portal, globe, counters, auction floor', () => {
    for (const l of levels) {
      const [a, b, c] = countersAt(l), order = [PORTAL.x, ...stands.map((s) => s.x), LECTERN.x, a!, ...(l > 1 ? [b!, ROSTRUM.x, DAIS.x] : []), ...(l > 2 ? [c!, TOWER.x] : []), levelBoard(l).x, marketRoom(l).length];
      expect([...order].sort((p, q) => p - q)).toEqual(order);
    }
  });
  it('has one counter for each slot, keeps every one where it was, and grows by a wing', () => {
    expect(levels.map((l) => countersAt(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3] as const) {
      expect(countersAt(l).slice(0, l - 1)).toEqual(countersAt(l - 1));
      expect(marketRoom(l).length).toBeGreaterThan(marketRoom(l - 1).length + 10); expect(marketRoom(l).height).toBeGreaterThan(marketRoom(l - 1).height);
    }
  });
  it('leaves wall between two openings, and room between two counters', () => {
    for (const l of levels) gapsOf(l).slice(1).forEach((g, i) => { const before = gapsOf(l)[i]!; expect(g.x - g.width / 2 - before.x - before.width / 2).toBeGreaterThan(1); });
    const reach = COLUMN.dx + COLUMN.radius, X = countersAt(3);
    X.slice(1).forEach((x, i) => expect(x - X[i]!).toBeGreaterThan(2 * reach + 1));
    expect(ARCH.foot).toBeLessThan(COLUMN.dx); expect(X[1]! + reach).toBeLessThan(ROSTRUM.x - 0.8); expect(DAIS.x + DAIS.radius).toBeLessThan(X[2]! - reach);
  });
});

describe('the way of a good', () => {
  const steps = Array.from({ length: 2001 }, (_, i) => i / 2000);
  it('closes without a jump, at the pace of a machine', () => {
    const far = (a: { y: number; z: number }, b: { y: number; z: number }) => Math.hypot(a.y - b.y, a.z - b.z);
    expect(far(goodAt(0), goodAt(1 - 1e-9))).toBeLessThan(1e-6);
    // The fastest metre of the way at the full pace of a counter.
    steps.slice(1).forEach((t, i) => expect((far(goodAt(t), goodAt(steps[i]!)) * 2000) / LAP).toBeLessThan(1.2));
  });
  it('is above the floor only between the two lifts, and moves across the hall only at the height of the pan', () => {
    for (const t of steps) { const { y, z, on } = goodAt(t); if (Math.abs(z - LIFT.front) > 0.001 && Math.abs(z - LIFT.back) > 0.001) expect([SCALES.pan, LIFT.low].some((h) => Math.abs(h - y) < 1e-6), String(t)).toBe(true); if (on) { expect(y).toBeCloseTo(SCALES.pan); expect(z).toBeCloseTo(SCALES.z); } }
  });
  it('rests on a plate whenever it goes up or down, and leaves the floor closed behind it', () => {
    for (const t of steps) {
      const { y, z } = goodAt(t), { front, back } = platesAt(t);
      if (y > LIFT.low + 1e-6 && y < SCALES.pan - 1e-6) expect(z === LIFT.front ? front : back, String(t)).toBeCloseTo(y);
      // No plate comes up through a good on its way home.
      if (y === LIFT.low && Math.abs(z - LIFT.back) < 1.2) expect(back - y, String(t)).toBeLessThan(0.02);
      if (y === LIFT.low && Math.abs(z - LIFT.front) < 1.2 && t > 0.5) expect(front - y, String(t)).toBeLessThan(0.02);
    }
    for (const t of [REST, WAIT]) { expect(platesAt(t).front).toBeCloseTo(SCALES.pan); expect(platesAt(t).back).toBeCloseTo(SCALES.pan); }
    expect(goodAt(WAIT)).toMatchObject({ on: false }); expect(goodAt(WAIT).z).toBeCloseTo(LIFT.front); expect(goodAt(WAIT).y).toBeCloseTo(SCALES.pan);
  });
  it('swings the beam only while both goods lie on their pans', () => {
    let most = 0;
    for (const t of steps) { const lean = leanAt(t), { give, get } = turnsAt(t, false); most = Math.max(most, Math.abs(lean)); if (Math.abs(lean) > 1e-9) expect(goodAt(give).on && goodAt(get).on, String(t)).toBe(true); }
    expect(most).toBeGreaterThan(LEAN * 0.5); expect(most).toBeLessThanOrEqual(LEAN); expect(leanAt(REST)).toBeCloseTo(0);
  });
  it('sends what is bought in and what is sold out, and both ways in turn at a pool', () => {
    const early = 0.05, late = 1.05;
    expect(goodAt(turnsAt(early, false).give).z).toBe(LIFT.front); expect(goodAt(turnsAt(late, false).give).y).toBeCloseTo(goodAt(turnsAt(early, false).give).y);
    expect(goodAt(turnsAt(0.17, false).give).z).toBeGreaterThan(SCALES.z); expect(goodAt(turnsAt(0.17, false).get).z).not.toBe(SCALES.z);
    expect(turnsAt(early, true)).toEqual({ give: early, get: 1 - early }); expect(turnsAt(late, true).get).toBeCloseTo(early);
    for (const side of ['give', 'get'] as const) { const a = goodAt(turnsAt(1 - 1e-7, true)[side]), b = goodAt(turnsAt(1 + 1e-7, true)[side]); expect(Math.hypot(a.y - b.y, a.z - b.z)).toBeLessThan(1e-4); }
  });
  it('brings both goods to the pans before it stops, and never goes back', () => {
    for (const from of [0, 0.05, 0.3, 0.49, 0.5, 0.5001, 0.9, 3.2, 7.5]) {
      let t = from;
      for (let i = 0; i < 6000; i++) { const next = advance(t, 0, 0.05); expect(next).toBeGreaterThanOrEqual(t - 1e-3); t = next; }
      expect(t - Math.floor(t), String(from)).toBeCloseTo(REST, 5); expect(t - from).toBeLessThan(1.001); expect(advance(t, 0, 0.05)).toBe(t);
    }
    expect(advance(2.5, 1, LAP)).toBeCloseTo(3.5); expect(advance(2.5, 0.5, LAP)).toBeCloseTo(3); expect(WAY.on).toBeLessThan(REST);
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the first counter, both its pans and the place of a trouble on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = marketPlace(level), view = new SideView(room, start, narrow), S = countersAt(level)[0]!;
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[S - SCALES.arm - 0.7, SCALES.z], [S + SCALES.arm + 0.7, SCALES.z], [S - 1.2, COUNTER.z], [S + 1.2, COUNTER.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('the people of the market', () => {
  it('has a job for everybody at full crew, one body for each customer of the reading, and its own habits in each building', () => {
    for (const level of levels) { const { plan, hands, facts, shift, roles } = teamOf(level); expect(hands).toBe(crewShown(plan.crew, level) + facts.customers.length); expect(shift.walkers).toHaveLength(hands); expect(roles).toHaveLength(hands); }
    expect(teamOf(2).shift).toEqual(teamOf(2).shift);
    expect(teamOf(2).shift).not.toEqual(teamOf(2, busySlots(2), { id: 'b' }).shift);
  });
  it('tells the crew from the customers by their clothes, and a customer by the people of the reading', () => {
    const { plan, facts, roles } = teamOf(3), crew = crewShown(plan.crew, 3);
    expect(new Set(roles.slice(0, crew).map((r) => r.dress))).toEqual(new Set(['apron'])); expect(new Set(roles.slice(crew).map((r) => r.dress))).toEqual(new Set(['trade']));
    expect(roles.slice(crew).map((r) => r.people)).toEqual(facts.customers.map((c) => c.people));
  });
  it('leaves only its staff without a hull', () => { for (const level of levels) { const { plan, hands } = teamOf(level, busySlots(level), { hulls: [] }); expect(hands).toBe(crewShown(plan.crew, level)); } });
  it('puts the first ones on duty behind the counters that are open', () => {
    const behind = (t: ReturnType<typeof teamOf>, i: number, n: number) => t.shift.walkers[n]!.stops.some((s) => Math.abs(s.x - countersAt(3)[i]!) < 1 && s.z < COUNTER.z && s.face === 0);
    const one = teamOf(3, [null, spent, pair], { workforce: 6 });
    expect(behind(one, 2, 0)).toBe(true);
    for (const w of one.shift.walkers) for (const i of [0, 1]) for (const s of w.stops) if (Math.abs(s.x - countersAt(3)[i]!) < 1) expect(s.z).toBeGreaterThan(COUNTER.z);
  });
  it('sends somebody to the rostrum while a sealed auction runs, and nobody otherwise', () => {
    const leads = (slots: readonly SampleSlot[]) => teamOf(2, slots).shift.walkers.some((w) => w.stops.some((s) => s.touch && Math.abs(s.x - ROSTRUM.x) < 0.3 && s.face === 0));
    expect(leads([pair, sealed])).toBe(true); expect(leads([pair, { lot: sampleLots.unit }])).toBe(false); expect(leads([pair, null])).toBe(false);
  });
  it('lets a customer and whoever serves them speak in turn, at a counter and at the globe', () => {
    for (const level of levels) {
      const pairs = new Map<number, number[]>();
      for (const w of teamOf(level).shift.walkers) if (w.talk) pairs.set(w.talk.seed, [...(pairs.get(w.talk.seed) ?? []), w.talk.side]);
      expect(pairs.size).toBeGreaterThan(1);
      for (const sides of pairs.values()) expect(sides.sort()).toEqual([0, 1]);
    }
  });
  it('sits a customer in front of the bell, never behind it', () => {
    const { facts, shift: { walkers } } = teamOf(2, [pair, sealed]), seated = walkers.filter((w) => w.stops[0]!.seat);
    expect(seated).toHaveLength(facts.customers.filter((c) => c.place === 'bench').length); expect(seated.length).toBeGreaterThan(0);
    for (const w of seated) { expect(benchesAt.some((b) => Math.abs(b.x - w.stops[0]!.x) < 1e-6)).toBe(true); expect(w.stops[0]!.face).toBe(Math.PI); }
  });
  it('draws the way of each one clear of every other way, of the lifts and of the pans', () => {
    const rows: [string, (level: number) => SampleSlot[]][] = [['busy', busySlots], ['all free', (l) => Array<SampleSlot>(l).fill(null)], ['all spent', (l) => Array<SampleSlot>(l).fill(spent)], ['an auction at the first', (l) => [sealed, pair, pair].slice(0, l)]];
    for (const [name, slots] of rows) for (const level of levels) {
      const { walkers } = teamOf(level, slots(level)).shift, ways = walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return stops.length < 2 ? [r.at(0)] : Array.from({ length: Math.ceil(r.lap * 3) }, (_, i) => r.at(i / 3)); });
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => { let near = Infinity; for (const p of a) for (const q of b) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); expect(near, `${name}, ${level}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL); }));
      for (const way of ways) for (const p of way) for (const S of countersAt(level)) for (const s of [-1, 1]) expect(Math.abs(p.x - S - s * SCALES.arm) < LIFT.x + 0.3 && p.z < LIFT.front + LIFT.z + 0.3 && p.z > LIFT.back - LIFT.z - 0.3, `${name}, ${level}: ${p.x} ${p.z}`).toBe(false);
    }
  });
  it('sets a case down where it is taken next', () => {
    const porter = teamOf(1).shift.walkers.find((w) => w.stops.some((s) => s.deed === 'lift'))!, held = porter.stops.filter((s) => s.load);
    held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
  });
});
