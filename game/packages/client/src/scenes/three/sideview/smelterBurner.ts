/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O5-45 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 | docs/AUDIO_PLAN.md §13 */
import * as T from 'three';
import type { Chorus } from './chorus';
import type { Kit } from './kit';
import { hue, lamp } from './machines';
import { BURNER, CHARGE, FEED, FEEDS } from './smelterPlan';
import { coat } from './smelterShell';
import { glide } from './standby';
import { chance, Streaks } from './water';
import { pipe } from './waterLine';

const { from, to, near, far, high, window: eye, flue } = BURNER;
/** The burner stands in every smelter. It is shut while steel is made, and joined to the belt and to the star fuel while a stock burns. */
export function burner(k: Kit, burns: boolean, fuel: boolean, on: number) {
  const x = (from + to) / 2, z = (near + far) / 2, w = to - from, d = near - far, brick = 0x7a4a36;
  k.part('burner', () => {
    k.box('concrete', 0x5d5a54, [x, 0.12, z], [w, 0.24, d]);
    k.box('concrete', brick, [x, (0.24 + high) / 2, z], [w - 0.06, high - 0.24, d - 0.06], { bevel: 0.05 });
    for (const s of [from + 0.07, to - 0.07]) k.box('machine', coat.hearth, [s, high / 2, z], [0.14, high, d + 0.02]);
    k.box('machine', coat.hearth, [x, high - 0.08, z], [w, 0.16, d + 0.02]); k.box('machine', coat.hearth, [x, 0.36, z], [w, 0.14, d + 0.02]);
    for (let i = 0; i < 8; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [from + 0.32 + i * 0.335, high - 0.08, near + 0.018], [0.335, 0.1, 0.012], { bevel: 0 });
    k.add('steel', coat.brass, new T.TorusGeometry(eye.r + 0.05, 0.07, 10, 40).translate(eye.x, eye.y, near + 0.02));
    // The round window: the fire of a stock that burns, or a shut steel lid.
    if (burns) {
      k.rod('lamp', new T.Color(0xff6a1e).multiplyScalar(5 * on), [eye.x, eye.y, near - 0.02], [eye.x, eye.y, near + 0.004], eye.r, eye.r, 36);
      k.rod('lamp', new T.Color(0xffc877).multiplyScalar(7 * on), [eye.x, eye.y - 0.2, near + 0.004], [eye.x, eye.y - 0.2, near + 0.01], 0.34, 0.34, 28);
      for (const s of [-0.31, 0, 0.31]) k.box('steel', hue.dark, [eye.x + s, eye.y, near + 0.06], [0.035, 2 * Math.sqrt(eye.r ** 2 - s ** 2), 0.03], { bevel: 0 });
    } else {
      k.rod('machine', 0x59656a, [eye.x, eye.y, near - 0.02], [eye.x, eye.y, near + 0.07], eye.r, eye.r - 0.03, 36); k.box('steel', hue.steel, [eye.x, eye.y, near + 0.09], [1, 0.1, 0.04]); k.rod('steel', hue.steel, [eye.x, eye.y, near + 0.08], [eye.x, eye.y, near + 0.15], 0.08, 0.06, 14);
    }
    for (const [i, c] of [0xff9a3c, 0x5cf1a0].entries()) lamp(k, c, (burns ? 4 : 0.3) * on, [13.28, 1.5 + i * 0.2, near - 0.025], [0.2, 0.08, 0.02]);
    k.box('machine', 0x46565a, [13.28, 1.05, near + 0.03], [0.44, 0.5, 0.1]);
    k.rod('panel', coat.soot, [flue, high - 0.02, z], [flue, 11.15, z], 0.2, 0.2, 22); for (const y of [3.4, 6, 8.6]) k.rod('paint', coat.brass, [flue, y, z], [flue, y + 0.09, z], 0.24, 0.24, 22);
    k.rod('machine', 0x59656a, [11.6, high, -8.2], [11.6, high + 0.22, -8.2], 0.16, 0.13, 18);
  });
  if (!burns) return;
  k.part('feed line', () => {
    // From the belt into the fire, closed all the way.
    const a = CHARGE.to + 0.005, b = from - 0.005, c = (a + b) / 2, m = -7.9;
    k.box('machine', 0x55646a, [c, 0.45, m], [b - a, 0.1, 1.2]); k.box('machine', 0x55646a, [c, 1.27, m], [b - a, 0.1, 1.2]); for (const s of [-1, 1]) k.box('machine', 0x55646a, [c, 0.86, m + s * 0.57], [b - a, 0.74, 0.06]);
    for (let i = 0; i < 3; i++) k.box('paint', i % 2 ? hue.dark : hue.hazard, [a + 0.2 + i * 0.3, 1.27, m + 0.606], [0.3, 0.08, 0.012], { bevel: 0 });
    // Star fuel has its own pipe, over the head of everybody.
    if (fuel) {
      const f = FEEDS[1], y = FEED.height + 0.34;
      pipe(k, 0x3f7fc0, [[f.x, FEED.height + 0.03, f.z], [f.x, y, f.z], [11.6, y, f.z], [11.6, y, -8.2], [11.6, high + 0.23, -8.2]], 0.08);
      k.rod('paint', 0xe7e2d2, [9, y, f.z], [9.12, y, f.z], 0.1, 0.1, 14); k.rod('paint', 0xe7e2d2, [10.2, y, f.z], [10.32, y, f.z], 0.1, 0.1, 14);
    }
  });
}

/** The fire behind the window. It is as high as the burning goes fast, and dies with it. */
export function fire(root: T.Group, heard: Chorus) {
  const flames = new Streaks(90, 0xffa03c, [0.05, 0.3, 0.012]), blue = new Streaks(24, 0x6fb0ff, [0.04, 0.16, 0.012]);
  root.add(flames.mesh, blue.mesh);
  let clock = 0, now = 0, first = true;
  return (dt: number, pace: number, direct = false) => {
    now = first || direct ? pace : glide(now, pace, dt);
    first = false;
    clock += now > 0 ? dt * (0.5 + now) : 0;
    const inside = (p: T.Vector3) => (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 < (eye.r - 0.1) ** 2;
    flames.set((i, p) => { const u = (chance(i, 1) + clock * (0.8 + chance(i, 2))) % 1; p.set(eye.x + (chance(i, 3) - 0.5) * 1.1 + 0.05 * Math.sin(clock * 5 + i), eye.y - 0.5 + u * (0.35 + 0.75 * now), near + 0.016); return now > 0 && inside(p) ? (1 - u * 0.6) * (0.5 + 0.5 * now) : 0; });
    blue.set((i, p) => { const u = (chance(i, 4) + clock * 1.7) % 1; p.set(eye.x + (chance(i, 5) - 0.5) * 0.7, eye.y - 0.48 + u * 0.2, near + 0.03); return now > 0 && inside(p) ? 1 - u * 0.5 : 0; });
    if (now > 0.01) heard.voice({ id: 'burner', clip: 'flare', at: [eye.x, eye.y, near + 0.1], power: 0.3 + 0.35 * now });
  };
}
