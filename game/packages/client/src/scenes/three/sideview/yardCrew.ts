/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 | docs/ANIMATION.md §18 */
import * as T from 'three';
import type { YardFacts } from '../../../interior/yard';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import type { Hands } from './limbs';
import { shadeless, sparks } from './machines';
import type { Matter } from './matter';
import { dice, facing, type Stop } from './rounds';
import { levelOf } from './sidePlan';
import { take } from './storeCrew';
import { ASIDE, barGrip, grasp, placeOf, type Post, type Tool } from './tools';
import type { Shift, Walker } from './traffic';
import { shine, tone } from './workshopLooks';
import { CONSOLE, consolesAt, DECK, deskAt, easelsAt, LAMP, lampsAt, PLANS, standsAt, tailOf } from './yardPlan';

const BACK = Math.PI, RIGHT = Math.PI / 2;
/** Metres between two people who wait. */
const APART = 1.75;

/** A torch on its swivel, and the tilted panel that it welds: the tip goes along the joint, a finger over it. */
export const TORCH = { ahead: 0.72, height: 1.08, back: 0.5, tip: 0.5, pitch: 0.42, sweep: 0.22 } as const;
export const easelTool = (i: number) => 'torch-' + (i + 1);
export function easel(k: Kit, post: Post, on: number) {
  const { ahead, height, tip, pitch, sweep } = TORCH, far = tip + 0.045;
  k.part('easel', () => k.at([post.x, 0, post.z], post.face, (a) => {
    const y = height - far * Math.sin(pitch), z = ahead + far * Math.cos(pitch), rot = [pitch, 0, 0] as const;
    a.box('steel', 0xaeb6ba, [ASIDE, y, z], [1.7, 1.15, 0.05], { rot, bevel: 0.01 });
    for (const s of [-1, 1]) { a.rod('paint', tone.cobalt, [ASIDE + s * 0.7, 0.04, z - 0.28], [ASIDE + s * 0.7, y - 0.4, z - 0.1 + 0.32], 0.035, 0.035, 8); a.rod('paint', tone.cobalt, [ASIDE + s * 0.7, 0.04, z + 0.75], [ASIDE + s * 0.7, y + 0.2, z + 0.06], 0.035, 0.035, 8); }
    a.rod('paint', tone.cobalt, [ASIDE - 0.7, 0.3, z + 0.62], [ASIDE + 0.7, 0.3, z + 0.62], 0.03, 0.03, 8);
    // The post of the swivel, beside the bar, and the joint that is already closed.
    a.rod('paint', tone.ochre, [ASIDE - 0.16, 0, ahead + 0.04], [ASIDE - 0.16, height - 0.05, ahead + 0.04], 0.03, 0.03, 10); a.box('steel', 0x3b444a, [ASIDE - 0.16, 0.03, ahead + 0.04], [0.34, 0.06, 0.34]);
    a.rod('steel', 0x3b444a, [ASIDE - 0.18, height - 0.05, ahead + 0.04], [ASIDE - 0.035, height - 0.05, ahead + 0.04], 0.018, 0.018, 8);
    a.box('lamp', shine(0xff7a30, 1.4 * on), [ASIDE + sweep * tip + 0.28, y + 0.02 + 0.004, z - 0.03], [0.4, 0.012, 0.012], { rot, bevel: 0 });
  }));
}
export function handTorch(m: Matter, root: T.Group, heard: Chorus, post: Post, id: string): Tool & { tick(t: number, dt: number, on: boolean): void } {
  const { face } = post, { ahead, height, back, tip, pitch, sweep } = TORCH, k = new Kit();
  k.part('torch', () => { k.rod('steel', 0x9aa3a6, [0, 0, -back], [0, 0, tip * 0.55], 0.018, 0.018, 9); k.rod('steel', 0xb5713a, [0, 0, tip * 0.55], [0, 0, tip], 0.024, 0.01, 10); });
  const tool = shadeless(m.mesh(k, 'Hand torch')), arc = sparks(46), at = placeOf(post, ASIDE, height, ahead), dot = new Kit();
  tool.rotation.order = 'YXZ'; tool.position.set(...at); tool.rotation.set(pitch, face, 0);
  dot.part('torch', () => dot.rod('beacon', shine(0xcfe8ff, 12), [0, 0, tip + 0.001], [0, 0, tip + 0.016], 0.016, 0.01, 8));
  const spark = shadeless(m.mesh(dot, 'Hand torch light')); spark.visible = false; tool.add(spark);
  root.add(tool, arc.mesh);
  let share = 0, yaw = 0;
  return {
    move(since, rest): Hands {
      share = grasp(since, rest); yaw = sweep * Math.sin(Math.max(0, since - 1.1) * 0.35) * share;
      tool.rotation.set(pitch, face + yaw, 0);
      const turn = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), on = (d: number) => new T.Vector3(0, 0, d).applyQuaternion(turn).add(new T.Vector3(ASIDE, height, ahead));
      return { ...barGrip(on(-back + 0.13), on(-back + 0.37)), hold: since > 0.3 && since < rest - 0.8 ? 1 : 0 };
    },
    /** Light only while two hands hold it on the joint and the slip works. */
    tick(t, dt, on) {
      const live = on && share > 0.97;
      spark.visible = live;
      arc.mesh.position.set(...placeOf(post, ASIDE + Math.sin(yaw) * Math.cos(pitch) * tip, height - Math.sin(pitch) * tip, ahead + Math.cos(yaw) * Math.cos(pitch) * tip - 0.02));
      arc.tick(t + 7, live && dt > 0 ? 0.8 : 0);
      if (live) heard.voice({ id, clip: 'repair', at: arc.mesh.position.toArray(), power: 0.35, rate: 1.06 });
    },
  };
}

