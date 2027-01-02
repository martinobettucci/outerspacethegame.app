/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 | docs/ANIMATION.md §37 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 | docs/ANIMATION.md §37 */
import { farmLineLimit } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { farmPlace } from './farm';
import { farmShift, type LinePlace } from './farmCrew';
import {
  archAt, BED, BOOM, DESK, farmRoom, FLIGHT, flightAt, gateOf, HALL, linesAt, OUTSIDE, roofOver, rowAt, SICKLE_POST, SIDE_HOUSE, SILOS, SMALL, STANDS, TERRACE, TOWER, towersAt, tugWay, TUG, UNIT, UPSTAIRS, walkAt, WATCH, worksHouse,
} from './farmPlan';
import { Round, WALK } from './rounds';
import { sampleFarm } from './sampleRoom';
import { contentSignature } from './stage';
import { byDay, daylightOf, lightOf, peopled, underSky } from './standby';
import { rooms } from './rooms';
import { SideView } from './view';

const levels = [1, 2, 3] as const, HEAD = 2.05;
const sameSize = (here: number, outside: number, share: number, what: string) => expect(Math.abs(here / (outside * UNIT) - 1), `${what}: ${here} for ${(outside * UNIT).toFixed(1)}`).toBeLessThan(share);

describe('the farm that the colony shows, in metres', () => {
  it('has its vaults, its ribs, its terraces and its silos, at thirty-six metres for one unit', () => {
    const { vault, nursery, side, terraces, silos } = OUTSIDE;
    sameSize(HALL.to - HALL.from, vault.long, 0.05, 'length of the great vault'); sameSize(HALL.radius, vault.radius, 0.05, 'its radius');
    sameSize(SMALL.radius, nursery.radius, 0.06, 'small vault'); sameSize(SIDE_HOUSE.over, side.roof - side.ground, 0.08, 'low house'); sameSize(TERRACE.to - TERRACE.from, terraces.wide, 0.06, 'terraces');
    sameSize(SILOS[1].radius, silos.pearl, 0.02, 'pearl silo'); sameSize(SILOS[0].radius, silos.dark, 0.02, 'dark silo');
    expect(HALL.bays + 1).toBe(vault.ribs); expect(SMALL.bays).toBe(nursery.bays); expect(TERRACE.rows).toBe(terraces.rows);
  });
  it('keeps the order of its heights: the pearl silo, the dark one, the great vault, the small one', () => {
    const ridge = archAt(Math.PI / 2)[0], small = SMALL.spring + SMALL.radius;
    expect(SILOS[1].top).toBeGreaterThan(SILOS[0].top); expect(SILOS[0].top).toBeGreaterThan(ridge); expect(ridge).toBeGreaterThan(small + 2);
    expect(ridge).toBeGreaterThan(8 * 1.75);
  });
  it('fits its parts into each other: the rows under the glass, the boom over them, the shelves under the small vault', () => {
    const last = rowAt(TERRACE.rows - 1);
    // The last row stands before the wall, and its lamp under the arch.
    expect(last.z - TERRACE.deep / 2).toBeGreaterThan(HALL.z - HALL.radius + 0.15);
    for (let i = 0; i < TERRACE.rows; i++) expect(roofOver(1, 20, rowAt(i).z)! - rowAt(i).rim).toBeGreaterThan(3);
    expect(BOOM.rail).toBeLessThan(roofOver(1, 20, BOOM.z)! - 1);
    // Clear of a hand raised for a sign, from one edge of a walk to the other.
    const under = (z: number) => rowAt(0).rim + BOOM.over + ((rowAt(0).z - z) * TERRACE.rise) / TERRACE.back - 0.1;
    for (const i of [0, 1, 2]) for (const z of [walkAt(i).near, walkAt(i).far]) expect(under(z) - walkAt(i).y).toBeGreaterThan(2.2);
    for (const x of towersAt(3)) for (const s of [-1, 1]) expect(TOWER.base + TOWER.low + TOWER.rise * TOWER.shelves).toBeLessThan(roofOver(3, x + (s * TOWER.wide) / 2, TOWER.z)!);
    expect(SMALL.x + SMALL.radius).toBeLessThan(HALL.from); expect(BED.far).toBeGreaterThan(UPSTAIRS.z + 0.8);
    for (const s of SILOS) { expect(s.z + s.radius).toBeLessThan(-farmRoom(3).depth + 0.1); expect(gateOf(3).x - s.x).toBeGreaterThan(gateOf(3).width / 2 + s.radius); }
  });
  it('gives a level more machines and never larger furniture', () => {
    for (const l of [2, 3]) { expect(farmRoom(l).length - farmRoom(l - 1).length).toBeCloseTo(10); expect(farmRoom(l).height).toBe(farmRoom(1).height); }
    // Under the glass or in the open: the bed of the roof tells the first level from the others.
    const bed = (l: number) => roofOver(l, (BED.from + BED.to) / 2, (BED.near + BED.far) / 2);
    expect(bed(1)).toBe(SIDE_HOUSE.over); expect(bed(2)).toBeGreaterThan(SIDE_HOUSE.over + 5); expect(bed(3)).toBe(bed(2));
    for (const s of SILOS) expect([1, 2, 3].map((l) => roofOver(l, s.x, s.z))).toEqual([null, null, s.top]);
  });
});

