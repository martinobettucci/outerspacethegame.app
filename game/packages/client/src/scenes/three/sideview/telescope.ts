/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { telescopeShift } from './telescopeCrew';
import { accessoryBench, archive, articleBench, pointingDesk, secondWing, thirdWing } from './telescopeDesks';
import { dish, landing, pedestal, sideDish } from './telescopeMount';
import {
  BENCH_X, DUTY, gapsOf, LANDING, levelBoard, LIGHT_TABLE, MOUNT, onTable, OPENING, PARAPET, PHASE, PLOT, POINTING, SIDE_DISHES, STAIRS, SWEEP, TABLE, telescopeRoom, WEATHER,
} from './telescopePlan';
import { plateau, shutter, starField, tone, weather } from './telescopeShell';
import { plottingTable, skyTable } from './telescopeTable';
import { petalGone, siteProps } from './telescopeWorks';
import { valveWheel, type Tool } from './tools';
import { boards } from './waterLine';
import { BENCH } from './workshopPlan';

/** The first view goes from the plotting table to the foot of the stairs, at every level. */
export const telescopePlace = (level: number): Place => ({ room: telescopeRoom(level), start: 14.3, narrow: 10.6 });
/** The dish looks at the plotting table when the room opens. [TUNE] */
const FIRST_BEARING = -1.5;

