/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { plantShift, type WheelId } from './fuelcellCrew';
import {
  BANK, BANKS, batchAt, BELL, BENCH_DX, COIL, CONTACT, consolesAt, DECK, deckEnd, endOf, FEED, gateOf, LANE, LAP, lampsAt, MAGAZINE, PACKER, plantRoom, PLATES, PRESS, RACK, RACKER, SAW, seatAt, seats,
  SILO, STAIRS, STOPS, STACK_FOOT, STACK_TOP, stackAt, STACKS, STORE_DX, TEMPO, TRANSFORMERS, TROUBLE, TURRET, upstairs, WAFER_RADIUS,
} from './fuelcellPlan';
import { CELL } from './refineryPlan';
import { Round, WALK } from './rounds';
import { sampleFuelcell } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
const all = Array.from({ length: LAP * 200 + 1 }, (_, i) => ({ t: i / 200, ...batchAt(i / 200) }));

describe('the fuel cell plant in metres', () => {
  it('sets the machines in the order the matter follows', () => {
    for (const l of levels) {
      const e = endOf(l), order = [SILO.x, RACK.x, SAW.to, PRESS.x, ...BANKS, PACKER.x, TURRET.x, RACKER.x, e + STORE_DX, e + BENCH_DX, ...(l > 2 ? [COIL.x] : []), gateOf(l).x];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });
  it('adds the transformers above the lane and extends the cut only for the coil', () => {
    expect(plantRoom(2)).toEqual(plantRoom(1));
    expect(plantRoom(3).height).toBeGreaterThan(plantRoom(2).height);
    expect(plantRoom(2).length).toBeLessThan(COIL.x + COIL.radius);
    expect(plantRoom(3).length).toBeGreaterThan(COIL.x + COIL.radius);
    for (const l of levels) {
      expect(gateOf(l).x + gateOf(l).width / 2).toBeLessThan(plantRoom(l).length);
      expect(deckEnd(l)).toBeGreaterThan(endOf(l) + BENCH_DX);
      expect(endOf(l)).toBe(endOf(1));
    }
  });
  it('stops a stack under the press, at the foot of each bank and in the packer', () => {
    expect(STOPS.slice(1)).toEqual([PRESS.x, ...BANKS, PACKER.x]);
    expect(LANE.first).toBeLessThan(SAW.to);
    for (let k = 0; k < STACKS; k++) {
      expect(stackAt(k, 0).x).toBeCloseTo(STOPS[k]!);
      expect(stackAt(k, 3).x).toBeCloseTo(STOPS[k + 1]!);
    }
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1095, 780, 0], [1152, 640, 314], [838, 610, 0], [1920, 860, 345], [915, 330, 314], [601, 330, 0], [740, 340, 314]] as const)('shows the press, first bank and sign of a state on %i by %i, clear of the panel', async (w, h, aside) => {
    const { plantPlace } = await import('./fuelcell');
    for (const level of levels) {
      const { room, start, narrow } = plantPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };

      for (const [x, z] of [[PRESS.x, LANE.z], [BANKS[0]! - 0.6, -10], [BANKS[0]! + 0.6, LANE.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]]) {
        expect(at(x!, z!), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x!, z!), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('one clock for the saw, the press, the banks and the turret', () => {
  it('goes slowly, without a jump, and ends each lap where the next one begins', () => {
    for (const key of ['step', 'ram', 'blade', 'coil', 'tips', 'bell', 'head', 'size'] as const) {
      if (key !== 'step') expect(all.at(-1)![key], key).toBeCloseTo(all[0]![key]);
      all.slice(1, -1).forEach((b, i) => expect(Math.abs(b[key] - all[i]![key]) * 200 * TEMPO, key).toBeLessThan(2.7));
    }
    expect(batchAt(-1)).toEqual(batchAt(LAP - 1));
  });
  it('slices the crystal inside the saw, and brings the next one out of its closed box', () => {
    for (const b of all) if (b.size < 1) expect(b.crystal < SAW.mouth - 0.5 || b.crystal > SAW.bed + 0.5).toBe(true);
    // Most of the lap it is seen on its way.
    expect(all.filter((b) => b.crystal > SAW.mouth && b.crystal < SAW.bed + 0.4).length).toBeGreaterThan(all.length / 2);
    for (const b of all) if (b.cuts > 0.5) expect(b.crystal).toBeGreaterThan(8.7);
  });
  it('lays three slices and three silicon plates in turn, and never two on the same way', () => {
    expect(PLATES).toBe(6);
    for (const b of all) {
      const moving = b.plates.map((p, i) => ({ ...p, i, y: p.fall < 1 ? STACK_TOP + (FEED.y - STACK_TOP) * (1 - p.fall) : STACK_FOOT })).filter((p) => p.out && p.fall < 1);
      moving.forEach((p, i) => moving.slice(i + 1).forEach((q) => expect(Math.abs(p.x - q.x) > 2 * WAFER_RADIUS || Math.abs(p.y - q.y) > 0.08, `${b.t}`).toBe(true)));
      // The plate falls once its tongue is gone from under it, and the ram comes when all of them lie.
      if (b.ram > 0) expect(b.plates.every((p) => p.fall === 1)).toBe(true);
      if (b.step > 0 && b.step < 1) { expect(b.ram).toBe(0); expect(b.tongues).toEqual([0, 0]); }
    }
    for (const x of [FEED.left + WAFER_RADIUS, SAW.to]) expect(x).toBeLessThanOrEqual(SAW.to);
    expect(FEED.right + WAFER_RADIUS).toBeLessThan(MAGAZINE.to);
  });
  it('works one bank after the other, between closed bars, and gives a third at each', () => {
    let fired = 0;
    for (const b of all) {
      const lit = b.banks.filter((k) => k.light > 0);
      expect(lit.length).toBeLessThan(2);
      for (const k of lit) { fired++; expect(k.contact).toBeGreaterThan(0.99); expect(b.blade).toBe(1); }
      if (b.step > 0 && b.step < 1) for (const k of b.banks) expect(k.contact).toBe(0);
    }
    expect(fired).toBeGreaterThan(900);
    expect(CONTACT.down).toBeGreaterThan(STACK_TOP);
    for (let t = 0; t < LAP; t += 0.02) for (let k = 0; k < STACKS; k++) { const { x, given } = stackAt(k, t); if (x < BANKS[0]! - 0.02) expect(given).toBe(0); if (x > BANKS[2]! + 0.02) expect(given).toBeCloseTo(1); }
  });
  it('lets the coil go in one soft glow a lap', () => {
    const rises = all.slice(1).filter((b, i) => b.tips > 0.5 && all[i]!.tips <= 0.5).length;
    expect(rises).toBe(1);
    expect(LAP / TEMPO).toBeGreaterThan(10);
  });
  it('hands each stack and each seat over to the next place without a jump, lap after lap', () => {
    for (let k = 0; k + 1 < STACKS; k++) { const a = stackAt(k, LAP - 1e-6), b = stackAt(k + 1, LAP); expect(a.x).toBeCloseTo(b.x); expect(a.given).toBeCloseTo(b.given); }
    for (let j = 0; j < TURRET.places; j++) { const a = seatAt(j, LAP - 1e-6), b = seatAt((j + 1) % 6, LAP); expect(a.x).toBeCloseTo(b.x); expect(a.z).toBeCloseTo(b.z); expect([a.here, a.capped]).toEqual([b.here, b.capped]); }
  });
  it('shows and takes cells only under a bell that is down, and passes them in front', () => {
    for (let j = 0; j < TURRET.places; j++) for (let i = 1; i < all.length - 1; i++) {
      const was = seatAt(j, all[i - 1]!.t), now = seatAt(j, all[i]!.t);
      if (was.here !== now.here) { expect(all[i]!.bell).toBeGreaterThan(0.99); expect(Math.abs(Math.abs(now.x - TURRET.x) - TURRET.seat)).toBeLessThan(0.01); }
      if (was.capped !== now.capped) expect(Math.min(all[i]!.bell, all[i]!.head)).toBeGreaterThan(0.99);
      if (now.here && Math.abs(now.x - TURRET.x) < TURRET.seat - 0.01) expect(now.z).toBeGreaterThan(TURRET.z);
      if (all[i]!.step > 0 && all[i]!.step < 1) { expect(all[i]!.bell).toBe(0); expect(all[i]!.head).toBe(0); }
    }
    expect(BELL.up).toBeGreaterThan(TURRET.top + CELL.height + CELL.cap);
  });
  it('sets two cells or four on a seat, inside the bell', () => {
    for (const n of [2, 4]) { const at = seats(n); expect(at).toHaveLength(n); for (const [x, z] of at) expect(Math.hypot(x, z) + CELL.radius + 0.01).toBeLessThan(BELL.radius - 0.03); at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(2 * CELL.radius + 0.02))); }
  });
});

describe('the shift of the fuel cell plant', () => {
  const team = (level: number, making = false, seed = 'a') => plantShift(level, seed, making);
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const making of [false, true]) expect(team(level, making).shift.walkers.length).toBeGreaterThanOrEqual(crewShown(sampleFuelcell(level, 1).crew, level));
    expect(team(2).shift.walkers).toEqual(team(2).shift.walkers);
    expect(team(2).shift.walkers).not.toEqual(team(2, false, 'b').shift.walkers);
  });
  it('shows the jobs of the plant in the first six: the desk, the cases, the turret, a valve, the bench and the deck', () => {
    const first = team(1, true).shift.walkers.slice(0, 6), deeds = first.flatMap((w) => w.stops.map((s) => s.deed));
    for (const deed of ['work', 'lift', 'drop', 'valve', 'read']) expect(deeds, deed).toContain(deed);
    expect(first.some((w) => w.stops[0]!.y === DECK.y)).toBe(true);
    expect(first.some((w) => Math.abs(w.stops[1]!.x - endOf(1) - BENCH_DX) < 1)).toBe(true);
    expect(first.some((w) => Math.abs(w.stops[1]!.x - TURRET.x) < 1)).toBe(true);
  });
  it('gives each wheel and each console to one person', () => {
    for (const level of levels) {
      const { shift, wheels } = team(level);
      expect(wheels).toHaveLength(level > 1 ? 2 : 1);
      for (const id of wheels as WheelId[]) expect(shift.walkers.filter((w) => w.stops.some((s) => s.uses === id)), id).toHaveLength(1);
      for (const x of consolesAt(level)) expect(shift.walkers.filter((w) => w.stops.some((s) => s.touch && Math.abs(s.x - x) < 0.01)), String(x)).toHaveLength(1);
    }
  });
  it('gives everybody a place of their own under a lamp of their floor, reached from where the round begins', () => {
    for (const level of levels) for (const making of [false, true]) {
      const lamps = Object.entries(lampsAt(level)).map(([name, l]) => ({ ...l, floor: upstairs(name) ? DECK.y : 0 }));
      const { walkers } = team(level, making).shift, places = walkers.filter((w) => w.gather).map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops;
        expect([from.x, from.y, from.z]).toEqual([start!.x, start!.y, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(Math.min(...lamps.filter((l) => l.floor === (end.y ?? 0)).map((l) => Math.hypot(end.x - l.x, end.z - l.z))), String(end.x)).toBeLessThan(8);
        return end;
      });
      expect(walkers.length - places.length).toBe(making ? 1 : 0);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => { if ((a.y ?? 0) === (b.y ?? 0)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.x} and ${b.x}`).toBeGreaterThan(2 * PERSONAL); }));
    }
  });
  it('never sends anybody past the place where another one waits, or through the work of another', () => {
    for (const level of levels) {
      const ways = team(level).shift.walkers.map((w) => ({ y: w.stops[0]!.y ?? 0, from: w.stops[0]!.x, to: w.gather!.at(-1)!.x, a: Math.min(...w.stops.map((s) => s.x)), b: Math.max(...w.stops.map((s) => s.x)) }));
      ways.forEach((a, i) => ways.forEach((b, j) => {
        if (i === j || a.y !== b.y) return;
        expect(b.to > Math.min(a.from, a.to) - 0.5 && b.to < Math.max(a.from, a.to) + 0.5, `level ${level}: ${a.from} to ${a.to} meets ${b.to}`).toBe(false);
        expect(a.a > b.b + 0.7 || a.b < b.a - 0.7, `level ${level}: ${a.a} to ${a.b}, ${b.a} to ${b.b}`).toBe(true);
      }));
    }
  });
  it('has a real stair with a reading on both floors and only one person using it', () => {
    for (const l of levels) {
      const climbs = team(l).shift.walkers.filter((w) => w.stairs);
      expect(climbs).toHaveLength(1);
      expect(climbs[0]!.stairs).toBe(STAIRS);
      expect(STAIRS.count * STAIRS.rise).toBeCloseTo(DECK.y);
      expect(STAIRS.x + STAIRS.count * STAIRS.run).toBeCloseTo(DECK.from);
      const visits = climbs[0]!.stops.filter((s) => s.deed === 'read');
      expect(visits.map((s) => s.y ?? 0)).toEqual([DECK.y, 0]);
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

describe('the same three cells as on the colony', () => {
  it('keeps the height of the great cells and the spacing of their axes', () => {
    expect(BANK.long).toBeCloseTo(0.505 * 30);
    expect(BANK.radius).toBeCloseTo(0.088 * 30);
    expect(BANK.lean).toBeCloseTo(0.30);
    expect(BANKS).toHaveLength(3);
    for (const i of [1, 2]) expect(BANKS[i]! - BANKS[i - 1]!).toBeCloseTo(0.21 * 30);
    expect(TRANSFORMERS).toEqual(BANKS);
  });
});
