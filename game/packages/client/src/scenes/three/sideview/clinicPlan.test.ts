/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 */
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { buildStructure } from '../colonyModels';
import { clinicPlace } from './clinic';
import { clinicTeam } from './clinicCrew';
import {
  AIR, BAY, BED, bedsAt, clinicRoom, CONSULT, COUNTER, CUPBOARD, DECK, DOME, DOMED, DUTY, dutyBoard, FLIGHT, flightHead, FLOORS, FOOT, from, GARDEN, HOLE, HUB_Z, hubOf, LANE, landingsOf, leftOf, LIP, levelBoard, MEDALLION, PACKING, packs, PAD, PLATE,
  RECEPTION, roofOver, SEAT, seatsAt, SHELF, shelvesAt, shownOf, STOREYS, storeysOf, TOWER, TROUBLE, UNIT, WARD, WATCH, WELL, wellHead, type Frame,
} from './clinicPlan';
import { Round, WALK } from './rounds';
import { sampleClinic } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
const teamOf = (level: number, illness = 1, options: Parameters<typeof sampleClinic>[2] = {}) => { const plan = sampleClinic(level, illness, options); return { plan, facts: plan.clinic!, ...clinicTeam(level, plan.id, plan.clinic!, plan.crew, plan.folk) }; };
/** A point of the room, told from a place: metres along it, in front of it, over its floor. */
const told = (level: number, f: Frame, p: { x: number; y?: number; z: number }) => { const [ox, oy, oz] = from(level, f, [0, 0, 0]), dx = p.x - ox, dz = p.z - oz, c = Math.cos(f.yaw), s = Math.sin(f.yaw); return { a: dx * c - dz * s, c: dx * s + dz * c, up: (p.y ?? 0) - oy }; };

