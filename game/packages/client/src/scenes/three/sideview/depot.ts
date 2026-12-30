/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { ROOM_CREW_STEPS } from '@atg/shared';
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { depotShift, walkHeight } from './depotCrew';
import { gantry, weighLine } from './depotLine';
import { depotRoom, DOOR, gauges, HALL, LEVEL, ROSTER, SCALES, vesselsAt, WEIGH, WING } from './depotPlan';
import { column, vessel } from './depotVessels';
import { bankAtHorizon, cutFrame, hall, highBay, markings, Plates, trim } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue, lamp, screen } from './machines';
import { vista } from './port';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';

export const depotPlace = (level: number): Place => ({ room: depotRoom(level), start: 10.7, narrow: 9.5 });

/** Dispatch console. The vertical scale between the screens is the whole
 * store. The dark part above the two colours is available space. */
function dispatch(k: Kit, plates: Plates, level: number, on: number, canUpgrade: boolean) {
  k.part('dispatch', () => k.at([SCALES.x, 0, SCALES.z], 0, (a) => {
    a.box('machine', 0x546168, [0, 0.5, 0], [1.94, 1, 0.68], { bevel: 0.07 });
    a.box('paint', 0x293740, [0, 1.04, 0.05], [2.14, 0.08, 0.86]);
    for (const x of [-0.62, 0.62]) {
      a.box('paint', 0x39464d, [x, 0.48, 0.34], [0.61, 0.72, 0.04]);
      a.box('steel', 0x798486, [x, 0.76, 0.38], [0.29, 0.03, 0.04]);
      screen(a, hue.cool, 1.4 * on, [x, 1.41, -0.07], 0.57, 0.39, x * 7);
      for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++)
        a.box('paint', i === 9 ? hue.hazard : 0x586165, [x * 0.7 - 0.19 + i * 0.042, 1.083, 0.265 + j * 0.043],
          [0.038, 0.006, 0.037], { bevel: 0 });
    }
    a.box('steel', 0x798587, [0, 1.97, -0.12], [0.53, 1.78, 0.26]);
    a.box('shade', 0x091920, [0, 1.96, 0.023], [0.42, 1.56, 0.026]);
    for (let i = 0; i <= 10; i++) a.box('paint', 0xe9e0ca, [0.211, 1.21 + 0.15 * i, 0.06], [i % 5 ? 0.046 : 0.082, 0.02, 0.03]);
    lamp(a, hue.warm, 4 * on, [0, 2.8, 0.05], [0.37, 0.032, 0.04]);
  }));
  for (const [post, roster] of [[ROSTER, true], [LEVEL, false]] as const) {
    k.part(roster ? 'duty board' : 'level board', () => k.at([post.x, 0, post.z], 0, (a) => {
      a.box('steel', hue.dark, [0, 0.06, 0], [0.86, 0.12, 0.64]);
      a.girder('paint', 0x3c545c, [0, 0.12, 0], [0, 1.31, 0], 0.21, 0.23);
      a.box('paint', 0x536770, [0, 1.56, 0], [1.08, 1.18, 0.26]);
      a.box('shade', 0x101b20, [0, 1.56, 0.14], [0.93, 1, 0.04]);
      lamp(a, hue.warm, 3 * on, [0, 2.08, 0.165], [0.89, 0.032, 0.047]);
      if (roster) screen(a, 0x5cf1c2, 1.3 * on, [0, 1.54, 0.21], 0.76, 0.76);
      else {
        if (canUpgrade) for (const s of [-1, 1]) a.rod('paint', hue.hazard, [s * 0.31, 1.72, 0.18], [0, 1.95, 0.18], 0.04);
        plates.put(String(level), [post.x, canUpgrade ? 1.39 : 1.56, post.z + 0.17], 0.48);
      }
    }));
  }
}

/** Light through the truck door. The apron and pipework carry the eye to
 * the horizon. There is no waiting truck to promise a delivery. */
function dock(k: Kit, depth: number, lit: boolean) {
  const { x, width, height } = DOOR, z = -depth + 0.9;
  k.part('loading gate', () => {
    trim(k, DOOR, -depth, 0x4d565d, 0.91);
    for (const s of [-1, 1]) {
      const rail = x + s * (width / 2 + 0.12);
      k.box('machine', 0x4d565d, [rail, height / 2, z], [0.29, height, 0.36]);
      for (let j = 0; j < 9; j++)
        k.box('paint', j % 2 ? hue.hazard : hue.dark, [rail, 0.24 + j * 0.48, z + 0.2], [0.28, 0.48, 0.04], { bevel: 0 });
      k.box('rubber', 0x17181a, [rail, 0.39, z + 0.25], [0.44, 0.78, 0.21]);
      lamp(k, lit ? 0x8bf6bb : 0xff482e, 6, [rail, 5.18, z + 0.23], [0.18, 0.34, 0.11]);
    }
    k.rod('steel', 0x647177, [x - 2.5, height, z], [x + 2.5, height, z], 0.34, 0.34, 20);
    if (!lit) k.ribs('steel', 0x59666a, [x, height / 2, z], width, height, 0.24, 0.075);
  });
}

