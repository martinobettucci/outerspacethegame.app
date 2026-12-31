/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.224, 14.237 | docs/ANIMATION.md §33 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { TELESCOPE_TURN } from '../architecture/telescope';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import type { Source } from './standby';
import { telescopeShift } from './telescopeCrew';
import { accessoryBench, archive, articleBench, pointingDesk, secondWing, thirdWing } from './telescopeDesks';
import { greatDish, landing, pedestal, pitchAt, sideBowl, sideFoot, swingAt } from './telescopeMount';
import {
  BENCH_X, benchHouse, CONTROL, DUTY, HOUSE, LANDING, levelBoard, LIGHT_TABLE, mirrorOver, MOUNT, onTable, PHASE, PLOT, POINTING, roofOver, SIDE_DISH, SIDE_DISHES, SWEEP, TABLE, telescopeRoom, WEATHER,
} from './telescopePlan';
import { deck, houses, tone } from './telescopeShell';
import { plottingTable, skyTable } from './telescopeTable';
import { petalGone, siteProps } from './telescopeWorks';
import { valveWheel, type Tool } from './tools';
import { boards } from './waterLine';
import { BENCH } from './workshopPlan';

/** The first view stands at the foot of the great dish, a little to its left: the keys of the camera hide the right. */
export const telescopePlace = (level: number): Place => ({ room: telescopeRoom(level), start: 22.6, narrow: 20.9 });
/** The bowl looks up over the shoulder of the viewer when the place opens. [TUNE] */
const FIRST_BEARING = -0.35;

