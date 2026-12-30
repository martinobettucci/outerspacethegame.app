/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import { lightning } from '@atg/shared';
import * as T from 'three';
import type { ObsFacts } from '../../../interior/obs';
import type { RoomPlan } from '../../../interior/roomPlan';
import { buildGear } from '../props';
import { bake } from './bake';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, highBay, markings, Plates } from './frame';
import { SKY_SIDE, stars } from './homesWorks';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { obsTeam } from './obsCrew';
import {
  BENCH, CHART, DESK, desksAt, DOME, DUTY, FEED, levelBoard, litDesks, obsRoom, onDome, SEAMS, SIGHT, SLIT, TABLE, TIMING, wingsAt,
} from './obsPlan';
import { alertBand, desk, feedRing, gearBench, meets, progress, receiver, signals, timing } from './obsPosts';
import { grounds, LIGHTS, shell, wallChart } from './obsShell';
import { aimAt, pier, sight } from './obsSight';
import { numbers, table, tablePicture } from './obsTable';
import { siteProps } from './obsWorks';
import { vista } from './port';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { chance, Streaks } from './water';
import { boards } from './waterLine';
import { armOf } from './workshopArm';
import { benchAt, ROUND, TOOL_ARM } from './workshopPlan';

/** The first view stands under the dome, at every level. */
export const obsPlace = (level: number): Place => ({ room: obsRoom(level), start: DOME.x, narrow: DOME.x });

/** Rain, snow and dust fall behind the building: its panes and its roofs keep them out. */
function weather(root: T.Group, L: number) {
  const count = 420, D = obsRoom(1).depth, wide = L + 60;
  const make = (color: number, size: V3) => { const s = new Streaks(count, color, size); s.set(() => 0); root.add(s.mesh); return s; };
  const rain = make(0x9fc4d8, [0.012, 0.7, 0.012]), snow = make(0xe8f2f6, [0.06, 0.06, 0.06]), dust = make(0xc9a06a, [0.9, 0.03, 0.03]);
  return (w: ObsFacts['weather'], t: number) => {
    const fall = (s: Streaks, share: number, down: number, side: number) => s.set((i, p) => {
      if (i >= count * Math.min(1, share)) return 0;
      const pace = 0.75 + 0.5 * chance(i, 4), y = (chance(i, 1) * 24 - t * down * pace) % 24, x = (chance(i, 2) * wide + t * side * pace) % wide;
      p.set(-30 + x, (y + 24) % 24, -D - 0.9 - chance(i, 3) * 9);
      return 1;
    });
    fall(rain, w.rain, 15, 1.5); fall(snow, w.snow, 1.5, 0.7); fall(dust, w.dust, 0.25, 7 + 7 * w.storm);
  };
}

