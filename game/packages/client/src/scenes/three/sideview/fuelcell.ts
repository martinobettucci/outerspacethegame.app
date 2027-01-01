/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, highBay, markings, Plates } from './frame';
import { plantShift, type WheelId } from './fuelcellCrew';
import { bank, coil, services, transformers } from './fuelcellBanks';
import { coolant, crystalRack, lane, magazine, packer, posts, press, racker, saw, turretFoot } from './fuelcellLines';
import { article, lightOf, racked, tone } from './fuelcellLooks';
import { moving } from './fuelcellMoves';
import {
  BANK, bankAt, BANKS, BENCH, BENCH_DX, COIL, cradles, DECK, DESK, endOf, gateOf, lampsAt, LANE, levelBoard, OIL, plantRoom, PRESS, RACK, ROSTER, SAW, SILO, STORE_DX, tall, TRANSFORMERS, TURRET, WHEELS,
} from './fuelcellPlan';
import { cut, gallery, house, roofOver } from './fuelcellShell';
import { lineLamps, siteProps } from './fuelcellWorks';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { grounds, sideOf, starField, tallSky, weather } from './openAir';
import { accessoryBench, cellRack } from './refineryLines';
import { cell } from './refineryLooks';
import { shelved, shownOf, STORE } from './refineryPlan';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import { valveWheel, type Tool } from './tools';
import { boards, pumpDesk } from './waterLine';
import { serviceLamp } from './waterWorks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;

export const plantPlace = (level: number): Place => ({ room: plantRoom(level), start: 21.32, narrow: 17.9 });

