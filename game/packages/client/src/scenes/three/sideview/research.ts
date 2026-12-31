/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** The inside of a research center: a tall quiet hall to read and compare, under the pyramid of the colony. */
import { lightning } from '@atg/shared';
import * as T from 'three';
import { DARK } from '../../../interior/homes';
import type { RoomPlan } from '../../../interior/roomPlan';
import { study } from '../architecture/stationCycles';
import { buildGear } from '../props';
import { bake } from './bake';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, highBay, markings, Plates } from './frame';
import { SKY_SIDE, stars } from './homesWorks';
import { Kit, settle, type V3 } from './kit';
import { hue } from './machines';
import { gearBench, progress } from './obsPosts';
import { vista } from './port';
import { researchTeam } from './researchCrew';
import { BENCH, CENTER, COLD, COMPARE, DUTY, HEADS, lampsAt, LENS, levelBoard, litOf, researchRoom, TABLE, TOWER, TROUBLE, windowsAt } from './researchPlan';
import { coldStores, compareDesk, deskLamps, drawingTable, FLOOR_RING, lampHeads, lensBench, monoliths, readingSeats, sampleStands, slidingDrawers, towers } from './researchPosts';
import { arc, arcLight, bands, headPost, heads, pyramid } from './researchPyramid';
import { grounds, shell, weather } from './researchShell';
import { carousel, readingLens, readingTable } from './researchTable';
import { paneGone, siteProps } from './researchWorks';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { boards } from './waterLine';
import { armOf } from './workshopArm';
import { tone } from './workshopLooks';
import { benchAt, ROUND, TOOL_ARM } from './workshopPlan';

export const researchPlace = (level: number): Place => ({ room: researchRoom(level), start: CENTER.x, narrow: CENTER.x });
/** The cycle of the colony model, in seconds. */
export const CYCLE = 16;
const TAU = Math.PI * 2;

/** Where each machine is at `clock` seconds of service: the functions of the colony model. */
export function studyAt(clock: number) {
  const lap = Math.floor(clock / CYCLE), t = clock - lap * CYCLE;
  return {
    turn: TAU * (lap + study.turn(t)), lens: study.lens(t), scan: study.scan(t), heads: (-TAU * clock) / CYCLE,
    /** One drawer opens while the other one shuts. */
    drawer: (i: number) => study.file((t + i * (CYCLE / 2)) % CYCLE),
  };
}