describe('the clinic in metres', () => {
  it('goes round its garden: reception on the left, doctor on the right, beds after them, storeys over them', () => {
    expect(COUNTER.at.u).toBeLessThan(-GARDEN.basin); expect(RECEPTION.u).toBeLessThan(COUNTER.at.u); expect(CONSULT.at.u).toBeGreaterThan(GARDEN.basin); expect(bedsAt(1)[0]!.u).toBeGreaterThan(CONSULT.at.u);
    // Each room of the storeys looks at the garden.
    for (const f of [COUNTER.at, RECEPTION, CONSULT.at]) expect(Math.sin(f.yaw) * f.v).toBeCloseTo(Math.cos(f.yaw) * f.u, 6);
    for (const f of [RECEPTION, COUNTER.at, CONSULT.at, ...bedsAt(3)]) expect(Math.hypot(f.u, f.v)).toBeGreaterThan(GARDEN.walk + PERSONAL);
  });
  it('keeps every place of the level before, and gives each new bed a floor of its own', () => {
    expect(levels.map((l) => bedsAt(l).length)).toEqual([2, 4, 4]);
    expect(bedsAt(2).slice(0, 2)).toEqual(bedsAt(1)); expect(bedsAt(3)).toEqual(bedsAt(2));
    expect(bedsAt(2).map((f) => FLOORS.indexOf(f.y as never))).toEqual([1, 2, 1, 3]);
    expect(Math.hypot(bedsAt(2)[DOMED]!.u - WARD.u, bedsAt(2)[DOMED]!.v - WARD.v)).toBe(0); expect(DOME.radius).toBeGreaterThan(Math.hypot(BED.half, BED.deep));
    expect(levels.map((l) => storeysOf(l).length)).toEqual([2, 3, 3]); expect(levels.map((l) => landingsOf(l).length)).toEqual([0, 3, 4]);
    for (const l of [2, 3]) { expect(clinicRoom(l).height).toBeGreaterThan(clinicRoom(l - 1).height + 5); expect(clinicRoom(l).length).toBeGreaterThanOrEqual(clinicRoom(l - 1).length); }
  });
  it('orders the lane, with the signs clear of each other and of the shelves', () => {
    for (const l of levels) {
      const order = [...(l > 1 ? [AIR.u] : []), wellHead, WELL.foot, DUTY.u, WATCH.u, ...shelvesAt, PACKING.u, PLATE.u, ...(l > 2 ? [CUPBOARD.u] : [])];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(levelBoard(l).x - dutyBoard(l).x).toBeGreaterThan(8); expect(hubOf(l) + order[0]!).toBeGreaterThan(0.6); expect(hubOf(l) + order.at(-1)!).toBeLessThan(clinicRoom(l).length - 0.6);
      expect(shelvesAt[0]! - SHELF.width / 2).toBeGreaterThan(WATCH.u + WATCH.width / 2 + 0.6);
    }
  });
  it('gives each pack a place of its own, and keeps one on show as long as something is left', () => {
    for (const x of shelvesAt) { const all = packs(x); expect(new Set(all.map((p) => `${p.x.toFixed(2)} ${p.y}`)).size).toBe(all.length); for (const p of all) expect(Math.abs(p.x - x)).toBeLessThan(SHELF.width / 2 - 0.1); }
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 12))).toEqual([0, 1, 6, 12, 12]);
  });
  it('lets each flight begin and end on its two floors, with room for a head under the forecourt', () => {
    expect(FLIGHT.count * FLIGHT.rise).toBeCloseTo(FLOORS[2] - FLOORS[1]); expect(WELL.count * WELL.rise).toBeCloseTo(FLOORS[1]);
    expect(flightHead).toBeLessThan(FLIGHT.foot); expect(wellHead).toBeLessThan(WELL.foot);
    // Where the plinth closes over the flight, the highest tread under it leaves two metres.
    expect(HOLE.to).toBeGreaterThan(WELL.foot - 0.1); expect(HOLE.from).toBeLessThanOrEqual(wellHead);
    expect(HOLE.back).toBeGreaterThan(LANE.back); expect(HOLE.front).toBeLessThan(LIP);
  });
  it('keeps rain and snow out of every storey, the dome, the tower and the lane, and lets them fall on the garden', () => {
    for (const l of levels) {
      const over = (f: { u: number; v: number }) => roofOver(l, hubOf(l) + f.u, HUB_Z + f.v);
      for (const f of [RECEPTION, COUNTER.at, CONSULT.at, ...bedsAt(l)]) expect(over(f)!).toBeGreaterThan(f.y + 2.4 - (f === bedsAt(l)[DOMED] ? 0.3 : 0));
      if (l > 2) { expect(over({ u: 0, v: TOWER.v })).toBe(DECK + TOWER.cap); expect(over({ u: BAY.u, v: BAY.front - 0.5 })!).toBeGreaterThan(DECK + 3); }
      for (const [u, v] of [[0, 0], [3, 3], [-4, 0], [0, 6]] as const) expect(over({ u, v })).toBe(DECK);
      for (const u of [...shelvesAt, DUTY.u, PLATE.u]) expect(roofOver(l, hubOf(l) + u, -6.2)!).toBeGreaterThanOrEqual(DECK);
      expect(roofOver(l, hubOf(l), -3)).toBeNull();
    }
  });
});

