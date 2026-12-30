/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { column, vessel } from './depotVessels';
import { bankAtHorizon, cutFrame, hall, highBay, markings, Plates, trim } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue, lamp, shadeless, tug } from './machines';
import type { Matter } from './matter';
import { vista } from './port';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, standsBy } from './standby';
import { LANCE, lance, rake, valveWheel, type Tool } from './tools';
import { waterShift } from './waterCrew';
import {
  aqueduct, basin, bench, boards, CURTAIN, FAN_Y, FANS, feedDress, filterBeds, LOAD_TOP, LOAD_Z, loadingBay, main, meter, pump, pumpDesk, rakeDeck, RAILS,
  returnBend, tankDress, tone, tower, valveBoard, WAGON_MOUTH, washPlace,
} from './waterLine';
import {
  ARM, BASIN, basinShare, bayOf, BEAM, beamAngle, BEDS, BEND, BRIDGE, CHANNEL, DECK, DESK, FEED, FEEDS, gateOf, JOIN, levelBoard, loadingAt, METER,
  pumpsAt, ROSTER, samplingAt, SERVICE, TANK, tanksAt, VALVES, WASH, waterRoom, WING,
} from './waterPlan';
import { lineLamps, serviceLamp, siteProps } from './waterWorks';

type Crew = GeneratorReturn<typeof crewOf>;
type GeneratorReturn<F extends (...a: never[]) => Generator<unknown, unknown>> = ReturnType<F> extends Generator<unknown, infer R> ? R : never;
/** Strength of the service lamp. [TUNE] */
const SERVICE_POWER = 48;

export const waterPlace = (level: number): Place => ({ room: waterRoom(level), start: 11.6, narrow: 9.4 });

/** The aqueduct goes on outside. Seen through the gate, it leads to the horizon. */
function yard(stage: Stage, root: T.Group, x: number, length: number, depth: number) {
  const k = new Kit(), z = -depth - 24;
  k.part('yard', () => {
    bankAtHorizon(k, length, depth, 130, 0x7c7c74);
    k.box('concrete', 0x7c7c74, [length / 2, -0.09, -depth - 37], [length + 260, 0.12, 74], { bevel: 0 });
    for (const s of [-0.62, 0.62]) k.box('steel', hue.steel, [x, 0.02, -depth - 20], [0.08, 0.1, 40]);
    for (let i = -6; i <= 6; i++) {
      const px = x + i * 6;
      k.box('concrete', tone.ivory, [px, 3.6, z], [1.1, 7.2, 1.5]);
      k.add('concrete', tone.ivory, new T.TorusGeometry(2.45, 0.32, 6, 14, Math.PI).translate(px + 3, 6.1, z));
    }
    k.box('concrete', tone.ivory, [x, 9.05, z], [80, 0.95, 1.7]);
    for (let i = 0; i < 6; i++) lamp(k, hue.warm, 5, [x + (i % 2 ? 1.9 : -1.9), 0.12, -depth - 3 - i * 4], [0.2, 0.2, 0.2]);
  });
  const out = stage.matter.mesh(k, 'Yard');
  out.traverse((o) => { o.castShadow = false; });
  root.add(out, vista(stage.matter, length, depth, stage));
}

/** Short lines of light that run with the water. One draw for all of them: they
 * are the water itself, not a body, so nothing can touch them. */
