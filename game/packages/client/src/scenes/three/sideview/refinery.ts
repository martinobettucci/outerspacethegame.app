/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Crystal } from '../../../interior/refinery';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { paint as C, TAU } from '../atelier';
import { batch, cycle, hold } from '../architecture/factoryCycles';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { grounds, sideOf, starField, tallSky, weather } from './openAir';
import { refineryShift, type WheelId } from './refineryCrew';
import {
  accessoryBench, bath, belt, caseMaker, cellRack, crystalKit, crystalRack, gantry, loader, posts, stations,
} from './refineryLines';
import { article, cap, cell, CHARGE, charge, liquorOf, shine, tone, tray } from './refineryLooks';
import {
  batchAt, BATH, BELT, BENCH, BENCH_X, BULB, bulbsAt, CELL_TOP, COLUMN_A, COLUMN_B, COOLERS, cradles, CUP, DESK, FAN, FILL_LINE, FLARE, HEADS, inletAt, lampsAt,
  levelBoard, LOADER, pilot, PUMP, RACK, RAIL, refineryRoom, ROOF_FAN, roofOver, ROSTER, seats, shelved, shownOf, SILO, stationsAt, STORE, TEMPO, toolAt, TRAY, trayAt, traysOn, UNIT, WHEELS,
} from './refineryPlan';
import { apron, cabin, dutyLights, shelters, tags } from './refineryShell';
import { bulb, columns, coolers, galleries, manifold, stack, stairs } from './refineryTowers';
import { lineLamps, siteProps } from './refineryWorks';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, standsBy } from './standby';
import { valveWheel, type Tool } from './tools';
import { chance, Streaks } from './streaks';
import { boards, pumpDesk } from './waterLine';

type Crew = ReturnType<typeof crewOf> extends Generator<unknown, infer R> ? R : never;
/** Strength of the lamp of each place where the crew waits. [TUNE] */
const SERVICE_POWER = 44;

export const refineryPlace = (level: number): Place => ({ room: refineryRoom(level), start: (BATH.x - BATH.width / 2 + COLUMN_B.x + COLUMN_B.radius) / 2 });

