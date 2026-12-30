/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { drill, drillStand } from './mineTools';
import { levelOf } from './sidePlan';
import { burner, fire } from './smelterBurner';
import { smelterShift } from './smelterCrew';
import { deck, feedLine, feedVessel, furnace, hoist, stoves } from './smelterFurnace';
import { castingLine, dispatch, launder, moving, parkedTug, racks, steelOf, steelTug } from './smelterLines';
import { BAY, bayAt, BURNER, DESK, FURNACE, gateOf, GLAZED, levelBoard, linesAt, RACK, racksAt, ROSTER, smelterRoom, WING } from './smelterPlan';
import { openings, ROAD, yard } from './smelterShell';
import { dutyLamps, posts, siteProps, smelterLamps } from './smelterWorks';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';
import { boards, pumpDesk } from './waterLine';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of each duty lamp. [TUNE] */
const SERVICE_POWER = 44;

export const smelterPlace = (level: number): Place => ({ room: smelterRoom(level), start: 14.6, narrow: 18.6 });

export function* buildSmelter(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.smelter!, lit = plan.active, on = Number(lit), steel = steelOf(facts.job), burns = !steel;
  const room = smelterRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), board = levelBoard(level), at = linesAt(level), B = bayAt(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const amber = '#db982c', white = '#d6d2b7', red = '#b0482c';
    g.line(amber, [0, -1.7], [L, -1.7], 0.1);
    g.line(white, [0, -3.05], [L, -3.05], 0.1, [1.25, 0.56]);
    // Nobody goes past this line without a reason: hot metal passes behind it.
    g.line(red, [10.2, -7.05], [20.05, -7.05], 0.12); g.hatch(red, 14.1, -8.6, 5.8, 1.4, 0.6);
    for (const x of at) g.frame(red, x - 1.1, -12, 10.6, 3.1);
    for (const s of [-ROAD.half, ROAD.half]) g.line(white, [B + ROAD.x + s, ROAD.from], [B + ROAD.x + s, -D], 0.11);
    for (const { x, y } of racksAt(level)) if (!y) g.frame(amber, x - RACK.half - 0.12, RACK.z - 0.8, 2 * RACK.half + 0.24, 1.6);
  });
  yield;
  // The furnace carries its own roof: no beam and no duct hangs over it.
  yield* hall(root, m, room, [GLAZED, gate], paint, { wall: 0x6a5b50, low: 0x443d39 }, -5.5);
  yield* cutFrame(root, m, room, [...at.slice(1).map((x) => x - WING / 2 + 4.4), L - BAY], lit, 23, true);
  const shell = new Kit();
  openings(shell, level, lit);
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
  for (let x = 2.8, i = 0; x < L - 0.8; x += 5.6, i++) {
    const y = H - 2.1, z = -4.3, colour = i % 3 === 1 ? hue.white : hue.warm;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, colour, 10 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on * 0.85, spread: 0.33 });
  }
  root.add(m.mesh(lamps, 'Lamps'));
  // The fire lights what stands round it: the furnace and each tundish, or the burner alone.
  if (burns) glows.push({ at: new T.Vector3(BURNER.window.x, 1.9, -5.6), color: 0xff8a3c, power: on * 70 }); else glows.push({ at: new T.Vector3(FURNACE.x, 3, -6.6), color: 0xff9a4c, power: on * 74 }, ...at.map((x) => ({ at: new T.Vector3(x + 2.4, 2.8, -8.4), color: 0xff8a3c, power: on * 46 })));
  glows.push({ at: new T.Vector3(5.3, 3.6, -6), color: 0xffe6be, power: on * 34 }, { at: new T.Vector3(B + 4, 3.4, -5.8), color: 0xffe6be, power: on * 34 });
  if (burns) glows.push({ at: new T.Vector3(FURNACE.x + 1, 4, -6.4), color: 0xe4ecff, power: on * 26 });
  yield;

  const heart = new Kit();
  furnace(heart, level, !burns, on);
  hoist(heart, on);
  deck(heart);
  root.add(m.mesh(heart, 'Furnace'));
  yield;
  const back = new Kit();
  stoves(back, level, burns ? 0 : on);
  root.add(m.mesh(back, 'Stoves'));
  yield;
  const works = new Kit();
  feedLine(works, facts, on);
  burner(works, burns, facts.feeds.length > 1, on);
  root.add(m.mesh(works, 'Charge'));
  yield;
  const lines = new Kit();
  at.forEach((x, i) => castingLine(lines, plates, x, i + 1, !burns, on));
  launder(lines, level, !burns, on);
  dispatch(lines, level, on);
  const pile = racks(m, root, lines, level, steel);
  root.add(m.mesh(lines, 'Casting lines'));
  yield;
  const vessels = new Kit(), glasses = facts.feeds.map(({ resource }, i) => {
    const v = feedVessel(i, resource), { x, z, width: w, height: h } = v;
    spot('bulk-' + resource, [x - w / 2, 0, z - w / 2], [x + w / 2, h, z + w * 0.44 + 0.2], [x, h * 0.62, z + w * 0.44 + 0.1]);
    return vessel(vessels, plates, v, i + 1, lit, root, m);
  });
  root.add(m.mesh(vessels, 'Vessels'));
  yield;
  const { shift, tools: gear } = smelterShift(level, plan.id, facts.job), post = new Kit();
  boards(post, plates, level, board, on, canUpgrade, ROSTER);
  pumpDesk(post, on, DESK, 'control desk');
  posts(post, level, steel, on);
  siteProps(post, facts, lit);
  for (const t of gear) if (t.kind === 'lance') drillStand(post, t.post);
  root.add(m.mesh(post, 'Work posts'));
  yield;

  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  const { x: fx, z: fz } = FURNACE;
  spot('desk-furnace', [fx - 2.3, 0, fz - 2.3], [fx + 2.3, 7.6, fz + 2.35], [fx, 4.9, fz + 2.3]);
  spot('desk-burner', [BURNER.from, 0, BURNER.far], [BURNER.to, BURNER.high, BURNER.near + 0.1], [BURNER.window.x, BURNER.high, BURNER.near]);
  if (steel) for (const { x, y } of racksAt(level)) spot('bulk-' + steel, [x - RACK.half, y, RACK.z - RACK.deep], [x + RACK.half, y + RACK.tier, RACK.z + RACK.deep], [x, y + 0.9, RACK.z + RACK.deep]);
  root.add(plates.mesh(m.noise));
  const lenses = smelterLamps(m, root, level, facts.feeds.length);
  if (!plan.crew || burns) parkedTug(m, root, level);
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, facts), flames = burns ? fire(root, heard) : undefined, tools = new Map<string, Tool>();
  yield;
  for (const { id, kind, post: p, name } of gear) tools.set(id, kind === 'lance' ? drill(m, root, heard, id, p, name, 0xb0482c, 'room/lance') : valveWheel(m, root, heard, name + ' ' + id, p, id === 'charge' ? 0xd0a01c : 0xa33a20));
  let pace = facts.pace, crew: Crew | undefined;
  /** A stop, a start or another pace: lamps, glasses, racks, metal, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.smelter!;
    pace = f.pace;
    let changed = lenses(f, lit);
    glasses.forEach((glass, i) => { changed = glass(f.feeds[i]?.share ?? 0) || changed; });
    changed = pile(f.product?.share ?? 0) || changed;
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, pace, true); flames?.(0, pace, true);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0, pace);
  flames?.(0, pace);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => steelTug(m, root, level, steel!, heard), heard, tools);
    team.every((_, dt) => { pose(dt, pace); flames?.(dt, pace); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const [duty, ...also] = dutyLamps(level).map(({ lamp }) => new T.Vector3(lamp.x, lamp.y - 0.1, lamp.z));
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: duty!, color: hue.warm, power: SERVICE_POWER, also } } : {}),
    openings: lit ? [
      { at: new T.Vector3(GLAZED.x, 5.6, -D), half: new T.Vector2(GLAZED.width / 2, 2.2), way: new T.Vector3(0.2, -0.3, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xd6f0fb), power: 1 },
      { at: new T.Vector3(gate.x, gate.height / 2, -D), half: new T.Vector2(gate.width / 2, gate.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: 1.3 },
    ] : [],
  };
}
