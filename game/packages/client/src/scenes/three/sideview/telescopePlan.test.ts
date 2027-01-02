/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §§18, 26, 33 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §§18, 26, 33 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { buildStructure } from '../colonyModels';
import { Round, WALK } from './rounds';
import { sampleTelescope } from './sampleRoom';
import { edgesOf, sideEdges, sweepOf } from './telescopeMount';
import { telescopeShift } from './telescopeCrew';
import {
  ARCHIVE, BENCH_X, benchHouse, COMPARE, CONTROL, DISH, DUTY, HAND_WHEEL, HOUSE, LANDING, levelBoard, LIGHT_TABLE, MAST, mirrorOver, MOUNT, onTable, PHASE, PITCH, POINTING, PORCH, roofOver, SIDE_DISH, SIDE_DISHES, STAIRS, SWEEP, TABLE, TANKS, telescopeRoom, TROUBLE, UNIT, WEATHER,
} from './telescopePlan';
import { telescopePlace } from './telescope';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, HEAD = 2.05, TAU = Math.PI * 2;
const walkersOf = (level: number, options: Parameters<typeof sampleTelescope>[1] = {}) => { const plan = sampleTelescope(level, options); return { plan, shift: telescopeShift(level, plan.id, plan.telescope!) }; };

describe('the size of the great dish', () => {
  it.each(levels)('level %i: is that of the dish of the colony, at fifteen metres for one unit', (level) => {
    const outside = buildStructure('telescope', level).getObjectByName('pivot')!, box = new T.Box3(), here = edgesOf(level);
    outside.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox!); } });
    for (const axis of ['x', 'y', 'z'] as const) for (const end of ['min', 'max'] as const) {
      const model = (box[end][axis] - (axis === 'y' ? MOUNT.from : 0)) * UNIT;
      // The model is made of flat pieces, ours of curved ones.
      expect(Math.abs(here[end][axis] - model), `${end} ${axis}: ${here[end][axis].toFixed(2)} for ${model.toFixed(2)}`).toBeLessThan(0.25);
    }
    expect(2 * DISH.rim).toBeCloseTo(10.8);
  });
  it('is five times the height of a person or more, on a ring that a person cannot reach', () => {
    const { min, max } = edgesOf(1);
    expect(max.x - min.x).toBeGreaterThan(5 * 1.75); expect(MOUNT.deck).toBeGreaterThan(2 * 1.75);
  });
  it('has the room of its whole turn, over both houses and over whoever stands on the landing', () => {
    for (const l of levels) {
      const swept = sweepOf(l), { height, depth } = telescopeRoom(l);
      expect(swept.radius).toBeLessThanOrEqual(SWEEP.radius); expect(swept.low).toBeGreaterThanOrEqual(SWEEP.low); expect(swept.high).toBeLessThanOrEqual(SWEEP.high);
      expect(MOUNT.z + SWEEP.radius).toBeLessThan(-1); expect(MOUNT.z - SWEEP.radius).toBeGreaterThan(-depth); expect(SWEEP.high).toBeLessThan(height);
      for (const [from, to] of [[CONTROL.from, CONTROL.to], [benchHouse(l).from, benchHouse(l).to], [PORCH.from, PORCH.to]] as const) expect(Math.min(Math.abs(from - MOUNT.x), Math.abs(to - MOUNT.x))).toBeGreaterThan(SWEEP.radius);
    }
    expect(HOUSE.over).toBeLessThan(SWEEP.low);
    expect(SWEEP.low).toBeGreaterThan(LANDING.y + HEAD + 0.15);
    expect(TELESCOPE_TURN).toBe(0.17);
  });
  it('leaves the two side dishes their own swing, under the great one and clear of the houses', () => {
    for (const [i, d] of SIDE_DISHES.entries()) {
      const { radius, high } = sideEdges(), left = d.x - radius, right = d.x + radius;
      expect(high).toBeLessThan(SWEEP.low); expect(2 * SIDE_DISH.rim).toBeCloseTo(2.97);
      expect(left, String(i)).toBeGreaterThan(CONTROL.to); expect(right, String(i)).toBeLessThan(benchHouse(3).from);
      expect(d.z - radius).toBeGreaterThan(-telescopeRoom(3).depth);
      // Clear of the porch and of the feet of the tripod.
      if (right > PORCH.from) expect(d.z + radius).toBeLessThan(PORCH.back);
      expect(Math.hypot(d.x - MOUNT.x, d.z - MOUNT.z)).toBeGreaterThan(MOUNT.foot + 0.5 + radius);
    }
  });
});