function apron(stage: Stage, root: T.Group, length: number, depth: number) {
  const yard = new Kit();
  yard.part('apron', () => {
    bankAtHorizon(yard, length, depth, 130, 0x797977);
    yard.box('concrete', 0x797977, [length / 2, -0.09, -depth - 37], [length + 260, 0.12, 74], { bevel: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++)
      lamp(yard, s > 0 ? hue.cool : hue.warm, 5, [DOOR.x + s * 2.4, 0.11, -depth - 5 * i - 3], [0.22, 0.19, 0.24]);
    for (let i = 0; i < 8; i++) {
      const x = -46 + i * 11, y = 2.6 + (i * 13) % 4;
      yard.rod('paint', 0x46525b, [x, 0, -depth - 54], [x, y, -depth - 54], 3.9, 3.9, 24);
      yard.rod('steel', hue.steel, [x, y, -depth - 54], [x, y + 0.8, -depth - 54], 3.9, 0.5, 20);
      lamp(yard, hue.warm, 3.8, [x, y + 0.92, -depth - 54], [0.27, 0.24, 0.27]);
    }
  });
  const out = stage.matter.mesh(yard, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage));
}

/** The insulated bins sit on short decks. Floor level is always free for the crew. */
function bank(k: Kit, x: number, z: number, width: number, depth: number, tiers: number, step: number, on: number) {
  k.part('transfer frame ' + x, () => {
    for (const s of [-1, 1]) for (const u of [-1, 1]) {
      const px = x + s * (width / 2 - 0.075), pz = z + u * (depth / 2 - 0.1);
      k.girder('paint', 0x324852, [px, 0, pz], [px, tiers * step + 0.32, pz], 0.14, 0.14);
    }
    for (let i = 0; i <= tiers; i++) {
      const y = 0.32 + step * i;
      k.box('machine', 0x46545b, [x, y - 0.088, z], [width, 0.176, depth]);
      k.girder('paint', 0xb18136, [x - width / 2, y - 0.11, z + depth / 2], [x + width / 2, y - 0.11, z + depth / 2], 0.21, 0.15);
      for (let j = -1; j <= 1; j++) lamp(k, hue.warm, on * 2.7, [x + j * width * 0.325, y - 0.1, z + depth / 2 + 0.08], [width * 0.21, 0.026, 0.01]);
    }
  });
}

/** The glazed control cabin stands against the foot of the lattice mast.
 * A railed walk reaches its pressure taps. The upper tier gets a skylight. */
