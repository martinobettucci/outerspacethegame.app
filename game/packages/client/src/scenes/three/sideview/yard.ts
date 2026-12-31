/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §§14.231, 14.237 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { buildGear } from '../props';
import { bake } from './bake';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue, stand } from './machines';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, standsBy } from './standby';
import { STAND_TOP } from './storeCrew';
import type { Tool } from './tools';
import { boards, pumpDesk } from './waterLine';
import { serviceLamp } from './waterWorks';
import { armOf } from './workshopArm';
import { fuelCell, shine } from './workshopLooks';
import { benchAt, ROUND, TOOL_ARM } from './workshopPlan';
import { easel, easelTool, handTorch, yardShift } from './yardCrew';
import { gantry, gaugeRail, portal, rollStand } from './yardGantry';
import { yardHull, type Built } from './yardHull';
import { BAY, BAYS, beamOf, BENCH, consolesAt, CRANE, DECK, deskAt, easelsAt, HOUSE, KEEL, LAMP, lampsAt, levelBoard, PORTAL, ROLLS, roofOver, ROSTER, seamAt, shownOf, SLIP, slipOf, STAND, standsAt, stepOf, sternOf, stockAt, tailOf, TOWER, towerOf, WALL, yardRoom } from './yardPlan';
import { controlHouse, deck, ground, jibCrane, services, towerCrane } from './yardShell';
import { bays, console as consoleDesk, engineStand, heavySlab, lightPlates, yardBench } from './yardStores';
import { siteProps, yardLamps } from './yardWorks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;
/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;
/** The yard is higher than other places, so the widest screens see further to both sides. */
const WIDER = 40;

/** The first view holds the whole hull and the portal over it. Where the screen is too narrow it opens on the bow. */
export const yardPlace = (level: number): Place => ({ room: yardRoom(level), start: 24, narrow: 22, deep: DECK });

