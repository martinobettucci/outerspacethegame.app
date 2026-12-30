/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import type { People } from '@atg/shared';
import { crewShown } from '../../../interior/roomPlan';
import { faces } from './crew';
import { BENCH, CHART, DESK, desksAt, DUTY, FEED, RAIL, TABLE, TIMING } from './obsPlan';
import type { Role } from './people';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;

/** Everybody on duty, the most useful first. Each one keeps to a place or a stretch of their own, clear of the
 * sight and of its pier. `alert`: a battle over this world. Whoever was on a round then stands at a post. */
function staff(level: number, seed: string, alert: boolean, busy: boolean): Walker[] {
  const n = levelOf(level), roll = dice(seed + '|obs'), late = () => roll() * 40, X = desksAt(n);
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  /** Both hands flat on a top that faces the person: they work its keys. */
  const keys = (x: number, z: number, face: number, rest: number, high: number): Stop[] => facing({ x, z, deed: 'work', face, rest, exact: true, touch: { y: high, z: RAIL.stands, wide: 0.19, flat: true } });
  /** A round between two places. In a battle they stand where it is most use, and look there. */
  const walk = (a: number, b: number, z: number, face: number, slate = false, post = (a + b) / 2, to = face): Walker => (alert
    ? { stops: [slate ? read(post, z, 1e5, to) : look(post, z, 1e5, to)], slate }
    : { stops: [read((a + b) / 2, z, 9, face), look(a, z + 0.1, 11, face + 0.2), read(b, z, 13, face - 0.2)], pace: 0.8, late: late(), slate });
  /** One who follows the bearings on a side of the table. */
  const plotter = (s: -1 | 1): Walker => {
    const x = TABLE.x + s * (RAIL.dx + RAIL.stands), face = s < 0 ? RIGHT : LEFT;
    return { stops: [...keys(x, TABLE.z + 0.1, face, alert ? 60 : 24 + s * 3, RAIL.top), ...(alert ? [] : [look(x + s * 0.42, TABLE.z + 0.55, 8, face)])], pace: 0.7, late: late() };
  };
  /** One at a desk. In a battle they stay at it. */
  const desk = (x: number, z: number, top: number = DESK.top): Walker => {
    const front = z + DESK.depth / 2 + 0.03, near = front + 0.36;
    return { stops: [...keys(x, near, BACK, alert ? 70 : 27, top), ...(alert ? [] : [read(x + 0.3, near + 0.62, 9)])], pace: 0.7, late: late() };
  };
  /** One who speaks with a garrison. Nobody answers in the room: the other side is on the line. */
  const talker = (x: number, z: number): Walker => ({ stops: [at(x, z, 1e5, BACK + 0.25, { deed: 'stand' })], talk: { seed: roll() * 6, side: 0 } });
  const front = BENCH.z + BENCH.depth / 2;

  const team: Walker[] = [
    plotter(-1), desk(X[0]!, DESK.z), plotter(1), talker(X[1]! + 0.35, DESK.z + 1.35),
    // The bench works on through a battle: its order runs.
    { stops: busy ? [look(BENCH.x - 0.5, front + 0.7, 14, BACK), read(BENCH.x + 0.5, front + 0.75, 17, BACK)] : [read(BENCH.x - 1.1, front + 1.3, 15, BACK), look(BENCH.x + 1.1, front + 1.3, 12, BACK)], pace: 0.7, late: late(), slate: true },
    // Two check the sight from the edge of its circle.
    walk(16.7, 18.3, -9.6, LEFT, true, 16.9), walk(10.1, 11.2, -9.9, RIGHT, true, 11.2),
    walk(CHART.x - 1.5, CHART.x + 0.4, CHART.z + 1.2, BACK), walk(DUTY.x + 0.5, DUTY.x + 1.9, -4.2, BACK, true, DUTY.x + 1.9, RIGHT),
    walk(17.6, 19.6, -2.5, BACK, false, 17.7, LEFT - 0.5), walk(27.6, 29.2, -11.9, BACK, true), walk(21.3, 23.4, -4, BACK, true, 21.5, LEFT - 0.2),
  ];
  if (n > 1) team.push(
    desk(X[2]!, DESK.z), desk(X[3]!, DESK.z), walk(FEED.x - 0.8, FEED.x + 0.5, FEED.z + 2.4, BACK, true), walk(33, 35.5, -12.2, 0),
    walk(12.6, 14.8, -12.4, 0.2, false, 13), walk(33.4, 35.8, -3.8, BACK, true, 33.6),
  );
  if (n > 2) team.push(
    desk(TIMING.desk.x[0], TIMING.desk.z), desk(TIMING.desk.x[1], TIMING.desk.z), walk(TIMING.x[0] - 0.7, TIMING.x[0] + 0.7, -12.2, 0, true), walk(TIMING.x[2] - 0.7, TIMING.x[2] + 0.7, -12.2, 0),
    walk(41.9, 43.6, -3.5, BACK), walk(47.2, 49, -3.4, BACK, true),
  );
  return team;
}

export interface ObsTeam { shift: Shift; roles: Role[]; hands: number }
/** The crew of the station: those who plot, speak and check wear the coat of the scientists, every third one the jacket of the pilots. */
export function obsTeam(level: number, seed: string, { alert, busy }: { alert: boolean; busy: boolean }, crew: number, folk: readonly [number, number, number]): ObsTeam {
  const shown = crew ? crewShown(crew, levelOf(level)) : 0, who = shown ? faces(folk) : [], roll = dice(seed + '|duty');
  const roles: Role[] = Array.from({ length: shown }, (_, i) => ({ people: who[i % who.length] ?? ('human' as People), age: 'actives', dress: i % 3 === 1 ? 'trade' : 'apron', seed: Math.floor(roll() * 12) }));
  const walkers = shown ? staff(level, seed, alert, busy).slice(0, shown) : [];
  return { shift: { drivers: [], walkers, apart: true }, roles, hands: walkers.length };
}
