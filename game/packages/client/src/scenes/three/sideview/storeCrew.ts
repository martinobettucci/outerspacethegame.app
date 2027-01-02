/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §9 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { bend, Way, type Move } from './drive';
import { CASE } from './limbs';
import { dice, facing, tasks, type Stop } from './rounds';
import { aisleOf, levelOf, STORE } from './sidePlan';
import type { Block, Driver, Shift, Walker } from './traffic';

const BACK = Math.PI, RIGHT = Math.PI / 2, LEFT = -Math.PI / 2;
/** From the front axle of the forklift to the middle of its load, and to the middle of the machine. */
export const FORK = { load: 1.15, root: 0.55 } as const;
/** From the rear axle of the cart to its middle. */
export const CART = 0.95;
/** The forklift sets its case down here, clear of the crane and of the carriers. */
export const dropOf = (stretch: number) => ({ x: aisleOf(stretch) + 5.72, z: -4.75 });
/** And here in front of the loading door. */
export const dockOf = (stretch: number) => ({ x: aisleOf(stretch), z: -22.4 });
/** Where the crane takes its container and where it sets it down. */
export const HAUL = { from: STORE.s.x + 4.4, to: aisleOf(0) + 13.6, z: -4.3, seconds: 76 } as const;
/** Service desk of the lane: its middle, the height of its top and its front edge. */
export const DESK = { x: aisleOf(0) - 9.6, z: -6.1, top: 1.08, front: 0.48 } as const;
export const GALLERY = 6.9;
/** Empty pallets wait here in piles. */
export const PILES = [{ x: aisleOf(0) + 9.75, z: -6.3, yaw: 0.1 }, { x: aisleOf(0) + 30, z: -6.4, yaw: -0.1 }] as const;
/** Low stands on which the small cases wait, at the height of the hands. */
export const STAND_TOP = 0.66, REACH = 0.43;
export const standsOf = (stretch: number) => { const q = stretch * STORE.stretch; return [aisleOf(stretch) + 7.9, q + 39.4, q + 43.2].map((x) => ({ x, z: -6.4 })); };

/** Takes a case from a stand, or puts it back there: the same gesture, both ways. */
export const take = (x: number, y: number, z: number, face: number, deed: 'lift' | 'drop'): Stop[] => facing(
  { x: x - Math.sin(face) * REACH, z: z - Math.cos(face) * REACH, y, deed, face, rest: 2.3, exact: true, carry: deed === 'lift', load: [x, y + STAND_TOP + CASE.y / 2, z] }, deed === 'drop');

/** The work of one forklift: from the door to the foot of the racks and back with the same case.
 * It leaves the aisle backwards, so that its forks look at the place where it sets down. */
export function forkWay(stretch: number) {
  const a = aisleOf(stretch), dock = dockOf(stretch), drop = dropOf(stretch), from = { x: a, z: dock.z + FORK.load, yaw: BACK }, radius = 2.2, q = bend(-Math.PI / 2, radius, true);
  // The arc is known looking along +z, the machine looks the other way.
  const straight = drop.z + q.z - from.z, turnX = a - q.x, reach = drop.x - FORK.load - turnX;
  const out: Move[] = [{ turn: -Math.PI / 2, radius, back: true }], back: Move[] = [{ turn: Math.PI / 2, radius }];
  return new Way(from, [
    { rest: 3, tag: 'take' }, { go: -straight }, ...out, { rest: 0.5, tag: 'turn' }, { go: reach }, { rest: 3, tag: 'put' },
    { go: -reach }, { rest: 0.5, tag: 'turn' }, ...back, { go: 5 }, { rest: 7, tag: 'wait' }, { go: -5 }, ...out, { rest: 0.5, tag: 'turn' }, { go: reach }, { rest: 3, tag: 'take' },
    { go: -reach }, { rest: 0.5, tag: 'turn' }, ...back, { go: straight }, { rest: 3, tag: 'put' }, { go: -3 }, { rest: 6, tag: 'wait' }, { go: 3 },
  ], 1.9, 0.8);
}

