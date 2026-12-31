/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 | docs/ANIMATION.md §36 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §§14.181, 14.187, 14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.181 | docs/MANUAL_PLAN.md §10.94 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { column, vessel } from './depotVessels';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue, shadeless, tug } from './machines';
import type { Matter } from './matter';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { chance, Streaks } from './streaks';
import { LANCE, lance, rake, valveWheel, type Tool } from './tools';
import { aqueduct, canalScreen, main, mastAndNets, walkway } from './waterCanal';
import { waterShift } from './waterCrew';
import { bench, boards, feedDress, feedLines, LOAD_TOP, LOAD_Z, loadingBay, meter, pumpDesk, tone, valveBoard, washPlace } from './waterLine';
import { machines, windOf } from './waterMoves';
import {
  ALOFT, BAY, BENCH, CANAL, canalShare, cappedAt, DESK, FEED, FEEDS, KIOSK, levelBoard, outside, PUMPS, ROSTER, roofOver, SCREEN, SERVICE, tanksAt, VALVES, WALK, WASH, waterRoom,
} from './waterPlan';
import { capped, kiosk, levelOfTank, pumps, returnBend, roofs, tank, terrace } from './waterShell';
import { lineLamps, serviceLamp, siteProps } from './waterWorks';

export { chance, Streaks } from './streaks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the service lamp. [TUNE] */
const SERVICE_POWER = 48;
/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;
/** The place is higher than a hall, so the widest screens see further to both sides. */
const WIDER = 40;

/** The first view holds the terrace, the arches and the canal. Where the screen is too narrow it opens on the tank of the middle. */
export const waterPlace = (level: number): Place => ({ room: waterRoom(level), start: 21.6, narrow: 19.5 });