describe('the cover of the farm', () => {
  it.each(levels)('level %i: everybody works, walks, drives and waits under glass or under a roof', (level) => {
    const run = Array.from({ length: farmLineLimit(level) }, () => 'line' as const), bare: string[] = [];
    for (const places of [run, run.map((_, i): LinePlace => (i ? 'refit' : 'line'))]) for (const trouble of [false, true]) {
      const { walkers, wait } = farmShift(level, 'a', places, trouble);
      for (const w of walkers) { const round = new Round(w.stops, w.pace ?? WALK); for (let t = 0; t < round.lap; t += 0.5) { const { x, y, z } = round.at(t); if (coverOf(level, x, z, y) < HEAD) bare.push(`${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`); } }
      for (const p of wait!.places) expect(coverOf(level, p.x, p.z, 0)).toBeGreaterThan(HEAD);
    }
    expect(bare.slice(0, 9)).toEqual([]);
    for (const x of [TUG.from, TUG.from + tugWay(level)]) expect(coverOf(level, x, TUG.z, 0)).toBeGreaterThan(HEAD);
    for (const w of WATCH(level)) expect(roofOver(level, w.x, w.z)!).toBeGreaterThan(w.y);
  });
});
/** What stands over a head. Under the roof of a low house it is its ceiling. */
function coverOf(level: number, x: number, z: number, y: number) {
  const over = roofOver(level, x, z) ?? -1, low = [SIDE_HOUSE, worksHouse(level)].find((h) => x > h.from && x < h.to && y < h.under);
  return (low ? Math.min(over, low.under) : over) - y;
}

describe('the walks between the rows', () => {
  it('has three equal flights that end on their walk, clear of the next one', () => {
    for (let i = 0; i < TERRACE.rows - 1; i++) {
      const f = flightAt(i), w = walkAt(i), top = f.z - f.count * f.run;
      expect((f.y ?? 0) + f.count * f.rise).toBeCloseTo(w.y); expect(top).toBeGreaterThan(w.near); expect(top).toBeLessThan(w.near + 0.1);
      expect(w.near - w.far).toBeGreaterThan(0.95); expect(w.y).toBeLessThan(rowAt(i + 1).rim); expect(w.y).toBeGreaterThan(rowAt(i).rim);
      // Whoever comes from the landing passes before the foot of the next flight.
      if (i < TERRACE.rows - 2) expect(w.near - flightAt(i + 1).z).toBeGreaterThan(0.7);
    }
    expect(FLIGHT.from).toBeGreaterThan(TERRACE.to);
  });
  it('never sends two people up the same flight, and keeps each on its own floors', () => {
    for (const level of levels) {
      const plan = sampleFarm(level, 1), { walkers } = farmShift(level, plan.id, Array.from({ length: level }, () => 'line' as const), false), up = walkers.slice(0, crewShown(plan.crew, level)).filter((w) => w.stairs);
      expect(up.length).toBe(level > 1 ? 2 : up.length); expect(up.length).toBeGreaterThan(0);
      expect(new Set(up.map((w) => w.stairs!.z)).size).toBe(up.length);
      for (const w of up) { const low = w.stairs!.y ?? 0, high = low + w.stairs!.count * w.stairs!.rise; for (const s of w.stops) expect(Math.min(Math.abs((s.y ?? 0) - low), Math.abs((s.y ?? 0) - high)), JSON.stringify(s)).toBeLessThan(1e-9); }
    }
  });
});

/** Where a point is on the screen, in pixels. */
const screenOf = (view: SideView, w: number, h: number) => {
  const s = view.shot();
  return (x: number, y: number, z: number) => { const k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; };
};
const opened = (level: number, w: number, h: number, aside: number) => { const { room, start, narrow } = farmPlace(level), view = new SideView(room, start, narrow); view.aside = aside; view.resize(w, h); return view; };
/** The title of the page covers this much of the picture. */
const TITLE = 92, front = HALL.z + HALL.radius;
const screens = [[1920, 1080, 345], [1920, 860, 345], [1440, 780, 345], [1152, 640, 314], [1024, 1366, 314], [915, 330, 314], [838, 610, 0], [390, 700, 0]] as const;
const wide = screens.filter(([w, h]) => w / h > 1.5);