export function* buildResearch(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, library } = stage, level = levelOf(plan.level), facts = plan.research!, room = researchRoom(level), { length: L, depth: D, height: H } = room;
  // Somebody serves: without them the hall is dark, whatever else is true.
  const lit = plan.active && plan.crew > 0, on = Number(lit), site = facts.state === 'works' || facts.state === 'repair', dark = facts.daylight < DARK;
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  const paint = markings(room, (g) => {
    const brass = '#b58a3c', pearl = '#d9d4cb', blue = '#5f8fa8';
    // A ring round the table, the quiet way along the hall, and the place of the drawers.
    g.ring(brass, CENTER.x, CENTER.z, FLOOR_RING.radius + 0.45, 0.07); g.ring(pearl, CENTER.x, CENTER.z, FLOOR_RING.radius + 0.75, 0.035);
    g.line(pearl, [0, -1.6], [L, -1.6], 0.05); g.line(brass, [0.4, -12.75], [29.6, -12.75], 0.04);
    if (level > 1) for (const x of TOWER.x) g.hatch(blue, x - 0.85, TOWER.z + TOWER.depth / 2, 1.7, TOWER.drawer.travel + 0.15, 0.4);
  });
  yield;
  const add = (name: string, draw: (k: Kit) => void, flat = false) => { const k = new Kit(); draw(k); const g = m.mesh(k, name); if (flat) g.traverse((o) => { o.castShadow = false; }); root.add(g); return g; };
  const ground = new Kit();
  ground.box('floor', 0x5c5a55, [L / 2, -0.06, -D / 2 - 0.1], [L, 0.12, D + 0.2], { bevel: 0 });
  const floor = m.mesh(ground, 'Floor', paint);
  floor.traverse((o) => { o.castShadow = false; });
  root.add(floor);
  yield;
  // The key light comes through the cut: the building itself throws no shadow.
  add('House', (k) => shell(k, level, on), true);
  yield;
  yield* cutFrame(root, m, room, [7, 22.9, ...(level > 1 ? [31.7, 37.7] : []), ...(level > 2 ? [44, 53.3] : [])], lit, 29);
  add('Yard', (k) => grounds(k, L, plan.climate, dark ? 1 : 0.1, SKY_SIDE), true);
  const sky = vista(m, L, D, { climate: plan.climate, evening: stage.evening }, SKY_SIDE), day = (sky.material as T.ShaderMaterial).uniforms.day!, night = stars(L);
  root.add(sky, night);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), pools: NonNullable<Scene['lamps']>['pools'] = [], glows: NonNullable<Scene['lamps']>['glows'] = [];
  const spot = (id: string, a: V3, b: V3, pin: V3) => { if (plan.objects.some((o) => o.id === id)) marks.set(id, { boxes: [new T.Box3(new T.Vector3(...a), new T.Vector3(...b))], pins: [new T.Vector3(...pin)], aimAtPin: true }); };
  const warm = new T.Color(hue.warm), ice = new T.Color(0xbfeaff), teal = new T.Color(0x8feadd);
  add('Lamps', (k) => lampsAt(level).forEach((x, i) => {
    const y = 6.9, z = -4.6;
    k.part('hall light ' + i, () => highBay(k, x, y, z, H - 0.004, hue.warm, 7 * on));
    pools.push({ at: new T.Vector3(x, y - 0.3, z), power: 46 * on, color: warm });
  }));
  yield;
  add('Pyramid', (k) => { pyramid(k, on, paneGone(facts)); if (level > 2) { arc(k, on); headPost(k); } });
  yield;
  add('Reading table', (k) => readingTable(k, on));
  yield;
  add('Desks', (k) => { drawingTable(k); readingSeats(k); lensBench(k); sampleStands(k); gearBench(k); });
  yield;
  if (level > 1) { add('Archive', (k) => { towers(k, on); coldStores(k, on); }); yield; }
  if (level > 2) { add('Comparison', (k) => { monoliths(k, on); compareDesk(k, on); }); yield; }
  add('Boards', (k) => { boards(k, plates, level, levelBoard(level), on, canUpgrade, DUTY); siteProps(k, facts); });
  root.add(plates.mesh(m.noise));
  yield;
  // The light of the beam falls on the table and on the faces round it.
  pools.push(...[-1, 1].map((s) => ({ at: new T.Vector3(CENTER.x + s * 2.6, 4.9, -5.2), power: 40 * on, color: ice })));
  glows.push({ at: new T.Vector3(CENTER.x, TABLE.top + 1.1, CENTER.z + 1.5), power: 15 * on, color: ice }, { at: new T.Vector3(CENTER.x, 7.4, CENTER.z + 3.4), power: 16 * on, color: warm }, { at: new T.Vector3(BENCH.x, 2.4, BENCH.z + 0.9), power: (facts.bench ? 11 : 4) * on, color: warm });
  const desks = deskLamps(level), burn = litOf(facts.share, desks.length);
  desks.forEach(([x, y, z], i) => glows.push({ at: new T.Vector3(x, y - 0.2, z + 0.25), power: (i < burn ? 8 : 0) * on, color: warm }));
  if (level > 1) for (const x of COLD.x) glows.push({ at: new T.Vector3(x, 1.7, COLD.z + 1.2), power: 9 * on, color: teal });
  if (level > 2) glows.push({ at: new T.Vector3(COMPARE.x, 1.6, COMPARE.z + 0.7), power: 9 * on, color: ice });
  if (site) glows.push({ at: new T.Vector3(TROUBLE.x + 0.3, 2.4, TROUBLE.z + 0.6), power: 30, color: warm });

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
  const board = levelBoard(level), r = TABLE.radius;
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  spot('table', [CENTER.x - r, 0, CENTER.z - r], [CENTER.x + r, LENS.beam + 0.2, CENTER.z + r], [CENTER.x, LENS.beam + 0.1, LENS.z]);
  spot('bench', [BENCH.x - BENCH.width / 2, 0, BENCH.z - BENCH.depth / 2], [BENCH.x + BENCH.width / 2, Math.max(1.6, top + 0.4), BENCH.z + BENCH.depth / 2], [BENCH.x, Math.max(1.5, top + 0.35), BENCH.z]);

  // Before the parts that move: what is there now keeps its place for good.
  settle(root);
  const heard = new Chorus(), wheel = carousel(m, root, on), lens = readingLens(m, root, on), band = bands(m, root, on), files = level > 1 ? slidingDrawers(m, root, on) : undefined;
  const crown = level > 2 ? heads(m, root, on) : undefined, spark = level > 2 ? arcLight(m, root, on) : undefined, burning = lampHeads(m, root, level);
  const arm = armOf(m, root, BENCH.x, TOOL_ARM, facts.bench ? on : 0, 'Tool arm', 'lens'), done = progress(m, root, on), falls = weather(root, L);
  let live = facts, clock = 6, tool = 4, air = 0;
  // The three windows nearest to the table light the hall.
  const openings: Scene['openings'] = [...windowsAt(level)].sort((a, b) => Math.abs(a.x - CENTER.x) - Math.abs(b.x - CENTER.x)).slice(0, 3)
    .map(({ x, width, height }) => ({ at: new T.Vector3(x, height / 2 + 0.45, -D), half: new T.Vector2(width / 2, height / 2 - 0.45), way: new T.Vector3((CENTER.x - x) * 0.02, -0.3, 1), color: new T.Color(0xffffff), power: 0 }));
  /** The sky of the colony at this moment. Lightning is a soft light in it, never a flash of the screen. */
  function heaven(flash = 0) {
    const { daylight, weather: w } = live, base = daylight * (1 - 0.4 * w.cover - 0.25 * w.storm), hour = new T.Color(0xffb070).lerp(new T.Color(0xdcecff), T.MathUtils.smoothstep(daylight, 0.35, 0.95));
    day.value = Math.min(1, base + 0.55 * flash);
    night.visible = daylight < 0.3 && w.cover < 0.6;
    openings.forEach((o) => { o.power = (lit ? 0.95 : 0.4) * (0.06 + base + 0.5 * flash); o.color.copy(hour); });
  }
  function pose(dt: number) {
    // As in the colony, the machines follow the service. Nobody there: they stand where they were left.
    clock += dt * live.share;
    const now = studyAt(clock), { bench } = live, busy = lit && !!bench?.making;
    wheel(now.turn); crown?.(now.heads); spark?.(now.scan);
    const eye = lens(now.lens), high = band(now.scan), out = files?.(now.drawer);
    if (busy) tool += dt;
    const a = benchAt(tool), tip: V3 = bench && lit ? [a.x, top + ROUND.gap, BENCH.z + a.z] : [0, Math.max(2.1, top + 0.4), -8.75];
    arm(tip);
    return { now, eye, high, out, busy, tip };
  }
  function read(next: RoomPlan) {
    const was = live;
    live = next.research!;
    done(live.bench ? live.bench.done : 0); burning(lit ? litOf(live.share, desks.length) : 0);
    heaven(); falls(live.weather, air); pose(0);
    return was !== live;
  }
  read(plan);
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
    const { shift, roles, hands } = researchTeam(level, plan.id, !!facts.bench?.making, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a research center'); }, heard, new Map(), roles);
    team.every((_, dt) => {
      const { now, eye, high, out, busy, tip } = pose(dt);
      heard.motor('carousel', 'wheel', [CENTER.x, TABLE.top, CENTER.z], heard.speed('carousel', now.turn), 2, 0.3);
      heard.motor('lens', 'slide', [CENTER.x, eye, LENS.z], heard.speed('lens', eye), 1.2, 0.28);
      heard.motor('bands', 'slide', [CENTER.x, high, CENTER.z + 2], heard.speed('bands', high), 1.4, 0.1);
      out?.forEach((z, i) => heard.motor('drawer ' + i, 'tray', [TOWER.x[i]!, 1.4, z], heard.speed('drawer ' + i, z), 0.4, 0.28));
      if (crown) heard.motor('heads', 'wheel', [CENTER.x, HEADS.y, CENTER.z], heard.speed('heads', now.heads), 0.4, 0.14);
      if (busy) heard.motor('tool', 'room/finish', [BENCH.x + tip[0], tip[1], tip[2]], Math.hypot(heard.speed('tool x', tip[0]), heard.speed('tool z', tip[2])), 0.2, 0.2);
      // Flat hands on a desk work its keys. A cloth on a lens makes no sound of keys.
      team.team.forEach(({ state: s }, i) => { const stop = s.round.stops[s.stop]!; if (stop.touch && !stop.touch.quiet && !s.beat.moving && s.since > 0.6 && s.since < (stop.rest ?? 0) - 0.8) heard.voice({ id: `person-${i}.keys`, clip: 'room/keys', at: [s.x, 1.02, s.z], power: 0.25 }); });
    });
    tick = (dt, seen) => { outside(dt); team.tick(dt, seen); };
  }
  return { marks, shafts: [], pools: [], glows: [], lamps: { pools, glows }, openings, heard, tick, read };
}
