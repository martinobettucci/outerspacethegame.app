/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 | docs/ANIMATION.md §18 */
import { buildableSizes } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { buildStructure } from '../colonyModels';
import { partsOf } from '../jointSkin';
import { sampleYard } from './sampleRoom';
import { HULL_METRES } from './sidePlan';
import { SideView } from './view';
import { yardPlace } from './yard';
import { shareLamps, yardShift } from './yardCrew';
import { gaugeAt, haulAt, haulOf, passOf, ROLL_LAP, rolledAt, weldAt } from './yardMoves';
import { BAY, BAYS, beamOf, BENCH, canopyOf, CRANE, DECK, deskAt, easelsAt, GAUGE, gaugeSpan, HOUSE, jibMast, KEEL, lampsAt, levelBoard, PORTAL, railOf, ROLLS, roofOver, ROSTER, shownOf, SLIP, slipOf, STAND, standsAt, sternOf, stockAt, tailOf, TOWER, towerOf, troubleAt, WALL, yardRoom } from './yardPlan';

const levels = [1, 2, 3] as const, HERTZ = 50;
/** Two people who walk side by side need this much between their middles. */
const SHOULDERS = 0.66;

describe('the shipyard in metres', () => {
  it('has a slip as long as the largest hull that its level can build, and a yard as long as that slip needs', () => {
    for (const l of levels) {
      expect(slipOf(l)).toBe(Math.max(...buildableSizes(l).map((s) => HULL_METRES[s])));
      expect(yardRoom(l).length).toBeGreaterThan(sternOf(l) + 12);
    }
    expect(slipOf(1)).toBe(slipOf(2));
    expect(yardRoom(3).height).toBeGreaterThan(yardRoom(2).height);
  });
  it('is out in the open: nothing over the slip, the stores, the desk and the easels', () => {
    for (const l of levels) {
      for (let x = SLIP.bow; x <= sternOf(l); x += 0.5) for (const z of [SLIP.z - 6, SLIP.z, SLIP.z + 6]) expect(roofOver(l, x, z)).toBe(DECK);
      for (const p of [...BAYS.map((b) => ({ x: b.x, z: BAY.z })), deskAt(), ...easelsAt(l), ROSTER, levelBoard(l)]) expect(roofOver(l, p.x, p.z), `${p.x}`).toBeNull();
      // A real shelter over the bench and over the plans, and nowhere else but under the plates of a hull.
      expect(roofOver(l, tailOf(l) + BENCH.dx, BENCH.z)).toBe(canopyOf(l).over); expect(roofOver(l, 3.5, -12)).toBe(DECK + HOUSE.over);
      expect(roofOver(l, 20, SLIP.z, { from: 15, to: 30, near: -16, far: -24, y: 5 })).toBe(5);
    }
  });
  it('keeps where they were the bays, the bow, the desk and the engine of the level before', () => {
    expect(new Set(levels.map((l) => tailOf(l) - sternOf(l))).size).toBe(1);
    expect(easelsAt(3).slice(0, 1)).toEqual(easelsAt(1));
    expect(easelsAt(2)).toEqual(easelsAt(1));
    expect(easelsAt(3)).toHaveLength(2);
    for (const l of levels) {
      const order = [ROSTER.x, ...BAYS.map((b) => b.x).sort((a, b) => a - b), SLIP.bow, sternOf(l), tailOf(l) + STAND.dx, tailOf(l) + BENCH.dx, ...(l > 1 ? [tailOf(l) + ROLLS.dx] : []), yardRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(levelBoard(l).x).toBeLessThan(yardRoom(l).length);
    }
  });
  it('keeps the feet of the portal, the strip of the crane and the blocks clear of each other', () => {
    expect(PORTAL.front).toBeLessThan(CRANE.far - 0.5); expect(WALL.slip).toBeLessThan(CRANE.far);
    expect(BAY.z - BAY.depth / 2).toBeGreaterThan(CRANE.far);
    expect(Math.min(...Object.values(KEEL))).toBeGreaterThan(1.2);
    for (const s of [...standsAt, ...levels.flatMap(easelsAt), deskAt(), troubleAt()]) expect(s.z).toBeGreaterThan(CRANE.near);
  });
});

/** Metres of one unit of the colony at the third level. */
const UNIT = 36;
describe('the same yard as on the colony', () => {
  /** Edges of one named piece of the model, whichever meshes draw it. */
  const span = (model: T.Object3D, name: string) => {
    const box = new T.Box3(), v = new T.Vector3();
    model.traverse((o) => { if (o instanceof T.Mesh) for (const part of partsOf(o)) if (part.name === name) { const at = (o.geometry as T.BufferGeometry).getAttribute('position'); for (let i = part.first; i < part.first + part.count; i++) box.expandByPoint(v.fromBufferAttribute(at, i)); } });
    return box;
  };
  it('has the portal across the hull, its feet and its beam at the size of the model', () => {
    const model = buildStructure('shipyard', 3), box = span(model, 'bridge'), size = box.getSize(new T.Vector3());
    // It stands across: far deeper than long, there as here.
    expect(size.z).toBeGreaterThan(size.x * 2);
    expect(Math.abs((PORTAL.front - PORTAL.back) - 0.496 * UNIT)).toBeLessThan(1.1);
    expect(Math.abs(beamOf(3) - 0.38 * UNIT)).toBeLessThan(1.6);
    expect(PORTAL.front - PORTAL.back).toBeGreaterThan(4 * PORTAL.base);
  });
  it('has the high crane at the back on the left and the lower one on the right, both over the portal', () => {
    for (const l of levels) {
      const high = DECK + towerOf(l), top = DECK + beamOf(l);
      expect(TOWER.x).toBeLessThan(SLIP.bow); expect(TOWER.z).toBeLessThan(PORTAL.back); expect(jibMast(l)).toBeGreaterThan(sternOf(l));
      expect(high).toBeGreaterThan(railOf(l) + 3); expect(railOf(l)).toBeGreaterThan(top + 1);
      // The jib reaches from its mast over the whole hull to the last bay.
      expect(CRANE.from).toBeLessThan(BAYS[0].x - 1);
    }
    // 0.799 and 0.699 of a unit over a deck at 0.09.
    expect(Math.abs(towerOf(3) - 0.71 * UNIT)).toBeLessThan(2.2); expect(Math.abs(railOf(3) - DECK - 0.61 * UNIT)).toBeLessThan(5.5);
  });
  it('has the control house at the front on the left, and the rail of the gauge along the largest hull', () => {
    expect(HOUSE.to).toBeLessThan(SLIP.bow); expect(HOUSE.front).toBeGreaterThan(PORTAL.back);
    const { from, to } = gaugeSpan(3);
    expect(from).toBeLessThan(SLIP.bow); expect(to).toBeGreaterThan(sternOf(3)); expect(GAUGE.z).toBeLessThan(PORTAL.back);
  });
});

describe('the first view', () => {
  const look = (level: number, w: number, h: number, aside: number) => {
    const { room, start, narrow, deep } = yardPlace(level), view = new SideView(room, start, narrow, deep);
    view.aside = aside; view.resize(w, h);
    const s = view.shot(), k = (z: number) => (s.distance / (s.distance - z)) * (h / s.tall);
    return { x: (x: number, z: number) => w / 2 + (x - s.x) * k(z), y: (y: number, z: number) => h / 2 - ((s.eye - s.middle) * h) / s.tall - (y - s.eye) * k(z), person: 1.8 * k(-6.2) };
  };
  it.each([[1440, 780, 0], [1440, 780, 345], [1920, 860, 345], [1920, 1080, 0], [2560, 1300, 345], [1280, 720, 0]] as const)('holds the whole hull and the whole portal at every size of hull on %i by %i, with the people small beside them', (w, h, aside) => {
    for (const level of levels) for (const size of buildableSizes(level)) {
      const at = look(level, w, h, aside), bow = SLIP.bow, stern = SLIP.bow + HULL_METRES[size], cap = DECK + beamOf(level) + 0.7;
      for (const x of [bow - 1.2, stern + 1.2]) for (const z of [PORTAL.front, SLIP.z, PORTAL.back]) { expect(at.x(x, z), `${size} at level ${level}: ${x}`).toBeGreaterThan(0); expect(at.x(x, z), `${size} at level ${level}: ${x}`).toBeLessThan(w); }
      // The keys of the view hide the lower corner only: the hull lies over them.
      if (aside) expect(at.y(DECK, SLIP.z)).toBeLessThan(h - 194);
      for (const z of [PORTAL.front, PORTAL.back]) { expect(at.y(cap, z), `beam at level ${level}`).toBeGreaterThan(0); expect(at.y(DECK, z)).toBeLessThan(h); }
      // The yard at its foot is in the picture too, and a person is a seventh of the portal or less.
      expect(at.y(0, -4.7)).toBeLessThan(h);
      expect(at.person).toBeLessThan((at.y(DECK, PORTAL.front) - at.y(cap, PORTAL.front)) / 4); expect(at.person).toBeGreaterThan(50);
    }
  });
  it.each([[1152, 640, 314], [915, 330, 314], [844, 390, 0], [390, 700, 0]] as const)('climbs from the foot of the gantry to its beam on %i by %i, where the picture is too small for both', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow, deep } = yardPlace(level), view = new SideView(room, start, narrow, deep), cap = DECK + beamOf(level) + 0.7;
      view.aside = aside; view.resize(w, h);
      const y = (up: number) => { const s = view.shot(), k = (s.distance / (s.distance - PORTAL.front)) * (h / s.tall); return h / 2 - ((s.eye - s.middle) * h) / s.tall - (up - s.eye) * k; };
      expect(y(DECK), `foot at level ${level}`).toBeLessThan(h); expect(y(DECK)).toBeGreaterThan(0);
      for (let i = 0; i < 12; i++) view.key('ArrowUp');
      expect(y(cap), `beam at level ${level}`).toBeGreaterThan(0); expect(y(cap)).toBeLessThan(h);
      for (let i = 0; i < 12; i++) view.key('ArrowDown');
      expect(y(DECK), `foot again at level ${level}`).toBeLessThan(h);
    }
  });
  it.each([[1440, 780, 0], [1920, 860, 345], [2560, 860, 345], [1152, 640, 314], [915, 330, 314], [844, 390, 0], [390, 700, 0]] as const)('shows the bow and the sign of a state on %i by %i', (w, h, aside) => {
    for (const level of levels) {
      const at = look(level, w, h, aside), site = troubleAt();
      for (const [x, z] of [[Math.max(SLIP.bow + 1, w < 500 ? 17 : 0), SLIP.z], [site.x, site.z]] as const) { expect(at.x(x, z), `${x} at level ${level}`).toBeGreaterThan(0); expect(at.x(x, z), `${x} at level ${level}`).toBeLessThan(w - aside); }
      expect(at.y(0, site.z)).toBeLessThan(h); expect(at.y(1.1, site.z)).toBeGreaterThan(0);
    }
  });
});

