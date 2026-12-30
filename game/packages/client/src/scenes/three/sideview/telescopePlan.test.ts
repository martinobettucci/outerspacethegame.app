/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { Round, WALK } from './rounds';
import { sampleTelescope } from './sampleRoom';
import { RIM_LOW, sweepOf } from './telescopeMount';
import { telescopeShift } from './telescopeCrew';
import {
  ARCHIVE, BENCH_X, COMPARE, DUTY, gapsOf, HAND_WHEEL, LANDING, levelBoard, LIGHT_TABLE, MAST, MOUNT, onTable, OPENING, PHASE, POINTING, SIDE_DISHES, STAIRS, SWEEP, TABLE, TANKS, telescopeRoom, TROUBLE, WEATHER,
} from './telescopePlan';
import { telescopePlace } from './telescope';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, HEAD = 2.05;
const walkersOf = (level: number, options: Parameters<typeof sampleTelescope>[1] = {}) => { const plan = sampleTelescope(level, options); return { plan, shift: telescopeShift(level, plan.id, plan.telescope!) }; };

describe('the telescope in metres', () => {
  it('goes from what the sky gives to what is kept of it, then to what each level adds', () => {
    for (const l of levels) {
      const order = [DUTY.x, TABLE.x, MOUNT.x, POINTING.x, BENCH_X, LIGHT_TABLE.x, ...(l > 1 ? [COMPARE.x, SIDE_DISHES[0]!.x, WEATHER.x] : []), ...(l > 2 ? [SIDE_DISHES[1]!.x, PHASE.x, ...TANKS.x, levelBoard(l).x - 0.1, MAST.x] : [levelBoard(l).x])];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(order.at(-1)).toBeLessThan(telescopeRoom(l).length);
    }
    for (const l of [2, 3]) { expect(telescopeRoom(l).length).toBeGreaterThan(telescopeRoom(l - 1).length + 5); expect(telescopeRoom(l).height).toBeGreaterThan(telescopeRoom(l - 1).height); }
    expect(LIGHT_TABLE.x).toBeGreaterThan(ARCHIVE.from);
  });
  it('gives the dish the room of its whole turn', () => {
    for (const l of levels) {
      const swept = sweepOf(l), { height, depth } = telescopeRoom(l);
      expect(swept.radius).toBeLessThanOrEqual(SWEEP.radius); expect(swept.low).toBeGreaterThanOrEqual(SWEEP.low); expect(swept.high).toBeLessThanOrEqual(SWEEP.high);
      expect(MOUNT.z + SWEEP.radius).toBeLessThan(-3.9); expect(MOUNT.z - SWEEP.radius).toBeGreaterThan(-depth + 1.1); expect(SWEEP.high).toBeLessThan(height - 2.4);
    }
    // It passes over the head of whoever stands on the landing.
    expect(RIM_LOW).toBeGreaterThan(LANDING.y + HEAD + 0.3);
    expect(MOUNT.x + SWEEP.radius).toBeLessThan(STAIRS.x);
    // The opening frames the whole turn, and one speed serves the colony and the hall.
    expect(OPENING.width).toBeGreaterThan(2 * SWEEP.radius); expect(OPENING.height).toBeGreaterThan(SWEEP.high); expect(gapsOf(1)).toEqual([OPENING]);
    expect(TELESCOPE_TURN).toBe(0.17);
  });
  it('leans the table to the hall, over the floor and under the eye', () => {
    const [, low, near] = onTable(0, TABLE.radius), [, high, far] = onTable(0, -TABLE.radius);
    expect(low).toBeCloseTo(0.75); expect(high).toBeLessThan(5); expect(near).toBeGreaterThan(far);
    expect(STAIRS.count * STAIRS.rise).toBeCloseTo(LANDING.y); expect(HAND_WHEEL.x).toBeGreaterThan(LANDING.from + 0.2);
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the table, the whole dish and the place of a trouble on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = telescopePlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[TABLE.x - TABLE.radius, TABLE.z], [MOUNT.x + 4.1, MOUNT.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('the people of the telescope', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) { const { plan, shift } = walkersOf(level); expect(shift.walkers).toHaveLength(crewShown(plan.crew, level)); }
    expect(walkersOf(2).shift).toEqual(walkersOf(2).shift);
    expect(walkersOf(2).shift).not.toEqual(walkersOf(2, { id: 'b' }).shift);
  });
  it('never puts a head in the sweep of the dish, and nobody under it but whoever works the hand drive', () => {
    for (const level of levels) for (const w of walkersOf(level).shift.walkers) {
      const round = new Round(w.stops, w.pace ?? WALK);
      for (let t = 0; t < round.lap; t += 0.2) {
        const { x, y, z } = round.at(t), under = Math.hypot(x - MOUNT.x, z - MOUNT.z) < SWEEP.radius;
        if (!under) continue;
        expect(y + HEAD).toBeLessThan(RIM_LOW);
        expect(w.stairs, `${x.toFixed(1)} ${z.toFixed(1)}`).toBeDefined();
        // Between the two rails of the steps, then of the landing.
        expect(Math.abs(z - MOUNT.z)).toBeLessThan(0.45);
      }
    }
  });
  it('starts with whoever points the dish, plots and climbs', () => {
    const { walkers } = walkersOf(1).shift;
    expect(walkers[0]!.stops.some((s) => s.touch?.flat && s.face === -Math.PI / 2)).toBe(true);
    expect(walkers[1]!.stops.some((s) => s.deed === 'signal')).toBe(true);
    expect(walkers[2]!.stops.filter((s) => s.uses === 'drive')).toHaveLength(2);
    expect(Math.max(...walkers[2]!.stops.map((s) => s.y ?? 0))).toBe(LANDING.y);
  });
  it('lays hands on the keys of the bench only while its order advances', () => {
    const maker = (options: Parameters<typeof sampleTelescope>[1]) => walkersOf(1, options).shift.walkers[3]!.stops.some((s) => s.touch);
    expect(maker({})).toBe(true); expect(maker({ order: 'paused' })).toBe(false); expect(maker({ item: '' })).toBe(false);
  });
  it('keeps the places of two people apart', () => {
    for (const level of levels) {
      const { walkers } = walkersOf(level).shift;
      walkers.forEach((a, i) => walkers.slice(i + 1).forEach((b) => { for (const p of a.stops) for (const q of b.stops) if (p.rest && q.rest && (p.y ?? 0) === (q.y ?? 0)) expect(Math.hypot(p.x - q.x, p.z - q.z), `${p.x} ${p.z} / ${q.x} ${q.z}`).toBeGreaterThan(PERSONAL); }));
    }
  });
});
