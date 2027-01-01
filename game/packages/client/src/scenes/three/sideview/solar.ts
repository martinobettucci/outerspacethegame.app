/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import * as T from 'three';
import type { RoomPlan } from '../../../interior/roomPlan';
import { paint as p } from '../atelier';
import { Chorus } from './chorus';
import { breaker, current, DIAL, needle } from './generatorCurrent';
import { blades, BOX, converter, FACE, fanAt, GROUND, mastFoot, STAND } from './generatorPlant';
import { Kit, settle, type V3 } from './kit';
import { roadside } from './generatorLand';
import { ofTheSky } from './openAir';
import { GEAR_Y, GEAR_Z, pinion, tower } from './solarMast';
import { field, poseFor } from './solarPlan';
import { runoff } from './solarRain';
import { foundation, markers, path, service, VANE } from './solarShell';
import { fieldSky } from './solarSky';
import { solarTable } from './solarTable';
import type { Building, Scene, Stage } from './stage';
import type { Source } from './standby';

const JIB = .38;
/** The swivel stays level even in a lull. The sleeve hangs from its far end. */
function swivel() {
  const k = new Kit();
  k.part('bracket', () => {
    k.rod('steel', p.brass, [0, -.09, 0], [0, .063, 0], .068);
    k.rod('steel', p.steel, [0, 0, 0], [JIB, 0, 0], .045);
  });
  return k;
}

/** One orange and ivory sleeve at the exposed end of the apron. */
function windsock() {
  const k = new Kit();
  k.part('sleeve', () => {
    k.rod('steel', p.steel, [0, 0, 0], [.32, 0, 0], .04);
    for (const s of [-1, 1]) {
      k.rod('steel', p.frost, [.084, 0, 0], [.32, s * .215, 0], .012);
      k.rod('steel', p.frost, [.084, 0, 0], [.32, 0, s * .215], .012);
    }
    for (let i = 0; i < 5; i++) k.rod('cloth', i % 2 ? p.pearl : p.terra,
      [.32 + .27 * i, 0, 0], [.59 + .27 * i, 0, 0], .215 - i * .027, .188 - i * .027, 12, false);
  });
  return k;
}

/** The front of the cut is at z=0. The drawing of each fixed assembly uses
 * the centre line of the mast for its origin, including the shared plant. */