describe('the clocks of the machines', () => {
  it.each([0.3, 2, 6])('weld a seam of %d metres: the tip comes down on the spot, goes slowly, and moves back in the air', (length) => {
    const { lap } = passOf(length), all = Array.from({ length: Math.ceil(lap * HERTZ) + 1 }, (_, i) => weldAt(i / HERTZ, length));
    all.slice(1).forEach((b, i) => {
      const a = all[i]!, far = Math.abs(b.far - a.far) * HERTZ;
      expect(far).toBeLessThan(b.lift > 0.02 ? 1.4 : 0.45);
      if (Math.abs(b.lift - a.lift) > 1e-6) expect(far).toBeLessThan(0.02);
      if (b.on && b.lift < 1e-6) expect(b.far).toBeLessThanOrEqual(length + 1e-9);
    });
    expect(all.some((a) => a.on && a.lift === 0 && a.far > length / 2)).toBe(true);
    expect(weldAt(lap - 1e-6, length).far).toBeCloseTo(weldAt(0, length).far, 3);
  });
  it.each([6, 30])('carry a plate over %i metres: along the rail only with the hook up, full from the bay to the holder', (way) => {
    const { lap } = haulOf(way), all = Array.from({ length: Math.ceil(lap * HERTZ) }, (_, i) => haulAt(i / HERTZ, way));
    all.slice(1).forEach((b, i) => {
      const a = all[i]!;
      if (Math.abs(b.way - a.way) > 1e-6) expect(b.down).toBeLessThan(1e-3);
      expect(Math.abs(b.way - a.way) * way * HERTZ).toBeLessThan(2.2);
      if (a.full !== b.full) { expect(b.down).toBeGreaterThan(0.99); expect(b.way).toBeCloseTo(b.full ? 0 : 1, 3); }
    });
    expect(haulAt(lap - 1e-6, way).way).toBeCloseTo(0, 3);
  });
  it('roll a plate to and fro inside the table, and take the gauge along the hull and back', () => {
    for (let t = 0; t < ROLL_LAP; t += 0.1) expect(Math.abs(rolledAt(t))).toBeLessThanOrEqual(1.05 + 1e-9);
    expect(rolledAt(ROLL_LAP - 1e-6)).toBeCloseTo(rolledAt(0), 3);
    const all = Array.from({ length: 461 }, (_, i) => gaugeAt(i / 10, 46));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(-1e-9); expect(Math.max(...all)).toBeCloseTo(1, 2);
    all.slice(1).forEach((b, i) => expect(Math.abs(b - all[i]!)).toBeLessThan(0.02));
  });
});

