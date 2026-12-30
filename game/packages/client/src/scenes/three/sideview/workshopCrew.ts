/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import type { WorkshopFacts } from '../../../interior/workshop';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';
import { benchesAt, CHEST, CONSOLE, couchesAt, deskAt, LAMP, lampsAt, standsAt, tailOf } from './workshopPlan';

const BACK = Math.PI;
/** Metres between two people who wait. */
const APART = 1.75;

/** Everybody who may serve the workshop, the most useful first. Each one keeps to a stretch of a
 * lane, in front of the couches and the benches or behind their arms, and waits under the nearest
 * lamp in the order of the stretches: nobody ever crosses anybody. The first stop of each round is
 * where they leave it from: on the spot, with free hands. */
export function workshopShift(level: number, seed: string, { couches, benches }: Pick<WorkshopFacts, 'couches' | 'benches'>): Shift {
  const n = levelOf(level), t = tailOf(n), roll = dice(seed + '|workshop'), desk = deskAt(n), late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  /** Flat hands on a console. Nobody ever holds a tool over a body. */
  const flat = (x: number, front: number, rest: number, high: number): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true } });
  const edge = CONSOLE.z + CONSOLE.front;

  /** Beside a body at rest, or beside an empty couch, which they look over. */
  const attendant = (x: number, busy: boolean, slate = false): Walker => {
    const rest = at(x, -4.7, 6);
    return { stops: busy ? [rest, ...flat(x, edge, 26, CONSOLE.top), read(x + 0.12, -5.1, 9), ...flat(x, edge, 21, CONSOLE.top)] : [rest, read(x - 0.1, -5.3, 17), at(x + 0.15, -4.8, 8, BACK - 0.3, { deed: 'stand' }), read(x + 0.1, -5.3, 12)], pace: 0.8, late: late(), slate };
  };
  const maker = (x: number, busy: boolean): Walker => {
    const rest = at(x, -4.6, 6);
    return { stops: busy ? [rest, ...flat(x - 0.35, edge, 22, CONSOLE.top), read(x + 0.2, -5, 7), ...flat(x + 0.35, edge, 18, CONSOLE.top)] : [rest, read(x - 0.4, -5.1, 14), read(x + 0.4, -5, 12, BACK + 0.2)], pace: 0.9, late: late() };
  };
  const inspect = (a: number, b: number, z: number, slate = true): Walker =>
    ({ stops: [at((a + b) / 2, z + 0.5, 5), read(a, z, 14), read((a + b) / 2, z + 0.1, 9, BACK - 0.3), at(b, z, 9, BACK + 0.15, { deed: 'signal' })], pace: 0.9, late: late(), slate });
  // One case for each carrier: to the other stand, a pause, and back.
  const carrier = (i: 0 | 1): Walker => {
    const [a, b] = standsAt(n)[i], mid = (a.x + b.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed);
    const aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.4, -4.75, 0, BACK, { carry: true });
    return { stops: [at(mid, -4.35, 5), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.95, late: late() };
  };
  const front = desk.z + desk.front, operator: Walker = { stops: [at(desk.x, -3.4, 5), ...flat(desk.x - 0.45, front, 21, desk.top), at(desk.x, -3.5, 6), ...flat(desk.x + 0.45, front, 17, desk.top)], pace: 0.9 };
  // Behind the arms: the shelves along the wall.
  const behind = (x: number, slate: boolean): Walker =>
    ({ stops: [at(x, -12.2, 6, 0), read(x - 0.45, -12.9, 15), at(x + 0.2, -12.4, 8, BACK - 0.4, { deed: 'stand' }), read(x + 0.45, -12.9, 12)], pace: 0.85, late: late(), slate });

  const X = couchesAt(n), B = benchesAt(n), pair = (i: number) => [attendant(X[i]! - 1.15, !!couches[i]?.job), attendant(X[i]! + 0.6, !!couches[i]?.job, true)] as const;
  const back = [[11.6, 13.6, 15.6], [12, 15.2, 18.4], [11.8, 14.8, 17.8, 20.8, 23.8]][n - 1]!, [headA, footA] = pair(0), aid = (i: number) => inspect(B[i]! - 2.3, B[i]! - 1.7, -5.1);
  const walkers: Walker[] = [headA, operator, ...(n > 1 ? [maker(B[0]!, !!benches[0]?.item)] : []), carrier(0), footA, behind(back[0]!, true)];
  if (n > 1) walkers.push(...pair(1), maker(B[1]!, !!benches[1]?.item), aid(0));
  if (n > 2) walkers.push(...pair(2), maker(B[2]!, !!benches[2]?.item));
  walkers.push(carrier(1), inspect(CHEST.x - 0.35, CHEST.x + 0.2, -5.4), inspect(2, 3.2, -5), behind(back[1]!, false), inspect(7.7, 8.8, -5), inspect(t + 3.7, t + 4.5, -5), behind(back[2]!, true));
  if (n > 1) walkers.push(aid(1));
  if (n > 2) walkers.push(aid(2), behind(back[3]!, false), behind(back[4]!, true));

  // Where each one waits: the people of a lane in their order, shared between its lamps.
  const lamps = lampsAt(n), lane = (list: Walker[], under: readonly { x: number }[], z: number, way: number) => {
    const order = [...list].sort((a, b) => a.stops[0]!.x - b.stops[0]!.x), each = Math.ceil(order.length / under.length);
    order.forEach((w, i) => {
      const k = Math.floor(i / each), here = order.slice(k * each, (k + 1) * each).length, x = under[k]!.x + ((i % each) - (here - 1) / 2) * APART, from = w.stops[0]!;
      w.gather = [{ x: from.x, z: from.z }, { x: from.x + Math.sign(x - from.x) * 0.3, z: way }, { x, z: way }, { x, z, face: Math.atan2(under[k]!.x - x, 1.6) }];
    });
  };
  const rear = (w: Walker) => w.stops[0]!.z < -10;
  lane(walkers.filter((w) => !rear(w)), lamps.front, -2, -2.9);
  lane(walkers.filter(rear), [lamps.back], LAMP.back + 0.95, -11.8);
  return { drivers: [], walkers, apart: true };
}
