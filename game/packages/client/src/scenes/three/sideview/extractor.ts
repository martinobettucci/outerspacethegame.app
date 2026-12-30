/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { cuts } from '../architecture/factoryCycles';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { armPosts, collector, footing, moving, spires, stumps, tint, towers } from './crystalLines';
import { isCrystal } from './crystalLooks';
import { crystalShift } from './crystalCrew';
import { armsOf, baysOf, BED, CABIN, crystalRoom, DESK, DUTY, dutyAt, gateOf, goodsAt, PLATE, RACK, ROLLS, ROSTER, SORTER, STORE, WASHER } from './crystalPlan';
import { bay, boards, cabin, dutyLamps, jetPost, racked } from './crystalPosts';
import { sight, sightStand } from './crystalTools';
import { lineLamps, siteProps } from './crystalWorks';
import { vessel } from './depotVessels';
import { cutFrame, hall, highBay, markings, Plates, trim } from './frame';
import { yard } from './homesShell';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { container } from './mineLooks';
import { vista } from './port';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamps under which the crew waits. [TUNE] */
const SERVICE_POWER = 44;

export const extractorPlace = (level: number): Place => ({ room: crystalRoom(level), start: 10.6, narrow: 9.6 });

export function* buildExtractor(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.crystal!, lit = plan.active, on = Number(lit), kind = isCrystal(facts.resource) ? facts.resource : 'crystal_temperate';
  const room = crystalRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), bays = baysOf(level), goods = goodsAt(level), canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', amber = '#db982c', red = '#c8452c';
    g.line(amber, [0, -0.62], [L, -0.62], 0.1);
    // Nobody crosses this line: the beams work behind it.
    g.ring(red, BED.x, BED.z, 4.25, 0.12);
    g.hatch(red, BED.x - 4.4, -3.75, 8.8, 0.42, 0.5);
    g.line(white, [13.4, -5.95], [L - 6.6, -5.95], 0.08, [1.25, 0.56]);
    for (const s of [-1.7, 1.7]) g.line(white, [gate.x + s, -6.2], [gate.x + s, -D], 0.11);
    bays.forEach((x, i) => g.text(white, String(i + 1).padStart(2, '0'), x + 1.7, -7.9, 0.8));
  });
  yield;
  yield* hall(root, m, room, [gate], paint, { wall: 0x4d5a66, low: 0x35414b }, -7.2);
  yield* cutFrame(root, m, room, [17.4, ...bays, L - 6.4], lit, 29, true);
  const shell = new Kit();
  shell.part('gate frame', () => {
    trim(shell, gate, -D, 0x4d5d5c, 0.91);
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      shell.box('machine', 0x4d5d5c, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 5; j++) shell.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 1.09], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    shell.rod('steel', 0x647177, [gate.x - gate.width / 2 - 0.4, gate.height + 0.35, -D + 0.95], [gate.x + gate.width / 2 + 0.4, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) shell.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  root.add(m.mesh(shell, 'Gate'));
  if (lit) {
    const out = new Kit();
    yard(out, L, stage.climate, stage.evening ? 1 : 0.15, 130);
    // Far hills close the view where the ground ends and the sky begins.
    out.part('yard', () => { for (let i = 0; i < 12; i++) out.box('rock', i % 2 ? 0x59606a : 0x656b70, [L / 2 + (i - 5.5) * (L + 110) / 11, 0.9, -D - 71 + (i % 3)], [(L + 110) / 9, 4.2 + 1.3 * ((i * 5) % 3), 2.4], { bevel: 0.4 }); });
    const ground = m.mesh(out, 'Yard');
    ground.traverse((o) => { o.castShadow = false; });
    root.add(ground, vista(m, L, D, stage));
  }
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const services = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4, colour = i % 3 === 1 ? hue.warm : hue.white;
    services.part('hall light ' + i, () => highBay(services, x, y, z, H - 0.23, colour, 11 * on));
    pools.push(new T.Vector3(x, y - 0.3, z)); shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    if (Math.abs(x - BED.x) > 3) glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.9), color: i % 2 ? 0x9edaff : 0xffe6be, power: on * 28 });
  }
  // The deposit lights what stands round it in its own colour.
  glows.unshift({ at: new T.Vector3(BED.x, 2.6, BED.z + 2.9), color: cuts[kind].tip, power: on * (facts.left > 0 ? 30 : 6) });
  dutyLamps(services, level, H);
  root.add(m.mesh(services, 'Services'));
  yield;
  const bed = new Kit();
  footing(bed); stumps(bed, kind, level); armPosts(bed, level);
  root.add(m.mesh(bed, 'Deposit'));
  const rock = spires(m, kind, level, facts.left);
  root.add(...rock.groups);
  yield;
  const line = new Kit();
  collector(line, on); towers(line, level, on);
  root.add(m.mesh(line, 'Collector'));
  yield;
  const posts = new Kit();
  cabin(posts, on); boards(posts, plates, level, on, canUpgrade); jetPost(posts);
  const { shift, tools: gear } = crystalShift(level, plan.id);
  for (const t of gear) if (t.kind === 'sight') sightStand(posts, t.post);
  siteProps(posts, facts, level, lit);
  yield;
  bays.forEach((x0, i) => bay(posts, x0, i, kind, i > 0, on));
  posts.at([goods.x, 0, goods.z], 0, (k) => container(k, facts.resource, on));
  root.add(m.mesh(posts, 'Work posts'));
  yield;
  const vessels = new Kit(), glasses = bays.map((x0, i) => {
    const { x, z, width: w, height: h } = STORE, at = x0 + x;
    spot('bulk-' + facts.resource, [at - w / 2, 0, z - w / 2], [at + w / 2, h, z + w * 0.44 + 0.2], [at, h * 0.56, z + w * 0.44 + 0.1]);
    spot('bulk-' + facts.resource, [x0 + RACK.x - RACK.wide / 2, 0, RACK.z - RACK.deep / 2], [x0 + RACK.x + RACK.wide / 2, 2.64, RACK.z + RACK.deep / 2 + 0.05], [x0 + RACK.x, 2.3, RACK.z + RACK.deep / 2]);
    return vessel(vessels, plates, { resource: facts.resource, kind: 'bin', x: at, y: 0, z, width: w, height: h }, i + 1, lit, root, m);
  });
  root.add(m.mesh(vessels, 'Vessels'));
  const laid = racked(m, root, bays, kind, facts.share);
  yield;
  spot('bulk-' + facts.resource, [goods.x - 0.95, 0, goods.z - 0.57], [goods.x + 0.95, 1.57, goods.z + 0.58], [goods.x, 1.4, goods.z + 0.5]);
  spot('desk-spires', [BED.x - 2, 1.1, BED.z - 2], [BED.x + 2, 4.75, BED.z + 2], [BED.x, 2.1, BED.z + 1.7]);
  spot('desk-beams', [CABIN.from, 0, CABIN.back], [CABIN.to, CABIN.top, CABIN.front], [DESK.x, 2.3, CABIN.front - 0.1]);
  for (const { x, z } of armsOf(level).slice(0, 2)) spot('desk-beams', [x - 0.45, 0, z - 0.45], [x + 0.45, 3.4, z + 0.45], [x, 2.35, z + 0.3]);
  spot('desk-beams', [WASHER.from, 0, WASHER.far], [WASHER.to, WASHER.top, WASHER.near], [WASHER.from + 0.7, 1.95, WASHER.near]);
  spot('desk-beams', [SORTER.from, 0, ROLLS.z - 0.85], [SORTER.to, 1.05, SORTER.front], [SORTER.from + 0.5, 0.8, SORTER.front]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [PLATE.x - 0.58, 0, PLATE.z - 0.32], [PLATE.x + 0.58, 2.18, PLATE.z + 0.32], [PLATE.x, 2.1, PLATE.z]);
  root.add(plates.mesh(m.noise));
  const lamps = lineLamps(m, root, level);
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, kind, on), tools = new Map<string, Tool>();
  yield;
  for (const { id, kind: what, post, name } of gear) tools.set(id, what === 'sight' ? sight(m, root, post) : valveWheel(m, root, heard, name, post, tint.brass));
  let { pace, left } = facts, crew: Crew | undefined;
  /** A stop, a start, another pace or a smaller deposit: lamps, glasses, racks, spires, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.crystal!;
    ({ pace, left } = f);
    let changed = lamps(f, lit);
    for (const glass of glasses) changed = glass(f.share) || changed;
    changed = laid(f.share) || changed;
    changed = rock.read(f.left) || changed;
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, pace, left, true);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0, pace, left);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in an extractor'); }, heard, tools);
    team.every((_, dt) => pose(dt, pace, left));
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const under = dutyAt(level).map((x) => new T.Vector3(x, DUTY.y - 0.1, DUTY.z));
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: under[0]!, color: hue.warm, power: SERVICE_POWER, also: under.slice(1) } } : {}),
    openings: lit ? [{ at: new T.Vector3(gate.x, gate.height / 2, -D), half: new T.Vector2(gate.width / 2, gate.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: 1.4 }] : [],
  };
}