/** Everything that moves: the line on one clock, the bench on its own. */
function* moving(m: Matter, root: T.Group, heard: Chorus, level: number, kind: Crystal, cells: number, item: string | null, on: number, glow: Scene['glows'][number]) {
  const make = (name: string, part: string, draw: (k: Kit) => void, shade = false) => { const k = new Kit(); k.part(part, () => draw(k)); const o = m.mesh(k, name); root.add(shade ? o : shadeless(o)); return o; };
  const { clear } = liquorOf(kind), at = stationsAt(level), seat = seats(cells), n = traysOn(level);
  const cup = make('Cup', 'cup', (k) => {
    const r = CUP.radius;
    k.rod('steel', tone.brass, [0, -0.05, 0], [0, -0.004, 0], r - 0.04, r - 0.02, 26);
    k.add('steel', tone.brass, new T.TorusGeometry(r - 0.01, 0.022, 8, 34).rotateX(Math.PI / 2).translate(0, 0.3, 0));
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; k.rod('steel', 0xa9b1b5, [Math.cos(a) * (r - 0.03), -0.03, Math.sin(a) * (r - 0.03)], [Math.cos(a) * (r - 0.01), 0.3, Math.sin(a) * (r - 0.01)], 0.012, 0.012, 7); }
    for (const s of [-1, 1]) { k.rod('steel', 0xa9b1b5, [s * (r - 0.01), 0.3, 0], [s * (r - 0.01), 1.02, 0], 0.018, 0.018, 8); k.rod('steel', 0xa9b1b5, [s * (r - 0.01), 1.02, 0], [0, CUP.yoke, 0], 0.018, 0.018, 8); }
    k.rod('steel', 0xc2c8c8, [0, CUP.yoke, 0], [0, CUP.yoke + CUP.rod, 0], 0.036, 0.036, 12);
  });
  const crystal = make('Bath crystal', 'bath crystal', (k) => crystalKit(k, 'bath crystal', kind, 1, on));
  const carriage = make('Carriage', 'carriage', (k) => {
    for (const s of [-1, 1]) { k.box('paint', tone.rust, [s * 0.15, 0.16, 0], [0.2, 0.1, 2 * RAIL.apart + 0.1]); for (const d of [-1, 1]) k.rod('steel', hue.dark, [s * 0.15, 0.155, d * (RAIL.apart - 0.03)], [s * 0.15, 0.155, d * (RAIL.apart + 0.03)], 0.05, 0.05, 14); }
    k.box('machine', tone.iron, [0, 0.36, -0.27], [0.44, 0.3, 0.16], { bevel: 0.03 }); k.rod('machine', hue.dark, [0.24, 0.36, -0.27], [0.4, 0.36, -0.27], 0.09, 0.09, 14);
  });
  const wide = Math.abs(seat[0]!) * 2 + 0.26;
  const heads = make('Filling heads', 'filling heads', (k) => {
    for (const x of seat) { k.rod('steel', 0xb9c1c4, [x, 0.02, 0], [x, 0.2, 0], 0.03, 0.05, 14); k.rod('gauge', shine(clear, 0.2 + 0.8 * on), [x, 0.2, 0], [x, 0.3, 0], 0.055, 0.055, 14); }
    k.box('machine', tone.iron, [0, 0.36, 0], [wide, 0.12, 0.26], { bevel: 0.02 }); k.rod('steel', 0xc2c8c8, [0, 0.42, 0], [0, 1.55, 0], 0.045, 0.045, 14);
  });
  const press = make('Press plate', 'press plate', (k) => { k.box('steel', 0x9aa3a6, [0, 0.045, 0], [1.16, 0.09, 0.36]); k.box('paint', tone.rust, [0, 0.14, 0], [0.6, 0.1, 0.26]); k.rod('steel', 0xc2c8c8, [0, 0.19, 0], [0, 1.2, 0], 0.055, 0.055, 14); });
  heads.position.set(at.fill, 0, BELT.z); press.position.set(at.seal, 0, BELT.z);
  // The trays, their charges and their caps: one draw for each matter.
  const kit = (draw: (k: Kit) => void, part: string) => { const k = new Kit(); k.part(part, () => draw(k)); return k; };
  const place = (i: number, clock: number) => trayAt(i, level, clock), put = new T.Matrix4(), spin = new T.Quaternion(), size = new T.Vector3(1, 1, 1), spot = new T.Vector3();
  const start = Array.from({ length: n }, (_, i) => new T.Matrix4().makeTranslation(place(i, 0).x, BELT.y, BELT.z)), seated = start.flatMap((p) => seat.map((x) => p.clone().multiply(new T.Matrix4().makeTranslation(x, TRAY.thick, 0))));
  const trays = m.copies(kit((k) => tray(k, seat), 'trays'), 'Trays', start), charges = m.copies(kit((k) => charge(k, kind, on), 'charges'), 'Charges', seated.map((p) => p.clone().multiply(new T.Matrix4().makeTranslation(0, CHARGE.low, CHARGE.out)).scale(new T.Vector3(1, CHARGE.high, 1)))), caps = m.copies(kit(cap, 'caps'), 'Caps', seated);
  for (const g of [trays, charges, caps]) { root.add(g); g.traverse((o) => { o.frustumCulled = false; }); }
  const set = (g: T.Group, i: number, x: number, y: number, z: number, sx: number, sy = sx) => { put.compose(spot.set(x, y, z), spin, size.set(sx, sy, sx)); for (const o of g.children) (o as T.InstancedMesh).setMatrixAt(i, put); };
  yield;
  // Both fans turn in the plane of their housings. The wheel turns about the pump shaft.
  const rotor = (name: string, f: typeof FAN) => {
    const o = make(name, name.toLowerCase(), (k) => {
      const r = f.radius;
      k.rod('steel', C.brass, [0, -0.004 * UNIT, 0], [0, 0.004 * UNIT, 0], r * 0.3, r * 0.24, 18);
      for (let i = 0; i < 5; i++) k.at([0, 0, 0], i * TAU / 5, (blade) => {
        blade.box('steel', i ? C.frost : C.ochre, [r * 0.62, 0, 0], [r * 0.72, 0.004 * UNIT, r * 0.36], { rot: [0.35, 0, 0], bevel: 0 });
      });
    });
    o.position.set(f.x, f.y, f.z);
    return o;
  };
  const roof = rotor('Roof fan', ROOF_FAN), fan = level > 1 ? rotor('Cooler fan', FAN) : undefined;
  const pump = make('Return pump', 'impeller', (k) => {
    k.rod('paint', 0xd9872f, [-0.072, 0, 0], [0.072, 0, 0], PUMP.radius, PUMP.radius, 24);
    for (const s of [-1, 1]) k.box('panel', tone.pearl, [0.084, 0.4 * s, 0], [0.04, 0.28, 0.18]);
  });
  pump.position.set(PUMP.x, PUMP.y, PUMP.z);
  const { z: bz, depth } = BENCH, tool = item ? make('Bench tool', 'bench tool', (k) => {
    k.box('paint', tone.rust, [0, 0.42, -0.12], [0.24, 0.3, 0.12]); k.box('paint', tone.rust, [0, 0.42, 0], [0.13, 0.12, 0.14]);
    k.rod('steel', 0xb9c1c4, [0, 0.12, 0.06], [0, 0.48, 0.06], 0.04, 0.05, 14); k.rod('steel', 0xc9b27a, [0, 0, 0.06], [0, 0.12, 0.06], 0.012, 0.035, 12);
  }) : undefined;
  const gleam = item ? new Streaks(26, 0xffd9a0, [0.012, 0.012, 0.012]) : undefined;
  // Bubbles in the bath and the bulbs, and the liquor that climbs one column and comes down the other.
  const bulbs = bulbsAt(level), EACH = 34, bubbles = new Streaks(bulbs.length * EACH + 40, clear, [0.034, 0.034, 0.02]), climb = new Streaks(44, clear, [0.13, 0.2, 0.01]);
  // These are process levels. The quantities owned by the player are on the racks and in the silo.
  const receivers = bulbs.map((x, i) => {
    const inlet = inletAt(x);
    const valve = make('Inlet ' + i, 'inlet wheel', (k) => {
      k.rod('paint', C.ochre, [0, -0.003 * UNIT, 0], [0, 0.003 * UNIT, 0], inlet.radius, inlet.radius, 18);
      k.box('panel', C.pearl, [0.011 * UNIT, 0.0045 * UNIT, 0], [0.014 * UNIT, 0.003 * UNIT, 0.006 * UNIT], { bevel: 0.01 });
    });
    valve.position.set(inlet.x, inlet.y, inlet.z);
    const half = 0.044 * UNIT;
    const gauge = make('Gauge ' + i, 'receiver glass', (k) => {
      k.box('gauge', shine(clear, 0.12 + on), [0, half, 0], [0.014 * UNIT, 2 * half, 0.012], { bevel: 0 });
    });
    gauge.position.set(x, BULB.y - half, BULB.z + BULB.radius + 0.215);
    return { valve, gauge, late: i * 5 };
  });
  const flame = level > 2 ? new Streaks(46, 0xffa040, [0.23, 0.44, 0.19]) : undefined;
  for (const s of [gleam, bubbles, climb, flame]) if (s) root.add(s.mesh);
  let clock = 3, own = 0, now = 0, first = true;
  const still = new T.Quaternion();
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false, making = false) {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now * TEMPO;
    const b = batchAt(clock);
    cup.position.set(b.x, b.y, LOADER.z); carriage.position.set(b.x, RAIL.y, RAIL.z);
    crystal.position.set(b.x, b.y, LOADER.z); crystal.scale.setScalar(Math.max(0.001, b.size));
    heads.position.y = HEADS.up + (HEADS.down - HEADS.up) * b.head;
    press.position.y = 1.85 + (CELL_TOP + 0.006 - 1.85) * b.press;
    for (let i = 0; i < n; i++) {
      const { x, charge: full, sealed } = place(i, clock);
      set(trays, i, x, BELT.y, BELT.z, 1);
      seat.forEach((dx, j) => {
        const q = i * seat.length + j;
        set(charges, q, x + dx, BELT.y + TRAY.thick + CHARGE.low, BELT.z + CHARGE.out, full > 0 ? 1 : 0, CHARGE.high * full);
        set(caps, q, x + dx, BELT.y + TRAY.thick, BELT.z, sealed ? 1 : 0);
      });
    }
    for (const g of [trays, charges, caps]) for (const o of g.children) (o as T.InstancedMesh).instanceMatrix.needsUpdate = true;
    const seconds = clock / TEMPO, fire = pilot(seconds, now);
    glow.power = fire * now * 58;
    for (const { valve, gauge, late } of receivers) {
      const t = (seconds + cycle - late) % cycle;
      valve.rotation.y = TAU * hold(t, 9.5, 11, 14.5, cycle);
      gauge.scale.y = batch.stock(t);
    }
    roof.rotation.y = seconds * TAU / 1.6;
    pump.rotation.x = seconds * TAU / 1.2;
    heard.motor('roof fan', 'fan', [ROOF_FAN.x, ROOF_FAN.y, ROOF_FAN.z], heard.speed('roof fan', seconds), 1, 0.23);
    heard.motor('return pump', 'pump', [PUMP.x, PUMP.y, PUMP.z], heard.speed('return pump', seconds), 1, 0.34);
    if (fan) {
      fan.rotation.y = seconds * TAU / 1.1;
      heard.motor('cooler fan', 'fan', [FAN.x, FAN.y, FAN.z], heard.speed('cooler fan', seconds), 1, 0.36);
    }
    heard.motor('cup rail', 'slide', [b.x, RAIL.y, RAIL.z], heard.speed('cup rail', b.x), 1.6, 0.34);
    heard.motor('cup', 'cable', [b.x, RAIL.y, RAIL.z], heard.speed('cup', b.y), 1.5, 0.4);
    if (b.x > BATH.x - 0.1 && heard.passes('dip', CUP.up - b.y, 0.7)) heard.strike('dip', [BATH.x, BATH.level, BATH.z], 0.8); else heard.speed('dip', CUP.up - b.y);
    // The step goes back to zero with each lap: that is no motion.
    heard.motor('belt', 'belt', [at.fill, BELT.y, BELT.z], Math.max(0, heard.speed('belt', b.step)), 0.8, 0.4);
    if (heard.passes('heads', b.head, 0.98)) heard.strike('coupling', [at.fill, CELL_TOP, BELT.z], 0.5);
    if (heard.passes('heads off', 1 - b.head, 0.02)) heard.strike('release', [at.fill, CELL_TOP, BELT.z], 0.4);
    if (heard.passes('seal', Number(b.capped), 1)) heard.strike('seal', [at.seal, CELL_TOP, BELT.z], 0.7);
    if (now > 0) {
      heard.voice({ id: 'bath', clip: 'room/bath', at: [BATH.x, BATH.level, BATH.z], power: 0.4 * Math.sqrt(now) });
      heard.voice({ id: 'liquor', clip: 'room/liquor', at: [COLUMN_A.x, 1.32 + (COLUMN_A.top - 2.1) / 2, COLUMN_A.z + COLUMN_A.radius + 0.148], power: 0.42 * Math.sqrt(now) });
      heard.voice({ id: 'bulbs', clip: 'return', at: [bulbs[0]!, BULB.y, BULB.z], power: 0.4 * Math.sqrt(now) });
      if (b.fill > 0 && b.fill < 1) heard.voice({ id: 'fill', clip: 'room/fill', at: [at.fill, CELL_TOP, BELT.z], power: 0.36 * Math.sqrt(now) });
      if (flame) heard.voice({ id: 'flare', clip: 'flare', at: [FLARE.x, FLARE.height, FLARE.z], power: 0.3 * Math.sqrt(fire * now) });
    }
    bubbles.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * (0.16 + 0.12 * chance(i, 2))) % 1, k = Math.floor(i / EACH), live = now > 0 && chance(i, 6) < 0.35 + 0.65 * now ? 1 : 0;
      if (k >= bulbs.length) { p.set(BATH.x + (chance(i, 3) - 0.5) * (BATH.width - 0.5), BATH.low + 0.1 + u * (BATH.level - BATH.low - 0.2), BATH.z + BATH.depth / 2 - 0.16); return live * (0.5 + 0.8 * chance(i, 4)); }
      // Between the light and the glass, on the half of the sphere that is seen.
      const r = BULB.radius * 0.91, h = -0.86 + 1.72 * u, a = 0.35 + 2.44 * chance(i, 3), wide = Math.sqrt(1 - h * h) * r;
      p.set(bulbs[k]! + Math.cos(a) * wide, BULB.y + h * r, BULB.z + Math.sin(a) * wide);
      return live * (0.5 + 0.9 * chance(i, 4));
    });
    climb.set((i, p, q) => {
      q.copy(still);
      const c = i % 2 ? COLUMN_B : COLUMN_A, long = c.top - 2.1, u = ((i >> 1) / 22 + clock * 0.07) % 1;
      p.set(c.x, 1.32 + long * (i % 2 ? 1 - u : u), c.z + c.radius + 0.148);
      return now > 0 ? 1 : 0;
    });
    flame?.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + seconds * (0.7 + 0.6 * chance(i, 2))) % 1, w = (1 - u) * fire;
      const size = w * 0.9;
      p.set(FLARE.x + (chance(i, 3) - 0.5) * 0.62 * w, FLARE.height + 0.22 * size + (FLARE.crown - FLARE.height) * u * fire, FLARE.z + (chance(i, 4) - 0.5) * 0.48 * w);
      return size;
    });
    if (tool) {
      if (making) own += dt;
      const t = toolAt(own), x = BENCH_X + t.x;
      tool.position.set(x, t.y, bz);
      heard.motor('bench', 'room/finish', [x, t.y, bz], heard.speed('bench', t.x), 0.24, 0.3);
      gleam!.set((i, p, q) => {
        q.copy(still);
        const u = (chance(i, 1) + own * 1.65) % 1, a = chance(i, 2) * 6.28;
        p.set(x + Math.cos(a) * 0.17 * u, t.y - 0.02 + 0.1 * u - 0.12 * u * u, bz + 0.06 + Math.sin(a) * Math.min(0.14, depth) * u);
        return making && t.down > 0.98 ? 1 - u : 0;
      });
    }
  };
}

