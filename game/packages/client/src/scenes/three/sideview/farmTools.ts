/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import type { Hands } from './limbs';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { TAKE } from './rounds';
import { ASIDE, barGrip, grasp, placeOf, type Post, type Tool } from './tools';

/** A sickle bar on a swivel, in front of the first step. Its blade goes to and fro over the stubble. */
export const SICKLE = { ahead: 0.72, height: 1, back: 0.56, tip: 0.52, slope: 0.28, swing: 0.3, stroke: 2.6 } as const;
export function cutting(since: number, rest: number) {
  const on = grasp(since, rest), t = Math.max(0, since - TAKE);
  return { on, yaw: SICKLE.swing * Math.sin((t / SICKLE.stroke) * Math.PI * 2) * on };
}
export function sickle(m: Matter, root: T.Group, heard: Chorus, post: Post): Tool {
  const { ahead, height, back, tip, slope } = SICKLE, k = new Kit();
  // Drawn along +z from its swivel: the blade in front, the grip behind.
  k.part('handle', () => { k.rod('concrete', 0x8a5a34, [0, 0, -back], [0, 0, -0.05], 0.017, 0.017, 9); k.rod('steel', 0x9aa3a6, [0, 0, -0.05], [0, 0, tip], 0.014, 0.012, 8); });
  k.part('sickle blade', () => {
    k.rod('machine', hue.dark, [0, 0, tip - 0.03], [0, 0, tip + 0.03], 0.024, 0.024, 10);
    k.add('steel', 0xc4cccb, new T.TorusGeometry(0.17, 0.012, 4, 18, 2.6).scale(1, 1, 0.4).rotateX(Math.PI / 2).rotateY(-0.3).translate(0, 0, tip + 0.02));
  });
  const tool = shadeless(m.mesh(k, 'Sickle'));
  tool.rotation.order = 'YXZ';
  tool.position.set(...placeOf(post, ASIDE, height, ahead));
  tool.rotation.set(slope, post.face, 0);
  root.add(tool);
  return {
    move(since, rest): Hands {
      const { yaw } = cutting(since, rest), turn = new T.Quaternion().setFromEuler(new T.Euler(slope, yaw, 0, 'YXZ'));
      tool.rotation.set(slope, post.face + yaw, 0);
      heard.motor('sickle', 'room/sickle', placeOf(post, ASIDE + tip * Math.sin(yaw), height - tip * Math.sin(slope), ahead + tip * Math.cos(yaw)), heard.speed('sickle', yaw), 0.7, 0.16);
      const on = (d: number) => new T.Vector3(0, 0, d).applyQuaternion(turn).add(new T.Vector3(ASIDE, height, ahead));
      return { ...barGrip(on(-back + 0.12), on(-back + 0.36)), hold: since > 0.3 && since < rest - 0.8 ? 1 : 0 };
    },
  };
}
