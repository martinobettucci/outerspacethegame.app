/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §§14.187, 14.196 | docs/DESIGN_SYSTEM_APP.md §§14.187, 14.201 | docs/ANIMATION.md §18 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import type { Grip, Hands, P3 } from './limbs';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';
import { LAP, type Role, tallOf } from './people';
import { SEAT_BACK } from './rounds';
import { ASIDE, barGrip, grasp, placeOf, type Post, type Tool } from './tools';

/** The things of a home that hands move. Each one belongs to a place, as every tool of a
 * room does: it stays there when its owner leaves (tools.ts). */
const ease = (t: number, a: number, b: number) => T.MathUtils.smootherstep(t, a, b);

/** A hand closed round something upright, from its own side. `out` is the way from the thing to the wrist. */
const upright = (s: number, [x, y, z]: P3, out: number): Grip => ({ at: [x + s * out, y, z - 0.07], fingers: [-s * 0.12, 0, 1], palm: [-s, 0, 0] });

/** The pot stands on the stove, its ladle turns in it. */
export const POT = { ahead: 0.52, top: 0.93, height: 0.24, radius: 0.17 } as const;
const STIR = 2.6;
export function ladle(m: Matter, root: T.Group, heard: Chorus, post: Post): Tool {
  const k = new Kit(), { ahead, top } = POT;
  // Drawn along +y from its bowl at the origin.
  k.part('handle', () => { k.rod('steel', 0xb9bfc0, [0, 0, 0], [0, 0.3, 0], 0.009, 0.009, 7); k.rod('concrete', 0x7a5230, [0, 0.3, 0], [0, 0.5, 0], 0.015, 0.017, 8); });
  k.part('ladle bowl', () => k.rod('steel', 0xb9bfc0, [0, -0.02, 0], [0, 0.025, 0], 0.03, 0.045, 10));
  const tool = shadeless(m.mesh(k, 'Ladle')), up = new T.Vector3(0, 1, 0), turn = new T.Quaternion().setFromAxisAngle(up, post.face);
  root.add(tool);
  return {
    move(since, rest): Hands {
      const on = grasp(since, rest), a = Math.max(0, since) * ((Math.PI * 2) / STIR), r = 0.06 * on;
      const low = new T.Vector3(-0.05 + r * Math.cos(a), top + 0.07, ahead + r * Math.sin(a)), way = new T.Vector3(-0.16 - 0.2 * r * Math.cos(a), 0.44, -0.17 - 0.2 * r * Math.sin(a)).normalize();
      tool.position.set(...placeOf(post, low.x, low.y, low.z));
      tool.quaternion.copy(turn).multiply(new T.Quaternion().setFromUnitVectors(up, way));
      if (on > 0.1) heard.voice({ id: 'pot', clip: 'tap', at: placeOf(post, 0, top + 0.2, ahead), power: 0.1 * on, rate: 0.8 });
      const h = low.clone().addScaledVector(way, 0.4);
      return {
        left: { at: [0.27, top + 0.055, 0.27], fingers: [-0.1, -0.1, 1], palm: [0, -1, 0] },
        right: { at: [h.x - 0.053, h.y - 0.02, h.z - 0.077], fingers: [0.25, 0.1, 1], palm: [1, 0.25, -0.2] },
        hold: since > 0.3 && since < rest - 0.8 ? 1 : 0,
      };
    },
  };
}

/** A watering can on the edge of a planter: up, over the plants, and back on its stand. */
export const CAN = { ahead: 0.5, stand: 0.78, lift: 0.26 } as const;
export function wateringCan(m: Matter, root: T.Group, heard: Chorus, post: Post) {
  const k = new Kit(), { ahead, stand, lift } = CAN;
  // Its handle runs over it, from the back to the front.
  k.part('can', () => {
    k.rod('paint', 0x3f7f78, [0, 0, 0], [0, 0.17, 0], 0.085, 0.075, 16);
    k.rod('paint', 0x3f7f78, [0, 0.05, 0.075], [0, 0.17, 0.27], 0.014, 0.012, 8);
    k.rod('paint', 0xd2a23a, [0, 0.165, 0.262], [0, 0.182, 0.292], 0.028, 0.034, 10);
    for (const z of [-0.1, 0.13]) k.rod('steel', hue.steel, [0, 0.15, z * 0.6], [0, 0.27, z], 0.008, 0.008, 6);
  });
  k.part('handle', () => k.rod('concrete', 0x7a5230, [0, 0.27, -0.13], [0, 0.27, 0.16], 0.014, 0.014, 8));
  const tool = shadeless(m.mesh(k, 'Watering can')), state = { on: 0, tool };
  tool.rotation.order = 'YXZ';
  root.add(tool);
  return {
    state,
    move(since: number, rest: number): Hands {
      const on = grasp(since, rest), t = Math.max(0, since), pours = ease(on, 0.75, 1), sweep = 0.09 * Math.sin(t * 0.9) * on;
      const at: P3 = [ASIDE + sweep, stand + lift * ease(on, 0, 0.7), ahead - 0.06 * on], pitch = 0.5 * pours;
      tool.position.set(...placeOf(post, ...at));
      tool.rotation.set(pitch, post.face, 0);
      state.on = pours;
      if (pours > 0.05) heard.voice({ id: 'can-' + post.x.toFixed(1), clip: 'irrigation', at: placeOf(post, ...at), power: 0.3 * pours });
      const turn = new T.Quaternion().setFromEuler(new T.Euler(pitch, 0, 0)), point = (z: number) => new T.Vector3(0, 0.27, z).applyQuaternion(turn).add(new T.Vector3(...at));
      return { ...barGrip(point(-0.12), point(0.13)), hold: since > 0.3 && since < rest - 0.8 ? 1 : 0 };
    },
  };
}
/** Where the water leaves the can, in the room. */
export const spout = (tool: T.Object3D, out = new T.Vector3()) => out.set(0, 0.175, 0.29).applyQuaternion(tool.quaternion).add(tool.position);