export function* buildRefinery(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.refinery!, lit = plan.active, on = Number(lit), kind = facts.crystal;
  const room = refineryRoom(level), { length: L } = room, board = levelBoard(level), at = stationsAt(level), under = lampsAt(level), { deep, clear } = liquorOf(kind);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), item = facts.bench?.item ?? null;
  const paint = markings(room, (g) => {
    const white = '#d6d2b7', amber = '#db982c', rust = '#c06a3c';
    g.line(amber, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.75], [L, -3.75], 0.1, [1.25, 0.56]);
    // The way of the matter, from the crystals to the cell rack.
    g.line(rust, [12.4, -5.45], [FILL_LINE + STORE.dx, -5.45], 0.12);
    for (let x = 14; x < FILL_LINE + STORE.dx; x += 5.2) for (const s of [-1, 1]) g.line(rust, [x - 0.36, -5.45 + s * 0.32], [x, -5.45], 0.12);
    for (const c of [COLUMN_A, COLUMN_B]) g.ring(amber, c.x, c.z, c.ring + 0.32, 0.1);
    for (const x of bulbsAt(level)) g.ring(white, x, BULB.z, BULB.radius + 0.32, 0.08);
  });
  yield;
  yield* cutFrame(root, m, room, [], lit, 17, true, true);
  const floor = new Kit();
  apron(floor, level, on);
  root.add(m.mesh(floor, 'Deck', paint));
  yield;
  const land = new Kit(), side = sideOf(room);
  grounds(land, room, stage.climate, COLUMN_A.x, side);
  yield;
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, room, side), stars = starField(room);
  // The sky of the whole apron is visible above the stacks. Use the picture once, from the common inset to its right edge.
  sky.look.uniforms.wide!.value = 0.9;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const shell = new Kit();
  cabin(shell, on); shelters(shell, level, on);
  root.add(m.mesh(shell, 'Cabin and covers'));
  yield;
  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const fire = { at: new T.Vector3(FLARE.x, FLARE.height + 0.24, FLARE.z), color: 0xff9827, power: 0 };
  if (level > 2) glows.push(fire);
  glows.push({ at: new T.Vector3(BATH.x, BATH.level, BATH.z + 1.15), color: clear, power: on * 34 });
  for (const c of [COLUMN_A, COLUMN_B]) glows.push({ at: new T.Vector3(c.x, 6.55, c.z + c.radius + 0.5), color: clear, power: on * 18 });
  for (const x of bulbsAt(level)) glows.push({ at: new T.Vector3(x, BULB.y, BULB.z + BULB.radius + 0.42), color: clear, power: on * 24 });
  const tall = new Kit();
  // Give the page a turn between the larger parts, keeping the same merged meshes.
  yield* columns(tall, plates, kind, level, on);
  for (const [i, x] of bulbsAt(level).entries()) {
    bulb(tall, x, i + 1, kind, on);
    yield;
  }
  if (level > 2) stack(tall);
  root.add(m.mesh(tall, 'Columns and bulbs'));
  yield;
  const decks = new Kit();
  for (const turn of [0, 1] as const) {
    stairs(decks, turn);
    yield;
  }
  galleries(decks, level, on);
  yield;
  root.add(m.mesh(decks, 'Decks'));
  yield 'walls';

  const supply = new Kit();
  manifold(supply, level, kind);
  if (level > 1) coolers(supply, level, on);
  yield;
  root.add(m.mesh(supply, 'Mains and exchangers'));
  yield;
  const left = new Kit();
  crystalRack(left, on); caseMaker(left, on); loader(left, on); bath(left, kind, on); gantry(left); belt(left, level);
  yield;
  root.add(m.mesh(left, 'Bath and belt'));
  yield;
  const right = new Kit(), rack = FILL_LINE + STORE.dx, bench = BENCH_X;
  stations(right, plates, level, kind, on); cellRack(right, rack, on); accessoryBench(right, bench, !!facts.bench?.making, on);
  if (item) right.at([bench, BENCH.top, BENCH.z + 0.015], 0, (k) => article(k, item));
  yield;
  root.add(m.mesh(right, 'Filling line and racks'));
  yield;
  const work = new Kit();
  posts(work, level, deep, on);
  yield;
  boards(work, plates, level, board, on, canUpgrade, ROSTER);
  tags(work, crewShown(plan.crew, level));
  pumpDesk(work, on, DESK, 'control desk');
  dutyLights(work, level);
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
  const crystals = stock('Crystals', (k) => crystalKit(k, 'crystals', kind, 0.84, on), cradles);
  const cells = stock('Cells', (k) => k.part('cells', () => cell(k, kind, on)), shelved.map((p) => ({ ...p, x: rack + p.x })));
  root.add(plates.mesh(m.noise));
  yield;
  spot('bulk-' + kind, [RACK.x - RACK.width / 2, 0, RACK.z - RACK.depth / 2], [RACK.x + RACK.width / 2, RACK.top, RACK.z + RACK.depth / 2], [RACK.x, RACK.tiers[2] - 0.09, RACK.z + RACK.depth / 2 - 0.01]);
  spot('bulk-silicon', [SILO.x - SILO.width / 2, 0, SILO.z - SILO.width / 2], [SILO.x + SILO.width / 2, SILO.height, SILO.z + SILO.width * 0.44 + 0.2], [SILO.x, 2.8, SILO.z + 1.3]);
  spot('bulk-fuel_cells', [rack - STORE.width / 2, 0, STORE.z - STORE.depth / 2], [rack + STORE.width / 2, 3.9, STORE.z + STORE.depth / 2], [rack, STORE.tiers[3] - 0.07, STORE.z + STORE.depth / 2]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  for (const c of [COLUMN_A, COLUMN_B]) spot('desk-column', [c.x - c.radius, 0, c.z - c.radius], [c.x + c.radius, c.top + 0.7, c.z + c.radius + 0.15], [c.x, 3.32, c.z + c.radius + 0.14]);
  for (const x of bulbsAt(level)) spot('desk-column', [x - BULB.radius, BULB.y - BULB.radius, BULB.z - BULB.radius], [x + BULB.radius, BULB.y + BULB.radius, BULB.z + BULB.radius + 0.24], [x, BULB.y - 0.46, BULB.z + BULB.radius + 0.22]);
  spot('desk-control', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  spot('desk-control', [BATH.x - BATH.width / 2, 0.9, BATH.z - BATH.depth / 2], [BATH.x + BATH.width / 2, BATH.rim, BATH.z + BATH.depth / 2], [BATH.x, 2, BATH.z + 0.84]);
  spot('desk-control', [at.fill - 0.7, 0.6, BELT.z - 0.7], [at.test + 0.8, 2.6, BELT.z + 0.45], [at.seal, 1.8, BELT.z + 0.4]);
  if (level > 1) spot('desk-control', [COOLERS.from, COOLERS.y - COOLERS.radius, COOLERS.rows[0]! - COOLERS.radius], [COOLERS.to, COOLERS.y + COOLERS.radius, COOLERS.rows[1]! + COOLERS.radius], [FAN.x, COOLERS.y, COOLERS.rows[1]! + COOLERS.radius - 0.01]);
  spot('bench', [bench - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [bench + BENCH.width / 2, 2.45, BENCH.z + BENCH.depth / 2], [bench, 1.9, BENCH.z]);
  const lenses = lineLamps(m, root);
  settle(root);
  yield;

  const heard = new Chorus(), making = !!facts.bench?.making, tools = new Map<string, Tool>();
  const pose = yield* moving(m, root, heard, level, kind, facts.cells, item, on, fire);
  yield;
  const { shift, wheels } = refineryShift(level, plan.id, making);
  for (const id of wheels) tools.set(id, valveWheel(m, root, heard, 'Valve ' + id, WHEELS[id as WheelId], id === 'bath' ? deep : 0xa33a20));
  yield;
  const over = (x: number, z: number, dx: number, dz: number) => roofOver(x, z, level, dx, dz);
  const band = 16, falls = [weather(room, over), weather(room, (x, z, dx, dz) => (over(x, z, dx, dz) ?? 0) - band)] as const;
  falls[1].group.position.y = band;
  root.add(...falls.map((w) => w.group));
  yield;
  let pace = facts.pace, crew: Crew | undefined, seconds = 0, outdoors = '';
  const blow = (time: number) => { seconds = time; for (const f of falls) f.pose(time); };
  /** A stop, a start, another pace or other stores: lamps, glasses, racks, machines and people follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.refinery!;
    pace = f.pace;
    let changed = lenses(f, lit);
    const now = JSON.stringify(f.outside);
    if (now !== outdoors) {
      outdoors = now; changed = true;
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
  // Give the first fall of rain its own step before setting all the drives.
  read(plan);
  yield;
  pose(0, pace, true, making);
  for (const tool of tools.values()) tool.move(0, 9);
  yield;
  let tick: Scene['tick'] = (dt) => blow(seconds + dt);
  if (plan.crew) {
    const team = crew = yield* crewOf(stage, root, shift, crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle in a refinery'); }, heard, tools);
    team.every((t, dt) => { blow(t); pose(dt, pace, false, making); });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  const lamps = Object.values(under);
  const positions = lamps.map(({ x, y, z, floor }) => new T.Vector3(x, floor + y - 0.1, z));
  return {
    marks, shafts, pools, glows, heard, tick, read, openings: [],
    lamps: { pools: lamps.map(({ x, y, z, floor }) => ({ at: new T.Vector3(x, floor + y - 0.1, z - 1.26), color: new T.Color(0xffcf91), power: on * (floor ? 20 : 37) })), glows: [] },
    ...(lit ? { service: { at: positions[0]!, color: hue.warm, power: SERVICE_POWER, also: positions.slice(1) } } : {}),
  };
}