export function* buildTelescope(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.telescope!, lit = plan.active, on = Number(lit), room = telescopeRoom(level), { length: L, height: H, depth: D } = room, board = levelBoard(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const brass = '#a5834a', frost = '#aeb8bd', cobalt = '#4d74a6';
    // The circle under the dish, with a mark every thirty degrees, and a quiet line along the hall.
    g.ring(brass, MOUNT.x, MOUNT.z, SWEEP.radius, 0.09);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, p = (r: number): [number, number] => [MOUNT.x + r * Math.cos(a), MOUNT.z + r * Math.sin(a)]; g.line(frost, p(SWEEP.radius - 0.4), p(SWEEP.radius - 0.12), 0.05); }
    g.line(frost, [0, -1.78], [L, -1.78], 0.06);
    g.line(cobalt, [PLOT.left - 1.2, -5.6], [PLOT.right + 1.2, -5.6], 0.05);
    for (const [a, b] of [[BENCH_X - 1.3, BENCH_X + 1.3], [LIGHT_TABLE.x - 1, LIGHT_TABLE.x + 1], ...(level > 1 ? [[SIDE_DISHES[0]!.x - 1.4, SIDE_DISHES[0]!.x + 1.4], [WEATHER.x - 1.1, WEATHER.x + 1.1]] : []), ...(level > 2 ? [[SIDE_DISHES[1]!.x - 1.4, SIDE_DISHES[1]!.x + 1.4], [PHASE.x - 1, PHASE.x + 1]] : [])] as [number, number][]) g.line(frost, [a, -5.9], [b, -5.9], 0.05);
  });
  yield;
  yield* hall(root, m, room, gapsOf(level), paint, { wall: 0x3f4a55, low: 0x333c45 }, -3.9);
  yield* cutFrame(root, m, room, [9.6, 20.6, 29.3, ...(level > 1 ? [34.9, 41] : []), ...(level > 2 ? [47, 52.2] : [])], lit, 43);
  const around = new Kit();
  shutter(around, level, lit);
  root.add(m.mesh(around, 'Gate and glass'));
  const sky = lit ? plateau(stage, root, level) : undefined;
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const lamps = new Kit();
  // Few lamps, low and warm, and none over the dish: its light is that of the sky.
  for (const [i, x] of [2.2, 23.6, 29.4, ...(level > 1 ? [35, 40.6, 45] : []), ...(level > 2 ? [51, 55.2] : [])].entries()) {
    const y = 6.6, z = -4.4;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, tone.amber, 6 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(tone.amber), power: 0.55 * on, spread: 0.4 });
  }
  glows.push(
    { at: new T.Vector3(TABLE.x, 3.4, TABLE.z + 2.5), color: 0x7fd6ea, power: 15 * on }, { at: new T.Vector3(POINTING.x + 0.5, 2.5, POINTING.z + 0.7), color: 0x9fe4dc, power: 7 * on },
    { at: new T.Vector3(MOUNT.x + 1.2, 3.6, MOUNT.z + 2.6), color: 0xffd9a0, power: 9 * on }, { at: new T.Vector3(BENCH_X, 2.6, BENCH.z + 1.6), color: 0xffd9a0, power: 9 * on }, { at: new T.Vector3(LIGHT_TABLE.x, 1.9, LIGHT_TABLE.z + 0.5), color: 0xe6f5ff, power: 8 * on },
  );
  if (level > 1) glows.push({ at: new T.Vector3(SIDE_DISHES[0]!.x, 3.4, SIDE_DISHES[0]!.z + 2.4), color: 0xd6ecff, power: 10 * on }, { at: new T.Vector3(WEATHER.x, 2.5, WEATHER.z + 0.8), color: 0xffdca8, power: 9 * on });
  if (level > 2) glows.push({ at: new T.Vector3(SIDE_DISHES[1]!.x, 3.4, SIDE_DISHES[1]!.z + 2.4), color: 0xd6ecff, power: 10 * on }, { at: new T.Vector3(PHASE.x, 2, PHASE.z + 1.2), color: 0x59c8ff, power: 13 * on });
  root.add(m.mesh(lamps, 'Services'));
  yield;
  const left = new Kit();
  plottingTable(left, on); pedestal(left, level); landing(left, on);
  root.add(m.mesh(left, 'Mount and table'));
  yield;
  const right = new Kit();
  pointingDesk(right, on); accessoryBench(right); archive(right, on);
  boards(right, plates, level, board, on, canUpgrade, DUTY); siteProps(right, facts, lit);
  root.add(m.mesh(right, 'Desks'));
  yield;
  if (level > 1) {
    const wing = new Kit();
    sideDish(wing, 0, on); secondWing(wing, on, H - 0.23);
    if (level > 2) { sideDish(wing, 1, on); thirdWing(wing, on); }
    root.add(m.mesh(wing, 'Wings'));
    yield;
  }
  const rotor = m.mesh(dish(level, on, petalGone(facts)), 'Great dish');
  rotor.position.set(MOUNT.x, MOUNT.deck, MOUNT.z); rotor.rotation.y = FIRST_BEARING;
  root.add(rotor, plates.mesh(m.noise));
  yield;
  const table = skyTable(root), stars = lit ? starField(level) : undefined, falls = lit ? weather(level) : undefined;
  if (stars && falls) root.add(stars, falls.group);
  const heard = new Chorus(), arm = yield* articleBench(stage, root, heard, facts, on), tools = new Map<string, Tool>([['drive', valveWheel(m, root, heard, 'Hand drive', LANDING.post, tone.brass)]]);
  spot('table', [TABLE.x - TABLE.radius, onTable(0, TABLE.radius)[1], TABLE.z - 1.2], [TABLE.x + TABLE.radius, onTable(0, -TABLE.radius)[1], onTable(0, TABLE.radius)[2]], [TABLE.x, onTable(0, -1.75)[1], onTable(0, -1.75, 0.1)[2]]);
  spot('bench', [BENCH_X - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [BENCH_X + BENCH.width / 2, 2.2, BENCH.z + BENCH.depth / 2], [BENCH_X, 1.9, BENCH.z]);
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  settle(root);
  // What moves is placed again.
  for (const o of [rotor, ...root.children.filter((c) => c.name === 'Tool arm' || c.name === 'Hand drive')]) o.matrixAutoUpdate = true;
  yield;

  const day = new T.Color(), opening = { at: new T.Vector3(OPENING.x, (OPENING.height + PARAPET) / 2, -D), half: new T.Vector2(OPENING.width / 2, (OPENING.height - PARAPET) / 2), way: new T.Vector3(-0.1, -0.2, 1), color: new T.Color(), power: 0 };
  let seconds = 0, outside = '';
  /** Another sky, on the table or outside. Nothing is built again. */
  function read(next: RoomPlan) {
    const f = next.telescope!, now = JSON.stringify(f.outside);
    let changed = table.read(f);
    if (lit && now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky!.uniforms.day!.value = daylight * (1 - veil);
      stars!.visible = daylight < 0.3 && veil < 0.2;
      falls!.read(fall, seconds);
      // Low sun is gold, high sun is white. The night leaves a little blue.
      day.set(0xffb070).lerp(new T.Color(0xdcecff), T.MathUtils.smoothstep(daylight, 0.35, 0.95));
      opening.color.copy(daylight < 0.12 ? day.set(0x7fa4d8) : day); opening.power = (0.22 + 0.95 * daylight) * (1 - veil);
    }
    return changed;
  }
  read(plan);
  arm(0);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const shift = telescopeShift(level, plan.id, facts);
    const team = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a telescope'); }, heard, tools);
    team.every((t, dt) => {
      seconds = t;
      rotor.rotation.y = FIRST_BEARING + t * TELESCOPE_TURN;
      heard.motor('mount', 'slide', [MOUNT.x, MOUNT.deck, MOUNT.z], heard.speed('mount', rotor.rotation.y), TELESCOPE_TURN, 0.12);
      table.pose(t); falls!.pose(t); arm(dt);
    });
    tick = team.tick;
  }
  return { marks, shafts, pools, glows, openings: lit ? [opening] : [], heard, tick, read };
}
