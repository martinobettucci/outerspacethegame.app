/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.206 | docs/DESIGN_SYSTEM.md §7 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import { DARK, type HomeFacts } from '../../../interior/homes';
import type { RoomPlan } from '../../../interior/roomPlan';
import { Chorus } from './chorus';
import { crewOf } from './crew';
import { column } from './depotVessels';
import { cutFrame, Plates } from './frame';
import { household, type Household } from './homesCrew';
import { BOARDS, FLOORS, HEARTH, homesRoom, KITCHEN, LIFT_AT, PLAY, SEAT, SHELVES, TABLE, WATER_TANK, type Bed } from './homesPlan';
import {
  bunks, circle, commonRoom, corner, cover, garden, homes, jar, jarSpots, kitchen, nursery, pictures, planters, seats, services, terrace, tone, waterTank, type Burn,
} from './homesRooms';
import { floors, glazing, openingsOf, rails, roofs, shaft, stairs, walls, yard } from './homesShell';
import { blocks, cup, ladle, spout, wateringCan } from './homeTools';
import { houseBoards, houseProps, SKY_SIDE, stars, vitalLamps } from './homesWorks';
import { Kit, settle, type V3 } from './kit';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import type { Person } from './people';
import { vista } from './port';
import { levelOf } from './sidePlan';
import type { Building, Mark, Place, Scene, Stage } from './stage';
import type { Source } from './standby';
import type { Tool } from './tools';
import { chance, Streaks } from './water';

/** A place to live, cut open from the side. It is built like the other rooms, step by step, and
 * read like them: the hour, the residents and the crew build it again, the light of the sky and
 * the stores only move what is there. */
export const homesPlace = (level: number): Place => ({ room: homesRoom(level), start: 10, narrow: 8.4 });

/** The lamps of each part of the day, as people leave them. [TUNE] */
const BURN: Record<HomeFacts['part'], Burn> = {
  morning: { home: 0.5, shared: 0.75, hearth: 0.35, marker: 0.3 }, work: { home: 0, shared: 0.3, hearth: 0.15, marker: 0.1 },
  evening: { home: 0.9, shared: 1, hearth: 1, marker: 0.6 }, night: { home: 0.16, shared: 0.12, hearth: 0.35, marker: 0.9 },
};

/** Nobody serves: the shared places keep a third of their light. */
export function burnOf({ part, daylight, staff, state }: HomeFacts): Burn {
  if (state === 'closed') return { home: 0, shared: 0, hearth: 0, marker: 0 };
  const b = part === 'work' && daylight < DARK ? BURN.evening : BURN[part];
  return staff ? b : { ...b, shared: b.shared * 0.35, hearth: b.hearth * 0.5 };
}

/** Real lights of the house, low under its ceilings: each has its own strength. */
function lampsOf(level: number, burn: Burn): { pools: Source[]; glows: Source[] } {
  const warm = new T.Color(0xffc486), ember = new T.Color(0xff9a52), [, one, two] = FLOORS;
  const at = (x: number, y: number, z: number, power: number, color = warm): Source => ({ at: new T.Vector3(x, y, z), power, color });
  const { home, shared, hearth, marker } = burn, far = level > 1, last = level > 2;
  return {
    pools: [
      at(3.2, 2.7, -3.65, 26 * shared), at(9.3, 6.1, -2.6, 70 * shared), at(17, 2.7, -2.5, 22 * shared), at(16.9, one + 2.6, -3.2, 26 * home), at(6.3, two + 2.5, -2.7, 26 * home),
      ...(far ? [at(24, 2.7, -3, 26 * shared), at(27.6, one + 2.4, -3.2, 26 * home)] : []), ...(last ? [at(34.4, 2.7, -2.8, 26 * shared), at(38, one + 2.6, -3.2, 26 * home), at(33.4, two + 2.4, -2.4, 20 * Math.max(shared, marker))] : []),
    ],
    glows: [
      at(HEARTH.x, 0.75, HEARTH.z + 0.1, 9 * hearth, ember), at(3.6, one + 1.5, -3.4, 10 * home), at(KITCHEN.stove, 1.9, -7.6, 9 * shared, ember), at(12.6, one + 1.9, -5.9, 7 * marker),
      ...(far ? [at(22.6, one + 1.6, -3.4, 10 * home), at(29, 1.5, -5, 7 * Math.max(shared, marker))] : []), ...(last ? [at(33.7, one + 1.6, -3.4, 10 * home), at(39, 1.9, -6.8, 9 * shared)] : []),
    ],
  };
}