describe('the telescope in metres', () => {
  it('goes from what the sky gives, by the great dish, to what is kept of it', () => {
    for (const l of levels) {
      const order = [DUTY.x, ...(l > 1 ? [WEATHER.x] : []), TABLE.x, POINTING.x, CONTROL.to, ...(l > 2 ? [SIDE_DISHES[1]!.x] : []), MOUNT.x, ...(l > 1 ? [SIDE_DISHES[0]!.x, COMPARE.x] : []), BENCH_X, LIGHT_TABLE.x, ...(l > 2 ? [PHASE.x] : []), benchHouse(l).to, levelBoard(l).x];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(order.at(-1)).toBeLessThan(telescopeRoom(l).length);
    }
    expect(telescopeRoom(3).length).toBeGreaterThan(telescopeRoom(2).length);
    expect(LIGHT_TABLE.x).toBeGreaterThan(ARCHIVE.from);
    expect(MAST.height).toBeGreaterThan(HOUSE.over + 1.5); expect(MAST.x).toBeLessThan(MOUNT.x - SWEEP.radius);
    for (const x of TANKS.x) expect(Math.hypot(x - MOUNT.x, TANKS.z - MOUNT.z)).toBeGreaterThan(MOUNT.foot + 0.45 + TANKS.radius);
  });
  it('leans the table to the viewer, over the floor and under the roof', () => {
    const [, low, near] = onTable(0, TABLE.radius), [, high, far] = onTable(0, -TABLE.radius);
    expect(low).toBeCloseTo(0.74); expect(high).toBeLessThan(HOUSE.under - 0.2); expect(near).toBeGreaterThan(far); expect(far).toBeGreaterThan(HOUSE.back + 1);
    expect(STAIRS.count * STAIRS.rise).toBeCloseTo(LANDING.y); expect(HAND_WHEEL.x).toBeGreaterThan(MOUNT.x + 1.9);
    // The stairs of the model end 0.425 from its middle.
    expect(STAIRS.x - MOUNT.x).toBeCloseTo(0.425 * UNIT, 0);
  });
});

/** Where a point is on the screen, in pixels. */
const screenOf = (view: SideView, w: number, h: number) => {
  const s = view.shot();
  return (x: number, y: number, z: number) => { const k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; };
};
const opened = (level: number, w: number, h: number, aside: number) => { const { room, start, narrow } = telescopePlace(level), view = new SideView(room, start, narrow); view.aside = aside; view.resize(w, h); return view; };
/** The rim of the bowl at any bearing and at both ends of its tilt. */
function* rim() {
  for (let i = 0; i < 24; i++) for (const pitch of [-PITCH, PITCH]) for (let j = 0; j < 24; j++) {
    const yaw = DISH.yaw + (i / 24) * TAU, el = DISH.el - pitch, S = Math.sin(el), C = Math.cos(el), q = (j / 24) * TAU, a = DISH.rim * Math.cos(q), b = DISH.rim * Math.sin(q), h = DISH.rim ** 2 / DISH.f, w = -S * b + C * h;
    yield [MOUNT.x + a * Math.cos(yaw) + w * Math.sin(yaw), MOUNT.deck + DISH.c[1] + C * b + S * h, MOUNT.z - a * Math.sin(yaw) + w * Math.cos(yaw)] as const;
  }
}
/** The title of the page covers this much of the picture. */
const TITLE = 92;
const screens = [[1920, 1080, 345], [1920, 860, 345], [1440, 780, 345], [1152, 640, 314], [1024, 1366, 314], [915, 330, 314], [838, 610, 0], [390, 700, 0]] as const;