/** A cup on the table, from the frame of whoever sits there. `table` is the height of the table over their feet. */
export const CUP = { x: -0.13, z: 0.05, radius: 0.034, height: 0.085, every: 11 } as const;
export function cup(m: Matter, root: T.Group, post: Post, table: number, seat: number, role: Role, color: number): Tool {
  const k = new Kit(), size = tallOf(role), child = role.age === 'children';
  k.part('cup', () => k.rod('paint', color, [0, -CUP.height / 2, 0], [0, CUP.height / 2, 0], CUP.radius * 0.86, CUP.radius, 14));
  const mug = shadeless(m.mesh(k, 'Cup'));
  root.add(mug);
  // The mouth of somebody who sits with their back almost straight.
  const near = child ? 0.62 : 1, rest: P3 = [CUP.x * near, table + CUP.height / 2 + 0.004, (child ? -0.04 : CUP.z)], hips = seat + LAP * size, lips: P3 = [-0.035 * size, hips + (child ? 0.74 : 0.655) * size, -SEAT_BACK * size + 0.255 * size];
  return {
    move(since, every): Hands {
      const t = (since / every) * CUP.every, up = ease(t, 2.2, 3.7) * (1 - ease(t, 5.2, 6.7)), arc = Math.sin(Math.PI * up) * 0.05;
      const at: P3 = [rest[0] + (lips[0] - rest[0]) * up - arc, rest[1] + (lips[1] - rest[1]) * up, rest[2] + (lips[2] - rest[2]) * up + arc];
      mug.position.set(...placeOf(post, ...at));
      mug.rotation.set(0, post.face, 0);
      const held = upright(-1, at, CUP.radius + 0.05);
      return { left: { at: [0.17 * near, table + 0.075, child ? -0.12 : -0.03], fingers: [-0.45, -0.1, 1], palm: [0, -1, 0] }, right: { ...held, at: [held.at[0], held.at[1] + 0.022, held.at[2]] }, hold: 1 };
    },
  };
}

/** Four blocks that a child builds up on a low table, then takes down. */
export const BLOCK = { size: 0.07, each: 3.4, count: 4 } as const;
export const BUILD = BLOCK.count * 2 * BLOCK.each;
export function blocks(m: Matter, root: T.Group, heard: Chorus, post: Post, table: number, id: string): Tool {
  const { size, each, count } = BLOCK, colors = [0xc8472e, 0xd9a22e, 0x3b7f8c, 0x5d8f4a], floor = table + size / 2 + 0.002;
  const all = colors.map((color) => { const k = new Kit(); k.part('block', () => k.box('paint', color, [0, 0, 0], [size, size, size], { bevel: 0.01 })); const b = shadeless(m.mesh(k, 'Block')); root.add(b); return b; });
  const heap = (i: number): P3 => [-0.13 - (i % 2) * 0.09, floor, -0.02 + (i >> 1) * 0.09], tower = (i: number): P3 => [0.03, floor + i * (size + 0.001), 0.01];
  return {
    move(since): Hands {
      const n = Math.min(count * 2 - 1, Math.floor(since / each)), u = since - n * each, building = n < count, now = building ? n : count * 2 - 1 - n;
      const way = ease(u, 1, 2.3), from = building ? heap(now) : tower(now), to = building ? tower(now) : heap(now), high = Math.max(from[1], to[1]) + 0.05;
      let held: P3 = from;
      all.forEach((b, i) => {
        let at: P3 = i < now ? tower(i) : heap(i);
        if (i === now) {
          // Up, across, then down: it never goes through the others.
          const up = ease(way, 0, 0.35), down = ease(way, 0.65, 1), over = ease(way, 0.3, 0.7);
          at = held = [from[0] + (to[0] - from[0]) * over, from[1] + (high - from[1]) * up + (to[1] - high) * down, from[2] + (to[2] - from[2]) * over];
        }
        b.position.set(...placeOf(post, ...at)); b.rotation.set(0, post.face, 0);
      });
      if (heard.passes(id, u / 2.3, 1)) heard.strike('case', placeOf(post, ...to), 0.12);
      // Between two blocks the hand goes back on its own, beside them.
      const next = n + 1 < count ? heap(n + 1) : n + 1 < count * 2 ? tower(count * 2 - 2 - n) : heap(0), back = ease(u, 2.45, each), hump = Math.sin(Math.PI * back);
      const hand: P3 = u < 2.3 ? held : [to[0] + (next[0] - to[0]) * back, to[1] + (next[1] - to[1]) * back + 0.08 * hump, to[2] + (next[2] - to[2]) * back];
      const right = upright(-1, hand, size / 2 + 0.045 + 0.03 * hump);
      return { left: { at: [0.16, table + 0.07, -0.06], fingers: [-0.3, -0.1, 1], palm: [0, -1, 0] }, right: { ...right, at: [right.at[0], Math.max(table + 0.05, right.at[1] + 0.012), right.at[2]] }, hold: 1 };
    },
  };
}