describe('what the bays hold', () => {
  it('keeps one thing on show as long as something is left, and never more than its places', () => {
    for (const bay of [0, 1, 2]) {
      const all = stockAt(bay).length;
      expect([0, 1e-6, 1, 7].map((share) => shownOf(share, all))).toEqual([0, 1, all, all]);
      for (const p of stockAt(bay)) { expect(Math.abs(p.x - BAYS[bay]!.x)).toBeLessThan(BAYS[bay]!.width / 2); expect(p.y).toBeLessThan(BAY.top); }
    }
  });
});

describe('the crew', () => {
  const shifts = levels.flatMap((level) => (['cargo m', null] as const).map((hull) => { const plan = sampleYard(level, { hull }); return [level, hull ?? 'no hull', yardShift(level, 'a', plan.yard), plan] as const; }));
  it.each(shifts)('level %i, %s: has a place for everybody who may be shown, and nobody works under the crane', (level, _, { walkers }, plan) => {
    expect(walkers.length).toBeGreaterThanOrEqual(crewShown(plan.crew!, level));
    for (const w of walkers) {
      expect(w.gather!.length).toBeGreaterThan(2);
      // Everybody keeps their own floor: up on the deck or down at its foot, never in the wall between them.
      for (const s of [...w.stops, ...w.gather!]) expect(s.z < (s.x < tailOf(level) + 0.2 ? WALL.slip : WALL.room), `${s.x} ${s.z}`).toBe(s.y === DECK);
      expect(w.gather![0]).toMatchObject({ x: w.stops[0]!.x, z: w.stops[0]!.z });
      expect(w.stops[0]!.uses ?? w.stops[0]!.touch).toBeUndefined();
      // The strip of the crane reaches from the bays to the stern: whoever stands in it is past its end.
      for (const s of [...w.stops, ...w.gather!]) if (s.z < CRANE.near && s.z > CRANE.far) expect(s.x, `${s.x} ${s.z}`).toBeGreaterThan(sternOf(level) + 1.6);
    }
  });
  it.each(shifts)('level %i, %s: each way to a lamp is free, whatever the moment they leave', (_, __, { walkers }) => {
    const way = (w: (typeof walkers)[number]) => w.gather!.slice(1).flatMap((b, i) => { const a = w.gather![i]!, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08); return Array.from({ length: n + 1 }, (_, k) => [a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n] as const); });
    const ways = walkers.map(way), close: string[] = [];
    ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => { const near = Math.min(...a.flatMap((p) => b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))); if (near < SHOULDERS) close.push(`${i} and ${i + 1 + j}: ${near.toFixed(2)}`); }));
    expect(close).toEqual([]);
  });
  it('takes the nearest lamps in the order of the lane, four people at most under one', () => {
    for (const [level, , { walkers }] of shifts) {
      const { front } = lampsAt(level), lane = walkers.filter((w) => w.gather!.at(-1)!.z === -2).sort((a, b) => a.stops[0]!.x - b.stops[0]!.x), to = lane.map((w) => w.gather!.at(-1)!.x);
      expect([...to].sort((a, b) => a - b)).toEqual(to);
      for (const l of front) expect(to.filter((x) => Math.abs(x - l.x) < 2.7).length).toBeLessThanOrEqual(4);
      for (const x of to) expect(Math.min(...front.map((l) => Math.abs(l.x - x)))).toBeLessThan(2.7);
    }
    const one = [{ stops: [{ x: 4, z: -4 }], pace: 1 }] as unknown as Parameters<typeof shareLamps>[0];
    shareLamps(one, [{ x: 20 }, { x: 5 }]);
    expect(one[0]!.gather!.at(-1)!.x).toBe(5);
  });
});
