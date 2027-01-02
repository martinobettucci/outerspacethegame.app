/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237 | docs/ANIMATION.md §35 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §§13, 17 | docs/MANUAL_PLAN.md §10.94 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { workbench } from './labBench';
import { labShift } from './labCrew';
import { core, lantern, shaft, spiral } from './labCore';
import { liftOf } from './labLift';
import { benchFrame, controlTable, dosing, filler, jarRack, main, packing, packRack, pipes, posts, reactor, tubes } from './labLines';
import { finished, jar, LOOKS, tone } from './labLooks';
import { lines } from './labMoves';
import {
  AWNINGS, BELT, BENCH, CONTROL, CORE, DESK, FLOORS, HOUSE, inPod, jarred, JARS, labRoom, lampsAt, LEVEL_BOARD, linesOf, PODS, POD, RACK, REACTOR, roofOver, ROSTER, shelved, shownOf, TABLE, TANK, wheelsAt,
} from './labPlan';
import { awnings, covers, feeds, gardens, pods, terrace, waiting, ways } from './labShell';
import { lineLamps, siteProps } from './labWorks';
import { hue } from './machines';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy, type Source } from './standby';
import { valveWheel, type Tool } from './tools';
import { boards, pumpDesk } from './waterLine';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;
/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;
/** The lab is higher than other places, so the widest screens see further to both sides. */
const WIDER = 40;

/** The first view holds the foot of the core and the pods. The camera climbs to the lantern from there. */
export const labPlace = (level: number): Place => ({ room: labRoom(level), start: 18.2, narrow: 15, deep: 0 });