describe('the same clinic as on the colony', () => {
  /** Every corner of the model, from the hub: to the right, to the viewer, up. In units of the colony. */
  const corners = (level: number) => {
    const out: { u: number; v: number; y: number; r: number; a: number }[] = [], p = new T.Vector3(), model = buildStructure('clinic', level); model.updateMatrixWorld(true);
    model.traverse((o) => { if (!(o instanceof T.Mesh)) return; const at = (o.geometry as T.BufferGeometry).getAttribute('position'); for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld); const x = p.x + 0.02, z = p.z + 0.02, u = (x - z) / Math.SQRT2, v = (x + z) / Math.SQRT2; out.push({ u, v, y: p.y, r: Math.hypot(u, v), a: (Math.atan2(u, -v) * 180) / Math.PI }); } });
    return out;
  };
  it('has its storeys at the same height, as deep and as wide', () => {
    for (const l of levels) {
      const all = corners(l);
      for (const s of storeysOf(l)) {
        const top = 0.08 + (s.y + s.high) / UNIT, ring = all.filter((c) => Math.abs(c.y - top) < 0.0004 && c.r < s.far / UNIT + 0.02 && c.r > s.near / UNIT - 0.02);
        expect(ring.length, `storey at ${s.y} of level ${l}`).toBeGreaterThan(8);
        expect(Math.abs(Math.min(...ring.map((c) => c.r)) * UNIT - s.near)).toBeLessThan(0.7); expect(Math.abs(Math.max(...ring.map((c) => c.r)) * UNIT - s.far)).toBeLessThan(0.7);
        expect(Math.abs(Math.max(...ring.filter((c) => c.r > s.far / UNIT - 0.01).map((c) => c.a)) - s.half)).toBeLessThan(4);
        // The first one gives a closed bay to the side ward: two rooms cannot stand in the same place.
        expect(leftOf(l, s)).toBe(l > 1 && s === STOREYS[0] ? (s.half * 7) / 9 : s.half);
      }
    }
  });
  it('is as high as the model at each level, and has its landing round, its ward and its tower where they are', () => {
    const top = levels.map((l) => Math.max(...corners(l).map((c) => c.y)) * UNIT);
    expect(DECK + TOWER.tip).toBeGreaterThan(top[2]! - 1); levels.forEach((l, i) => expect(clinicRoom(l).height).toBeGreaterThan(top[i]!));
    const near = (l: number, u: number, v: number, r: number, y: number) => corners(l).filter((c) => Math.hypot(c.u - u / UNIT, c.v - v / UNIT) < r / UNIT && Math.abs(c.y - 0.08 - y / UNIT) < 0.012).length;
    for (const l of levels) { expect(near(l, PAD.u, PAD.v, PAD.radius + 0.1, PAD.top)).toBeGreaterThan(20); expect(near(l, WARD.u, WARD.v, DOME.radius, DOME.high) > 0).toBe(l > 1); expect(near(l, 0, TOWER.v, TOWER.collar + 0.1, TOWER.floor) > 0).toBe(l > 2); }
    expect(near(1, 0, 0, GARDEN.basin + 0.1, 0.9)).toBeGreaterThan(20);
    expect(near(1, 0, -MEDALLION.r, MEDALLION.radius + 0.2, MEDALLION.y)).toBeGreaterThan(8);
  });
});

const look = (level: number, w: number, h: number, aside: number) => {
  const { room, start, narrow, deep } = clinicPlace(level), view = new SideView(room, start, narrow, deep);
  view.aside = aside; view.resize(w, h);
  const spot = ([x, y, z]: readonly [number, number, number]) => { const s = view.shot(), k = (s.distance / (s.distance - z)) * (h / s.tall); return { x: w / 2 + (x - s.x) * k, y: h / 2 - ((s.eye - s.middle) * h) / s.tall - (y - s.eye) * k, k }; };
  return { view, spot, hub: (u: number, up: number, v: number) => spot([hubOf(level) + u, DECK + up, HUB_Z + v]) };
};
const screens = [[1440, 780, 345], [1095, 780, 0], [1152, 610, 314], [838, 610, 0], [1280, 480, 314], [915, 330, 314], [601, 330, 0], [390, 700, 0], [1920, 860, 345], [1920, 1080, 0]] as const;

describe('the first view', () => {
  it.each(screens)('shows the garden, the way in and the people of the first storey on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { hub } = look(level, w, h, aside), inside = (what: string, u: number, up: number, v: number) => { const p = hub(u, up, v); expect(p.x, `${what} at level ${level}`).toBeGreaterThan(0); expect(p.x, `${what} at level ${level}`).toBeLessThan(w - aside); expect(p.y, `${what} at level ${level}`).toBeGreaterThan(0); expect(p.y, `${what} at level ${level}`).toBeLessThan(h); };
      for (const s of [-1, 1]) inside('garden', s * GARDEN.basin, GARDEN.rim, 0);
      inside('door', 0, 1, -5.4);
      if (w - aside > h * 1.05) { inside('reception', COUNTER.at.u - 0.5, 1.2, COUNTER.at.v); inside('doctor', CONSULT.at.u + 0.8, 1.2, CONSULT.at.v); }
      if (h > 400) { inside('trees', 0, GARDEN.crown.y, 0); inside('roof of the first storey', 0, STOREYS[0]!.high, -STOREYS[0]!.near); }
      expect(1.75 * hub(0, 0, 0).k, `a person at level ${level}`).toBeGreaterThan(h > 400 ? 40 : 24);
    }
  });
  it.each(screens)('climbs to the end of the aerial and comes back on %i by %i', (w, h, aside) => {
    for (const level of levels) {
      const { view, hub } = look(level, w, h, aside), top = level > 2 ? { up: TOWER.tip, v: TOWER.v } : { up: storeysOf(level).reduce((_, s) => s.y + s.high, 0) + 1.2, v: -9 }, first = view.shot().middle;
      for (let i = 0; i < 60; i++) view.key('ArrowUp');
      expect(hub(0, top.up, top.v).y, `level ${level}`).toBeGreaterThan(0);
      for (let i = 0; i < 60; i++) view.key('ArrowDown');
      expect(view.shot().middle).toBeLessThanOrEqual(first + 1e-6);
    }
  });
  it('shows the place of a trouble in front, behind the rail and clear of the garden', () => {
    expect(Math.hypot(Math.abs(TROUBLE.u) - TROUBLE.hx, TROUBLE.v - TROUBLE.hz)).toBeGreaterThan(GARDEN.walk + PERSONAL);
    for (const level of levels) for (const [w, h, aside] of screens.filter(([a, b, c]) => a - c > b * 1.05)) { const { hub } = look(level, w, h, aside); for (const s of [-1, 1]) { const p = hub(TROUBLE.u + s * TROUBLE.hx, 0.8, TROUBLE.v); expect(p.x, `${w} at level ${level}`).toBeGreaterThan(0); expect(p.x, `${w} at level ${level}`).toBeLessThan(w - aside); expect(p.y).toBeLessThan(h); } }
  });
});