export function* buildWater(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.water!, lit = plan.active, on = Number(lit), heavy = facts.recipe === 'heavy_water';
  const room = waterRoom(level), { length: L, depth: D } = room, wells = tanksAt(level), canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const trouble = facts.damaged || facts.state === 'repair' || facts.state === 'refit';
  const paint = markings(room, (g) => {
    const blue = '#5fa6c4', white = '#d6d2b7', amber = '#db982c', seam = '#45494b';
    // Seams of the slabs of the terrace.
    for (let x = 3.05; x < L; x += 3.05) g.line(seam, [x, 0], [x, -D], 0.03);
    for (let z = -3; z > -D; z -= 3) g.line(seam, [0, z], [L, z], 0.03);
    g.line(amber, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.62], [L, -3.62], 0.1, [1.25, 0.56]);
    // The way of the water, painted on the ground from the feeds to the loading bay.
    g.line(blue, [2.4, -7.35], [BAY + 2.4, -7.35], 0.16);
    for (let x = 6; x < BAY + 2; x += 7.4) for (const s of [-1, 1]) g.line(blue, [x - 0.4, -7.35 + s * 0.36], [x + 0.4, -7.35], 0.14);
    g.frame(amber, WASH.rack - 0.95, -6.55, 1.9, 2.1);
    for (const s of [-2.75, 2.75]) g.line(white, [BAY + s, -7.7], [BAY + s, -11], 0.11);
    g.text(white, '01', BAY + 3.5, -9.2, 0.9);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 11, true, true);
  const floor = new Kit(), land = new Kit();
  terrace(floor, level, on);
  root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, outside(0));
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, { ...room, length: L + 2 * WIDER }), stars = starField(room);
  sky.mesh.position.x -= WIDER;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const shell = new Kit();
  aqueduct(shell, wells.filter((t) => !t.front).map((t) => t.x), on);
  root.add(m.mesh(shell, 'Aqueduct'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>();
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const behind = new Kit();
  mastAndNets(behind, level, on);
  root.add(m.mesh(behind, 'Mast and nets'));
  yield;
  const way = new Kit();
  walkway(way, on);
  canalScreen(way);
  root.add(m.mesh(way, 'Walkway'));
  yield;
  const pipes = new Kit();
  main(pipes, wells, on);
  feedLines(pipes, heavy);
  returnBend(pipes, heavy);
  root.add(m.mesh(pipes, 'Mains'));
  yield;
  const round = new Kit();
  wells.forEach((t, i) => tank(round, plates, t, i + 1, on));
  capped(round, cappedAt(level));
  root.add(m.mesh(round, 'Tanks'));
  yield;
  const plant = new Kit();
  kiosk(plant, on);
  pumps(plant, plates, on);
  if (level > 2) meter(plant, on);
  loadingBay(plant, plates, BAY, heavy, on);
  root.add(m.mesh(plant, 'Pumps and loading arm'));
  yield;
  const posts = new Kit();
  boards(posts, plates, level, levelBoard, on, canUpgrade);
  valveBoard(posts, plates, facts.recipe, facts.state === 'refit', on);
  bench(posts, on);
  pumpDesk(posts, on);
  roofs(posts, on);
  washPlace(posts);
  serviceLamp(posts);
  siteProps(posts, facts, level, lit);
  root.add(m.mesh(posts, 'Work posts'));
  yield;

  // Both feeds, then the level tube of each tank: the glass is apart, and follows the stock.
  const vessels = new Kit(), feeds = FEEDS.map((f, i) => {
    const { resource } = facts.feeds[i]!, { width: w, height: h } = FEED;
    const glass = vessel(vessels, plates, { resource, kind: 'tank', ...f, y: 0, width: w, height: h }, i + 1, lit, root, m);
    feedDress(vessels, i, facts.recipe, on);
    spot('bulk-' + resource, [f.x - w / 2, 0, f.z - w / 2], [f.x + w / 2, h, f.z + w * 0.44 + 0.2], [f.x, h * 0.56, f.z + w * 0.44 + 0.1]);
    return glass;
  });
  root.add(m.mesh(vessels, 'Vessels'));
  yield;
  // The marker of a tank hangs at the head of its tube: the pumps would hide it lower down.
  const made = 'bulk-' + facts.product.resource, store = wells.map((t, i) => {
    const { low, high, face, top } = levelOfTank(t);
    spot(made, [t.x - t.radius, 0, t.z - t.radius], [t.x + t.radius, top, t.z + t.radius + 0.35], [t.x, low + high, face + 0.1]);
    return column(m, root, 'Contents ' + (i + 3), heavy ? 0xa98be0 : tone.water, lit, t.x, low, face, 0.234, high);
  });
  spot(made, [BAY - 2.6, 0, LOAD_Z - 1], [BAY + 2.3, LOAD_TOP + 0.6, LOAD_Z + 0.9], [BAY, 2.7, LOAD_Z + 0.8]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [levelBoard.x - 0.58, 0, levelBoard.z - 0.32], [levelBoard.x + 0.58, 2.18, levelBoard.z + 0.32], [levelBoard.x, 2.1, levelBoard.z]);
  spot('desk-recipe', [VALVES.x - 0.9, 0, VALVES.z - 0.2], [VALVES.x + 0.9, 2.45, VALVES.z + 0.4], [VALVES.x, 2.3, VALVES.z + 0.2]);
  spot('desk-pace', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-pace', [PUMPS.x - PUMPS.wide / 2, 0, PUMPS.z - 1.2], [PUMPS.x + PUMPS.wide / 2, 2.9, PUMPS.z + 1.3], [PUMPS.x, 2.2, PUMPS.z + 1]);
  spot('desk-pace', [KIOSK.x - KIOSK.width / 2, 0, KIOSK.z - KIOSK.depth / 2], [KIOSK.x + KIOSK.width / 2, KIOSK.over, KIOSK.z + KIOSK.depth / 2 + 0.1], [KIOSK.x, 1.9, KIOSK.z + KIOSK.depth / 2 + 0.1]);
  spot('desk-pace', [CANAL.from, CANAL.under, CANAL.z - CANAL.half], [CANAL.to, CANAL.rail, CANAL.z + CANAL.half + 0.2], [outside(0.14), (CANAL.floor + CANAL.rim) / 2, CANAL.z + CANAL.half + 0.2]);
  root.add(plates.mesh(m.noise));
  // The water of the canal behind its glass, and its surface seen from above.
  const deep = CANAL.rim - CANAL.floor - 0.06, water = column(m, root, 'Canal water', 0x237fa6, lit, (CANAL.from + CANAL.to) / 2, CANAL.floor + 0.02, CANAL.z + CANAL.half - 0.13, CANAL.to - CANAL.from - 0.8, deep);
  const top = new Kit();
  top.part('canal surface', () => {
    const back = CANAL.z - CANAL.half + 0.18, front = CANAL.z + CANAL.half - 0.2;
    // Open where the screen lies: the leaves stay on it.
    for (const [a, b] of [[CANAL.from + 0.34, SCREEN.from - 0.06], [SCREEN.to + 0.06, CANAL.to - 0.34]] as const) top.box(lit ? 'gauge' : 'paint', tone.deep, [(a + b) / 2, 0, (back + front) / 2], [b - a, 0.01, front - back], { bevel: 0 });
  });
  const surface = shadeless(m.mesh(top, 'Canal surface'));
  root.add(surface);
  const lamps = lineLamps(m, root, level), high = room.height + 1.9 > FALL_TOP;
  const falls = [weather(room, roofOver), ...(high ? [weather(room, (x, z) => (roofOver(x, z) ?? 0) - FALL_TOP)] : [])];
  if (falls[1]) falls[1].group.position.y = FALL_TOP;
  root.add(...falls.map((f) => f.group));
  settle(root);
  yield;

  const heard = new Chorus(), pose = machines(m, root, heard, level, heavy, on), wind = windOf(m, root, level), tools = new Map<string, Tool>();
  yield;
  let pace = facts.pace, crew: Crew | undefined, seconds = 0, outdoors = '';
  /** What the sky moves, whether the line runs or not. */
  const blow = (time: number) => { seconds = time; wind(time); for (const f of falls) f.pose(time); };
  /** A stop, a start or another pace: the lamps, the glasses, the machines and the crew follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.water!;
    pace = f.pace;
    let changed = lamps(f, lit);
    const now = JSON.stringify(f.outside);
    if (now !== outdoors) {
      outdoors = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    const share = canalShare(pace);
    changed = water(share) || changed;
    surface.position.y = CANAL.floor + 0.02 + deep * share; surface.updateMatrix();
    feeds.forEach((glass, i) => { changed = glass(f.feeds[i]!.share) || changed; });
    for (const glass of store) changed = glass(f.product.share) || changed;
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, pace, true);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0, pace);
  wind(0);
  tools.set('feed valve', valveWheel(m, root, heard, 'Valve wheel', VALVES.post));
  tools.set('rake', rake(m, root, heard, SCREEN.post));
  const jet = lance(m, root, heard, WASH.post);
  tools.set('lance', jet);
  yield;
  // With nobody there, the wind and the rain go on.
  let tick: Scene['tick'] = (dt) => blow(seconds + dt);
  if (plan.crew) {
    const spray = new Streaks(70, 0x8fdcf5, [0.012, 0.012, 0.16]);
    root.add(spray.mesh);
    const from = new T.Vector3(), aimed = new T.Vector3(), ahead = new T.Vector3(0, 0, 1), aim = new T.Quaternion(), reach = WASH.rack + 0.28 - WASH.post.x - LANCE.ahead - LANCE.tip;
    const team = crew = yield* crewOf(stage, root, waterShift(level, plan.id, trouble), crewShown(plan.crew, level), plan.folk, () => cart(m), heard, tools);
    team.every((t, dt) => {
      blow(t);
      pose(dt, pace);
      const { on: open, tool } = jet.state;
      from.set(0, 0, LANCE.tip).applyQuaternion(tool.quaternion).add(tool.position);
      aimed.copy(ahead).applyQuaternion(tool.quaternion);
      spray.set((i, p, q) => {
        const u = (chance(i, 1) + t * 2.1) % 1, d = u * reach, side = 0.16 * u;
        p.copy(from).addScaledVector(aimed, d);
        p.y += (chance(i, 2) - 0.5) * side - 0.09 * u * u; p.z += (chance(i, 3) - 0.5) * side;
        q.copy(aim.setFromUnitVectors(ahead, aimed));
        return open > chance(i, 4) * 0.9 + 0.05 ? 1 : 0;
      });
    });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  // The lamps under the canal light the terrace, small ones the posts.
  const warm = 0xffcf94, cool = 0xbfe6f5, point = (x: number, y: number, z: number, color: number, power: number) => ({ at: new T.Vector3(x, y, z), color, power: on * power });
  return {
    marks, shafts: [], pools: [], heard, tick, read, openings: [],
    lamps: { pools: [-0.28, 0, 0.28].map((x) => ({ at: new T.Vector3(outside(x), CANAL.under - 0.1, CANAL.z + 2.2), color: new T.Color(warm), power: on * 110 })), glows: [] },
    glows: [
      point(ROSTER.x, 2.4, ROSTER.z + 1.4, warm, 9), point((FEEDS[0].x + FEEDS[1].x) / 2, 3.2, FEEDS[0].z + 2.2, cool, 16), point(BENCH.x, 2.5, BENCH.z + 1.1, warm, 9),
      point(DESK.x, 2.5, DESK.z + 1.1, warm, 9), point(PUMPS.x, 3.2, PUMPS.z + 2, warm, 15), point(BAY, 4.4, LOAD_Z + 2.1, cool, 18), point(levelBoard.x - 0.4, 2.4, levelBoard.z + 1.4, warm, 9),
      point(outside(0), CANAL.rail + 1.6, CANAL.z + 0.6, cool, 15), point((WALK.to + WALK.from) / 2 + 6, WALK.y + 2, WALK.line, warm, 8),
    ],
    ...(lit ? { service: {
      at: new T.Vector3(SERVICE.lamp.x, SERVICE.lamp.y - 0.1, SERVICE.lamp.z), color: hue.warm, power: SERVICE_POWER,
      also: [new T.Vector3(ALOFT.lamp.x, WALK.y + ALOFT.lamp.y - 0.1, ALOFT.lamp.z)],
    } } : {}),
  };
}

/** The tug brings clean filter plates to the rack and takes the clogged ones away. */
function cart(m: Matter) {
  const machine = tug(m, 0x7fa3a0), k = new Kit();
  k.part('filter plates', () => {
    k.box('paint', tone.iron, [0, 0.05, 0], [1.1, 0.08, 1]);
    for (let i = 0; i < 7; i++) k.box('panel', i % 3 ? 0xd9d4c4 : 0xa8916a, [-0.42 + i * 0.14, 0.44, 0], [0.05, 0.7, 0.86]);
    for (const z of [-0.47, 0.47]) k.box('steel', hue.steel, [0, 0.4, z], [1.02, 0.06, 0.04]);
  });
  machine.bed.add(shadeless(m.mesh(k, 'Filter plates')));
  return { machine, motor: 'room/cart' as const };
}
