/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 | docs/MOVEMENTS.md §21 */
import { lightning, PROBE } from '@atg/shared';
import * as T from 'three';
import type { ProbeFacts } from '../../../interior/probe';
import { crewShown, type RoomPlan } from '../../../interior/roomPlan';
import { buildGear } from '../props';
import { bake } from './bake';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { vessel } from './depotVessels';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { progress } from './obsPosts';
import { BENCH as SMALL } from './obsPlan';
import { grounds, starField, tallSky, weather } from './openAir';
import { probeShift } from './probeCrew';
import {
  BENCH, CONSOLE, CONTROL, COUPLING, CRADLE, CRANE, DUTY, GALLERY, HOUSE, HULL, lampsAt, levelBoard, OPTICS, ORE, PAD, probeRoom, RACK, RAMP, rampAt, roofOver, SILICON, SPAN, storeHouse, testsAt, TOWER, TRESTLE, TROUBLE,
} from './probePlan';
import { articleBench, coupling, dutyLamp, jaws, lensCarriage, optics, pulse, yardPosts } from './probePosts';
import { cooler, deck, houses, mast, pad, serviceTower } from './probeShell';
import { cradle, rack, racked, rampLamps, stand, standing } from './probeStand';
import { siteProps, stateLamps } from './probeWorks';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, standsBy } from './standby';
import { boards, pumpDesk } from './waterLine';
import { armOf } from './workshopArm';
import { tone } from './workshopLooks';
import { benchAt, ROUND, TOOL_ARM } from './workshopPlan';

/** The first view stands before the pad, a little to its right: the keys of the camera hide the right. */
export const probePlace = (level: number): Place => ({ room: probeRoom(level), start: 22.9, narrow: PAD.x });

/** What falls on the pad: the strongest of rain, snow and dust. Nothing on a dry day. */
export const fallOf = ({ rain, snow, dust }: ProbeFacts['weather']) => {
  const strength = Math.max(rain, snow, dust);
  return strength > 0 ? { kind: rain === strength ? 'rain' as const : snow === strength ? 'snow' as const : 'dust' as const, strength: Math.min(1, strength) } : null;
};

