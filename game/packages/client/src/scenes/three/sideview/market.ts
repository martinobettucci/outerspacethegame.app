/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { columns, counter, goodBox, scales, trade } from './marketCounter';
import { marketTeam } from './marketCrew';
import { auctionFloor, cabin, lectern, lots, tower } from './marketFloor';
import { advance, cabinAt, COUNTER, countersAt, DAIS, DUTY, gapsOf, has, LECTERN, levelBoard, LIFT, marketRoom, PORTAL, REST, SCALES, TOWER, TRIP } from './marketPlan';
import { awnings, halo, openings, pennants, plaza } from './marketShell';
import { siteProps, stopLamps } from './marketWorks';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide } from './standby';
import { boards } from './waterLine';

/** The first view stands before the first counter, at every level. */
export const marketPlace = (level: number): Place => ({ room: marketRoom(level), start: countersAt(level)[0]! - 0.6, narrow: countersAt(level)[0]! - 0.6 });

export function* buildMarket(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.market!, lit = plan.active, on = Number(lit), room = marketRoom(level), { length: L, height: H, depth: D } = room, board = levelBoard(level), X = countersAt(level), wing = has(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
  const paint = markings(room, (g) => {
    const pearl = '#e6dfcd', brass = '#c29a4a', cobalt = '#3f6fae';
    g.line(brass, [PORTAL.x, -D], [PORTAL.x, -4.2], 0.12); g.line(brass, [PORTAL.x, -4.2], [L - 2.4, -4.2], 0.06); g.line(pearl, [0, -1.78], [L, -1.78], 0.06);
    X.forEach((x, i) => {
      // The place of a counter in the colour of its awning, and the four shafts of its lifts.
      g.frame(hex(awnings[i]!), x - 3.3, -10.9, 6.6, 5.6, 0.07); g.ring(pearl, x, SCALES.z, 1.1, 0.06);
      for (const s of [-1, 1]) for (const z of [LIFT.front, LIFT.back]) g.fill('#07090b', x + s * SCALES.arm - LIFT.x - 0.05, z - LIFT.z - 0.03, 2 * LIFT.x + 0.1, 2 * LIFT.z + 0.06);
    });
    if (wing.floor) for (const r of [2.3, 2.75]) g.ring(r < 2.5 ? brass : cobalt, DAIS.x, DAIS.z, r, 0.09);
    if (wing.tower) g.ring(cobalt, TOWER.x, TOWER.z, 1.95, 0.1);
  });
  yield;
  yield* hall(root, m, room, gapsOf(level), paint, { wall: 0x8c8272, low: 0x4a4f58 }, -7.2);
  yield* cutFrame(root, m, room, [7.3, 22.4, ...(level > 1 ? [33.2] : []), ...(level > 2 ? [41.4] : [])], lit, 57);
  const around = new Kit();
  openings(around, level, lit);
  root.add(m.mesh(around, 'Gate and glass'));
  if (lit) plaza(stage, root, level);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const lamps = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, hue.warm, 9 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(hue.warm), power: 0.85 * on, spread: 0.36 });
  }
  if (wing.floor) lamps.part('bell light', () => halo(lamps, DAIS.x, H - 3.4, DAIS.z, H - 1.03, 1.3, (facts.floor === null ? 2 : 7) * on));
  lamps.part('pennants', () => pennants(lamps, L, H - 1.75));
  root.add(m.mesh(lamps, 'Services'));
  // A free counter has its lamp out.
  X.forEach((x, i) => glows.push({ at: new T.Vector3(x, 3, SCALES.z + 1.7), color: 0xffdfae, power: (facts.counters[i]!.kind === 'free' ? 4 : 17) * on }));
  glows.push({ at: new T.Vector3(LECTERN.x, 3, LECTERN.z + 1.5), color: 0xdff0ea, power: 12 * on });
  if (wing.floor) glows.push({ at: new T.Vector3(DAIS.x, 3.4, DAIS.z + 2.2), color: 0xffe6bd, power: (facts.floor === null ? 5 : 20) * on });
  if (wing.tower) glows.push({ at: new T.Vector3(TOWER.x, 3, TOWER.z + 2.6), color: 0xd8ecf8, power: 11 * on });
  yield;
  for (const [i, x] of X.entries()) {
    const k = new Kit();
    counter(k, plates, x, i, facts.counters[i]!, on);
    scales(k, x, i, on);
    if (level > 1) columns(k, x, i, facts.counters[i]!.kind === 'pool', on);
    root.add(m.mesh(k, 'Counter ' + (i + 1)));
    yield;
  }
  const front = new Kit();
  lectern(front, on);
  if (wing.floor) auctionFloor(front, facts.floor !== null, on);
  if (wing.tower) tower(front, on, H - 0.23);
  boards(front, plates, level, board, on, canUpgrade, DUTY);
  siteProps(front, facts, lit);
  root.add(m.mesh(front, 'Wings'));
  yield;
  let lift: T.Object3D | undefined;
  if (wing.tower) { const k = new Kit(); k.part('lift cabin', () => cabin(k, on)); lift = m.mesh(k, 'Cabin'); lift.position.set(TOWER.x, cabinAt(REST), TOWER.z); root.add(lift); }
  yield* lots(stage, root, facts, X);
  stopLamps(m, root, X, facts.counters, lit);
  const heard = new Chorus(), run = yield* trade(stage, { root, heard, X, counters: facts.counters, lit });
  root.add(plates.mesh(m.noise));
  yield;
  X.forEach((x, i) => {
    const c = facts.counters[i]!, id = 'counter-' + (i + 1), w = COUNTER.width / 2 + 0.1;
    spot(id, [x - w, 0, COUNTER.z - 0.45], [x + w, COUNTER.hood + 0.4, COUNTER.z + 0.45], [x, COUNTER.hood + 0.2, COUNTER.z + 0.3]);
    // The lot of the great bell is the same sale: it opens the same thing.
    if (facts.floor === i) spot(id, [DAIS.x - DAIS.radius, 0, DAIS.z - DAIS.radius], [DAIS.x + DAIS.radius, DAIS.top + DAIS.high, DAIS.z + DAIS.radius], [DAIS.x, DAIS.top + DAIS.high - 0.1, DAIS.z]);
    if (c.kind === 'pair' || c.kind === 'pool') for (const side of [0, 1] as const) spot('bulk-' + (side ? c.get : c.give), ...goodBox(x, side));
  });
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  settle(root);
  // What moves is placed again at each step.
  for (const o of [...run.beams, ...run.goods.flat(), lift]) if (o) o.matrixAutoUpdate = true;
  yield;

  /** Other trades and reserves: the pace and the columns follow. Nothing is built again. */
  const read = (next: RoomPlan) => run.level(next.market!.counters);
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const { shift, roles, hands } = marketTeam(level, plan.id, facts, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a market'); }, heard, new Map(), roles);
    let trip = REST, haste = 0;
    team.every((_, dt) => {
      run.tick(dt);
      if (!lift) return;
      haste = glide(haste, run.busy(), dt);
      trip = advance(trip, haste, dt, TRIP);
      lift.position.y = cabinAt(trip);
      heard.motor('cabin', 'room/hoist', [TOWER.x, lift.position.y + 1, TOWER.z], heard.speed('cabin', lift.position.y), 0.6, 0.16);
    });
    tick = team.tick;
  }
  return {
    marks, shafts, pools, glows, heard, tick, read,
    openings: lit ? gapsOf(level).map((g) => ({ at: new T.Vector3(g.x, g.height / 2, -D), half: new T.Vector2(g.width / 2, g.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xcfe4f4), power: g === PORTAL ? 1.2 : 0.8 })) : [],
  };
}
