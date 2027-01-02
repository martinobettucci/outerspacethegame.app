/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.230, 14.237 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
import { PROBE } from '@atg/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { buildStructure } from '../colonyModels';
import { probePlace } from './probe';
import { probeShift } from './probeCrew';
import {
  BENCH, BOOSTER, CONSOLE, CONTROL, COUPLING, CRADLE, CRANE, DUTY, FOLD, GALLERY, HOUSE, HULL, lampsAt, LAPS, levelBoard, MAST, OPTICS, ORE, PAD, probeRoom, RACK, RAMP, rampAt, reachOf, roofOver, SECOND, SILICON, SPAN, SPHERES, storeHouse, stroke, testsAt, TOWER, TRACK, TRESTLE, TROUBLE, UNIT, WINCH,
} from './probePlan';
import { Round, WALK } from './rounds';
import { sampleProbe } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const, HEAD = 2.05, team = (level: number, making = false, seed = 'a') => probeShift(level, seed, making).walkers;
type Spot = { x: number; y?: number; z: number };
/** Every place of a way, a quarter of a second apart, then of the way to the lamp. */
const steps = (w: ReturnType<typeof team>[number]): Spot[] => {
  const r = new Round(w.stops, w.pace ?? WALK), round = Array.from({ length: Math.max(1, Math.min(2000, Math.ceil(r.lap * 4))) }, (_, i) => r.at(i / 4));
  return [...round, ...(w.gather ?? []).slice(1).flatMap((b, i) => { const a = w.gather![i]!, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2); return Array.from({ length: n + 1 }, (_, q) => ({ x: a.x + ((b.x - a.x) * q) / n, y: b.y, z: a.z + ((b.z - a.z) * q) / n })); })];
};

/** Every corner of the building of the colony, in its own units. */
function corners(level: number) {
  const out: T.Vector3[] = [], root = buildStructure('probe_pad', level), m = new T.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const at = o.geometry.getAttribute('position') as T.BufferAttribute, put = (w: T.Matrix4) => { for (let i = 0; i < at.count; i++) out.push(new T.Vector3().fromBufferAttribute(at, i).applyMatrix4(w)); };
    if (o instanceof T.InstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); put(m.premultiply(o.matrixWorld)); } else put(o.matrixWorld);
  });
  return out;
}