export function* buildYard(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, library } = stage, level = levelOf(plan.level), facts = plan.yard!, lit = plan.active, on = Number(lit), t = tailOf(level), s = sternOf(level);
  const room = yardRoom(level), { length: L, depth: D } = room, board = levelBoard(level), desk = deskAt(), under = lampsAt(level), big = level > 2;
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), benchX = t + BENCH.dx;
  // Without a hull the portal is parked over the stern end, clear of the bare slip.
  const station = facts.hull && facts.hull.stage !== 'keel' ? SLIP.bow : facts.hull ? SLIP.bow + slipOf(level) * seamAt('frames', 1) : s - 0.6;
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', ochre = '#c98f35', cobalt = '#5f86d6', plate = '#3b4147';
    g.line(ochre, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.75], [L, -3.75], 0.1, [1.25, 0.56]);
    // Under the crane nobody stands: the strip is hatched from the bays to the stern.
    g.hatch('#b98a2a', 6.6, CRANE.far, s - 5, CRANE.near - CRANE.far, 1.1);
    for (const z of [CRANE.near, CRANE.far]) g.line(ochre, [6.6, z], [s + 1.6, z], 0.09);
    for (const x of [benchX - 1.6, benchX + 1.9]) g.line(ochre, [x, -6], [x, -9.6], 0.08);
    // Seams of the plates of the deck, then the slip with its middle line and its metres.
    for (let x = 2.6; x < L; x += 2.6) g.line(plate, [x, -D], [x, x < stepOf(level) ? WALL.slip : WALL.room], 0.035);
    for (let z = -11; z > -D; z -= 2.6) g.line(plate, [0, z], [L, z], 0.02);
    g.frame(cobalt, SLIP.bow - 1.4, SLIP.z - 7.7, slipOf(level) + 2.6, 15.2, 0.14);
    g.line(cobalt, [SLIP.bow - 1.4, SLIP.z], [s + 1.2, SLIP.z], 0.05, [0.8, 0.5]);
    for (let i = 0; i <= slipOf(level); i += 5) g.text(white, String(i), SLIP.bow + i, -10.6, 0.7);
    g.fill('#7d8488', HOUSE.from, HOUSE.back, HOUSE.to - HOUSE.from, HOUSE.front - HOUSE.back);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 31, true, true);
  const floor = new Kit(), land = new Kit();
  ground(floor, level); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, SLIP.bow + slipOf(level) / 2);
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, { ...room, length: L + 2 * WIDER }), stars = starField(room);
  sky.mesh.position.x -= WIDER;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  // What stands on the deck is drawn from the deck up.
  const upon = new T.Group();
  upon.name = 'Slip'; upon.position.y = DECK; root.add(upon);
  const plates = new Plates(), shell = new Kit();
  controlHouse(shell, level, on); upon.add(m.mesh(shell, 'Control house'));
  yield 'walls';

  const marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  // The lamps of the tower crane light the slip, small ones the foot of the deck.
  const warm = 0xffcf94, cold = 0xdfeaff, high = DECK + towerOf(level) - 1;
  const lamps = { pools: [0.45, 0.72, 0.95].map((d) => ({ at: new T.Vector3(TOWER.x + TOWER.reach * d * Math.SQRT1_2, Math.min(high, 17), TOWER.z + TOWER.reach * d * Math.SQRT1_2), color: new T.Color(cold), power: on * 420 })), glows: [] };
  for (let x = 15.6; x < t; x += 7.8) glows.push({ at: new T.Vector3(x, 1.7, WALL.slip + 1.3), color: warm, power: on * 13 });
  for (let x = stepOf(level) + 3.4; x < L; x += 7.8) glows.push({ at: new T.Vector3(x, 1.7, WALL.room + 1.3), color: warm, power: on * 13 });
  glows.push({ at: new T.Vector3((HOUSE.from + HOUSE.to) / 2, DECK + 2.1, HOUSE.front - 1.4), color: warm, power: on * 18 }, { at: new T.Vector3(benchX, 3.6, BENCH.z + 1.2), color: warm, power: on * 15 }, { at: new T.Vector3(BAYS[0].x, 2.6, BAY.z + 1.6), color: warm, power: on * 10 });
  yield;
  const left = new Kit();
  bays(left, plates, on);
  for (const q of standsAt) left.part('stand', () => left.at([q.x, 0, q.z], 0, (k) => stand(k, STAND_TOP)));
  root.add(m.mesh(left, 'Stores'));
  yield;

  const built: Built | null = facts.hull ? yield* yardHull(m, upon, level, facts.hull, facts.engine, (o) => library.finish(o)) : null;
  const stationed = built && facts.hull!.stage !== 'keel' ? built.seam - PORTAL.arm : station;
  yield;
  const works = new Kit();
  portal(works, stationed, level, on);
  if (big) gaugeRail(works, level);
  upon.add(m.mesh(works, 'Portal'));
  yield;
  const frame = new Kit();
  deck(frame, plates, level, on, stationed); services(frame, level, on);
  if (level > 1) rollStand(frame, t + ROLLS.dx, on);
  root.add(m.mesh(frame, 'Deck works'));
  yield;
  const cranes = new Kit();
  jibCrane(cranes, level, on); towerCrane(cranes, level, on);
  root.add(m.mesh(cranes, 'Cranes'));
  yield;
  const right = new Kit(), consoles = consolesAt(level);
  engineStand(right, t + STAND.dx, facts.engine, facts.hull?.stage !== 'engine' && facts.hull?.stage !== 'closed', on);
  yardBench(right, benchX, on);
  consoleDesk(right, consoles.engine, on); consoleDesk(right, consoles.bench, on);
  if (level > 1) consoleDesk(right, consoles.rolls, on);
  for (const post of easelsAt(level)) easel(right, post, on);
  root.add(m.mesh(right, 'Engine and bench'));
  yield;
  const posts = new Kit();
  boards(posts, plates, level, board, on, canUpgrade, ROSTER);
  pumpDesk(posts, on, desk, 'control desk');
  for (const l of under.front) serviceLamp(posts, { post: { x: l.post, z: LAMP.post }, lamp: { x: l.x, y: LAMP.y, z: LAMP.z } });
  serviceLamp(posts, { post: { x: under.engine.post, z: LAMP.engine - 0.6 }, lamp: { x: under.engine.x - 0.7, y: LAMP.high, z: LAMP.engine } });
  siteProps(posts, level, facts, lit);
  root.add(m.mesh(posts, 'Work posts'));
  const above = new Kit();
  for (const [l, z] of [[under.bow, LAMP.bow], [under.stern, LAMP.stern]] as const) serviceLamp(above, { post: { x: l.post, z: z - 0.6 }, lamp: { x: l.x, y: LAMP.high, z } });
  above.part('service lamp', () => above.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [under.house.x, HOUSE.under - 0.21, LAMP.house], [under.house.x, HOUSE.under - 0.18, LAMP.house], 0.24, 0.24, 18));
  upon.add(m.mesh(above, 'Deck lamps'));
  yield;

  const stock = (name: string, part: string, draw: (k: Kit) => void, bay: number) => {
    const k = new Kit(), places = stockAt(bay);
    k.part(part, () => draw(k));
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
  const stocks = [stock('Light steel', 'light steel', lightPlates, 0), stock('Heavy steel', 'heavy steel', heavySlab, 1), stock('Fuel cells', 'fuel cells', (k) => fuelCell(k, on), 2)];
  const strip = new Kit();
  strip.part('progress lamps', () => strip.box('beacon', shine(0x7affbb, 2.6), [0, 0, 0], [0.15, 0.1, 0.01], { bevel: 0 }));
  const done = m.copies(strip, 'Progress lamps', Array.from({ length: BENCH.marks }, (_, i) => new T.Matrix4().makeTranslation(benchX + (i - (BENCH.marks - 1) / 2) * 0.19, 0.24, BENCH.z + BENCH.depth / 2 - 0.062)));
  root.add(done);
  let steps = -1;
  const progress = (share: number) => { const count = shownOf(share, BENCH.marks); if (count === steps) return false; steps = count; done.userData.shown = count; for (const o of done.children) { (o as T.InstancedMesh).count = count; o.visible = count > 0; } return true; };
  root.add(plates.mesh(m.noise));
  yield;
  ['steel_l', 'steel_h', 'fuel_cells'].forEach((good, i) => { const { x, width: w } = BAYS[i]!; spot('bulk-' + good, [x - w / 2, 0, CRANE.z - 0.4], [x + w / 2, BAY.top + 0.64, BAY.z + BAY.depth / 2], [x, BAY.top + 0.55, BAY.z]); });
  const [low, top3] = built ? [built.low, built.high] : [[SLIP.bow, 0, SLIP.z - 3], [s, 1.2, SLIP.z + 3]] as const;
  spot('slip', [low[0], low[1] + DECK, low[2]], [top3[0], top3[1] + DECK, top3[2]], [(low[0] + top3[0]) / 2, DECK + (built ? Math.min(top3[1] * 0.6 + 1, 7) : 1.2), SLIP.z]);
  spot('desk-engine', [t + STAND.dx - 1.7, 0, STAND.z - 0.9], [t + STAND.dx + 1.7, 2.3, STAND.z + 0.9], [t + STAND.dx, 2.2, STAND.z]);
  spot('bench', [benchX - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [benchX + BENCH.width / 2, 2, BENCH.z + BENCH.depth / 2], [benchX, 1.9, BENCH.z]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  let top = 1.2;
  if (facts.bench) {
    // One unit of the model is one metre, as on the shelves of the warehouse.
    const g = buildGear(facts.bench.item), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y;
    h.add(g); h.name = 'Article'; h.position.set(benchX, BENCH.top + 0.002, BENCH.z);
    top = BENCH.top + box.max.y - box.min.y;
    h.updateMatrixWorld(true);
    yield;
    yield* bake(h);
    root.add(h); library.finish(h);
  }
  // The belly of the plates keeps the rain off what lies under it.
  const belly = built && facts.hull && !['keel', 'frames'].includes(facts.hull.stage) ? { from: SLIP.bow, to: facts.hull.stage === 'plates' ? built.seam : built.high[0], near: built.high[2], far: built.low[2], y: DECK + KEEL[facts.hull.size] } : null;
  const shelter = (x: number, z: number) => roofOver(level, x, z, belly), falls = [weather(room, shelter), weather(room, (x, z) => (shelter(x, z) ?? 0) - FALL_TOP)];
  // One fall over the other: the rain comes from over the cranes.
  falls[1]!.group.position.y = FALL_TOP;
  root.add(...falls.map((f) => f.group));
  const lenses = yardLamps(m, root, level), heard = new Chorus();
  settle(root);
  yield;

  const machines = gantry(m, root, heard, level, facts, built, stationed, on);
  glows.push(machines.light);
  yield;
  const arm = armOf(m, root, benchX, TOOL_ARM, facts.bench ? on : 0, 'Tool arm', 'lens');
  const tools = new Map<string, Tool>(), torches = easelsAt(level).map((post, i) => { const tool = handTorch(m, root, heard, post, easelTool(i)); tools.set(easelTool(i), tool); return tool; });
  yield;
  let pace = 0, craft = 0, clock = 5, speed = 0, first = true, crew: Crew | undefined, seconds = 0, outside = '';
  const pose = (time: number, dt: number, direct = false) => {
    seconds = time; for (const f of falls) f.pose(time);
    machines.pose(time, dt, pace, direct);
    speed = first || direct ? craft : glide(speed, craft, dt);
    first = false; clock += dt * speed;
    const a = benchAt(clock);
    if (!facts.bench) arm([0, 2.1, -8.75]);
    else { arm([a.x, top + ROUND.gap, BENCH.z + a.z]); heard.motor('tool arm', 'room/finish', [benchX + a.x, top, BENCH.z], Math.hypot(heard.speed('arm x', a.x), heard.speed('arm z', a.z)), 0.2, 0.22); }
    for (const torch of torches) torch.tick(time, dt, pace > 0);
  };
  /** A stop, a start, another pace or other stocks: lamps, bays, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.yard!;
    pace = lit ? f.main : 0; craft = lit ? f.side : 0;
    let changed = lenses(f, lit);
    const now = JSON.stringify(f.outside);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    stocks.forEach((put, i) => { changed = put(f.feeds[i]!.share) || changed; });
    changed = progress(f.bench?.done ?? 0) || changed;
    changed = !!crew?.traffic.rest(standsBy(next), direct) || changed;
    if (direct) pose(0, 0, true);
    return changed;
  }
  read(plan);
  pose(0, 0, true);
  yield;
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; for (const f of falls) f.pose(seconds); };
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, yardShift(level, plan.id, facts), crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a shipyard'); }, heard, tools);
    team.every((time, dt) => pose(time, dt));
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = (x: number, y: number, z: number) => new T.Vector3(x, y - 0.1, z), [one, ...others] = under.front;
  return {
    marks, shafts, pools, glows, lamps, heard, tick, read,
    ...(lit ? { service: { at: lampAt(one!.x, LAMP.y, LAMP.z), color: hue.warm, power: SERVICE_POWER, also: [...others.map((l) => lampAt(l.x, LAMP.y, LAMP.z)), lampAt(under.bow.x, DECK + LAMP.high, LAMP.bow), lampAt(under.stern.x, DECK + LAMP.high, LAMP.stern), lampAt(under.engine.x - 0.7, LAMP.high, LAMP.engine), lampAt(under.house.x, DECK + HOUSE.under - 0.25, LAMP.house)] } } : {}),
    openings: [],
  };
}
