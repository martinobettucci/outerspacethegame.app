/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 */
import { DESK } from './obsPlan';
import { BENCH, CONSOLE, COUPLING, GALLERY, OPTICS, STANDS, TRESTLE, WINCH } from './probePlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;
/** Where the crew waits: a row at the front of both houses, under the lamps. */
export const WAIT = -2.5;

/** Everybody who may serve the pad, the most useful first. Each one keeps to a stretch under a roof, and
 * their way to a lamp keeps the order of the stretches: nobody ever crosses anybody. One person alone walks from one house
 * to the other, before the pad, and never stops in the open. Two work on the galleries of the tower and wait there. The first stop
 * of a round is where they leave it from. `making`: the bench has its own order, so its maker does not wait. */
export function probeShift(level: number, seed: string, making: boolean): Shift {
  const n = levelOf(level), roll = dice(seed + '|pad'), late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  const point = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'signal' });
  /** Both hands flat on a top in front of the person. `quiet`: it has no keys. */
  const flat = (x: number, front: number, rest: number, high: number, quiet = false): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true, quiet } });
  /** `to`: where they wait, then the places on the way there. */
  const person = (stops: Stop[], to: number, via: readonly (readonly [number, number])[] = [], slate = false, pace = 0.85): Walker =>
    ({ stops, pace, late: late(), slate, gather: [{ x: stops[0]!.x, z: stops[0]!.z }, ...via.map(([x, z]) => ({ x, z })), { x: to, z: WAIT, face: BACK }] });
  const round = (a: number, b: number, z: number, to: number, slate = true, via: readonly (readonly [number, number])[] = [], face = BACK) =>
    person([at((a + b) / 2, z + 0.35, 5, face), read(a, z, 13, face), look((a + b) / 2, z + 0.1, 8, face - 0.2), point(b, z, 9, face + 0.1)], to, via, slate);
  const carry = ([a, b]: readonly [{ x: number; z: number }, { x: number; z: number }], to: number) => {
    const mid = (a.x + b.x) / 2, rest = at(mid, a.z + 1.95, 5), hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.5, a.z + 1.4, 0, BACK, { carry: true });
    return person([rest, ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.2, a.z + 1.75, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], to, [], false, 0.95);
  };
  const keys = (x: number, z: number, to: number) => { const front = z + DESK.depth / 2 + 0.03, off = front + 1.3; return person([at(x, off, 6), ...flat(x - 0.35, front, 21, DESK.top), read(x + 0.1, off - 0.15, 8), ...flat(x + 0.4, front, 17, DESK.top)], to); };

  const desk = CONSOLE.z + CONSOLE.front, table = TRESTLE.z + TRESTLE.depth / 2, winch = WINCH.z + WINCH.depth / 2, bench = BENCH.z + BENCH.depth / 2;
  const operator: Walker = { ...person([at(CONSOLE.x + 0.1, -4.6, 5), ...flat(CONSOLE.x - 0.4, desk, 22, CONSOLE.top), at(CONSOLE.x + 0.1, -4.7, 6, BACK - 0.6), ...flat(CONSOLE.x + 0.45, desk, 17, CONSOLE.top)], 10.4), late: 0 };
  const fitter = person([at(TRESTLE.x, -4, 5), ...flat(TRESTLE.x - 0.45, table, 19, TRESTLE.top, true), look(TRESTLE.x, -4.15, 6), ...flat(TRESTLE.x + 0.4, table, 23, TRESTLE.top, true)], 3.9);
  /** On a gallery of the tower. */
  const up = (floor: 0 | 1, stops: Stop[], to: { x: number; z: number }): Walker => { const y = GALLERY.floors[floor]; return { stops: stops.map((s) => ({ ...s, y })), pace: 0.7, late: late(), slate: true, gather: [{ x: stops[0]!.x, z: stops[0]!.z, y }, { ...to, y, face: RIGHT }] }; };
  // The pilot who signs the start looks at the probe from the first gallery, somebody else at the crane from the second.
  const signer = up(0, [read(13.75, -5.7, 15, RIGHT), look(13.9, -6.2, 9, RIGHT + 0.15), point(13.85, -5.85, 8, RIGHT + 0.2)], { x: 13.6, z: -5.8 });
  const watcher = up(1, [look(13.9, -5.8, 12, RIGHT), read(13.5, -5.75, 14, RIGHT - 0.5), point(13.9, -6.2, 8, RIGHT + 0.1)], { x: 13.6, z: -5.9 });
  const maker = person(making ? [read(BENCH.x - 0.4, bench + 0.8, 17), look(BENCH.x + 0.6, bench + 0.75, 14, BACK + 0.1)] : [at(BENCH.x, bench + 1.4, 6), read(BENCH.x - 0.5, bench + 0.95, 14), look(BENCH.x + 0.6, bench + 1, 11)], 6.6, [[6.8, -3.3]], true);
  if (making) delete maker.gather;
  const storekeeper = person([at(38.1, -7.65, 5), read(36.6, -7.8, 14), point(37.3, -7.75, 7), read(38.4, -7.8, 12)], 38.8, [[38.7, -7.4], [38.7, -4.4]], true);
  const winchman = person([at(WINCH.x, -5.25, 5), ...flat(WINCH.x, winch, 25, WINCH.top), look(WINCH.x - 0.1, -5.3, 8, BACK - 0.5), ...flat(WINCH.x, winch, 18, WINCH.top)], 13.7);
  winchman.gather = [{ x: WINCH.x, z: -5.25 }, { x: 13.4, z: -5.3, face: RIGHT }];
  // From one house to the other, before the pad, with their notes: a look at each end, under a roof.
  const [near, far, cross] = [12.15, 27.55, -4.3], inspector = person([read(near, -3.2, 14, RIGHT), at(13.2, cross), at(26.6, cross), read(far, -3.2, 16, LEFT), at(26.6, cross), at(13.2, cross)], 12.15, [], true, 0.95);
  const talk = roll() * 6, speaker = (x: number, z: number, face: number, side: 0 | 1, to: number): Walker => ({ stops: [at(x, z, 1e5, face, { deed: 'stand' })], talk: { seed: talk, side }, gather: [{ x, z }, { x: to, z: WAIT, face: BACK }] });

  const walkers: Walker[] = [
    operator, fitter, signer, carry(STANDS, 37.5), ...(making ? [maker] : []), storekeeper, round(28.5, 29.7, -8.55, 28.9, true, [[28.7, -7.6], [28.7, -4]]), winchman, ...(making ? [] : [maker]),
    inspector, watcher, speaker(29.85, -4.6, RIGHT, 0, 30), speaker(30.9, -4.6, LEFT, 1, 31.1),
  ];
  if (n > 1) walkers.push(
    keys(OPTICS.desk.x, OPTICS.desk.z, 42), round(43.5, 44.4, OPTICS.z + 1.75, 43.4, false, [[43.2, -6.6], [43.15, -4.6]]), carry(OPTICS.stands, 45.6),
    round(47.8, 48.7, OPTICS.z + 1.75, 47.2, true, [[47.85, -5], [47.75, -4.2]]), round(39.7, 40.7, -3.9, 40.85), round(48.6, 49.2, -3.7, 48.5),
  );
  if (n > 2) walkers.push(
    keys(COUPLING.desk.x, COUPLING.desk.z, 52), round(54.7, 55.8, COUPLING.z + 1.75, 55.45, false), round(56.8, 57.7, COUPLING.z + 1.8, 56.5, true, [[57, -5]]),
    round(57.7, 58.8, -3.9, 57.9), { ...speaker(53.35, -4.4, RIGHT, 0, 53.1), talk: { seed: talk + 2, side: 0 } }, { ...speaker(54.4, -4.4, LEFT, 1, 54.25), talk: { seed: talk + 2, side: 1 } },
  );
  return { drivers: [], walkers, apart: true, floors: [0, ...GALLERY.floors] };
}
