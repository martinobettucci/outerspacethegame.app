/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 | docs/ANIMATION.md §40 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { cuts } from '../architecture/factoryCycles';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { armPosts, footing, spires, stumps } from './crystalBed';
import { crystalShift } from './crystalCrew';
import { collector, moving, towers } from './crystalLines';
import { isCrystal, tint } from './crystalLooks';
import {
  ALOFT, armsOf, baysOf, BED, CABIN, crystalRoom, DESK, DUTY, dutyAt, GALLERY, gateOf, goodsAt, JOIN, LINE_ROOF, PLATE, RACK, ROLLS, ROSTER, roofOver, SORTER, STORE, WASHER, YARD,
} from './crystalPlan';
import { bay, boards, cabin, jetPost, racked } from './crystalPosts';
import { covers, dutyLamps, gallery, LIMIT, roots, terrain } from './crystalShell';
import { sight, sightStand } from './crystalTools';
import { lineLamps, siteProps } from './crystalWorks';
import { vessel } from './depotVessels';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { container } from './mineLooks';
import { grounds, sideOf, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamps under which the crew waits. [TUNE] */
const SERVICE_POWER = 26;
/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;

/** The first view holds the foot of the spires, an arm at work and the washing. Where the screen is too narrow it opens on the bed. */
export const extractorPlace = (level: number): Place => ({ room: crystalRoom(level), start: 13.5, narrow: 11.6 });

export function* buildExtractor(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.crystal!, lit = plan.active, on = Number(lit), kind = isCrystal(facts.resource) ? facts.resource : 'crystal_temperate';
  const room = crystalRoom(level), { length: L, depth: D } = room, gate = gateOf(level), bays = baysOf(level), goods = goodsAt(level), canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', amber = '#db982c', red = '#c8452c', seam = '#43484b';
    // Seams of the slabs of the terrace.
    for (let x = 3; x < L; x += 3) g.line(seam, [x, 0], [x, x < JOIN ? -D : -YARD], 0.03);
    for (let z = -3; z > -D; z -= 3) g.line(seam, [0, z], [z > -YARD ? L : JOIN, z], 0.03);
    g.line(amber, [0, -0.62], [L, -0.62], 0.1);
    // Nobody crosses this line: the beams work behind it.
    for (let i = 1; i < LIMIT.length; i++) g.line(red, LIMIT[i - 1]!, LIMIT[i]!, 0.12);
    g.line(white, [6.6, -5.05], [L - 6.6, -5.05], 0.06, [1.25, 0.56]);
    for (const s of [-1.7, 1.7]) g.line(white, [gate.x + s, -6.2], [gate.x + s, -YARD], 0.11);
    bays.forEach((x, i) => g.text(white, String(i + 1).padStart(2, '0'), x + 1.7, -7.9, 0.8));
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 29, true, true);
  const floor = new Kit();
  terrain(floor, level, plan.climate ?? 'temperate', on);
  root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  const land = new Kit(), side = sideOf(room);
  grounds(land, room, stage.climate, BED.x, side);
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, room, side), stars = starField(room);
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const high = new Kit();
  towers(high, level, on);
  root.add(m.mesh(high, 'Towers'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>();
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const bed = new Kit();
  footing(bed, level, on); stumps(bed, kind, level); armPosts(bed, level);
  root.add(m.mesh(bed, 'Deposit'));
  const rock = spires(m, kind, level, facts.left), below = roots(m, root, kind, facts.left);
  root.add(...rock.groups);
  yield;
  const line = new Kit();
  collector(line, on);
  root.add(m.mesh(line, 'Collector'));
  yield;
  const roofs = new Kit();
  covers(roofs, level, on); dutyLamps(roofs, level);
  root.add(m.mesh(roofs, 'Canopies'));
  yield;
  const posts = new Kit();
  gallery(posts, on); cabin(posts, on); boards(posts, plates, level, on, canUpgrade); jetPost(posts);
  const { shift, tools: gear } = crystalShift(level, plan.id);
  for (const t of gear) if (t.kind === 'sight') sightStand(posts, t.post);
  siteProps(posts, facts, level, lit);
  yield;
  bays.forEach((x0, i) => bay(posts, x0, i, kind, i > 0, on));
  // The load waits on its round plate.
  posts.part('round plate', () => { posts.rod('steel', 0x8a9499, [goods.x, 0.004, goods.z], [goods.x, 0.1, goods.z], 1.22, 1.18, 40); posts.rod('paint', tint.brass, [goods.x, 0.03, goods.z], [goods.x, 0.07, goods.z], 1.25, 1.25, 40); });
  posts.at([goods.x, 0.1, goods.z], 0, (k) => container(k, facts.resource, on));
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
  spot('bulk-' + facts.resource, [goods.x - 1.2, 0, goods.z - 1.2], [goods.x + 1.2, 1.7, goods.z + 1.2], [goods.x, 1.5, goods.z + 0.5]);
  // The marker of the spires hangs at the front corner of the bed, over the line: they are far too tall for it.
  spot('desk-spires', [BED.x - 6.6, BED.low, BED.z - 6.6], [BED.x + 6.6, 11, BED.z + BED.outer], [BED.x, BED.deck + 0.35, BED.z + BED.outer]);
  spot('desk-beams', [CABIN.from, 0, CABIN.back], [CABIN.to, CABIN.top, CABIN.front], [DESK.x, 2.3, CABIN.front - 0.1]);
  for (const { x, z } of armsOf(level).slice(0, 2)) spot('desk-beams', [x - 1.4, 0, z - 1.4], [x + 1.4, 4.4, z + 1.4], [x, 2.6, z + 1.1]);
  spot('desk-beams', [WASHER.from, 0, WASHER.far], [WASHER.to, WASHER.top, WASHER.near], [WASHER.from + 0.9, 1.5, WASHER.near]);
  spot('desk-beams', [SORTER.from, 0, ROLLS.z - 0.85], [SORTER.to, 1.05, SORTER.front], [SORTER.from + 0.5, 0.8, SORTER.front]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [PLATE.x - 0.58, 0, PLATE.z - 0.32], [PLATE.x + 0.58, 2.18, PLATE.z + 0.32], [PLATE.x, 2.1, PLATE.z]);
  root.add(plates.mesh(m.noise));
  const lamps = lineLamps(m, root, level), over = (x: number, z: number) => roofOver(x, z, level), upper = room.height + 1.9 > FALL_TOP;
  const falls = [weather(room, over), ...(upper ? [weather(room, (x, z) => (over(x, z) ?? 0) - FALL_TOP)] : [])];
  if (falls[1]) falls[1].group.position.y = FALL_TOP;
  root.add(...falls.map((f) => f.group));
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, kind, on), tools = new Map<string, Tool>();
  yield;
  for (const { id, kind: what, post, name } of gear) tools.set(id, what === 'sight' ? sight(m, root, post) : valveWheel(m, root, heard, name, post, tint.brass));
  let { pace, left } = facts, crew: Crew | undefined, seconds = 0, outdoors = '';
  /** What the sky moves, whether the line runs or not. */
  const blow = (time: number) => { seconds = time; for (const f of falls) f.pose(time); };
  /** A stop, a start, another pace or a smaller deposit: lamps, glasses, racks, spires, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.crystal!;
    ({ pace, left } = f);
    let changed = lamps(f, lit);
    const now = JSON.stringify(f.outside);
    if (now !== outdoors) {
      outdoors = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    for (const glass of glasses) changed = glass(f.share) || changed;
    changed = laid(f.share) || changed;
    changed = rock.read(f.left) || changed;
    changed = below(f.left) || changed;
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
  // With nobody there, the rain goes on.
  let tick: Scene['tick'] = (dt) => blow(seconds + dt);
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in an extractor'); }, heard, tools);
    team.every((t, dt) => { blow(t); pose(dt, pace, left); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const under = dutyAt(level).map((x) => new T.Vector3(x, DUTY.y - 0.1, DUTY.z)), warm = 0xffcf94, cool = 0xbfe6f5;
  under.push(new T.Vector3(ALOFT.x, GALLERY.y + ALOFT.y - 0.1, ALOFT.z));
  const point = (x: number, y: number, z: number, color: number, power: number) => ({ at: new T.Vector3(x, y, z), color, power: on * power });
  return {
    marks, shafts: [], pools: [], heard, tick, read, openings: [],
    // Wide lamps under the long roofs. The deposit lights what stands round it in its own colour.
    lamps: { pools: [9.4, 15.6, ...bays.map((x) => x + 4.6)].map((x) => ({ at: new T.Vector3(x, LINE_ROOF.under - 0.1, -4.6), color: new T.Color(warm), power: on * 30 })), glows: [] },
    glows: [
      { at: new T.Vector3(BED.x, 7, BED.z + 5.6), color: cuts[kind].tip, power: on * (facts.left > 0 ? 110 : 6) },
      point(DESK.x, 2.7, DESK.z + 0.6, cool, 14), point((WASHER.from + WASHER.to) / 2, 2.3, WASHER.near + 1, warm, 12), point((SORTER.from + SORTER.to) / 2, 2.3, SORTER.front + 0.9, warm, 12),
      point(ROSTER.x, 2.4, ROSTER.z + 1.4, warm, 9), point(PLATE.x, 2.4, PLATE.z + 1.4, warm, 9), point(armsOf(1)[0]!.x - 2, 6, armsOf(1)[0]!.z + 3, warm, 34), point(5.2, 7, -19.5, warm, 40),
    ],
    ...(lit ? { service: { at: under[0]!, color: hue.warm, power: SERVICE_POWER, also: under.slice(1) } } : {}),
  };
}
