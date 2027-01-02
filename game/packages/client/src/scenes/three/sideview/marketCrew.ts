/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import type { People } from '@atg/shared';
import type { Counter, Customer, MarketFacts } from '../../../interior/market';
import { crewShown } from '../../../interior/roomPlan';
import { faces } from './crew';
import { onSpiral } from './gait';
import { feetOf } from './homesPlan';
import { ARCADE, atWing, BENCH, benchesAt, COUNTER, countersAt, DESKS, FLIGHT, flightsOf, LECTERN, MIDDLE, ROSTRUM, SPIRAL, stagesAt, stands, towerFloors, towerStairs, type Side } from './marketPlan';
import { tallOf, type Role } from './people';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;
/** Two who talk share the same turns: one seed for each counter, and one for the globe. */
const turnsOf = (n: number) => 1.7 + n * 1.3, GUIDE = turnsOf(4);
/** Whoever serves stands on the left of the middle, so that the bell of a lot stays in sight. */
const SERVES = 0.42;
/** From the edge of a table to the middle of whoever has their hands on it. */
const HANDS = 0.36;

/** A counter whose shutter is up. */
export const isOpen = (c: Counter) => c.kind === 'sale' || (c.kind !== 'free' && c.stop !== 'limit');
/** Where a customer stands or sits. */
function guest({ place, n, side }: Customer, level: number, role: Role): Walker {
  const stay = (x: number, z: number, face: number): Walker => ({ stops: [{ x, z, face, rest: 1e5 }] }), S = countersAt(level)[n - 1] ?? 0;
  if (place === 'bench') { const seat = benchesAt[n - 1]!; return { stops: [{ ...feetOf({ ...seat, floor: 0, kind: 'chair' }, tallOf(role)), y: 0, face: seat.face, deed: 'sit', rest: 60, exact: true, seat: { y: BENCH.height, stays: true } }] }; }
  if (place === 'lectern') return { ...stay(LECTERN.x - 0.05, -5.75, BACK - 0.05), talk: { seed: GUIDE, side: 1 } };
  // Whoever has just come in waits under the arcade, beside the tower.
  if (place === 'gate') return stay(18.6, -15, 0.35);
  // Beside the middle: nobody hides the lot, nor whoever serves.
  return side ? stay(S + 1, -5.12, BACK + 0.3) : { ...stay(S - 0.98, -5.12, BACK - 0.35), talk: { seed: turnsOf(n), side: 1 } };
}

/** Up or down the spiral stair of the tower, from one of its floors to another. They turn on each landing where
 * they stand, once both feet are down: the legs never cross. */
function climb(level: number, from: number, to: number): Stop[] {
  const stairs = towerStairs(level), floors = towerFloors(level), { lap } = SPIRAL, way = Math.sign(to - from), first = lap * from - 1, last = lap * to - 1, n = Math.abs(last - first) * 2;
  const landing = (floor: number, u: number, face: number, rest: number): Stop => { const { x, z } = onSpiral(stairs, u); return { x, y: floors[floor], z, face, rest, pace: 0.5 }; };
  return [landing(from, first, BACK, 1.1), landing(from, first, (way * BACK) / -2, 1.6), ...Array.from({ length: n - 1 }, (_, i) => { const { x, y, z } = onSpiral(stairs, first + (way * (i + 1)) / 2); return { x, y, z, pace: 0.55 }; }), landing(to, last, onSpiral(stairs, last).yaw + (way < 0 ? BACK : 0), 1.2), landing(to, last, 0, 1.6)];
}

/** Everybody on duty, the most useful first. Each one keeps to a place or a stretch of their own:
 * nobody crosses anybody, a lift or a pan. */
