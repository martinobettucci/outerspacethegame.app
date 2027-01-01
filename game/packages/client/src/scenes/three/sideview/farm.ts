/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.234 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.201, 14.237 | docs/ANIMATION.md §37 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { archOver, bedMotion, boomRail, crops, dispatchBelt, harvest, mixers, nurseries, seedlings, terraces, valveBoard, walks } from './farmBeds';
import { cookPost, cooksAt, farmShift, type LinePlace } from './farmCrew';
import { hatchBox, lineMotion, linePlace, lineStore, stove, trades } from './farmLines';
import {
  BAY, CAN_POST, DESK, DRUM, farmRoom, gateOf, HALL, levelBoard, LINE, linesAt, RAKE_POST, roofOver, ROSTER, rowAt, SEEDBED, SERVICE, SICKLE_POST, SIDE_HOUSE, TERRACE, TOWER, towersAt, VALVES, WATCH, worksHouse,
} from './farmPlan';
import { greatVault, ground, houses, road, roofBed, silos, smallVault } from './farmShell';
import { sickle } from './farmTools';
import { farmLamps, refitSite, siteProps } from './farmWorks';
import { cutFrame, highBay, markings, Plates } from './frame';
import { ladle, spout, wateringCan } from './homeTools';
import { Kit, settle, type V3 } from './kit';
import { hue, shadeless, sparks, tug } from './machines';
import type { Matter } from './matter';
import { TORCH } from './crew';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, standsBy, type Source } from './standby';
import { rake, valveWheel, type Tool } from './tools';
import { chance, Streaks } from './water';
import { boards, pumpDesk } from './waterLine';
import { serviceLamp } from './waterWorks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the service lamp. [TUNE] */
const SERVICE_POWER = 48;

/** The first view stands before the terraces, with the foot of the vault and the low rooms on the right. */
export const farmPlace = (level: number): Place => ({ room: farmRoom(level), start: 20, narrow: 19.4 });