describe('the places under the duty lamp', () => {
  it.each(levels)('level %i: enough of them, and none that shuts in whoever works at a stand', (level) => {
    const places = farmShift(level, 'a', linesAt(level).map(() => 'line' as const), false).wait!.places, hands = crewShown(6, level);
    // The driver stays on the cart, and whoever is on the steps or on the roof stays there.
    expect(places.length).toBeGreaterThanOrEqual(hands - 1 - WATCH(level).length);
    // A stand, and the turn of whoever carries a case to the next one.
    for (const s of [...STANDS, { x: STANDS[0].x + 0.7 }, { x: STANDS[1].x - 0.7 }, SICKLE_POST, DESK]) for (const q of places) if (q.z < -4) expect(Math.abs(q.x - s.x), `${q.x} before ${s.x}`).toBeGreaterThan(0.75);
  });
});

describe('the camera of the farm', () => {
  it.each(screens)('opens before the terraces on %i by %i: each row is in the picture, a person as tall as elsewhere', (w, h, aside) => {
    for (const level of levels) {
      const view = opened(level, w, h, aside), at = screenOf(view, w, h);
      for (let i = 0; i < TERRACE.rows; i++) { const [x, y] = at(19.4, rowAt(i).rim + 0.4, rowAt(i).z); expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(w - aside); expect(y, `row ${i}`).toBeGreaterThan(TITLE); expect(y).toBeLessThan(h); }
      expect(at(20, 0, -5)[1] - at(20, 1.78, -5)[1]).toBeGreaterThan(45);
    }
  });
  it.each(wide)('shows the foot of a rib, the whole width of the rows and the low rooms on %i by %i', (w, h, aside) => {
    for (const level of levels) {
      const at = screenOf(opened(level, w, h, aside), w, h);
      for (const [what, p] of [['foot of the first rib', [HALL.from + 0.2, 0.2, front]], ['left end of the rows', [TERRACE.from, 0.7, rowAt(0).z]], ['stairs', [FLIGHT.to, 0, rowAt(0).z]], ['low rooms', [linesAt(level)[0]! + 0.4, 1.5, -11]]] as const) {
        const [x, y] = at(...(p as [number, number, number]));
        expect(x, what).toBeGreaterThan(0); expect(x, what).toBeLessThan(w); expect(y, what).toBeLessThan(h); expect(y, what).toBeGreaterThan(TITLE);
      }
    }
  });
  it.each(screens)('climbs to the ridge of the great vault on %i by %i, and comes back to the floor', (w, h, aside) => {
    const view = opened(3, w, h, aside), ridge = archAt(Math.PI / 2);
    for (let i = 0; i < 8; i++) view.key('ArrowUp');
    expect(screenOf(view, w, h)(20, ridge[0] + 0.45, ridge[1])[1]).toBeGreaterThan(0);
    for (let i = 0; i < 8; i++) view.key('ArrowDown');
    expect(screenOf(view, w, h)(20, 0, front)[1]).toBeLessThan(h);
  });
  it.each(screens)('reaches the top of both silos on %i by %i', (w, h, aside) => {
    const view = opened(3, w, h, aside);
    for (let i = 0; i < 12; i++) view.key('-');
    expect(view.zoom).toBe(view.min);
    for (const s of SILOS) expect(screenOf(view, w, h)(s.x, s.top + 0.1, s.z)[1], `silo ${s.x}`).toBeGreaterThan(0);
  });
});

describe('the sky of the farm', () => {
  const { mood } = rooms.farm, night = { daylight: 0, fall: null } as const, rain = { daylight: 1, fall: { kind: 'rain', strength: 1 } } as const;
  const lit = (options: Parameters<typeof sampleFarm>[2], level = 1) => { const plan = sampleFarm(2, 1, options); return byDay(lightOf(mood, plan.active && plan.crew > 0, level, underSky(plan)), mood.keyColor, daylightOf(plan)); };
  it('is the hour of its world, whoever serves, and stops nothing', () => {
    const open = lit({ outside: rain });
    for (const options of [{ workforce: 0 }, { active: false }]) expect(lit({ ...options, outside: rain }).key).toBeCloseTo(open.key);
    expect(lit({ outside: rain }, 0).key).toBeCloseTo(open.key);
    expect(lit({ outside: night }).key).toBeLessThan(open.key);
    const { outside: _, ...wet } = sampleFarm(2, 1, { outside: rain }).farm!, { outside: __, ...dry } = sampleFarm(2, 1).farm!;
    expect(wet).toEqual(dry);
  });
  it('builds nothing again, and keeps the picture alive while something falls on an empty farm', () => {
    expect(contentSignature(sampleFarm(2, 1, { outside: night }))).toBe(contentSignature(sampleFarm(2, 1, { outside: rain })));
    expect(peopled(sampleFarm(1, 1, { workforce: 0, outside: rain }))).toBe(true); expect(peopled(sampleFarm(1, 1, { workforce: 0, outside: night }))).toBe(false);
  });
});