export function* buildTelescope(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.telescope!, lit = plan.active, on = Number(lit), room = telescopeRoom(level), { length: L } = room, board = levelBoard(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const brass = '#a5834a', frost = '#aeb8bd', plate = '#3b4147', b = benchHouse(level);
    // Seams of the deck plates, then a lighter floor in each house.
    for (let x = 2.6; x < L; x += 2.6) g.line(plate, [x, -room.depth], [x, 0], 0.035);
    for (let z = -2; z > -room.depth; z -= 2) g.line(plate, [0, z], [L, z], 0.02);
    for (const h of [CONTROL, b]) g.fill('#7d8488', h.from, HOUSE.back, h.to - h.from, HOUSE.front - HOUSE.back);
    // The circle that the bowl passes over, with a mark every thirty degrees.
    g.ring(brass, MOUNT.x, MOUNT.z, SWEEP.radius, 0.1);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, p = (r: number): [number, number] => [MOUNT.x + r * Math.cos(a), MOUNT.z + r * Math.sin(a)]; g.line(frost, p(SWEEP.radius - 0.5), p(SWEEP.radius - 0.15), 0.05); }
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 43, false, true);
  const floor = new Kit(), land = new Kit(), shell = new Kit();
  deck(floor, level, on); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The ground and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, MOUNT.x);
  const yard = m.mesh(land, 'Yard'), sky = tallSky(stage, room);
  yard.traverse((o) => { o.castShadow = false; });
  root.add(yard, sky.mesh);
  yield;
  houses(shell, level, on); root.add(m.mesh(shell, 'Houses'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>();
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const warm = new T.Color(0xffcf94), at = (x: number, y: number, z: number, power: number, color = warm): Source => ({ at: new T.Vector3(x, y, z), power: power * on, color }), cool = new T.Color(0xcfe9ff), under = HOUSE.under - 0.25;
  const lamps = {
    pools: [at(3.2, under, -4, 30), at(TABLE.x + 0.4, under, -3.4, 24), at(11.6, under, -4.4, 30), at(30.6, under, -5, 30), at(34.2, under, -4.4, 30), ...(level > 2 ? [at(PHASE.x, under, -5, 30)] : [at(37.6, under, -4.6, 26)]), at(MOUNT.x, MOUNT.neck - 0.25, MOUNT.z + 1.9, 26)],
    glows: [
      at(TABLE.x, 2.9, TABLE.z + 2.6, 13, new T.Color(0x7fd6ea)), at(POINTING.x - 0.6, 2.3, POINTING.z + 0.7, 7, new T.Color(0x9fe4dc)), at(MOUNT.x - 0.4, 2.2, MOUNT.z + 2.9, 11), at(MOUNT.x + 2.6, 3.4, MOUNT.z + 1.6, 7),
      at(BENCH_X, 2.5, BENCH.z + 1.6, 9), at(LIGHT_TABLE.x, 1.9, LIGHT_TABLE.z + 0.5, 8, cool), at(27.4, 3.2, -6, 8), at(DUTY.x + 0.6, 2.2, DUTY.z + 1.4, 6),
      ...(level > 1 ? [at(WEATHER.x, 2.4, WEATHER.z + 0.8, 8), at(SIDE_DISHES[0]!.x, 1.4, SIDE_DISHES[0]!.z + 1.6, 6, cool)] : []),
      ...(level > 2 ? [at(PHASE.x, 2, PHASE.z + 1.2, 13, new T.Color(0x59c8ff)), at(SIDE_DISHES[1]!.x, 1.4, SIDE_DISHES[1]!.z + 1.6, 6, cool)] : []),
    ],
  };
  const left = new Kit();
  plottingTable(left, on); pedestal(left, level, on); landing(left, on);
  root.add(m.mesh(left, 'Mount and table'));
  yield;
  const right = new Kit();
  pointingDesk(right, on); accessoryBench(right); archive(right, on);
  boards(right, plates, level, board, on, canUpgrade, DUTY); siteProps(right, facts, lit);
  root.add(m.mesh(right, 'Desks'));
  yield;
  const turning: T.Object3D[] = [];
  if (level > 1) {
    const wing = new Kit();
    secondWing(wing, on);
    if (level > 2) thirdWing(wing, on);
    for (let i = 0; i < level - 1; i++) {
      sideFoot(wing, i, on);
      const top = m.mesh(sideBowl(i), 'Side dish ' + (i + 1)), { x, z, yaw } = SIDE_DISHES[i]!;
      top.position.set(x, SIDE_DISH.pivot, z); top.rotation.y = yaw + swingAt(i, 0);
      root.add(top); turning.push(top);
    }
    root.add(m.mesh(wing, 'Wings'));
    yield;
  }
  const great = greatDish(m, level, on, petalGone(facts), FIRST_BEARING);
  root.add(great.rotor, plates.mesh(m.noise));
  yield;
  let seconds = 0, outside = '';
  /** What stops a drop: a roof, the bowl where it is now, or the ground. */
  const shelter = (x: number, z: number) => roofOver(level, x, z) ?? (Math.hypot(x - MOUNT.x, z - MOUNT.z) < SWEEP.radius ? mirrorOver(x - MOUNT.x, z - MOUNT.z, great.rotor.rotation.y, plan.crew ? pitchAt(seconds) : 0) : null);
  const table = skyTable(root), stars = starField(room), falls = weather(room, shelter);
  root.add(stars, falls.group);
  const heard = new Chorus(), arm = yield* articleBench(stage, root, heard, facts, on), tools = new Map<string, Tool>([['drive', valveWheel(m, root, heard, 'Hand drive', LANDING.post, tone.brass)]]);
  spot('table', [TABLE.x - TABLE.radius, onTable(0, TABLE.radius)[1], onTable(0, -TABLE.radius)[2]], [TABLE.x + TABLE.radius, onTable(0, -TABLE.radius)[1], onTable(0, TABLE.radius)[2]], [TABLE.x, onTable(0, -1.75)[1], onTable(0, -1.75, 0.1)[2]]);
  spot('bench', [BENCH_X - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [BENCH_X + BENCH.width / 2, 2.2, BENCH.z + BENCH.depth / 2], [BENCH_X, 1.9, BENCH.z]);
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  settle(root);
  // What moves is placed again.
  for (const o of [...great.moving, ...turning, ...root.children.filter((c) => c.name === 'Tool arm' || c.name === 'Hand drive')]) o.matrixAutoUpdate = true;
  yield;

  /** Another sky, on the table or over the place. Nothing is built again. */
  function read(next: RoomPlan) {
    const f = next.telescope!, now = JSON.stringify(f.outside);
    let changed = table.read(f);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil);
      stars.visible = daylight < 0.3 && veil < 0.2;
      falls.read(fall, seconds);
    }
    return changed;
  }
  read(plan);
  arm(0);
  yield;
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; falls.pose(seconds); };
  if (plan.crew) {
    const shift = telescopeShift(level, plan.id, facts);
    const team = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a telescope'); }, heard, tools);
    team.every((t, dt) => {
      seconds = t;
      great.pose(t);
      turning.forEach((o, i) => { o.rotation.y = SIDE_DISHES[i]!.yaw + swingAt(i, t); });
      heard.motor('mount', 'slide', [MOUNT.x, MOUNT.deck, MOUNT.z], heard.speed('mount', great.rotor.rotation.y), TELESCOPE_TURN, 0.12);
      table.pose(t); falls.pose(t); arm(dt);
    });
    tick = team.tick;
  }
  return { marks, shafts: [], pools: [], glows: [], lamps, openings: [], heard, tick, read };
}