/** The work of a warehouse: everybody who may be there, the most useful first. */
export function storeShift(level: number, stocked: boolean, seed: string): Shift {
  const n = levelOf(level), drivers: Driver[] = [], first: Walker[] = [], then: Walker[] = [], last: Walker[] = [], F = STORE.front, blocks: Block[] = [{ x: DESK.x, z: DESK.z, hx: 1.1, hz: 0.48 }, ...PILES.map(({ x, z }) => ({ x, z, hx: 1, hz: 0.68 }))];
  const read = (x: number, z = -6.15, rest = 8): Stop => ({ x, z, deed: 'read', face: BACK, rest });
  // Both hands on the leg of a bay, or on the desk.
  const leg = (x: number, rest = 11): Stop[] => facing({ x, z: F + 0.62, deed: 'work', face: BACK, rest, exact: true, touch: { y: 1.24, z: 0.405, wide: 0.1 } });
  const desk = (x: number, rest: number): Stop[] => facing({ x: DESK.x + x, z: DESK.z + DESK.front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: DESK.top, z: 0.5, wide: 0.19, flat: true } });
  for (let s = 0; s < n; s++) {
    const a = aisleOf(s), q = s * STORE.stretch, roll = dice(seed + '|store|' + s), late = () => roll() * 60;
    drivers.push({ id: 'forklift-' + s, way: forkWay(s), late: 6 + s * 19, body: { half: 0.98, front: 1.85, back: 1.76 } });
    if (s) drivers.push({ id: 'cart-' + s, late: s * 11, body: { half: 0.97, front: 2.5, back: 0.85 }, way: new Way({ x: q + 36, z: -4.1, yaw: RIGHT }, [{ rest: 6, tag: 'load' }, { go: 11.5 }, { rest: 8, tag: 'load' }, { go: -11.5 }], 1.8, 0.7) });
    // The lane in front of the bays belongs to the cart from the second stretch on.
    const lane = s ? -1.3 : -2.3;
    if (!s) first.push({ stops: tasks([desk(-0.55, 24), [read(DESK.x - 1.0, -5.1, 7)], [{ x: a - 6.4, z: -2.6, deed: 'read', face: BACK, rest: 8 }], desk(0.1, 15)], roll) });
    else first.push({ stops: tasks([[read(q + 15.2, -6.2, 12)], [read(q + 13.4, -6.2)], [{ x: a - 6.4, z: -3.0, deed: 'stand', face: BACK, rest: 6 }]], roll), slate: true, late: late() });
    first.push({ stops: tasks([[read(q + 3.4)], [read(q + 5.6)], [read(q + (s ? 9.6 : 7.8))], [{ x: q + 6, z: s ? -1.2 : -2.2, deed: 'signal', face: BACK, rest: 4 }]], roll), pace: 1.05, late: late() });
    first.push({ stops: tasks([[read(q + 33.6)], [read(q + 37.2, -6.2, 5)], [read(q + 41.4)], [read(q + 35.8, -6.2, 5)]], roll), pace: 1.05, slate: true, late: late() });
    if (stocked) {
      // One case for each carrier: from stand to stand, round and round. Between two of them the hands are free.
      const stands = standsOf(s), at = (i: number, deed: 'lift' | 'drop') => take(stands[i]!.x, 0, stands[i]!.z, BACK, deed), stops: Stop[] = [];
      const pause = (i: number): Stop[] => [{ x: stands[i]!.x + 1.5 + roll() * 0.4, z: lane - 0.2, rest: 5 + roll() * 6, face: BACK + 0.4 - roll() * 0.8 }];
      const aisle = (i: number): Stop => ({ x: stands[i]!.x + (i ? -0.9 : 0.9), z: lane });
      for (const [i, k] of [[0, 1], [1, 2], [2, 0]] as const) stops.push(...at(i, 'lift'), { ...aisle(i), carry: true }, { ...aisle(k), carry: true }, ...at(k, 'drop'), ...pause(k));
      first.push({ stops, pace: 1.05, late: late() });
      for (const p of stands) blocks.push({ ...p, hx: 0.28, hz: 0.18 });
      blocks.push({ ...dropOf(s), hx: 0.66, hz: 0.96 }, { ...dockOf(s), hx: 0.96, hz: 0.66 });
    }
    then.push(...([0, 1] as const).map((side): Walker => ({ stops: [{ x: a - 3.9 + side * 1.3, z: -2.55 + side * 0.1, face: side ? LEFT + 0.08 : RIGHT - 0.1, rest: 1e5 }], talk: { seed: s, side } })));
    // Far enough from the racks for the slate to clear the goods that stand out from them.
    then.push({ stops: tasks([[{ x: a - 1.95, z: F - 4.4, deed: 'read', face: LEFT, rest: 11 }], [{ x: a - 1.95, z: F - 7.6, deed: 'read', face: LEFT, rest: 8 }], [{ x: a - 1.95, z: F - 2.6, deed: 'read', face: LEFT, rest: 9 }]], roll), pace: 1.05, slate: true, late: late() });
    last.push({ stops: tasks([[read(q + 52.9)], leg(q + 55.6), [read(q + 54.1)]], roll), pace: 1.05, late: late() });
    last.push({ stops: tasks([[{ x: a - 4, z: -STORE.depth + 1.8, y: GALLERY + 0.05, rest: 7, face: 0 }], [{ x: a + 4, z: -STORE.depth + 1.8, y: GALLERY + 0.05, rest: 9, face: 0.2 }], [{ x: a + 11, z: -STORE.depth + 1.8, y: GALLERY + 0.05, rest: 6, face: 0 }]], roll), pace: 1.05, late: late() });
  }
  // One supervisor walks the whole length along the edge.
  const L = n * STORE.stretch, walk = dice(seed + '|edge');
  then.push({ stops: tasks([
    [{ x: 2.6, z: -1.1, rest: 2, face: 0.6 }], [{ x: aisleOf(0) + 1.6, z: -1.1, deed: 'signal', face: BACK, rest: 4 }], [{ x: L - 8, z: -1.1, rest: 3, face: BACK }], [{ x: L * 0.55, z: -1.1, deed: 'read', face: BACK, rest: 5 }],
  ], walk, 6), late: walk() * 40 });
  return { drivers, walkers: [...first, ...then, ...last], blocks, falling: stocked ? (t) => fall(t, HAUL) : undefined };
}

