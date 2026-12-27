/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §14 | docs/ANIMATION.md §§8, 18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { halfTurn, Way } from './drive';
import type { Stairs } from './gait';
import { dice, facing, tasks, type Stop } from './rounds';
import { berthsOf, PORT, portRoom, type Berth } from './sidePlan';
import { CART, fall, REACH, STAND_TOP, take } from './storeCrew';
import type { Block, Shift, Walker } from './traffic';

const BACK = Math.PI;
/** Middle of the control gallery and its upper floor. */
export const TOWER = { x: 6.2, z: -9.2, y: 4.99 } as const;
export const SLING = { from: PORT.lead - 4, to: PORT.lead + 18, z: -4, seconds: 76 } as const;
/** Both straights of the service cart, on each side of the engine that hangs from the crane. */
export const LANE = { far: -5.68, near: -2.32 } as const;
/** Stairs to the door of a hull: the front edge of their platform, their turn, their steps and their run. */
export interface Door { x: number; y: number; z: number; yaw: number; run: number; count: number; /** Landing pad beside which somebody welds, and where they look. */ weld?: { x: number; z: number; yaw: number } }
export const TREAD = 0.27;
/** Depth of the platform on top of the stairs. */
export const PLATFORM = 1.54;
/** The stairs as the feet of a carrier see them: from their foot, upwards. */
export const stairsOf = (d: Door): Stairs => ({ x: d.x + Math.sin(d.yaw) * d.run, z: d.z + Math.cos(d.yaw) * d.run, yaw: d.yaw + BACK, count: d.count, run: TREAD, rise: d.y / d.count });
/** How far a hull reaches along `out`, for each place along `way`: both are level, from the middle of the berth. */
export type Reach = (out: readonly [number, number], way: readonly [number, number]) => (at: number) => number;
/** Half the width of the stairs with their rails, and where the lane of the cart begins. */
const HALF = 0.66, QUAY = -6.75, LEAN = 0.62;
/** Stairs along the flank that the viewer sees: their platform lies against the hull, their flight goes
 * down towards the bow. They stand as far forward as the lane of the cart allows, clear of the whole hull. */
export function moor(b: Berth, index: number, hull: { length: number; height: number; belly: number }, reach: Reach): Door {
  const side = index % 2 ? -1 : 1, y = Math.min(5.6, hull.belly + hull.height * 0.3), count = Math.round(y / 0.21), run = count * TREAD, half = b.width / 2;
  const way = [-side * Math.sin(LEAN), Math.cos(LEAN)] as const, out = [side * Math.cos(LEAN), Math.sin(LEAN)] as const, far = reach(out, way);
  let best: Door | undefined, least = Infinity;
  for (let at = hull.length * 0.4; at > -hull.length * 0.35; at -= 0.25) {
    let most = 0, door = Infinity;
    for (let v = -PLATFORM; v < run + 0.4; v += 0.12) { const r = far(at + v); most = Math.max(most, r); if (v > -1.1 && v < -0.3) door = Math.min(door, r); }
    const off = most + 0.06 + HALF, place = (along: number, away: number) => [b.x + way[0] * (at + along) + out[0] * (off + away), b.z + way[1] * (at + along) + out[1] * (off + away)] as const;
    // Whoever comes to the foot of the stairs and the stand beside it are clear of the lane.
    const free = ([[run + 1.7, 0.75], [run + 0.8, 1.6], [run + 0.8, -HALF], [-PLATFORM, HALF]] as const).every(([u, v]) => { const [x, z] = place(u, v); return z < QUAY && Math.abs(x - b.x) < half - 0.4; });
    const cost = (most - door) * 1.5 + most - at * 0.12 + (free ? 0 : 100);
    if (cost < least) { const [x, z] = place(0, 0); least = cost; best = { x, y, z, yaw: Math.atan2(way[0], way[1]), run, count }; }
  }
  return best!;
}
/** Case stands of a hull: one on the floor beside the foot of the stairs, one at the end of their platform. */
export function bearings(d: Door, side: number) {
  const dx = Math.sin(d.yaw), dz = Math.cos(d.yaw), foot = { x: d.x + dx * d.run, z: d.z + dz * d.run };
  return { foot, floor: { x: foot.x + side * dz * 1.3 + dx * 0.1, z: foot.z - side * dx * 1.3 + dz * 0.1 }, high: { x: d.x - dx * 0.92, z: d.z - dz * 0.92 } };
}

