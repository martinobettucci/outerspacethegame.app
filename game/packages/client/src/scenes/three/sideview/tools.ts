/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import type { Grip, Hands, P3 } from './limbs';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { HEAVE, LEAVE, TAKE } from './rounds';

/** A thing fixed to the room and worked with both hands. It stays there when
 * its worker leaves, so nobody has to carry it. `move` sets it for one moment
 * of a gesture of `rest` seconds. The hands come back in the frame of the post:
 * metres, the worker at the origin, looking along +z. */
export interface Tool { move(since: number, rest: number): Hands }
/** Where the worker stands, and which way they look. */
export interface Post { x: number; y?: number; z: number; face: number }

const ease = (t: number, a: number, b: number) => T.MathUtils.smootherstep(t, a, b);
/** From 0 to 1 and back: the share of a gesture that may move the tool. */
export const grasp = (since: number, rest: number) => ease(since, TAKE, TAKE + 0.8) * (1 - ease(since, rest - LEAVE - 0.8, rest - LEAVE));
const held = (since: number, rest: number) => (since > 0.3 && since < rest - 0.8 ? 1 : 0);

/** Both hands along a bar, the right one behind. */
export function barGrip(rear: T.Vector3, front: T.Vector3): Pick<Hands, 'left' | 'right'> {
  const along = front.clone().sub(rear).normalize();
  const hand = (p: T.Vector3, s: number): Grip => {
    const at = p.clone().addScaledVector(along, -0.08);
    return { at: [at.x + s * 0.053, at.y, at.z], fingers: along.toArray() as unknown as P3, palm: [-s, 0, 0] };
  };
  return { left: hand(front, 1), right: hand(rear, -1) };
}

export const WHEEL = { ahead: 0.46, height: 1.04, radius: 0.24 } as const;
const REACH = 0.42;
/** One heave turns the wheel, then the hands go back over the rim. A gesture of whole heaves
 * keeps the last of them, whatever rounding does to its length. */
export function heave(since: number, rest: number) {
  const span = rest - TAKE - LEAVE, turns = Math.max(0, Math.floor(span / HEAVE + 1e-6)), t = Math.min(Math.max(0, since - TAKE), turns * HEAVE - 1e-6);
  const n = Math.max(0, Math.floor(t / HEAVE)), u = turns ? t / HEAVE - n : 0;
  const push = ease(u, 0.04, 0.5), back = ease(u, 0.58, 0.96);
  return { hands: REACH * (2 * (push - back) - 1), wheel: 2 * REACH * (n + push), clear: Math.sin(Math.PI * ease(u, 0.5, 1)), lean: Math.sin(u * Math.PI * 2) };
}
/** A wheel that lies on its spindle, at the height of the elbows. */
export function valveWheel(m: Matter, root: T.Group, heard: Chorus, name: string, { x, y = 0, z, face }: Post, color = 0xa33a20): Tool {
  const { ahead, height, radius } = WHEEL, k = new Kit();
  k.part('rim', () => {
    k.add('paint', color, new T.TorusGeometry(radius, 0.017, 7, 26).rotateX(Math.PI / 2));
    for (const s of [0, Math.PI / 3, -Math.PI / 3]) k.rod('paint', color, [Math.cos(s) * radius, 0, Math.sin(s) * radius], [-Math.cos(s) * radius, 0, -Math.sin(s) * radius], 0.011, 0.011, 6);
    k.rod('steel', hue.steel, [0, -0.02, 0], [0, 0.035, 0], 0.036, 0.036, 12);
  });
  const wheel = shadeless(m.mesh(k, name)), at = [x + Math.sin(face) * ahead, y + height, z + Math.cos(face) * ahead] as const;
  wheel.position.set(...at);
  root.add(wheel);
  let turned = 0, before = 0;
  return {
    move(since, rest) {
      const { hands, wheel: way, clear, lean } = heave(since, rest);
      if (since < TAKE || way < before) before = way < before ? 0 : before;
      turned -= way - before;
      before = way;
      wheel.rotation.y = turned;
      heard.motor(name, 'wheel', at, heard.speed(name, turned), 0.9, 0.42);
      const hand = (s: number): Grip => {
        const a = hands, r = radius + 0.045 + 0.035 * clear, turn = (px: number, pz: number): [number, number] => [px * Math.cos(a) + pz * Math.sin(a), pz * Math.cos(a) - px * Math.sin(a)];
        const [px, pz] = turn(s * r, 0), [fx, fz] = turn(-s * 0.35, 1);
        return { at: [px, height + 0.05 + 0.07 * clear, ahead + pz - 0.055], fingers: [fx, -0.05, fz], palm: [-s * 0.6, -0.75, 0] };
      };
      return { left: hand(1), right: hand(-1), hold: held(since, rest), push: lean };
    },
  };
}

