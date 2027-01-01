/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237 | docs/ANIMATION.md §39 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { cutFrame, markings, Plates } from './frame';
import { Kit, settle, type V3 } from './kit';
import { columns, counter, goodBox, scales, trade } from './marketCounter';
import { marketTeam } from './marketCrew';
import { auctionFloor, ball, cabin, hoist, lectern, lots, TURN } from './marketFloor';
import { advance, ARCADE, atWing, cabinAt, COUNTER, countersAt, DAIS, DUTY, GALLERY, GLOBE, has, HOIST, LECTERN, levelBoard, marketRoom, PARASOL, PORTAL, REST, roofOver, SAMPLES, SCALES, sides, stagesAt, TOWER, TRIP, VAULT } from './marketPlan';
import { arcades, awnings, canopy, galleries, paving, square, tent, tone } from './marketShell';
import { base, crown } from './marketTower';
import { siteProps, stopLamps } from './marketWorks';
import { grounds, starField, tallSky, weather } from './openAir';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import { glide, type Source } from './standby';
import { boards } from './waterLine';

/** How high the rain of the shared helper begins. */
const FALL_TOP = 16;
/** The place is higher than a hall, so the widest screens see further to both sides. */
const WIDER = 40;

/** The first view holds the first counter, the globe, the samples and the foot of the tower. The camera climbs to the mast from there. */
export const marketPlace = (level: number): Place => ({ room: marketRoom(level), start: GLOBE.x, deep: 0 });

