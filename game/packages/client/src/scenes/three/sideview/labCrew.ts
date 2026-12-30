/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 */
import { bayAt, BENCH, CONSOLE, consolesAt, CONTROL, DESK, DOSER, endOf, lampsAt, linesOf, standsAt, wheelsAt } from './labPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
/** The aisle behind the tables, and the one in front of everything. */
export const AISLE = -9.3, LANE = -2.9, WAIT = -2.4;

/** Everybody who may serve the lab, the most useful first. Each one keeps to a stretch of an aisle,
 * and each way to a lamp keeps the order of the stretches, so nobody ever crosses anybody. The first
 * stop of each round is where they leave it from: on the spot, with free hands. */
export function labShift(level: number, seed: string, making: boolean): Shift {
  const n = levelOf(level), e = endOf(n), lamps = lampsAt(n), wheels = wheelsAt(n), consoles = consolesAt(n), stands = standsAt(n), roll = dice(seed + '|lab');
  const late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  type Lamp = { x: number; z: number };
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: Lamp, x: number): Stop[] => [{ x: from.x, z: from.z }, { x: from.x + Math.sign(x - from.x) * 0.3, z: LANE }, { x, z: WAIT, face: Math.atan2(lamp.x - x, lamp.z + 1.6 - WAIT) }];
  const behind = (from: Stop, lamp: Lamp, x: number): Stop[] => [{ x: from.x, z: from.z }, { x, z: AISLE, face: Math.atan2(lamp.x - x, 1.6) }];
  const flat = (x: number, front: number, rest: number, high: number): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true } });
  const person = (stops: Stop[], gather: Stop[] | undefined, pace = 0.9, slate = false): Walker => ({ stops, pace, late: late(), slate, ...(gather && { gather }) });

  // Before the machines.
  const watch = (x: number, lamp: Lamp, to: number, seconds: [number, number], slate = false) => {
    const rest = at(x, -4.1, 6), front = CONSOLE.z + CONSOLE.front;
    return person([rest, ...flat(x, front, seconds[0], CONSOLE.top), read(x + 0.35, -4.5, 8, BACK - 0.2), ...flat(x, front, seconds[1], CONSOLE.top)], waits(rest, lamp, to), 0.9, slate);
  };
  // One case for each carrier: to the other stand, a pause, and back.
  const carry = ([a, b]: readonly [Lamp, Lamp], lamp: Lamp, to: number) => {
    const mid = (a.x + b.x) / 2, rest = at(mid, -4.35, 5), hold = (s: Lamp, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed);
    const aisle = (s: Lamp) => at(s.x + Math.sign(mid - s.x) * 0.5, -4.75, 0, BACK, { carry: true });
    return person([rest, ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.2, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], waits(rest, lamp, to), 0.95);
  };
  const look = (a: number, b: number, z: number, lamp: Lamp, to: number, slate = true) => {
    const rest = at((a + b) / 2, z + 0.4, 5);
    return person([rest, read(a, z, 14), read((a + b) / 2, z + 0.1, 9, BACK - 0.3), at(b, z, 9, BACK + 0.15, { deed: 'signal' })], waits(rest, lamp, to), 0.9, slate);
  };
  const front = DESK.z + DESK.front, seat = at(DESK.x, -3.4, 5);
  const operator = { ...person([seat, ...flat(DESK.x - 0.45, front, 21, DESK.top), at(DESK.x, -3.5, 6), ...flat(DESK.x + 0.45, front, 17, DESK.top)], waits(seat, lamps.front[0]!, 13.2)), late: 0 };
  // Reads the samples of the reactors at the control table.
  const analyst = (dx: number, to: number) => {
    const x = e + CONTROL.dx + dx, rest = at(x, -4.2, 6), edge = CONTROL.z + CONTROL.depth / 2;
    return person([rest, ...flat(x, edge, 20, CONTROL.top), read(x + 0.2, -4.7, 10, BACK - 0.25), ...flat(x, edge, 14, CONTROL.top)], waits(rest, lamps.front.at(-1)!, to), 0.9, true);
  };
  // The accessory has its own work: its maker does not gather while one is on the bench.
  const bx = e + BENCH.dx, edge = BENCH.console + 0.17, off = at(bx, -4, 6);
  const maker = person(making ? [off, ...flat(bx - 0.5, edge, 23, CONSOLE.top), read(bx + 0.3, -4.5, 6), ...flat(bx + 0.5, edge, 19, CONSOLE.top)] : [off, read(bx - 0.4, -4.7, 14), read(bx + 0.5, -4.65, 11, BACK + 0.2)], making ? undefined : waits(off, lamps.front.at(-1)!, e + 12.4));

  // Behind the tables, before the cabins and the reactors.
  const doses = (i: number) => {
    const x = bayAt(i) + 1.1, rest = at(x, AISLE, 5);
    return person([rest, ...flat(x, DOSER.ledge, 19, DOSER.top), read(x + 0.25, -9.4, 8, BACK - 0.2), ...flat(x, DOSER.ledge, 15, DOSER.top)], behind(rest, lamps.back[i + 1]!, bayAt(i) + 1.9));
  };
  const reads = (i: number) => {
    const x = bayAt(i) + 3.2, rest = at(x, AISLE, 5);
    return person([rest, read(x - 0.3, -9.5, 15, BACK - 0.3), at(x + 0.1, -9.35, 7, BACK, { deed: 'stand' }), read(x + 0.5, -9.5, 12, BACK + 0.1)], behind(rest, lamps.back[i + 1]!, bayAt(i) + 3.8), 0.85, true);
  };
  const turns = (id: number, to: number) => {
    const post = wheels[id]!, wheel = (seconds: number) => facing({ ...post, deed: 'valve', rest: seconds, exact: true, uses: 'line ' + id });
    // Between two turns they stay one step straight behind the wheel: whoever comes from the side still turns while their hands take it.
    const { x, z } = wheel(1)[0]!, rest = at(x, z, 6);
    return person([rest, ...wheel(19), read(x, z, 8, BACK + 0.3), ...wheel(13)], behind(rest, lamps.back[id]!, to));
  };
  const picks = () => { const rest = at(7.3, AISLE, 5); return person([rest, read(6.9, -9.5, 14), at(7.3, -9.45, 8, BACK, { deed: 'signal' }), read(7.9, -9.5, 11, BACK + 0.1)], behind(rest, lamps.back[0]!, 8.1), 0.85, true); };

  const last = lamps.front.at(-1)!, right = stands.at(-1)!, team = making ? [maker] : [];
  const walkers: Walker[] = [
    operator, doses(0), analyst(-0.75, e + 1.7), watch(consoles[0]!, lamps.front[0]!, 16.2, [18, 15]), carry(stands[0], lamps.front[0]!, 8.6), reads(0), ...team,
    turns(1, bayAt(0) + 5.8), carry(right, last, e + 9.4), watch(consoles.at(-1)!, last, e + 6.2, [16, 13], true), picks(), look(2.6, 3.9, -5, lamps.front[0]!, 4.9), turns(0, 5.8), ...(making ? [] : [maker]),
  ];
  for (const i of linesOf(n).slice(1)) walkers.push(doses(i), watch(consoles[i]!, lamps.front[i]!, bayAt(i) + 4.6, [14, 17]), reads(i), carry(stands[i]!, lamps.front[i]!, bayAt(i) + 2.2), turns(i + 1, bayAt(i) + 5.8),
    i === 1 ? look(e + 17.4, e + 18.7, -5.2, last, e + 15.5) : analyst(0.8, e + 3.7));
  return { drivers: [], walkers, apart: true };
}
