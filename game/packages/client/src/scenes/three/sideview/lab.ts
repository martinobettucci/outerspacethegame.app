/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { workbench } from './labBench';
import { core } from './labCore';
import { labShift } from './labCrew';
import { benchFrame, controlTable, dosing, filler, jarRack, mains, packing, packRack, posts, reactor, services } from './labLines';
import { finished, jar, LOOKS, tone } from './labLooks';
import { lines } from './labMoves';
import {
  bayAt, BENCH, CONTROL, DESK, endOf, gateOf, glassOf, HOUSE, jarred, JARS, labRoom, lampsAt, levelBoard, linesOf, postsAt, RACK, REACTOR, reactorAt, ROSTER, shelved, shownOf, TABLE, TANK, wheelsAt,
} from './labPlan';
import { openings, terraces, yard } from './labShell';
import { lineLamps, siteProps } from './labWorks';
import { hue } from './machines';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';
import { boards, pumpDesk } from './waterLine';
import { serviceLamp } from './waterWorks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;

export const labPlace = (level: number): Place => ({ room: labRoom(level), start: 15.6, narrow: 15.4 });

export function* buildLab(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.lab!, lit = plan.active, on = Number(lit), { recipe } = facts, e = endOf(level), { deep, clear } = LOOKS[recipe];
  const room = labRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), board = levelBoard(level), under = lampsAt(level), ways = postsAt(level), bays = linesOf(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const white = '#dfe6e8', cobalt = '#3a68c4', brass = '#b58a3c';
    g.line(cobalt, [0, -1.7], [L, -1.7], 0.1);
    g.line(white, [0, -3.75], [L, -3.75], 0.1, [1.25, 0.56]);
    // The clean side: only its crew goes past this line.
    g.line(brass, [2, -8.6], [e + 7.1, -8.6], 0.09);
    for (const i of bays) g.ring(brass, reactorAt(i).x, REACTOR.z, 1.42, 0.09);
    for (const s of [-1.6, 1.6]) g.line(white, [gate.x + s, -7.6], [gate.x + s, -D], 0.11);
  });
  yield;
  yield* hall(root, m, room, [...glassOf(level), gate], paint, { wall: 0x66737c, low: 0x2b343b }, -7.2);
  yield* cutFrame(root, m, room, [CORE_CUT, ...bays.slice(1).map((i) => bayAt(i) - 0.2), L - 5], lit, 17, true);
  const shell = new Kit();
  openings(shell, level, lit); terraces(shell, level);
  root.add(m.mesh(shell, 'Gate and glass'));
  if (lit) yard(stage, root, level);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const lamps = new Kit();
  for (let x = 2.8, i = 0; x < L - 1; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4, colour = i % 3 === 1 ? hue.cool : hue.white;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, colour, 11 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    if (i % 2) glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.2), color: 0xe6f2ff, power: on * 28 });
  }
  // Each liquor lights what stands round it.
  for (const i of bays) glows.push({ at: new T.Vector3(reactorAt(i).x, reactorAt(i).deck + 1, REACTOR.z + 2.2), color: clear, power: on * 24 });
  services(lamps, level, H, recipe, on);
  root.add(m.mesh(lamps, 'Services'));
  yield;
  const left = new Kit();
  jarRack(left, on); core(left, level, on);
  for (const i of bays) dosing(left, i, recipe, on);
  root.add(m.mesh(left, 'Stocks and cabins'));
  yield;
  const tall = new Kit();
  for (const i of bays) reactor(tall, plates, i, recipe, on);
  mains(tall, level, recipe, on);
  root.add(m.mesh(tall, 'Reactors'));
  yield;
  const right = new Kit(), rack = e + RACK.dx, bench = e + BENCH.dx;
  for (const i of bays) filler(right, i, recipe, on);
  packing(right, plates, level, on); packRack(right, rack, on); controlTable(right, level, recipe, on); benchFrame(right, bench, on);
  root.add(m.mesh(right, 'Filling and racks'));
  yield;
  const work = new Kit();
  posts(work, level, recipe, on);
  boards(work, plates, level, board, on, canUpgrade, ROSTER);
  pumpDesk(work, on, DESK, 'control desk');
  for (const side of ['front', 'back'] as const) under[side].forEach((lamp, i) => serviceLamp(work, { post: ways[side][i]!, lamp }));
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
  const jars = stock('Jars', (k) => jar(k, recipe, on), jarred), medicine = stock('Medicine', (k) => finished(k, recipe), shelved.map((p) => ({ ...p, x: rack + p.x })));
  root.add(plates.mesh(m.noise));
  yield;
  spot('bulk-water', [TANK.x - TANK.width / 2, 0, TANK.z - TANK.width / 2], [TANK.x + TANK.width / 2, TANK.height, TANK.z + TANK.width * 0.44 + 0.2], [TANK.x, 2.8, TANK.z + 1.3]);
  spot('bulk-' + facts.feeds[1]!.resource, [JARS.x - JARS.width / 2, 0, JARS.z - JARS.depth / 2], [JARS.x + JARS.width / 2, JARS.top, JARS.z + JARS.depth / 2], [JARS.x, 2.4, JARS.z + 0.3]);
  spot('bulk-' + facts.product.resource, [rack - RACK.width / 2, 0, RACK.z - RACK.depth / 2], [rack + RACK.width / 2, RACK.top, RACK.z + RACK.depth / 2], [rack, 2.3, RACK.z + 0.42]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  for (const i of bays) {
    const { x, deck, lid } = reactorAt(i), t = bayAt(i) + TABLE.dx, r = REACTOR.deck;
    spot('desk-reactor', [x - r, 0, REACTOR.z - r], [x + r, lid + 0.3, REACTOR.z + r], [x, deck + 1.05, REACTOR.z + 0.95]);
    spot('desk-control', [t - HOUSE.half, 0, TABLE.z - HOUSE.back], [t + HOUSE.half, HOUSE.top, TABLE.z + TABLE.radius], [t, 1.75, TABLE.z]);
  }
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-control', [e + CONTROL.dx - CONTROL.width / 2, 0, CONTROL.z - CONTROL.depth / 2], [e + CONTROL.dx + CONTROL.width / 2, 1.8, CONTROL.z + CONTROL.depth / 2], [e + CONTROL.dx, 1.6, CONTROL.z]);
  spot('bench', [bench - BENCH.width / 2, 0, BENCH.z - BENCH.rail], [bench + BENCH.width / 2, BENCH.high, BENCH.z + BENCH.rail], [bench, 1.7, BENCH.z + 0.6]);
  const lenses = lineLamps(m, root, level);
  settle(root);
  yield;

  const heard = new Chorus(), making = !!facts.bench?.making, tools = new Map<string, Tool>(), pose = lines(m, root, heard, level, recipe, on);
  yield;
  const { pose: hoop, progress } = yield* workbench(stage, root, heard, level, facts.bench);
  const shift = labShift(level, plan.id, making);
  wheelsAt(level).forEach((post, i) => tools.set('line ' + i, valveWheel(m, root, heard, 'Valve ' + i, post, i ? deep : tone.cobalt)));
  let pace = facts.pace, crew: Crew | undefined;
  /** A stop, a start, another pace, other stores or a further step of the article: lamps, glasses, racks, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.lab!;
    pace = f.pace;
    let changed = lenses(f, lit);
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
  pose(0, pace, true); hoop(0, making);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a lab'); }, heard, tools);
    team.every((_, dt) => { pose(dt, pace); hoop(dt, making); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = ({ x, y, z }: { x: number; y: number; z: number }) => new T.Vector3(x, y - 0.1, z), [first, ...others] = [...under.front, ...under.back];
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: lampAt(first!), color: hue.warm, power: SERVICE_POWER, also: others.map(lampAt) } } : {}),
    openings: lit ? [gate, ...glassOf(level)].map((g) => ({ at: new T.Vector3(g.x, g.height / 2, -D), half: new T.Vector2(g.width / 2, g.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xcfeaff), power: g === gate ? 1.4 : 0.8 })) : [],
  };
}
/** Where the first post of the cut front stands. */
const CORE_CUT = 8.9;
