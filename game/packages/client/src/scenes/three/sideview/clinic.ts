/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §§14.212, 14.237 | docs/ANIMATION.md §§18, 38 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { clinicTeam } from './clinicCrew';
import { consulting, laneRooms, pack, packName, reception, shelf, upstairs } from './clinicFront';
import { bottles, garden, landing, leaves } from './clinicGarden';
import {
  BAY, bayAt, BED, bedsAt, clinicRoom, CONSULT, COUNTER, DECK, DUTY, FOOT, from, HUB_Z, hubOf, levelBoard, PAD, packs, RECEPTION, roofOver, seatsAt, SHELF, shelvesAt, shownOf, towerAt, TOWER, WARD, type Frame,
} from './clinicPlan';
import { blades, entrance, fansOf, handlers, landings, lane, laneLamps, linkPlate, paintFloor, plinth, storeys } from './clinicShell';
import { forecourtStairs, laneStairs, lift, shaft } from './clinicStairs';
import { bed, resting } from './clinicWard';
import { aerial, bay, bayFan, dome, samples, samplesAt, sideWard, tower } from './clinicWing';
import { shelfFrames, siteProps } from './clinicWorks';
import { crewOf } from './crew';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { grounds, SIDE, sideOf, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { boards } from './waterLine';

/** Light over an open bed. [TUNE] */
const BED_GLOW = 13;
/** Seconds of one turn: of the samples, of a fan, of the small fan of the bay, of the aerial. [TUNE] */
const TURN = { samples: 48, fan: 2, small: 1, aerial: 16 } as const;
/** The lane under the forecourt sets the smallest zoom, so the widest screens see further to both sides than in other high places. */
const WIDER = 30;
/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;

/** The first view holds the garden, the way in and the first storey. The view climbs to the aerial. */
export const clinicPlace = (level: number): Place => ({ room: clinicRoom(level), start: hubOf(level), narrow: hubOf(level) + 1.5, deep: DECK });

export function* buildClinic(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.clinic!, lit = plan.active, on = Number(lit), room = clinicRoom(level), hub = hubOf(level), board = levelBoard(level), places = bedsAt(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), duty = { x: hub + DUTY.u, z: DUTY.z }, sets = shelvesAt.map((u) => hub + u);
  /** Everything on the forecourt is drawn from the hub, and from the forecourt up. */
  const court = (k: Kit, make: (k: Kit) => void) => k.at([hub, 0, HUB_Z], 0, make);
  const paint = markings(room, (g) => paintFloor(g, level));
  yield;
  yield* cutFrame(root, m, room, [], lit, 31, true, true);
  const floor = new Kit(), land = new Kit();
  plinth(floor, level); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  const side = sideOf(room) + WIDER, beyond = side - SIDE;
  grounds(land, room, stage.climate, hub, side);
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, room, side), stars = starField({ ...room, length: room.length + 2 * beyond });
  stars.position.x -= beyond;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const upon = new T.Group();
  upon.name = 'Forecourt'; upon.position.y = DECK; root.add(upon);
  const shell = new Kit();
  court(shell, (k) => { storeys(k, level, on); landings(k, level); });
  upon.add(m.mesh(shell, 'Storeys'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), glows: { at: T.Vector3; color: T.Color; power: number }[] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  /** The box round a thing that stands askew: `a` and `b` are its corners from its own middle. */
  const boxOf = (f: Frame, [ax, ay, az]: V3, [bx, by, bz]: V3): [V3, V3] => {
    const all = [[ax, az], [ax, bz], [bx, az], [bx, bz]].map(([x, z]) => from(level, f, [x!, 0, z!])), xs = all.map((p) => p[0]), zs = all.map((p) => p[2]);
    return [[Math.min(...xs), f.y + ay, Math.min(...zs)], [Math.max(...xs), f.y + by, Math.max(...zs)]];
  };
  const glow = (f: Frame, p: V3, color: number, power: number) => glows.push({ at: new T.Vector3(...from(level, f, p)), color: new T.Color(color), power: power * on });
  const warm = 0xffe2b8, soft = 0xfff0d8;
  yield;
  const small = new Set(facts.patients.flatMap((p) => (p.place === 'seat' && p.age === 'children' ? [p.n] : []))), used = new Set(facts.patients.flatMap((p) => (p.place === 'bed' ? [p.n - 1] : [])));
  const open = new Kit();
  court(open, (k) => { garden(k, on); bottles(k, on); landing(k, on); linkPlate(k); });
  upon.add(m.mesh(open, 'Garden')); const green = leaves(m); green.position.set(hub, 0, HUB_Z); upon.add(green);
  yield;
  const front = new Kit();
  court(front, (k) => { entrance(k, on); reception(k, on, small); consulting(k, on); upstairs(k, level, on); handlers(k, level); });
  upon.add(m.mesh(front, 'Reception'));
  yield;
  const care = new Kit();
  court(care, (k) => { places.forEach((_, i) => bed(k, i, facts.beds[i]!.open, used.has(i), on)); forecourtStairs(k, level, on); shaft(k, level, on); });
  upon.add(m.mesh(care, 'Beds'));
  yield;
  const wing = new Kit();
  court(wing, (k) => { if (level > 1) { sideWard(k, on); dome(k, on); } if (level > 2) { tower(k, on); bay(k, on); } siteProps(k, facts, lit); });
  upon.add(m.mesh(wing, 'Wings'));
  yield;
  const low = new Kit();
  lane(low, level, on); laneStairs(low, level, on); laneRooms(low, level, on);
  sets.forEach((x, i) => shelf(low, x, i, on));
  boards(low, plates, level, board, on, canUpgrade, duty);
  root.add(m.mesh(low, 'Lane'));
  yield;
  /** The packs of a set of shelves, as many as its stock. */
  const stocks = facts.shelves.map(({ resource }, i) => {
    const k = new Kit(), all = packs(sets[i]!);
    k.part('medicine packs', () => pack(k, i));
    const g = m.copies(k, packName(resource), all.map(({ x, y, z }) => new T.Matrix4().makeTranslation(x, y, z)));
    root.add(g);
    let shown = -1;
    return (share: number) => {
      const count = shownOf(share, all.length);
      if (count === shown) return false;
      shown = count; g.userData.shown = count;
      for (const o of g.children) { (o as T.InstancedMesh).count = count; o.visible = count > 0; }
      return true;
    };
  });
  let wheel: T.Object3D | undefined;
  if (level > 2) { const k = new Kit(); k.part('samples', () => samples(k)); wheel = m.mesh(k, 'Samples'); wheel.position.set(...samplesAt(level)); }
  root.add(plates.mesh(m.noise));
  yield;
  facts.shelves.forEach(({ resource }, i) => { const x = sets[i]!; spot('bulk-' + resource, [x - SHELF.width / 2, 0, SHELF.z - SHELF.depth / 2], [x + SHELF.width / 2, SHELF.top + 0.06, SHELF.z + SHELF.depth / 2], [x, 1.9, SHELF.z + 0.24]); });
  spot('desk-shift', [duty.x - 0.58, 0, duty.z - 0.32], [duty.x + 0.58, 2.18, duty.z + 0.32], [duty.x, 2.1, duty.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('care-seats', ...boxOf(RECEPTION, [seatsAt[0]! - 0.4, 0, -0.5], [seatsAt.at(-1)! + 0.4, 1.5, 0.6]), from(level, RECEPTION, [0, 1.4, 0]));
  spot('care-consult', ...boxOf(CONSULT.at, [-1.45, 0, CONSULT.back], [1.45, 2.4, 0.4]), from(level, CONSULT.at, [0, 2.3, -0.4]));
  for (const f of places) spot('care-ward', ...boxOf(f, [-BED.half - 0.1, 0, -0.9], [FOOT.dx + 0.14, 1.75, BED.deep]), from(level, f, [0, 1.65, -0.2]));
  // One light in each open room, one over each length of the lane. Those of the beds come last.
  glow(COUNTER.at, [0, 2.9, 1], warm, 15); glow(CONSULT.at, [0, 2.9, 0.7], soft, 15); glow(RECEPTION, [0, 2.9, 0.9], warm, 15); glow(bayAt(8.7, 0, 1), [0, 2.8, 0], warm, 15);
  for (const [r, deg] of [[9.9, -42.9], [9.9, -21.4], [9.9, 0], [9.9, 42.9]] as const) glow(bayAt(r, deg, 2), [0, 2.7, 0], warm, 13);
  for (const x of laneLamps(level)) glows.push({ at: new T.Vector3(x, 2.2, -5.9), color: new T.Color(warm), power: 13 * on });
  if (level > 1) { for (const deg of [-20, 0]) glow(bayAt(9.9, deg, 3), [0, 2.4, 0], warm, 12); for (const s of [-1, 1]) glow({ u: WARD.u + s * 3.3, v: WARD.v - 2.3, y: DECK, yaw: 0 }, [0, 2.7, 0], warm, 12); }
  if (level > 2) { glow(towerAt(0, 1.6), [0, 2, 0], 0xd3f3f4, 14); glow({ u: BAY.u, v: BAY.front - 1.4, y: DECK, yaw: 0 }, [0, 2.6, 0], 0xffeacb, 13); }
  places.forEach((f, i) => glows.push({ at: new T.Vector3(...from(level, f, [0, 2.2, i === 2 ? 0.2 : 1.1])), color: new T.Color(i === 2 ? 0xd9f2ff : 0xffe6c4), power: facts.beds[i]!.open ? BED_GLOW * on : 0 }));
  // The lantern of the garden, the edge of the first roof, and the lamps of the landing round light the forecourt.
  const pools = [[0, 1.2, 5.6, 0xffd9a0], [-5.4, 0.5, 5.6, 0xffe2b8], [5.4, 0.5, 5.6, 0xffe2b8], [PAD.u, PAD.v + 1.5, 9.4, 0xffe2b8]].map(([u, v, y, c]) => ({ at: new T.Vector3(hub + u!, DECK + y!, HUB_Z + v!), color: new T.Color(c!), power: 62 * on }));
  const shelter = (x: number, z: number) => roofOver(level, x, z), layers = Math.ceil(room.height / FALL_TOP), falls = Array.from({ length: layers }, (_, i) => weather(room, (x, z) => (shelter(x, z) ?? 0) - i * FALL_TOP));
  // One fall over the other: the rain comes from over the aerial.
  falls.forEach((f, i) => { f.group.position.y = FALL_TOP * i; root.add(f.group); });
  const frames = shelfFrames(m, root, level), heard = new Chorus(), lying = resting(stage, root, m, level, plan.id, facts);
  settle(root);
  // What moves comes after the building has found its place: whoever breathes, and what turns.
  for (const p of lying) p.root.traverse((o) => { o.matrixAutoUpdate = true; });
  yield;

  const cabin = level > 1 ? lift(m, root, heard, level, on) : undefined;
  cabin?.(0);
  if (wheel) root.add(wheel);
  const fan = new Kit(); fan.part('fan', () => blades(fan));
  const fans = [...fansOf(level).map(({ at: [u, y, v], r }) => ({ u, y, v, r })), ...(level > 2 ? [bayFan] : [])].map(({ u, y, v, r }, i) => { const o = m.mesh(fan, 'Fan'); o.position.set(hub + u, DECK + y, HUB_Z + v); o.scale.set(r, 1, r); root.add(o); return { o, turn: level > 2 && i === fansOf(level).length ? TURN.small : TURN.fan }; });
  let mast: T.Object3D | undefined;
  if (level > 2) { const k = new Kit(); k.part('aerial', () => aerial(k, on)); mast = m.mesh(k, 'Aerial'); mast.position.set(hub, DECK + TOWER.aerial, HUB_Z + TOWER.v); root.add(mast); }
  yield;

  let seconds = 0, outside = '';
  /** Other stocks, another hour or another weather: shelves, red frames, sky and rain follow. Nothing is built again. */
  function read(next: RoomPlan) {
    const f = next.clinic!;
    let changed = frames(f, lit);
    f.shelves.forEach(({ share }, i) => { changed = stocks[i]!(share) || changed; });
    const now = JSON.stringify(f.outside);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    return changed;
  }
  read(plan);
  const breathe = (t: number, dt: number) => { for (const p of lying) { p.seen = true; p.pose('sleep', t, dt, { x: 0, y: 0, z: 0, yaw: 0 }); } };
  breathe(0, 0);
  yield;
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; for (const f of falls) f.pose(seconds); };
  if (plan.crew) {
    const { shift, roles, hands, rider: who } = clinicTeam(level, plan.id, facts, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a clinic'); }, heard, new Map(), roles);
    const rider = who && team.team.find((one) => one.w === who);
    team.every((t, dt) => {
      seconds = t; for (const f of falls) f.pose(t);
      breathe(t, dt);
      for (const { o, turn } of fans) o.rotation.y = -(t / turn) * Math.PI * 2;
      if (mast) mast.rotation.y = (t / TURN.aerial) * Math.PI * 2;
      if (rider) { const { state: s, p } = rider, stops = s.round.stops; cabin!(dt, { x: s.x, z: s.z, y: p.seen ? p.root.position.y : s.y, still: !s.beat.moving, next: stops[(s.stop + 1) % stops.length]!.y ?? 0 }); }
      if (!wheel) return;
      wheel.rotation.y = (t / TURN.samples) * Math.PI * 2;
      const [x, y, z] = samplesAt(level);
      heard.motor('samples', 'slide', [x, y + 1, z], heard.speed('samples', wheel.rotation.y), 0.14, 0.12);
    });
    tick = team.tick;
  }
  return { marks, shafts: [], pools: [], glows: [], lamps: { pools, glows }, openings: [], heard, tick, read };
}