/** Somebody asleep: on their back, the head on the pillow. */
function asleep(root: T.Group, person: Person, { x, y, z }: Bed) {
  const hold = new T.Group();
  hold.name = 'Sleeper';
  // Along the bed, the head to the left, the face to the ceiling.
  hold.matrix.makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0));
  hold.quaternion.setFromRotationMatrix(hold.matrix);
  hold.position.set(x - 0.72 + 1.63 * person.tall, y + 0.135, z);
  hold.add(person.root);
  root.add(hold);
  return hold.position.x;
}

/** The cabin of the lift and its doors. The cabin goes with the feet of its rider, and a door
 * opens only while the cabin is behind it. */
function lift(m: Matter, root: T.Group, heard: Chorus) {
  const { x, z, half, deep, front, wait } = LIFT_AT, cab = new Kit(), leaf = new Kit(), w = half - 0.08;
  cab.part('cabin', () => {
    cab.box('concrete', tone.wood, [0, -0.03, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 });
    cab.box('steel', 0x59646a, [0, 2.24, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 });
    cab.box('lamp', new T.Color(hue.warm).multiplyScalar(2.6), [0, 2.2, -0.05], [0.6, 0.015, 0.6], { bevel: 0 });
    for (const s of [-1, 1]) { cab.box('glass', 0xc6dfe6, [s * (w - 0.02), 1.1, -0.05], [0.012, 2.16, 2 * deep - 0.36], { bevel: 0 }); cab.rod('concrete', tone.wood, [s * (w - 0.05), 0.95, -deep + 0.2], [s * (w - 0.05), 0.95, deep - 0.36], 0.018, 0.018, 7); }
    cab.box('glass', 0xc6dfe6, [0, 1.1, -deep + 0.13], [2 * w - 0.08, 2.16, 0.012], { bevel: 0 });
  });
  leaf.part('door', () => {
    leaf.box('glass', 0xa9d2e2, [0, 1.15, 0], [half - 0.04, 2.2, 0.014], { bevel: 0 });
    for (const s of [-1, 1]) leaf.box('steel', tone.iron, [s * (half / 2 - 0.035), 1.15, 0], [0.035, 2.24, 0.022], { bevel: 0.004 });
    for (const y of [0.04, 2.26]) leaf.box('steel', tone.iron, [0, y, 0], [half - 0.04, 0.04, 0.022], { bevel: 0.004 });
  });
  const cabin = shadeless(m.mesh(cab, 'Lift')), doors = [0, 1].map((floor) => [-1, 1].map((s) => { const d = shadeless(m.mesh(leaf, 'Lift door')); d.position.set(x + (s * half) / 2, FLOORS[floor]! + 0.005, front - 0.03); root.add(d); return d; }));
  cabin.position.set(x, 0, z);
  root.add(cabin);
  let high = 0;
  const open = [0, 0];
  return (dt: number, rider?: { x: number; y: number; z: number; still: boolean; next: number }) => {
    // In the shaft, or about to go in.
    const near = !!rider && Math.abs(rider.x - x) < 0.35 && rider.z < wait + 0.08, inside = near && rider!.z < front - 0.2;
    // It waits where its rider got out.
    if (rider) high = inside ? rider.y : FLOORS.reduce((a, y) => (Math.abs(y - rider.y) < Math.abs(a - rider.y) ? y : a));
    cabin.position.y = high;
    const floor = FLOORS.findIndex((y) => Math.abs(y - high) < 0.02), leaves = inside && rider!.still && Math.abs(rider!.next - high) > 0.1;
    for (const i of [0, 1]) {
      const goal = near && i === floor && Math.abs(rider!.y - high) < 0.05 && !leaves ? 1 : 0;
      open[i] = dt > 0 ? open[i]! + T.MathUtils.clamp(goal - open[i]!, -dt / 1.1, dt / 1.1) : goal;
      const slide = T.MathUtils.smootherstep(open[i]!, 0, 1) * (half - 0.06);
      doors[i]!.forEach((d, k) => { d.position.x = x + (k ? 1 : -1) * (half / 2 + slide); });
      heard.motor('lift-door-' + i, 'slide', [x, FLOORS[i]! + 1.2, front], heard.speed('lift-door-' + i, slide), 0.7, 0.25);
    }
    heard.motor('lift', 'slide', [x, high + 1.2, z], heard.speed('lift', high), 1.4, 0.4);
  };
}

