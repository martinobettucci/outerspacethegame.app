/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 | docs/ANIMATION.md §18 */
/** Who works in a research center: scientists and engineers who read, compare, fetch and discuss.
 * Everybody has a way of their own, clear of the lens, of the drawers and of all the others. */
import type { People } from '@atg/shared';
import { crewShown } from '../../../interior/roomPlan';
import { faces } from './crew';
import { feetOf } from './homesPlan';
import { tallOf, type Role } from './people';
import { BENCH, CENTER, COLD, COMPARE, DRAWING, DUTY, INDEX, POLISH, SAMPLES, SEAT, STANDS, TOWER } from './researchPlan';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2, RIGHT = Math.PI / 2;

/** The most useful first: a short crew keeps the table, the talk over the drawing and the bench. */
function staff(level: number, seed: string, busy: boolean, roles: readonly Role[]): Walker[] {
  const n = levelOf(level), roll = dice(seed + '|research'), late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' });
  const look = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'stand' });
  /** Both hands flat on a top in front of the person. `quiet`: it has no keys. */
  const hands = (x: number, z: number, rest: number, high: number, reach: number, quiet = false): Stop[] =>
    facing({ x, z, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: reach, wide: 0.19, flat: true, ...(quiet && { quiet }) } });
  const walk = (a: number, b: number, z: number, face: number, slate = false): Walker =>
    ({ stops: [read((a + b) / 2, z, 9, face), look(a, z + 0.1, 11, face + 0.2), read(b, z, 13, face - 0.2)], pace: 0.75, late: late(), slate });
  /** One of two who talk over the sheet: they stay on their side of the table. */
  const talker = (side: -1 | 1, word: number): Walker => ({ stops: [at(DRAWING.x + side * (DRAWING.width / 2 + 0.46), DRAWING.z, 1e5, side < 0 ? RIGHT : LEFT, { deed: 'stand' })], talk: { seed: word, side: side < 0 ? 0 : 1 } });
  /** One who reads on a seat, with the slate on their knees. */
  const reader = (i: number, role: Role | undefined): Walker => ({
    stops: [{ ...feetOf({ x: SEAT.x[i]!, z: SEAT.z, face: 0, floor: 0, kind: 'chair' }, role ? tallOf(role) : 1), y: 0, face: 0, deed: 'sit', rest: 60, exact: true, seat: { y: SEAT.height, stays: true } }], slate: true,
  });
  const index = INDEX.z + INDEX.depth / 2 + STANDS, front = BENCH.z + BENCH.depth / 2, polish = POLISH.z + POLISH.depth / 2 + STANDS;
  // One case of samples, from one stand to the other and back.
  const [a, b] = SAMPLES, mid = (a.x + b.x) / 2, aisle = a.z + 1.45, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), by = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.3, aisle, 0, BACK, { carry: true });
  const word = roll() * 6;

  const team: Walker[] = [
    { stops: [...hands(CENTER.x - 0.22, index, 23, INDEX.top, 0.5), read(CENTER.x + 0.2, index + 0.8, 9), ...hands(CENTER.x + 0.22, index, 17, INDEX.top, 0.5)], pace: 0.7, late: late() },
    talker(-1, word), talker(1, word),
    // Whoever follows the lens keeps the width of the table between them.
    { stops: [read(CENTER.x + 2.75, CENTER.z - 0.5, 19, LEFT), look(CENTER.x + 2.75, CENTER.z - 1.3, 14, LEFT - 0.2)], pace: 0.7, late: late(), slate: true },
    { stops: busy ? [look(BENCH.x - 0.5, front + 0.7, 14), read(BENCH.x + 0.5, front + 0.75, 17)] : [read(BENCH.x - 1.1, front + 1.3, 15), look(BENCH.x + 1.1, front + 1.3, 12)], pace: 0.7, late: late(), slate: true },
    { stops: [at(mid, aisle + 0.35, 5), ...hold(a, 'lift'), by(a), by(b), ...hold(b, 'drop'), read(mid + 0.1, aisle + 0.3, 13), ...hold(b, 'lift'), by(b), by(a), ...hold(a, 'drop')], pace: 0.8, late: late() },
    reader(0, roles[6]),
    // A cloth on a lens, then a look through it against the window.
    { stops: [...hands(POLISH.x - 0.3, polish, 24, POLISH.top + 0.06, 0.52, true), look(POLISH.x, polish + 0.75, 7, BACK + 0.2), ...hands(POLISH.x + 0.3, polish, 19, POLISH.top + 0.06, 0.52, true)], pace: 0.7, late: late() },
    // Along the drawers of the wall, on both sides of the table.
    walk(4.9, 6.9, -12, BACK, true), walk(23.2, 25.4, -12, BACK, true),
    reader(1, roles[10]),
    walk(DUTY.x + 0.4, DUTY.x + 1.6, -4.2, BACK, true),
  ];
  if (n > 1) {
    const [t1, t2] = TOWER.x, [c1, c2] = COLD.x, cold = COLD.z + COLD.radius + 1.05, tower = TOWER.z + TOWER.depth / 2 + 1.5;
    team.push(
      // The drawer comes out between them: each one stands beside its way.
      { stops: [read(t1 - 1.15, tower - 0.1, 17, BACK - 0.5), look(t1 - 1.2, tower + 0.6, 9, BACK - 0.4)], pace: 0.7, late: late(), slate: true },
      { stops: [read(c1 - 0.3, cold, 15), look(c1 + 0.4, cold + 0.1, 12, BACK - 0.1)], pace: 0.7, late: late(), slate: true },
      { stops: [read(c2 + 0.3, cold, 12), look(c2 - 0.4, cold + 0.1, 16, BACK + 0.1)], pace: 0.7, late: late(), slate: true },
      { stops: [read(t2 + 1.15, tower - 0.1, 14, BACK + 0.5), look(t2 + 1.2, tower + 0.6, 11, BACK + 0.4)], pace: 0.7, late: late() },
      walk(31.4, 33, -4, BACK, true), walk(37.6, 39.4, -4.2, BACK),
    );
  }
  if (n > 2) {
    const desk = COMPARE.z + COMPARE.depth / 2 + STANDS;
    team.push(
      { stops: [...hands(COMPARE.x - 0.75, desk, 26, COMPARE.top, 0.5), look(COMPARE.x - 0.7, desk + 0.8, 8)], pace: 0.7, late: late() },
      { stops: [...hands(COMPARE.x + 0.75, desk, 21, COMPARE.top, 0.5), read(COMPARE.x + 0.7, desk + 0.8, 10)], pace: 0.7, late: late() },
      walk(45.6, 47.4, -11.2, BACK, true), walk(51.8, 53.6, -11.2, BACK), walk(44.6, 46, -4.1, BACK, true), walk(46.6, 47.4, -7.6, RIGHT, true),
    );
  }
  return team;
}

export interface ResearchTeam { shift: Shift; roles: Role[]; hands: number }
export function researchTeam(level: number, seed: string, busy: boolean, crew: number, folk: readonly [number, number, number]): ResearchTeam {
  const shown = crew ? crewShown(crew, levelOf(level)) : 0, who = shown ? faces(folk) : [], roll = dice(seed + '|duty');
  const roles: Role[] = Array.from({ length: shown }, (_, i) => ({ people: who[i % who.length] ?? ('human' as People), age: 'actives', dress: i % 4 === 1 ? 'trade' : 'apron', seed: Math.floor(roll() * 12) }));
  const walkers = shown ? staff(level, seed, busy, roles).slice(0, shown) : [];
  return { shift: { drivers: [], walkers, apart: true }, roles, hands: walkers.length };
}
