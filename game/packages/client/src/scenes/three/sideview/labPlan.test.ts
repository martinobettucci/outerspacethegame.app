/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { build } from '../architecture/lab';
import type { Atelier } from '../atelier';
import { labPlace } from './lab';
import { labShift } from './labCrew';
import {
  AWNINGS, batchAt, COVERS, BELT, BENCH, CONTROL, CORE, DESK, DOSER, doorOf, FLOORS, gardensOf, HEAD, HOOP, hoopAt, HOVER, hoverAt, inPod, JARS, jarred, labRoom, lampsAt, LAP, LEVEL_BOARD, LIFT, linesOf, NOZZLE, packAt, placeAt, POD, podStand, PODS, RACK, REACTOR, ROOM, roofOver, ROSTER,
  shelved, shownOf, SPIRAL, TABLE, TANK, TEMPO, TRAY, trayAt, TROUBLE, TUBE, capsuleAt, tubeLong, tubeOf, turnAt, UNIT, wheelsAt,
} from './labPlan';
import { Round, WALK, type Stop } from './rounds';
import { sampleLab } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
/** The round bodies that the building on the colony draws: middle, lower radius, height, upper radius. */
function outside(level: number) {
  const drums: { x: number; y: number; z: number; low: number; high: number; up: number }[] = [], none = () => undefined;
  const kit: object = new Proxy({}, { get: (_, name) => name === 'drum' ? (_c: unknown, [x, y, z]: readonly number[], low: number, up: number, high: number) => { drums.push({ x: x!, y: y!, z: z!, low, up, high }); } : name === 'collect' || name === 'part' || name === 'group' ? (...a: unknown[]) => { const f = a.find((q) => typeof q === 'function') as undefined | (() => void); f?.(); } : none });
  build(level, kit as Atelier);
  return drums;
}