export class Streaks {
  readonly mesh: T.InstancedMesh;
  private m = new T.Matrix4(); private q = new T.Quaternion(); private p = new T.Vector3(); private s = new T.Vector3();
  constructor(private count: number, color: number, size: V3) {
    const mat = new T.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(...size), mat, count);
    this.mesh.name = 'Water'; this.mesh.frustumCulled = false;
    const c = new T.Color(color);
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, c.clone().multiplyScalar(0.35 + 0.65 * chance(i, 5)));
  }
  /** `place` puts each one, or leaves it out. */
  set(place: (i: number, p: T.Vector3, q: T.Quaternion) => number) {
    for (let i = 0; i < this.count; i++) {
      const k = place(i, this.p, this.q);
      this.mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
export const chance = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** One beam, both its rods, balanced on the bearing of its pump. */
function beamOf(m: Matter, root: T.Group, x: number) {
  const { arm, pivot, z } = BEAM, k = new Kit(), rod = new Kit();
  k.part('beam', () => {
    k.girder('paint', tone.iron, [-arm + 0.3, 0, 0], [arm - 0.3, 0, 0], 0.42, 0.24);
    for (const s of [-1, 1]) {
      // The head is an arc around the bearing: the rod always hangs at the same distance.
      const arc = new T.TorusGeometry(arm - 0.09, 0.08, 6, 10, 0.9).rotateZ(-0.45);
      k.add('paint', tone.brass, s < 0 ? arc.rotateY(Math.PI) : arc);
      for (const d of [-1, 1]) k.rod('steel', hue.steel, [s * 0.5, 0, 0], [s * (arm - 0.18) * Math.cos(0.36), d * (arm - 0.18) * Math.sin(0.36), 0], 0.035, 0.035, 8);
    }
    k.rod('steel', 0xa8b0b0, [0, 0, -0.28], [0, 0, 0.28], 0.11, 0.11, 18);
  });
  rod.part('plunger', () => {
    rod.rod('steel', 0xc2c8c8, [0, -3.3, 0], [0, 0.42, 0], 0.045, 0.045, 12);
    rod.rod('paint', tone.brass, [0, -1.6, 0], [0, -1.46, 0], 0.1, 0.1, 16);
  });
  const beam = m.mesh(k, 'Beam'), rods = [-1, 1].map((s) => { const r = shadeless(m.mesh(rod, 'Plunger')); r.position.set(x + s * (arm + 0.05), pivot, z); return r; });
  beam.position.set(x, pivot, z);
  root.add(beam, ...rods);
  return (angle: number) => { beam.rotation.z = angle; rods.forEach((r, i) => { r.position.y = pivot + (i ? 1 : -1) * arm * angle; }); };
}

function moving(m: Matter, root: T.Group, heard: Chorus, level: number, heavy: boolean) {
  const beams = pumpsAt(level).map((x) => ({ x, turn: beamOf(m, root, x) }));
  // Sampling bridge: it rolls on the walls of the wet bed, its probe goes down between two stops.
  const span = new Kit(), rod = new Kit(), [near, far] = RAILS, mid = (near + far) / 2, high = BEDS.rim + 0.32;
  span.part('sampling bridge', () => {
    for (const z of [near, far]) { span.box('paint', hue.hazard, [0, 0, z - mid], [0.72, 0.16, 0.2]); span.box('steel', hue.steel, [0, -0.11, z - mid], [0.6, 0.06, 0.12]); }
    for (const x of [-0.27, 0.27]) span.girder('paint', tone.ivory, [x, 0.2, near - mid + 0.05], [x, 0.2, far - mid - 0.05], 0.22, 0.13);
    for (const s of [-1, 1]) span.box('machine', 0x46565a, [s * 0.26, 0.56, 0.55], [0.16, 0.5, 0.4]);
    for (const d of [-0.15, 0.15]) span.box('machine', 0x46565a, [0, 0.76, 0.55 + d], [0.4, 0.1, 0.08]);
  });
  rod.part('probe', () => { rod.rod('steel', 0xc2c8c8, [0, 0, 0], [0, 1.25, 0], 0.028, 0.028, 10); rod.rod('paint', tone.brass, [0, 0, 0], [0, 0.16, 0], 0.05, 0.05, 14); });
  const bridge = m.mesh(span, 'Sampling bridge'), probe = shadeless(m.mesh(rod, 'Probe'));
  root.add(bridge, probe);
  // Fans.
  const blades = new Kit();
  blades.part('fan blades', () => {
    blades.rod('machine', hue.dark, [0, -0.05, 0], [0, 0.08, 0], 0.11, 0.09, 14);
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; blades.box('steel', 0x9fb0b2, [Math.cos(a) * 0.36, 0, -Math.sin(a) * 0.36], [0.5, 0.015, 0.17], { rot: [0.35, a, 0], bevel: 0 }); }
  });
  const fans = FANS.map((x) => { const f = shadeless(m.mesh(blades, 'Fan')); f.position.set(x, FAN_Y, CHANNEL.z); root.add(f); return f; });
  // The pipe of the loading arm.
  const drop = new Kit(), bay = bayOf(level);
  drop.part('loading pipe', () => {
    drop.rod('steel', 0xb4bcbc, [0, 0.1, 0], [0, 1.95, 0], 0.11, 0.11, 18);
    drop.rod('paint', tone.brass, [0, 0.012, 0], [0, 0.14, 0], 0.2, 0.17, 20);
  });
  const arm = m.mesh(drop, 'Loading pipe');
  arm.position.set(bay, 0, LOAD_Z);
  root.add(arm);
  const hand = new Kit();
  hand.part('meter needle', () => { hand.box('paint', 0xfba338, [0, 0.17, 0], [0.036, 0.36, 0.014]); hand.rod('steel', hue.steel, [0, 0, -0.008], [0, 0, 0.02], 0.05, 0.05, 12); });
  const needle = level > 2 ? shadeless(m.mesh(hand, 'Meter needle')) : undefined;
  if (needle) { needle.position.set(METER.x, METER.y + 1.42, METER.z + 0.128); root.add(needle); }

  // The water that is seen to move: along the channel, down the curtain, through the arm.
  const run = new Streaks(46, 0x4fb6dd, [0.34, 0.012, 0.03]), fall = new Streaks(260, 0x5cbfe6, [0.022, 0.26, 0.016]), pour = new Streaks(24, 0x7fd4f2, [0.03, 0.2, 0.012]);
  root.add(run.mesh, fall.mesh, pour.mesh);
  let clock = 0, now = 0, first = true;
  const still = new T.Quaternion();
  /** `dt` in seconds of the room, `pace` from 0 to 1. `direct`: that pace at once. */
  return function pose(dt: number, pace: number, direct = false) {
    // A change of pace is felt over a second or two, like a flywheel.
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += dt * now;
    const angle = beamAngle(clock), s = samplingAt(clock), l = loadingAt(clock);
    for (const [i, b] of beams.entries()) {
      b.turn(angle * (i ? -1 : 1));
      heard.motor('beam-' + i, 'pump', [b.x, 1.4, BEAM.z], heard.speed('beam-' + i, angle), 0.36, 0.62 - 0.1 * i);
    }
    bridge.position.set(s.x, high, mid);
    const tip = BEDS.water + 0.42 - BRIDGE.dip * s.down;
    probe.position.set(s.x, tip, mid + 0.55);
    heard.motor('bridge', 'sampler', [s.x, high, mid], heard.speed('bridge', s.x), 0.35, 0.45);
    if (heard.passes('dip', s.down, 0.58)) heard.strike('dip', [s.x, BEDS.water, mid + 0.55], 0.8);
    const spin = clock * 7.2;
    fans.forEach((f, i) => { f.rotation.y = i ? -spin * 0.96 : spin; });
    heard.motor('fans', 'fan', [(FANS[0] + FANS[1]) / 2, FAN_Y, CHANNEL.z], heard.speed('fans', spin), 7.2, 0.34);
    arm.position.y = WAGON_MOUTH + ARM.up * (1 - l.down);
    heard.motor('arm', 'slide', [bay, LOAD_TOP, LOAD_Z], heard.speed('arm', l.down), 0.5, 0.42);
    if (heard.passes('seat', l.down, 0.999)) heard.strike('coupling', [bay, WAGON_MOUTH, LOAD_Z]);
    if (heard.passes('free', 1 - l.down, 0.001)) heard.strike('release', [bay, WAGON_MOUTH, LOAD_Z], 0.5);
    if (now > 0 && l.draw > 0.02) heard.voice({ id: 'draw', clip: 'draw', at: [bay, WAGON_MOUTH + 0.3, LOAD_Z], power: 0.5 * l.draw * Math.sqrt(now) });
    if (now > 0) {
      heard.voice({ id: 'curtain', clip: 'channel', at: [(CURTAIN.from + CURTAIN.to) / 2, BEDS.water, CURTAIN.z], power: 0.25 + 0.45 * now });
      if (heavy) heard.voice({ id: 'return', clip: 'return', at: [BEND.x, 3, BEND.z], power: 0.38 * Math.sqrt(now) });
    }
    if (needle) needle.rotation.z = 1.15 - 2.3 * now;
    run.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * 0.09 * (0.8 + 0.4 * chance(i, 2))) % 1;
      p.set(0.3 + u * (CHANNEL.end - 0.7), CHANNEL.y - 0.075, CHANNEL.z + (chance(i, 3) - 0.5) * (CHANNEL.width - 0.5));
      return now > 0 ? 1 : 0;
    });
    const wide = (CURTAIN.to - CURTAIN.from) * (0.35 + 0.65 * now), centre = (CURTAIN.to + CURTAIN.from) / 2, tall = CURTAIN.top - CURTAIN.foot - 0.26;
    fall.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * 1.1 + chance(i, 4) * clock * 0.2) % 1;
      p.set(centre + (chance(i, 2) - 0.5) * wide, CURTAIN.top - 0.13 - tall * u * (0.35 + 0.65 * u), CURTAIN.z + (chance(i, 3) - 0.5) * 0.1 + 0.12 * u);
      return now > 0 && chance(i, 6) < 0.3 + 0.7 * now ? 1 : 0;
    });
    pour.set((i, p, q) => {
      q.copy(still);
      const u = (chance(i, 1) + clock * 1.6) % 1, a = chance(i, 2) * 6.28;
      // Behind the sight glass of the coupling.
      p.set(bay + Math.cos(a) * 0.125, arm.position.y + 1.3 - u, LOAD_Z + Math.abs(Math.sin(a)) * 0.125);
      return now > 0 && l.draw > chance(i, 3) ? 1 : 0;
    });
  };
}