export function* buildSolar(stage: Stage, plan: RoomPlan, root: T.Group): Building {
  const { matter: m } = stage, f = field(plan.level), { x, z, room, pivot, level } = f;
  let facts = plan.solar!;
  const shells = new Kit(), land = new Kit(), sky = fieldSky(f, stage);
  sky.read(facts.sky);
  foundation(shells, f);
  root.add(m.mesh(shells, 'Section'), sky.sky, sky.stars, sky.ground);
  yield;
  roadside(land, room, x);
  const yard = ofTheSky(m.mesh(land, 'Yard'));
  yard.add(sky.ridge);
  yard.position.y = GROUND;
  yard.traverse(o => { o.castShadow = false; });
  root.add(yard);
  yield;
  const mast = new Kit();
  mast.at([x, 0, 0], 0, () => { mastFoot(mast, p.cobalt); tower(mast, f); });
  root.add(m.mesh(mast, 'Solar mast'));
  yield 'walls';

  const instruments = new Kit();
  instruments.at([x, 0, 0], 0, () => { path(instruments, level, facts); service(instruments, facts); });
  root.add(m.mesh(instruments, 'Service path'));
  const marks = markers(f, plan);
  for (let i = 0; i < level; i++) {
    const k = new Kit();
    k.at([x, 0, 0], 0, () => converter(k, i, p.cobalt));
    root.add(m.mesh(k, 'Converter ' + (i + 1)));
    yield;
  }
  const lamp = (at: V3, color: number, power: number): Source => ({ at: new T.Vector3(...at), color: new T.Color(color), power });
  const coil = lamp([x + BOX.x, GROUND + 2.06, FACE + .4], p.amber, 0);
  const lamps = {
    pools: [lamp([x, f.landing + 1.95, z + 1.48], 0xffc689, 27)],
    glows: [coil, lamp([x + STAND.meter, GROUND + 1.52, STAND.z + .86], p.blue, 4),
      lamp([x, pivot - 1.6, z + .78], p.amber, 6), lamp([x + 2.5, 1.77, -.46], p.blue, 3)],
  };
  settle(root);
  yield;

  // Only moving joints are attached after the static batches are frozen.
  const movers: T.Group[] = [];
  const moving = (kit: Kit, name: string, [dx, y, depth]: V3) => {
    const o = m.mesh(kit, name);
    o.position.set(x + dx, y, depth);
    settle(o);
    o.matrixAutoUpdate = true;
    movers.push(o); root.add(o);
    return o;
  };
  const table = moving(solarTable(f), 'Sun table', [0, pivot, z]);
  const gear = moving(pinion(), 'Pinion', [0, pivot + GEAR_Y, z + GEAR_Z]);
  const goal = poseFor(new T.Quaternion(), facts.sky);
  table.quaternion.copy(goal);
  yield;
  const fans = Array.from({ length: level }, (_, i) => moving(blades(), 'Fan ' + (i + 1), fanAt(i)));
  fans.forEach((fan, i) => { fan.rotation.z = i * 1.38; });
  const meter = moving(needle(), 'Meter', DIAL);
  const lever = moving(breaker(), 'Breaker', [STAND.meter, GROUND + .64, STAND.z + .387]);
  const yoke = moving(swivel(), 'Wind vane', [VANE.x, VANE.y, VANE.z]);
  const sock = m.mesh(windsock(), 'Wind sleeve');
  sock.position.x = JIB;
  settle(sock);
  sock.matrixAutoUpdate = true;
  yoke.add(sock);
  const flow = current(x), rain = runoff(f, table.quaternion), heard = new Chorus();
  root.add(flow.group, rain.fall, rain.drops);
  settle(flow.group); settle(rain.fall); settle(rain.drops);
  let phase = 0, spin = 0;
  function turnVane(limit: number) {
    const { wind } = sky, speed = wind.length();
    const yaw = speed ? Math.atan2(-wind.z, wind.x) - yoke.rotation.y : 0;
    const pitch = -1.04 + speed * (.94 + .11 * Math.sin(phase));
    yoke.rotation.y += T.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -limit, limit);
    sock.rotation.z += T.MathUtils.clamp(pitch - sock.rotation.z, -limit, limit);
  }
  function read(next: RoomPlan, direct = false) {
    const incoming = next.solar!;
    if (facts === incoming && !direct) return false;
    facts = incoming;
    sky.read(facts.sky);
    poseFor(goal, facts.sky);
    if (direct) {
      if (facts.pace > 0) table.quaternion.copy(goal);
      turnVane(Math.PI);
    }
    const { state, pace } = facts;
    coil.power = 12 * pace;
    meter.rotation.z = .92 - 1.84 * pace;
    lever.rotation.x = pace > 0 ? 0 : Math.PI;
    lever.rotation.z = state === 'sealed' ? -1.4 : state === 'storage_full' ? 1.4 : 0;
    flow.advance(0, pace);
    rain.read(facts.outside.fall);
    return true;
  }
  read(plan, true);
  yield;
  const tick: Scene['tick'] = (dt, seen) => {
    // The tips and their shadows can be in view long after the pivot
    // has left the picture. Keep the glass on the same joint as its runoff.
    for (const o of movers) o.matrixAutoUpdate = o === table || seen(o.position.x);
    heard.begin(dt);
    const { pace, damaged } = facts;
    if (dt > 0 && pace > 0) {
      // A large change after a pause must not throw the tips through the
      // picture. Limit travel in real seconds, including the storm berth.
      const distance = table.quaternion.angleTo(goal);
      const step = Math.min(.38 * dt, distance * (1 - Math.exp(-4 * dt)));
      if (distance < .00001) table.quaternion.copy(goal);
      else table.quaternion.rotateTowards(goal, step);
      gear.rotation.z += step * 6;
      const gain = damaged ? .55 : 1;
      heard.motor('tracking', 'room/servo', [x, pivot + GEAR_Y, z], step / dt, .14, .28 * gain);
      spin += dt * pace * 6.7;
      fans.forEach((fan, i) => {
        fan.rotation.z = spin + i * 1.38;
        heard.motor('fan-' + i, 'fan', fan.position.toArray(), pace, 1, .2 * gain / Math.sqrt(level));
      });
      heard.voice({ id: 'coil', clip: 'room/charge', at: [x + BOX.x, GROUND + 2, FACE],
        power: .32 * gain * Math.sqrt(pace), rate: .82 + .2 * pace });
    }
    phase += dt * 3.6;
    sock.matrixAutoUpdate = yoke.matrixAutoUpdate;
    turnVane(dt * 1.64);
    flow.advance(dt, pace);
    rain.pose(dt, sky.wind.x * 2);
    sky.tick(dt);
  };
  return { marks, lamps, sunlight: sky.sunlight, heard, read, tick, shafts: [], pools: [], glows: [], openings: [] };
}