export function* buildMarket(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, level = levelOf(plan.level), facts = plan.market!, lit = plan.active, on = Number(lit), room = marketRoom(level), { length: L } = room, board = levelBoard(level), X = countersAt(level), wing = has(level);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level'), paint = markings(room, (g) => paving(g, level));
  yield;
  yield* cutFrame(root, m, room, [], lit, 57, false, true);
  const floor = new Kit(), land = new Kit();
  square(floor, level, on); root.add(m.mesh(floor, 'Deck', paint));
  yield;
  // The land and the sky are there whoever serves: they are not lamps of the building.
  grounds(land, room, stage.climate, TOWER.x);
  const around = m.mesh(land, 'Yard'), sky = tallSky(stage, { ...room, length: L + 2 * WIDER }), stars = starField(room);
  sky.mesh.position.x -= WIDER;
  around.traverse((o) => { o.castShadow = false; });
  root.add(around, sky.mesh, stars);
  yield;
  const wings = new Kit(), high = new Kit();
  arcades(wings, on); galleries(wings, level, on);
  root.add(m.mesh(wings, 'Arcades'));
  yield;
  base(high, level, on);
  if (level > 2) crown(high, on);
  root.add(m.mesh(high, 'Tower'));
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>();
  const spot = (id: string, a: V3, b: V3, pin: V3) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b))); mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  const at = (x: number, y: number, z: number, power: number, color = 0xffcf94): Source => ({ at: new T.Vector3(x, y, z), power: power * on, color: new T.Color(color) });
  const stages = stagesAt(level), eaves = ARCADE.under - 0.4, bays = [ARCADE.bays[0], ARCADE.bays[2]];
  const lamps = {
    pools: [
      // A free counter has its lamp out.
      ...X.map((x, i) => at(x, VAULT.spring + VAULT.rise - 0.7, SCALES.z + 1.6, facts.counters[i]!.kind === 'free' ? 7 : 44, 0xffdfae)), at(PARASOL.x, PARASOL.spring + 0.2, LECTERN.z + 0.6, 16), at(SAMPLES.x, SAMPLES.spring + 0.4, -5.2, 22),
      ...(wing.floor ? [at(DAIS.x, 4.6, DAIS.z + 2, facts.floor === null ? 12 : 46, 0xffe6bd)] : []), ...sides.flatMap((s) => bays.map((off) => at(atWing(s, off!), eaves, -14.9, 24))),
    ],
    glows: [
      at(PORTAL.x, 3.2, PORTAL.z + 1.4, 16), at(GLOBE.x, GLOBE.y - 1, GLOBE.z + 3.4, 20, 0xe6f2ea), ...stages.map((s) => at(TOWER.x + 0.6, s.floor + 2.1, TOWER.z + s.half - 0.9, 13)),
      ...(level > 1 ? sides.flatMap((s) => [at(atWing(s, 12.15), GALLERY.under - 1, GALLERY.front + 0.4, 18), at(atWing(s, 14.25), 4.9, ARCADE.edge + 1, 7, s < 0 ? tone.plasma : tone.blue)]) : []),
      ...(wing.hoist ? [at(HOIST.x, 3, HOIST.z + 2, 8, 0xd8ecf8)] : []),
    ],
  };
  const roofs = new Kit();
  X.forEach((x, i) => canopy(roofs, 'vault ' + (i + 1), { x, ...VAULT }, awnings[i]!, facts.counters[i]!.kind === 'free' ? 0 : on));
  canopy(roofs, 'parasol', PARASOL, tone.cobalt, on); canopy(roofs, 'samples awning', SAMPLES, tone.cobalt, on);
  if (wing.floor) tent(roofs, (facts.floor === null ? 0.3 : 1) * on);
  root.add(m.mesh(roofs, 'Awnings'));
  yield;
  for (const [i, x] of X.entries()) {
    const k = new Kit();
    counter(k, plates, x, i, facts.counters[i]!, on);
    scales(k, x, i);
    if (level > 1) columns(k, x, i, facts.counters[i]!.kind === 'pool', on);
    root.add(m.mesh(k, 'Counter ' + (i + 1)));
    yield;
  }
  const round = new Kit(); ball(round);
  const globe = m.mesh(round, 'Globe'); globe.position.set(GLOBE.x, GLOBE.y, GLOBE.z); root.add(globe);
  const front = new Kit();
  lectern(front, on);
  if (wing.floor) auctionFloor(front, facts.floor !== null, on);
  if (wing.hoist) hoist(front);
  boards(front, plates, level, board, on, canUpgrade, DUTY);
  siteProps(front, facts, lit);
  root.add(m.mesh(front, 'Places'));
  yield;
  yield* lots(stage, root, facts, X);
  stopLamps(m, root, X, facts.counters, lit);
  const heard = new Chorus(), run = yield* trade(stage, { root, heard, X, counters: facts.counters, lit });
  root.add(plates.mesh(m.noise));
  yield;
  X.forEach((x, i) => {
    const c = facts.counters[i]!, id = 'counter-' + (i + 1), w = COUNTER.width / 2 + 0.1;
    spot(id, [x - w, 0, COUNTER.z - 0.45], [x + w, COUNTER.hood + 0.4, COUNTER.z + 0.45], [x, COUNTER.hood + 0.2, COUNTER.z + 0.3]);
    // The lot of the great bell is the same sale: it opens the same thing.
    if (facts.floor === i) spot(id, [DAIS.x - DAIS.radius, 0, DAIS.z - DAIS.radius], [DAIS.x + DAIS.radius, DAIS.top + DAIS.high, DAIS.z + DAIS.radius], [DAIS.x, DAIS.top + DAIS.high - 0.1, DAIS.z]);
    if (c.kind === 'pair' || c.kind === 'pool') for (const side of [0, 1] as const) spot('bulk-' + (side ? c.get : c.give), ...goodBox(x, side));
  });
  spot('desk-shift', [DUTY.x - 0.58, 0, DUTY.z - 0.32], [DUTY.x + 0.58, 2.18, DUTY.z + 0.32], [DUTY.x, 2.1, DUTY.z]);
  spot('desk-level', [board.x - 0.58, 0, board.z - 0.32], [board.x + 0.58, 2.18, board.z + 0.32], [board.x, 2.1, board.z]);
  // One fall over the other: the rain comes from over the mast.
  const falls = Array.from({ length: Math.ceil((room.height + 4) / FALL_TOP) }, (_, i) => { const f = weather(room, (x, z) => (roofOver(level, x, z) ?? 0) - i * FALL_TOP); f.group.position.y = i * FALL_TOP; root.add(f.group); return f; });
  let lift: T.Object3D | undefined;
  if (wing.hoist) { const k = new Kit(); k.part('lift cabin', () => cabin(k, on)); lift = m.mesh(k, 'Cabin'); lift.position.set(HOIST.x, cabinAt(REST), HOIST.z); root.add(lift); }
  settle(root);
  // What moves is placed again at each step.
  for (const o of [...run.beams, ...run.goods.flat(), globe, lift]) if (o) o.matrixAutoUpdate = true;
  yield;

  let seconds = 0, outside = '';
  /** Other trades, other reserves or another sky: the pace, the columns and the light follow. Nothing is built again. */
  function read(next: RoomPlan) {
    const { counters, outside: now } = next.market!, key = JSON.stringify(now), changed = run.level(counters);
    if (key === outside) return changed;
    outside = key;
    const { daylight, fall } = now, veil = fall ? 0.45 * fall.strength : 0;
    sky.look.uniforms.day!.value = daylight * (1 - veil); stars.visible = daylight < 0.3 && veil < 0.2;
    for (const f of falls) f.read(fall, seconds);
    return true;
  }
  read(plan);
  // With nobody there, only the rain goes on.
  let tick: Scene['tick'] = (dt) => { seconds += dt; for (const f of falls) f.pose(seconds); };
  if (plan.crew) {
    const { shift, roles, hands } = marketTeam(level, plan.id, facts, plan.crew, plan.folk);
    const team = yield* crewOf(stage, root, shift, hands, plan.folk, () => { throw new Error('no vehicle in a market'); }, heard, new Map(), roles);
    let trip = REST, haste = 0;
    team.every((time, dt) => {
      seconds = time; for (const f of falls) f.pose(time);
      run.tick(dt);
      globe.rotation.y = (time / TURN) * Math.PI * 2;
      if (!lift) return;
      haste = glide(haste, run.busy(), dt);
      trip = advance(trip, haste, dt, TRIP);
      lift.position.y = cabinAt(trip);
      heard.motor('cabin', 'room/hoist', [HOIST.x, lift.position.y + 1, HOIST.z], heard.speed('cabin', lift.position.y), 0.6, 0.16);
    });
    tick = team.tick;
  }
  return { marks, shafts: [], pools: [], glows: [], lamps, openings: [], heard, tick, read };
}