/** Along the front the people of the lane share its lamps in their order, four at most under one, each lamp
 * with the people who are nearest to it. Whoever goes the same way as a neighbour has a strip of floor of their
 * own, so nobody ever crosses the way of somebody else, whatever the moment they leave. */
const CREW = 4, STRIP = 0.68, WAIT = -2;
export function shareLamps(lane: readonly Walker[], lamps: readonly { x: number }[]) {
  const order = [...lane].sort((p, q) => p.stops[0]!.x - q.stops[0]!.x), from = order.map((w) => w.stops[0]!);
  // The shortest ways: `best[i]` is the cost of the first `i` people under the lamps seen so far, with who is under each.
  let best: ({ cost: number; each: number[] } | null)[] = order.map(() => null);
  best = [{ cost: 0, each: [] }, ...best];
  for (const lamp of lamps) best = best.map((_, i) => {
    let least: { cost: number; each: number[] } | null = null;
    for (let n = 0; n <= Math.min(CREW, i); n++) { const before = best[i - n]; if (!before) continue; const cost = before.cost + from.slice(i - n, i).reduce((sum, s) => sum + (s.x - lamp.x) ** 2, 0); if (!least || cost < least.cost) least = { cost, each: [...before.each, n] }; }
    return least;
  });
  const each = best.at(-1)!.each, to = each.flatMap((n, k) => Array.from({ length: n }, (_, i) => ({ x: lamps[k]!.x + (i - (n - 1) / 2) * APART, under: lamps[k]!.x })));
  const strip = from.map(() => 0), way = from.map((s, i) => Math.sign(to[i]!.x - s.x));
  // Of two who go to the left, the one on the right walks nearer to the front. The other way round, the one on the left.
  for (let i = order.length - 2; i >= 0; i--) if (way[i]! < 0 && way[i + 1]! < 0 && to[i + 1]!.x - from[i]!.x < STRIP) strip[i] = strip[i + 1]! + 1;
  for (let i = 1; i < order.length; i++) if (way[i]! > 0 && way[i - 1]! > 0 && from[i]!.x - to[i - 1]!.x < STRIP) strip[i] = strip[i - 1]! + 1;
  order.forEach((w, i) => { const { x, z } = from[i]!, end = to[i]!, line = WAIT - 0.6 - strip[i]! * STRIP; w.gather = [{ x, z }, { x: x + Math.sign(end.x - x) * Math.min(0.2, Math.abs(end.x - x)), z: line }, { x: end.x, z: line }, { x: end.x, z: WAIT, face: Math.atan2(end.under - end.x, 1.6) }]; });
}

