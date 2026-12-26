/** @spec docs/BACKLOG.md#O1-76 | docs/GAME_BOOK.md §9 | docs/ANIMATION.md §8 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { dice, tasks, type Stop } from './rounds';
import { aisleOf, levelOf, STORE } from './sidePlan';
import type { Driver, Shift, Walker } from './traffic';

const BACK = Math.PI, RIGHT = Math.PI / 2, LEFT = -Math.PI / 2;
/** The forklift sets its case down here, clear of the crane and of the carriers. */
export const dropOf = (stretch: number) => ({ x: aisleOf(stretch) + 5.72, z: -4.75 });
/** Where the crane takes its container and where it sets it down. */
export const HAUL = { from: STORE.s.x + 4.4, to: aisleOf(0) + 13.6, z: -4.3, seconds: 76 } as const;
/** Service desk of the lane. */
export const DESK = { x: aisleOf(0) - 9.6, z: -6.1 } as const;
export const GALLERY = 6.9;

/** The work of a warehouse: everybody who may be there, the most useful first. */
export function storeShift(level: number, stocked: boolean, seed: string): Shift {
  const n = levelOf(level), drivers: Driver[] = [], first: Walker[] = [], then: Walker[] = [], last: Walker[] = [], F = STORE.front;
  const read = (x: number, z = -6.15, rest = 8): Stop => ({ x, z, deed: 'read', face: BACK, rest });
  const work = (x: number, z = -6.15, rest = 11): Stop => ({ x, z, deed: 'work', face: BACK, rest });
  for (let s = 0; s < n; s++) {
    const a = aisleOf(s), q = s * STORE.stretch, roll = dice(seed + '|store|' + s), late = () => roll() * 60;
    drivers.push({ id: 'forklift-' + s, pace: 2.3, late: s * 19, lean: 2.6, body: { half: 0.96, front: 2.4, back: 1.2 }, stops: [
      { x: a - 0.3, z: -21, rest: 3.4, face: BACK }, { x: a - 0.9, z: -19.5 }, { x: a - 0.9, z: -8.6 }, { x: a + 0.6, z: -5.3 },
      { x: a + 4, z: -4.75, rest: 4, face: RIGHT, reverse: true }, { x: a + 1.8, z: -4.6, rest: 0.5, face: RIGHT }, { x: a + 0.9, z: -8.6 }, { x: a + 0.9, z: -19 },
    ] });
    if (s) drivers.push({ id: 'cart-' + s, pace: 3, late: s * 11, lean: 4, body: { half: 0.76, front: 1.55, back: 1.55 }, stops: [
      { x: q + 37, z: -4.1, rest: 5, face: RIGHT }, { x: q + 49, z: -4.1, rest: 6, face: RIGHT }, { x: q + 51.2, z: -3.9 }, { x: q + 52, z: -3.3 }, { x: q + 51.2, z: -2.75 }, { x: q + 49, z: -2.6 },
      { x: q + 37, z: -2.6 }, { x: q + 35.2, z: -2.7 }, { x: q + 34.4, z: -3 }, { x: q + 34.3, z: -3.3 }, { x: q + 35, z: -3.8 },
    ] });
    // The lane in front of the bays belongs to the cart from the second stretch on.
    const lane = s ? -1.15 : -2.3;
    if (!s) first.push({ stops: tasks([[work(DESK.x - 0.1, -5.45, 24)], [read(DESK.x - 1.0, -5.5, 7)], [{ x: a - 6.4, z: -3.0, deed: 'read', face: BACK, rest: 8 }], [work(DESK.x + 0.4, -5.45, 15)]], roll) });
    else first.push({ stops: tasks([[work(q + 15.2, -6.3, 12)], [read(q + 13.6, -6.3)], [{ x: a - 6.4, z: -3.0, deed: 'stand', face: BACK, rest: 6 }]], roll), slate: true, late: late() });
    first.push({ stops: tasks([[read(q + 3.4)], [work(q + 6.2)], [read(q + 9.6)], [{ x: q + 6, z: s ? -1.2 : -2.2, deed: 'signal', face: BACK, rest: 4 }]], roll), pace: 1.05, slate: true, late: late() });
    first.push({ stops: tasks([[read(q + 33.6)], [work(q + 37.6)], [read(q + 41.4)], [read(q + 35.8, -6.2, 5)]], roll), pace: 1.05, slate: true, late: late() });
    if (stocked) {
      const from: Stop = { x: a + 7.6, z: s ? -5.75 : -4.9, deed: 'lift', face: BACK, rest: 1.6, carry: true };
      const errand = (x: number): Stop[] => [from, { x: a + 9.2, z: lane, carry: true }, { x: x - 1.2, z: lane, carry: true }, { x, z: -5.7, deed: 'stand', face: BACK, rest: 2.2 }, { x: x - 1.6, z: lane }, { x: a + 9.6, z: lane }];
      first.push({ stops: tasks([errand(q + 40.2), errand(q + 43.4), errand(q + 48)], roll, 5), late: late() });
    }
    then.push(...([0, 1] as const).map((side): Walker => ({ stops: [{ x: a - 3.2 + side * 1.1, z: -2.75 + side * 0.3, face: side ? LEFT + 0.17 : RIGHT - 0.32, rest: 1e5 }], talk: { seed: s, side } })));
    then.push({ stops: tasks([[{ x: a - 2.62, z: F - 4.4, deed: 'read', face: LEFT, rest: 11 }], [{ x: a - 2.62, z: F - 7.6, deed: 'work', face: LEFT, rest: 8 }], [{ x: a - 2.62, z: F - 2.6, deed: 'read', face: LEFT, rest: 9 }]], roll), pace: 1.05, slate: true, late: late() });
    last.push({ stops: tasks([[read(q + 47.6)], [work(q + 50.4)], [read(q + 53.6)]], roll), pace: 1.05, late: late() });
    last.push({ stops: tasks([[{ x: a - 4, z: -STORE.depth + 1.5, y: GALLERY + 0.06, rest: 7, face: 0 }], [{ x: a + 4, z: -STORE.depth + 1.5, y: GALLERY + 0.06, rest: 9, face: 0.2 }], [{ x: a + 11, z: -STORE.depth + 1.5, y: GALLERY + 0.06, rest: 6, face: 0 }]], roll), pace: 1.1, late: late() });
  }
  // One supervisor walks the whole length along the edge.
  const L = n * STORE.stretch, walk = dice(seed + '|edge');
  then.push({ stops: tasks([
    [{ x: 2.6, z: -0.95, rest: 2, face: 0.6 }], [{ x: aisleOf(0) + 1.6, z: -1.0, deed: 'signal', face: BACK, rest: 4 }], [{ x: L - 8, z: -0.95, rest: 3, face: BACK }], [{ x: L * 0.55, z: -1.0, deed: 'read', face: BACK, rest: 5 }],
  ], walk, 6), late: walk() * 40 });
  return {
    drivers, walkers: [...first, ...then, ...last],
    blocks: stocked ? Array.from({ length: n }, (_, s) => ({ ...dropOf(s), hx: 0.66, hz: 0.96 })) : [],
    falling: stocked ? (t) => fall(t, HAUL) : undefined,
  };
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