describe('the size of the pad', () => {
  /** The middle of the table and of the tower on the model. */
  const px = 0.08, pz = -0.04, tx = -0.28;
  const far = (all: T.Vector3[], x: number, z: number, low: number, high: number, within: number) => UNIT * Math.max(...all.filter((v) => v.y >= low && v.y <= high).map((v) => Math.hypot(v.x - x, v.z - z)).filter((d) => d < within));
  it.each(levels)('level %i: table, boosters, tower and crane are those of the building of the colony, at fifteen metres for one unit', (level) => {
    const all = corners(level), high = (x: number, z: number, r: number) => (Math.max(...all.filter((v) => Math.hypot(v.x - x, v.z - z) < r).map((v) => v.y)) - 0.083) * UNIT;
    // The model is made of flat pieces, and its bands stand out a little.
    expect(Math.abs(far(all, px, pz, 0.29, 0.31, 0.056) - BOOSTER.radius)).toBeLessThan(0.1);
    expect(Math.abs(far(all.filter((v) => v.x < px && v.z < pz), px, pz, 0.12, 0.14, 0.16) - PAD.radius)).toBeLessThan(0.2);
    expect(PAD.x - TOWER.x).toBeCloseTo((px - tx) * UNIT);
    expect(UNIT * (Math.max(...all.filter((v) => v.y > 0.81 && v.y < 0.85).map((v) => v.x)) - tx)).toBeCloseTo(CRANE.to - TOWER.x, 0);
    expect(Math.abs(high(tx, pz, 0.02) - (CRANE.y + 1.15))).toBeLessThan(0.15);
    expect(UNIT * (tx - Math.min(...all.filter((v) => v.y > 0.6 && v.y < 0.7 && v.x < tx).map((v) => v.x)))).toBeCloseTo(TOWER.half, 0);
    const second = far(all, px - 0.0707, pz + 0.0707, 0.29, 0.31, 0.0435);
    if (level > 1) { expect(Math.abs(second - SECOND.radius)).toBeLessThan(0.1); expect(Math.abs(high(-0.38, 0.11, 0.035) - 0.099 * UNIT)).toBeLessThan(0.1); expect(2 * SPHERES.radius).toBeCloseTo(0.084 * UNIT); }
    if (level > 2) { expect(Math.abs(high(0.33, -0.33, 0.02) - MAST.top - 0.15)).toBeLessThan(0.15); expect(Math.hypot(MAST.x - PAD.x, MAST.z - PAD.z)).toBeCloseTo(Math.hypot(0.25, 0.29) * UNIT, 1); }
  });
  it('is far taller than a person: the table alone goes to the hip, the crane to seven times their height', () => {
    expect(PAD.top).toBeGreaterThan(0.9); expect(CRANE.y).toBeGreaterThan(6 * 1.75); expect(CRADLE.seat + HULL[1].long).toBeGreaterThan(4 * 1.75);
    expect(2 * SPAN).toBeGreaterThan(4 * 1.75); expect(CRANE.y + 1.3).toBeLessThan(probeRoom(1).height);
  });
  it('has nothing over the pad but the beam of its crane, and only low houses at the foot of the tower', () => {
    for (const l of levels) {
      for (let x = CRADLE.x - CRADLE.clear.x; x <= CRADLE.x + CRADLE.clear.x; x += 0.4) for (let z = -probeRoom(l).depth; z < 0; z += 0.4) expect(roofOver(l, x, z), `${x} ${z}`).toBeNull();
      expect(CONTROL.over).toBeLessThan(BOOSTER.top); expect(storeHouse(l).over).toBeLessThan(CRADLE.grip); expect(CONTROL.to).toBeLessThan(TOWER.x);
      expect(roofOver(l, TRESTLE.x, TRESTLE.z)).toBe(CONTROL.over); expect(roofOver(l, ORE.x, ORE.z)).toBe(storeHouse(l).over); expect(roofOver(l, levelBoard(l).x, levelBoard(l).z)).toBeNull();
    }
  });
});

