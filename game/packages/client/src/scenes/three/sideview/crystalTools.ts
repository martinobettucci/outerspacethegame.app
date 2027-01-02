/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { SIGHT } from './crystalPlan';
import { Kit } from './kit';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { TAKE } from './rounds';
import { ASIDE, barGrip, grasp, placeOf, type Post, type Tool } from './tools';

/** Whoever aims follows the arm with small slow turns, only while both hands are on the bar. */
export function sighting(since: number, rest: number) {
  const on = grasp(since, rest), t = Math.max(0, since - TAKE);
  return { on, yaw: 0.09 * Math.sin(t * 0.41) * on, pitch: 0.045 * Math.sin(t * 0.67) * on };
}
/** The sight of an arm, on a stand in front of the bed. It stays there when its worker leaves. */
export function sight(m: Matter, root: T.Group, post: Post): Tool {
  const { face } = post, { ahead, height, back, tip } = SIGHT, k = new Kit();
  k.part('handle', () => { k.rod('steel', 0x9aa3a6, [0, 0, -back], [0, 0, -0.16], 0.019, 0.019, 9); });
  k.part('sight', () => {
    k.box('panel', 0xd9ddd8, [0, 0.01, 0.02], [0.17, 0.15, 0.36], { bevel: 0.03 });
    k.rod('paint', 0xb08a3c, [0, 0.01, 0.2], [0, 0.01, tip - 0.03], 0.062, 0.062, 16);
    k.rod('shade', 0x2a0c0c, [0, 0.01, tip - 0.03], [0, 0.01, tip], 0.05, 0.05, 16);
  });
  const tool = shadeless(m.mesh(k, 'Sight'));
  tool.rotation.order = 'YXZ';
  tool.position.set(...placeOf(post, ASIDE, height, ahead));
  tool.rotation.y = face;
  root.add(tool);
  return {
    move(since, rest) {
      const { yaw, pitch } = sighting(since, rest), q = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
      tool.rotation.set(pitch, face + yaw, 0);
      const hand = (d: number) => new T.Vector3(0, 0, d).applyQuaternion(q).add(new T.Vector3(ASIDE, height, ahead));
      return { ...barGrip(hand(-back + 0.13), hand(-back + 0.37)), hold: since > 0.3 && since < rest - 0.8 ? 1 : 0 };
    },
  };
}
/** What carries it, bolted to the floor, and the dark visor that everybody looks through. */
export function sightStand(k: Kit, post: Post) {
  k.part('sight stand', () => {
    const [x, , z] = placeOf(post, ASIDE, 0, SIGHT.ahead);
    k.box('steel', hue.dark, [x, 0.03, z], [0.34, 0.06, 0.34]);
    k.rod('paint', 0x4d5a5c, [x, 0.06, z], [x, SIGHT.height - 0.1, z], 0.055, 0.04, 12);
    const [px, , pz] = placeOf(post, 0, 0, SIGHT.ahead + 0.02);
    for (const s of [-1, 1]) { k.box('steel', hue.dark, [px + s * 0.36, 0.03, pz], [0.12, 0.06, 0.3]); k.rod('paint', 0x4d5a5c, [px + s * 0.36, 0.06, pz], [px + s * 0.36, 1.98, pz], 0.022, 0.022, 8); }
    k.box('paint', 0xb08a3c, [px, 1.99, pz], [0.78, 0.05, 0.05]); k.box('paint', 0xb08a3c, [px, 1.41, pz], [0.78, 0.05, 0.05]);
    k.box('glass', 0x120304, [px, 1.7, pz], [0.68, 0.53, 0.02], { bevel: 0 });
  });
}