function transfer(k: Kit, n: number, on: number) {
  const start = HALL + n * WING, x = start + 1.86, z = -9.45, top = n ? 12.74 : 10.12;
  bank(k, start + 7.225, z, 7.64, 3.61, n + 2, 3.82, on);
  k.part('transfer mast ' + n, () => {
    const back = z - 1.82;
    for (const s of [-1, 1]) for (const dz of [0, -1.3]) k.girder('paint', 0xcdcaba,
      [x + s * 0.86, 0, back + dz], [x + s * 0.86, top, back + dz], 0.17, 0.18);
    for (let h = 0.12; h < top - 1.4; h += 1.4) for (const s of [-1, 1])
      k.rod('steel', 0x7d888d, [x + s * 0.86, h, back], [x - s * 0.86, h + 1.4, back], 0.063);
    k.box('paint', 0xc3bbab, [x, top, z - 0.64], [2.3, 0.26, 5.3]);
    k.girder('paint', hue.hazard, [x, top - 0.2, z - 2.5], [x, top - 0.2, z + 1.91], 0.34, 0.23);
    lamp(k, hue.cool, 6 * on, [x, top - 0.38, z + 1.64], [0.85, 0.12, 0.37]);
    const y = walkHeight;
    for (const h of [0.11, y - 0.1, y + 2.61]) k.box('paint', 0xc5c0ae, [x, h, z], [2.85, 0.2, 3.31]);
    k.box('panel', 0x374852, [x, y / 2, z], [2.66, y - 0.24, 3.16]);
    k.box('machine', 0x4e5e5c, [x, 1.42, z + 1.57], [1.36, 2.78, 0.1]);
    lamp(k, hue.warm, 1.5 * on, [x, y + 1.1, z - 1.46], [2.3, 1.97, 0.05]);
    k.box('glass', 0x7bc2d1, [x, y + 1.27, z + 1.5], [2.62, 2.53, 0.04]);
    for (const dx of [-1.33, 0, 1.33]) k.box('paint', hue.dark, [x + dx, y + 1.27, z + 1.54], [0.09, 2.56, 0.14]);
    k.box('paint', 0x34404a, [x, y + 0.45, z + 0.91], [2.54, 0.9, 0.36]);
    for (const s of [-1, 1]) screen(k, hue.cool, on, [x + 0.6 * s, y + 1.24, z + 0.8], 0.66, 0.4, s);
    if (n) {
      k.box('panel', 0xccc8bb, [start + 7.23, top - 0.66, z], [7.78, 0.22, 3.89]);
      k.box('glass', 0x69adc0, [start + 7.23, top - 0.51, z], [6.9, 0.08, 2.3]);
      lamp(k, hue.cool, on * 3, [start + 7.23, top - 0.8, z + 1.93], [6.88, 0.04, 0.05]);
    }
  });
  k.part('pressure walk ' + n, () => {
    const lo = start + 0.18, hi = start + WING - 0.18;
    const mid = (lo + hi) / 2;
    k.box('steel', 0x54626b, [mid, walkHeight - 0.09, -6.62], [hi - lo, 0.18, 1.88]);
    k.box('steel', 0x54626b, [x, walkHeight - 0.09, -7.675], [1.32, 0.18, 0.23]);
    // The braces land on the beam behind the watch's path, clear of the valves.
    k.girder('paint', hue.dark, [lo, walkHeight - 0.72, -7.43], [hi, walkHeight - 0.72, -7.43], 0.16, 0.14);
    for (const px of [lo + 0.08, mid, hi - 0.08]) {
      k.girder('paint', 0x586365, [px, 0, -7.43], [px, walkHeight - 0.18, -7.43], 0.16, 0.14);
      k.box('steel', 0x41494e, [px, 0.06, -7.43], [0.26, 0.12, 0.22]);
    }
    for (const h of [walkHeight + 0.53, walkHeight + 1.06])
      k.rod('paint', hue.hazard, [lo, h, -5.7], [hi, h, -5.7], 0.034);
    for (let j = 0; j < 7; j++) {
      const px = lo + j * (hi - lo) / 6;
      k.rod('paint', hue.hazard, [px, walkHeight, -5.7], [px, walkHeight + 1.06, -5.7], 0.035);
      k.rod('steel', hue.steel, [px, walkHeight - 0.18, -5.74], [px, walkHeight - 0.72, -7.43], 0.06);
    }
  });
}

