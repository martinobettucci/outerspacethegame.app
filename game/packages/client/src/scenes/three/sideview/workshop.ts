/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, hall, highBay, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { standsBy } from './standby';
import type { Tool } from './tools';
import { boards, pumpDesk } from './waterLine';
import { serviceLamp } from './waterWorks';
import { bay, couch } from './workshopBay';
import { annex, bench, stores, workbenches } from './workshopBenches';
import { workshopShift } from './workshopCrew';
import { fuelCell, steelBar } from './workshopLooks';
import {
  bars, bayEnd, BENCH, benchesAt, CELLS, CONSOLE, COUCH, couchesAt, deskAt, gateOf, glassOf, LAMP, lampsAt, levelBoard, ROSTER, shelved, shownOf, SILO, STEEL, tailOf, workshopRoom,
} from './workshopPlan';
import { openings, yard } from './workshopShell';
import { siteProps, workshopLamps } from './workshopWorks';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;
/** Light of a couch and of a bench where something goes on. [TUNE] */
const COUCH_GLOW = 24, BENCH_GLOW = 20;

/** The first view holds a couch at the first level, then a couch and a bench side by side. */
export const workshopPlace = (level: number): Place => ({ room: workshopRoom(level), start: level > 1 ? bayEnd(level) : 14.7, narrow: level > 1 ? bayEnd(level) - 1.4 : 14.2 });