export function* buildProbe(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, library } = stage, level = levelOf(plan.level), facts = plan.probe!, room = probeRoom(level), { length: L, depth: D } = room, store = storeHouse(level);
  const lit = plan.active && plan.crew > 0, on = Number(lit), works = facts.state === 'works', lost = facts.damaged || facts.state === 'repair', making = !!facts.bench?.making;
  const paint = markings(room, (g) => {
    const ochre = '#b9791f', pearl = '#d9d4cb', mint = '#6fb9a0', seam = '#3b4147', { x, z, clear } = CRADLE;
    // Seams of the slabs, then a lighter floor in each house.
    for (let q = 2.6; q < L; q += 2.6) g.line(seam, [q, -D], [q, 0], 0.035);
    for (let q = -2; q > -D; q -= 2) g.line(seam, [0, q], [L, q], 0.02);
    for (const h of [CONTROL, store]) g.fill('#80827e', h.from, HOUSE.back, h.to - h.from, HOUSE.front - HOUSE.back);
    // The ground of the pad, where nobody goes, and the way before it.
    const a = x - clear.x, b = x + clear.x;
    g.line(ochre, [a, clear.front], [b, clear.front], 0.08); g.line(ochre, [a, clear.back], [b, clear.back], 0.08); g.line(ochre, [a, clear.back], [a, clear.front], 0.08); g.line(ochre, [b, clear.back], [b, clear.front], 0.08);
    g.ring(pearl, x, z, PAD.radius + 0.35, 0.06); g.hatch(ochre, a, clear.front + 0.1, 2 * clear.x, 0.22, 0.4);
    for (const q of [-3.95, -4.75]) g.line(mint, [CONTROL.to, q], [store.from, q], 0.04);
  });
  yield;
  const add = (name: string, draw: (k: Kit) => void, flat = false) => { const k = new Kit(); draw(k); const g = m.mesh(k, name); if (flat) g.traverse((o) => { o.castShadow = false; }); root.add(g); return g; };
  const ground = new Kit();
  ground.box('floor', 0x5a5b58, [L / 2, -0.06, -D / 2], [L, 0.12, D], { bevel: 0 });
  const floor = m.mesh(ground, 'Floor', paint);
  floor.traverse((o) => { o.castShadow = false; });
  root.add(floor);
  add('Deck', (k) => deck(k, level, on));
  yield;
  yield* cutFrame(root, m, room, [], lit, 17, false, true);
  // The ground and the sky are there whoever serves: they are not lamps of the building.
  add('Yard', (k) => grounds(k, room, plan.climate, PAD.x), true);
  const sky = tallSky(stage, room), day = sky.look.uniforms.day!, night = starField(room);
  root.add(sky.mesh, night);
  yield;
  add('Houses', (k) => houses(k, level, on));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), pools: NonNullable<Scene['lamps']>['pools'] = [], glows: NonNullable<Scene['lamps']>['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => { if (plan.objects.some((o) => o.id === id)) marks.set(id, { boxes: [new T.Box3(new T.Vector3(...a), new T.Vector3(...b))], pins: [new T.Vector3(...pin)], aimAtPin: true }); };
  const warm = new T.Color(hue.warm), ice = new T.Color(tone.ice), pool = (x: number, y: number, z: number, power: number, color = warm) => pools.push({ at: new T.Vector3(x, y, z), power: power * on, color });
  for (const x of [TRESTLE.x, CONSOLE.x]) pool(x, CONTROL.under - 0.3, -4.2, 30);
  for (const x of [29.6, 33, 37.3, ...(level > 1 ? [43, 47.6] : []), ...(level > 2 ? [53, 57.4] : [])]) pool(x, store.under - 0.3, -4.6, 34);
  // Cold light on the probe: it is the brightest thing of the place.
  for (const s of [-1, 1]) pool(PAD.x + s * 2.7, 7.4, PAD.z + 4.2, 58, ice);
  pool(GALLERY.to + 0.6, 3.2, GALLERY.front + 0.4, 22);
  add('Launch pad', (k) => { pad(k, level, { bare: works, on }); cooler(k, on); });
  yield;
  add('Service tower', (k) => serviceTower(k, on, lost)); add('Cradle', (k) => cradle(k, facts.grade, on));
  if (level > 2) add('Mast', (k) => mast(k, on));
  yield;
  add('Posts', (k) => { yardPosts(k, on); pumpDesk(k, on, CONSOLE, 'control desk'); articleBench(k); pulse(k, on); rack(k, facts.craft.length, on); });
  if (level > 1) add('Optics', (k) => optics(k, on));
  if (level > 2) add('Coupling', (k) => coupling(k, on));
  yield;
  const vessels = new Kit(), stores = [{ resource: 'ore' as const, ...ORE }, { resource: 'silicon' as const, ...SILICON }].map((p, i) => vessel(vessels, plates, { ...p, kind: 'bin', y: 0 }, i + 1, lit, root, m));
  root.add(m.mesh(vessels, 'Vessels'));
  const board = levelBoard(level), lamps = lampsAt(level);
  add('Boards', (k) => { boards(k, plates, level, board, on, plan.objects.some((o) => o.id === 'desk-level'), DUTY); siteProps(k, facts); if (lit) for (const place of lamps) dutyLamp(k, place); });
  root.add(plates.mesh(m.noise));
  yield;
  glows.push({ at: new T.Vector3(CONSOLE.x, 2.2, CONSOLE.z + 0.9), power: 9 * on, color: ice }, { at: new T.Vector3(BENCH.x, 2.4, BENCH.z + 0.9), power: (facts.bench ? 11 : 4) * on, color: warm }, { at: new T.Vector3(PAD.x, 2.2, PAD.z + 3.4), power: 20 * on, color: warm }, { at: new T.Vector3(TOWER.x + 0.4, GALLERY.floors[0] + 1.9, GALLERY.front - 0.3), power: 9 * on, color: warm }, { at: new T.Vector3(TOWER.x + 0.4, GALLERY.floors[1] + 1.9, GALLERY.front - 0.3), power: 9 * on, color: warm });
  if (level > 1) glows.push({ at: new T.Vector3((OPTICS.from + OPTICS.to) / 2, 2.9, OPTICS.z + 1), power: 12 * on, color: ice });
  if (level > 2) glows.push({ at: new T.Vector3(COUPLING.x, 3.2, COUPLING.z + 1), power: 12 * on, color: warm });
  if (works || facts.state === 'repair') glows.push({ at: new T.Vector3(TROUBLE.x - 0.6, 2.5, -3.2), power: 30, color: warm });

  let top = 1.2;
  if (facts.bench) {
    // One unit of the model is one metre, as on the shelves of the warehouse.
    const g = buildGear(facts.bench.item), box = new T.Box3().setFromObject(g), h = new T.Group();
    g.position.y = -box.min.y; h.add(g); h.name = 'Article'; h.position.set(BENCH.x, BENCH.top + 0.002, BENCH.z); top = BENCH.top + box.max.y - box.min.y;
    h.updateMatrixWorld(true);
    yield;
    yield* bake(h);
    root.add(h); library.finish(h);
  }
  for (const [i, { id, level: kind }] of facts.craft.entries()) {
    yield* racked(stage, root, i, kind);
    const x = RACK.x[i]!, high = RACK.seat + HULL[kind].long;
    spot('probe-' + id, [x - RACK.side, 0, RACK.z - 0.9], [x + RACK.side, high + 0.2, RACK.z + 1.3], [x, high + 0.1, RACK.z + 0.4]);
    yield;
  }
  const probe = facts.grade ? yield* standing(stage, root, facts.grade) : undefined;
  const crown = CRADLE.seat + (facts.grade ? HULL[facts.grade].long : 0.6) + 0.2;
  spot('cradle', [CRADLE.x - (probe ? SPAN : 1), PAD.top, CRADLE.z - 1.3], [CRADLE.x + (probe ? SPAN : 1), crown, CRADLE.z + 1.3], [CRADLE.x, CRADLE.seat + 0.2, CRADLE.z + 0.8]);
  const most = PROBE.startsPerDay.pad[level - 1]!, row = (all: number) => rampAt(all - 1, all) - rampAt(0, all);
  const wide = row(Math.max(1, Math.min(most, facts.starts.places))) / 2 + 0.3;
  spot('starts', [RAMP.x - wide, 0, RAMP.z - 0.25], [RAMP.x + wide, 0.4, RAMP.z + 0.2], [RAMP.x + wide - 0.3, 0.3, RAMP.z]);
  spot('rack', [RACK.x[0] - 1.1, RACK.head - 0.2, RACK.z - 0.2], [RACK.x[2] + 1.1, RACK.head + 0.2, RACK.z + 0.2], [RACK.x[1], RACK.head + 0.1, RACK.z]);
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('bench', [BENCH.x - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [BENCH.x + BENCH.width / 2, Math.max(1.6, top + 0.4), BENCH.z + BENCH.depth / 2], [BENCH.x, Math.max(1.5, top + 0.35), BENCH.z]);
  for (const [id, { x, z, width: w, height: h }] of [['bulk-ore', ORE], ['bulk-silicon', SILICON]] as const) spot(id, [x - w / 2, 0, z - w / 2], [x + w / 2, h, z + w * 0.44 + 0.3], [x, 2.8, z + 1.2]);

  // Before the parts that move: what is there now keeps its place for good.
  settle(root);
  const heard = new Chorus(), state = stateLamps(m, root), ramp = rampLamps(m, root, most), move = stand(m, root, facts.grade, on, lost), carriage = level > 1 ? lensCarriage(m, root, on) : undefined, clamp = level > 2 ? jaws(m, root, on) : undefined;
  probe?.add();
  const small = new T.Group(); small.name = 'Bench lamps'; small.position.x = BENCH.x - SMALL.x; root.add(small);
  const done = progress(m, small, on), arm = armOf(m, root, BENCH.x, TOOL_ARM, facts.bench ? on : 0, 'Tool arm', 'lens'), falls = weather(room, (x, z) => roofOver(level, x, z));
  root.add(falls.group);
  // What moves is placed again.
  for (const o of root.children.filter((c) => c.name === 'Weather')) settle(o);
  let live = facts, clock = 0, tool = 4, air = 0, flash = 0, speed = facts.pace, crew: { traffic: { rest(waits: boolean, direct?: boolean): boolean } } | undefined;
  /** The sky of the colony at this moment. Lightning is a soft light in it, never a flash of the screen. */
  function heaven() {
    const { daylight, weather: w } = live;
    day.value = Math.min(1, daylight * (1 - 0.4 * w.cover - 0.25 * w.storm) + 0.55 * flash);
    night.visible = daylight < 0.3 && w.cover < 0.6;
  }
  /** The readiness tests, each only for a kind that can be ordered. Without one, all of them rest. */
  function pose(dt: number, direct = false) {
    const goal = lit ? live.pace : 0;
    speed = direct ? goal : glide(speed, goal, dt);
    clock += dt * speed;
    const { grade } = facts, t = testsAt(clock), a = benchAt(tool), busy = lit && !!live.bench?.making;
    const now = grade ? { ...t, lens: grade > 1 ? t.lens : 0, jaws: grade > 2 ? t.jaws : 0 } : { wing: 0, trolley: 0, arm: 0, lens: 0, jaws: 0 };
    probe?.fold(now.wing); move(now.trolley, now.arm); carriage?.(now.lens); clamp?.(now.jaws);
    if (busy) tool += dt;
    const tip: V3 = live.bench && lit ? [a.x, top + ROUND.gap, BENCH.z + a.z] : [0, Math.max(2.1, top + 0.4), -8.75];
    arm(tip);
    return { ...now, busy, tip };
  }
  function read(next: RoomPlan, direct = false) {
    live = next.probe!;
    let changed = state(live, lit);
    stores.forEach((glass, i) => { changed = glass(live.feeds[i]!.share) || changed; });
    changed = ramp(live.starts) || changed;
    changed = done(live.bench ? live.bench.done : 0) || changed;
    changed = !!crew?.traffic.rest(standsBy(next), direct) || changed;
    heaven();
    falls.read(fallOf(live.weather), air);
    if (direct) pose(0, true);
    return changed;
  }
  read(plan, true);
  yield;
  /** The air outside moves on whether or not somebody serves. */
  const outside = (dt: number) => {
    if (dt <= 0) return;
    air += dt;
    const { weather: w } = live;
    falls.pose(air);
    if (w.storm) { flash = lightning(live.world, Date.now(), w.storm).flash; heaven(); }
  };
  let tick: Scene['tick'] = (dt) => outside(dt);
  if (lit) {
    const team = yield* crewOf(stage, root, probeShift(level, plan.id, making), crewShown(plan.crew, level), plan.folk, () => { throw new Error('no vehicle on a probe pad'); }, heard);
    crew = team;
    team.every((_, dt) => {
      const { wing, trolley, arm: near, lens, jaws: shut, busy, tip } = pose(dt), { x, z } = CRADLE;
      heard.motor('wings', 'vent', [x, CRADLE.seat + 1.6, z], heard.speed('wings', wing), 0.6, 0.25);
      heard.motor('trolley', 'sampler', [x + trolley, CRANE.y, z], heard.speed('trolley', trolley), 0.45, 0.3);
      heard.motor('arms', 'sampler', [TOWER.x + 2.6, TOWER.arms[0], TOWER.z], heard.speed('arms', near), 0.4, 0.22);
      if (level > 1) heard.motor('lens', 'sampler', [(OPTICS.from + OPTICS.to) / 2 + lens, OPTICS.axis, OPTICS.z], heard.speed('lens', lens), 0.9, 0.2);
      if (level > 2) heard.motor('jaws', 'slide', [COUPLING.x, COUPLING.height, COUPLING.z], heard.speed('jaws', shut), 0.7, 0.3);
      if (busy) heard.motor('tool', 'room/finish', [BENCH.x + tip[0], tip[1], tip[2]], Math.hypot(heard.speed('tool x', tip[0]), heard.speed('tool z', tip[2])), 0.2, 0.2);
    });
    tick = (dt, seen) => { outside(dt); team.tick(dt, seen); };
    if (standsBy(plan)) read(plan, true);
  }
  const lampAt = ({ x, y, z }: (typeof lamps)[number]) => new T.Vector3(x, y - 0.1, z);
  return { marks, shafts: [], pools: [], glows: [], lamps: { pools, glows }, openings: [], heard, tick, read, ...(lit ? { service: { at: lampAt(lamps[0]!), color: hue.warm, power: 44, also: lamps.slice(1).map(lampAt) } } : {}) };
}