function staff(level: number, seed: string, { counters, floor, customers }: Pick<MarketFacts, 'counters' | 'floor' | 'customers'>): Walker[] {
  const n = levelOf(level), roll = dice(seed + '|market'), late = () => roll() * 40, X = countersAt(n);
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  const flat = (x: number, z: number, rest: number, high: number): Stop[] => facing({ x, z, deed: 'work', face: 0, rest, exact: true, touch: { y: high, z: HANDS, wide: 0.19, flat: true, quiet: true } }, false, 0.2);
  const walk = (a: number, b: number, z: number, face: number, slate = false): Walker => ({ stops: [read((a + b) / 2, z, 9, face), look(a, z + 0.08, 11, face + 0.2), read(b, z, 13, face - 0.2)], pace: 0.8, late: late(), slate });
  const met = (place: Customer['place'], i = 1) => customers.some((c) => c.place === place && c.n === i && !c.side);
  /** Hands on the counter, and a word with whoever stands there. */
  const serves = (x: number, back: number, high: number, rest: number, seed: number, talks: boolean): Walker => ({ stops: flat(x, back - HANDS, talks ? 1e5 : rest, high).slice(talks ? 1 : 0, talks ? 2 : undefined), pace: 0.6, ...(talks ? { talk: { seed, side: 0 as const } } : {}) });

  const clerk = (i: number): Walker => isOpen(counters[i]!)
    ? serves(X[i]! - SERVES, COUNTER.z - COUNTER.depth / 2, COUNTER.top, 24, turnsOf(i + 1), met('counter', i + 1))
    // Behind a shutter nobody serves: its clerk goes over the closed counter from the square.
    : { stops: [read(X[i]! - 0.4, -5.05, 16), look(X[i]! + 0.5, -4.95, 12)], pace: 0.7, late: late(), slate: true };
  /** One on each side of the scales: they read the beam, then the good on its pan. */
  const weigher = (i: number, s: -1 | 1): Walker => { const x = X[i]! + s * 3.5, face = s < 0 ? RIGHT : LEFT; return { stops: [read(x, -7.7, 14, face), look(x + s * 0.1, -8.4, 10, face - s * 0.25)], pace: 0.6, late: late(), slate: s > 0 }; };

  // The open counters come first.
  const order = X.map((_, i) => i).sort((p, q) => Number(isOpen(counters[q]!)) - Number(isOpen(counters[p]!)) || p - q), clerks = order.map(clerk), scales = order.flatMap((i) => [weigher(i, -1), weigher(i, 1)]);
  const guide = serves(LECTERN.x, LECTERN.z - LECTERN.depth / 2, LECTERN.top, 20, GUIDE, met('lectern'));
  // One case of samples, from one stand to the other and back.
  const [a, b] = stands, mid = (a.x + b.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.3, -4.8, 0, BACK, { carry: true });
  const porter: Walker = { stops: [at(mid, -4.4, 6), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.8, late: late() };
  /** The aisle behind the scales, under the back of the vault. */
  const behind = (i: number) => walk(X[i]! - 1.4, X[i]! + 1.4, -11.25, 0, i % 2 > 0);
  /** A desk of an arcade: hands on the open ledger, then a step back to look over the square. */
  const keeper = (side: Side, bay: number, floor = 0): Walker => {
    const x = atWing(side, ARCADE.bays[bay]!), edge = DESKS.z - DESKS.depth / 2;
    return { stops: [...flat(x - 0.3, edge - HANDS, 22, DESKS.top), read(x + 0.1, edge - 0.85, 10, 0.2), ...flat(x + 0.4, edge - HANDS, 15, DESKS.top)].map((s) => ({ ...s, y: floor })), pace: 0.6, late: late() };
  };
  /** Along the front of an upper floor, eyes on the square, then on a slate. */
  const watch = (a: number, b: number, z: number, y: number, slate = false): Walker => ({ stops: [{ ...look(a, z, 13, 0.15), y }, { ...read(b, z - 0.08, 15, -0.2), y }, { ...look((a + b) / 2, z, 8, 0), y }], pace: 0.7, late: late(), slate });
  /** Up the spiral stair, a look from each stage, and down again. */
  const climber = (): Walker => {
    const z = SPIRAL.z + SPIRAL.outer + 0.5, last = towerFloors(n).length - 1, spot = (floor: number, rest: number, face = 0, deed?: Stop['deed']): Stop => ({ x: SPIRAL.x, y: towerFloors(n)[floor], z, rest, face, ...(deed ? { deed } : {}) });
    /** They turn their back to the square before they walk to the stair. */
    const view = (floor: number, rest: number, deed?: Stop['deed']) => [spot(floor, rest, 0, deed), spot(floor, 1.6, BACK)];
    return { stops: [...view(0, 12), ...climb(n, 0, 3), ...view(3, 14, 'read'), ...(last > 3 ? [...climb(n, 3, last), ...view(last, 16, 'read')] : []), ...climb(n, last, 0)], pace: 0.8, late: roll() * 10, stairs: towerStairs(n) };
  };
  /** Between the arcade and its gallery, by the stair outside. They read under a roof at both ends, and stay on the side of
   * the tower: a stair tells the height of whoever walks beside it. */
  const visitor = (side: Side): Walker => {
    const { stairs } = flightsOf(n).find((f) => f.side === side)!, top = ARCADE.top, out = FLIGHT.z, x = (off: number) => atWing(side, off), low = x(FLIGHT.foot + 0.8), up = x(FLIGHT.top - 0.4), lane = -16.2;
    // They slow down before the first tread: each foot is down before the body is over it.
    const near: Stop = { x: low, z: out, pace: 0.6 }, foot: Stop = { x: stairs.x, y: 0, z: out, pace: 0.6 }, head: Stop = { x: x(FLIGHT.top), y: top, z: out, pace: 0.6 };
    return { stops: [read(low, -15.7, 14, 0.2), near, foot, head, { x: up, y: top, z: out }, { ...look(up, lane, 12, 0), y: top }, { ...read(x(FLIGHT.top - 2.1), lane, 16, 0.15), y: top }, { ...look(x(FLIGHT.top - 1.4), lane, 8, 0), y: top }, { x: up, y: top, z: lane }, { x: up, y: top, z: out }, head, foot, near], pace: 0.75, late: roll() * 10, stairs };
  };

  const [one, two] = stagesAt(3);
  const team: Walker[] = [
    clerks.shift()!, guide, ...scales.splice(0, 2), porter, keeper(1, 0), climber(), keeper(-1, 1), behind(0),
    watch(25.5, 26.4, -15, one!.floor, true), walk(MIDDLE + 1.35, MIDDLE + 2.1, -14.7, 0.1), keeper(1, 1),
  ];
  if (n > 1) {
    const reach = ROSTRUM.z - ROSTRUM.depth / 2;
    const leads: Walker = floor === null ? walk(ROSTRUM.x - 0.5, ROSTRUM.x + 0.5, reach - 0.9, 0, true) : { stops: [...flat(ROSTRUM.x, reach - HANDS, 26, ROSTRUM.top), look(ROSTRUM.x, reach - 0.95, 6, RIGHT)], pace: 0.6 };
    team.push(clerks.shift()!, leads, ...scales.splice(0, 2), visitor(-1), watch(atWing(1, 5.6), atWing(1, 7.2), -16.2, ARCADE.top, true));
  }
  if (n > 2) team.push(clerks.shift()!, ...scales.splice(0, 2), visitor(1), watch(24.9, 25.8, -15.2, two!.floor), watch(atWing(-1, 16), atWing(-1, 17.6), -16.2, ARCADE.top, true));
  return team;
}

export interface MarketTeam { shift: Shift; roles: Role[]; /** How many of the shift are drawn: the crew of the room, then the customers. */ hands: number }
/** The people of the market: those on duty, then a sample of the crews ashore. */
export function marketTeam(level: number, seed: string, facts: Pick<MarketFacts, 'counters' | 'floor' | 'customers'>, crew: number, folk: readonly [number, number, number]): MarketTeam {
  const shown = crew ? crewShown(crew, levelOf(level)) : 0, who = shown ? faces(folk) : [], roll = dice(seed + '|duty');
  const roles: Role[] = Array.from({ length: shown }, (_, i) => ({ people: who[i % who.length] ?? ('human' as People), age: 'actives', dress: 'apron', seed: Math.floor(roll() * 12) }));
  // A guest is met only by somebody who is really on duty.
  const walkers = shown ? staff(level, seed, facts).slice(0, shown) : [], here = new Set(walkers.flatMap((w) => (w.talk ? [w.talk.seed] : [])));
  for (const c of facts.customers) {
    const role: Role = { people: c.people, age: 'actives', dress: 'trade', seed: Math.floor(roll() * 12) }, { talk, ...alone } = guest(c, level, role);
    walkers.push(talk && here.has(talk.seed) ? { ...alone, talk } : alone);
    roles.push(role);
  }
  return { shift: { drivers: [], walkers, apart: true, floors: [0, ARCADE.top, ...stagesAt(level).map((s) => s.floor)] }, roles, hands: walkers.length };
}
