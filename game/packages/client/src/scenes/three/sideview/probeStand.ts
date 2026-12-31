/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §§14.230, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 | docs/ANIMATION.md §18 | docs/MOVEMENTS.md §21 */
import type { ProbeLevel } from '@atg/shared';
import * as T from 'three';
import { buildTracker } from '../tracker';
import { bake } from './bake';
import { Kit } from './kit';
import { lamp, shadeless } from './machines';
import type { Matter } from './matter';
import { BOOSTER, CRADLE, CRANE, HULL, PROBE_SCALE, RACK, RAMP, rampAt, reachOf, TOWER } from './probePlan';
import type { Stage } from './stage';
import { Pieces, shine, tone } from './workshopLooks';

/** Bow up, its open wings across the picture: the long axis of the model is the height of the room. */
const UPRIGHT = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0));
const place = (o: T.Object3D, x: number, seat: number, z: number, level: ProbeLevel) => { o.quaternion.setFromRotationMatrix(UPRIGHT); o.scale.setScalar(PROBE_SCALE); o.position.set(x, seat + HULL[level].long / 2, z); };

/** The probe of the chart on the collar of the booster, its wings open. Its body never moves. Returns what folds both wings. */
export function* standing(stage: Pick<Stage, 'library'>, root: T.Group, level: ProbeLevel) {
  const body = buildTracker(level), sides: { at: T.Group; hinge: T.Object3D; s: number }[] = [];
  body.userData.pose(0, 1);
  body.name = 'probe body'; place(body, CRADLE.x, CRADLE.seat, CRADLE.z, level); body.updateMatrixWorld(true);
  for (const name of ['wing-port', 'wing-starboard']) {
    const mount = body.getObjectByName(name)!, hinge = mount.getObjectByName('root-hinge')!, at = new T.Group();
    // A wing is a part of its own: it hangs from its hinge in the frame of the room.
    hinge.matrixWorld.decompose(at.position, at.quaternion, at.scale); at.name = name === 'wing-port' ? 'port wing' : 'starboard wing';
    for (const o of [...hinge.children]) at.add(o);
    at.updateMatrixWorld(true);
    yield* bake(at);
    stage.library.finish(at); shadowed(at);
    sides.push({ at, hinge, s: name === 'wing-port' ? 1 : -1 });
  }
  yield* bake(body);
  stage.library.finish(body); shadowed(body); root.add(body);
  const rest = sides.map(({ at }) => at.quaternion.clone()), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  return { parts: sides.map(({ at }) => at), add: () => { for (const { at } of sides) root.add(at); }, /** Both tips go to the back of the pad. */ fold(angle: number) { sides.forEach(({ at, s }, i) => at.quaternion.copy(turn.setFromAxisAngle(up, s * angle)).multiply(rest[i]!)); } };
}
/** Only the large shapes throw a shadow: the cells lie on their panels. */
const shadowed = (g: T.Object3D) => { g.traverse((o) => { if (o instanceof T.InstancedMesh) o.castShadow = false; }); };

/** One of the captain's probes on the rack, its wings stowed behind it. */
export function* racked(stage: Pick<Stage, 'library'>, root: T.Group, i: number, level: ProbeLevel) {
  const o = buildTracker(level);
  o.userData.pose(0, 0); o.name = 'Rack probe ' + i; place(o, RACK.x[i]!, RACK.seat, RACK.z, level); o.updateMatrixWorld(true);
  yield* bake(o);
  stage.library.finish(o); shadeless(o); root.add(o);
}

/** What holds the probe on its booster: the collar, the seat of the engine and four ochre clamps. Without a probe they stand open. */
export function cradle(k: Kit, grade: 0 | ProbeLevel, on: number) {
  const { x, z, seat, grip } = CRADLE, r = BOOSTER.radius, low = BOOSTER.top + 0.162, tube = grade ? HULL[grade].tube + 0.04 : r - 0.12;
  k.part('cradle', () => {
    k.rod('steel', tone.brass, [x, low, z], [x, low + 0.08, z], r + 0.03, r + 0.03, 48); k.rod('machine', 0x3c474f, [x, low + 0.08, z], [x, seat - 0.02, z], r - 0.08, 0.3, 36); k.rod('rubber', 0x1d1f22, [x, seat - 0.02, z], [x, seat - 0.005, z], 0.26, 0.22, 30);
    for (const deg of [-20, 20, 150, 210]) {
      const a = (deg * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), at = (q: number, y: number) => [x + s * q, y, z + c * q] as const;
      k.box('paint', tone.ochre, at(r + 0.02, (low + grip) / 2 + 0.085), [0.2, grip - low + 0.17, 0.16], { rot: [0, a, 0], bevel: 0.03 }); k.rod('steel', 0xc2c8c8, at(r, grip), at(tube + 0.08, grip), 0.05, 0.05, 12);
      k.box('rubber', 0x1d1f22, at(tube + 0.05, grip), [0.16, 0.2, 0.08], { rot: [0, a, 0], bevel: 0.01 }); lamp(k, tone.amber, 0.3 + 2.6 * on, at(r + 0.105, grip - 0.12), [0.08, 0.16, 0.02], 'gauge');
    }
  });
}

