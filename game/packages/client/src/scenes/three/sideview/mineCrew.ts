/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 */
import { AIR, BENCH, BRACES, CAGE, crusherPost, cutterAt, DESK, DUTY, galleriesOf, pocketPost, SHAFT, STANDS, storesAt, surfaceOf } from './minePlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
export type MineTool = { id: string; kind: 'drill' | 'valve'; post: Post; name: string };
/** `rider` is the place of whoever takes the cage in the list of walkers. */
export interface MineCrew { shift: Shift; tools: MineTool[]; rider: number }

/** Everybody who may serve the mine, the most useful first. Each one keeps to a stretch of a floor and
 * has their own way to the lamp, so nobody ever crosses anybody. The first stop of each round is
 * where they leave it from: on the spot, with free hands. */
export function mineShift(level: number, seed: string, well: boolean, goods: number): MineCrew {
  const n = levelOf(level), S = surfaceOf(n), floors = galleriesOf(n), roll = dice(seed + '|mine'), tools: MineTool[] = [];
  const late = () => roll() * 40;
  const at = (x: number, z: number, y: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, y, ...(rest ? { rest, face } : {}), ...more });
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: { x: number; z: number }, ...way: [number, number][]): Stop[] =>
    [{ x: from.x, z: from.z, y: from.y }, ...way.map(([x, z], i): Stop => ({ x, z, y: from.y, ...(i === way.length - 1 ? { face: Math.atan2(lamp.x - x, lamp.z + 1.4 - z) } : {}) }))];
  const tool = (kind: MineTool['kind'], id: string, name: string, post: Post, deed: Stop['deed'], rest: number): Stop[] => {
    if (!tools.some((t) => t.id === id)) tools.push({ id, kind, post, name });
    return facing({ ...post, deed, rest, exact: true, uses: id });
  };
  const hands = (x: number, z: number, y: number, rest: number, high: number, flat = false): Stop[] => facing({ x, z, y, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: flat ? 0.5 : 0.33, wide: flat ? 0.19 : 0.14, flat } });
  const { hall, gallery } = DUTY;

  // The hall.
  const desk = at(DESK.x, -2.75, S, 5), front = DESK.z + DESK.front + 0.36;
  const winder: Walker = { stops: [desk, ...hands(DESK.x - 0.42, front, S, 21, DESK.top, true), at(DESK.x, -2.85, S, 6), ...hands(DESK.x + 0.4, front, S, 17, DESK.top, true)], pace: 0.9, gather: waits(desk, hall, [13.3, -2.35]) };
  const post = crusherPost(S), feed = at(post.x + 0.7, -3.2, S, 7, BACK + 0.3);
  const crusher: Walker = { stops: [feed, ...tool('valve', 'gate', 'Gate wheel', post, 'valve', 19), at(post.x - 0.5, -3.3, S, 8, BACK - 0.1, { deed: 'read' }), ...tool('valve', 'gate', 'Gate wheel', post, 'valve', 13)], pace: 0.9, late: late(), gather: waits(feed, hall, [10.6, -2.5], [11.5, -2.05]) };
  // Up and down in the cage. It serves the lowest gallery, where the way is longest.
  const deep = floors.at(-1)!, lobby = at(6.6, -1.5, S, 6, -0.3), ride = (from: number, to: number): Stop[] => [
    at(CAGE.x, SHAFT.wait, from, 2, BACK, { pace: 0.7 }), at(CAGE.x, CAGE.z, from, 2.4, 0, { pace: 1.1 }), at(CAGE.x, CAGE.z, to, 1.9, 0, { pace: 0.7 }), at(CAGE.x, SHAFT.wait, to)];
  const cage: Walker = { stops: [lobby, ...ride(S, deep), at(6.1, -1.55, deep, 11, BACK - 0.5, { deed: 'read' }), ...ride(deep, S)], pace: 0.85, late: late(), lift: true, gather: waits(lobby, hall, [9.3, -1.2]) };
  const stores = storesAt(n, goods), reads = stores[0]!.x, last = Math.min(21.2, stores.at(-1)!.x), store = at(reads + 0.2, -3.6, S, 6);
  const reader: Walker = { stops: [store, at(reads, -4.2, S, 12, BACK, { deed: 'read' }), at((reads + last) / 2, -4.25, S, 8, BACK - 0.2, { deed: 'signal' }), at(last, -4.2, S, 11, BACK, { deed: 'read' })], pace: 0.9, late: late(), slate: true, gather: waits(store, hall, [16.4, -2.7]) };
  const load = at(29.05, -3.35, S, 5), stand = (i: 0 | 1, deed: 'lift' | 'drop') => take(STANDS[i].x, S, STANDS[i].z, BACK, deed), aisle = (i: 0 | 1, carry: boolean) => at(STANDS[i].x + (i ? -0.7 : 0.7), -3.6, S, 0, BACK, { carry });
  const carrier: Walker = { stops: [load, ...stand(1, 'lift'), aisle(1, true), aisle(0, true), ...stand(0, 'drop'), at(28.2, -3.45, S, 11, BACK + 0.4, { deed: 'read' }), ...stand(0, 'lift'), aisle(0, true), aisle(1, true), ...stand(1, 'drop')], pace: 0.95, late: late(), gather: waits(load, hall, [27.4, -1.1], [20.6, -1.1]) };
  const test = at(BENCH.x, -2.95, S, 6), bench = BENCH.z + 0.76;
  const tester: Walker = { stops: [test, ...hands(BENCH.x - 0.4, bench, S, 18, BENCH.top, true), ...hands(BENCH.x + 0.42, bench, S, 15, BENCH.top, true)], pace: 0.9, late: late(), gather: waits(test, hall, [22.4, -2.35], [18.3, -2.3]) };

  // One gallery: three at the faces, one at the pocket, one for the air and one for the props.
  const below = (y: number, g: number) => {
    const face = (i: number, to: number): Walker => {
      const p = cutterAt(i, y), rest = at(p.x + 0.5, -3.55, y, 6, BACK + 0.2), id = `${well ? 'tree' : 'drill'}-${g}-${i}`;
      const turn = (seconds: number) => (well ? tool('valve', id, 'Tree wheel', p, 'valve', seconds) : tool('drill', id, 'Drill', p, 'hose', seconds));
      return { stops: [rest, ...turn(well ? 16 : 24), at(p.x - 0.75, -3.75, y, 8, BACK - 0.25, { deed: 'read' }), ...turn(well ? 13 : 19)], pace: 0.9, late: late(), gather: waits(rest, gallery, [to, -2.7]) };
    };
    const pp = pocketPost(y), box = at(8.5, -3.55, y, 5);
    const pocket: Walker = { stops: [box, ...hands(pp.x, pp.z, y, 15, 1.12), at(7.7, -3.7, y, 9, BACK - 0.2, { deed: 'read' }), ...hands(pp.x, pp.z, y, 11, 1.12)], pace: 0.9, late: late(), gather: waits(box, gallery, [10.2, -2.35], [12.9, -1.55]) };
    const gauge = at(11, -4.1, y, 5), air: Walker = { stops: [gauge, at(AIR[0], -4.7, y, 11, BACK, { deed: 'read' }), at(11.2, -4.6, y, 7, BACK + 0.3), at(AIR[1], -4.7, y, 10, BACK, { deed: 'read' })], pace: 0.85, late: late(), slate: true, gather: waits(gauge, gallery, [12.4, -3.35], [14.5, -2.2]) };
    const steel = at(29.5, -3.6, y, 5), brace: Walker = { stops: [steel, ...hands(BRACES[0], -4.6, y, 13, 1.12), at(29.4, -3.7, y, 6, BACK, { deed: 'signal' }), ...hands(BRACES[1], -4.6, y, 12, 1.12)], pace: 0.9, late: late(), gather: waits(steel, gallery, [27.5, -2.1], [24.3, -2]) };
    return { faces: [face(0, 16.5), face(1, 18.9), face(2, 21.4)], pocket, air, brace };
  };
  const [first, ...more] = floors.map(below);
  const walkers = [winder, first!.faces[0]!, crusher, first!.pocket, cage, first!.faces[1]!, reader, first!.air, first!.brace, carrier, first!.faces[2]!, tester,
    ...more.flatMap((o) => [o.faces[0]!, o.pocket, o.faces[1]!, o.air, o.brace, o.faces[2]!])];
  return { shift: { drivers: [], walkers, apart: true, floors: [...floors, S] }, tools, rider: walkers.indexOf(cage) };
}
