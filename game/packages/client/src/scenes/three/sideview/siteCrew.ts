/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/ANIMATION.md §34 */
/** Who works on a site. Each one keeps to their own stretch, so nobody ever has to pass anybody.
 * When the works stop, everybody ends the gesture in hand, steps aside and turns to the duty lamp. */
import type { SiteStage } from '../../../interior/site';
import { dice, facing, type Stop } from './rounds';
import { LIFT_HEIGHT, YARD, type Block, type BlockKind, type SitePlan } from './sitePlan';
import { bayOf, pitFloor, placeOfLoad, RAIL, spots, TABLE_TOP } from './siteYard';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Shift, Walker } from './traffic';

const BACK = Math.PI, LEFT = -Math.PI / 2;
/** Three whole heaves of a wheel, with the time to take it and to leave it. */
const TURNING = 13;
export type Job = BlockKind | 'F';
interface Hand { job: Job; block?: Block; walker: Walker }
export interface SiteShift { shift: Shift; /** What each of them does, in the order in which they are hired. */ jobs: Job[]; wheels: { name: string; post: Post }[]; rakes: { name: string; post: Post }[]; torches: { x: number; y: number; z: number; by: number }[] }

export function siteShift(plan: SitePlan, stage: SiteStage, seed: string): SiteShift {
  const roll = dice(seed + '|site|' + stage), late = () => roll() * 45, hands: Hand[] = [], wheels: SiteShift['wheels'] = [], rakes: SiteShift['rakes'] = [], floors = new Set([0]);
  const lampAt = spots.duty(plan.blocks.find((b) => b.kind === 'H')!), toLamp = (x: number, z: number) => Math.atan2(lampAt.x - x, lampAt.z + 0.9 - z);
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK, y?: number) => at(x, z, rest, face, { deed: 'read', ...(y !== undefined && { y }) });
  const flat = (x: number, z: number, face: number, rest: number, high: number, y?: number): Stop[] => facing({ x, z, ...(y !== undefined && { y }), deed: 'work', face, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.19, flat: true, quiet: true } });
  /** The first stop is where the hands are free. From there they go to the place where they wait. */
  const add = (job: Job, stops: Stop[], wait: { x: number; z: number }, more: Partial<Walker> = {}, block?: Block) => {
    const first = stops[0]!, y = first.y;
    if (y) floors.add(y);
    hands.push({ job, block, walker: { stops, pace: 0.8, late: late(), ...more, gather: [{ x: first.x, z: first.z, ...(y !== undefined && { y }) }, { ...wait, ...(y !== undefined && { y }), rest: 1e5, face: toLamp(wait.x, wait.z) }] } });
  };
  for (const [n, b] of plan.blocks.entries()) {
    if (b.kind === 'H') add('H', [read(b.from + 1, -1.3, 13, BACK + 0.3), at(b.from + 2.5, -1.5, 8, BACK, { deed: 'signal' }), read(b.from + 1.8, -1.2, 11, 0.4)], { x: b.from + 2.7, z: -1.15 }, { slate: true }, b);
    if (b.kind === 'G') {
      const [first] = placeOfLoad(b, 0, 0), [last] = placeOfLoad(b, plan.goods - 1, 3), z = -1.75;
      add('G', [read(first, z, 12), read((first + last) / 2, z, 10), read(last - 0.2, z, 13), at((first + last) / 2 + 0.6, z + 0.2, 5, BACK, { deed: 'signal' })], { x: first + 0.5, z: -1.1 }, { slate: true }, b);
    }
    if (b.kind === 'S') {
      const { x, z } = spots.survey(b);
      add('S', [read(b.from + 1.9, -1.35, 8, BACK), ...facing({ x, z: z + 0.44, deed: 'work', face: BACK, rest: 17, exact: true, touch: { y: 1.31, z: 0.42, wide: 0.115 } }), at(b.from + 1.7, -1.3, 6, BACK - 0.3, { deed: 'signal' })], { x: b.from + 0.8, z: -1.1 }, {}, b);
    }
    if (b.kind === 'T') {
      const { x, z, wide, deep } = spots.table(b), edge = z + deep / 2 + 0.36;
      add('T', [read(x + 0.3, -1.4, 7), ...flat(x - 0.45, edge, BACK, 19, TABLE_TOP), at(x, -1.35, 6, BACK, { deed: 'signal' }), ...flat(x + 0.35, edge, BACK, 14, TABLE_TOP)], { x: x - 0.4, z: -1.1 }, {}, b);
      add('T', [read(x + wide / 2 + 0.72, z + 0.1, 11, LEFT), ...flat(x + wide / 2 + 0.36, z - 0.02, LEFT, 21, TABLE_TOP)], { x: x + wide / 2 + 0.7, z: z + 0.9 }, {}, b);
    }
    if (b.kind === 'W') {
      const { x, z } = spots.weld(b);
      // Whoever kneels at the torch stays there: only the flame goes out.
      hands.push({ job: 'W', block: b, walker: { stops: [{ x, z, deed: 'weld', face: BACK, rest: 1e5, exact: true }] } });
    }
    if (b.kind === 'U') {
      const post = { ...spots.pump(b), face: BACK };
      wheels.push({ name: 'pump-' + n, post });
      add('U', [read(b.from + 2.3, -1.5, 9, BACK), ...facing({ ...post, deed: 'valve', rest: TURNING, exact: true, uses: 'pump-' + n }), at(b.from + 2.1, -1.35, 5, BACK, { deed: 'stand' }), ...facing({ ...post, deed: 'valve', rest: TURNING - 3.2, exact: true, uses: 'pump-' + n })], { x: b.from + 1.7, z: -1.05 }, {}, b);
    }
    if (b.kind === 'C') {
      const [p, q] = spots.stands(b), mid = (p.x + q.x) / 2, hold = (s: { x: number; z: number }, deed: 'lift' | 'drop') => take(s.x, 0, s.z, BACK, deed), aisle = (s: { x: number }) => at(s.x + Math.sign(mid - s.x) * 0.4, -1.75, 0, BACK, { carry: true });
      add('C', [at(mid, -1.45, 6, BACK), ...hold(p, 'lift'), aisle(p), aisle(q), ...hold(q, 'drop'), read(mid + 0.1, -1.5, 9), ...hold(q, 'lift'), aisle(q), aisle(p), ...hold(p, 'drop')], { x: mid + 0.4, z: -1.05 }, {}, b);
    }
    if (b.kind === 'D') {
      // In front of the machine, out of the circle of its arm.
      const x = b.from + 2.9;
      if (stage === 'grounds') add('D', [read(x, -0.75, 16, BACK - 0.5), at(x + 0.5, -0.8, 5, BACK - 0.3, { deed: 'signal' }), read(x - 0.4, -0.75, 12, BACK - 0.6)], { x: x + 0.2, z: -0.7 }, { slate: true }, b);
      // The other one counts what falls on the heap.
      if (stage === 'grounds') add('D', [read(b.from + 0.75, -0.7, 14, BACK - 0.2), at(b.from + 1.1, -0.65, 6, BACK, { deed: 'signal' }), read(b.from + 0.6, -0.75, 10, BACK)], { x: b.from + 0.8, z: -0.6 }, {}, b);
      else add('D', [read(x, -1.35, 13, BACK - 0.3), at(x + 1.3, -1.4, 7, BACK, { deed: 'signal' }), read(x + 2.2, -1.35, 11)], { x: x + 0.7, z: -1.1 }, { slate: true }, b);
    }
    if (b.kind === 'P') {
      const y = pitFloor(b), sea = b.pit === 'sea', bench = spots.bench(b), pour = spots.pour(b), front = sea ? -1.05 : bench.z + bench.deep / 2 + 0.36 - 0.1;
      const one = (x: number, z: number, rest: number, deed: Stop['deed'], face = BACK): Stop => ({ x, z, y, rest, deed, face });
      if (stage === 'grounds' && !sea) {
        const post = { x: pour.x, y, z: pour.z, face: BACK }, name = 'rake-' + n;
        rakes.push({ name, post });
        add('P', [one(pour.x + 0.6, -0.6, 7, 'stand'), ...facing({ ...post, deed: 'rake', rest: 21, exact: true, uses: name }, false, 0.2), one(pour.x + 0.55, -0.65, 5, 'signal')], { x: pour.x + 0.8, z: -0.65 }, {}, b);
      } else add('P', [one(b.from + 1.1, sea ? -0.9 : -1.5, 9, 'read'), one(b.from + 1.9, sea ? -1 : -1.6, 7, 'signal'), one(b.from + 1.4, sea ? -0.8 : -1.3, 11, 'read')], { x: b.from + 1.5, z: sea ? -0.7 : -0.9 }, { slate: true }, b);
      if (sea) add('P', [one(b.to - 1.6, -0.9, 9, 'read'), one(b.to - 1, -0.95, 8, 'signal')], { x: b.to - 1.4, z: -0.7 }, {}, b);
      else add('P', [one(bench.x + 0.2, -0.75, 6, 'stand'), ...flat(bench.x - 0.2, front, BACK, 22, TABLE_TOP, y), one(bench.x, -0.8, 7, 'read')], { x: bench.x - 0.3, z: -0.65 }, {}, b);
      floors.add(y);
    }
  }
  // On the scaffolds, each on a floor of their own.
  if (stage !== 'grounds') {
    const z = YARD.scaffold.back + 0.5;
    for (const [i, d] of plan.scaffolds.entries()) for (const level of d.levels > 1 ? [d.levels - (i % 2), Math.max(1, d.levels - (i % 2) - 2)].filter((l, j, all) => all.indexOf(l) === j) : [1]) {
      const { n, pitch } = bayOf(d.to - d.from), y = level * LIFT_HEIGHT, x = (k: number) => d.from + (Math.min(n - 1, k) + 0.5) * pitch, front = YARD.scaffold.front - 0.48, stop = (k: number, rest: number, deed: Stop['deed']): Stop => ({ x: x(k), z: front, y, rest, deed, face: BACK });
      add('F', [stop(0, 6, 'stand'), ...flat(x(0), z, BACK, 20, RAIL, y), stop(1, 8, 'read'), ...flat(x(n - 1), z, BACK, 17, RAIL, y)], { x: x(0) + 0.3, z: front }, { pace: 0.65 });
    }
  }
  const order = plan.look.crew.includes('G') ? plan.look.crew : plan.look.crew + 'G', team: Hand[] = [], left = [...hands];
  while (left.length) {
    // One of each job first, then the second ones: a small crew does something everywhere.
    for (const job of order) { const i = left.findIndex((h) => h.job === job); if (i >= 0) team.push(...left.splice(i, 1)); }
    const first = left.findIndex((h) => !order.includes(h.job));
    if (first >= 0) team.push(...left.splice(first, 1));
  }
  const torches = team.flatMap((h, by) => { const s = h.walker.stops[0]!; return h.job === 'W' ? [{ x: s.x, y: 0, z: s.z, by }] : []; });
  return { shift: { drivers: [], walkers: team.map((h) => h.walker), apart: true, floors: [...floors] }, jobs: team.map((h) => h.job), wheels, rakes, torches };
}

