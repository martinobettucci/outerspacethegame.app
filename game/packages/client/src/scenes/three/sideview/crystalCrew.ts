/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/ANIMATION.md §40 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import { baysOf, BENCH, DESK, DUTY, dutyAt, GALLERY, gateOf, RACK, sightAt, SORTER, STAIRS, STANDS, valvePost, WRAP } from './crystalPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
export type CrystalTool = { id: string; kind: 'sight' | 'valve'; post: Post; name: string };

/** Everybody who may serve the extractor, the most useful first. Each one keeps to a stretch of the place
 * and has their own way to the lamp, so nobody ever crosses anybody. The first stop of each round is
 * where they leave it from: on the spot, with free hands. */
export function crystalShift(level: number, seed: string): { shift: Shift; tools: CrystalTool[] } {
  const n = levelOf(level), roll = dice(seed + '|crystal'), tools: CrystalTool[] = [], lamps = dutyAt(n), late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: number, ...way: [number, number][]): Stop[] =>
    [{ x: from.x, z: from.z }, ...way.map(([x, z], i): Stop => ({ x, z, ...(i === way.length - 1 ? { face: Math.atan2(lamps[lamp]! - x, DUTY.z + 1.4 - z) } : {}) }))];
  const tool = (kind: CrystalTool['kind'], id: string, name: string, post: Post, rest: number): Stop[] => {
    if (!tools.some((t) => t.id === id)) tools.push({ id, kind, post, name });
    return facing({ ...post, deed: kind === 'sight' ? 'hose' : 'valve', rest, exact: true, uses: id });
  };
  const hands = (x: number, z: number, rest: number, high: number, flat = true): Stop[] =>
    facing({ x, z, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: flat ? 0.5 : 0.33, wide: flat ? 0.19 : 0.14, flat } });

  /** Behind the dark visor of one arm. */
  const aims = (i: number, to: [number, number]): Walker => {
    const p = sightAt(i), rest = at(p.x + 0.4, -2.15, 6, BACK + 0.2), lamp = i ? lamps.length - 1 : 0, turn = (seconds: number) => tool('sight', 'sight-' + i, 'Sight', p, seconds);
    return { stops: [rest, ...turn(25), read(p.x - 0.5, -2.2, 7, BACK - 0.2), ...turn(19)], pace: 0.9, late: late(), gather: waits(rest, lamp, to) };
  };
  const front = DESK.z + DESK.front + 0.36, call = at(DESK.x, -6.25, 6);
  const desk: Walker = { stops: [call, ...hands(DESK.x - 0.4, front, 21, DESK.top), ...hands(DESK.x + 0.42, front, 17, DESK.top)], pace: 0.9, gather: waits(call, 0, [DESK.x, -4.6], [23.5, -3]) };
  // Up at the bed, by the spires. Now and then down its stair to look at the whole cluster.
  const { y, line, front: edge } = GALLERY, aloft = (x: number, rest: number, face: number, more: Partial<Stop> = {}): Stop => ({ x, y, z: line, rest, face, deed: 'read', ...more });
  const lane = { x: STAIRS.x, exact: true } as const, shake = aloft(18.4, 5, BACK, { deed: 'stand' }), top: Stop = { ...lane, z: line, y }, brow: Stop = { ...lane, z: edge, y }, foot: Stop = { ...lane, z: STAIRS.z, y: 0 };
  const watcher: Walker = { stairs: STAIRS, stops: [
    shake, aloft(17.3, 12, BACK - 0.2), aloft(18.2, 6, BACK, { deed: 'signal' }), aloft(19.2, 10, BACK + 0.25),
    top, { ...brow, pace: 0.6 }, { ...foot, pace: 0.7 }, read(STAIRS.x, -5.55, 9), { ...foot, pace: 0.6 }, { ...brow, pace: 0.8 }, top,
  ], pace: 0.85, late: late(), slate: true, gather: [{ x: shake.x, y, z: line }, { x: 17.5, y, z: line, face: 0.2 }] };
  const way = at(8.7, -5.4, 5), roller: Walker = { stops: [way, read(7.9, -6.1, 11), at(8.9, -5.6, 6, BACK, { deed: 'signal' }), read(9.7, -6.05, 9, BACK - 0.2)], pace: 0.9, late: late(), gather: waits(way, 1, [10.1, -3.1]) };
  const jets = at(12.2, -4.5, 6, BACK + 0.3), washer: Walker = { stops: [jets, ...tool('valve', 'jets', 'Jet wheel', valvePost, 19), read(11.2, -4.6, 8, BACK - 0.1), ...tool('valve', 'jets', 'Jet wheel', valvePost, 13)], pace: 0.9, late: late(), gather: waits(jets, 1, [11.75, -2.5]) };
  const cool = at(13.5, -4.8, 5), gauges: Walker = { stops: [cool, read(13.35, -5.8, 14), read(13.6, -5.55, 11, BACK - 0.35)], pace: 0.8, late: late(), slate: true, gather: waits(cool, 1, [13.45, -3.75]) };
  const sorts = (x: number, wide: number, to: [number, number]): Walker => {
    const rest = at(x + wide / 2, -5.1, 6), z = SORTER.front + 0.36;
    return { stops: [rest, ...hands(x, z, 20, SORTER.top), read(x + wide / 2, -5.5, 7), ...hands(x + wide, z, 16, SORTER.top)], pace: 0.9, late: late(), gather: waits(rest, 1, to) };
  };

  /** One bay: a check under the lamp, the padded rack, the small cases. The bays that come later also wrap and count. */
  const bay = (x0: number, i: number) => {
    const lamp = 2 + i, bench = BENCH.z + BENCH.front + 0.36, look = at(x0 + BENCH.x, -4.1, 6), shelf = RACK.z + RACK.deep / 2 + 0.33, aisles = at(x0 + RACK.x, -6.8, 6), load = at(x0 + 7.15, -3.95, 5);
    const checker: Walker = { stops: [look, ...hands(x0 + BENCH.x - 0.42, bench, 19, BENCH.top), ...hands(x0 + BENCH.x + 0.4, bench, 15, BENCH.top)], pace: 0.9, late: late(), gather: waits(look, lamp, [x0 + 1.9, -2.7]) };
    const keeper: Walker = { stops: [aisles, ...hands(x0 + RACK.x - 0.5, shelf, 14, RACK.shelves[1], false), read(x0 + RACK.x, -7, 8), ...hands(x0 + RACK.x + 0.5, shelf, 12, RACK.shelves[1], false)], pace: 0.9, late: late(), gather: waits(aisles, lamp, [x0 + 5.3, -6.2], [x0 + 5.3, -3.5]) };
    const stand = (s: 0 | 1, deed: 'lift' | 'drop') => take(x0 + STANDS[s].x, 0, STANDS[s].z, BACK, deed), aisle = (s: 0 | 1, carry: boolean) => at(x0 + STANDS[s].x + (s ? -0.7 : 0.7), -4.5, 0, BACK, { carry });
    const carrier: Walker = { stops: [load, ...stand(1, 'lift'), aisle(1, true), aisle(0, true), ...stand(0, 'drop'), read(x0 + 6.7, -4.3, 14, BACK + 0.2), ...stand(0, 'lift'), aisle(0, true), aisle(1, true), ...stand(1, 'drop')], pace: 0.95, late: late(), gather: waits(load, lamp, [x0 + 7.1, -3.25]) };
    const count = at(x0 + 7.2, -1.8, 5), reader: Walker = { stops: [count, read(x0 + 6.6, -1.9, 12), read(x0 + 7.9, -1.85, 11, BACK + 0.15)], pace: 0.85, late: late(), slate: true, gather: waits(count, lamp, [x0 + 7.6, -1.45]) };
    const fold = at(x0 + WRAP.x, -3, 6), table = WRAP.z + WRAP.front + 0.36;
    const wrapper: Walker = { stops: [fold, ...hands(x0 + WRAP.x - 0.35, table, 18, WRAP.top), ...hands(x0 + WRAP.x + 0.35, table, 14, WRAP.top)], pace: 0.9, late: late(), gather: waits(fold, lamp, [x0 + 3.7, -1.95]) };
    return { checker, keeper, carrier, reader, wrapper };
  };
  const [first, ...more] = baysOf(n).map(bay), g = gateOf(n).x, quay = at(g, -5, 5);
  const loader: Walker = { stops: [quay, at(g - 1.3, -6.4, 6, BACK - 0.2, { deed: 'signal' }), read(g + 0.2, -7.7, 12), read(g + 1.4, -6.3, 8, BACK + 0.3)], pace: 0.9, late: late(), gather: waits(quay, 1 + n, [g - 3.2, -2.6]) };
  const walkers = [aims(0, [STAIRS.x + 0.9, -1.7]), sorts(14.8, 0.6, [15.1, -3.3]), desk, washer, first!.checker, watcher, first!.carrier, sorts(16.8, 0.6, [16.9, -2.6]), gauges, first!.keeper, loader, roller,
    ...more.flatMap((b, i) => [aims(i + 1, i ? [7.1, -1.75] : [4.8, -1.7]), b.checker, b.keeper, b.carrier, b.reader, b.wrapper])];
  return { shift: { drivers: [], walkers, apart: true }, tools };
}
