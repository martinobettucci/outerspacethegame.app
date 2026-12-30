/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { clinicTeam } from './clinicCrew';
import { consulting, pack, packName, reception, shelf, shelfLight } from './clinicFront';
import {
  BAY, BED, bedsAt, clinicRoom, CONSULT, COUNTER, DUTY, ENTRANCE, FOOT, GARDEN, gapsOf, levelBoard, packs, SEAT, seatsAt, SHELF, shelvesAt, shownOf, TOWER, WARD_VIEW,
} from './clinicPlan';
import { garden, openings } from './clinicShell';
import { bed, dome, resting, rover, samples, tower, ward } from './clinicWard';
import { shelfFrames, siteProps } from './clinicWorks';
import { crewOf } from './crew';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { boards } from './waterLine';

/** Light over an open bed. [TUNE] */
const BED_GLOW = 13;
/** Seconds of one turn of the samples. [TUNE] */
const TURN = 48;

/** The first view goes from the seats to the shelves, at every level. */
export const clinicPlace = (level: number): Place => ({ room: clinicRoom(level), start: 17, narrow: 17.4 });

export function* buildClinic(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.clinic!, lit = plan.active, on = Number(lit), room = clinicRoom(level), { length: L, height: H, depth: D } = room, board = levelBoard(level), X = bedsAt(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const mint = '#8ec5b0', pearl = '#e2ddcf', clay = '#b8694a';
    // The way of a patient, from the entrance to the last bed, and a quiet edge round each place.
    g.line(mint, [ENTRANCE.x, -D], [ENTRANCE.x, -5.35], 0.14); g.line(mint, [ENTRANCE.x, -5.35], [X.at(-1)! + 2.3, -5.35], 0.06);
    g.line(pearl, [0, -1.78], [L, -1.78], 0.06);
    for (const [a, b] of [[seatsAt[0]!.x - 0.7, seatsAt.at(-1)!.x + 0.7], [CONSULT.left, CONSULT.right], [shelvesAt[0]! - 0.8, shelvesAt[2]! + 0.8], ...X.map((x) => [x - 1.25, x + 1.35])] as [number, number][]) g.line(pearl, [a, -6.05], [b, -6.05], 0.05);
    if (level > 2) for (const s of [-1.45, 1.45]) g.line(clay, [BAY.x + s, -D], [BAY.x + s, -7.9], 0.12);
  });
  yield;
  yield* hall(root, m, room, gapsOf(level), paint, { wall: 0x8d8a82, low: 0x4c565b }, -7.2);
  yield* cutFrame(root, m, room, [7.6, 17.4, 30.6, ...(level > 1 ? [40.6] : [])], lit, 31, true);
  const around = new Kit();
  openings(around, level, lit);
  root.add(m.mesh(around, 'Gate and glass'));
  if (lit) garden(stage, root, level);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const lamps = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, hue.warm, 9 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(hue.warm), power: 0.8 * on, spread: 0.36 });
  }
  glows.push({ at: new T.Vector3(COUNTER.x, 3, COUNTER.z + 1.4), color: 0xffe2b8, power: 15 * on }, { at: new T.Vector3((CONSULT.left + CONSULT.right) / 2, 3.2, CONSULT.z + 0.6), color: 0xfff0d8, power: 15 * on }, { ...shelfLight(shelvesAt[1]!), power: 13 * on });
  X.forEach((x, i) => glows.push({ at: new T.Vector3(x, 2.9, BED.z + 1.3), color: i > 1 ? 0xd9f2ff : 0xffe6c4, power: facts.beds[i]!.open ? BED_GLOW * on : 0 }));
  if (level > 2) glows.push({ at: new T.Vector3(TOWER.x, 3, TOWER.z + 2.6), color: 0xd3f3f4, power: 14 * on });
  root.add(m.mesh(lamps, 'Services'));
  yield;
  const small = new Set(facts.patients.flatMap((p) => (p.place === 'seat' && p.age === 'children' ? [p.n] : []))), used = new Set(facts.patients.flatMap((p) => (p.place === 'bed' ? [p.n - 1] : [])));
  const front = new Kit();
  reception(front, on, small);
  consulting(front, on, H - 0.23);
  root.add(m.mesh(front, 'Reception'));
  yield;
  const care = new Kit();
  shelvesAt.forEach((x, i) => shelf(care, x, i, on));
  X.forEach((x, i) => bed(care, x, i, facts.beds[i]!.open, used.has(i), on));
  ward(care, on);
  root.add(m.mesh(care, 'Ward'));
  yield;
  const wing = new Kit();
  if (level > 1) dome(wing, on, H - 0.23);
  if (level > 2) { tower(wing, on); rover(wing, on); }
  boards(wing, plates, level, board, on, canUpgrade, DUTY);
  siteProps(wing, facts, lit);
  root.add(m.mesh(wing, 'Wings'));
  yield;
  /** The packs of a set of shelves, as many as its stock. */
  const stocks = facts.shelves.map(({ resource }, i) => {
    const k = new Kit(), all = packs(shelvesAt[i]!);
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
  if (level > 2) { const k = new Kit(); k.part('samples', () => samples(k)); wheel = m.mesh(k, 'Samples'); wheel.position.set(TOWER.x, TOWER.drum + 0.15, TOWER.z); root.add(wheel); }
  root.add(plates.mesh(m.noise));
  yield;
  facts.shelves.forEach(({ resource }, i) => { const x = shelvesAt[i]!; spot('bulk-' + resource, [x - SHELF.width / 2, 0, SHELF.z - SHELF.depth / 2], [x + SHELF.width / 2, SHELF.top + 0.06, SHELF.z + SHELF.depth / 2], [x, 1.9, SHELF.z + 0.24]); });
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('care-seats', [seatsAt[0]!.x - 0.4, 0, SEAT.z - 0.5], [seatsAt.at(-1)!.x + 0.4, 1.5, SEAT.z + 0.6], [(seatsAt[1]!.x + seatsAt[2]!.x) / 2, 1.4, SEAT.z]);
  spot('care-consult', [CONSULT.left + 0.1, 0, CONSULT.back], [CONSULT.right - 0.1, 2.4, CONSULT.z + 0.4], [(CONSULT.left + CONSULT.right) / 2, 2.3, CONSULT.z - 0.4]);
  for (const x of X) spot('care-ward', [x - BED.half - 0.1, 0, BED.z - 0.9], [x + FOOT.dx + 0.14, 1.75, BED.z + BED.deep], [x, 1.65, BED.z - 0.2]);
  const frames = shelfFrames(m, root), heard = new Chorus(), lying = resting(stage, root, m, level, plan.id, facts);
  settle(root);
  // What moves is placed again: the people in the beds breathe.
  for (const p of lying) p.root.traverse((o) => { o.matrixAutoUpdate = true; });
  yield;

  /** Other stocks: shelves and red frames follow. Nothing is built again. */
  function read(next: RoomPlan) {
    const f = next.clinic!;
    let changed = frames(f, lit);
    f.shelves.forEach(({ share }, i) => { changed = stocks[i]!(share) || changed; });
    return changed;
  }
  read(plan);
  const breathe = (t: number, dt: number) => { for (const p of lying) { p.seen = true; p.pose('sleep', t, dt, { x: 0, y: 0, z: 0, yaw: 0 }); } };
  breathe(0, 0);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const { shift, roles, hands } = clinicTeam(level, plan.id, facts, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a clinic'); }, heard, new Map(), roles);
    team.every((t, dt) => {
      breathe(t, dt);
      if (!wheel) return;
      wheel.rotation.y = (t / TURN) * Math.PI * 2;
      heard.motor('samples', 'slide', [TOWER.x, 2.5, TOWER.z], heard.speed('samples', wheel.rotation.y), 0.14, 0.12);
    });
    tick = team.tick;
  }
  return {
    marks, shafts, pools, glows, heard, tick, read,
    openings: lit ? [ENTRANCE, GARDEN, WARD_VIEW, ...(level > 2 ? [BAY] : [])].map((g) => ({ at: new T.Vector3(g.x, g.height / 2, -D), half: new T.Vector2(g.width / 2, g.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xcfe8f4), power: g === ENTRANCE ? 1.2 : 0.8 })) : [],
  };
}