export function* buildWater(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.water!, lit = plan.active, on = Number(lit), heavy = facts.recipe === 'heavy_water';
  const room = waterRoom(level), { length: L, height: H, depth: D } = room, gate = gateOf(level), bay = bayOf(level), board = levelBoard(level);
  const wings = Array.from({ length: level - 1 }, (_, i) => JOIN + i * WING), tanks = tanksAt(level), canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const trouble = facts.damaged || facts.state === 'repair' || facts.state === 'refit';
  const paint = markings(room, (g) => {
    const blue = '#5fa6c4', white = '#d6d2b7', amber = '#db982c';
    g.line(amber, [0, -1.78], [L, -1.78], 0.1);
    g.line(white, [0, -3.62], [L, -3.62], 0.1, [1.25, 0.56]);
    // The way of the water, painted on the floor from the feeds to the gate.
    g.line(blue, [2.4, -7.3], [L - 1.2, -7.3], 0.16);
    for (let x = 6; x < L - 3; x += 7.4) for (const s of [-1, 1]) g.line(blue, [x - 0.4, -7.3 + s * 0.36], [x + 0.4, -7.3], 0.14);
    g.frame(amber, WASH.rack - 0.95, -6.55, 1.9, 2.1);
    for (const s of [-1.6, 1.6]) g.line(white, [bay + s, -7.6], [bay + s, -D], 0.11);
    g.text(white, '01', bay, -12.2, 0.9);
  });
  yield;
  yield* hall(root, m, room, [gate], paint, { wall: 0x4b6064, low: 0x33474a }, -7.2);
  yield* cutFrame(root, m, room, [10.2, 22, ...wings, L - 8.2], lit, 11, true);
  const shell = new Kit();
  shell.part('gate frame', () => {
    trim(shell, gate, -D, 0x4d5d5c, 0.91);
    for (const s of [-1, 1]) {
      const x = gate.x + s * (gate.width / 2 + 0.14);
      shell.box('machine', 0x4d5d5c, [x, gate.height / 2, -D + 0.9], [0.28, gate.height, 0.34]);
      for (let j = 0; j < 5; j++) shell.box('paint', j % 2 ? hue.hazard : hue.dark, [x, 0.24 + j * 0.48, -D + 1.09], [0.27, 0.48, 0.03], { bevel: 0 });
    }
    shell.rod('steel', 0x647177, [gate.x - 3, gate.height + 0.35, -D + 0.95], [gate.x + 3, gate.height + 0.35, -D + 0.95], 0.32, 0.32, 20);
    if (!lit) shell.ribs('steel', 0x59666a, [gate.x, gate.height / 2, -D + 0.9], gate.width, gate.height, 0.24, 0.075);
  });
  root.add(m.mesh(shell, 'Gate'));
  if (lit) yard(stage, root, bay, L, D);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), shafts: Scene['shafts'] = [], pools: Scene['pools'] = [], glows: Scene['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const services = new Kit();
  for (let x = 2.8, i = 0; x < L; x += 5.6, i++) {
    const y = H - 2.03, z = -4.4, colour = i % 3 === 1 ? hue.warm : hue.white;
    services.part('hall light ' + i, () => highBay(services, x, y, z, H - 0.23, colour, 11 * on));
    pools.push(new T.Vector3(x, y - 0.3, z));
    shafts.push({ at: new T.Vector3(x, y - 0.1, z), color: new T.Color(colour), power: on, spread: 0.33 });
    glows.push({ at: new T.Vector3(x + 0.7, 3.9, -6.9), color: i % 2 ? 0x9edaff : 0xffe6be, power: on * 32 });
  }
  aqueduct(services, heavy, on);
  main(services, tanks, bay);
  root.add(m.mesh(services, 'Services'));
  yield;
  const works = new Kit();
  basin(works, on);
  filterBeds(works);
  rakeDeck(works);
  root.add(m.mesh(works, 'Basin and filter beds'));
  yield;
  const plant = new Kit();
  returnBend(plant, heavy);
  tower(plant, level, on);
  pumpsAt(level).forEach((x, i) => pump(plant, plates, x, i + 1, on));
  if (level > 2) meter(plant, on);
  loadingBay(plant, plates, bay, heavy, on);
  root.add(m.mesh(plant, 'Pumps and loading arm'));
  yield;
  const posts = new Kit();
  boards(posts, plates, level, board, on, canUpgrade);
  valveBoard(posts, plates, facts.recipe, facts.state === 'refit', on);
  bench(posts, on);
  pumpDesk(posts, on);
  washPlace(posts);
  serviceLamp(posts);
  siteProps(posts, facts, level, lit);
  root.add(m.mesh(posts, 'Work posts'));
  yield;

  // Both feeds, then the tanks: the glass of each is apart, and follows the stock.
  const vessels = new Kit(), feeds = FEEDS.map((f, i) => {
    const { resource } = facts.feeds[i]!, { width: w, height: h } = FEED;
    const glass = vessel(vessels, plates, { resource, kind: 'tank', ...f, y: 0, width: w, height: h }, i + 1, lit, root, m);
    feedDress(vessels, i, facts.recipe, on);
    spot('bulk-' + resource, [f.x - w / 2, 0, f.z - w / 2], [f.x + w / 2, h, f.z + w * 0.44 + 0.2], [f.x, h * 0.56, f.z + w * 0.44 + 0.1]);
    return glass;
  });
  yield;
  const store = tanks.map((x, i) => {
    const { width: w, height: h, z } = TANK, { resource } = facts.product;
    const glass = vessel(vessels, plates, { resource, kind: 'tank', x, y: 0, z, width: w, height: h }, i + 3, lit, root, m);
    tankDress(vessels, x, i + 1, on);
    spot('bulk-' + resource, [x - w / 2, 0, z - w / 2], [x + w / 2, h, z + w * 0.44 + 0.2], [x, h * 0.5, z + w * 0.44 + 0.1]);
    return glass;
  });
  root.add(m.mesh(vessels, 'Vessels'));
  yield;
  spot('bulk-' + facts.product.resource, [bay - 2.6, 0, LOAD_Z - 1], [bay + 2.3, LOAD_TOP + 0.6, LOAD_Z + 0.9], [bay, 2.7, LOAD_Z + 0.8]);
  spot('desk-shift', [ROSTER.x - 0.58, 0, ROSTER.z - 0.32], [ROSTER.x + 0.58, 2.18, ROSTER.z + 0.32], [ROSTER.x, 2.1, ROSTER.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('desk-recipe', [VALVES.x - 0.9, 0, VALVES.z - 0.2], [VALVES.x + 0.9, 2.45, VALVES.z + 0.4], [VALVES.x, 2.3, VALVES.z + 0.2]);
  spot('desk-pace', [DESK.x - 1.15, 0, DESK.z - 0.4], [DESK.x + 1.15, 1.85, DESK.z + 0.5], [DESK.x, 1.7, DESK.z]);
  for (const x of pumpsAt(level)) spot('desk-pace', [x - 2.6, 0.2, BEAM.z - 0.8], [x + 2.6, 5.4, BEAM.z + 0.7], [x, 4.6, BEAM.z + 0.55]);
  spot('desk-pace', [BASIN.from, BASIN.low, BASIN.far], [BASIN.to, BASIN.high, BASIN.near], [(BASIN.from + BASIN.to) / 2, 6.3, BASIN.near - 0.05]);
  spot('desk-pace', [BEDS.wet.from, 0, BEDS.far], [BEDS.drained.to, 3.6, BEDS.near], [BEDS.wet.from + 1.4, 2.4, BEDS.near - 0.05]);
  root.add(plates.mesh(m.noise));
  const water = column(m, root, 'Basin water', tone.water, lit, (BASIN.from + BASIN.to) / 2, BASIN.low + 0.2, BASIN.near - 0.13, BASIN.to - BASIN.from - 0.42, BASIN.high - BASIN.low - 0.3);
  const lamps = lineLamps(m, root, level);
  settle(root);
  yield;

  const heard = new Chorus(), pose = moving(m, root, heard, level, heavy);
  const tools = new Map<string, Tool>();
  let pace = plan.water!.pace, crew: Crew | undefined;
  /** A stop, a start or another pace: the lamps, the glasses, the machines and the crew follow. Nothing is built again. */
  function read(next: RoomPlan, direct = false) {
    const f = next.water!;
    pace = f.pace;
    let changed = lamps(f, lit);
    changed = water(basinShare(pace)) || changed;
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
  tools.set('feed valve', valveWheel(m, root, heard, 'Valve wheel', VALVES.post));
  tools.set('rake', rake(m, root, heard, DECK.post));
  const jet = lance(m, root, heard, WASH.post);
  tools.set('lance', jet);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (plan.crew) {
    const spray = new Streaks(70, 0x8fdcf5, [0.012, 0.012, 0.16]);
    root.add(spray.mesh);
    const from = new T.Vector3(), way = new T.Vector3(), ahead = new T.Vector3(0, 0, 1), aim = new T.Quaternion(), reach = WASH.rack + 0.28 - WASH.post.x - LANCE.ahead - LANCE.tip;
    const team = crew = yield* crewOf(stage, root, waterShift(level, plan.id, trouble), crewShown(plan.crew, level), plan.folk, () => cart(m), heard, tools);
    team.every((t, dt) => {
      pose(dt, pace);
      const { on: open, tool } = jet.state;
      from.set(0, 0, LANCE.tip).applyQuaternion(tool.quaternion).add(tool.position);
      way.copy(ahead).applyQuaternion(tool.quaternion);
      spray.set((i, p, q) => {
        const u = (chance(i, 1) + t * 2.1) % 1, d = u * reach, side = 0.16 * u;
        p.copy(from).addScaledVector(way, d);
        p.y += (chance(i, 2) - 0.5) * side - 0.09 * u * u; p.z += (chance(i, 3) - 0.5) * side;
        q.copy(aim.setFromUnitVectors(ahead, way));
        return open > chance(i, 4) * 0.9 + 0.05 ? 1 : 0;
      });
    });
    tick = team.tick;
    if (standsBy(plan)) read(plan, true);
  }
  return {
    marks, shafts, pools, glows, heard, tick, read,
    ...(lit ? { service: { at: new T.Vector3(SERVICE.lamp.x, SERVICE.lamp.y - 0.1, SERVICE.lamp.z), color: hue.warm, power: SERVICE_POWER } } : {}),
    openings: lit ? [{
      at: new T.Vector3(gate.x, gate.height / 2, -D), half: new T.Vector2(gate.width / 2, gate.height / 2),
      way: new T.Vector3(-0.2, -0.12, 1), color: new T.Color(stage.evening ? 0xffc686 : 0xbfe2fb), power: 1.4,
    }] : [],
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
