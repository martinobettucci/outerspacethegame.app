/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 */
import type { People } from '@atg/shared';
import type { Counter, Customer, MarketFacts } from '../../../interior/market';
import { crewShown } from '../../../interior/roomPlan';
import { faces } from './crew';
import { feetOf } from './homesPlan';
import { BENCH, benchesAt, COUNTER, countersAt, DAIS, LECTERN, PORTAL, ROSTRUM, stands, TOWER } from './marketPlan';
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
  if (place === 'lectern') return { ...stay(LECTERN.x - 0.05, -5.35, BACK - 0.05), talk: { seed: GUIDE, side: 1 } };
  if (place === 'gate') return stay(PORTAL.x + 0.85, -10.1, 0.35);
  // Beside the middle: nobody hides the lot, nor whoever serves.
  return side ? stay(S + 1, -5.12, BACK + 0.3) : { ...stay(S - 0.98, -5.12, BACK - 0.35), talk: { seed: turnsOf(n), side: 1 } };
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
    // Behind a shutter nobody serves: its clerk goes over the closed counter from the hall.
    : { stops: [read(X[i]! - 0.4, -5.05, 16), look(X[i]! + 0.5, -4.95, 12)], pace: 0.7, late: late(), slate: true };
  /** One on each side of the scales: they read the beam, then the good on its pan. */
  const weigher = (i: number, s: -1 | 1): Walker => { const x = X[i]! + s * 3.5, face = s < 0 ? RIGHT : LEFT; return { stops: [read(x, -7.7, 14, face), look(x + s * 0.1, -8.4, 10, face - s * 0.25)], pace: 0.6, late: late(), slate: s > 0 }; };

  // The open counters come first.
  const order = X.map((_, i) => i).sort((p, q) => Number(isOpen(counters[q]!)) - Number(isOpen(counters[p]!)) || p - q), clerks = order.map(clerk), scales = order.flatMap((i) => [weigher(i, -1), weigher(i, 1)]);
  const guide = serves(LECTERN.x, LECTERN.z - LECTERN.depth / 2, LECTERN.top, 20, GUIDE, met('lectern'));
  // One case of samples, from one stand to the other and back.
  const [a, b] = stands, mid = (a.x + b.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.3, -4.8, 0, BACK, { carry: true });
  const porter: Walker = { stops: [at(mid, -4.4, 6), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.8, late: late() };
  /** The aisle behind the scales, in front of the window. */
  const behind = (i: number) => walk(X[i]! - 1.4, X[i]! + 1.4, -12.3, 0, i % 2 > 0);

  const team: Walker[] = [clerks.shift()!, guide, ...scales.splice(0, 2), porter, walk(PORTAL.x - 0.95, PORTAL.x - 0.45, -9.7, 0.2), behind(0), walk(X[0]! + 4.8, X[0]! + 5.9, -6.9, BACK, true), walk(stands[0].x, stands[1].x + 0.4, -11.4, 0, true), walk(2.4, 3.6, -5, BACK), walk(X[0]! + 4.9, X[0]! + 5.8, -10.7, 0), walk(X[0]! + 5.3, X[0]! + 6.2, -4.7, BACK, true)];
  if (n > 1) {
    const reach = ROSTRUM.z - ROSTRUM.depth / 2;
    const leads: Walker = floor === null ? walk(ROSTRUM.x - 0.5, ROSTRUM.x + 0.5, reach - 0.9, 0, true) : { stops: [...flat(ROSTRUM.x, reach - HANDS, 26, ROSTRUM.top), look(ROSTRUM.x, reach - 0.95, 6, RIGHT)], pace: 0.6 };
    team.push(clerks.shift()!, leads, ...scales.splice(0, 2), behind(1), walk(DAIS.x - 1.3, DAIS.x + 1.3, -11.8, 0));
  }
  if (n > 2) team.push(clerks.shift()!, ...scales.splice(0, 2), walk(TOWER.x - 0.6, TOWER.x + 0.6, TOWER.z + 2.4, BACK, true), behind(2), walk(TOWER.x - 0.9, TOWER.x + 0.5, -4.8, BACK));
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
  return { shift: { drivers: [], walkers, apart: true }, roles, hands: walkers.length };
}
