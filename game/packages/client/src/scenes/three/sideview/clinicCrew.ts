/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §§18, 38 */
import type { People } from '@atg/shared';
import type { ClinicFacts, Patient } from '../../../interior/clinic';
import { crewShown } from '../../../interior/roomPlan';
import {
  AIR, ANALYSTS, BAY, bayAt, bedsAt, CONSULT, COUNTER, CUPBOARD, DECK, DESK, DOMED, FLIGHT, flightHead, flightStairs, FLOORS, FOOT, from, GARDEN, HUB_Z, hubOf, landingsOf, LIFT, LINEN, PACKING, PREPARE, QUIET,
  RECEPTION, RECORDS, SEAT, seatsAt, SHELF, shelvesAt, stands, towerAt, WARD, wardAt, WATCH, WELL, wellHead, wellStairs, type Frame,
} from './clinicPlan';
import { faces } from './crew';
import { CHILD_STEP, feetOf, SEAT as SEAT_OF } from './homesPlan';
import { tallOf, type Role } from './people';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;
/** The two who talk in the consulting room share the same turns. */
const TALK = 1.7;
/** Two people wait under the canopy of the entrance, out of the rain, clear of its doors. */
const CANOPY = { u: 0.95, v: -5.5 } as const;

/** Clothes and face of a patient. They keep them in a bed. */
export const patientRole = ({ people, age, place, n }: Patient, seed: string): Role =>
  ({ people, age, dress: 'home', seed: Math.floor(dice(`${seed}|${place}|${n}`)() * 12) });
/** Somebody sits on a seat of a place, at `a` metres along it, and stays there. */
function sitter(level: number, role: Role, at: Frame, a: number, turn: number): Walker {
  const size = tallOf(role), child = role.age === 'children', [x, y, z] = from(level, at, [a, 0, 0]), face = at.yaw + turn, feet = feetOf({ x, z, face, floor: 0, kind: 'chair' }, size);
  return { stops: [{ ...feet, y: y + (child ? CHILD_STEP : 0), face, deed: 'sit', rest: 60, exact: true, seat: { y: child ? SEAT_OF.stool : SEAT.height, stays: true } }] };
}

/** Everybody on duty, the most useful first. Each one keeps to a place or a stretch of their own:
 * nobody crosses anybody on a floor, and nobody stands between the garden and somebody in a bed. */
