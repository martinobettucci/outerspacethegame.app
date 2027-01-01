/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { build } from '../architecture/market';
import type { Atelier } from '../atelier';
import { marketPlace } from './market';
import { marketTeam } from './marketCrew';
import {
  advance, ARCADE, atWing, benchesAt, COLUMN, COUNTER, countersAt, CROWN, DAIS, DUTY, FLIGHT, flightsOf, GALLERY, GLOBE, goodAt, HOIST, KIOSK, LAP, LEAN, leanAt, LECTERN, levelBoard, LIFT, marketRoom, MIDDLE, PARASOL, PENT, platesAt, PORTAL, REST, roofOver, ROSTRUM,
  SAMPLES, SCALES, SPIRAL, stagesAt, stands, TENT, TOWER, towerStairs, TROUBLE, turnsAt, UNIT, VAULT, WAIT, WAY,
} from './marketPlan';
import { Round, WALK, type Stop } from './rounds';
import { busySlots, sampleLots, sampleMarket, type SampleSlot } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, full = ['l', 'l', 'm', 'm', 's'] as const;
type Options = Parameters<typeof sampleMarket>[2];
const teamOf = (level: number, slots: readonly SampleSlot[] = busySlots(level), options: Options = {}) => { const plan = sampleMarket(level, slots, { hulls: full, ...options }); return { plan, facts: plan.market!, ...marketTeam(level, plan.id, plan.market!, plan.crew, plan.folk) }; };
const pair: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 60 }, spent: SampleSlot = { give: 'water', get: 'steel_l', dailyT: 100 }, sealed: SampleSlot = { lot: sampleLots.unit, endsAt: '2030-01-01T00:00:00Z' };