describe('the first view', () => {
  it.each(screens)('stands at the foot of the great dish on %i by %i: feet and ring are whole, clear of the keys', (w, h, aside) => {
    for (const level of levels) {
      const at = screenOf(opened(level, w, h, aside), w, h);
      for (const [x, y, z] of [[MOUNT.x - MOUNT.foot - 0.45, 0, MOUNT.z], [MOUNT.x + MOUNT.foot + 0.45, 0, MOUNT.z], [MOUNT.x - 1.8, MOUNT.deck, MOUNT.z], [MOUNT.x + 1.8, MOUNT.deck, MOUNT.z]] as const) {
        const [px, py] = at(x, y, z);
        expect(px, `${x} at level ${level}`).toBeGreaterThan(0); expect(px, `${x} at level ${level}`).toBeLessThan(w - aside);
        expect(py).toBeGreaterThan(TITLE); expect(py).toBeLessThan(h);
      }
    }
  });
  it.each([[1920, 1080, 345], [1920, 860, 345], [1440, 780, 345]] as const)('holds the whole dish at every bearing and every tilt on %i by %i, and the place of a trouble', (w, h, aside) => {
    const at = screenOf(opened(1, w, h, aside), w, h);
    for (const p of rim()) { const [x, y] = at(...p); expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(w - aside); expect(y, p.join()).toBeGreaterThan(0); }
    for (const s of [-1, 1]) { const [x, y] = at(TROUBLE.x + s * TROUBLE.hx, 0, TROUBLE.z); expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(w - aside); expect(y).toBeLessThan(h); }
  });
  it.each(screens)('climbs along the mount to the top of the bowl on %i by %i', (w, h, aside) => {
    const view = opened(1, w, h, aside);
    for (let i = 0; i < 8; i++) view.key('ArrowUp');
    const at = screenOf(view, w, h);
    // Where the first view is already the whole room, there is nothing to climb: the test above holds the dish.
    if (view.zoom > view.min + 0.05) for (const p of rim()) expect(at(...p)[1], p.join()).toBeGreaterThan(TITLE);
    for (let i = 0; i < 8; i++) view.key('ArrowDown');
    expect(screenOf(view, w, h)(MOUNT.x, 0, MOUNT.z)[1]).toBeLessThan(h);
  });
  it.each(screens)('shows the whole height at the smallest zoom on %i by %i', (w, h, aside) => {
    const view = opened(1, w, h, aside);
    for (let i = 0; i < 12; i++) view.key('-');
    const at = screenOf(view, w, h);
    expect(view.zoom).toBe(view.min);
    for (const p of rim()) expect(at(...p)[1]).toBeGreaterThan(0);
    expect(at(MOUNT.x, 0, 0)[1]).toBeLessThan(h);
  });
});

describe('the people of the telescope', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) { const { plan, shift } = walkersOf(level); expect(shift.walkers).toHaveLength(crewShown(plan.crew, level)); }
    expect(walkersOf(2).shift).toEqual(walkersOf(2).shift);
    expect(walkersOf(2).shift).not.toEqual(walkersOf(2, { id: 'b' }).shift);
  });
  it('works under a roof or under the bowl, whatever the bearing, so that rain and snow stop nobody', () => {
    for (const level of levels) for (const w of walkersOf(level).shift.walkers) {
      const round = new Round(w.stops, w.pace ?? WALK);
      for (let t = 0; t < round.lap; t += 0.2) {
        const { x, y, z, moving } = round.at(t);
        if (roofOver(level, x, z) !== null) { expect(y + HEAD).toBeLessThan(HOUSE.under); continue; }
        // In the open there are only the steps, and the landing at their top.
        expect(w.stairs, `${x.toFixed(1)} ${z.toFixed(1)} at level ${level}`).toBeDefined();
        expect(Math.abs(z - MOUNT.z)).toBeLessThan(0.45); expect(y + HEAD).toBeLessThan(SWEEP.low);
        if (moving) continue;
        for (let a = 0; a < 48; a++) for (const pitch of [-PITCH, 0, PITCH]) expect(mirrorOver(x - MOUNT.x, z - MOUNT.z, (a / 48) * TAU, pitch), `bearing ${a}, ${x.toFixed(2)}`).not.toBeNull();
      }
    }
  });
  it('starts with whoever points the dish, plots and climbs', () => {
    const { walkers } = walkersOf(1).shift;
    expect(walkers[0]!.stops.some((s) => s.touch?.flat && s.face === Math.PI / 2)).toBe(true);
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
