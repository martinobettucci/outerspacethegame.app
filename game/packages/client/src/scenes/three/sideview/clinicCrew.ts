/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 */
import type { People } from '@atg/shared';
import type { ClinicFacts, Patient } from '../../../interior/clinic';
import { crewShown } from '../../../interior/roomPlan';
import { AIR, ANALYSTS, BED, bedsAt, CONSULT, COUNTER, ENTRANCE, FOOT, PLANTER, ROVER, SEAT, seatsAt, SHELF, shelvesAt, stands } from './clinicPlan';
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

/** Clothes and face of a patient. They keep them in a bed. */
export const patientRole = ({ people, age, place, n }: Patient, seed: string): Role =>
  ({ people, age, dress: 'home', seed: Math.floor(dice(`${seed}|${place}|${n}`)() * 12) });
/** Somebody sits, and stays there. */
function sitter(role: Role, at: { x: number; z: number; face: number }): Walker {
  const size = tallOf(role), child = role.age === 'children', feet = feetOf({ ...at, floor: 0, kind: 'chair' }, size);
  return { stops: [{ ...feet, y: child ? CHILD_STEP : 0, face: at.face, deed: 'sit', rest: 60, exact: true, seat: { y: child ? SEAT_OF.stool : SEAT.height, stays: true } }] };
}

/** Everybody on duty, the most useful first. Each one keeps to a place or a stretch of their own:
 * nobody crosses anybody, and nobody stands between the hall and somebody in a bed. */
function staff(level: number, seed: string, { beds, patients }: Pick<ClinicFacts, 'beds' | 'patients'>, doctor: Role): Walker[] {
  const n = levelOf(level), roll = dice(seed + '|clinic'), late = () => roll() * 40, X = bedsAt(n), ill = new Set(patients.filter((p) => p.place === 'bed').map((p) => p.n - 1));
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  /** Both hands flat on a top that faces the person. No tool is ever held near a patient. */
  const flat = (x: number, z: number, face: number, rest: number, high: number): Stop[] => facing({ x, z, deed: 'work', face, rest, exact: true, touch: { y: high, z: FOOT.stands, wide: 0.19, flat: true, quiet: true } });

  const nurse = (i: number): Walker => {
    const x = X[i]! + FOOT.dx + FOOT.stands;
    // An open bed is watched from its foot. A closed one is only looked over, now and then.
    return { stops: beds[i]!.open ? [read(x + 0.32, -6.35, 8, LEFT - 0.3), ...flat(x, BED.z, LEFT, ill.has(i) ? 24 : 12, FOOT.top), read(x + 0.36, -6.6, 13, LEFT)] : [read(x + 0.32, -6.35, 21, BACK), look(x + 0.36, -6.7, 14, LEFT)], pace: 0.7, late: late() };
  };
  const walk = (a: number, b: number, z: number, face: number, slate = false): Walker =>
    ({ stops: [read((a + b) / 2, z, 9, face), look(a, z + 0.1, 11, face + 0.2), read(b, z, 13, face - 0.2)], pace: 0.8, late: late(), slate });
  const talks = patients.some((p) => p.place === 'consult'), physician = sitter(doctor, { x: CONSULT.doctor, z: CONSULT.z, face: LEFT });
  if (talks) physician.talk = { seed: TALK, side: 0 }; else physician.slate = true;
  const pharmacist: Walker = { stops: [read(shelvesAt[1]!, SHELF.z + 1.35, 12), look(shelvesAt[0]! + 0.2, SHELF.z + 1.05, 10), read(shelvesAt[2]! - 0.2, SHELF.z + 1.05, 12)], pace: 0.75, late: late(), slate: true };
  const front = COUNTER.z - COUNTER.depth / 2, host: Walker = { stops: [look(COUNTER.x, front - 0.85, 5, 0), ...flat(COUNTER.x - 0.5, front - 0.36, 0, 22, COUNTER.top), read(COUNTER.x, front - 0.95, 9, 0), ...flat(COUNTER.x + 0.5, front - 0.36, 0, 18, COUNTER.top)], pace: 0.7 };
  // One case of supplies, from one stand to the other and back.
  const [a, b] = stands, mid = (a.x + b.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.3, -4.8, 0, BACK, { carry: true });
  const porter: Walker = { stops: [at(mid, -4.4, 6), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.8, late: late() };

  // The beds that serve come first, and among them those with somebody in them.
  const order = X.map((_, i) => i).sort((p, q) => Number(beds[q]!.open) - Number(beds[p]!.open) || Number(ill.has(q)) - Number(ill.has(p)) || p - q).map(nurse);
  const team: Walker[] = [
    physician, order.shift()!, pharmacist, host, order.shift()!,
    walk(8.2, 9.3, -6.5, BACK + 0.25, true), porter, walk(ENTRANCE.x - 0.7, ENTRANCE.x + 0.7, -9.8, 0.2), walk(24.4, 27.6, -11.6, 0, true), walk(14.2, 16, -11.7, BACK), walk(PLANTER.x - 1.3, PLANTER.x + 1.3, PLANTER.z - 1.1, 0), walk(22, 23.3, -4.6, BACK, true),
  ];
  if (n > 1) team.push(...order, walk(34, 38, -12, 0, true), walk(AIR.x - 0.35, AIR.x + 0.35, AIR.z + 1.9, BACK), walk(31.9, 32.6, -4.7, BACK), walk(35.3, 36.3, -4.6, BACK, true));
  if (n > 2) team.push(
    ...ANALYSTS.x.map((x): Walker => ({ stops: [read(x, -5.95, 9), ...flat(x, ANALYSTS.z + ANALYSTS.depth / 2 + 0.36, BACK, 26, ANALYSTS.top)], pace: 0.7, late: late() })),
    walk(ROVER.x - 0.8, ROVER.x + 0.8, ROVER.z + 3.6, BACK, true), walk(30.2, 32.4, -11.8, 0), walk(43.2, 46, -12.2, 0, true), walk(41, 43.4, -4.5, BACK),
  );
  return team;
}

export interface ClinicTeam { shift: Shift; roles: Role[]; /** How many of the shift are drawn: the crew of the room, then who sits. */ hands: number }
/** The people of the clinic: those on duty, then the patients on their seats. */
export function clinicTeam(level: number, seed: string, facts: Pick<ClinicFacts, 'beds' | 'patients'>, crew: number, folk: readonly [number, number, number]): ClinicTeam {
  const shown = crew ? crewShown(crew, levelOf(level)) : 0, who = shown ? faces(folk) : [], roll = dice(seed + '|duty');
  const roles: Role[] = Array.from({ length: shown }, (_, i) => ({ people: who[i % who.length] ?? ('human' as People), age: 'actives', dress: 'apron', seed: Math.floor(roll() * 12) }));
  const walkers = shown ? staff(level, seed, facts, roles[0]!).slice(0, shown) : [];
  for (const p of facts.patients) if (p.place !== 'bed') {
    const role = patientRole(p, seed), consults = p.place === 'consult';
    walkers.push({ ...sitter(role, consults ? { x: CONSULT.patient, z: CONSULT.z, face: RIGHT } : seatsAt[p.n - 1]!), ...(consults ? { talk: { seed: TALK, side: 1 as const } } : {}) });
    roles.push(role);
  }
  return { shift: { drivers: [], walkers, apart: true }, roles, hands: walkers.length };
}