type P = readonly number[];
/** Every solid that the building on the colony draws: its kind, its middle and its numbers. */
function outside(level: number) {
  const solids: { kind: string; at: P; more: unknown[] }[] = [], call = (a: unknown[]) => (a.find((q) => typeof q === 'function') as undefined | (() => void))?.();
  const kit: object = new Proxy({}, { get: (_, name) => ['box', 'drum', 'beam', 'ball', 'lamp'].includes(String(name)) ? (_c: unknown, at: P, ...more: unknown[]) => { solids.push({ kind: String(name), at, more }); } : (...a: unknown[]) => { call(a); } });
  build(level, kit as Atelier);
  return solids;
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.02, up = (y: number) => (y - 0.08) * UNIT;

describe('the market in metres', () => {
  it('has the sizes of the building on the colony', () => {
    const all = outside(3), box = (h: number, top: number, wide?: number) => all.some(({ kind, at, more }) => { const [size] = more as [P]; return kind === 'box' && near(size[1]! * UNIT, h) && near(up(at[1]! + size[1]! / 2), top) && (wide === undefined || size.some((q) => near(q * UNIT, wide))); });
    const ball = all.find((s) => s.kind === 'ball')!;
    expect([up(ball.at[1]!), (ball.more[0] as P)[0]! * UNIT]).toEqual([expect.closeTo(GLOBE.y, 2), expect.closeTo(GLOBE.radius, 2)]);
    // The slab over an arcade, as long as its wing, and the roof of a gallery.
    expect(box(ARCADE.top - ARCADE.under, ARCADE.top, ARCADE.to - ARCADE.from), 'arcade').toBe(true);
    expect(box(GALLERY.top - GALLERY.under, GALLERY.top), 'gallery').toBe(true);
    expect(box(PENT.top - PENT.under, PENT.top), 'glazed room').toBe(true);
    // The base of the tower, then each stage.
    expect(box(TOWER.floor - TOWER.under, TOWER.floor), 'base').toBe(true);
    for (const s of stagesAt(3)) expect(box(s.roof - s.under, s.roof, 2 * s.half + 0.6), `stage ${s.floor}`).toBe(true);
    const beams = all.filter((s) => s.kind === 'beam').flatMap((s) => [s.at, s.more[0] as P]), top = Math.max(...beams.map((p) => p[1]!));
    expect(up(top)).toBeCloseTo(CROWN.tip, 2);
    expect(all.some((s) => s.kind === 'lamp' && near(up(s.at[1]!), CROWN.lamp))).toBe(true);
    // The columns of an arcade stand as far apart as outside.
    const columns = all.filter((s) => s.kind === 'drum' && near(s.at[2]!, -0.235)).map((s) => s.at[0]! * UNIT);
    expect(columns).toHaveLength(ARCADE.columns.length);
    columns.slice(1).forEach((x, i) => expect(x - columns[i]!).toBeCloseTo(ARCADE.columns[i + 1]! - ARCADE.columns[i]!, 3));
  });
  it('adds at each level what the building outside gets, and nothing before', () => {
    const top = (level: number) => Math.max(...outside(level).map(({ kind, at, more }) => up(kind === 'beam' ? Math.max(at[1]!, (more[0] as P)[1]!) : at[1]! + (kind === 'box' ? (more[0] as P)[1]! / 2 : 0))));
    for (const l of levels) {
      expect(stagesAt(l)).toHaveLength(l);
      expect(marketRoom(l).height).toBeGreaterThan(top(l)); expect(marketRoom(l).height).toBeLessThan(top(l) + 1);
      expect(flightsOf(l)).toHaveLength(l > 1 ? 2 : 0);
    }
    for (const l of [2, 3]) expect(stagesAt(l).slice(0, -1)).toEqual(stagesAt(l - 1));
  });
  it('stands globe and tower in the middle, one wing on each side, and every place of the ground apart from the next', () => {
    expect([GLOBE.x, TOWER.x, PORTAL.x]).toEqual([MIDDLE, MIDDLE, MIDDLE]); expect(atWing(-1, 5) + atWing(1, 5)).toBe(2 * MIDDLE);
    for (const l of levels) {
      const { length: L, depth: D } = marketRoom(l), v = (x: number) => [x - VAULT.half, x + VAULT.half] as const;
      const wide = [[DUTY.x - 0.6, DUTY.x + 0.6], ...(l > 1 ? [[TENT.x - TENT.half, TENT.x + TENT.half]] : []), ...countersAt(l).map(v), [PARASOL.x - PARASOL.half, PARASOL.x + PARASOL.half], [SAMPLES.x - SAMPLES.half, SAMPLES.x + SAMPLES.half], [levelBoard(l).x - 0.6, levelBoard(l).x + 0.6]].sort((a, b) => a[0]! - b[0]!);
      expect(wide[0]![0]).toBeGreaterThan(0); expect(wide.at(-1)![1]).toBeLessThan(L);
      wide.slice(1).forEach(([from], i) => expect(from! - wide[i]![1]!, `level ${l}, ${from}`).toBeGreaterThan(0.1));
      expect(atWing(-1, ARCADE.to)).toBeGreaterThan(0); expect(atWing(1, ARCADE.to)).toBeLessThan(L); expect(-ARCADE.back).toBeLessThan(D); expect(-TOWER.z + TOWER.half).toBeLessThan(D);
    }
    // The vaults end before the stairs, the stairs before the arcade, the shaft before the tower.
    expect(FLIGHT.z + FLIGHT.wide / 2).toBeLessThan(Math.min(VAULT.back, TENT.back)); expect(FLIGHT.z - FLIGHT.wide / 2).toBeGreaterThan(ARCADE.edge);
    expect(HOIST.z - HOIST.radius).toBeGreaterThan(TOWER.z + TOWER.half); expect(KIOSK.back).toBeGreaterThan(ARCADE.front);
  });
  it('has one counter for each slot, and keeps every one where it was', () => {
    expect(levels.map((l) => countersAt(l).length)).toEqual([1, 2, 3]);
    for (const l of [2, 3] as const) expect(countersAt(l).slice(0, l - 1)).toEqual(countersAt(l - 1));
    // Scales, columns and goods keep inside the vault over them.
    expect(COLUMN.dx + COLUMN.radius + 0.14).toBeLessThan(VAULT.half); expect(LIFT.back - LIFT.z).toBeGreaterThan(VAULT.back);
    expect(roofOver(3, countersAt(1)[0]! + COLUMN.dx, COLUMN.z)!).toBeGreaterThan(COLUMN.foot + COLUMN.height + 0.46);
  });
  it('takes each stair from one floor to the other', () => {
    for (const { stairs: s, side } of flightsOf(3)) {
      expect(s.count * s.rise).toBeCloseTo(ARCADE.top, 5); expect(s.rise).toBeLessThan(0.2);
      expect(s.x + Math.sin(s.yaw) * s.count * s.run).toBeCloseTo(atWing(side, FLIGHT.top), 5);
    }
    const { bend } = towerStairs(3);
    expect(towerStairs(1).bend!.floors.at(-1)).toBe(stagesAt(1)[0]!.floor); expect(bend!.floors.at(-1)).toBe(stagesAt(2)[1]!.floor);
    bend!.floors.slice(1).forEach((y, i) => { expect((y - bend!.floors[i]!) / 15).toBeLessThan(0.24); expect(y - bend!.floors[i]!).toBeGreaterThan(2.3); });
    // The spiral fits in the narrowest stage that it reaches.
    const small = stagesAt(2)[1]!; expect(Math.abs(SPIRAL.x - TOWER.x) + SPIRAL.outer).toBeLessThan(small.half); expect(Math.abs(SPIRAL.z - TOWER.z) + SPIRAL.outer).toBeLessThan(small.half);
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
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [1280, 480, 314], [1095, 780, 0], [915, 330, 314], [740, 340, 314], [601, 330, 0]] as const)('shows globe, first counter, samples, foot of the tower and the place of a trouble on %i by %i, clear of the panel, and climbs to the top', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow, deep } = marketPlace(level), view = new SideView(room, start, narrow, deep), S = countersAt(level)[0]!;
      view.aside = aside; view.resize(w, h);
      const at = (x: number, y: number, z: number) => { const s = view.shot(), k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; };
      for (const [name, x, y, z] of [['counter', S, COUNTER.top, COUNTER.z], ['pan', S + SCALES.arm, SCALES.pan, SCALES.z], ['globe', GLOBE.x - GLOBE.radius, GLOBE.y + GLOBE.radius, GLOBE.z], ['globe', GLOBE.x + GLOBE.radius, GLOBE.y, GLOBE.z], ['foot of the tower', TOWER.x, 0.1, TOWER.z + TOWER.half], ...(w - aside > 620 ? [['samples', stands[0].x, 1, stands[0].z]] as const : []), ['trouble', TROUBLE.x - TROUBLE.hx, 1, TROUBLE.z], ['trouble', TROUBLE.x + TROUBLE.hx, 0.2, TROUBLE.z]] as const) {
        const [px, py] = at(x, y, z), where = `${name} at level ${level}`;
        expect(px, where).toBeGreaterThan(0); expect(px, where).toBeLessThan(w - aside);
        expect(py, where).toBeGreaterThan(0); expect(py, where).toBeLessThan(h);
      }
      // Nothing is cut that the camera cannot reach.
      const top = level > 2 ? CROWN.tip : stagesAt(level).at(-1)!.roof;
      for (let i = 0; i < 80; i++) view.key('ArrowUp');
      view.settle();
      const [, py] = at(TOWER.x, top, TOWER.z);
      expect(py, `top at level ${level}`).toBeGreaterThan(0); expect(py, `top at level ${level}`).toBeLessThan(h * 0.75);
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
      const { walkers } = teamOf(level, slots(level)).shift, ways = walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return stops.length < 2 ? [r.at(0)] : Array.from({ length: Math.ceil(r.lap * 3) }, (_, i) => r.at(i / 3)); }) as { x: number; y: number; z: number }[][];
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => { let near = Infinity; for (const p of a) for (const q of b) if (Math.abs(p.y - q.y) < 1.9) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); expect(near, `${name}, ${level}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL); }));
      for (const way of ways) for (const p of way) for (const S of countersAt(level)) for (const s of [-1, 1]) expect(Math.abs(p.x - S - s * SCALES.arm) < LIFT.x + 0.3 && p.z < LIFT.front + LIFT.z + 0.3 && p.z > LIFT.back - LIFT.z - 0.3, `${name}, ${level}: ${p.x} ${p.z}`).toBe(false);
    }
  });
  it('keeps everybody dry: whoever stops, on duty or not, is under a roof high enough for a head', () => {
    for (const level of levels) for (const slots of [busySlots(level), Array<SampleSlot>(level).fill(null), [sealed, pair, pair].slice(0, level)]) for (const [i, { stops }] of teamOf(level, slots).shift.walkers.entries()) for (const { x, y = 0, z, rest } of stops) if (rest) {
      const roof = roofOver(level, x, z), where = `${level}/${i}: ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`;
      expect(roof, where).not.toBeNull(); expect(roof!, where).toBeGreaterThan(y + 2.05);
    }
  });
  it('works in the arcades and in the tower at every level, on the galleries from the second one, and climbs to them', () => {
    const at = (level: number, y: number) => teamOf(level).shift.walkers.filter((w) => w.stops.some((s) => s.rest && Math.abs((s.y ?? 0) - y) < 0.01));
    for (const level of levels) {
      const { walkers, floors } = teamOf(level).shift, climbs = walkers.filter((w) => w.stairs);
      expect(at(level, stagesAt(1)[0]!.floor).length, `tower at ${level}`).toBeGreaterThan(1);
      expect(at(level, ARCADE.top).length, `gallery at ${level}`).toBeGreaterThanOrEqual(level > 1 ? 2 : 0);
      if (level === 1) expect(at(1, ARCADE.top)).toHaveLength(0);
      expect(climbs).toHaveLength(level); expect(climbs.filter((w) => w.stairs!.bend)).toHaveLength(1);
      expect(walkers.filter((w) => w.stops.some((s) => s.touch && s.z < ARCADE.front && !(s.y ?? 0))).length, `arcades at ${level}`).toBeGreaterThan(1);
      for (const w of walkers) for (const s of w.stops) if (s.rest) expect(floors!.some((f) => Math.abs(f - (s.y ?? 0)) < 0.01), String(s.y)).toBe(true);
    }
  });
  it('sets a case down where it is taken next', () => {
    const porter = teamOf(1).shift.walkers.find((w) => w.stops.some((s) => s.deed === 'lift'))!, held = porter.stops.filter((s) => s.load);
    held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
  });
});
