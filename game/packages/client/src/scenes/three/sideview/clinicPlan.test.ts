/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
import { describe, expect, it } from 'vitest';
import { crewShown } from '../../../interior/roomPlan';
import { clinicPlace } from './clinic';
import { clinicTeam } from './clinicCrew';
import { BAY, BED, bedsAt, clinicRoom, CONSULT, COUNTER, DOME, ENTRANCE, FOOT, gapsOf, levelBoard, packs, SEAT, seatsAt, SHELF, shelvesAt, shownOf, TOWER, TROUBLE } from './clinicPlan';
import { Round, WALK } from './rounds';
import { sampleClinic } from './sampleRoom';
import { PERSONAL } from './traffic';
import { SideView } from './view';

const levels = [1, 2, 3] as const;
const teamOf = (level: number, illness = 1, options: Parameters<typeof sampleClinic>[2] = {}) => { const plan = sampleClinic(level, illness, options); return { plan, facts: plan.clinic!, ...clinicTeam(level, plan.id, plan.clinic!, plan.crew, plan.folk) }; };

describe('the clinic in metres', () => {
  it('follows the way of a patient: entrance, reception, seats, doctor, medicines, beds', () => {
    for (const l of levels) {
      const order = [ENTRANCE.x, COUNTER.x, ...seatsAt.map((s) => s.x), CONSULT.patient, CONSULT.doctor, ...shelvesAt, ...bedsAt(l), ...(l > 2 ? [TOWER.x, BAY.x] : []), levelBoard(l).x, clinicRoom(l).length];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });
  it('keeps every bed where it was, and adds a wing at each level', () => {
    expect(levels.map((l) => bedsAt(l).length)).toEqual([2, 4, 4]);
    expect(bedsAt(2).slice(0, 2)).toEqual(bedsAt(1)); expect(bedsAt(3)).toEqual(bedsAt(2));
    for (const l of [2, 3]) { expect(clinicRoom(l).length).toBeGreaterThan(clinicRoom(l - 1).length + 5); expect(clinicRoom(l).height).toBeGreaterThan(clinicRoom(l - 1).height); }
    for (const x of bedsAt(2).slice(2)) { expect(x - BED.half).toBeGreaterThan(DOME.x - DOME.rx); expect(x + FOOT.dx).toBeLessThan(DOME.x + DOME.rx); }
  });
  it('leaves wall between two openings', () => {
    for (const l of levels) gapsOf(l).slice(1).forEach((g, i) => { const before = gapsOf(l)[i]!; expect(g.x - g.width / 2 - before.x - before.width / 2).toBeGreaterThan(1); });
  });
  it('gives each pack a place of its own, and keeps one on show as long as something is left', () => {
    for (const x of shelvesAt) { const all = packs(x); expect(new Set(all.map((p) => `${p.x.toFixed(2)} ${p.y}`)).size).toBe(all.length); for (const p of all) expect(Math.abs(p.x - x)).toBeLessThan(SHELF.width / 2 - 0.1); }
    expect([0, 0.0001, 0.5, 1, 4].map((s) => shownOf(s, 12))).toEqual([0, 1, 6, 12, 12]);
  });
});

describe('the first view', () => {
  it.each([[1440, 780, 345], [1152, 640, 314], [1920, 860, 345], [915, 330, 314]] as const)('shows the doctor, the medicines and the place of a trouble on %i by %i, clear of the panel', (w, h, aside) => {
    for (const level of levels) {
      const { room, start, narrow } = clinicPlace(level), view = new SideView(room, start, narrow);
      view.aside = aside; view.resize(w, h);
      const s = view.shot(), at = (x: number, z: number) => { const k = s.distance / (s.distance - z); return w / 2 + ((x - s.x) * k * h) / s.tall; };
      for (const [x, z] of [[CONSULT.patient - 0.3, CONSULT.z], [CONSULT.doctor + 0.3, CONSULT.z], [shelvesAt[0]! - 0.6, SHELF.z], [shelvesAt[2]! + 0.6, SHELF.z], [TROUBLE.x - TROUBLE.hx, TROUBLE.z], [TROUBLE.x + TROUBLE.hx, TROUBLE.z]] as const) {
        expect(at(x, z), `${x} at level ${level}`).toBeGreaterThan(0);
        expect(at(x, z), `${x} at level ${level}`).toBeLessThan(w - aside);
      }
    }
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
    expect(doctor!.stops[0]!.face).toBe(-patient!.stops[0]!.face!);
    expect(doctor!.stops[0]!.seat).toEqual(patient!.stops[0]!.seat);
    // Nobody to see: the doctor reads.
    const alone = teamOf(1, 0).shift.walkers[0]!;
    expect(alone.talk).toBeUndefined(); expect(alone.slate).toBe(true);
  });
  it('sends the first ones on duty to the beds that serve', () => {
    for (const level of levels) for (const rate of [0.25, 0.5, 1]) {
      const { facts, shift: { walkers } } = teamOf(level, 1, { workforce: 34, rate }), X = bedsAt(level), nurse = walkers[1]!.stops, i = X.findIndex((x) => Math.abs(nurse[0]!.x - x - 2) < 0.4);
      expect(facts.beds[i]!.open).toBe(true);
      expect(nurse.some((s) => s.touch?.flat)).toBe(true);
    }
  });
  it('never puts a tool in a hand, nor somebody between the hall and a bed or the medicines', () => {
    for (const level of levels) {
      const { plan, shift: { walkers } } = teamOf(level);
      for (const w of walkers.slice(0, crewShown(plan.crew, level))) for (const s of w.stops) {
        expect(s.uses).toBeUndefined(); expect(s.deed).not.toBe('weld');
        if (s.touch) expect(s.touch).toMatchObject({ flat: true, quiet: true });
        for (const x of bedsAt(level)) if (s.rest && Math.abs(s.x - x) < BED.half) expect(s.z).toBeLessThan(BED.z - 1);
        // The shelves tell the main stop: only the pharmacist stands before them, one step away.
        if (s.rest && s.x > shelvesAt[0]! - 0.7 && s.x < shelvesAt[2]! + 0.7) expect(s.z).toBeLessThan(SHELF.z + 1.5);
      }
    }
  });
  it('draws the way of each one clear of every other way', () => {
    for (const level of levels) {
      const { walkers } = teamOf(level).shift, ways = walkers.map(({ stops, pace }) => { const r = new Round(stops, pace ?? WALK); return Array.from({ length: Math.ceil(r.lap * 4) }, (_, i) => r.at(i / 4)); });
      ways.forEach((a, i) => ways.slice(i + 1).forEach((b, j) => { let near = Infinity; for (const p of a) for (const q of b) near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); expect(near, `${level}: ${i} and ${i + 1 + j}`).toBeGreaterThan(PERSONAL); }));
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
    walkers.forEach((w, i) => { if (roles[i]!.age === 'children') { expect(w.stops[0]!.y).toBeGreaterThan(0.1); expect(w.stops[0]!.y! + w.stops[0]!.seat!.y).toBeCloseTo(SEAT.height); } });
  });
});
