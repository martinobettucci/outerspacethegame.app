/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { DRILL } from './minePlan';
import { ASIDE, barGrip, grasp, placeOf, type Post, type Tool } from './tools';
import { TAKE } from './rounds';

/** How far the drill looks aside, and how far it goes in: it bites only while the hands are on it. */
export function drilling(since: number, rest: number) {
  const on = grasp(since, rest), t = Math.max(0, since - TAKE);
  return { on, yaw: 0.07 * Math.sin(t * 0.52) * on, pitch: 0.05 * Math.sin(t * 0.83) * on, push: 0.05 * on * (0.5 - 0.5 * Math.cos(t * 1.4)) };
}
/** A long drill on a stand. It stays there when its worker leaves. */
export function drill(m: Matter, root: T.Group, heard: Chorus, id: string, post: Post, name = 'Drill', color: number = hue.hazard, clip: 'drill' | 'room/lance' = 'drill'): Tool {
  const { face } = post, { ahead, height, back, tip } = DRILL, k = new Kit(), bit = new Kit();
  k.part('handle', () => { k.rod('steel', 0x9aa3a6, [0, 0, -back], [0, 0, -0.16], 0.019, 0.019, 9); });
  k.part('drill body', () => {
    k.rod('machine', 0x4b5458, [0, 0, -0.17], [0, 0, 0.34], 0.055, 0.06, 14);
    k.rod('paint', color, [0, 0, 0.1], [0, 0, 0.26], 0.064, 0.064, 14);
    k.box('steel', hue.dark, [0, -0.03, 0], [0.13, 0.06, 0.1]);
  });
  bit.part('drill bit', () => {
    bit.rod('steel', 0xb9c1c3, [0, 0, 0.35], [0, 0, tip - 0.12], 0.024, 0.024, 6);
    bit.rod('steel', 0x6c7478, [0, 0, tip - 0.12], [0, 0, tip], 0.05, 0.034, 6);
  });
  const tool = shadeless(m.mesh(k, name)), turn = shadeless(m.mesh(bit, name + ' bit')), at = placeOf(post, ASIDE, height, ahead);
  tool.add(turn);
  tool.rotation.order = 'YXZ';
  tool.position.set(...at);
  tool.rotation.y = face;
  root.add(tool);
  let before = 0;
  return {
    move(since, rest) {
      const { on, yaw, pitch, push } = drilling(since, rest), q = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
      const dt = since > before ? Math.min(0.1, since - before) : 0;
      before = since;
      turn.rotation.z += dt * 9 * on;
      tool.rotation.set(pitch, face + yaw, 0);
      const way = new T.Vector3(0, 0, 1).applyQuaternion(q);
      tool.position.set(...placeOf(post, ASIDE + way.x * push, height + way.y * push, ahead + way.z * push));
      if (on > 0.05) heard.voice({ id, clip, at: placeOf(post, ASIDE + way.x * (push + tip), height + way.y * (push + tip), ahead + way.z * (push + tip)), power: 0.42 * on });
      const hand = (d: number) => new T.Vector3(0, 0, d + push).applyQuaternion(q).add(new T.Vector3(ASIDE, height, ahead));
      return { ...barGrip(hand(-back + 0.13), hand(-back + 0.37)), hold: since > 0.3 && since < rest - 0.8 ? 1 : 0, push };
    },
  };
}
/** What carries it, bolted to the floor. */
export function drillStand(k: Kit, post: Post) {
  k.part('drill stand', () => {
    const [x, , z] = placeOf(post, ASIDE, 0, DRILL.ahead), y = post.y ?? 0;
    k.box('steel', hue.dark, [x, y + 0.03, z], [0.28, 0.06, 0.28]);
    k.rod('paint', 0x4d5a5c, [x, y + 0.06, z], [x, y + DRILL.height - 0.08, z], 0.05, 0.035, 12);
  });
}