describe('the lab in metres', () => {
  it('has the sizes of the building on the colony', () => {
    const drums = outside(3), middle = drums.filter((d) => Math.hypot(d.x, d.z) < 1e-6), near = (a: number, b: number) => Math.abs(a - b) < 0.02;
    /** A size of the plan is one of the model, `UNIT` times larger, its height counted from the terrace. */
    const has = (all: typeof drums, r: number, y: number) => all.some((d) => [d.low, d.high].some((q) => near(q * UNIT, r)) && [d.y - d.up / 2, d.y + d.up / 2].some((q) => near((q - 0.08) * UNIT, y)));
    expect(has(middle, CORE.wall, CORE.under), 'core under its cap').toBe(true);
    expect(has(middle, CORE.cap, (0.474 - 0.08) * UNIT), 'cap').toBe(true);
    // Three pods at every level, one over the other in height, as wide and as high as outside.
    for (const level of levels) { const own = outside(level).filter((d) => near(d.high * UNIT, POD.radius) && Math.hypot(d.x, d.z) > 0.2); expect(own.map((d) => +(((d.y + d.up / 2) - 0.08) * UNIT).toFixed(2))).toEqual(PODS.map((p) => +p.floor.toFixed(2))); }
    for (const p of PODS) expect(has(drums, POD.roofRadius, p.floor + POD.roof - 0.21) || has(drums, POD.roofRadius, p.floor + POD.roof - 0.007 * UNIT), 'roof of a pod').toBe(true);
    // The lantern begins at the second level.
    const over = (level: number) => outside(level).filter((d) => Math.hypot(d.x, d.z) < 1e-6 && (d.y - 0.08) * UNIT > CORE.top + 0.2).length;
    expect(over(1)).toBe(0); expect(over(2)).toBeGreaterThan(3); expect(over(3)).toBeGreaterThan(over(2));
  });
  it('fills one more pod at each level, keeps where they were those it had, and moves nothing on the terrace', () => {
    for (const l of levels) { expect(linesOf(l)).toHaveLength(l); expect([...linesOf(l), ...gardensOf(l)]).toEqual([0, 1, 2]); expect(labRoom(l)).toMatchObject(ROOM); }
    for (const l of [2, 3]) { expect(wheelsAt(l).slice(0, l)).toEqual(wheelsAt(l - 1)); expect(lampsAt(l).slice(0, -1)).toEqual(lampsAt(l - 1)); expect(labRoom(l).height).toBeGreaterThan(labRoom(l - 1).height); }
    // The room is as high as what stands in it: the cap, the lattice, the crown.
    expect(labRoom(1).height).toBeGreaterThan(CORE.top); expect(labRoom(2).height).toBeGreaterThan((0.8 - 0.08) * UNIT); expect(labRoom(3).height).toBeGreaterThan(CORE.tip);
  });
  it('stands every option of the terrace apart from the others', () => {
    const wide = [[ROSTER.x, 1.2], [DESK.x, 2.3], [CONTROL.x, CONTROL.width], [JARS.x, JARS.width], [TROUBLE.x, 2 * TROUBLE.hx], [BELT.x + 1.6, 3.2], [RACK.x, RACK.width], [BENCH.x, BENCH.width], [LEVEL_BOARD.x, 1.2]] as const;
    wide.slice(1).forEach(([x, w], i) => expect(x - w / 2 - (wide[i]![0] + wide[i]![1] / 2), String(x)).toBeGreaterThan(-0.05));
    expect(TANK.z).toBeLessThan(DESK.z - 2);
  });
  it('leaves the stair and the lift free between the pods, and each pod its own column of air', () => {
    for (const [i, a] of PODS.entries()) for (const b of PODS.slice(i + 1)) { const far = Math.hypot(a.x - b.x, a.z - b.z); expect(far).toBeGreaterThan(POD.radius + POD.column); expect(far).toBeGreaterThan(POD.roofRadius + POD.belly); }
    for (const { x, z } of PODS) { expect(Math.hypot(x - SPIRAL.x, z - SPIRAL.z)).toBeGreaterThan(POD.radius + SPIRAL.outer); expect(Math.hypot(x - LIFT.x, z - LIFT.z)).toBeGreaterThan(POD.radius + LIFT.half); expect(Math.abs(x - ROOM.length / 2) + POD.radius).toBeLessThan(ROOM.length / 2); expect(-z + POD.radius).toBeLessThan(ROOM.depth); }
    // The case of jars waits on the side of the core in each pod.
    for (const i of linesOf(3)) expect(Math.sign(podStand(i).x - PODS[i]!.x)).toBe(doorOf(i));
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314], [740, 340, 314]] as const)('shows the foot of the core and the lowest pod on %i by %i, clear of the panel, and climbs to the top', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow, deep } = labPlace(level), view = new SideView(room, start, narrow, deep);
      view.aside = aside; view.resize(w, h);
      const at = (x: number, y: number, z: number) => { const s = view.shot(), k = s.distance / (s.distance - z); return [w / 2 + ((x - s.x) * k * h) / s.tall, h / 2 - ((s.eye + (y - s.eye) * k - s.middle) * h) / s.tall] as const; };
      for (const [name, x, y, z] of [['foot of the stair', SPIRAL.x, 0.2, SPIRAL.z], ['lift', LIFT.x, 1, LIFT.z], ['core', CORE.x, FLOORS[1]!, CORE.z], ['first reactor', ...inPod(0, REACTOR.x, REACTOR.lid, REACTOR.z)]] as const) {
        const [px, py] = at(x, y, z), where = `${name} at level ${level}`;
        expect(px, where).toBeGreaterThan(0); expect(px, where).toBeLessThan(w - aside);
        expect(py, where).toBeGreaterThan(0); expect(py, where).toBeLessThan(h);
      }
      // Nothing is cut that the camera cannot reach.
      const top = level > 2 ? CORE.tip : level > 1 ? (0.8 - 0.08) * UNIT : CORE.top;
      for (let i = 0; i < 80; i++) view.key('ArrowUp');
      view.settle();
      const [, py] = at(CORE.x, top, CORE.z);
      expect(py, `top at level ${level}`).toBeGreaterThan(0); expect(py, `top at level ${level}`).toBeLessThan(h * 0.75);
    }
  });
});