export function* buildWorkshop(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.workshop!, lit = plan.active, on = Number(lit), e = bayEnd(level), t = tailOf(level);
  const room = workshopRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), glass = glassOf(level), board = levelBoard(level), desk = deskAt(level), under = lampsAt(level), X = couchesAt(level), B = benchesAt(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', ochre = '#c98f35', ice = '#9cc4d2';
    g.line(ochre, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.75], [L, -3.75], 0.1, [1.25, 0.56]);
    // A quiet edge round each couch and each bench: who works there stands inside it.
    for (const x of X) { const a = x - 2.1, b = x + 3.4; g.line(ice, [a, -5.75], [b, -5.75], 0.08); for (const c of [a, b]) g.line(ice, [c, -5.75], [c, -10.4], 0.08); }
    for (const x of B) { const a = x - 1.5, b = x + 1.5; g.line(ochre, [a, -5.75], [b, -5.75], 0.08); for (const c of [a, b]) g.line(ochre, [c, -5.75], [c, -10], 0.08); }
    for (const s of [-1.6, 1.6]) g.line(white, [gate.x + s, -7.6], [gate.x + s, -D], 0.11);
  });
  yield;
  yield* hall(root, m, room, [glass, gate], paint, { wall: 0x5f6468, low: 0x3a4046 }, -7.2);
  yield* cutFrame(root, m, room, [11, e + 2.3, ...(level > 1 ? [t - 0.1] : [])], lit, 23, true);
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
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4, colour = i % 3 === 1 ? hue.white : hue.warm;
    lamps.part('hall light ' + i, () => highBay(lamps, x, y, z, H - 0.23, colour, 11 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    if (i % 2) glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.2), color: 0xffe6be, power: on * 22 });
  }
  // The light of a place goes out with its job, whatever the others do.
  const near = [...X.map((x) => ({ at: new T.Vector3(x, 3.9, COUCH.z + 1.5), color: 0xd9f2ff, power: 0 })), ...B.map((x) => ({ at: new T.Vector3(x, 3.2, BENCH.z + 1.6), color: 0xffdcae, power: 0 }))];
  glows.push(...near);
  root.add(m.mesh(lamps, 'Services'));
  yield;
  const left = new Kit();
  stores(left, level, on);
  X.forEach((x, i) => couch(left, x, i, facts.couches[i]!, H));
  root.add(m.mesh(left, 'Stores and couches'));
  yield;
  const right = new Kit();
  B.forEach((x, i) => bench(right, x, i));
  annex(right, level, on);
  root.add(m.mesh(right, 'Benches and annex'));
  yield;
  const work = new Kit();
  boards(work, plates, level, board, on, canUpgrade, ROSTER);
  pumpDesk(work, on, desk, 'control desk');
  for (const l of under.front) serviceLamp(work, { post: { x: l.post, z: LAMP.post }, lamp: { x: l.x, y: LAMP.y, z: LAMP.z } });
  serviceLamp(work, { post: { x: under.back.post, z: LAMP.backPost }, lamp: { x: under.back.x, y: LAMP.high, z: LAMP.back } });
  siteProps(work, level, facts, lit);
  root.add(m.mesh(work, 'Work posts'));
  yield;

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
  const steel = stock('Steel bars', (k) => k.part('steel bars', () => steelBar(k)), bars), cells = stock('Fuel cells', (k) => k.part('fuel cells', () => fuelCell(k, on)), shelved);
  root.add(plates.mesh(m.noise));
  yield;
  spot('bulk-steel_l', [STEEL.x - STEEL.width / 2, 0, STEEL.z - STEEL.depth / 2], [STEEL.x + STEEL.width / 2, STEEL.top, STEEL.z + STEEL.depth / 2], [STEEL.x, 2.4, STEEL.z + 0.44]);
  spot('bulk-silicon', [SILO.x - SILO.width / 2, 0, SILO.z - SILO.width / 2], [SILO.x + SILO.width / 2, SILO.height, SILO.z + SILO.width * 0.44 + 0.2], [SILO.x, 2.8, SILO.z + 1.14]);
  spot('bulk-fuel_cells', [CELLS.x - CELLS.width / 2, 0, CELLS.z - CELLS.depth / 2], [CELLS.x + CELLS.width / 2, CELLS.top, CELLS.z + CELLS.depth / 2], [CELLS.x, 2.4, CELLS.z + 0.34]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  X.forEach((x, i) => spot('couch-' + (i + 1), [x - 1.6, 0, COUCH.z - 0.55], [x + COUCH.rails, 1.75, CONSOLE.z + CONSOLE.depth / 2], [x, 1.75, COUCH.z]));
  B.forEach((x, i) => spot('bench-' + (i + 1), [x - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [x + BENCH.width / 2, 2.1, CONSOLE.z + CONSOLE.depth / 2], [x, 2, BENCH.z]));
  const lenses = workshopLamps(m, root, level), heard = new Chorus();
  settle(root);
  yield;
  const couches = yield* bay(stage, root, heard, level, facts.couches, plan.id, on), benches = yield* workbenches(stage, root, heard, level, facts.benches, on);
  yield;

  const shift = workshopShift(level, plan.id, facts), tools = new Map<string, Tool>();
  let paces: number[] = [], crafts: number[] = [], crew: Crew | undefined;
  /** A stop, a start, another pace or other stocks: lamps, racks, arms and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.workshop!, a = f.couches.map((c) => lit && c.going), b = f.benches.map((c) => lit && c.going);
    paces = a.map((going) => (going ? f.pace : 0)); crafts = b.map((going) => (going ? f.pace : 0));
    let changed = lenses(f, lit);
    changed = steel(f.feeds[0]!.share) || changed;
    changed = silo(f.feeds[1]!.share) || changed;
    changed = cells(f.feeds[2]!.share) || changed;
    changed = couches.light(a) || changed;
    changed = benches.light(b) || changed;
    [...a.map((going) => (going ? COUCH_GLOW : 0)), ...b.map((going) => (going ? BENCH_GLOW : 0))].forEach((power, i) => { if (near[i]!.power !== power) { near[i]!.power = power; changed = true; } });
    changed = !!crew?.traffic.rest(standsBy(next), direct) || changed;
    if (direct) { couches.pose(0, paces, true); benches.pose(0, crafts, true); }
    return changed;
  }
  read(plan);
  couches.pose(0, paces, true); benches.pose(0, crafts, true);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a workshop'); }, heard, tools);
    team.every((_, dt) => { couches.pose(dt, paces); benches.pose(dt, crafts); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = (x: number, y: number, z: number) => new T.Vector3(x, y - 0.1, z), [first, ...others] = under.front;
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: lampAt(first!.x, LAMP.y, LAMP.z), color: hue.warm, power: SERVICE_POWER, also: [...others.map((l) => lampAt(l.x, LAMP.y, LAMP.z)), lampAt(under.back.x, LAMP.high, LAMP.back)] } } : {}),
    openings: lit ? [gate, glass].map((g) => ({ at: new T.Vector3(g.x, g.height / 2, -D), half: new T.Vector2(g.width / 2, g.height / 2), way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: g === gate ? 1.4 : 0.7 })) : [],
  };
}