function staff(level: number, seed: string, { beds, patients }: Pick<ClinicFacts, 'beds' | 'patients'>, doctor: Role): { walkers: Walker[]; rider?: Walker } {
  const n = levelOf(level), hub = hubOf(n), roll = dice(seed + '|clinic'), late = () => roll() * 40, places = bedsAt(n), ill = new Set(patients.filter((p) => p.place === 'bed').map((p) => p.n - 1));
  /** A stop `a` metres along a place and `c` metres in front of it, facing `turn` from its own front. */
  const at = (f: Frame, a: number, c: number, rest = 0, turn = BACK, more: Partial<Stop> = {}): Stop => { const [x, y, z] = from(n, f, [a, 0, c]); return { x, y, z, ...(rest ? { rest, face: f.yaw + turn } : {}), ...more }; };
  const read = (f: Frame, a: number, c: number, rest: number, turn = BACK) => at(f, a, c, rest, turn, { deed: 'read' }), look = (f: Frame, a: number, c: number, rest: number, turn = BACK) => at(f, a, c, rest, turn, { deed: 'stand' });
  /** Both hands flat on a top that faces the person. No tool is ever held near a patient. */
  const flat = (f: Frame, a: number, c: number, turn: number, rest: number, high: number, step = 0.42): Stop[] => facing(at(f, a, c, rest, turn, { deed: 'work', exact: true, touch: { y: high, z: FOOT.stands, wide: 0.19, flat: true, quiet: true } }), false, step);
  /** On the forecourt, from the hub, and in the lane, from the hub along it. */
  const yard = (u: number, v: number, floor = 1): Stop => ({ x: hub + u, y: FLOORS[floor], z: HUB_Z + v }), ring = (r: number, deg: number, floor = 1) => { const { u, v } = bayAt(r, deg, floor); return yard(u, v, floor); };
  const lane = (u: number, z: number): Frame => ({ u, v: z - HUB_Z, y: 0, yaw: 0 });

  const nurse = (i: number): Walker => {
    const f = places[i]!, more = { pace: 0.7, late: late() };
    // Under the glass there is no place for anybody else: this nurse stays outside.
    if (i === DOMED) return { stops: [look(wardAt(WARD.near + 0.5, 14), 0, 0, 19, 0), read(wardAt(WARD.near + 0.8, 27), 0, 0, 15, 0)], ...more, slate: true };
    const x = FOOT.dx + FOOT.stands;
    // An open bed is watched from its foot. A closed one is only looked over, now and then.
    return { stops: beds[i]!.open ? [read(f, 1.52, 0.92, 8, LEFT - 0.3), ...flat(f, x, 0, LEFT, ill.has(i) ? 24 : 12, FOOT.top, FOOT.step), read(f, 1.6, 0.86, 13, LEFT)] : [read(f, 1.5, 0.92, 21), look(f, 1.62, 0.8, 14, LEFT)], ...more };
  };
  /** Between two spots of a place: they read at one, look at the other. */
  const between = (f: Frame, a: number, b: number, c: number, turn = BACK, slate = false): Walker => ({ stops: [read(f, (a + b) / 2, c, 9, turn), look(f, a, c + 0.06, 11, turn + 0.2), read(f, b, c, 13, turn - 0.2)], pace: 0.8, late: late(), slate });
  const talks = patients.some((p) => p.place === 'consult'), physician = sitter(n, doctor, CONSULT.at, CONSULT.doctor, LEFT);
  if (talks) physician.talk = { seed: TALK, side: 0 }; else physician.slate = true;
  const [s1, s2, s3] = shelvesAt as [number, number, number], store = lane(0, SHELF.z), pharmacist: Walker = { stops: [read(store, s2, 1.35, 12), look(store, s1 + 0.2, 1.05, 10), read(store, s3 - 0.2, 1.05, 12)], pace: 0.75, late: late(), slate: true };
  const behind = -COUNTER.depth / 2, host: Walker = { stops: [look(COUNTER.at, 0, behind - 0.85, 5, 0), ...flat(COUNTER.at, -0.45, behind - 0.36, 0, 22, COUNTER.top), read(COUNTER.at, 0, behind - 0.95, 9, 0), ...flat(COUNTER.at, 0.45, behind - 0.36, 0, 18, COUNTER.top)], pace: 0.7 };
  // Once round the garden, between the basin and its lamps, without a stop in the open, then back out of the weather.
  const gardener: Walker = { stops: [{ ...yard(-CANOPY.u, CANOPY.v), rest: 14, face: 0, deed: 'read' }, ...Array.from({ length: 13 }, (_, i) => ring(GARDEN.walk, -16 - i * 27.4))], pace: 0.8, late: late(), slate: true };
  // One case of supplies, from one stand to the other and back.
  const [a, b] = stands, mid = (a.u + b.u) / 2, hold = (s: { u: number; z: number }, deed: 'lift' | 'drop') => take(hub + s.u, 0, s.z, BACK, deed), aisle = (s: { u: number }): Stop => ({ x: hub + s.u + Math.sign(mid - s.u) * 0.3, z: -5.75, carry: true });
  const porter: Walker = { stops: [{ x: hub + mid, z: -5.6, rest: 6, face: BACK }, ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), { x: hub + mid + 0.1, z: -5.65, rest: 13, face: BACK, deed: 'read' }, ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.8, late: late() };
  /** One flight for one person: what they do at its foot, then at its head. */
  const climb = (low: Stop, high: Stop, below: Stop[], foot: Stop[], head: Stop, above: Stop[], stairs: Walker['stairs']): Walker =>
    ({ stops: [...below, ...foot.map((s, i) => ({ ...s, pace: i === foot.length - 1 ? 0.6 : undefined })), { ...low, pace: 0.6 }, { ...high, pace: 0.7 }, head, ...above, { ...head, pace: 0.9 }, { ...high, pace: 0.6 }, { ...low, pace: 0.55 }, ...[...foot].reverse()], pace: 0.9, late: late(), stairs });
  const roof = [ring(9.6, 85, 2), ring(7.79, 79, 2), ring(7.79, 67, 2), ring(7.79, 55, 2), ring(7.79, 43, 2)];
  const clerk = climb(yard(FLIGHT.u, FLIGHT.foot), yard(FLIGHT.u, flightHead, 2), [{ ...yard(CANOPY.u, CANOPY.v), rest: 11, face: 0, deed: 'read' }],
    [ring(6.5, 28), ring(6.6, 48), ring(6.65, 68), ring(6.65, 88), yard(5.6, 3), yard(7.2, 5), yard(9.3, 8.45), yard(FLIGHT.u, 8.72)], yard(FLIGHT.u, 1.25, 2), [...roof, read(RECORDS.at, 0.3, 1.5, 9), look(RECORDS.at, -0.35, 1.2, 12), read(RECORDS.at, -0.1, 1.55, 6, 0), ...[...roof].reverse()], flightStairs(n));
  const usher = climb({ x: hub + WELL.foot, z: WELL.z }, { x: hub + wellHead, z: WELL.z, y: DECK }, [{ x: hub - 6.95, z: WELL.z, rest: 12, face: 0, deed: 'read' }], [{ x: hub - 7.05, z: WELL.z }], { x: hub + wellHead - 0.56, z: WELL.z, y: DECK },
    [yard(-12.7, 5.6), yard(-11, 4.9), yard(-7.2, 3.4), yard(-6.45, 1), ring(6.6, -66), ring(6.7, -46), { ...ring(8.25, -44.4), rest: 10, face: RECEPTION.yaw + BACK, deed: 'read' }, { ...ring(7.95, -40), rest: 6, face: 0, deed: 'stand' }, ring(6.7, -46), ring(6.6, -66), yard(-6.45, 1), yard(-7.2, 3.4), yard(-11, 4.9), yard(-12.7, 5.6)], wellStairs(n));
  const bench: Walker = { stops: [...flat(PREPARE.at, -0.35, PREPARE.depth / 2 + 0.36, BACK, 17, PREPARE.top), read(PREPARE.at, 0.2, 1.4, 9), ...flat(PREPARE.at, 0.3, PREPARE.depth / 2 + 0.36, BACK, 21, PREPARE.top)], pace: 0.7, late: late() };
  const watch: Walker = { stops: [...flat(lane(WATCH.u, WATCH.z), -0.39, WATCH.depth / 2 + 0.36, BACK, 26, WATCH.top), read(lane(WATCH.u, WATCH.z), 0.1, 1.15, 9), ...flat(lane(WATCH.u, WATCH.z), 0.39, WATCH.depth / 2 + 0.36, BACK, 19, WATCH.top)], pace: 0.7, late: late() };

  // The beds that serve come first, and among them those with somebody in them.
  const order = places.map((_, i) => i).sort((p, q) => Number(beds[q]!.open) - Number(beds[p]!.open) || Number(ill.has(q)) - Number(ill.has(p)) || p - q).map(nurse);
  const team: Walker[] = [physician, order.shift()!, pharmacist, host, order.shift()!, gardener, porter, clerk, bench, usher, watch, between(LINEN.at, -0.6, 0.6, 1.05)];
  let rider: Walker | undefined;
  if (n > 1) {
    const { wait, top } = LIFT, hall = (r: number, floor: number, rest: number, face: number, deed: Stop['deed']): Stop => ({ ...yard(0, -r, floor), rest, face, deed }), out = (i: number) => (i > 3 ? top : wait), halls = landingsOf(n);
    const ride = (i: number, j: number): Stop[] => [{ ...yard(0, out(i), i), rest: 2, face: BACK, pace: 0.7 }, { ...yard(0, LIFT.v, i), rest: 2.4, face: 0, pace: j - i > 2 || i - j > 2 ? 1.5 : 0.9 }, { ...yard(0, LIFT.v, j), rest: 1.8, face: 0, pace: 0.7 }, yard(0, out(j), j)];
    const visits: Stop[][] = [[hall(8.7, 1, 16, 0, 'read')], [hall(9.5, 2, 11, 0, 'stand')], [hall(10.1, 3, 13, 0, 'read')], [{ ...yard(0, top + 0.02, 4), rest: 9, face: 0, deed: 'stand' }]];
    rider = { lift: true, pace: 0.8, late: late(), slate: true, stops: halls.flatMap((i, k) => [...visits[i - 1]!, ...ride(i, halls[(k + 1) % halls.length]!)]) };
    team.push(...order, rider, between(lane(AIR.u, AIR.z), -0.6, 0.6, 1.35), between(QUIET, -0.45, 0.45, 0.88, 0, true), between(wardAt(4.05, -58), -0.45, 0.45, 0));
  }
  if (n > 2) team.push(
    ...ANALYSTS.map(({ u, v }): Walker => ({ stops: [read(towerAt(u, v), u > 0 ? -0.35 : 0.35, 0.95, 9), ...flat(towerAt(u, v), 0, 0, BACK, 26, DESK.top)], pace: 0.7, late: late() })),
    { stops: [read({ u: BAY.u + 1.75, v: BAY.back, y: DECK, yaw: 0 }, 0.1, 1.45, 12), look({ u: BAY.u + 1.75, v: BAY.back, y: DECK, yaw: 0 }, 0.1, 3.3, 9, LEFT)], pace: 0.8, late: late(), slate: true },
    { stops: [...flat(lane(PACKING.u, PACKING.z), -0.3, PACKING.depth / 2 + 0.36, BACK, 18, PACKING.top), read(lane(PACKING.u, PACKING.z), 0.1, 1.35, 10), ...flat(lane(PACKING.u, PACKING.z), 0.3, PACKING.depth / 2 + 0.36, BACK, 15, PACKING.top)], pace: 0.7, late: late() },
    { stops: [...flat(wardAt(WARD.far - 0.16 - 0.4, 56), 0.25, 0.61, BACK, 20, 0.965, 0.3), read(wardAt(4, 56), 0.1, 0.15, 12)], pace: 0.7, late: late() },
    between(lane(CUPBOARD.u, CUPBOARD.z), -0.5, 0.5, 1.2),
  );
  return { walkers: team, rider };
}

