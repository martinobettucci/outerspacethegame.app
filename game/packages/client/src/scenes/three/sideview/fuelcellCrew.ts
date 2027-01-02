/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 */
import { BENCH, BENCH_DX, CONSOLE, consolesAt, DECK, DESK, endOf, lampsAt, STAIRS, STORE_DX, standsAt, WHEELS } from './fuelcellPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
export type WheelId = keyof typeof WHEELS;
export interface PlantCrew { shift: Shift; wheels: WheelId[] }
interface Spot { x: number; z: number }

/** Everybody who may serve the plant, the most useful first. Each one keeps to a stretch of a floor,
 * and each way to a lamp keeps the order of the stretches, so nobody ever crosses anybody. The first
 * stop of each round is where they leave it from: on the spot, with free hands. */
export function plantShift(level: number, seed: string, making: boolean): PlantCrew {
  const n = levelOf(level), e = endOf(n), lamps = lampsAt(n), consoles = consolesAt(n), roll = dice(seed + '|fuelcell');
  const late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK, more: Partial<Stop> = {}) => at(x, z, rest, face, { deed: 'read', ...more });
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: Spot, x: number, z = -2.4): Stop[] => {
    const y = from.y === undefined ? {} : { y: from.y }, toward = Math.atan2(lamp.x - x, lamp.z + 1.6 - z);
    return [{ x: from.x, z: from.z, ...y }, ...(from.y === undefined ? [{ x: from.x + Math.sign(x - from.x) * 0.3, z: -2.9 }] : []), { x, z, ...y, face: toward }];
  };
  const flat = (x: number, front: number, rest: number, high: number): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true } });
  const wheel = (id: WheelId, rest: number): Stop[] => facing({ ...(WHEELS[id] as Post), deed: 'valve', rest, exact: true, uses: id });

  // One console, with a look at its machine from beside it.
  const line = (x: number, to: number, lamp: Spot, seconds: [number, number], slate = false): Walker => {
    const rest = at(x, -4.6, 6), front = CONSOLE.z + CONSOLE.front;
    return { stops: [rest, ...flat(x, front, seconds[0], CONSOLE.top), read(x + 0.4, -4.85, 8, BACK - 0.2), ...flat(x, front, seconds[1], CONSOLE.top)], pace: 0.9, late: late(), slate, gather: waits(rest, lamp, to) };
  };
  const valve = (id: WheelId, to: number, lamp: Spot): Walker => {
    const { x } = WHEELS[id], rest = at(x + 0.35, -4.3, 6, BACK + 0.2);
    return { stops: [rest, ...wheel(id, 19), read(x + 0.55, -4.6, 8, BACK + 0.35), ...wheel(id, 13)], pace: 0.9, late: late(), gather: waits(rest, lamp, to) };
  };
  // One case for each carrier: to the other stand, a pause, and back.
  const carrier = (i: 0 | 1, to: number, lamp: Spot): Walker => {
    const [a, b] = standsAt(n)[i]!, mid = (a!.x + b!.x) / 2, rest = at(mid, -4.35, 5);
    const hold = (s: Spot, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }, carry: boolean) => at(s.x + Math.sign(mid - s.x) * 0.5, -4.75, 0, BACK, { carry });
    return { stops: [rest, ...hold(a!, 'lift'), aisle(a!, true), aisle(b!, true), ...hold(b!, 'drop'), read(mid + 0.2, -4.5, 13), ...hold(b!, 'lift'), aisle(b!, true), aisle(a!, true), ...hold(a!, 'drop')], pace: 0.95, late: late(), gather: waits(rest, lamp, to) };
  };
  const front = DESK.z + DESK.front, seat = at(DESK.x, -3.4, 5);
  const operator: Walker = { stops: [seat, ...flat(DESK.x - 0.45, front, 21, DESK.top), at(DESK.x, -3.5, 6), ...flat(DESK.x + 0.45, front, 17, DESK.top)], pace: 0.9, gather: waits(seat, lamps.hall, 17.6) };
  // The bench has its own work: its maker does not gather while an article is on it.
  const bx = e + BENCH_DX, edge = BENCH.z + BENCH.depth / 2, off = at(bx, -4.4, 6);
  const maker: Walker = { stops: making ? [off, ...flat(bx - 0.62, edge, 23, BENCH.top), read(bx + 0.3, -4.9, 6), ...flat(bx + 0.62, edge, 19, BENCH.top)] : [off, read(bx - 0.4, -5, 14), read(bx + 0.5, -4.95, 11, BACK + 0.2)], pace: 0.9, late: late(), ...(making ? {} : { gather: waits(off, lamps.line, e + 4.1) }) };
  // On the deck: they read the gauges of the two mains along the rail, on their own two metres.
  const above = (a: number, b: number, to: number, lamp: Spot, slate = false): Walker => {
    const y = DECK.y, z = DECK.line, mid = (a + b) / 2, rest = at(mid, z, 6, BACK, { y });
    return { stops: [rest, read(a, z - 0.1, 14, BACK, { y }), at(mid, z, 7, BACK - 0.5, { y, deed: 'stand' }), read(b, z - 0.1, 10, BACK + 0.2, { y })], pace: 0.85, late: late(), slate, gather: waits(rest, lamp, to, z) };
  };
  const inspect = (a: number, b: number, z: number, to: number, lamp: Spot, slate = true): Walker => {
    const rest = at((a + b) / 2, z + 0.4, 5);
    return { stops: [rest, read(a, z, 14), read((a + b) / 2, z + 0.1, 9, BACK - 0.3), at(b, z, 9, BACK + 0.15, { deed: 'signal' })], pace: 0.9, late: late(), slate, gather: waits(rest, lamp, to) };
  };

  // The reader compares the gauges on the upper main to the return meter below.
  // The two stops at each edge keep both feet on the walking line of the flight.
  const { hall, line: right, deck, aisle, wing, far } = lamps, rack = e + STORE_DX;
  const { y, line: z, from } = DECK, start = at(from + 1.03, z, 5, BACK, { y });
  const lane = { z: STAIRS.z, exact: true } as const;
  const top = { ...lane, x: start.x, y }, brow = { ...lane, x: from, y }, foot = { ...lane, x: STAIRS.x, y: 0 };
  const reader: Walker = { stairs: STAIRS, stops: [
    start, read(from + 1.38, z - 0.1, 12, BACK, { y }), top, { ...brow, pace: 0.62 }, { ...foot, pace: 0.75 },
    at(23.76, lane.z), read(23.76, -2.76, 11), at(23.76, lane.z), { ...foot, pace: 0.62 }, { ...brow, pace: 0.75 }, top,
  ], pace: 0.9, late: late(), slate: true, gather: waits(start, deck, from + 0.79, z) };
  // Each added machine brings its own checks. Even at full crew no two rounds
  // share a stretch of floor or a place under a lamp.
  const walkers: Walker[] = [
    operator, carrier(0, 6, hall), line(consoles[2]!, 33.25, right, [18, 15]), valve('coolant', 12.9, hall),
    ...(making ? [maker, reader] : [reader, maker]),
    line(consoles[1]!, 11, hall, [16, 13], true), carrier(1, rack - 0.4, right), line(consoles[0]!, 8.8, hall, [20, 14]),
    above(33.85, 34.75, 34.2, deck, true), above(35.8, 36.65, 36.1, deck), inspect(34.85, 35.88, -5, 35.5, right),
  ];
  if (aisle && wing) walkers.push(
    valve('oil', 28.5, aisle), line(consoles[3]!, 26.4, aisle, [14, 17]), inspect(30.35, 31.32, -5, 30.75, aisle),
    above(37.65, 38.55, 38, wing), above(39.6, 40.55, 40.1, wing, true), above(41.55, 42.45, 41.9, wing, true),
  );
  if (aisle && wing && far) walkers.push(
    line(consoles[4]!, 45.38, right, [15, 18]), inspect(43.45, 44.3, -4.9, 43.5, right), inspect(47.7, 48.24, -5, 47.15, right, false),
    above(43.5, 44.4, 43.9, far), above(45.4, 46.3, 45.9, far, true), above(47.45, 48.4, 47.9, far, true),
  );
  return { shift: { drivers: [], walkers, apart: true, floors: [0, DECK.y] }, wheels: ['coolant', ...(n > 1 ? ['oil' as const] : [])] };
}