describe('the probe pad in metres', () => {
  it('goes from the duty board by the control house, the tower and the pad to the stores and the level plate', () => {
    for (const l of levels) {
      const order = [CONTROL.from, DUTY.x, TRESTLE.x, BENCH.x, CONSOLE.x, CONTROL.to, WINCH.x, TOWER.x, CRADLE.x, TRACK.cart, storeHouse(l).from, ...RACK.x, ORE.x, SILICON.x, ...(l > 1 ? [OPTICS.desk.x, OPTICS.from, OPTICS.to] : []), ...(l > 2 ? [COUPLING.desk.x, COUPLING.x] : []), storeHouse(l).to, levelBoard(l).x, probeRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });
  it('adds a bay at each level, and moves nothing', () => {
    for (const l of [2, 3]) {
      expect(probeRoom(l).length).toBeGreaterThan(probeRoom(l - 1).length + 5); expect(probeRoom(l).height).toBe(probeRoom(1).height);
      expect({ ...storeHouse(l), to: 0 }).toEqual({ ...storeHouse(l - 1), to: 0 }); expect(lampsAt(l).slice(0, lampsAt(l - 1).length)).toEqual(lampsAt(l - 1));
    }
  });
  it('has a place for a lamp of every start of a day, on the kerb before the pad and apart from each other', () => {
    for (const all of PROBE.startsPerDay.pad) {
      const x = Array.from({ length: all }, (_, i) => rampAt(i, all));
      expect(x[0]! - 0.2).toBeGreaterThan(CONTROL.to); expect(x.at(-1)! + 0.2).toBeLessThan(storeHouse(1).from);
      for (let i = 1; i < all; i++) expect(x[i]! - x[i - 1]!).toBeGreaterThan(0.4);
      expect((x[0]! + x.at(-1)!) / 2).toBeCloseTo(PAD.x);
    }
    // Before the rails, where nobody walks.
    expect(RAMP.z).toBeGreaterThan(TRACK.z + TRACK.gauge + 0.4);
  });
  it('leaves the probe free of the crane, of the tower and of its neighbours', () => {
    for (const l of levels) {
      expect(CRADLE.seat + HULL[l].long).toBeLessThan(CRANE.low - 0.3); expect(RACK.seat + HULL[l].long).toBeLessThan(RACK.head - 0.3);
      for (const arm of [0, 1]) expect(reachOf(arm, l) - TOWER.back).toBeGreaterThan(TOWER.x + TOWER.half + 1);
    }
    expect(SPAN).toBeLessThan(CRADLE.clear.x - 0.2); expect(CRADLE.z - Math.sin(FOLD) * SPAN).toBeGreaterThan(CRADLE.clear.back + 0.2);
    expect(CRADLE.x - SPAN).toBeGreaterThan(TOWER.x + TOWER.half); expect(MAST.x - CRADLE.x).toBeGreaterThan(SPAN + 0.5);
    expect(TRACK.from).toBeGreaterThan(CONTROL.to); expect(TRACK.to).toBeLessThan(storeHouse(1).from);
  });
});

describe('the tests of the stand', () => {
  it('starts and ends each of them at rest, at the time of the colony', () => {
    for (const lap of Object.values(LAPS)) { expect(stroke(0, lap)).toBe(0); expect(stroke(lap / 2, lap)).toBeCloseTo(1); expect(stroke(lap, lap)).toBeCloseTo(0); }
    expect(testsAt(0)).toMatchObject({ wing: 0, trolley: 0, arm: 0, jaws: 0 });
    expect(testsAt(LAPS.wing / 2).wing).toBeCloseTo(FOLD);
  });
  it('never jumps, and never goes past its ends', () => {
    let was = testsAt(0);
    for (let t = 0.02; t < 120; t += 0.02) {
      const now = testsAt(t);
      expect(now.wing).toBeGreaterThanOrEqual(0); expect(now.wing).toBeLessThanOrEqual(FOLD + 1e-9); expect(Math.abs(now.trolley)).toBeLessThanOrEqual(CRANE.trolley + 1e-9); expect(Math.abs(now.lens)).toBeLessThanOrEqual(OPTICS.travel + 1e-9);
      for (const key of ['wing', 'trolley', 'arm', 'lens', 'jaws'] as const) expect(Math.abs(now[key] - was[key]) / 0.02, key).toBeLessThan(1.1);
      was = now;
    }
  });
});

/** Where a point is on the screen, in pixels. */
const screenOf = (view: SideView, w: number, h: number) => { const s = view.shot(); return (x: number, y: number, z: number) => { const k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; }; };
const opened = (level: number, w: number, h: number, aside: number) => { const { room, start, narrow } = probePlace(level), view = new SideView(room, start, narrow); view.aside = aside; view.resize(w, h); return view; };
/** The title of the page covers this much of the picture. */
const TITLE = 92, /** The keys lie in the lower right corner, this high. */ KEYS = 200, screens = [[1920, 1080, 345], [1920, 860, 345], [1440, 780, 345], [1152, 640, 314], [1024, 1366, 314], [915, 330, 314], [838, 610, 0], [390, 700, 0]] as const;

describe('the first view', () => {
  it.each(screens)('shows the whole probe on its booster, both stairs, the foot of the tower and a trouble on %i by %i, clear of the title and of the keys', (w, h, aside) => {
    for (const level of levels) {
      const at = screenOf(opened(level, w, h, aside), w, h), bow = CRADLE.seat + HULL[level].long;
      for (const [name, x, y, z] of [
        ['left wing', CRADLE.x - SPAN, CRADLE.seat + 2, CRADLE.z], ['right wing', CRADLE.x + SPAN, CRADLE.seat + 2, CRADLE.z], ['bow', CRADLE.x, bow, CRADLE.z], ['left stairs', PAD.x - 2.9, 0, PAD.z + 2.9], ['right stairs', PAD.x + 2.9, 0, PAD.z + 2.9],
        ['foot of the tower', TOWER.x + TOWER.half, 0.5, TOWER.z], ['trouble', TROUBLE.x - TROUBLE.hx, 0.5, TROUBLE.z], ['middle lamp', RAMP.x, RAMP.y, RAMP.z],
      ] as const) {
        const [px, py] = at(x, y, z), where = `${name} at level ${level}`, high = name === 'bow' || name.endsWith('wing');
        expect(px, where).toBeGreaterThan(0); expect(px, where).toBeLessThan(w); expect(py, where).toBeLessThan(h);
        if (py > h - KEYS) expect(px, where).toBeLessThan(w - aside);
        // A phone held sideways shows its foot, and people large enough to see: the probe comes with the climb, below.
        if (high && h > 400) expect(py, where).toBeGreaterThan(TITLE);
      }
    }
  });
  it.each(screens)('climbs along the tower to the head of the crane on %i by %i, and comes down again', (w, h, aside) => {
    const view = opened(3, w, h, aside);
    // Somewhere on the way the whole probe is in the picture, bow and wings, under the title.
    let whole = false;
    for (let i = 0; i <= 8; i++) {
      const at = screenOf(view, w, h), bow = at(CRADLE.x, CRADLE.seat + HULL[3].long, CRADLE.z)[1], foot = at(CRADLE.x, CRADLE.seat, CRADLE.z)[1];
      whole ||= bow > TITLE && foot < h;
      view.key('ArrowUp');
    }
    expect(whole).toBe(true);
    expect(screenOf(view, w, h)(CRANE.to, CRANE.y + 0.4, TOWER.z)[1]).toBeGreaterThan(view.zoom > view.min + 0.05 ? TITLE : 0);
    for (let i = 0; i < 8; i++) view.key('ArrowDown');
    expect(screenOf(view, w, h)(PAD.x, 0, PAD.z)[1]).toBeLessThan(h);
  });
  it.each(screens)('shows the whole height at the smallest zoom on %i by %i', (w, h, aside) => {
    const view = opened(1, w, h, aside);
    for (let i = 0; i < 12; i++) view.key('-');
    const at = screenOf(view, w, h);
    expect(view.zoom).toBe(view.min); expect(at(TOWER.x, CRANE.y + 1.3, TOWER.z)[1]).toBeGreaterThan(0); expect(at(PAD.x, 0, 0)[1]).toBeLessThan(h);
  });
});

describe('the people of the pad', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const making of [false, true]) expect(team(level, making)).toHaveLength(crewShown(sampleProbe(level).crew, level));
    expect(team(2)).toEqual(team(2)); expect(team(2)).not.toEqual(team(2, false, 'b'));
  });
  it('shows the jobs of a pad in the first six: a panel fitted, a part carried, a start signed, the console', () => {
    const first = team(1, true).slice(0, 6), near = (x: number, z: number) => first.some((w) => w.stops.some((s) => s.touch && Math.abs(s.x - x) < 1.1 && Math.abs(s.z - z) < 1.2));
    for (const deed of ['work', 'lift', 'drop', 'read']) expect(first.flatMap((w) => w.stops.map((s) => s.deed)), deed).toContain(deed);
    expect(near(TRESTLE.x, TRESTLE.z)).toBe(true); expect(near(CONSOLE.x, CONSOLE.z)).toBe(true); expect(first.some((w) => w.slate)).toBe(true);
  });
  it('lets nobody under the trolley, in the sweep of a wing, or into the place of a trouble', () => {
    for (const level of levels) for (const making of [false, true]) team(level, making).forEach((w, i) => { for (const p of steps(w)) {
      const who = `${level} ${making}: ${i} at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`, { x, clear } = CRADLE;
      expect(Math.abs(p.x - x) < clear.x + 0.2 && p.z > clear.back && p.z < clear.front, who).toBe(false);
      expect(Math.abs(p.x - TROUBLE.x) < TROUBLE.hx + 0.45 && Math.abs(p.z - TROUBLE.z) < TROUBLE.hz + 0.45, who).toBe(false);
    } });
  });
  it('draws the way of each one clear of every other way, also to the lamps', () => {
    const gap = (a: number[], b: number[]) => Math.max(0, a[0]! - b[1]!, b[0]! - a[1]!), ends = (v: number[]) => [Math.min(...v), Math.max(...v)], close: string[] = [];
    for (const level of levels) for (const making of [false, true]) {
      const ways = team(level, making).map((w) => { const way = steps(w); return { way, x: ends(way.map((p) => p.x)), z: ends(way.map((p) => p.z)) }; });
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => {
        if (Math.hypot(gap(a.x, b.x), gap(a.z, b.z)) > PERSONAL) return;
        let near = Infinity, at = '';
        if (Math.abs((a.way[0]!.y ?? 0) - (b.way[0]!.y ?? 0)) > HEAD) return;
        for (const p of a.way) for (const q of b.way) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < near) { near = d; at = `${p.x.toFixed(1)} ${p.z.toFixed(1)}`; } }
        if (near <= PERSONAL) close.push(`level ${level} ${making}: ${i} and ${i + 1 + j}, ${near.toFixed(2)} at ${at}`);
      }));
    }
    expect(close).toEqual([]);
  });
  it('gives everybody a place under a lamp, reached from where the round begins. The maker of an order goes on', () => {
    for (const level of levels) for (const making of [false, true]) {
      const all = team(level, making), waits = all.filter((w) => w.gather);
      expect(all.length - waits.length).toBe(making ? 1 : 0);
      for (const w of waits) {
        const start = w.stops[0]!, end = w.gather!.at(-1)!;
        expect([w.gather![0]!.x, w.gather![0]!.z]).toEqual([start.x, start.z]); expect(start.touch ?? start.load).toBeUndefined();
        expect(Math.min(...lampsAt(level).map((lamp) => Math.hypot(end.x - lamp.x, (end.y ?? 0) + 2.4 - lamp.y, end.z - lamp.z))), `${end.x}`).toBeLessThan(2.9);
      }
    }
  });
  it('stands and waits under a roof with room for a head, and only walks in the open, so that rain and snow stop nobody', () => {
    for (const level of levels) for (const making of [false, true]) for (const w of team(level, making)) {
      const round = new Round(w.stops, w.pace ?? WALK), under = (p: Spot, name: string) => { const roof = roofOver(level, p.x, p.z); expect(roof, `${name} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).not.toBeNull(); return roof!; };
      for (const s of [...w.stops.filter((s) => s.rest), ...(w.gather ? [w.gather.at(-1)!] : [])]) under(s, 'stands at');
      if (w.stops[0]!.rest !== 1e5) for (let t = 0; t < round.lap; t += 0.2) { const p = round.at(t); if (!p.moving) under(p, 'rests at'); }
      const y = w.stops[0]!.y ?? 0;
      // On a gallery: inside its rail, and under the next floor.
      if (y) for (const p of steps(w)) { expect(p.y).toBe(y); expect(p.x).toBeGreaterThan(GALLERY.from + 0.25); expect(p.x).toBeLessThan(GALLERY.to - 0.25); expect(p.z).toBeGreaterThan(GALLERY.back + 0.25); expect(p.z).toBeLessThan(GALLERY.front - 0.25); }
    }
    const [low, high] = GALLERY.floors;
    expect(high - 0.2 - low).toBeGreaterThan(HEAD); expect(GALLERY.canopy - 0.2 - high).toBeGreaterThan(HEAD); expect(low - 0.2).toBeGreaterThan(HEAD);
    // Drops blow in no further than the edge: nobody stands nearer to it than an arm.
    expect(HOUSE.front).toBeGreaterThan(-2.5 + 0.8);
  });
  it('sends one person at a time from house to house, before the pad', () => {
    for (const level of levels) expect(team(level).filter((w) => w.stops.some((s) => s.x < CONTROL.to) && w.stops.some((s) => s.x > storeHouse(1).from))).toHaveLength(1);
  });
  it('sets a case down where it is taken next', () => {
    for (const { stops } of team(3)) { const held = stops.filter((s) => s.load); held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); }); }
  });
});
