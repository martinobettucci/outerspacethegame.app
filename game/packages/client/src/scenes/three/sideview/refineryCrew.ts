/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import { BENCH, CONSOLE, consolesAt, DECK, DESK, endOf, lampsAt, standsAt, stationsAt, WHEELS } from './refineryPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
export type WheelId = keyof typeof WHEELS;
export interface RefineryCrew { shift: Shift; wheels: WheelId[] }

/** Everybody who may serve the refinery, the most useful first. Each one keeps to a stretch of a floor,
 * and each way to a lamp keeps the order of the stretches, so nobody ever crosses anybody. The first
 * stop of each round is where they leave it from: on the spot, with free hands. */
export function refineryShift(level: number, seed: string, making: boolean): RefineryCrew {
  const n = levelOf(level), e = endOf(n), at0 = stationsAt(n), lamps = lampsAt(n), consoles = consolesAt(n), roll = dice(seed + '|refinery');
  const late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK, more: Partial<Stop> = {}) => at(x, z, rest, face, { deed: 'read', ...more });
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: { x: number; z: number }, x: number, z: number, lane = -2.9): Stop[] => {
    const y = from.y === undefined ? {} : { y: from.y }, toward = Math.atan2(lamp.x - x, lamp.z + 1.6 - z);
    return [{ x: from.x, z: from.z, ...y }, ...(from.y === undefined ? [{ x: from.x + Math.sign(x - from.x) * 0.3, z: lane }] : []), { x, z, ...y, face: toward }];
  };
  const flat = (x: number, front: number, rest: number, high: number): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true } });
  const wheel = (id: WheelId, rest: number): Stop[] => facing({ ...(WHEELS[id] as Post), deed: 'valve', rest, exact: true, uses: id });

  // One console of the line, with a look at the station from beside it.
  const line = (x: number, to: number, seconds: [number, number], slate = false): Walker => {
    const rest = at(x, -4.6, 6, BACK), front = CONSOLE.z + CONSOLE.front;
    return { stops: [rest, ...flat(x, front, seconds[0], CONSOLE.top), read(x + 0.4, -4.85, 8, BACK - 0.2), ...flat(x, front, seconds[1], CONSOLE.top)], pace: 0.9, late: late(), slate, gather: waits(rest, x > e - 1 ? lamps.line : lamps.hall, to, -2.4) };
  };
  const valve = (id: WheelId, to: number, lamp: { x: number; z: number }): Walker => {
    const { x } = WHEELS[id], rest = at(x + 0.35, -4.3, 6, BACK + 0.2);
    return { stops: [rest, ...wheel(id, 19), read(x + 0.55, -4.6, 8, BACK + 0.35), ...wheel(id, 13)], pace: 0.9, late: late(), gather: waits(rest, lamp, to, -2.4) };
  };
  // One case for each carrier: to the other stand, a pause, and back.
  const carrier = (i: 0 | 1, to: number): Walker => {
    const [a, b] = standsAt(n)[i]!, mid = (a!.x + b!.x) / 2, rest = at(mid, -4.35, 5), lamp = i ? lamps.line : lamps.hall;
    const hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }, carry: boolean) => at(s.x + Math.sign(mid - s.x) * 0.5, -4.75, 0, BACK, { carry });
    return { stops: [rest, ...hold(a!, 'lift'), aisle(a!, true), aisle(b!, true), ...hold(b!, 'drop'), read(mid + 0.2, -4.5, 13), ...hold(b!, 'lift'), aisle(b!, true), aisle(a!, true), ...hold(a!, 'drop')], pace: 0.95, late: late(), gather: waits(rest, lamp, to, -2.4) };
  };
  const front = DESK.z + DESK.front, seat = at(DESK.x, -3.4, 5);
  const operator: Walker = { stops: [seat, ...flat(DESK.x - 0.45, front, 21, DESK.top), at(DESK.x, -3.5, 6), ...flat(DESK.x + 0.45, front, 17, DESK.top)], pace: 0.9, gather: waits(seat, lamps.hall, 14.1, -2.3) };
  // The bench has its own work: its maker does not gather while an article is on it.
  const bx = e + BENCH.dx, edge = BENCH.z + BENCH.depth / 2, off = at(bx, -4.4, 6);
  const maker: Walker = { stops: making ? [off, ...flat(bx - 0.62, edge, 23, BENCH.top), read(bx + 0.3, -4.9, 6), ...flat(bx + 0.62, edge, 19, BENCH.top)] : [off, read(bx - 0.4, -5, 14), read(bx + 0.5, -4.95, 11, BACK + 0.2)], pace: 0.9, late: late(), ...(making ? {} : { gather: waits(off, lamps.line, e + 10.1, -2.4) }) };
  // On the deck: they read a column, its glass and its rail, on two metres each.
  const above = (a: number, b: number, to: number, lamp: { x: number; z: number }, slate = false): Walker => {
    const y = DECK.y, z = -8.05, rest = at((a + b) / 2, z, 6, BACK, { y });
    return { stops: [rest, read(a, -8.15, 14, BACK, { y }), at((a + b) / 2, z, 7, BACK - 0.5, { y, deed: 'stand' }), read(b, -8.15, 10, BACK + 0.2, { y })], pace: 0.85, late: late(), slate, gather: waits(rest, lamp, to, z) };
  };
  const inspect = (a: number, b: number, z: number, to: number, lamp: { x: number; z: number }, slate = true): Walker => {
    const rest = at((a + b) / 2, z + 0.4, 5);
    return { stops: [rest, read(a, z, 14), read((a + b) / 2, z + 0.1, 9, BACK - 0.3), at(b, z, 9, BACK + 0.15, { deed: 'signal' })], pace: 0.9, late: late(), slate, gather: waits(rest, lamp, to, -2.4) };
  };

  const deckA = lamps.deck, walkers: Walker[] = [
    operator, carrier(0, 10.6), line(at0.fill, e + 1.6, [18, 15]), valve('bath', 12.35, lamps.hall), ...(making ? [maker] : []), above(15.7, 17, 16.8, deckA),
    carrier(1, e + 8.4), valve('bulb', 15.9, lamps.hall), line(consoles.at(-1)!, e + 5, [16, 13], true), line(consoles[0]!, 7.6, [20, 14]), above(17.9, 19.5, 18.7, deckA, true), above(20.4, 21.9, 20.6, deckA), ...(making ? [] : [maker]),
  ];
  const { wing, aisle } = lamps;
  if (wing && aisle) walkers.push(valve('cooler', 24.6, aisle), above(24, 26, 26, wing, true), line(at0.seal, e + 3.3, [14, 17]), inspect(27.9, 29.6, -5, 27.7, aisle), above(28.4, 30.6, 29, wing), inspect(e + 14.7, e + 16.1, -5.2, e + 12.8, lamps.line));
  if (wing && aisle && n > 2) walkers.push(inspect(33.2, 34.4, -4.9, 31.6, aisle), above(33, 34.8, 32, wing, true), inspect(35.5, 36.7, -5, 37.4, lamps.line, false), above(36.6, 38.4, 35.8, wing), inspect(37.8, 39, -4.8, 39.6, lamps.line), inspect(e + 6.3, e + 7.2, -5, e + 6.7, lamps.line));
  const wheels: WheelId[] = ['bath', 'bulb', ...(n > 1 ? ['cooler' as const] : [])];
  return { shift: { drivers: [], walkers, apart: true, floors: [0, DECK.y] }, wheels };
}