export function* buildDepot(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), lit = plan.active, on = Number(lit);
  const room = depotRoom(level), { length: L, height: H, depth: D } = room;
  const towers = Array.from({ length: level - 1 }, (_, i) => i);
  const paint = markings(room, (g) => {
    const amber = '#db982c', white = '#d6d2b7';
    g.line(amber, [0, -2.04], [L, -2.04], 0.1);
    g.line(white, [0, -4.7], [L, -4.7], 0.1, [1.25, 0.56]);
    g.frame(amber, 7.07, -7.18, 9.6, 2.45);
    g.hatch(amber, 7.1, -4.74, 9.5, 0.53, 0.59);
    for (const x of [0.83, 4.57]) g.line(white, [x, -7.2], [x, -D], 0.11);
    g.text(white, '01', DOOR.x, -11.45, 0.94);
    for (let x = 2.3; x < L - 2; x += 8.3) {
      for (const s of [-1, 1]) g.line(white, [x - 0.48, -1.32 + s * 0.41], [x + 0.47, -1.32], 0.15);
    }
    for (const n of towers) g.frame(amber, HALL + WING * n + 0.33, -7.2, WING - 0.66, 2.1);
  });
  // No extra light sources beyond the common stage lights.
  yield;
  yield* hall(root, m, room, [DOOR], paint, { wall: 0x455b62, low: 0x30444a }, -7.2);
  yield* cutFrame(root, m, room, [2.95, 19.9, 24.26, ...towers.map((n) => HALL + WING * n)], lit, 7);
  const shell = new Kit();
  dock(shell, D, lit);
  root.add(m.mesh(shell, 'Loading gate'));
  if (lit) apron(stage, root, L, D);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const beam = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.18, colour = i % 3 === 1 ? hue.white : hue.warm;
    beam.part('weigh house light ' + i, () => highBay(beam, x, y, z, H - 0.23, colour, 11 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.9), color: i % 2 ? 0x9edaff : 0xffe6be, power: on * 34 });
  }
  bank(beam, 31.62, -8.7, 14.72, 1.94, 3, 2.46, on);
  // Overhead supply lines run behind the vessels, down into the service floor.
  beam.part('bulk manifold', () => {
    for (const [j, ink] of [0x597781, 0x935335, 0x767d82].entries()) {
      const y = 8.83 - j * 0.41, z = -11.6 - j * 0.48;
      beam.rod('paint', ink, [5.4, y, z], [38.5, y, z], 0.17, 0.17, 16);
      for (let x = 6.7; x < 38; x += 2.7) {
        beam.rod('steel', 0x48515b, [x - 0.06, y, z], [x + 0.06, y, z], 0.22, 0.22, 16);
        beam.rod('paint', ink, [x, y, z], [x, 0, z], 0.084);
      }
    }
  });
  root.add(m.mesh(beam, 'Services'));
  yield;
  for (const n of towers) {
    const k = new Kit();
    transfer(k, n, on);
    root.add(m.mesh(k, 'Transfer ' + n));
    yield;
  }

  const instruments = new Kit();
  dispatch(instruments, plates, level, on, plan.objects.some(o => o.id === 'desk-level'));
  gantry(instruments, lit);
  root.add(m.mesh(instruments, 'Loading and weighing'));
  const ready = column(m, root, 'Ready stock', 0x54d3ed, lit, SCALES.x, 1.21, SCALES.z + 0.064, 0.31, 1.5);
  const pooled = column(m, root, 'Market pools', 0xffa442, lit, SCALES.x, 1.21, SCALES.z + 0.064, 0.31, 1.5);
  const scalePin: V3 = [SCALES.x, 3.09, SCALES.z];
  spot('desk-scale', [4.67, 0, -6.58], [6.83, 2.88, -5.62], scalePin);
  spot('desk-scale', [7.29, 0, WEIGH.z - 1.08], [16.43, 2.35, WEIGH.z + 1.08], scalePin);
  spot('desk-scale', [WEIGH.scale - 0.8, 2.35, WEIGH.z - 1], [WEIGH.scale + 0.8, 5.91, WEIGH.z + 1.18], scalePin);
  for (const [id, at] of [['desk-shift', ROSTER], ['desk-level', LEVEL]] as const) {
    if (plan.objects.some((o) => o.id === id))
      spot(id, [at.x - 0.58, 0, at.z - 0.32], [at.x + 0.58, 2.18, at.z + 0.32], [at.x, 2.4, at.z]);
  }
  yield;

  const places = vesselsAt(level), glasses: ((g: ReturnType<typeof gauges>) => boolean)[] = [];
  // Batch nearby vessels. A glass is separate from the shell so the level can change at any time.
  for (let i = 0; i < places.length; i += 7) {
    const k = new Kit();
    for (let n = i; n < Math.min(places.length, i + 7); n++) {
      const p = places[n]!, { resource, x, y, z, width, height } = p, half = width / 2;
      const glass = vessel(k, plates, p, n + 1, lit, root, m);
      glasses.push((g) => glass(g.fill.get(resource) ?? 0));
      // Aim below the keeper's name on the first silos and above the
      // level board on the right. Only the top rim clears the gantry.
      const pin = Math.abs(x - WEIGH.scale) < 1 ? 0.875 : x < WEIGH.scale ? 0.42 : 0.56;
      spot('bulk-' + resource, [x - half, y, z - half], [x + half, y + height, z + half + 0.09],
        [x, y + height * pin, z + width * 0.44 + 0.07]);
      if (n % 2) yield;
    }
    root.add(m.mesh(k, 'Vessels ' + i));
    yield;
  }
  root.add(plates.mesh(m.noise));
  settle(root);
  yield;
  const heard = new Chorus(), line = weighLine(m, root, heard, lit);
  function read(next: RoomPlan) {
    const g = gauges(next);
    let changed = line.stock(g.stocked);
    changed = ready(g.ready) || changed;
    changed = pooled(g.pooled, g.ready) || changed;
    for (const glass of glasses) changed = glass(g) || changed;
    return changed;
  }
  read(plan);
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const crew = yield* crewOf(stage, root, depotShift(level, plan.id), crewShown(plan.crew, level), plan.folk,
      () => { throw Error('A fixed gantry has no vehicle'); }, heard);
    crew.every((_, dt) => line.pose(dt * (0.5 + 0.5 * plan.crew / ROOM_CREW_STEPS)));
    tick = crew.tick;
  }
  return {
    marks, shafts, pools, glows, heard, tick, read,
    openings: lit ? [{
      at: new T.Vector3(DOOR.x, DOOR.height / 2, -D), half: new T.Vector2(DOOR.width / 2, DOOR.height / 2),
      way: new T.Vector3(0.18, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: 1.4,
    }] : [],
  };
}
