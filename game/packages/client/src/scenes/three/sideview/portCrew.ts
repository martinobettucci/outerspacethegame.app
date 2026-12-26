/** @spec docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §14 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { dice, tasks, type Stop } from './rounds';
import { berthsOf, PORT, portRoom } from './sidePlan';
import { fall } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI;
/** Middle of the control gallery and its upper floor. */
export const TOWER = { x: 6.2, z: -9.2, y: 4.98 } as const;
export const SLING = { from: PORT.lead - 4, to: PORT.lead + 18, z: -4.3, seconds: 76 } as const;
/** Stairs to the door of a hull: their top, their turn and their run. */
export interface Door { x: number; y: number; z: number; yaw: number; run: number }

/** The work of a port. A visiting hull and a free berth are looked at from the outside. */
export function portShift(level: number, doors: ReadonlyMap<number, Door>, seed: string): Shift {
  const spots = berthsOf(level), L = portRoom(level).length, first = Math.max(0, spots.findIndex((_, i) => doors.has(i))), target = spots[first]!;
  // The cart turns in front of the hull, on the side that has no stairs.
  const T = target.x + target.width * (first % 2 ? -0.25 : 0.2);
  const posts: Walker[] = [], bearers: Walker[] = [], pairs: Walker[] = [], roll = dice(seed + '|port'), late = () => roll() * 60;
  let welded = false;
  spots.forEach((b, i) => {
    const at = doors.get(i), side = i % 2 ? -1 : 1, near = -7.75;
    const look = (u: number, z: number, deed: Stop['deed'] = 'read', rest = 8): Stop => ({ x: b.x + b.width * u, z, deed, face: BACK, rest });
    if (!at) posts.push({ stops: tasks([[look(-0.24, near)], [look(0.2, near)], [look(0.02, near, 'stand', 5)], [look(0.32, near, 'work', 9)]], roll), pace: 1.05, slate: true, late: late() });
    else {
      const dx = Math.sin(at.yaw), dz = Math.cos(at.yaw), foot = { x: at.x + dx * (at.run + 0.6), z: at.z + dz * (at.run + 0.6) }, head = { x: at.x - dx * 0.5, z: at.z - dz * 0.5, y: at.y + 0.03 };
      if (!welded) {
        welded = true;
        posts.push({ stops: [{ x: b.x + b.width * 0.1, z: b.z + b.width * 0.2, deed: 'weld', face: BACK + 0.5, rest: 1e5 }] });
      } else posts.push({ stops: tasks([[look(0.2, b.z + b.width * 0.3)], [look(0.04, b.z + b.width * 0.34, 'signal', 4)], [look(0.3, b.z + b.width * 0.33, 'work', 10)]], roll), pace: 1.05, slate: true, late: late() });
      // Stores go up the stairs, empty hands come down.
      const errand = (x: number): Stop[] => [{ x, z: -4.75, deed: 'lift', face: BACK, rest: 1.6, carry: true }, { ...foot, carry: true }, { ...head, carry: true }, { ...head, rest: 2.5, face: at.yaw + BACK }, foot, { x: x + side, z: -3.75 }];
      const from = foot.x + side * 1.5;
      bearers.push({ stops: tasks([errand(from), errand(from + side), [{ x: foot.x + side * 1.7, z: Math.min(-7.8, foot.z - 1.5), deed: 'read', face: BACK, rest: 7 }]], roll, 5), pace: 1.05, late: late() });
    }
    const x = b.x - side * b.width * 0.31;
    pairs.push(...([0, 1] as const).map((k): Walker => ({ stops: [{ x: x + k * 1.1, z: -4.7 + k * 0.3, face: k ? -1.4 : 1.25, rest: 1e5 }], talk: { seed: i, side: k } })));
  });
  const up = (x: number, z: number, deed: Stop['deed'], face: number, rest: number): Stop => ({ x: TOWER.x + x, z: TOWER.z + z, y: TOWER.y, deed, face, rest });
  const tower: Walker[] = [
    { stops: tasks([[up(-3.4, -1.75, 'work', -0.1, 16)], [up(-1.6, -1.75, 'read', 0.1, 7)]], roll), late: late() },
    { stops: tasks([[up(0.9, -1.75, 'work', 0.1, 14)], [up(3.4, -1.75, 'work', 0, 12)]], roll), late: late() },
    { stops: tasks([[up(-5, 1.3, 'stand', 0.3, 5)], [up(5.2, 1.3, 'read', 0.5, 7)], [up(0.4, 1.3, 'talk', 0.2, 4)]], roll), pace: 1.1, late: late() },
  ];
  const lockers: Walker = { stops: tasks([[{ x: TOWER.x - 1.2, z: -8.35, deed: 'work', face: BACK, rest: 9 }], [{ x: TOWER.x + 0.9, z: -8.35, deed: 'read', face: BACK, rest: 6 }], [{ x: TOWER.x + 3.7, z: -8.1, deed: 'stand', face: BACK, rest: 4 }], [{ x: TOWER.x - 3.4, z: -7.9, deed: 'read', face: 0.3, rest: 6 }]], roll), late: late() };
  const edge: Walker = { stops: tasks([[{ x: 2.2, z: -0.9, rest: 2, face: 0.4 }], [{ x: L - 8, z: -0.9, rest: 3, face: BACK }], [{ x: L * 0.5, z: -0.95, deed: 'signal', face: BACK, rest: 4 }], [{ x: L * 0.3, z: -0.9, deed: 'read', face: BACK, rest: 5 }]], roll, 6), late: late() };
  return {
    // Service cart: from the bottles to a hull and back, turning at both ends.
    drivers: [{ id: 'cart', pace: 3.2, lean: 4, body: { half: 0.76, front: 1.55, back: 1.55 }, stops: [
      { x: L - 6, z: -6.2, rest: 6, face: -BACK / 2 }, { x: T + 3, z: -6.2, rest: 9, face: -BACK / 2 }, { x: T + 1.2, z: -6 }, { x: T + 0.2, z: -5.1 }, { x: T, z: -4.3 }, { x: T + 0.5, z: -3.5 }, { x: T + 2, z: -3 }, { x: T + 4, z: -2.9 },
      { x: L - 6.6, z: -2.9 }, { x: L - 5, z: -3.2 }, { x: L - 4.2, z: -4 }, { x: L - 4.4, z: -5.2 },
    ] }],
    walkers: [tower[0]!, ...posts, lockers, ...bearers, edge, tower[1]!, tower[2]!, ...pairs],
    falling: (t) => fall(t, SLING, 2.1, 1.1),
  };
}
