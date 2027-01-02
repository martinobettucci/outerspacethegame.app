/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 */
import { onSpiral } from './gait';
import { BENCH, BENCH_X, COLUMN_A, COLUMN_B, CONSOLE, consolesAt, DECK, DESK, FILL_LINE, lampsAt, STAIRS, STAIR, standsAt, stationsAt, UPPER, WHEELS } from './refineryPlan';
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
  const n = levelOf(level), e = FILL_LINE, at0 = stationsAt(n), lamps = lampsAt(n), consoles = consolesAt(n), roll = dice(seed + '|refinery');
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
    return { stops: [rest, ...flat(x, front, seconds[0], CONSOLE.top), read(x + 0.4, -4.85, 8, BACK - 0.2), ...flat(x, front, seconds[1], CONSOLE.top)], pace: 0.9, late: late(), slate, gather: waits(rest, x > e - 1 ? lamps.line : lamps.feeds, to, -2.4) };
  };
  const valve = (id: WheelId, to: number, lamp: { x: number; z: number }): Walker => {
    const { x } = WHEELS[id], rest = at(x + 0.35, -4.3, 6, BACK + 0.2);
    return { stops: [rest, ...wheel(id, 19), read(x + 0.55, -4.6, 8, BACK + 0.35), ...wheel(id, 13)], pace: 0.9, late: late(), gather: waits(rest, lamp, to, -2.4) };
  };
  // One case for each carrier: to the other stand, a pause, and back.
  const carrier = (i: 0 | 1, to: number): Walker => {
    const [a, b] = standsAt(n)[i]!, mid = (a!.x + b!.x) / 2, rest = at(mid, -4.35, 5), lamp = i ? lamps.pump : lamps.feeds;
    const hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }, carry: boolean) => at(s.x + Math.sign(mid - s.x) * 0.5, -4.75, 0, BACK, { carry });
    return { stops: [rest, ...hold(a!, 'lift'), aisle(a!, true), aisle(b!, true), ...hold(b!, 'drop'), read(mid + 0.2, -4.5, 13), ...hold(b!, 'lift'), aisle(b!, true), aisle(a!, true), ...hold(a!, 'drop')], pace: 0.95, late: late(), gather: waits(rest, lamp, to, -2.4) };
  };
  const front = DESK.z + DESK.front, seat = at(DESK.x, -3.4, 5);
  const operator: Walker = { stops: [seat, ...flat(DESK.x - 0.45, front, 21, DESK.top), at(DESK.x, -3.5, 6), ...flat(DESK.x + 0.45, front, 17, DESK.top)], pace: 0.9, gather: waits(seat, lamps.cabin, DESK.x, -2.3) };
  // The bench has its own work: its maker does not gather while an article is on it.
  const bx = BENCH_X, edge = BENCH.z + BENCH.depth / 2, off = at(bx, -4.4, 6);
  const maker: Walker = { stops: making ? [off, ...flat(bx - 0.62, edge, 23, BENCH.top), read(bx + 0.3, -4.9, 6), ...flat(bx + 0.62, edge, 19, BENCH.top)] : [off, read(bx - 0.4, -5, 14), read(bx + 0.5, -4.95, 11, BACK + 0.2)], pace: 0.9, late: late(), ...(making ? {} : { gather: waits(off, lamps.cabin, bx, -2.4) }) };
  // The two readings are taken at opposite ends of a full turn of the stair.
  // Interpolate on the walking line in half treads, as on the market tower.
  const spiral = (): Walker => {
    const stop = (u: number): Stop => {
      const { x, y, z } = onSpiral(STAIRS, u);
      return { x, y, z };
    };
    const top = 2 * STAIR.lap - 1, low = STAIR.lap - 1;
    const flight = (down: boolean) => Array.from({ length: 2 * STAIR.lap - 1 }, (_, i) => stop((down ? top : low) + (down ? -1 : 1) * (i + 1) / 2));
    const turn = (u: number, down: boolean) => ({ ...stop(u), face: onSpiral(STAIRS, u).yaw + (down ? Math.PI : 0), rest: 1.4 });
    const check = (u: number): Stop => ({ ...stop(u), face: -BACK / 2 - STAIR.landing, deed: 'read', rest: 9 });
    return {
      stops: [check(top), turn(top, true), ...flight(true), turn(low, true), check(low), turn(low, false), ...flight(false), turn(top, false)],
      pace: 0.78, late: late(), stairs: STAIRS, gather: [stop(top), { ...stop(top + 0.3), face: 0 }],
    };
  };
  const bridge = (): Walker => {
    const y = DECK.y, z = COLUMN_A.z, x = (COLUMN_A.x + COLUMN_B.x) / 2, rest = at(x, z, 7, 0, { y });
    return { stops: [rest, read(x - 1.2, z, 13, -BACK / 2, { y }), read(x + 1.48, z, 14, BACK / 2, { y })], pace: 0.81, late: late(), slate: true, gather: waits(rest, lamps.wing!, x + 0.6, z) };
  };
  const ring = (c: typeof COLUMN_A, a: number, b: number, y: number, slate = false): Walker => {
    const r = c.ring - 0.51;
    const here = (angle: number, rest?: number): Stop => ({
      x: c.x + r * Math.cos(angle), y, z: c.z + r * Math.sin(angle), ...(rest ? { face: -BACK / 2 - angle, rest, deed: 'read' } : {}),
    });
    const mid = (a + b) / 2, start = here(mid, 8);
    return {
      stops: [start, here(a, 13), here(mid), here(b, 14)], pace: 0.79, late: late(), slate,
      gather: [here(mid), { ...here(mid + 0.18), face: 0 }],
    };
  };
  const inspect = (a: number, b: number, z: number, to: number, lamp: { x: number; z: number }, slate = true): Walker => {
    const rest = at((a + b) / 2, z + 0.4, 5);
    return { stops: [rest, read(a, z, 14), read((a + b) / 2, z + 0.1, 9, BACK - 0.3), at(b, z, 9, BACK + 0.15, { deed: 'signal' })], pace: 0.9, late: late(), slate, gather: waits(rest, lamp, to, -2.4) };
  };

  const walkers: Walker[] = [
    operator, ...(making ? [maker] : []), carrier(0, 17.2), line(at0.fill, 28.35, [18, 15]), valve('bath', 19.9, lamps.hall), spiral(),
    carrier(1, 36.95), valve('bulb', 26.45, lamps.hall), line(consoles.at(-1)!, 32.4, [16, 13], true), line(consoles[0]!, 13.5, [20, 14]),
    inspect(39.1, 40.2, -4.96, 39.6, lamps.pump), inspect(21.54, 22.42, -4.95, 21.95, lamps.hall, false), ...(making ? [] : [maker]),
  ];
  const { aisle } = lamps;
  if (aisle) walkers.push(
    valve('cooler', 44.25, aisle), bridge(), line(at0.seal, 30.13, [14, 17]),
    inspect(41.45, 42.49, -5, 41.87, lamps.pump), ring(COLUMN_B, 1.34, 2.12, DECK.y), inspect(46.25, 47.15, -5, 46.65, aisle),
  );
  if (aisle && n > 2) walkers.push(
    inspect(48.46, 49.46, -4.9, 48.91, aisle), ring(COLUMN_A, 1.72, 2.26, UPPER.y, true),
    inspect(10.47, 11.6, -4.96, 10.92, lamps.feeds, false), ring(COLUMN_B, -0.5, 0.28, DECK.y),
    inspect(50.72, 51.8, -4.9, 51.34, aisle), inspect(34.15, 34.84, -5, 34.47, lamps.line),
  );
  const wheels: WheelId[] = ['bath', 'bulb', ...(n > 1 ? ['cooler' as const] : [])];
  return { shift: { drivers: [], walkers, apart: true, floors: [0, DECK.y, ...(n > 2 ? [UPPER.y] : [])] }, wheels };
}