/** A bar runs beside the body, on the right hand side: the arms have room on both sides of it. */
export const ASIDE = -0.13;
/** Where something fixed stands, from the frame of its post. */
export const placeOf = ({ x, y = 0, z, face }: Post, across: number, up: number, ahead: number): P3 =>
  [x + across * Math.cos(face) + ahead * Math.sin(face), y + up, z + ahead * Math.cos(face) - across * Math.sin(face)];

/** The fork stands on the edge of the bed. The rake slides and swings in it. */
export const RAKE = { ahead: 1.3, fork: 0.8, sand: 0.31, near: 1.34, far: 1.55, length: 2.58, swing: 0.11, stroke: 3.4 } as const;
export function raking(since: number, rest: number) {
  const on = grasp(since, rest), t = Math.max(0, since - TAKE), push = 0.5 - 0.5 * Math.cos((t / RAKE.stroke) * Math.PI * 2);
  return { push: push * on, out: RAKE.near + (RAKE.far - RAKE.near) * push * on, yaw: RAKE.swing * Math.sin(t * 0.43) * on };
}
export function rake(m: Matter, root: T.Group, heard: Chorus, post: Post): Tool {
  const { face } = post, { ahead, fork, sand, length } = RAKE, k = new Kit();
  // Drawn along +z from its fork at the origin: the head in front, the grip behind.
  k.part('handle', () => k.rod('paint', 0xc79a3a, [0, 0, -length + 0.04], [0, 0, -0.025], 0.016, 0.016, 8));
  k.part('rake head', () => {
    k.box('steel', 0x6c7478, [0, 0, 0], [0.62, 0.035, 0.045]);
    for (let i = -4; i <= 4; i++) k.box('steel', 0x6c7478, [i * 0.07, -0.055, 0.02], [0.012, 0.09, 0.014], { bevel: 0 });
  });
  const tool = shadeless(m.mesh(k, 'Rake'));
  tool.rotation.order = 'YXZ';
  root.add(tool);
  const drop = fork - sand;
  const set = (since: number, rest: number) => {
    const { push, out, yaw } = raking(since, rest), far = Math.hypot(out, drop), pitch = Math.atan2(drop, out);
    // The head, then the bar from it back through the fork.
    const head = new T.Vector3(ASIDE + Math.sin(yaw) * out, sand, ahead + Math.cos(yaw) * out), way = new T.Vector3(-Math.sin(yaw) * out, drop, -Math.cos(yaw) * out).divideScalar(far);
    tool.position.set(...placeOf(post, head.x, head.y, head.z));
    tool.rotation.set(pitch, face + yaw, 0);
    heard.motor('rake', 'rake', [tool.position.x, tool.position.y, tool.position.z], heard.speed('rake', out), 0.25, 0.3);
    const on = (d: number) => head.clone().addScaledVector(way, d);
    return { push, rear: on(length - 0.17), front: on(length - 0.41) };
  };
  set(0, 9);
  return { move(since, rest) { const { push, rear, front } = set(since, rest); return { ...barGrip(rear, front), hold: held(since, rest), push }; } };
}

/** A lance on a swivel. Water leaves it only while the hands are on it. */
export const LANCE = { ahead: 0.72, height: 1.08, back: 0.56, tip: 0.5 } as const;
export function washing(since: number, rest: number) {
  const on = grasp(since, rest), t = Math.max(0, since - TAKE);
  return { on, yaw: 0.16 * Math.sin(t * 0.8) * on, pitch: 0.12 * Math.sin(t * 1.33) * on };
}
export function lance(m: Matter, root: T.Group, heard: Chorus, post: Post) {
  const { face } = post, { ahead, height, back, tip } = LANCE, k = new Kit();
  k.part('handle', () => {
    k.rod('steel', 0x9aa3a6, [0, 0, -back], [0, 0, tip * 0.6], 0.019, 0.019, 9);
    k.rod('paint', 0x2f6f9a, [0, 0, tip * 0.6], [0, 0, tip], 0.03, 0.014, 10);
  });
  const tool = shadeless(m.mesh(k, 'Lance')), at = placeOf(post, ASIDE, height, ahead);
  tool.rotation.order = 'YXZ';
  tool.position.set(...at);
  tool.rotation.y = face;
  root.add(tool);
  const state = { on: 0, tool };
  return {
    state,
    move(since: number, rest: number): Hands {
      const { on, yaw, pitch } = washing(since, rest), turn = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
      tool.rotation.set(pitch, face + yaw, 0);
      state.on = on;
      if (on > 0.05) heard.voice({ id: 'lance', clip: 'jet', at: placeOf(post, ASIDE + tip * Math.sin(yaw) * Math.cos(pitch),
        height - tip * Math.sin(pitch), ahead + tip * Math.cos(yaw) * Math.cos(pitch)), power: 0.5 * on });
      const on2 = (d: number) => new T.Vector3(0, 0, d).applyQuaternion(turn).add(new T.Vector3(ASIDE, height, ahead));
      return { ...barGrip(on2(-back + 0.13), on2(-back + 0.37)), hold: held(since, rest) };
    },
  };
}