/** What the hands of the house hold. A thing whose owner is away stays in its place. */
function toolsOf(m: Matter, root: T.Group, heard: Chorus, house: Household) {
  const tools = new Map<string, Tool>(), cans: ReturnType<typeof wateringCan>['state'][] = [], cups = [tone.sea, tone.clay, tone.honey, tone.plum, tone.moss];
  for (const { id, kind, post } of house.tools) {
    if (kind === 'ladle') { tools.set(id, ladle(m, root, heard, post)); continue; }
    const can = wateringCan(m, root, heard, post);
    tools.set(id, can); cans.push(can.state);
  }
  house.sitters.forEach(({ role, seat, does, uses, feet }, i) => {
    if (!uses) return;
    const post = { ...feet, face: seat.face }, child = role.age === 'children';
    if (does === 'builds') tools.set(uses, blocks(m, root, heard, post, PLAY.top, uses));
    else tools.set(uses, cup(m, root, post, TABLE.top - (feet.y - FLOORS[seat.floor]), child ? SEAT.stool : SEAT[seat.kind], role, cups[i % cups.length]!));
  });
  for (const tool of tools.values()) tool.move(0, 9);
  return { tools, cans };
}

export function* buildHomes(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m, wardrobe } = stage, level = levelOf(plan.level), facts = plan.homes!, room = homesRoom(level), { length: L, depth: D } = room;
  const lived = facts.state !== 'closed', served = lived && facts.staff > 0, dry = !served, burn = burnOf(facts), house = household(plan.id, level, facts, plan.folk);
  const canUpgrade = plan.objects.some((o) => o.id === 'desk-level');
  yield;
  const add = (name: string, draw: (k: Kit) => void, flat = false) => { const k = new Kit(); draw(k); const g = m.mesh(k, name); if (flat) g.traverse((o) => { o.castShadow = false; }); root.add(g); };
  // Nothing of the shell throws a shadow but the floors: the sun comes through the cut.
  add('House floors', (k) => floors(k, level));
  yield;
  add('House walls', (k) => walls(k, level), true);
  yield;
  add('House roof', (k) => roofs(k, level), true);
  add('House glass', (k) => glazing(k, level), true);
  yield;
  yield* cutFrame(root, m, room, [], lived, 5, false, true);
  add('Yard', (k) => yard(k, L, plan.climate, facts.daylight < 0.35 || facts.part === 'night' ? 1 : 0.1, SKY_SIDE), true);
  const sky = vista(m, L, D, { climate: plan.climate, evening: facts.part !== 'work' }, SKY_SIDE), day = (sky.material as T.ShaderMaterial).uniforms.day!, night = stars(L);
  // The house has no ceiling over the sky. Extend only the top of the
  // picture, keeping its horizon and the scale of the clouds.
  const { position, uv } = sky.geometry.attributes;
  for (let i = 0; i < position!.count; i++) if (uv!.getY(i) === 1) {
    position!.setY(i, position!.getY(i) + 16);
    uv!.setY(i, 1 + 16 / sky.geometry.parameters.height);
  }
  root.add(sky, night);
  yield 'walls';

  const plates = new Plates(), marks = new Map<string, Mark>(), { pools, glows } = lampsOf(level, burn);
  const spot = (id: string, a: V3, b: V3, pin: V3, behind = 0) => {
    if (!plan.objects.some((o) => o.id === id)) return;
    const mark = marks.get(id) ?? { boxes: [], pins: [], aimAtPin: true, behind };
    mark.boxes.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
    mark.pins.push(new T.Vector3(...pin));
    marks.set(id, mark);
  };
  add('Stairs', (k) => { stairs(k, level, burn.marker); rails(k, level); shaft(k); });
  yield;
  add('Kitchen', (k) => { kitchen(k, burn, served); waterTank(k); });
  yield;
  add('Shared places', (k) => {
    circle(k, burn); corner(k, burn); services(k, burn, dry && lived); planters(k, level, dry);
    if (level > 1) garden(k, burn, dry);
    if (level > 2) { commonRoom(k, burn, served); terrace(k, burn, dry); }
  });
  yield;
  add('Homes', (k) => { homes(k, level, burn); bunks(k, level, house, lived); pictures(k); });
  yield;
  add('Children', (k) => nursery(k, burn, facts.cradles, house.sitters.some((s) => s.does === 'builds'), served));
  add('Seats', (k) => seats(k, level, house));
  yield;
  add('Boards', (k) => { houseBoards(k, plates, level, lived, canUpgrade); houseProps(k, facts, level); });
  // A plate in front of whoever eats. Without food in store it stays empty.
  const covers = house.sitters.filter((s) => s.does === 'eats').map(({ seat, feet }): V3 => [feet.x, TABLE.top + 0.005, feet.z + Math.cos(seat.face) * 0.15]);
  add('Plates', (k) => k.part('table', () => covers.forEach(([x, y, z]) => k.rod('paint', tone.white, [x, y, z], [x, y + 0.014, z], 0.07, 0.11, 20))));
  const dish = new Kit();
  dish.part('table', () => covers.forEach(([x, y, z]) => dish.rod('cloth', 0xb86a35, [x, y + 0.012, z], [x, y + 0.03, z], 0.06, 0.035, 12)));
  const meals = m.mesh(dish, 'Meals');
  root.add(meals);
  yield;
  // The stores: one jar for each share of what the world eats.
  const spots = jarSpots(), shelf = new Kit();
  jar(shelf);
  const inks = [0xd9a441, 0x7d9b4a, 0xb0593a], bank = (x: number) => (x < KITCHEN.stove ? 0 : x < 3.95 ? 1 : 2);
  const stores = m.copies(shelf, 'Stores', spots.map(([x, y, z]) => new T.Matrix4().makeTranslation(x, y, z)), spots.map(([x], i) => new T.Color(inks[bank(x)]!).multiplyScalar(0.8 + 0.35 * chance(i, 3)).getHex()));
  root.add(stores);
  const { x: tx, z: tz, radius, low, height } = WATER_TANK;
  const water = column(m, root, 'House water', 0x5cc4ee, lived, tx, low + 0.25, tz + radius + 0.022, 0.12, height - 0.5), vitals = vitalLamps(m, root);
  const [, one, two] = FLOORS, back = -D + 0.1;
  for (const [i, o] of plan.objects.filter((o) => o.kind === 'bulk' && o.resource !== 'water').entries()) {
    const [x0, x1] = [[SHELVES.x0, 1.55], [2.45, 3.95], [3.95, SHELVES.x1]][i] ?? [SHELVES.x0, SHELVES.x1];
    spot(o.id, [x0!, 1.55, back], [x1!, 2.5, SHELVES.z + 0.2], [(x0! + x1!) / 2, 2.45, SHELVES.z + 0.18]);
  }
  spot('bulk-water', [tx - radius, 0, tz - radius], [tx + radius, low + height + 0.15, tz + radius], [tx, low + height * 0.8, tz + radius]);
  for (const [id, { x, z }] of Object.entries(BOARDS)) spot('desk-' + id, [x - 0.48, 1.1, z - 0.2], [x + 0.48, 2.2, z + 0.05], [x, 2.05, z]);
  // The homes lie behind what stands in them: a smaller thing in front of them wins.
  for (const [from, x0, x1] of [[1, 13.6, 19.8], [1, 0.3, 6.5], [2, 20.4, 29.8], [3, 31.4, 41.8]] as const)
    if (from <= level) spot('place-homes', [x0, one + 0.02, back], [x1, one + 1.95, -1.7], [(x0 + x1) / 2, one + 1.7, -3], 0.5);
  spot('place-circle', [7.45, 0, -4.35], [11.1, 1.35, -0.75], [HEARTH.x, 1.3, HEARTH.z]);
  spot('place-circle', [TABLE.x0 - 0.1, 0, -4.8], [TABLE.x1 + 0.1, 1.3, -2.6], [3.2, 1.25, -3.6]);
  if (level > 2) spot('place-circle', [33.1, 0, -3.9], [35.7, 1.3, -1.4], [34.4, 1.25, -2.6]);
  spot('place-children', [4.5, two + 0.02, -5], [9.4, two + 1.35, -1], [6.3, two + 1.3, -2.4]);
  spot('place-seniors', [14.9, 0, -3.4], [19.3, 1.4, -1.5], [17, 1.35, -2.5]);
  root.add(plates.mesh(m.noise));
  const beds = house.sleepers.map(({ role, bed }, i) => {
    const p = wardrobe.person(role.people, role.seed, role), x = asleep(root, p, bed), top = x - 1.27 * p.tall, k = new Kit();
    cover(k, (top + bed.x + 0.96) / 2, bed.y, bed.z, bed.x + 0.96 - top, i);
    root.add(m.mesh(k, 'Blanket'));
    return { p, x: bed.x };
  });
  settle(root);
  // What moves is placed again: the people in the beds breathe.
  for (const { p } of beds) p.root.traverse((o) => { o.matrixAutoUpdate = true; });
  yield;

  const heard = new Chorus(), openings = openingsOf(level), cabin = lift(m, root, heard), { tools, cans } = toolsOf(m, root, heard, house);
  const drops = new Streaks(Math.max(1, cans.length) * 26, 0x9fdcf2, [0.007, 0.07, 0.007]);
  root.add(drops.mesh);
  drops.set(() => 0);
  /** The sky and the stores, as the last reading tells them. Nothing is built again. */
  function read(next: RoomPlan) {
    const f = next.homes!, count = Math.round(f.food * spots.length);
    let changed = water(lived ? f.water : 0);
    changed = vitals(f.short) || changed;
    stores.userData.shown !== count && (changed = true);
    stores.userData.shown = count;
    stores.traverse((o) => { if (o instanceof T.InstancedMesh) o.count = count; });
    if (meals.visible !== f.food > 0) { meals.visible = f.food > 0; changed = true; }
    if (day.value !== f.daylight) { day.value = f.daylight; changed = true; }
    night.visible = f.daylight < 0.3;
    // Low sun is gold, high sun is white. By night the windows give almost nothing.
    const hour = new T.Color(0xffb070).lerp(new T.Color(0xdcecff), T.MathUtils.smoothstep(f.daylight, 0.35, 0.95));
    for (const o of openings) { o.power = lived ? 1.25 * f.daylight : 0.3 * f.daylight; o.color.copy(hour); }
    return changed;
  }
  read(plan);
  cabin(0);
  yield;
  let tick: Scene['tick'] = () => undefined;
  if (lived) {
    const team = yield* crewOf(stage, root, house.shift, house.shift.walkers.length, plan.folk, () => { throw new Error('no vehicle in a house'); }, heard, tools, house.roles);
    const rider = house.rider === undefined ? undefined : team.team.find((one) => one.w === house.shift.walkers[house.rider!]);
    const from = new T.Vector3();
    team.every((t, dt) => {
      if (rider) {
        const { state: s, p } = rider, stops = s.round.stops;
        cabin(dt, { x: s.x, z: s.z, y: p.seen ? p.root.position.y : s.y, still: !s.beat.moving, next: stops[(s.stop + 1) % stops.length]!.y ?? 0 });
      }
      drops.set((i, p) => {
        const can = cans[i % Math.max(1, cans.length)];
        if (!can || can.on < 0.35) return 0;
        const u = (chance(i, 1) + t * 1.9) % 1;
        spout(can.tool, from);
        p.set(from.x + (chance(i, 2) - 0.5) * (0.05 + 0.1 * u), from.y - 0.03 - 0.34 * u * u, from.z - 0.02 - 0.1 * u + (chance(i, 3) - 0.5) * 0.06);
        return 1;
      });
      if (burn.hearth > 0.2) heard.voice({ id: 'hearth', clip: 'vent', at: [HEARTH.x, 0.4, HEARTH.z], power: 0.08 * burn.hearth, rate: 0.7 });
    });
    tick = (dt, seen) => {
      team.tick(dt, seen);
      for (const { p, x } of beds) { p.seen = seen(x); if (p.seen) p.pose('sleep', team.traffic.seconds, dt, { x: 0, y: 0, z: 0, yaw: 0 }); }
    };
  }
  return { marks, shafts: [], pools: [], glows: [], lamps: { pools, glows }, openings, heard, tick, read };
}