/** Share of the way of the crane, and how far its load is down, from the time alone. */
export function swing(t: number, seconds: number) {
  const ease = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const p = (((t % seconds) + seconds) % seconds) / seconds, back = p >= 0.5, u = (p % 0.5) * 2;
  const down = u < 0.12 ? ease(u / 0.12) : u < 0.2 ? 1 : u < 0.34 ? 1 - ease((u - 0.2) / 0.14) : u < 0.74 ? 0 : u < 0.88 ? ease((u - 0.74) / 0.14) : u < 0.94 ? 1 : 1 - ease((u - 0.94) / 0.06);
  const k = Math.min(1, Math.max(0, (u - 0.32) / 0.44));
  return { back, down, way: ease(k), held: u > 0.16 && u < 0.91, before: u <= 0.16, sway: Math.sin(t * 1.35) * 0.12 * Math.sin(Math.PI * k) };
}
/** Floor closed by a load that stands there or comes down on it. */
export function fall(t: number, { from, to, z, seconds }: { from: number; to: number; z: number; seconds: number }, hx = 3.2, hz = 1.35) {
  const s = swing(t, seconds), [a, b] = s.back ? [to, from] : [from, to];
  const x = !s.held ? (s.before ? a : b) : s.down > 0.25 ? a + (b - a) * s.way : null;
  return x === null ? null : { x, z, hx, hz };
}