export interface ClinicTeam { shift: Shift; roles: Role[]; /** How many of the shift are drawn: the crew of the room, then who sits. */ hands: number; /** Whose way goes through the lift. */ rider?: Walker }
/** The people of the clinic: those on duty, then the patients on their seats. */
export function clinicTeam(level: number, seed: string, facts: Pick<ClinicFacts, 'beds' | 'patients'>, crew: number, folk: readonly [number, number, number]): ClinicTeam {
  const shown = crew ? crewShown(crew, levelOf(level)) : 0, who = shown ? faces(folk) : [], roll = dice(seed + '|duty');
  const roles: Role[] = Array.from({ length: shown }, (_, i) => ({ people: who[i % who.length] ?? ('human' as People), age: 'actives', dress: 'apron', seed: Math.floor(roll() * 12) }));
  const { walkers: all, rider } = shown ? staff(level, seed, facts, roles[0]!) : { walkers: [], rider: undefined }, walkers = all.slice(0, shown);
  for (const p of facts.patients) if (p.place !== 'bed') {
    const role = patientRole(p, seed), consults = p.place === 'consult';
    walkers.push({ ...sitter(level, role, consults ? CONSULT.at : RECEPTION, consults ? CONSULT.patient : seatsAt[p.n - 1]!, consults ? RIGHT : 0), ...(consults ? { talk: { seed: TALK, side: 1 as const } } : {}) });
    roles.push(role);
  }
  return { shift: { drivers: [], walkers, apart: true, floors: FLOORS }, roles, hands: walkers.length, rider: rider && walkers.includes(rider) ? rider : undefined };
}
