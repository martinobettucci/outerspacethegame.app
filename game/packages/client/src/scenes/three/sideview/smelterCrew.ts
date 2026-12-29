/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 */
import type { SmelterJob } from '../../../interior/smelter';
import { Way } from './drive';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import {
  bayAt, BENCH, DECK, DESK, DUTY, FEEDS, FURNACE, GATE_WHEEL, HOOD, KNOCK, linesAt, pourWheel, racksAt, STAND_Z, STANDS, TUG,
} from './smelterPlan';
import { take } from './storeCrew';
import type { Post } from './tools';
import type { Driver, Shift, Walker } from './traffic';

const BACK = Math.PI;
/** Lanes that nobody else uses, along the front of the hall. */
export const LANES = { line: -2.2, chief: -1.15 } as const;
export type SmelterTool = { id: string; kind: 'lance' | 'valve'; post: Post; name: string };
export interface SmelterCrew { shift: Shift; tools: SmelterTool[] }

/** Everybody who may serve the smelter, the most useful first. Each one keeps to a stretch of the
 * floor and has their own way to the lamp, so nobody crosses anybody. The first stop of each round is
 * where they leave it from: on the spot, with free hands. While a stock burns, nobody casts. */
export function smelterShift(level: number, seed: string, job: SmelterJob): SmelterCrew {
  const n = levelOf(level), roll = dice(seed + '|smelter|' + (job === 'burn')), tools: SmelterTool[] = [], burns = job === 'burn', B = bayAt(n);
  const late = () => roll() * 40;
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const reads = (x: number, z: number, rest: number, face = BACK): Stop => at(x, z, rest, face, { deed: 'read' });
  /** From the first stop to the place under the lamp, looking at it. */
  const waits = (from: Stop, lamp: { x: number; z: number }, ...way: [number, number][]): Stop[] =>
    [{ x: from.x, z: from.z, y: from.y }, ...way.map(([x, z], i): Stop => ({ x, z, y: from.y, ...(i === way.length - 1 ? { face: Math.atan2(lamp.x - x, lamp.z + 1.4 - z) } : {}) }))];
  const tool = (kind: SmelterTool['kind'], id: string, name: string, post: Post, deed: Stop['deed'], rest: number): Stop[] => {
    if (!tools.some((t) => t.id === id)) tools.push({ id, kind, post, name });
    return facing({ ...post, deed, rest, exact: true, uses: id });
  };
  const hands = (x: number, z: number, rest: number, high: number, flat = false): Stop[] => facing({ x, z, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: flat ? 0.5 : 0.33, wide: flat ? 0.19 : 0.14, flat } });
  const { hall } = DUTY;

  // The floor of the furnace.
  const desk = at(DESK.x, -3.95, 5), front = DESK.z + DESK.front + 0.36;
  const control: Walker = { stops: [desk, ...hands(DESK.x - 0.42, front, 21, DESK.top, true), at(DESK.x, -4.05, 6), ...hands(DESK.x + 0.4, front, 17, DESK.top, true)], pace: 0.9, gather: waits(desk, hall, [14.7, -3.1]) };
  const feed = at(9, -4.75, 6, BACK + 0.2), wheel = (rest: number) => tool('valve', 'charge', 'Charge wheel', GATE_WHEEL, 'valve', rest);
  const charger: Walker = { stops: [feed, ...wheel(19), reads(9.9, -4.95, 8, BACK - 0.2), ...wheel(13)], pace: 0.9, late: late(), gather: waits(feed, hall, [10.6, -4.1]) };
  const glass = at(5.6, -4.9, 5), reader: Walker = { stops: [glass, reads(FEEDS[0].x, -5.75, 12), at(5.2, -5.2, 7, BACK - 0.2, { deed: 'signal' }), reads(FEEDS[1].x - 0.4, -5.65, 11)], pace: 0.9, late: late(), slate: true, gather: waits(glass, hall, [8.2, -3.5]) };
  const eye = at(17.9, -5.1, 6, BACK + 0.2), watcher: Walker = { stops: [eye, reads(FURNACE.x + 0.55, -6.6, 14), at(18.2, -5.7, 7, BACK, { deed: 'signal' }), reads(FURNACE.x + 1, -6.7, 11, BACK + 0.35)], pace: 0.9, late: late(), gather: waits(eye, hall, [17.5, -3.9]) };
  const test = at(BENCH.x, -4.05, 6), bench = BENCH.z + 0.76;
  const tester: Walker = { stops: [test, ...hands(BENCH.x - 0.4, bench, 18, BENCH.top, true), ...hands(BENCH.x + 0.42, bench, 15, BENCH.top, true)], pace: 0.9, late: late(), gather: waits(test, hall, [20.8, -3.9]) };
  const far = Math.min(30, B - 2), chiefs = at(14.6, LANES.chief, 6, BACK), chief: Walker = { stops: [chiefs, reads(5, LANES.chief, 9), reads(FURNACE.x + 0.6, LANES.chief, 11), reads(far, LANES.chief, 8), at(20.6, LANES.chief, 6, BACK, { deed: 'signal' })], pace: 1, late: late(), slate: true, gather: waits(chiefs, hall, [15.2, LANES.chief]) };

  // On the deck: one person and one lance, for good.
  const { post } = DECK, step = { x: 22.2, y: DECK.y, z: -9.32 }, high = (x: number, z: number, rest: number, face: number, deed: Stop['deed'] = 'stand'): Stop => ({ x, y: DECK.y, z, rest, face, deed });
  const lance = (rest: number) => tool('lance', 'lance', 'Lance', post, 'hose', rest);
  const tapper = (): Walker => (/* Only while there is metal to tap. */ { stops: [{ ...step, rest: 5, face: -1.4 }, ...lance(24), high(21.5, -9.3, 8, -1.7, 'read'), ...lance(18)], pace: 0.8, late: late(), gather: [step, { x: 21.7, y: DECK.y, z: -9.3, face: 0.2 }] });

  // At the burner.
  const flame = at(12.1, -4.95, 5), burner: Walker = { stops: [flame, reads(BURN_AT, -5.95, 14), at(12.4, -5.2, 6, BACK, { deed: 'signal' }), reads(BURN_AT + 0.55, -5.85, 12, BACK + 0.2)], pace: 0.9, late: late(), gather: waits(flame, hall, [12.6, -3.7]) };

  /** The people of one line. Each has a stretch of it, from its ladle to its knock-out box. */
  const line = (x0: number) => {
    const lamp = { x: x0 + DUTY.line.x, z: DUTY.line.z }, own = (from: Stop, stops: Stop[], to: [number, number], more: Partial<Walker> = {}): Walker => ({ stops: [from, ...stops], pace: 0.9, late: late(), gather: waits(from, lamp, to), ...more });
    const cast = at(x0 + 2.6, -5.35, 5), id = 'pour-' + x0, turnIt = (rest: number) => tool('valve', id, 'Pour wheel', pourWheel(x0), 'valve', rest);
    const caster = own(cast, burns ? [reads(x0 + 2.4, -7.1, 12), at(x0 + 2.9, -5.9, 7), reads(x0 + 2.9, -7, 9, BACK + 0.3)] : [...turnIt(16), reads(x0 + 2.2, -7.1, 7, BACK + 0.2), ...turnIt(13)], [x0 + 2.7, -4.05]);
    const out = at(x0 + 8.5, -5.35, 5), knock = own(out, [...hands(x0 + 8.6, KNOCK.near + 0.4, 14, 1.12), reads(x0 + 8.5, -7.3, 8), ...hands(x0 + 8.6, KNOCK.near + 0.4, 11, 1.12)], [x0 + 8, -4.05]);
    const [a, b] = STANDS.map((s) => x0 + s) as [number, number], load = at((a + b) / 2, -5.05, 5), stand = (x: number, deed: 'lift' | 'drop') => take(x, 0, STAND_Z, BACK, deed), aisle = (x: number, carry: boolean) => at(x, -5.35, 0, BACK, { carry });
    const carrier = burns ? own(load, [reads(a + 0.3, -6.1, 12), at(a + 0.8, -5.5, 7, BACK, { deed: 'signal' }), reads(b, -6, 10)], [x0 + 6.3, -4.15])
      : own(load, [...stand(b, 'lift'), aisle(b - 0.6, true), aisle(a + 0.6, true), ...stand(a, 'drop'), reads((a + b) / 2 - 0.2, -5.4, 11), ...stand(a, 'lift'), aisle(a + 0.6, true), aisle(b - 0.6, true), ...stand(b, 'drop')], [x0 + 6.3, -4.15]);
    const walk = at(x0 + 4.9, LANES.line, 6), round = own(walk, [reads(x0 - 0.6, LANES.line, 9), reads(x0 + 2.9, LANES.line, 8), reads(x0 + 7.9, LANES.line, 10)], [x0 + 5.3, LANES.line], { slate: true });
    const under = at(x0 - 0.5, -4.7, 5), ladle = own(under, [reads(x0 - 0.7, -7.1, 12), at(x0 + 0.1, -6.2, 7, BACK, { deed: 'signal' }), reads(x0 + 0.3, -7, 10, BACK + 0.3)], [x0 + 0.7, -4.1], { slate: true });
    const cool = at(x0 + 4.75, -4.6, 5), hood = own(cool, [...hands(x0 + 4.75, -10 + HOOD.half + 0.4, 12, 1.12), reads(x0 + 4.7, -7.6, 8), ...hands(x0 + 4.75, -10 + HOOD.half + 0.4, 10, 1.12)], [x0 + 4.4, -3.75]);
    return { caster, knock, carrier, round, ladle, hood };
  };
  const [first, ...more] = linesAt(n).map(line), racks = racksAt(n), [r0, r1] = [racks[0]!.x, racks[1]!.x];
  const stock = at(B + 1.6, -4.85, 5), counter: Walker = { stops: [stock, reads(r0 + 0.1, -5.7, 12), at(B + 4.4, -5.2, 7, BACK, { deed: 'signal' }), reads(r1, -5.7, 12)], pace: 0.9, late: late(), slate: true, gather: waits(stock, { x: linesAt(n).at(-1)! + DUTY.line.x, z: DUTY.line.z }, [B + 0.5, -4]) };
  const crew = burns
    ? [control, burner, charger, reader, watcher, first!.round, counter, first!.caster, tester, first!.knock, first!.carrier, chief]
    : [control, tapper(), charger, first!.caster, watcher, reader, first!.knock, counter, first!.carrier, tester, chief];
  const drivers: Driver[] = burns ? [] : [{ id: 'cart', late: 4, body: { half: 0.76, front: 2.5, back: 0.85 }, way: tugWay(n) }];
  return { shift: { drivers, walkers: [...crew, ...more.flatMap((l) => [l.caster, l.knock, l.round, l.carrier, l.ladle, l.hood])], apart: true, floors: [0, DECK.y] }, tools };
}
const BURN_AT = 11.9;
/** Its bed looks at the bundler: it drives out forwards and backs in. */
export const tugWay = (level: number) => new Way({ x: bayAt(level) + TUG.x, z: TUG.z, yaw: BACK }, [{ rest: TUG.load, tag: 'load' }, { go: TUG.way }, { rest: TUG.unload, tag: 'unload' }, { go: -TUG.way }], 1.7, 0.6);