export function* buildFuelcell(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.cells!, lit = plan.active, on = Number(lit), kind = facts.crystal, e = endOf(level);
  const room = plantRoom(level), { length: L, depth: D } = room, gate = gateOf(level), board = levelBoard(level), under = lampsAt(level);
  const { clear } = lightOf(kind), upper = [under.deck, under.wing, under.far].filter((l) => !!l), canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), item = facts.bench?.item ?? null;
  const paint = markings(room, (g) => {
    const white = '#d6d8d2', amber = '#db982c', blue = '#4f7fb0';
    g.line(amber, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.75], [L, -3.75], 0.1, [1.25, 0.56]);
    // The way of the matter, from the crystals to the gate.
    g.line(blue, [2.4, -5.55], [L - 1.2, -5.55], 0.12);
    for (let x = 6.2; x < L - 3; x += 7.4) for (const s of [-1, 1]) g.line(blue, [x - 0.36, -5.55 + s * 0.32], [x, -5.55], 0.12);
    g.ring(amber, TURRET.x, TURRET.z, 1.86, 0.12);
    if (level > 2) g.ring(amber, COIL.x, COIL.z, 2.3, 0.12);
    for (const s of [-1.6, 1.6]) g.line(white, [gate.x + s, -7.6], [gate.x + s, -D], 0.11);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 17, true, true);
  const shell = new Kit();
  cut(shell, level, on);
  root.add(m.mesh(shell, 'Deck', paint));
  yield;
  const land = new Kit(), side = sideOf(room);
  grounds(land, room, stage.climate, BANKS[1]!, side);
  const yard = m.mesh(land, 'Yard'), sky = tallSky(stage, room, side), stars = starField(room);
  yard.traverse((o) => { o.castShadow = false; });
  root.add(yard, sky.mesh, stars);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin?: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    if (pin) mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const lamps = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const top = x < 11.6 ? 6.18 : DECK.y - 0.28, y = top - 0.83, z = -4.4, colour = i % 3 === 1 ? hue.white : hue.warm;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, top, colour, 6 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    if (i % 2) glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.2), color: 0xffe6be, power: on * 21 });
  }
  // The banks and the turret light what stands round them.
  for (const x of BANKS) {
    glows.push({ at: new T.Vector3(x, 3.4, LANE.z + 1.2), color: clear, power: on * 20 });
    const high = bankAt(5, 0, 1.6);
    glows.push({ at: new T.Vector3(x + high.x, high.y, high.z), color: clear, power: on * 40 });
  }
  glows.push({ at: new T.Vector3(TURRET.x, 3.9, TURRET.z + 2.2), color: 0xffe6be, power: on * 34 });
  if (level > 2) glows.push({ at: new T.Vector3(COIL.x, tall(0.42), COIL.z + 2.6), color: clear, power: on * 26 });
  services(lamps, on);
  root.add(m.mesh(lamps, 'Services'));
  yield;
  const left = new Kit();
  crystalRack(left, on); saw(left, on); press(left, on); magazine(left, on); lane(left);
  root.add(m.mesh(left, 'Saw and press'));
  yield;
  const towers = new Kit();
  BANKS.forEach((x, i) => bank(towers, plates, x, i + 1, on));
  coolant(towers);
  root.add(m.mesh(towers, 'Banks'));
  yield;
  const round = new Kit();
  packer(round, on); turretFoot(round, on); racker(round, plates, level, on); gallery(round, level, on);
  root.add(m.mesh(round, 'Turret and deck'));
  yield;
  if (level > 1) {
    const wing = new Kit();
    transformers(wing, plates, on);
    if (level > 2) coil(wing, on);
    root.add(m.mesh(wing, 'Power wing'));
    yield;
  }
  const right = new Kit(), rack = e + STORE_DX, bench = e + BENCH_DX;
  cellRack(right, rack, on); accessoryBench(right, bench, !!facts.bench?.making, on); house(right, level, on);
  if (item) right.at([bench, BENCH.top, BENCH.z + 0.015], 0, (k) => article(k, item));
  root.add(m.mesh(right, 'Racks and house'));
  yield;
  const work = new Kit();
  posts(work, level, kind, on);
  boards(work, plates, level, board, on, canUpgrade, ROSTER);
  pumpDesk(work, on, DESK, 'control desk');
  serviceLamp(work, { post: { x: 12, z: -6.95 }, lamp: { ...under.hall } });
  serviceLamp(work, { post: { x: e + 4.3, z: -6.9 }, lamp: { ...under.line } });
  if (under.aisle) serviceLamp(work, { post: { x: 29.45, z: -6.6 }, lamp: { ...under.aisle } });
  for (const l of upper) work.at([0, DECK.y, 0], 0, (k) => k.part('deck lamp', () => {
    const z = DECK.far + 0.24;
    k.rod('paint', tone.slate, [l.x + 1.1, 0, z], [l.x + 1.1, l.y + 0.36, z], 0.045, 0.04, 12); k.rod('paint', tone.slate, [l.x + 1.1, l.y + 0.33, z], [l.x, l.y + 0.33, l.z], 0.03, 0.03, 10);
    k.rod('paint', hue.hazard, [l.x, l.y - 0.06, l.z], [l.x, l.y + 0.33, l.z], 0.3, 0.1, 18, false); k.rod('standby', new T.Color(hue.warm).multiplyScalar(11), [l.x, l.y - 0.04, l.z], [l.x, l.y - 0.01, l.z], 0.26, 0.26, 18);
  }));
  siteProps(work, facts, lit);
  root.add(m.mesh(work, 'Work posts'));
  yield;

  // What the stores hold: the glass of the silo, the crystals in their cradles, the cells on their shelves.
  const vessels = new Kit(), silo = vessel(vessels, plates, { resource: 'silicon', kind: 'silo', x: SILO.x, y: 0, z: SILO.z, width: SILO.width, height: SILO.height }, 1, lit, root, m);
  root.add(m.mesh(vessels, 'Vessels'));
  const stock = (name: string, draw: (k: Kit) => void, places: readonly { x: number; y: number; z: number }[]) => {
    const k = new Kit();
    draw(k);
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
  const crystals = stock('Crystals', (k) => k.part('crystals', () => racked(k, kind)), cradles.map((c) => ({ ...c, z: c.z + 0.04 })));
  const cells = stock('Cells', (k) => k.part('cells', () => cell(k, kind, on)), shelved.map((p) => ({ ...p, x: rack + p.x })));
  root.add(plates.mesh(m.noise));
  yield;
  spot('bulk-' + kind, [RACK.x - RACK.width / 2, RACK.low, RACK.z - RACK.depth / 2], [RACK.x + RACK.width / 2, RACK.top, RACK.z + RACK.depth / 2], [RACK.x, RACK.tiers[1], RACK.z + 0.5]);
  spot('bulk-silicon', [SILO.x - SILO.width / 2, 0, SILO.z - SILO.width / 2], [SILO.x + SILO.width / 2, SILO.height, SILO.z + SILO.width * 0.44 + 0.2], [SILO.x, 2.8, SILO.z + SILO.width * 0.44 + 0.1]);
  spot('bulk-fuel_cells', [rack - STORE.width / 2, 0, STORE.z - STORE.depth / 2], [rack + STORE.width / 2, 3.9, STORE.z + STORE.depth / 2], [rack, 2.7, STORE.z + 0.42]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('desk-banks', [PRESS.x - 0.45, LANE.y, LANE.z - 0.5], [PRESS.x + 0.45, 3.8, LANE.z + 0.45], [PRESS.x, 3.4, LANE.z + 0.3]);
  for (const x of BANKS) spot('desk-banks', [x - 1.52, 0, LANE.z - 2.1], [x + 1.52, DECK.y - 0.28, LANE.z + 1.52],
    x === BANKS[2] ? [x - 0.84, 3.95, LANE.z + 0.93] : [x, 3.36, LANE.z + 0.94]);
  // The keyboard takes the visitor to the shoes. A pointer on the towering
  // jackets has the same action, all the way up the slant.
  for (const x of BANKS) for (let i = 0; i < 6; i++) {
    const p = bankAt(((i + 0.5) * BANK.long) / 6), r = i === 5 ? 1.65 : 2.26;
    spot('desk-banks', [x + p.x - r, p.y - 1.36, p.z - r], [x + p.x + r, p.y + 1.36, p.z + r]);
  }
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-control', [SAW.bed, 0.4, LANE.z - SAW.depth / 2], [SAW.to, SAW.top, LANE.z + SAW.depth / 2 + 0.05], [SAW.blade.x, 2, LANE.z + SAW.depth / 2]);
  spot('desk-control', [TURRET.x - TURRET.radius, 0, TURRET.z - TURRET.radius], [TURRET.x + TURRET.radius, 3.6, TURRET.z + TURRET.radius], [TURRET.x, 2.5, TURRET.z + 0.6]);
  // A tap on the power equipment leads to the same desk. Its sign stays below.
  if (level > 1) for (const x of TRANSFORMERS) spot('desk-control', [x - 1.9, DECK.y, OIL - 1.65], [x + 1.9, tall(0.224), OIL + 1.95]);
  if (level > 2) spot('desk-control', [COIL.x - 2.3, DECK.y, COIL.z - 2.3], [COIL.x + 2.3, tall(0.73), COIL.z + 2.3]);
  spot('bench', [bench - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [bench + BENCH.width / 2, 2.45, BENCH.z + BENCH.depth / 2], [bench, 1.9, BENCH.z]);
  const lenses = lineLamps(m, root, level);
  // The shared fall spans sixteen metres. A second layer reaches above the coil.
  const over = (x: number, z: number) => roofOver(x, z, level);
  const falls = [weather(room, over), weather(room, (x, z) => (over(x, z) ?? 0) - 16)] as const;
  falls[1].group.position.y = 16;
  root.add(...falls.map((w) => w.group));
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, kind, facts.cells, item, on), making = !!facts.bench?.making, tools = new Map<string, Tool>();
  const { shift, wheels } = plantShift(level, plan.id, making);
  for (const id of wheels) tools.set(id, valveWheel(m, root, heard, 'Valve ' + id, WHEELS[id as WheelId], id === 'oil' ? tone.ochre : tone.mint));
  let pace = facts.pace, crew: Crew | undefined, seconds = 0, outside = '';
  const blow = (time: number) => { seconds = time; for (const w of falls) w.pose(time); };
  /** A stop, a start, another pace or other stores: lamps, glasses, racks, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.cells!;
    pace = f.pace;
    let changed = lenses(f, lit);
    const now = JSON.stringify(f.outside);
    if (now !== outside) {
      outside = now; changed = true;
      const { daylight, fall } = f.outside, veil = fall ? 0.45 * fall.strength : 0;
      sky.look.uniforms.day!.value = daylight * (1 - veil);
      stars.visible = daylight < 0.3 && veil < 0.2;
      for (const w of falls) w.read(fall, seconds);
    }
    changed = crystals(f.feeds[0]!.share) || changed;
    changed = silo(f.feeds[1]!.share) || changed;
    changed = cells(f.product.share) || changed;
    const waits = standsBy(next);
    changed = !!crew?.traffic.rest(waits, direct) || changed;
    if (direct) {
      pose(0, pace, true, making);
      if (waits) for (const tool of tools.values()) tool.move(0, 9);
    }
    return changed;
  }
  read(plan);
  pose(0, pace, true, making);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = (dt) => blow(seconds + dt);
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a fuel cell plant'); }, heard, tools);
    team.every((t, dt) => { blow(t); pose(dt, pace, false, making); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = ({ x, y, z }: { x: number; y: number; z: number }, floor = 0) => new T.Vector3(x, floor + y - 0.1, z);
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: lampAt(under.hall), color: hue.warm, power: SERVICE_POWER, also: [lampAt(under.line), ...(under.aisle ? [lampAt(under.aisle)] : []), ...upper.map((l) => lampAt(l, DECK.y))] } } : {}),
    openings: [],
  };
}