export function* buildLab(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.lab!, lit = plan.active, on = Number(lit), { recipe } = facts, { deep, clear } = LOOKS[recipe];
  const room = labRoom(level), { length: L, depth: D } = room, bays = linesOf(level), under = lampsAt(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const plate = '#3b4147', brass = '#a5834a', frost = '#aeb8bd';
    for (let x = 2.2; x < L; x += 2.2) g.line(plate, [x, -D], [x, 0], 0.03);
    for (let z = -2.2; z > -D; z -= 2.2) g.line(plate, [0, z], [L, z], 0.02);
    g.ring(brass, CORE.x, CORE.z, CORE.foot + 0.5, 0.09); g.ring(frost, CORE.x, CORE.z, CORE.foot + 0.72, 0.04);
    for (const p of PODS) g.ring(brass, p.x, p.z, POD.foot + 0.35, 0.07);
    for (const a of AWNINGS) g.fill('#7d8488', a.from, a.back, a.to - a.from, a.front - a.back);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 47, false, true);
  const floor = new Kit(), land = new Kit();
  terrace(floor, level, on); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, CORE.x);
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, { ...room, length: L + 2 * WIDER }), stars = starField(room);
  sky.mesh.position.x -= WIDER;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const plates = new Plates(), shell = new Kit(), out = new Kit();
  core(shell, on); shaft(shell); spiral(shell, on); lantern(shell, level, on);
  root.add(m.mesh(shell, 'Core'));
  yield;
  pods(out, plates, on); ways(out, on); covers(out); awnings(out, on); waiting(out, level); gardens(out, level, on);
  if (level > 1) feeds(out);
  root.add(m.mesh(out, 'Pods'));
  yield 'walls';

  const marks = new Map<string, Mark>();
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const at = ([x, y, z]: V3, power: number, color = 0xffcf94): Source => ({ at: new T.Vector3(x, y, z), power: power * on, color: new T.Color(color) });
  const over = (i: number, dx: number, dy: number, dz: number, power: number, color?: number) => at(inPod(i, dx, dy, dz), power, color);
  const lamps = {
    pools: [
      ...PODS.map((_, i) => over(i, 0, POD.roof - 0.45, 0.4, bays.includes(i) ? 46 : 30, 0xf4f1e6)),
      at([5.4, AWNINGS[0].y - 0.15, -4.4], 22), at([10.6, AWNINGS[0].y - 0.15, -4.2], 20), at([20.6, AWNINGS[1].y - 0.15, -2.4], 20), at([BENCH.x, AWNINGS[2].y - 0.15, -3.6], 26), at([CORE.x, CORE.under - 0.3, -11.4], 24),
    ],
    glows: [
      // Each liquor lights what stands round it.
      ...bays.map((i) => over(i, REACTOR.x, 1.6, REACTOR.z + 1.9, 15, clear)), ...bays.map((i) => over(i, TABLE.x, 1.8, 0.9, 8)),
      at([CORE.x, 2, -10.6], 12), ...FLOORS.slice(1).map((y) => at([CORE.x, y + 1.7, -11.2], 9)), at([TANK.x + 0.4, 2.2, -6.9], 8, tone.ice), at([RACK.x, 1.7, -2.4], 8), at([BELT.x + 1.6, 1.7, -2.4], 8),
      ...(level > 1 ? [at([CORE.x, CORE.sample - 1.2, CORE.z + 3], 26, tone.ice)] : []), ...(level > 2 ? [at([CORE.x, CORE.crown - 1, CORE.z + 4], 22, tone.blue)] : []),
    ],
  };
  yield;
  for (const i of bays) {
    const pod = new Kit();
    dosing(pod, i, recipe, on); reactor(pod, i, recipe, on); filler(pod, i, recipe, on); pipes(pod, level, i, recipe);
    root.add(m.mesh(pod, 'Line ' + (i + 1)));
    yield;
  }
  const low = new Kit();
  jarRack(low, on); packing(low, plates, on); packRack(low, on); controlTable(low, level, recipe, on); benchFrame(low, on);
  root.add(m.mesh(low, 'Terrace works'));
  yield;
  const ducts = new Kit();
  main(ducts); tubes(ducts, level);
  root.add(m.mesh(ducts, 'Mains and tubes'));
  yield;
  const work = new Kit();
  posts(work, level, recipe, on);
  boards(work, plates, level, LEVEL_BOARD, on, canUpgrade, ROSTER);
  pumpDesk(work, on, DESK, 'control desk');
  siteProps(work, facts, lit);
  root.add(m.mesh(work, 'Work posts'));
  yield;

  // What the stores hold: the glass of the tank, the jars and the packs on their shelves.
  const vessels = new Kit(), water = vessel(vessels, plates, { resource: 'water', kind: 'tank', x: TANK.x, y: 0, z: TANK.z, width: TANK.width, height: TANK.height }, 1, lit, root, m);
  root.add(m.mesh(vessels, 'Vessels'));
  const stock = (name: string, draw: (k: Kit) => void, places: readonly { x: number; y: number; z: number }[]) => {
    const k = new Kit();
    k.part(name.toLowerCase(), () => draw(k));
    const g = m.copies(k, name, places.map(({ x, y, z }) => new T.Matrix4().makeTranslation(x, y, z)));
    root.add(g);
    let shown = -1;
    return (share: number) => {
      const count = shownOf(share, places.length);
      if (count === shown) return false;
      shown = count; g.userData.shown = count;
      for (const o of g.children) { (o as T.InstancedMesh).count = count; o.visible = count > 0; }
      return true;
    };
  };
  const jars = stock('Jars', (k) => jar(k, recipe, on), jarred), medicine = stock('Medicine', (k) => finished(k, recipe), shelved);
  root.add(plates.mesh(m.noise));
  yield;
  spot('bulk-water', [TANK.x - TANK.width / 2, 0, TANK.z - TANK.width / 2], [TANK.x + TANK.width / 2, TANK.height, TANK.z + TANK.width * 0.44 + 0.2], [TANK.x, 3.5, TANK.z + 1.2]);
  spot('bulk-' + facts.feeds[1]!.resource, [JARS.x - JARS.width / 2, 0, JARS.z - JARS.depth / 2], [JARS.x + JARS.width / 2, JARS.top, JARS.z + JARS.depth / 2], [JARS.x, 2.4, JARS.z + 0.3]);
  spot('bulk-' + facts.product.resource, [RACK.x - RACK.width / 2, 0, RACK.z - RACK.depth / 2], [RACK.x + RACK.width / 2, RACK.top, RACK.z + RACK.depth / 2], [RACK.x, 1.9, RACK.z + 0.42]);
  for (const [id, { x, z }] of [['desk-shift', ROSTER], ['desk-level', LEVEL_BOARD]] as const) spot(id, [x - 0.58, 0, z - 0.32], [x + 0.58, 2.18, z + 0.32], [x, 2.1, z]);
  for (const i of bays) {
    const r = REACTOR.deck;
    spot('desk-reactor', [...inPod(i, REACTOR.x - r, 0, REACTOR.z - r)], [...inPod(i, REACTOR.x + r, REACTOR.lid + 0.3, REACTOR.z + r)], [...inPod(i, REACTOR.x, REACTOR.foot + 1.05, REACTOR.z + 0.95)]);
    spot('desk-control', [...inPod(i, TABLE.x - HOUSE.half, 0, TABLE.z - HOUSE.back)], [...inPod(i, TABLE.x + HOUSE.half, HOUSE.top, TABLE.z + TABLE.radius)], [...inPod(i, TABLE.x, 1.75, TABLE.z)]);
  }
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-control', [CONTROL.x - CONTROL.width / 2, 0, CONTROL.z - CONTROL.depth / 2], [CONTROL.x + CONTROL.width / 2, 1.8, CONTROL.z + CONTROL.depth / 2], [CONTROL.x, 1.6, CONTROL.z]);
  spot('bench', [BENCH.x - BENCH.width / 2, 0, BENCH.z - BENCH.rail], [BENCH.x + BENCH.width / 2, BENCH.high, BENCH.z + BENCH.rail], [BENCH.x, 1.7, BENCH.z + 0.6]);
  // One fall over the other: the rain comes from over the lantern.
  const falls = Array.from({ length: Math.ceil((room.height + 4) / FALL_TOP) }, (_, i) => { const f = weather(room, (x, z) => (roofOver(x, z) ?? 0) - i * FALL_TOP); f.group.position.y = i * FALL_TOP; root.add(f.group); return f; });
  const lenses = lineLamps(m, root);
  settle(root);
  yield;

  const heard = new Chorus(), making = !!facts.bench?.making, tools = new Map<string, Tool>(), pose = lines(m, root, heard, level, recipe, on);
  yield;
  const { pose: hoop, progress } = yield* workbench(stage, root, heard, facts.bench), lift = liftOf(m, root, heard);
  const shift = labShift(level, plan.id, making);
  wheelsAt(level).forEach((post, i) => tools.set('line ' + i, valveWheel(m, root, heard, 'Valve ' + i, post, i ? deep : tone.cobalt)));
  let pace = facts.pace, crew: Crew | undefined, seconds = 0, outside = '';
  /** A stop, a start, another pace, other stores, another sky or a further step of the article: lamps, glasses, racks, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.lab!, now = JSON.stringify(f.outside);
    pace = f.pace;
    let changed = lenses(f, lit);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    changed = water(f.feeds[0]!.share) || changed;
    changed = jars(f.feeds[1]!.share) || changed;
    changed = medicine(f.product.share) || changed;
    changed = progress(f.bench) || changed;
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, pace, true); hoop(0, making);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0, pace, true); hoop(0, making); lift(0);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; for (const f of falls) f.pose(seconds); };
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a lab'); }, heard, tools);
    const carrier = shift.walkers.find((w) => w.lift), rider = team.team.find((one) => one.w === carrier);
    team.every((time, dt) => {
      seconds = time; for (const f of falls) f.pose(time);
      pose(dt, pace); hoop(dt, making);
      if (rider) { const { state: s, p } = rider, { stops } = rider.w; lift(dt, { x: s.x, z: s.z, y: p.seen ? p.root.position.y : s.y, still: !s.beat.moving, next: stops[(s.stop + 1) % stops.length]!.y ?? 0 }); }
    });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const [first, ...others] = under.map(({ x, y, z }) => new T.Vector3(x, y - 0.1, z));
  return { marks, shafts: [], pools: [], glows: [], lamps, openings: [], heard, tick, read, ...(lit ? { service: { at: first!, color: hue.warm, power: SERVICE_POWER, also: others } } : {}) };
}