export function* buildFarm(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.farm!, lit = plan.active, on = Number(lit);
  const room = farmRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), board = levelBoard(level), at = linesAt(level);
  const places = at.map((_, i): LinePlace => (!facts.lines[i] ? 'free' : facts.lines[i]!.state === 'refit' || (facts.state === 'refit' && !facts.lines.some((l) => l.state === 'refit')) ? 'refit' : 'line'));
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), trouble = facts.damaged || facts.state === 'repair', cook = cooksAt(places);
  const paint = markings(room, (g) => {
    const green = '#6f9a5c', white = '#d6d2b7', amber = '#db982c';
    g.line(amber, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.62], [L, -3.62], 0.1, [1.25, 0.56]);
    // The way of the food, from the mixing tanks to the gate.
    g.line(green, [2.4, -5.95], [L - 1.2, -5.95], 0.14);
    for (let x = 7; x < L - 3; x += 7.4) for (const s of [-1, 1]) g.line(green, [x - 0.36, -5.95 + s * 0.32], [x + 0.36, -5.95], 0.12);
    for (const x of at) g.frame(white, x + 0.1, -6.5, LINE.width - 0.2, 2.9);
    for (const s of [-2.2, 2.2]) g.line(white, [gate.x + s, -9.4], [gate.x + s, -D], 0.11);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 17, false, true);
  const floor = new Kit(), land = new Kit(), shell = new Kit();
  ground(floor, level); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, (HALL.from + HALL.to) / 2); road(land, level);
  const yard = m.mesh(land, 'Yard'), sky = tallSky(stage, room);
  yard.traverse((o) => { o.castShadow = false; });
  root.add(yard, sky.mesh);
  yield;
  houses(shell, level, lit); greatVault(shell, on);
  if (level > 1) smallVault(shell, on);
  root.add(m.mesh(shell, 'Vaults'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Source[] = [], glows: Source[] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const services = new Kit();
  const light = (list: Source[], x: number, y: number, z: number, power: number, color: number) => list.push({ at: new T.Vector3(x, y, z), power: power * on, color: new T.Color(color) });
  // The lamps of the great vault hang from its glass bars, one in each bay.
  const bay = (HALL.to - HALL.from) / HALL.bays, hung = 8.7, z = -4.6;
  for (let i = 0; i < HALL.bays; i++) {
    const x = HALL.from + (i + 0.5) * bay, colour = i % 2 ? hue.warm : hue.white;
    services.part('pendant', () => highBay(services, x, hung, z, archOver(z) - 0.06, colour, 11 * on));
    light(pools, x, hung - 0.3, z, 95, colour);
    shafts.push({ at: new T.Vector3(x, hung - 0.1, z), color: new T.Color(colour), power: on, spread: 0.3 });
  }
  // The low rooms have the lamps of their ceilings.
  for (const x of [3, 8.8]) light(pools, x, SIDE_HOUSE.under - 0.25, z, 34, hue.warm);
  for (let x = worksHouse(level).from + 3.4; x < L - 1; x += 6.2) light(pools, x, worksHouse(level).under - 0.25, z, 46, hue.warm);
  for (let i = 0; i < TERRACE.rows; i++) for (const x of [16, 22]) light(glows, x, rowAt(i).rim + 0.95, rowAt(i).z + 0.9, 13, 0xffc4d4);
  for (const x of [5.6, ...at.map((v) => v + 4.2), L - 4]) light(glows, x, 3, -6.6, 24, 0xffe6be);
  for (const x of towersAt(level)) light(glows, x, TOWER.base + 2.4, TOWER.head + 0.9, 20, 0xd8f0b0);
  boomRail(services);
  harvest(services, level);
  root.add(m.mesh(services, 'Services'));
  yield;
  const beds = new Kit();
  mixers(beds, plates, on);
  terraces(beds, on); walks(beds, on);
  roofBed(beds, level, on); nurseries(beds, level, on);
  if (level > 2) silos(beds, plates, on);
  root.add(m.mesh(beds, 'Beds'));
  yield;
  crops(m, root, facts.lines.map((l) => l.food));
  seedlings(m, root, level);
  yield;
  const works = new Kit();
  for (const [i, x] of at.entries()) {
    linePlace(works, plates, i, x, places[i]!, facts.lines[i]?.food, on);
    if (places[i] === 'refit') refitSite(works, x, lit ? 7 : 34);
  }
  if (cook >= 0) stove(works, at[cook]!);
  dispatchBelt(works, plates, level, on);
  root.add(m.mesh(works, 'Lines'));
  yield;
  const posts = new Kit();
  boards(posts, plates, level, board, on, canUpgrade, ROSTER);
  valveBoard(posts, on);
  pumpDesk(posts, on, DESK, 'control desk');
  serviceLamp(posts, SERVICE);
  // A small duty lamp for whoever is on the steps or on the roof when the farm stops.
  for (const w of WATCH(level)) posts.part('pendant', () => { posts.rod('machine', hue.dark, [w.x, w.y + 0.02, w.z], [w.x, w.y + 0.22, w.z], 0.2, 0.09, 14); posts.rod('steel', 0x2b3035, [w.x, w.y + 0.2, w.z], [w.x, w.y + (w.y > 10 ? 0.3 : 5.29), w.z], 0.018, 0.018, 6); posts.rod('standby', new T.Color(hue.warm).multiplyScalar(9), [w.x, w.y, w.z], [w.x, w.y + 0.02, w.z], 0.16, 0.16, 14); });
  siteProps(posts, facts, lit);
  root.add(m.mesh(posts, 'Work posts'));
  yield;

  // The containers of each line, over it. All those of one good show the same stock.
  const vessels = new Kit(), { vessels: v } = LINE, stores = facts.lines.map((line, i) => {
    const x = at[i]!, set = lineStore(m, root, vessels, plates, i, x, line, places[i] === 'line', lit);
    line.feeds.forEach(({ resource }, j) => { const px = x + v.at[j]!; spot('bulk-' + resource, [px - v.width / 2, v.y + 0.02, v.z - v.width / 2], [px + v.width / 2, v.y + v.height, v.z + v.width * 0.44 + 0.2], [px, v.y + v.height * 0.62, v.z + v.width * 0.44 + 0.1]); });
    if (places[i] === 'line') { spot('bulk-' + line.product.resource, ...hatchBox(x)); spot('line-' + line.food, [x + 0.05, 0, -8.9], [x + 7.35, 2.42, -5.95], [x + 3.6, 1.9, -6.0]); }
    else { spot('line-' + line.food, [x + 0.05, 0, -9.2], [x + 8.4, 2.42, -5.7], [x + 3.2, 1.9, -5.8]); spot('bulk-' + line.product.resource, [L - BAY + 1.4, 0, -9], [L - 0.9, 2, -7.8], [L - 4.3, 1.1, -7.85]); }
    return set;
  });
  root.add(m.mesh(vessels, 'Vessels'));
  yield;
  at.forEach((x, i) => spot('free-' + (i + 1), [x + 0.3, 0, -8.9], [x + 8.4, 2.3, -6.4], [x + 4.4, 1.56, -6.5]));
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-control', [VALVES.x - 0.9, 0, VALVES.z - 0.2], [VALVES.x + 0.9, 2.3, VALVES.z + 0.4], [VALVES.x, 2.1, VALVES.z + 0.2]);
  for (let i = 0; i < TERRACE.rows; i++) { const { rim, z } = rowAt(i); spot('desk-control', [i === SEEDBED.row ? SEEDBED.to : TERRACE.from, i ? rowAt(i - 1).rim : 0, z - TERRACE.deep / 2], [TERRACE.to, rim + 1.2, z + TERRACE.deep / 2 + 0.1], [TERRACE.from + 3.2 + i * 1.8, rim + 0.4, z + TERRACE.deep / 2]); }
  spot('desk-control', [DRUM.from, 1.1, DRUM.z - 0.9], [DRUM.to, DRUM.y + 0.9, DRUM.z + 0.9], [(DRUM.from + DRUM.to) / 2, DRUM.y + 0.4, DRUM.z + 0.85]);
  for (const x of towersAt(level)) spot('desk-control', [x - TOWER.wide / 2, TOWER.base, TOWER.z - TOWER.deep / 2], [x + TOWER.wide / 2, TOWER.base + 3.9, TOWER.head + 0.1], [x, TOWER.base + 2.9, TOWER.head]);
  root.add(plates.mesh(m.noise));
  const lamps = farmLamps(m, root, places, level);
  settle(root);
  yield;

  const heard = new Chorus(), grown = bedMotion(m, root, heard, level), lines = places.map((place, i) => (place === 'line' ? lineMotion(m, root, heard, i, at[i]!, facts.lines[i]!.food) : undefined));
  const tools = new Map<string, Tool>();
  const stars = starField(room), falls = weather(room, (x, z) => roofOver(level, x, z));
  root.add(stars, falls.group);
  let now = facts, clock = 0, pace = 0, first = true, seconds = 0, above = '', crew: Crew | undefined;
  /** The beds follow the farm, each line its own output: one flywheel for each. */
  function pose(dt: number, direct = false) {
    pace = first || direct ? now.pace : glide(pace, now.pace, dt);
    first = false;
    clock += dt * pace;
    grown(clock, pace);
    lines.forEach((line, i) => line?.(dt, now.lines[i]!.pace, direct));
  }
  /** A stop, a start or another pace: the lamps, the glasses, the machines and the crew follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    now = next.farm!;
    let changed = lamps(now, lit);
    const { daylight, fall } = now.outside, key = JSON.stringify(now.outside);
    if (key !== above) {
      above = key; changed = true;
      const veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil);
      stars.visible = daylight < 0.3 && veil < 0.2;
      falls.read(fall, seconds);
    }
    stores.forEach((set, i) => { changed = set(now.lines[i]!) || changed; });
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, true);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0);
  const can = wateringCan(m, root, heard, CAN_POST);
  tools.set('feed valve', valveWheel(m, root, heard, 'Valve wheel', VALVES.post, 0x3f7f98));
  tools.set('rake', rake(m, root, heard, RAKE_POST));
  tools.set('can', can);
  tools.set('sickle', sickle(m, root, heard, SICKLE_POST));
  if (cook >= 0) { const post = cookPost(at[cook]!), spoon = ladle(m, root, heard, post); spoon.move(0, 9); tools.set('ladle', spoon); }
  can.move(0, 9);
  yield;
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; falls.pose(seconds); };
  if (plan.crew) {
    const pour = new Streaks(26, 0x8fdcf5, [0.009, 0.07, 0.009]), from = new T.Vector3(), flat = new T.Quaternion();
    root.add(pour.mesh);
    const team = crew = yield* crewOf(stage, root, farmShift(level, plan.id, places, trouble), crewShown(plan.crew, level), plan.folk, () => cart(m, facts.lines.map((l) => l.food)), heard, tools);
    team.every((t, dt) => {
      pose(dt);
      seconds = t; falls.pose(t);
      const { on: open, tool } = can.state;
      spout(tool, from);
      pour.set((i, p, q) => {
        const u = (chance(i, 1) + t * 2.4) % 1;
        p.set(from.x + (chance(i, 2) - 0.5) * 0.05, from.y - 0.04 - 0.3 * u * (0.4 + 0.6 * u), from.z - 0.02 - 0.1 * u + (chance(i, 3) - 0.5) * 0.04);
        q.copy(flat);
        return open > 0.6 + 0.35 * chance(i, 4) ? 1 : 0;
      });
    });
    const site = places.indexOf('refit');
    if (site >= 0 && team.welds) {
      const arc = sparks(), [tx, ty, tz] = TORCH.tip;
      arc.mesh.position.set(at[site]! + 2.1 - tx, ty + 0.02, -5.45 - tz);
      root.add(arc.mesh);
      team.every((t, dt) => {
        const burn = dt > 0 && Math.sin(t * 0.9) > -0.55 && Math.sin(t * 2.3 + 1) > -0.8 ? 1 : 0;
        arc.tick(t, burn);
        if (burn) heard.voice({ id: 'arc', clip: 'repair', at: arc.mesh.position.toArray(), power: 0.5 });
      });
    }
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  return {
    marks, shafts, pools: [], glows: [], lamps: { pools, glows }, heard, tick, read, openings: [],
    ...(lit ? { service: { at: new T.Vector3(SERVICE.lamp.x, SERVICE.lamp.y - 0.1, SERVICE.lamp.z), color: hue.warm, power: SERVICE_POWER, also: WATCH(level).map((w) => new T.Vector3(w.x, w.y - 0.1, w.z)) } } : {}),
  };
}

/** The tug takes the packed food of the lines to dispatch. */
function cart(m: Matter, foods: readonly (keyof typeof trades)[]) {
  const machine = tug(m, 0x8fae86), k = new Kit();
  k.part('packed food', () => {
    k.box('concrete', 0x8a6a45, [0, 0.035, 0], [1.24, 0.05, 1.3]);
    for (let i = 0; i < 4; i++) {
      const food = foods[i % foods.length]!, x = i % 2 ? 0.31 : -0.31, z = i > 1 ? 0.33 : -0.33;
      k.box('paint', trades[food].color, [x, 0.22, z], [0.56, 0.32, 0.56], { bevel: 0.02 });
      for (const s of [-0.13, 0.13]) k.at([x + s, 0.382, z], 0, trades[food].pack, 0.7);
    }
  });
  machine.bed.add(shadeless(m.mesh(k, 'Packed food')));
  return { machine, motor: 'room/cart' as const };
}
