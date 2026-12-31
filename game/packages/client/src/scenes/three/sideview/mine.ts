/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import type { ResourceId } from '@atg/shared';
import * as T from 'three';
import { isWell } from '../../../interior/mine';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { mineShift } from './mineCrew';
import { belt, cage, crusher, moving, posts, risers, separator, shaft, string, tap, trees, winder } from './mineLines';
import { blocksOf, care, container, lookOf } from './mineLooks';
import {
  blocksLeft, DESK, DRUM, DUTY, FACE, FACES, galleriesOf, GATE, GOODS, mineRoom, PLATE, ROSTER, storesAt, surfaceOf, TAP, WALL,
} from './minePlan';
import { floor, gallery, ground, hall, outside, roof } from './mineShell';
import { drill, drillStand } from './mineTools';
import { lineLamps, siteProps } from './mineWorks';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each floor while the mine stands. [TUNE] */
const SERVICE_POWER = 40;

export const minePlace = (level: number): Place => ({ room: mineRoom(level), start: 12, narrow: 7.6, deep: surfaceOf(level) });

export function* buildMine(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.mine!, lit = plan.active, on = Number(lit), S = surfaceOf(level), floors = galleriesOf(level);
  const digs = facts.seams.map((s) => s.resource), solids = digs.filter((r) => !isWell(r)), gases = digs.filter(isWell), well = !solids.length, mixed = digs.length > 1, main = digs[0]!;
  const room = mineRoom(level), canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), tagged = facts.state === 'refit';
  /** What each face cuts: the one seam of the mine, or the nine of a generic one, in their order. */
  const cutAt = (g: number, i: number): ResourceId => solids[(g * FACES.length + i) % Math.max(1, solids.length)] ?? main;
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', amber = '#db982c';
    g.line(amber, [6, -1.7], [33, -1.7], 0.1);
    g.line(white, [6, -3.2], [33, -3.2], 0.1, [1.25, 0.56]);
    g.hatch(amber, 5.8, -8.9, 0.8, 7.4, 0.6);
    g.frame(amber, 26.7, -5.4, 4.7, 1.2);
    for (const s of [-1.6, 1.6]) g.line(white, [GATE.x + s, -6], [GATE.x + s, -9.5], 0.11);
  });
  yield;
  yield* ground(stage, root, level);
  const base = new Kit(), shell = new Kit();
  floor(base, S);
  const slab = m.mesh(base, 'Hall floor', paint);
  slab.traverse((o) => { o.castShadow = false; });
  hall(shell, S, lit, on);
  root.add(slab, m.mesh(shell, 'Hall'), roof(m, S));
  yield;
  // The colony shows round the headframe, day and night, also once the mine is closed.
  outside(stage, root, S, lit && stage.evening ? 1 : 0.15);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const light = (x: number, y: number, z: number, color: number, spread: number) => { pools.push(new T.Vector3(x, y - 0.2, z)); shafts.push({ at: new T.Vector3(x, y, z), color: new T.Color(color), power: on * 0.7, spread }); };
  const lamps = new Kit();
  for (const [i, x] of [13.2, 22.4].entries()) { lamps.part('hall light ' + i, () => highBay(lamps, x, S + 5.75, -3.9, S + 6.8, i ? hue.white : hue.warm, 11 * on)); light(x, S + 5.65, -3.9, i ? hue.white : hue.warm, 0.4); }
  floors.forEach((y, i) => { const x = i % 2 ? 24 : 14; light(x, y + 3.2, -3.1, hue.warm, 0.5); glows.push({ at: new T.Vector3(19, y + 1.9, -4.6), color: 0xffd9a8, power: on * 26 }); });
  glows.push({ at: new T.Vector3(5.8, S + 2.6, -1.6), color: 0xffe6be, power: on * 26 });
  root.add(m.mesh(lamps, 'Lamps'));
  yield;

  const pit = new Kit();
  shaft(pit, plates, level, !well, on);
  if (gases.length) string(pit, level, gases, mixed);
  root.add(m.mesh(pit, 'Shaft'));
  yield;
  const rooms = new Kit();
  floors.forEach((y, g) => {
    gallery(rooms, y, g, FACES.map((_, i) => cutAt(g, i)), tagged, on);
    if (well) trees(rooms, y, main, on);
    else {
      belt(rooms, y, on);
      if (!mixed) rooms.at([0, y, 0], 0, (k) => care(k, main, on));
    }
    if (gases[g] && mixed) tap(rooms, y, gases[g]!, g, on);
    // The same container waits at the end of each gallery, unless a site needs the place.
    if (!mixed && !(facts.state === 'works' && y === 0)) rooms.at([GOODS.below.x, y, GOODS.below.z], 0, (k) => container(k, main, on));
    if (mixed && gases[g]) spot('bulk-' + gases[g]!, [TAP - 0.5, y + 0.8, -7.2], [TAP + 0.5, y + 2.6, -6.4], [TAP, y + 2, -6.5]);
  });
  root.add(m.mesh(rooms, 'Gallery works'));
  yield;
  // The faces: what is left of each seam, block by block.
  const faces = floors.flatMap((y, g) => FACES.map((x, i) => {
    const seam = facts.seams.find((s) => s.resource === cutAt(g, i))!, look = lookOf(seam.resource), places = blocksOf(seam.kind, look.tilt), block = new Kit();
    const lift = new T.Matrix4().makeTranslation(x, y, 0);
    block.part('seam', () => look.block(block));
    const group = m.copies(block, 'Face', places.map((p) => lift.clone().multiply(p)), places.map((_, n) => new T.Color(0xffffff).multiplyScalar(0.72 + 0.28 * ((n * 7) % 5) / 4).getHex()));
    root.add(group);
    const id = mixed ? 'bulk-' + seam.resource : well ? 'desk-well' : 'desk-seam';
    spot(id, [x - FACE.width / 2, y + 0.7, WALL], [x + FACE.width / 2, y + 3.1, -6.6], [x, y + 2.3, FACE.front]);
    return { group, resource: seam.resource, kind: seam.kind, all: places.length };
  }));
  yield;
  const plant = new Kit(), stores = storesAt(level, facts.goods.length);
  if (well) separator(plant, S, main, on); else crusher(plant, S, on);
  winder(plant, S, on);
  risers(plant, S, stores, well);
  root.add(m.mesh(plant, 'Plant'));
  yield;
  const post = new Kit();
  posts(post, plates, S, level, on, canUpgrade, !mixed);
  siteProps(post, facts, level, lit);
  if (!mixed) { post.at([GOODS.x, S, GOODS.z], 0, (k) => container(k, main, on)); spot('bulk-' + main, [GOODS.x - 1.05, S, GOODS.z - 0.7], [GOODS.x + 1.05, S + 2, GOODS.z + 0.7], [GOODS.x, S + 1.6, GOODS.z + 0.6]); }
  yield;
  const vessels = new Kit(), glasses = stores.map((s, i) => {
    const { resource } = facts.goods[mixed ? i : 0]!, { x, z, width: w, height: h } = s, y = S + s.y;
    const glass = vessel(vessels, plates, { resource, kind: lookOf(resource).store, x, y, z, width: w, height: h }, i + 1, lit, root, m);
    spot('bulk-' + resource, [x - w / 2, y, z - w / 2], [x + w / 2, y + h, z + w * 0.44 + 0.2], [x, y + h * 0.56, z + w * 0.44 + 0.1]);
    return { glass, resource };
  });
  root.add(m.mesh(vessels, 'Vessels'));
  yield;

  const { shift, tools: gear, rider: riding } = mineShift(level, plan.id, well, facts.goods.length);
  for (const t of gear) if (t.kind === 'drill') drillStand(post, t.post);
  root.add(m.mesh(post, 'Work posts'));
  const control = well ? 'flow' : 'winder';
  if (!mixed) spot('desk-shift', [ROSTER.x - 0.58, S, ROSTER.z - 0.32], [ROSTER.x + 0.58, S + 2.18, ROSTER.z + 0.32], [ROSTER.x, S + 2.1, ROSTER.z]);
  spot('desk-level', [PLATE.x - 0.58, S, PLATE.z - 0.32], [PLATE.x + 0.58, S + 2.18, PLATE.z + 0.32], [PLATE.x, S + 2.1, PLATE.z]);
  spot('desk-' + control, [DESK.x - 1.05, S, DESK.z - 0.4], [DESK.x + 1.05, S + 1.6, DESK.z + 0.45], [DESK.x, S + 1.5, DESK.z]);
  spot('desk-' + control, [DRUM.x - 1.2, S, DRUM.z - 0.8], [DRUM.x + 1.2, S + DRUM.y + DRUM.r, DRUM.z + 0.7], [DRUM.x, S + 2.2, DRUM.z + 0.6]);
  root.add(plates.mesh(m.noise));
  const lenses = lineLamps(m, root, level, stores);
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, digs, stores, { solid: !well, well }), cabin = cage(m, root, heard, level), tools = new Map<string, Tool>();
  yield;
  for (const { id, kind, post: at, name } of gear) tools.set(id, kind === 'drill' ? drill(m, root, heard, id, at) : valveWheel(m, root, heard, name + ' ' + id, at, id === 'gate' ? 0xa33a20 : lookOf(main).vein));
  let pace = facts.pace, crew: Crew | undefined;
  /** A stop, a start, another pace or a smaller deposit: lamps, glasses, faces, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.mine!;
    pace = f.pace;
    let changed = lenses(f, lit);
    for (const { glass, resource } of glasses) changed = glass(f.goods.find((g) => g.resource === resource)?.share ?? 0) || changed;
    for (const { group, resource, kind, all } of faces) {
      const count = kind === 'deposit' ? blocksLeft(f.seams.find((s) => s.resource === resource)?.left ?? 0, all) : all;
      if (group.userData.shown === count) continue;
      group.userData.shown = count; changed = true;
      group.traverse((o) => { if (o instanceof T.InstancedMesh) o.count = count; });
    }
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
  cabin(0);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (mixed) {
    // The winder, belts, gas riser and drills have their own drive.
    // The passenger cage stays parked. No footsteps or carried cases.
    const drills = gear.filter(t => t.kind === 'drill').map(t => tools.get(t.id)!);
    let elapsed = 0;
    tick = dt => {
      heard.begin(dt);
      pose(dt, pace);
      if (pace <= 0) return;
      elapsed += dt * pace;
      // Stagger the strokes so the faces do not all strike at once.
      drills.forEach((bit, i) => bit.move((elapsed + i * 2) % 12, 10));
    };
  } else if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a mine'); }, heard, tools);
    const rider = team.team.find((one) => one.w === shift.walkers[riding]);
    team.every((_, dt) => {
      if (rider) {
        const { state: s, p } = rider, stops = s.round.stops;
        cabin(dt, { x: s.x, z: s.z, y: p.seen ? p.root.position.y : s.y, still: !s.beat.moving, next: stops[(s.stop + 1) % stops.length]!.y ?? S });
      }
      pose(dt, pace);
    });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = (y: number, at: { x: number; z: number }) => new T.Vector3(at.x, y + DUTY.y - 0.1, at.z);
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: lampAt(S, DUTY.hall), color: hue.warm, power: SERVICE_POWER, also: floors.map((y) => lampAt(y, DUTY.gallery)) } } : {}),
    openings: lit ? [{ at: new T.Vector3(GATE.x, S + GATE.height / 2, -9.5), half: new T.Vector2(GATE.width / 2, GATE.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: 1.4 }] : [],
  };
}
