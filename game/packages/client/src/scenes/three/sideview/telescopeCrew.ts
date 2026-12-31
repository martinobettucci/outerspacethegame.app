/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.224, 14.237 | docs/ANIMATION.md §§26, 33 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 | docs/MOVEMENTS.md §19 */
import type { TelescopeFacts } from '../../../interior/telescope';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import {
  ARCHIVE, BENCH_X, COMPARE, LANDING, LIGHT_TABLE, PHASE, PLOT, POINTING, STAIRS, stands, WEATHER,
} from './telescopePlan';
import type { Shift, Walker } from './traffic';
import { CONSOLE } from './workshopPlan';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;
/** Two whole turns of the wheel, with the time to take it and to leave it. */
const TURNING = 9.8;

/** Everybody on duty, the most useful first. Each one keeps to a place or a stretch of their own:
 * nobody crosses anybody, and everybody works under a roof. In the open there are only the stairs,
 * between their two rails, and the landing, which is always under the bowl. */
export function telescopeShift(level: number, seed: string, { bench }: Pick<TelescopeFacts, 'bench'>): Shift {
  const n = levelOf(level), roll = dice(seed + '|telescope'), late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  /** Both hands on the keys of a desk that faces the person. */
  const keys = (x: number, z: number, face: number, rest: number, high: number, reach = 0.5): Stop[] => facing({ x, z, deed: 'work', face, rest, exact: true, touch: { y: high, z: reach, wide: 0.19, flat: true } });
  const walk = (a: number, b: number, z: number, face: number, slate = false): Walker =>
    ({ stops: [read((a + b) / 2, z, 9, face), look(a, z + 0.1, 11, face + 0.2), read(b, z, 13, face - 0.2)], pace: 0.8, late: late(), slate });

  // The pointing desk: they work the keys, then follow the dish with their eyes.
  const px = POINTING.x - POINTING.stands, pointer: Walker = { stops: [...keys(px, POINTING.z - 0.3, RIGHT, 24, POINTING.top), look(px - 0.7, POINTING.z, 7, RIGHT), ...keys(px, POINTING.z + 0.3, RIGHT, 17, POINTING.top), read(px - 0.75, POINTING.z - 0.2, 6, RIGHT - 0.3)], pace: 0.7, late: late() };
  // On each side of the table: hands on the narrow desk, a look over the whole disc, a note.
  const plotter = (desk: number, face: number, away: number): Walker => {
    const x = desk + away * PLOT.stands;
    return { stops: [...keys(x, PLOT.z, face, 19, PLOT.top), at(x + away * 0.55, PLOT.z + 0.25, 8, face + away * -0.45, { deed: 'signal' }), read(x + away * 0.6, PLOT.z, 10, face)], pace: 0.7, late: late() };
  };
  // Up to the landing, two turns of the hand drive, a look at the dish over their head, and down again.
  const low: Stop = { x: STAIRS.x, z: STAIRS.z, y: 0, pace: 0.6 }, high: Stop = { x: LANDING.to, z: STAIRS.z, y: LANDING.y, pace: 0.6 }, foot = at(STAIRS.x + 0.8, STAIRS.z, 0, BACK, { pace: 0.6 });
  const drive = (): Stop[] => facing({ ...LANDING.post, deed: 'valve', rest: TURNING, exact: true, uses: 'drive' });
  // When the room opens they still read at the foot of the stairs: nobody starts in the middle of a step.
  const climber: Walker = { stops: [read(STAIRS.x + 1.5, STAIRS.z, 16, LEFT), foot, low, { ...high, pace: 0.7 }, ...drive(), { x: LANDING.post.x + 0.2, z: STAIRS.z, y: LANDING.y, deed: 'stand', rest: 7, face: LEFT }, ...drive(), high, { ...low, pace: 0.7 }], pace: 0.75, late: roll() * 14, stairs: STAIRS };
  const edge = CONSOLE.z + CONSOLE.front + 0.36, front = 0.5;
  const maker: Walker = { stops: bench?.making ? [at(BENCH_X, -4.8, 6), ...keys(BENCH_X - 0.35, edge, BACK, 22, CONSOLE.top, front), read(BENCH_X + 0.2, -5.1, 7), ...keys(BENCH_X + 0.35, edge, BACK, 18, CONSOLE.top, front)] : [read(BENCH_X - 0.4, -5.1, 14), read(BENCH_X + 0.4, -5, 12, BACK + 0.2)], pace: 0.8, late: late() };
  // A plate on the light table, then the shelves where it is kept.
  const { x: lx, z: lz, depth, top } = LIGHT_TABLE, side = lz + depth / 2 + 0.36, plates: Walker = { stops: [...keys(lx - 0.3, side, BACK, 21, top + 0.03, 0.5), read(lx + 0.1, side + 0.75, 8), ...keys(lx + 0.3, side, BACK, 16, top + 0.03, 0.5)], pace: 0.7, late: late() };
  // One case of plates, from one stand to the other and back.
  const [a, b] = stands, mid = (a.x + b.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.3, -9.95, 0, BACK, { carry: true });
  const porter: Walker = { stops: [at(mid, -9.6, 6), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -9.65, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.8, late: late() };

  const team: Walker[] = [
    pointer, plotter(PLOT.left, RIGHT, -1), climber, maker, plotter(PLOT.right, LEFT, 1), plates, porter,
    walk(10.9, 11.9, -2.9, RIGHT + 0.3, true), walk(3, 4.1, -3, BACK - 0.5), walk(1.1, 1.7, -8.6, 0), walk(ARCHIVE.from + 0.3, ARCHIVE.to - 0.7, -11.1, BACK, true), walk(34.6, 35.5, -4.2, BACK),
  ];
  if (n > 1) {
    const x = COMPARE.x + COMPARE.stands, wz = WEATHER.z + WEATHER.depth / 2 + 0.34;
    team.push(
      { stops: [...keys(x, COMPARE.z, LEFT, 23, COMPARE.top), look(x + 0.65, COMPARE.z + 0.1, 8, LEFT)], pace: 0.7, late: late() },
      { stops: [...keys(WEATHER.x - 0.3, wz, BACK, 20, WEATHER.top, 0.44), read(WEATHER.x + 0.1, wz + 0.8, 9), ...keys(WEATHER.x + 0.3, wz, BACK, 15, WEATHER.top, 0.44)], pace: 0.7, late: late() },
      walk(27, 27.9, -5.2, LEFT, true), walk(37.7, 38.4, -5, BACK, true), walk(9.6, 11.2, -11.6, 0), walk(33.2, 33.9, -11.3, BACK, true),
    );
  }
  if (n > 2) {
    const pz = PHASE.desk + PHASE.depth / 2 + 0.34;
    team.push(
      { stops: [...keys(PHASE.x, pz, BACK, 22, PHASE.top, PHASE.depth / 2 + 0.34), read(PHASE.x + 0.1, pz + 0.75, 10)], pace: 0.7, late: late() },
      walk(39.7, 41.5, -11.4, BACK, true), walk(39.6, 40.5, -4.2, RIGHT, true), walk(41, 41.6, -2.9, BACK), walk(6.2, 8.2, -11.7, 0), walk(6.7, 8, -2.8, BACK + 0.4, true),
    );
  }
  // Their work does not depend on a line: they stay at it.
  return { drivers: [], walkers: team, apart: true, floors: [0, LANDING.y] };
}