/** Everybody who may serve the yard, the most useful first. Each one keeps to a stretch of a lane: at the foot of
 * the deck, or on it by the bow, by the stern and in the control house. Nobody ever crosses the strip of the crane, and each
 * lane has its own lamp to wait under. The first stop of a round is where they leave it from, hands free. */
export function yardShift(level: number, seed: string, { hull, bench }: Pick<YardFacts, 'hull' | 'bench'>): Shift {
  const n = levelOf(level), t = tailOf(n), roll = dice(seed + '|shipyard'), late = () => roll() * 40, desk = deskAt(), consoles = consolesAt(n);
  const at = (x: number, z: number, rest = 0, face = BACK, more: Partial<Stop> = {}): Stop => ({ x, z, ...(rest ? { rest, face } : {}), ...more });
  const read = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'read' }), show = (x: number, z: number, rest: number, face = BACK) => at(x, z, rest, face, { deed: 'signal' });
  const flat = (x: number, front: number, rest: number, high: number): Stop[] => facing({ x, z: front + 0.36, deed: 'work', face: BACK, rest, exact: true, touch: { y: high, z: 0.5, wide: 0.17, flat: true } });

  const welder = (i: number): Walker => { const { x, z, face } = easelsAt(n)[i]!, away = at(x - 0.75, z + 0.7, 5, BACK); return { stops: [away, ...facing({ x, z, deed: 'work', face, rest: 31, exact: true, uses: easelTool(i) }), read(x - 0.7, z + 0.55, 6, BACK - 0.5), ...facing({ x, z, deed: 'work', face, rest: 25, exact: true, uses: easelTool(i) })], pace: 0.8, late: late() }; };
  const front = desk.z + desk.front, operator: Walker = { stops: [at(desk.x, -3.5, 5), ...flat(desk.x - 0.45, front, 21, desk.top), at(desk.x, -3.6, 6), ...flat(desk.x + 0.45, front, 17, desk.top)], pace: 0.9 };
  /** Somebody who follows the work of the slip: they look, they read, they point. */
  const guide = (x: number, z: number, slate = false, wide = 0.55): Walker => ({ stops: [at(x, z + 0.4, 5), hull ? show(x - wide, z, 9) : read(x - wide, z, 10), read(x + 0.1, z + 0.15, 11, BACK - 0.25), at(x + wide, z, 8, BACK + 0.2)], pace: 0.8, late: late(), slate });
  const served = ({ x, z }: { x: number; z: number }, busy: boolean, dx = 0): Walker => ({ stops: [at(x + dx, z + 1.5, 5), ...(busy ? flat(x, z + CONSOLE.front, 24, CONSOLE.top) : [read(x + dx, z + 1.1, 14)]), read(x + dx + 0.3, z + 1.35, 9, BACK + 0.35), ...flat(x, z + CONSOLE.front, 16, CONSOLE.top)], pace: 0.8, late: late() });
  // One case: to the other stand, a pause, and back.
  const [a, b] = standsAt, mid = (a.x + b.x) / 2, hold = (q: { x: number; z: number }, deed: 'lift' | 'drop') => take(q.x, 0, q.z, BACK, deed), aisle = (q: { x: number }) => at(q.x + Math.sign(mid - q.x) * 0.4, -4.75, 0, BACK, { carry: true });
  const carrier: Walker = { stops: [at(mid, -4.35, 5), ...hold(a, 'lift'), aisle(a), aisle(b), ...hold(b, 'drop'), read(mid + 0.1, -4.5, 13), ...hold(b, 'lift'), aisle(b), aisle(a), ...hold(a, 'drop')], pace: 0.95, late: late() };
  /** Beside an end of the hull: they look along it. */
  const along = (x: number, z: number, face: number, slate: boolean): Walker => ({ stops: [at(x, z, 6, face), read(x, z - 0.75, 13, face), show(x, z - 0.35, 8, face), at(x, z - 1.3, 9, face + 0.25)], pace: 0.7, late: late(), slate });

  const lamps = lampsAt(n), hang = (w: Walker, x: number, z: number, way: number, under: number) => { const from = w.stops[0]!; w.gather = [{ x: from.x, z: from.z }, { x: from.x + (x - from.x) * 0.1, z: way }, { x, z: way }, { x, z, face: Math.atan2(under - x, 1.6) }]; return w; };
  /** Up on the deck: the whole round, and the way to the lamp. */
  const raised = (w: Walker): Walker => ({ ...w, stops: w.stops.map((s) => ({ ...s, y: DECK })), gather: w.gather!.map((s) => ({ ...s, y: DECK })) });
  const bow = [[11.1, -18.4], [9.3, -20.8], [7.5, -18.8]].map(([x, z], i) => raised(hang(along(x!, z!, RIGHT, i !== 1), x!, LAMP.bow + 0.95, LAMP.bow - 0.1, lamps.bow.x)));
  const stern = [[t - 0.75, -20.2], [t + 1, -22.6], [t + 2.75, -20.6]].map(([x, z], i) => raised(hang(along(x!, z!, -RIGHT, i !== 1), x!, LAMP.stern + 0.8, LAMP.stern - 0.25, lamps.stern.x)));
  // In the control house: they read the plans on the desk, under its screens.
  const plans = [-1.4, 0, 1.4].map((dx, i) => {
    const x = PLANS.x + dx, near = PLANS.z + PLANS.depth / 2;
    return raised({ stops: [at(x, near + 1.2, 6), ...flat(x, near, 15, PLANS.top), i === 1 ? show(x + 0.1, near + 0.85, 8) : read(x + 0.1, near + 0.85, 12), at(x - 0.1, near + 1, 7, BACK + 0.3)], pace: 0.75, late: late(), slate: i === 0, gather: [{ x, z: near + 1.2 }, { x, z: near + 1.1 }, { x, z: near + 0.95, face: Math.atan2(PLANS.x - x, 1.6) }] });
  });
  // The fitter goes round the console to the lamp at the foot of the wall.
  const fitter = served(consoles.engine, hull?.stage === 'engine' || !hull, 0.15), out = fitter.stops[0]!, last = { x: t + 4.4, z: LAMP.engine + 0.55 };
  fitter.gather = [{ x: out.x, z: out.z }, { x: last.x, z: out.z - 0.5 }, { x: last.x, z: last.z + 0.25 }, { ...last, face: Math.atan2(lamps.engine.x - last.x, 1.6) }];
  const maker = served(consoles.bench, !!bench, -0.1);

  const lane: Walker[] = [welder(0), operator, guide(16.4, -5.2, true), maker, carrier, guide(n > 2 ? 39.4 : 32.7, -5.1), guide(4.6, -5.4, true), guide(t + 8.4, -5.6)];
  if (n > 1) lane.push(served(consoles.rolls, hull?.size === 'm', 0.1), guide(t + 12.6, -7, true));
  if (n > 2) lane.push(welder(1), guide(36.6, -5.1, true), guide(13.9, -5.3), guide(t - 1.7, -5.2, true));
  const [weld, desk1, guide1, make, carry, guide2, clerk, tail, ...more] = lane as [Walker, Walker, Walker, Walker, Walker, Walker, Walker, Walker, ...Walker[]];
  const walkers = [weld, desk1, fitter, bow[0]!, make, guide1, stern[0]!, carry, guide2, plans[1]!, clerk, bow[1]!, ...more.slice(0, 1), stern[1]!, plans[0]!, ...more.slice(1), tail, bow[2]!, plans[2]!, stern[2]!];

  shareLamps(lane, lamps.front);
  return { drivers: [], walkers, apart: true, floors: [0, DECK] };
}