describe('one clock for the cup, the reactor, the table and the trays', () => {
  const all = Array.from({ length: LAP * 200 + 1 }, (_, i) => ({ t: i / 200, ...batchAt(i / 200) }));
  it('goes slowly, without a jump, and ends each lap where the next one begins', () => {
    const metres = { cup: HEAD - DOSER.low, head: NOZZLE.up - NOZZLE.down, press: 0.42, level: 1.72, dose: 0.13 } as const;
    for (const key of ['cup', 'head', 'press', 'level', 'dose'] as const) {
      expect(all.at(-1)![key]).toBeCloseTo(all[0]![key]);
      all.slice(1).forEach((b, i) => expect(Math.abs(b[key] - all[i]![key]) * metres[key] * 200 * TEMPO, key).toBeLessThan(2));
    }
    expect(batchAt(-1)).toEqual({ ...batchAt(LAP - 1), laps: -1 });
  });
  it('weighs only while the cup is on its balance, and empties it only in the closed head', () => {
    let was = all[0]!;
    for (const b of all) {
      if (b.dose > was.dose) expect(b.cup).toBe(0);
      if (b.dose < was.dose) expect(b.cup).toBe(1);
      if (b.weighs) expect(b.cup).toBe(0);
      was = b;
    }
    expect(Math.max(...all.map((b) => b.dose))).toBe(1);
  });
  it('turns the table one way only, one place a lap, with every head away from the packs', () => {
    for (let t = 0; t < 40; t += 0.05) expect(turnAt(t + 0.05)).toBeGreaterThanOrEqual(turnAt(t) - 1e-9);
    expect(turnAt(LAP * 3) - turnAt(LAP * 2)).toBeCloseTo((Math.PI * 2) / TABLE.places);
    for (const b of all) if (b.step > 0 && b.step < 1) expect([b.head, b.press, b.fill === 0 || b.fill === 1]).toEqual([0, 0, true]);
  });
  it('fills a pack under the head alone, then closes it under the press, and changes it only at the back', () => {
    const seen = Array.from({ length: LAP * TABLE.places * 20 }, (_, i) => packAt(0, i / 20));
    seen.slice(1).forEach((b, i) => {
      const a = seen[i]!;
      if (b.charge > a.charge) expect(b.at).toBeCloseTo(TABLE.fill);
      if (b.sealed && !a.sealed) expect(b.at).toBeCloseTo(TABLE.press);
      if (b.charge < a.charge || (a.sealed && !b.sealed)) expect(placeAt(b.at).z).toBeLessThan(-0.6);
      if (b.sealed) expect(b.charge).toBe(1);
    });
    // A lap later each pack is where the next one was, as full and as closed.
    for (let i = 0; i < TABLE.places; i++) { const a = packAt(i, 2 * LAP - 1e-6), b = packAt(i, 2 * LAP); expect(b.charge).toBe(a.charge); expect(b.sealed).toBe(a.sealed); expect(placeAt(b.at).x).toBeCloseTo(placeAt(a.at).x, 4); }
  });
  it('hands each tray over to the next place without a jump, inside its two hoods at both ends', () => {
    for (let i = 0; i + 1 < BELT.trays; i++) expect(trayAt(i, LAP - 1e-6)).toBeCloseTo(trayAt(i + 1, LAP));
    expect(trayAt(0, 0) - TRAY.width / 2).toBeGreaterThan(BELT.x - 0.6);
    expect(trayAt(BELT.trays - 1, LAP - 1e-6) + TRAY.width / 2).toBeLessThan(BELT.x + 4.2);
  });
  it('sends one capsule a lap from each housing down to the packer, in a glass of its own, before the next one leaves', () => {
    for (const i of linesOf(3)) {
      const way = tubeOf(i), end = way.at(-1)!;
      expect(way[0]).toEqual(inPod(i, 1.45, 2.1, -1.3));
      expect([Math.abs(end[0] - 17.1), Math.abs(end[2] - BELT.z)].every((d) => d < 0.4)).toBe(true);
      // Every run goes along one axis, so the glass is straight and the capsule stays in its middle.
      way.slice(1).forEach((b, j) => expect(b.filter((v, n) => Math.abs(v - way[j]![n]!) > 1e-9), `${i} ${j}`).toHaveLength(1));
      expect(TUBE.from + tubeLong(i) / TUBE.speed).toBeLessThan(TUBE.from + LAP);
      let was = capsuleAt(i, 0);
      for (let t = 0.02; t < LAP * 2; t += 0.02) { const now = capsuleAt(i, t); if (was && now) expect(Math.hypot(...now.map((v, n) => v - was![n]!))).toBeLessThan(0.05); was = now; }
      expect(capsuleAt(i, TUBE.from - 0.01)).toBeNull();
    }
  });
  it('makes the sample hover slowly, and come back where it was', () => {
    for (let t = 0; t <= HOVER; t += 0.05) { expect(hoverAt(t)).toBeGreaterThanOrEqual(0); expect(hoverAt(t)).toBeLessThanOrEqual(1); expect(Math.abs(hoverAt(t + 0.05) - hoverAt(t)) * CORE.rise * 20).toBeLessThan(0.4); }
    expect(hoverAt(HOVER)).toBeCloseTo(hoverAt(0));
  });
  it('takes the hoop along the article and back, clear of the ends of its rails', () => {
    for (let t = 0; t <= HOOP; t += 0.01) { expect(Math.abs(hoopAt(t))).toBeLessThanOrEqual(BENCH.reach + 1e-9); expect(Math.abs(hoopAt(t + 0.01) - hoopAt(t)) * 100).toBeLessThan(0.8); }
    expect(hoopAt(HOOP)).toBeCloseTo(hoopAt(0));
  });
});

