/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { obsPlace } from './obs';
import { obsTeam } from './obsCrew';
import {
  BENCH, DESK, desksAt, DOME, DUTY, FEED, levelBoard, litDesks, LOST, obsRoom, onDome, onTable, postAt, RAIL, ROWS, SEAMS, shipAt, SIGHT, SLIT, SPIRES, TABLE, TIMING, TROUBLE, wingsAt,
} from './obsPlan';
import { Round, WALK } from './rounds';
import { sampleObs } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
const teamOf = (level: number, { alert = false, busy = false, ...options }: { alert?: boolean; busy?: boolean } & NonNullable<Parameters<typeof sampleObs>[1]> = {}) => {
  const plan = sampleObs(level, options);
  return { plan, ...obsTeam(level, plan.id, { alert, busy }, plan.crew, plan.folk) };
};
const waysOf = (walkers: ReturnType<typeof teamOf>['shift']['walkers']) => walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return Array.from({ length: Math.max(1, Math.min(2000, Math.ceil(r.lap * 4))) }, (_, i) => r.at(i / 4)); });

describe('the observation station in metres', () => {
  it('goes from the duty board to the bench, the table under the sight, the desks and the level plate', () => {
    for (const l of levels) {
      const order = [DUTY.x, BENCH.x, TABLE.x, ...desksAt(l), ...(l > 1 ? [FEED.x] : []), ...(l > 2 ? TIMING.x : []), levelBoard(l).x, obsRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
    expect(TABLE.x).toBe(SIGHT.x);
    expect(TABLE.z).toBeGreaterThan(SIGHT.z);
  });
  it('adds a wing and a spire at each level, and moves nothing', () => {
    for (const l of [2, 3]) {
      expect(obsRoom(l).length).toBeGreaterThan(obsRoom(l - 1).length + 5);
      expect(obsRoom(l).height).toBe(obsRoom(l - 1).height);
      expect(desksAt(l).slice(0, desksAt(l - 1).length)).toEqual(desksAt(l - 1));
      expect(wingsAt(l)).toHaveLength(wingsAt(l - 1).length + 1);
      expect(wingsAt(l).slice(0, l - 1)).toEqual(wingsAt(l - 1).slice(0, l - 1));
    }
    for (const l of levels) {
      const all = wingsAt(l);
      expect(all.at(-1)![1]).toBe(obsRoom(l).length);
      // The dome fills the place between the first two, and each spire stands on a wing of its own.
      expect([all[0]![1], all[1]![0]]).toEqual([DOME.x - DOME.radius, DOME.x + DOME.radius]);
      SPIRES.slice(0, l).forEach(({ x, tip }, i) => { const [a, b, h] = all[i + 1]!; expect(x).toBeGreaterThan(a); expect(x).toBeLessThan(b); expect(tip).toBeGreaterThan(h + 2); expect(tip).toBeLessThan(obsRoom(l).height); });
    }
  });
  it('keeps the sight inside the dome, over every head, wherever it looks', () => {
    const low = SIGHT.y - SIGHT.tail - 0.6;
    expect(low).toBeGreaterThan(2.6);
    for (let deg = 0; deg < 360; deg += 15) for (const el of [40, 52, 84]) {
      const r = Math.PI / 180, e: [number, number, number] = [SIGHT.x + Math.sin(deg * r) * Math.cos(el * r) * SIGHT.eye, SIGHT.y + Math.sin(el * r) * SIGHT.eye, SIGHT.z + Math.cos(deg * r) * Math.cos(el * r) * SIGHT.eye];
      expect(Math.hypot(e[0] - DOME.x, e[1] - DOME.track, e[2] - DOME.z)).toBeLessThan(DOME.radius - 1);
    }
  });
  it('leaves a slit in the petals, and the trouble under the petal that is lost', () => {
    expect(SLIT).not.toBe(LOST);
    const gap = onDome(SEAMS[LOST]! + 15, (ROWS[0] + ROWS[1]) / 2);
    expect(Math.abs(gap[0] - TROUBLE.x)).toBeLessThan(2.4);
    for (const deg of SEAMS) for (const el of ROWS) expect(onDome(deg, el)[2]).toBeGreaterThan(-obsRoom(1).depth);
  });
});

describe('the guidance table', () => {
  it('has north at the back and east to the right, and leans towards the hall', () => {
    const [middle, north, east] = [onTable(0, 0), onTable(0, -1), onTable(1, 0)];
    expect(north[2]).toBeLessThan(middle[2]); expect(north[1]).toBeGreaterThan(middle[1]);
    expect(east[0]).toBeGreaterThan(middle[0]); expect(east[1]).toBe(middle[1]);
    expect(onTable(0, 1)[1]).toBeGreaterThan(0.35);
    // What hovers over the glass goes away from it.
    expect(onTable(0, 0, 0.2)[1]).toBeGreaterThan(middle[1]);
  });
  it('puts a ship at its bearing and its distance', () => {
    expect(shipAt({ dx: 3, dy: -4 }, 10)).toEqual([0.3, -0.4]);
    expect(shipAt({ dx: 5, dy: 0 }, 5)).toEqual([1, 0]);
  });
  it('gives those over the world a place each on the small ring, clear of the numbers of the garrisons', () => {
    const [x, y] = shipAt({ dx: 0.05, dy: 0 }, 5);
    expect(Math.hypot(x, y)).toBeCloseTo(TABLE.inner); expect(y).toBeCloseTo(0);
    const ring = [0, 1, 2, 3].map((i) => shipAt({ dx: 0, dy: 0 }, 5, i));
    expect(ring[0]![1]).toBeCloseTo(-TABLE.inner);
    ring.forEach((a, i) => ring.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.12)));
    for (const all of [1, 2, 6]) for (let i = 0; i < all; i++) expect(Math.hypot(...postAt(i, all))).toBeLessThan(TABLE.inner - 0.05);
  });
  it('lights desks for the share of the service', () => {
    expect([0, 0.01, 0.5, 0.9, 1].map((s) => litDesks(s, 4))).toEqual([0, 1, 2, 3, 4]);
    expect(litDesks(0.5, 2)).toBe(1);
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the table, the sight and the place of a trouble on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = obsPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), k = (z: number) => s.distance / (s.distance - z), at = (x: number, z: number) => w / 2 + ((x - s.x) * k(z) * h) / s.tall;
      for (const [x, z] of [[TABLE.x - TABLE.radius, TABLE.z], [TABLE.x + TABLE.radius, TABLE.z], [SIGHT.x + 1.4, SIGHT.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
  });
});

describe('the people of the station', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const alert of [false, true]) { const { plan, hands, shift, roles } = teamOf(level, { alert }); expect(hands).toBe(crewShown(plan.crew, level)); expect(shift.walkers).toHaveLength(hands); expect(roles).toHaveLength(hands); }
    expect(teamOf(2).shift).toEqual(teamOf(2).shift);
    expect(teamOf(2).shift).not.toEqual(teamOf(2, { id: 'b' }).shift);
  });
  it('sends the first ones to the table and to the desks, and one to speak with the garrisons', () => {
    const { walkers } = teamOf(1).shift, hands = walkers.filter((w) => w.stops.some((s) => s.touch));
    expect(walkers[0]!.stops.some((s) => s.touch)).toBe(true);
    expect(hands).toHaveLength(3);
    expect(walkers.filter((w) => w.talk)).toHaveLength(1);
    expect(teamOf(2).shift.walkers.filter((w) => w.stops.some((s) => s.touch))).toHaveLength(5);
  });
  it('puts scientists and pilots on duty, never a costume of another trade', () => {
    const { roles } = teamOf(3);
    expect(new Set(roles.map((r) => r.dress))).toEqual(new Set(['apron', 'trade']));
    expect(new Set(roles.map((r) => r.age))).toEqual(new Set(['actives']));
  });
  it('holds everybody at a post in a battle, and only the bench goes on with its work', () => {
    for (const level of levels) {
      const { walkers } = teamOf(level, { alert: true }).shift, still = walkers.filter((w) => w.stops.length === 1 || w.stops.every((s) => s.touch || !s.rest));
      expect(still.length).toBe(walkers.length - 1);
    }
  });
  it('lets nobody stand under the sight, before the table, or in the place of a trouble', () => {
    for (const level of levels) for (const alert of [false, true]) for (const busy of [false, true]) waysOf(teamOf(level, { alert, busy }).shift.walkers).forEach((way, i) => {
      for (const p of way) {
        const who = `${level} ${alert} ${busy}: ${i} at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`;
        expect(Math.hypot(p.x - SIGHT.x, p.z - SIGHT.z), who).toBeGreaterThan(SIGHT.clear);
        if (p.z > TABLE.z) expect(Math.abs(p.x - TABLE.x), who).toBeGreaterThan(TABLE.radius + 0.3);
        expect(Math.abs(p.x - TROUBLE.x) < TROUBLE.hx + 0.5 && Math.abs(p.z - TROUBLE.z) < TROUBLE.hz + 0.5, who).toBe(false);
      }
    });
    expect(RAIL.dx + RAIL.stands).toBeGreaterThan(TABLE.radius + 0.3);
    expect(DESK.z).toBeLessThan(TABLE.z);
  });
  it('draws the way of each one clear of every other way', () => {
    for (const level of levels) for (const alert of [false, true]) for (const busy of [false, true]) {
      const ways = waysOf(teamOf(level, { alert, busy }).shift.walkers).map((way) => ({ way, x: [Math.min(...way.map((p) => p.x)), Math.max(...way.map((p) => p.x))], z: [Math.min(...way.map((p) => p.z)), Math.max(...way.map((p) => p.z))] }));
      const gap = (a: number[], b: number[]) => Math.max(0, a[0]! - b[1]!, b[0]! - a[1]!);
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => {
        // Far apart as a whole: no need to look at each step.
        let near = Math.hypot(gap(a.x, b.x), gap(a.z, b.z));
        if (near > PERSONAL) return;
        near = Infinity;
        for (const p of a.way) for (const q of b.way) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z));
        expect(near, `${level} ${alert}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL);
      }));
    }
  });
});