export function* buildObs(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, library } = stage, level = levelOf(plan.level), facts = plan.obs!, room = obsRoom(level), { length: L, depth: D } = room, X = desksAt(level), wings = wingsAt(level);
  // Somebody serves: without them the station is dark, whatever else is true.
  const lit = plan.active && plan.crew > 0, on = Number(lit), works = facts.state === 'works', repair = facts.state === 'repair', alert = !!facts.fight && lit, dark = facts.daylight < 0.35;
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const brass = '#b58a3c', pearl = '#d9d4cb', mint = '#7fbfa8';
    // The circle of the sight, where nobody goes, and the way from desk to desk.
    g.ring(brass, SIGHT.x, SIGHT.z, SIGHT.clear, 0.07); g.ring(pearl, DOME.x, DOME.z, DOME.radius - 0.4, 0.05);
    g.line(mint, [2.4, -5.1], [L - 0.6, -5.1], 0.05); g.line(pearl, [0, -1.5], [L, -1.5], 0.05);
    g.hatch(brass, BENCH.x - 1.5, BENCH.z + 0.85, 3, 0.25, 0.4);
  });
  yield;
  const add = (name: string, draw: (k: Kit) => void, flat = false) => { const k = new Kit(); draw(k); const g = m.mesh(k, name); if (flat) g.traverse((o) => { o.castShadow = false; }); root.add(g); return g; };
  const ground = new Kit();
  ground.box('floor', 0x5a5b58, [L / 2, -0.06, -D / 2 - 0.1], [L, 0.12, D + 0.2], { bevel: 0 });
  const floor = m.mesh(ground, 'Floor', paint);
  floor.traverse((o) => { o.castShadow = false; });
  root.add(floor);
  yield;
  // The light of the sky comes through the cut: the shell throws no shadow.
  add('House', (k) => shell(k, level, { bare: works, lost: facts.damaged || repair, on }), true);
  yield;
  yield* cutFrame(root, m, room, [], lit, 17, false, true);
  add('Yard', (k) => grounds(k, L, plan.climate, dark ? 1 : 0.1, SKY_SIDE), true);
  const sky = vista(m, L, D, { climate: plan.climate, evening: stage.evening }, SKY_SIDE), day = (sky.material as T.ShaderMaterial).uniforms.day!, night = stars(L);
  // No roof stands over the dome: the top of the picture goes on, its horizon and its clouds stay.
  const { position, uv } = sky.geometry.attributes;
  for (let i = 0; i < position!.count; i++) if (uv!.getY(i) === 1) { position!.setY(i, position!.getY(i) + 16); uv!.setY(i, 1 + 16 / sky.geometry.parameters.height); }
  root.add(sky, night);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), pools: NonNullable<Scene['lamps']>['pools'] = [], glows: NonNullable<Scene['lamps']>['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => { if (plan.objects.some((o) => o.id === id)) marks.set(id, { boxes: [new T.Box3(new T.Vector3(...a), new T.Vector3(...b))], pins: [new T.Vector3(...pin)], aimAtPin: true }); };
  const warm = new T.Color(hue.warm), ice = new T.Color(0xbfeaff), red = new T.Color(0xff5a48), high = litDesks(facts.share, X.length);
  add('Lamps', (k) => wings.forEach(([a, b, h], i) => {
    for (let x = a + 2.6, n = 0; x < b - 1; x += 5.2, n++) k.part(`hall light ${i} ${n}`, () => { highBay(k, x, h - 1.45, -5.4, h - 0.004, hue.warm, 8 * on); pools.push({ at: new T.Vector3(x, h - 1.7, -5.4), power: 52 * on, color: warm }); });
  }));
  yield;
  add('Sight pier', (k) => pier(k, on)); add('Table', (k) => table(k, on));
  yield;
  add('Posts', (k) => {
    X.forEach((x, i) => desk(k, x, DESK.z, i < high ? on : 0, i * 3)); gearBench(k); wallChart(k, on);
    if (level > 1) receiver(k, on);
    if (level > 2) { timing(k, on, wings[3]![2]); TIMING.desk.x.forEach((x, i) => desk(k, x, TIMING.desk.z, on, 20 + i * 3)); }
  });
  yield;
  add('Boards', (k) => { boards(k, plates, level, levelBoard(level), on, canUpgrade, DUTY); siteProps(k, facts); });
  if (lit) numbers(plates, facts.posts);
  root.add(plates.mesh(m.noise));
  if (alert) add('Alert band', (k) => k.part('house', () => alertBand(k, [DOME.x, DOME.track - 0.32, DOME.z], DOME.radius - 0.16)), true);
  yield;
  // The table lights the faces round it, and each post has its own lamp.
  glows.push({ at: new T.Vector3(TABLE.x, TABLE.y + 1.1, TABLE.z + 0.5), power: 13 * on, color: alert ? red : ice }, { at: new T.Vector3(BENCH.x, 2.4, BENCH.z + 0.9), power: (facts.bench ? 11 : 4) * on, color: warm });
  X.forEach((x, i) => glows.push({ at: new T.Vector3(x, 2.1, DESK.z + 0.8), power: (i < high ? 7 : 0) * on, color: ice }));
  if (level > 1) glows.push({ at: new T.Vector3(FEED.x, 2.6, FEED.z + 1.6), power: 9 * on, color: ice });
  if (level > 2) glows.push({ at: new T.Vector3(TIMING.lamp.x, 3.4, TIMING.lamp.z + 0.7), power: 10 * on, color: ice });
  if (works || repair) glows.push({ at: new T.Vector3(8.2, 2.5, -4.2), power: 30, color: warm });
  if (alert) for (const s of [-1, 1]) glows.push({ at: new T.Vector3(DOME.x + s * 3.9, 3.1, DOME.z - 2.6), power: 12, color: red });
  pools.push(...[-3.6, 3.6].map((dx) => ({ at: new T.Vector3(DOME.x + dx, 3.5, -5.2), power: 44 * on, color: ice })));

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
  yield;
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  const board = levelBoard(level);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('table', [TABLE.x - TABLE.radius, 0, TABLE.z - 1.4], [TABLE.x + TABLE.radius, 2.2, TABLE.z + 1.5], [TABLE.x, 2.15, TABLE.z - 0.9]);
  spot('bench', [BENCH.x - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [BENCH.x + BENCH.width / 2, Math.max(1.6, top + 0.4), BENCH.z + BENCH.depth / 2], [BENCH.x, Math.max(1.5, top + 0.35), BENCH.z]);

  // Before the parts that move: what is there now keeps its place for good.
  settle(root);
  const heard = new Chorus(), look = sight(m, root, level, on, works), ring = level > 1 ? feedRing(m, root, on) : undefined, beat = level > 2 ? signals(m, root) : undefined;
  const arm = armOf(m, root, BENCH.x, TOOL_ARM, facts.bench ? on : 0, 'Tool arm', 'lens'), done = progress(m, root, on), picture = tablePicture(root), falls = weather(root, L);
  let live = facts, clock = 6, tool = 4, air = 0;
  const openings: Scene['openings'] = [
    { at: new T.Vector3(...onDome(SEAMS[SLIT]! + 15, 25)), half: new T.Vector2(1.4, 2.4), way: new T.Vector3(-0.15, -0.4, 1), color: new T.Color(0xffffff), power: 0 },
    ...LIGHTS.slice(0, 2).map(({ x0, x1, y0, y1 }) => ({ at: new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, -D), half: new T.Vector2((x1 - x0) / 2, (y1 - y0) / 2), way: new T.Vector3(-0.2, -0.35, 1), color: new T.Color(0xffffff), power: 0 })),
  ];
  /** The sky of the colony at this moment. Lightning is a soft light in it, never a flash of the screen. */
  function heaven(flash = 0) {
    const { daylight, weather: w } = live, base = daylight * (1 - 0.4 * w.cover - 0.25 * w.storm), hour = new T.Color(0xffb070).lerp(new T.Color(0xdcecff), T.MathUtils.smoothstep(daylight, 0.35, 0.95));
    day.value = Math.min(1, base + 0.55 * flash);
    night.visible = daylight < 0.3 && w.cover < 0.6;
    openings.forEach((o, i) => { o.power = (lit ? 1.2 : 0.4) * (base + 0.5 * flash) * (i ? 0.7 : 1); o.color.copy(hour); });
  }
  function pose(dt: number, direct = false) {
    clock += dt;
    // Nobody at the posts: the sight and what follows it stand still where they were left.
    const goal = lit ? aimAt(live.target, clock) : aimAt(null, 0), now = look(goal, dt, direct);
    ring?.(now.bearing); beat?.(clock, lit);
    const { blast } = picture(live, lit, clock, dt, direct);
    const { bench } = live, busy = lit && !!bench?.making;
    if (busy) tool += dt;
    const a = benchAt(tool), tip: V3 = bench && lit ? [a.x, top + ROUND.gap, BENCH.z + a.z] : [0, Math.max(2.1, top + 0.4), -8.75];
    arm(tip);
    return { now, busy, tip, blast };
  }
  function read(next: RoomPlan, direct = false) {
    const was = live;
    live = next.obs!;
    done(live.bench ? live.bench.done : 0);
    heaven();
    falls(live.weather, air);
    if (direct) pose(0, true);
    return was !== live;
  }
  read(plan, true);
  yield;
  /** The air outside moves on whether or not somebody serves. */
  const outside = (dt: number) => {
    if (dt <= 0) return;
    air += dt;
    const { weather: w } = live;
    if (w.rain || w.snow || w.dust) falls(w, air);
    if (w.storm) heaven(lightning(live.world, Date.now(), w.storm).flash);
  };
  let tick: Scene['tick'] = (dt) => outside(dt);
  if (lit) {
    const { shift, roles, hands } = obsTeam(level, plan.id, { alert, busy: !!facts.bench?.making }, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a station'); }, heard, new Map(), roles);
    team.every((_, dt) => {
      const { now, busy, tip, blast } = pose(dt);
      heard.motor('sight', 'slide', [SIGHT.x, SIGHT.y, SIGHT.z], Math.hypot(heard.speed('sight turn', now.bearing), heard.speed('sight nod', now.rise)), 0.3, 0.45);
      if (ring) heard.motor('receiver', 'slide', [FEED.x, FEED.ring, FEED.z], heard.speed('receiver', now.bearing), 0.3, 0.2);
      if (beat && heard.passes('meet', Number(meets(clock)), 1)) heard.strike('contact', [TIMING.lamp.x, TIMING.lamp.y, TIMING.lamp.z], 0.25);
      if (busy) heard.motor('tool', 'room/finish', [BENCH.x + tip[0], tip[1], tip[2]], Math.hypot(heard.speed('tool x', tip[0]), heard.speed('tool z', tip[2])), 0.2, 0.2);
      if (heard.passes('hit', blast, 0.6)) heard.strike('contact', [TABLE.x, TABLE.y, TABLE.z], 0.6);
      // Flat hands on a desk work its keys.
      team.team.forEach(({ state: s }, i) => { const stop = s.round.stops[s.stop]!; if (stop.touch && !s.beat.moving && s.since > 0.6 && s.since < (stop.rest ?? 0) - 0.8) heard.voice({ id: `person-${i}.keys`, clip: 'room/keys', at: [s.x, 1.02, s.z], power: 0.3 }); });
    });
    tick = (dt, seen) => { outside(dt); team.tick(dt, seen); };
  }
  return { marks, shafts: [], pools: [], glows: [], lamps: { pools, glows }, openings, heard, tick, read };
}