describe('the people of the clinic', () => {
  it('has a job for everybody at full crew, and its own habits in each building', () => {
    for (const level of levels) { const { plan, hands, facts, shift, roles } = teamOf(level), seated = facts.patients.filter((p) => p.place !== 'bed').length; expect(hands).toBe(crewShown(plan.crew, level) + seated); expect(shift.walkers).toHaveLength(hands); expect(roles).toHaveLength(hands); }
    expect(teamOf(2).shift).toEqual(teamOf(2).shift);
    expect(teamOf(2).shift).not.toEqual(teamOf(2, 1, { id: 'b' }).shift);
  });
  it('dresses the crew for their work, and leaves the patients their own clothes', () => {
    const { plan, roles } = teamOf(3), crew = crewShown(plan.crew, 3);
    expect(new Set(roles.slice(0, crew).map((r) => r.dress))).toEqual(new Set(['apron']));
    expect(new Set(roles.slice(crew).map((r) => r.dress))).toEqual(new Set(['home']));
    expect(roles.slice(crew).some((r) => r.people === 'forged')).toBe(false);
  });
  it('sits doctor and patient face to face at the same height, and lets one speak while the other listens', () => {
    const { shift: { walkers } } = teamOf(1), [doctor, patient] = walkers.filter((w) => w.talk);
    expect([doctor!.talk!.side, patient!.talk!.side]).toEqual([0, 1]);
    expect(doctor!.talk!.seed).toBe(patient!.talk!.seed);
    expect(Math.cos(doctor!.stops[0]!.face! - patient!.stops[0]!.face!)).toBeCloseTo(-1);
    expect(doctor!.stops[0]!.seat).toEqual(patient!.stops[0]!.seat);
    // Nobody to see: the doctor reads.
    const alone = teamOf(1, 0).shift.walkers[0]!;
    expect(alone.talk).toBeUndefined(); expect(alone.slate).toBe(true);
  });
  it('sends the first ones on duty to the beds that serve', () => {
    for (const level of levels) for (const rate of [0.25, 0.5, 1]) {
      const { facts, shift: { walkers } } = teamOf(level, 1, { workforce: 34, rate }), nurse = walkers[1]!.stops, i = bedsAt(level).findIndex((f) => { const { a, c, up } = told(level, f, nurse[0]!); return Math.abs(up) < 0.01 && Math.hypot(a, c) < 3.4; });
      expect(facts.beds[i]!.open).toBe(true);
      // Under the glass nobody else has a place: that nurse watches from outside.
      expect(nurse.some((s) => s.touch?.flat)).toBe(i !== DOMED);
    }
  });
  it('never puts a tool in a hand, nor somebody between the garden and a bed or before the medicines', () => {
    for (const level of levels) {
      const { plan, shift: { walkers } } = teamOf(level);
      for (const w of walkers.slice(0, crewShown(plan.crew, level))) for (const s of w.stops) {
        expect(s.uses).toBeUndefined(); expect(s.deed).not.toBe('weld');
        if (s.touch) expect(s.touch).toMatchObject({ flat: true, quiet: true });
        for (const f of bedsAt(level)) { const { a, c, up } = told(level, f, s); if (s.rest && Math.abs(up) < 0.01 && Math.abs(a) < BED.half) expect(c < 0 || c > 3, `level ${level}: ${c}`).toBe(true); }
        // The shelves tell the main stop: only the pharmacist stands before them, one step away.
        if (s.rest && !s.y && s.x > hubOf(level) + shelvesAt[0]! - 0.7 && s.x < hubOf(level) + shelvesAt[2]! + 0.7) expect(s.z).toBeLessThan(SHELF.z + 1.5);
      }
    }
  });
  it('draws the way of each one clear of every other way', () => {
    for (const level of levels) {
      const { walkers } = teamOf(level).shift, ways = walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return Array.from({ length: Math.ceil(r.lap * 4) }, (_, i) => r.at(i / 4)); });
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => { let near = Infinity; for (const p of a) for (const q of b) if (Math.abs((p.y ?? 0) - (q.y ?? 0)) < 1.9) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); expect(near, `${level}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL); }));
    }
  });
  it('sets a case down where it is taken next', () => {
    const porter = teamOf(1).shift.walkers.find((w) => w.stops.some((s) => s.deed === 'lift'))!, held = porter.stops.filter((s) => s.load);
    held.forEach((s, i) => { if (s.deed === 'lift') expect(s.load).toEqual(held.at(i - 1)!.load); });
  });
  it('puts a child only on a seat next to an adult, with a step under the feet', () => {
    const { facts, shift: { walkers }, roles } = teamOf(1, 1, { human: [160, 60, 0], vess: [0, 0, 0] }), children = facts.patients.filter((p) => p.age === 'children');
    expect(children.length).toBeGreaterThan(0);
    for (const c of children) { expect(c.place).toBe('seat'); expect(facts.patients.some((p) => p.place === 'seat' && p.age !== 'children' && Math.abs(p.n - c.n) === 1)).toBe(true); }
    walkers.forEach((w, i) => { if (roles[i]!.age === 'children') { expect(w.stops[0]!.y! - DECK).toBeGreaterThan(0.1); expect(w.stops[0]!.y! - DECK + w.stops[0]!.seat!.y).toBeCloseTo(SEAT.height); } });
  });
  it('sends people to every storey by the stairs and the lift, and each of them works there', () => {
    for (const level of levels) {
      const { shift: { walkers }, rider } = teamOf(level), floors = level > 2 ? FLOORS : level > 1 ? FLOORS.slice(0, 4) : FLOORS.slice(0, 3);
      for (const y of floors) expect(walkers.some((w) => w.stops.some((s) => (s.y ?? 0) === y && s.rest && s.deed)), `${y} at level ${level}`).toBe(true);
      // Two people walk on the two flights, one rides from landing to landing.
      expect(walkers.filter((w) => w.stairs)).toHaveLength(2); expect(!!rider).toBe(level > 1);
      if (rider) expect(new Set(rider.stops.map((s) => s.y)).size).toBe(landingsOf(level).length);
      // Nobody changes floor in another way.
      for (const w of walkers) if (!w.stairs && !w.lift) expect(new Set(w.stops.map((s) => s.y ?? 0)).size).toBe(1);
    }
  });
  it('lets nobody stop under the rain', () => {
    for (const level of levels) for (const { walkers } of [teamOf(level).shift, teamOf(level, 0.5, { workforce: 40, rate: 0.4 }).shift]) for (const s of walkers.flatMap((w) => w.stops)) if (s.rest) expect(roofOver(level, s.x, s.z), `level ${level}: ${(s.x - hubOf(level)).toFixed(1)}, ${(s.z - HUB_Z).toFixed(1)}`).toBeGreaterThan((s.y ?? 0) + 1.9);
  });
  it('walks round the garden without a foot in the basin', () => {
    for (const level of levels) for (const w of teamOf(level).shift.walkers) { const r = new Round(w.stops, w.pace ?? WALK); for (let t = 0; t < r.lap; t += 0.25) { const p = r.at(t); if ((p.y ?? 0) === DECK) expect(Math.hypot(p.x - hubOf(level), p.z - HUB_Z)).toBeGreaterThan(GARDEN.basin + 0.6); } }
  });
});