/** What moves over and beside the pad: the trolley of the crane with its spreader, and the heads of the two arms. `lost`: the lower arm is broken. */
export function stand(m: Matter, root: T.Group, grade: 0 | ProbeLevel, on: number, lost: boolean) {
  const { z } = CRADLE, { y, low } = CRANE, t = new Kit(), rail = y - 0.44;
  t.part('probe trolley', () => {
    // As on the model: a carriage, a brass bar, four ropes, the plate, and the hook over the bow.
    t.box('machine', tone.carbon, [0, rail - 0.2, 0], [1.12, 0.32, 1.05], { bevel: 0.04 }); t.rod('steel', tone.brass, [0, rail - 0.3, -0.68], [0, rail - 0.3, 0.68], 0.16, 0.16, 16);
    for (const a of [-1, 1]) for (const b of [-1, 1]) t.rod('steel', 0x2c3033, [a * 0.42, rail - 0.34, b * 0.36], [a * 0.3, low + 0.42, b * 0.27], 0.03, 0.03, 8);
    t.box('steel', tone.brass, [0, low + 0.36, 0], [0.84, 0.18, 0.78], { bevel: 0.03 }); t.rod('machine', tone.carbon, [0, low + 0.28, 0], [0, low + 0.08, 0], 0.1, 0.1, 14); t.rod('paint', tone.ochre, [0, low + 0.1, 0], [0, low, 0], 0.2, 0.26, 22);
    lamp(t, tone.ice, 0.2 + 3 * on, [0, low + 0.36, 0.396], [0.5, 0.06, 0.01]);
  });
  const trolley = shadeless(m.mesh(t, 'Probe trolley')); trolley.position.set(CRADLE.x, 0, z); root.add(trolley);
  const arms = TOWER.arms.flatMap((h, i) => {
    if (lost && !i) return [];
    const k = new Kit();
    k.part('umbilical', () => umbilical(k, 1.75, i, on));
    const o = shadeless(m.mesh(k, 'Umbilical ' + (i + 1))); o.position.set(0, h, z); o.rotation.y = Math.PI / 2; root.add(o);
    return [{ o, to: reachOf(i, grade) }];
  });
  return (x: number, arm: number) => { trolley.position.x = CRADLE.x + x; for (const { o, to } of arms) o.position.x = to - TOWER.back * (1 - arm); };
}
/** The head of an arm, its end at the origin, its back to the tower. It slides between the two rails of its arm. */
export function umbilical(k: Kit, long: number, i: number, on: number) {
  k.box('paint', i ? tone.mint : tone.cobalt, [0, 0, -long / 2 - 0.1], [0.16, 0.16, long - 0.2], { bevel: 0.025 }); k.box('machine', tone.carbon, [0, 0, -0.14], [0.24, 0.24, 0.12], { bevel: 0.025 }); k.box('rubber', 0x1d1f22, [0, 0, -0.04], [0.2, 0.18, 0.08], { bevel: 0.015 });
  k.box('steel', tone.brass, [0, 0.18, -0.52], [0.2, 0.2, 0.5], { bevel: 0.02 }); lamp(k, tone.ice, 0.2 + 2 * on, [0, 0.285, -0.52], [0.12, 0.012, 0.3], 'gauge');
}

/** The rack: three seats between posts, under a beam. A lamp burns over each place that is taken. */
export function rack(k: Kit, taken: number, on: number) {
  const { x: X, pitch, z, rail, seat, side, head } = RACK, from = X[0] - pitch / 2, to = X[2] + pitch / 2;
  k.part('probe rack', () => {
    k.box('paint', tone.pearl, [(from + to) / 2, head, z], [to - from, 0.24, 0.3], { bevel: 0.03 }); k.box('steel', tone.brass, [(from + to) / 2, head - 0.14, z + 0.1], [to - from - 0.1, 0.04, 0.05], { bevel: 0 });
    for (let i = 0; i <= X.length; i++) { const x = from + i * pitch; k.girder('paint', tone.carbon, [x, 0, z], [x, head - 0.12, z], 0.16, 0.16); k.box('machine', tone.carbon, [x, 0.05, z], [0.4, 0.1, 0.9], { bevel: 0.02 }); }
    X.forEach((x, i) => {
      k.rod('machine', tone.carbon, [x, 0, z], [x, 0.22, z], 0.72, 0.62, 32); k.rod('machine', 0x3c474f, [x, 0.2, z], [x, seat - 0.1, z], 0.34, 0.3, 26); k.rod('rubber', 0x1d1f22, [x, seat - 0.1, z], [x, seat - 0.02, z], 0.28, 0.25, 26);
      for (const s of [-1, 1]) k.rod('steel', tone.brass, [x + s * (side - 0.2), 0, z + rail], [x + s * (side - 0.2), 0.9, z + rail], 0.03, 0.03, 9);
      k.rod('steel', tone.brass, [x - side + 0.2, 0.9, z + rail], [x + side - 0.2, 0.9, z + rail], 0.03, 0.03, 9);
      lamp(k, i < taken ? tone.ice : 0x5a6265, i < taken ? 0.6 + 3 * on : 0.05, [x, head, z + 0.16], [0.7, 0.08, 0.02], 'gauge');
    });
  });
}

/** One socket for each start of the day, and a lamp in those that are left. */
export function rampLamps(m: Matter, root: T.Group, most: number) {
  const { z } = RAMP, socket = new Pieces(m, root, 'Ramp sockets', most, (k) => { k.rod('machine', tone.carbon, [0, 0, -0.06], [0, 0, 0.04], 0.15, 0.14, 24); k.rod('steel', tone.brass, [0, 0, 0.04], [0, 0, 0.055], 0.14, 0.14, 24); });
  const lit = new Pieces(m, root, 'Ramp lamps', most, (k) => k.rod('gauge', shine(tone.ice, 4.2), [0, 0, 0.062], [0, 0, 0.11], 0.11, 0.085, 22));
  let was = '';
  return ({ places, left }: { places: number; left: number }) => {
    const all = Math.min(most, places), now = `${all} ${left}`;
    if (now === was) return false;
    was = now;
    const put = (n: number) => (i: number, p: T.Vector3) => { p.set(rampAt(i, all), RAMP.y, z); return i < n; };
    socket.set(put(all)); lit.set(put(Math.min(all, left)));
    return true;
  };
}