describe('what the racks hold', () => {
  it('keeps one thing on show as long as something is left, and never more than its places', () => {
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 12))).toEqual([0, 1, 6, 12, 12]);
    for (const all of [shelved, jarred]) expect(new Set(all.map((p) => `${p.x.toFixed(2)} ${p.y} ${p.z}`)).size).toBe(all.length);
  });
});

describe('the shift of the lab', () => {
  const team = (level: number, making = false, seed = 'a') => labShift(level, seed, making);
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) for (const making of [false, true]) expect(team(level, making).walkers.length).toBeGreaterThanOrEqual(crewShown(sampleLab(level, 1).crew, level));
    expect(team(2).walkers).toEqual(team(2).walkers);
    expect(team(2).walkers).not.toEqual(team(2, false, 'b').walkers);
  });
  it('comes to a wheel from straight behind it: a body that still turns would have its arms across its chest', () => {
    for (const level of levels) for (const { stops } of team(level).walkers) stops.forEach((stop, i) => {
      if (stop.deed !== 'valve') return;
      for (const other of [stops[i - 2]!, stops[i - 1]!, stops[i + 1]!, stops[(i + 2) % stops.length]!]) {
        expect(other.x, `level ${level}, stop ${i}`).toBeCloseTo(stop.x, 5);
        expect(other.z, `level ${level}, stop ${i}`).toBeCloseTo(stop.z + 0.42, 5);
      }
    });
  });
  it('shows the jobs of a lab in the first six: weighing, reading a result, carrying the jars, and a reactor', () => {
    const first = team(1, true).walkers.slice(0, 6), near = (x: number, y: number, z: number) => first.some((w) => w.stops.some((s) => s.touch && Math.abs(s.x - x) < 1 && Math.abs((s.y ?? 0) - y) < 0.1 && Math.abs(s.z - z) < 1));
    for (const deed of ['work', 'lift', 'drop', 'read']) expect(first.flatMap((w) => w.stops.map((s) => s.deed)), deed).toContain(deed);
    expect(near(...inPod(0, (DOSER.from + DOSER.to) / 2, 0, DOSER.ledge + 0.4))).toBe(true);
    expect(near(CONTROL.x, 0, CONTROL.z + 0.8)).toBe(true);
    expect(first.some((w) => w.lift)).toBe(true);
  });
  it('takes the jars to each pod that works, by the lift, and one person round by the stair', () => {
    for (const level of levels) {
      const { walkers } = team(level), rider = walkers.filter((w) => w.lift), climber = walkers.filter((w) => w.stairs);
      expect([rider.length, climber.length]).toEqual([1, 1]);
      const drops = rider[0]!.stops.filter((s) => s.deed === 'drop' && s.y).map((s) => s.y);
      expect([...new Set(drops)]).toEqual(PODS.slice(0, level).map((p) => p.floor));
      expect(new Set(climber[0]!.stops.filter((s) => s.deed === 'read').map((s) => s.y))).toEqual(new Set(FLOORS.slice(1)));
      // Nobody else leaves their floor.
      for (const w of walkers) if (!w.lift && !w.stairs) expect(new Set(w.stops.map((s) => s.y ?? 0)).size).toBe(1);
    }
  });
  it('keeps everybody dry: each stop, each way and each lamp is under a roof, high enough for a head', () => {
    const open: string[] = [], way = (a: Stop, b: Stop) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25); return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n, y: Math.max(a.y ?? 0, b.y ?? 0) })); };
    let short = 0;
    for (const level of levels) for (const [i, { stops, gather = [], lift }] of team(level).walkers.entries()) for (const [list, round] of [[stops, true], [gather, false]] as const) list.forEach((a, n) => {
      const b = list[(n + 1) % list.length]!;
      if (!round && n + 1 === list.length) return;
      if (!(a.x - b.x || a.z - b.z)) return;
      for (const p of way(a, b)) { const roof = roofOver(p.x, p.z); if (roof === null || roof < p.y + 2) { if (lift && p.y < 0.1 && !a.rest) short++; else open.push(`${level}/${i}: ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`); } }
    });
    expect([...new Set(open)].slice(0, 12)).toEqual([]);
    // Only the case of jars crosses a few steps of the open terrace, without a stop: metres for one of its twelve ways, six out and six back.
    expect(short / 4 / 12).toBeLessThan(3.5);
    for (const l of lampsAt(3)) expect(roofOver(l.x, l.z), `${l.x} ${l.z}`).not.toBeNull();
    for (const a of AWNINGS) expect(a.y).toBeGreaterThan(2.6);
    for (const a of COVERS) expect(Math.min(...FLOORS.filter((y) => y < a.y).map((y) => a.y - y))).toBeGreaterThan(2.2);
  });
  it('gives each wheel to one person', () => {
    for (const level of levels) for (const i of wheelsAt(level).keys()) expect(team(level).walkers.filter((w) => w.stops.some((s) => s.uses === 'line ' + i)), String(i)).toHaveLength(1);
  });
  it('gives everybody a place of their own under a lamp of their floor, reached from where the round begins', () => {
    for (const level of levels) for (const making of [false, true]) {
      const { walkers } = team(level, making), places = walkers.filter((w) => w.gather).map((w) => {
        const [from, end] = [w.gather![0]!, w.gather!.at(-1)!], [start] = w.stops, y = end.y ?? 0;
        expect([from.x, from.y ?? 0, from.z]).toEqual([start!.x, start!.y ?? 0, start!.z]);
        expect(start!.uses ?? start!.touch ?? start!.load).toBeUndefined();
        expect(Math.min(...lampsAt(level).filter((l) => l.y > y && l.y < y + 4).map((l) => Math.hypot(end.x - l.x, end.z - l.z))), `${end.x} ${end.z}`).toBeLessThan(4);
        return { ...end, y };
      });
      expect(walkers.length - places.length).toBe(making ? 1 : 0);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => { if (a.y === b.y) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.x} ${a.z} and ${b.x} ${b.z}`).toBeGreaterThan(2 * PERSONAL); }));
    }
  });
  it('leaves each way to a lamp free, whatever the moment they leave', () => {
    const steps = (list: readonly Stop[], round: boolean) => list.flatMap((a, i) => { if (!round && i + 1 === list.length) return []; const b = list[(i + 1) % list.length]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12)); return Array.from({ length: n + 1 }, (_, k) => [a.x + ((b.x - a.x) * k) / n, (a.y ?? 0) + (((b.y ?? 0) - (a.y ?? 0)) * k) / n, a.z + ((b.z - a.z) * k) / n] as const); });
    for (const level of levels) {
      const { walkers } = team(level), all = walkers.map((w) => ({ way: steps(w.gather!, false), all: steps(w.stops, true) })), close: string[] = [];
      all.forEach((a, i) => all.forEach((b, j) => {
        if (i === j) return;
        let near = 9;
        for (const p of a.way) for (const q of [...b.all, ...b.way]) if (Math.abs(p[1] - q[1]) < 1.5) near = Math.min(near, Math.hypot(p[0] - q[0], p[2] - q[2]));
        if (near < 0.5) close.push(`level ${level}: ${i} meets ${j} at ${near.toFixed(2)}`);
      }));
      expect(close).toEqual([]);
    }
  });
  it('sets a case down where it is taken next, on rounds of at least half a minute', () => {
    for (const { stops, pace } of team(3).walkers) {
      const held = stops.filter((s) => s.load);
      held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
      expect(new Round(stops, pace ?? WALK).lap).toBeGreaterThan(30);
    }
  });
});