/** The work of a port. A visiting hull and a free berth are looked at from the outside. */
export function portShift(level: number, doors: ReadonlyMap<number, Door>, seed: string): Shift {
  const spots = berthsOf(level), L = portRoom(level).length, first = Math.max(0, spots.findIndex((_, i) => doors.has(i))), target = spots[first]!, blocks: Block[] = [];
  const posts: Walker[] = [], bearers: Walker[] = [], pairs: Walker[] = [], roll = dice(seed + '|port'), late = () => roll() * 60;
  // Round of the service cart: from the bottles to a hull and back, beside the place where the engine comes down.
  const right = L - 7.6, radius = halfTurn(LANE.near - LANE.far), wish = target.x - 2, left = wish > SLING.to - 5.4 && wish < SLING.to + 5.4 ? SLING.to - 5.4 : Math.max(SLING.from + 5.4, wish), way = right - left;
  let welded = false;
  spots.forEach((b, i) => {
    const at = doors.get(i), side = i % 2 ? -1 : 1, near = -7.6;
    const look = (u: number, z: number, deed: Stop['deed'] = 'read', rest = 8): Stop => ({ x: b.x + b.width * u, z, deed, face: BACK, rest });
    if (!at) posts.push({ stops: tasks([[look(0.1 * side, near)], [look(0.34 * side, near)], [look(0.18 * side, near, 'read', 5)], [look(0.27 * side, near, 'read', 9)]], roll), pace: 1.05, slate: true, late: late() });
    else {
      if (at.weld && !welded) {
        welded = true;
        posts.push({ stops: [{ x: at.weld.x, z: at.weld.z, deed: 'weld', face: at.weld.yaw, rest: 1e5, exact: true }] });
      } else posts.push({ stops: tasks([[look(-0.17 * side, near)], [look(-0.26 * side, near, 'signal', 4)], [look(-0.35 * side, near, 'read', 10)]], roll), pace: 1.05, late: late() });
      // Stores go up the stairs to the door, and what is empty comes down again.
      const { foot, floor, high } = bearings(at, side), up = (deed: 'lift' | 'drop') => take(high.x, at.y, high.z, at.yaw + BACK, deed).map((s) => (s.deed ? s : { ...s, pace: 0.62 })), low = (deed: 'lift' | 'drop') => take(floor.x, 0, floor.z, at.yaw + BACK, deed), dx = Math.sin(at.yaw), dz = Math.cos(at.yaw);
      const step = { x: foot.x, z: foot.z, exact: true, pace: 0.62 }, before = { x: foot.x + dx * 1.05, z: foot.z + dz * 1.05, exact: true, pace: 0.8 };
      const ways: Stop[] = [];
      for (const go of ['up', 'down'] as const) {
        const full = go === 'up', c = { carry: true }, e = { carry: false };
        ways.push(...(full ? [...low('lift'), { ...before, ...c, pace: 0.8 }, { ...step, ...c }, ...up('drop')] : [{ ...before, ...e }, { ...step, ...e }, ...up('lift')]),
          { ...step, pace: 0.8, ...(full ? e : c) }, { ...before, pace: 1.05, ...(full ? e : c) }, ...(full ? [] : low('drop')),
          { x: foot.x + dx * 1.6 + side * dz * 0.45, z: foot.z + dz * 1.6 - side * dx * 0.45, deed: 'read' as const, face: at.yaw + BACK, rest: 5 + roll() * 5 });
      }
      bearers.push({ stops: ways, pace: 1.05, late: late(), stairs: stairsOf(at) });
      blocks.push({ ...floor, hx: 0.28, hz: 0.28 });
      for (let u = 0.3; u < at.run; u += 0.7) blocks.push({ x: foot.x - dx * u, z: foot.z - dz * u, hx: 0.6, hz: 0.6 });
    }
    // Two people who talk stand clear of both ends of the round of the cart.
    const wish = b.x - side * b.width * 0.31, x = wish > left - 5.5 && wish < left + 2.4 ? left - 5.5 : wish > right - 2.4 ? right - 2.4 : wish;
    pairs.push(...([0, 1] as const).map((k): Walker => ({ stops: [{ x: x + k * 1.3 - 0.65, z: SLING.z + k * 0.08, face: k ? -1.5 : 1.5, rest: 1e5 }], talk: { seed: i, side: k } })));
  });
  const up = (x: number, z: number, deed: Stop['deed'], face: number, rest: number): Stop => ({ x: TOWER.x + x, z: TOWER.z + z, y: TOWER.y, deed, face, rest });
  // Desks of the gallery: their front edge is 1.2 m behind the windows.
  const desk = (x: number, rest: number): Stop[] => facing({ ...up(x, -1.6, 'work', 0, rest), exact: true, touch: { y: 1.016, z: 0.54, wide: 0.19, flat: true } });
  const tower: Walker[] = [
    { stops: tasks([desk(-4.48, 16), [up(-2.24, -1.72, 'read', 0.1, 7)]], roll), late: late() },
    { stops: tasks([desk(2.24, 14), desk(4.48, 12)], roll), late: late() },
    { stops: tasks([[up(-5, 1.38, 'stand', 0.3, 5)], [up(5.2, 1.38, 'stand', 0.5, 7)], [up(0.4, 1.38, 'signal', 0.2, 4)]], roll), pace: 1.05, late: late() },
  ];
  const lockers: Walker = { stops: tasks([facing({ x: TOWER.x - 1.4, z: TOWER.z + 0.68, deed: 'work', face: BACK, rest: 9, exact: true, touch: { y: 1.22, z: 0.43, wide: 0.13 } }), [{ x: TOWER.x + 0.9, z: -8.2, deed: 'read', face: BACK, rest: 6 }], [{ x: TOWER.x + 3.7, z: -8.1, deed: 'stand', face: BACK, rest: 4 }], [{ x: TOWER.x - 3.4, z: -8.1, deed: 'read', face: 0.3, rest: 6 }]], roll), late: late() };
  // Clear of both ends of the round of the cart, whose nose sweeps as far as the edge.
  const edge: Walker = { stops: tasks([[{ x: 2.2, z: -1.1, rest: 2, face: 0.4 }], [{ x: L * 0.62, z: -1.1, rest: 3, face: BACK }], [{ x: L * 0.5, z: -1.1, deed: 'signal', face: BACK, rest: 4 }], [{ x: L * 0.3, z: -1.1, deed: 'read', face: BACK, rest: 5 }]], roll, 6), late: late() };
  for (const u of [-5.3, 0, 5.3]) blocks.push({ x: TOWER.x + u, z: TOWER.z + 1.9, hx: 0.17, hz: 0.17 });
  return {
    drivers: [{ id: 'cart', body: { half: 0.76, front: 2.5, back: 0.85 }, way: new Way({ x: right, z: LANE.far, yaw: -BACK / 2 }, [{ rest: 6, tag: 'load' }, { go: way * 0.8 }, { rest: 9, tag: 'load' }, { go: way * 0.2 }, { turn: BACK, radius }, { go: way }, { turn: BACK, radius }], 2.4, 0.7) }],
    walkers: [tower[0]!, ...posts, lockers, ...bearers, edge, tower[1]!, tower[2]!, ...pairs],
    blocks,
    falling: (t) => fall(t, SLING, 2.1, 0.95),
  };
}
export { CART, REACH, STAND_TOP };
