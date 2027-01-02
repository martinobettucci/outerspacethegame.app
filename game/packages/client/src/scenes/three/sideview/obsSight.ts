/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { Kit } from './kit';
import { shadeless } from './machines';
import type { Matter } from './matter';
import { AIM, REST, SIGHT } from './obsPlan';
import { angle } from './rounds';
import { shine, tone } from './workshopLooks';

/** The fixed foot of the sight, with its circle of degrees. */
export function pier(k: Kit, on: number) {
  const { x, z, pier: top } = SIGHT;
  k.part('pier', () => {
    k.rod('machine', tone.carbon, [x, 0, z], [x, 0.34, z], 1.15, 1.05, 40); k.rod('steel', tone.brass, [x, 0.34, z], [x, 0.4, z], 1.07, 1.07, 40);
    k.rod('panel', tone.pearl, [x, 0.4, z], [x, top - 0.42, z], 0.72, 0.58, 40);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.52; k.box('paint', tone.carbon, [x + Math.sin(a) * 0.68, 1.9, z + Math.cos(a) * 0.68], [0.1, 2.9, 0.12], { rot: [0, a, 0], bevel: 0.02 }); }
    k.rod('steel', 0x7d8588, [x, top - 0.42, z], [x, top - 0.14, z], 0.66, 1.05, 40); k.rod('steel', tone.brass, [x, top - 0.14, z], [x, top, z], 1.08, 1.08, 48);
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; k.box('gauge', shine(i % 6 ? tone.ice : tone.amber, 0.15 + (i % 6 ? 1.1 : 2.6) * on), [x + Math.sin(a) * 1.083, top - 0.07, z + Math.cos(a) * 1.083], [i % 6 ? 0.03 : 0.07, 0.09, 0.012], { rot: [0, a, 0], bevel: 0 }); }
  });
}

/** The fork, seen from its foot. */
function fork(k: Kit) {
  k.part('fork', () => {
    k.rod('machine', 0x59646a, [0, 0.006, 0], [0, 0.17, 0], 1.02, 1.02, 40);
    for (const s of [-1, 1]) {
      k.box('machine', 0x4a555c, [s * 1.0, 0.98, 0], [0.2, 1.72, 0.52], { bevel: 0.04 }); k.box('steel', tone.brass, [s * 1.0, 0.24, 0], [0.26, 0.12, 0.66], { bevel: 0.02 });
      k.rod('steel', 0x9aa3a6, [s * 0.9, SIGHT.y - SIGHT.pier, 0], [s * 1.16, SIGHT.y - SIGHT.pier, 0], 0.27, 0.27, 28); k.rod('steel', tone.brass, [s * 1.16, SIGHT.y - SIGHT.pier, 0], [s * 1.2, SIGHT.y - SIGHT.pier, 0], 0.18, 0.18, 24);
    }
  });
}
/** The tube of the colony, along its own axis: joint, brass, pearl, carbon, then the cobalt eye. */
function tube(k: Kit, level: number, on: number, covered: boolean) {
  k.part('sight', () => {
    const rings: [Parameters<Kit['rod']>[0], number | T.Color, number, number, number, number][] = [
      ['machine', 0x30383e, -1.15, -1.02, 0.3, 0.42], ['machine', 0x4a555c, -1.02, -0.66, 0.46, 0.46], ['steel', tone.brass, -0.66, -0.58, 0.51, 0.51], ['panel', tone.pearl, -0.58, 0.55, 0.54, 0.6],
      ['steel', tone.brass, 0.55, 0.64, 0.65, 0.65], ['machine', tone.carbon, 0.64, 1.02, 0.57, 0.57], ['panel', tone.pearl, 1.02, 1.76, 0.6, 0.75], ['steel', tone.brass, 1.76, 1.88, 0.78, 0.78],
    ];
    for (const [stuff, color, a, b, r0, r1] of rings) k.rod(stuff, color, [0, 0, a], [0, 0, b], r0, r1, 40);
    k.rod('machine', 0x10203a, [0, 0, 1.88], [0, 0, 1.9], 0.7, 0.7, 40); k.rod('gauge', shine(tone.cobalt, 0.35 + 1.5 * on), [0, 0, 1.9], [0, 0, 1.94], 0.64, 0.4, 40); k.rod('gauge', shine(tone.ice, 0.3 + 2 * on), [0, 0, 1.94], [0, 0, SIGHT.eye], 0.3, 0.12, 32);
    for (const s of [-1, 1]) k.rod('steel', 0x9aa3a6, [s * 0.5, 0, 0], [s * 0.89, 0, 0], 0.2, 0.2, 24);
    for (let i = 0; i < 6; i++) { const a = ((30 + i * 60) * Math.PI) / 180; k.rod('steel', 0x7d8588, [Math.cos(a) * 0.55, Math.sin(a) * 0.55, -0.6], [Math.cos(a) * 0.63, Math.sin(a) * 0.63, 1.05], 0.025, 0.025, 8); }
    // The guide scope of the second level, beside the tube as on the colony.
    if (level > 1) { k.rod('machine', tone.carbon, [-0.4, 0.44, 0.9], [-0.62, 0.68, 0.9], 0.07, 0.07, 10); k.rod('panel', tone.pearl, [-0.66, 0.72, 0.45], [-0.66, 0.72, 1.7], 0.12, 0.15, 24); k.rod('steel', tone.brass, [-0.66, 0.72, 1.7], [-0.66, 0.72, 1.78], 0.18, 0.18, 24); k.rod('gauge', shine(tone.ice, 0.2 + 1.6 * on), [-0.66, 0.72, 1.78], [-0.66, 0.72, 1.8], 0.13, 0.08, 20); }
    // While the station is worked on, the eye is under its cover.
    if (covered) { k.rod('canvas', 0xa99a78, [0, 0, 0.7], [0, 0, 2.04], 0.8, 0.86, 28); k.rod('canvas', 0xa99a78, [0, 0, 2.04], [0, 0, 2.16], 0.86, 0.5, 28); for (const t of [0.8, 1.9]) k.rod('paint', 0x6a5636, [0, 0, t], [0, 0, t + 0.06], 0.89, 0.89, 28); }
  });
}

export interface Pose { bearing: number; rise: number }
/** Where the sight looks at a moment: at a bearing, straight up without one, or along its slow round. */
export function aimAt(target: { bearing: number | null } | null, clock: number): Pose {
  if (target) return target.bearing === null ? { bearing: REST.bearing, rise: AIM.over } : { bearing: target.bearing, rise: AIM.rise };
  return { bearing: REST.bearing + AIM.turn * Math.sin((clock / AIM.turnFor) * Math.PI * 2), rise: REST.rise + AIM.nod * Math.sin((clock / AIM.nodFor) * Math.PI * 2) };
}
/** Fastest turn, in radians a second, and how soon it slows down near its goal. [TUNE] */
const TURN = 0.55, SOFT = 1.6;
const towards = (left: number, dt: number) => { const step = left * (1 - Math.exp(-dt * SOFT)); return Math.sign(step) * Math.min(Math.abs(step), TURN * dt); };

/** The part that turns. `follow` gives the bearing where it looks now, for what follows it. */
export function sight(m: Matter, root: T.Group, level: number, on: number, covered: boolean) {
  const make = (name: string, draw: (k: Kit) => void) => { const k = new Kit(); draw(k); return shadeless(m.mesh(k, name)); };
  const foot = make('Sight fork', fork), eye = make('Sight', (k) => tube(k, level, on, covered));
  foot.position.set(SIGHT.x, SIGHT.pier, SIGHT.z);
  eye.position.set(SIGHT.x, SIGHT.y, SIGHT.z); eye.rotation.order = 'YXZ';
  root.add(foot, eye);
  let now: Pose | undefined;
  return (goal: Pose, dt: number, direct = false): Pose => {
    if (!now || direct) now = { ...goal };
    else now = { bearing: now.bearing + towards(angle(now.bearing, goal.bearing), dt), rise: now.rise + towards(goal.rise - now.rise, dt) };
    foot.rotation.y = eye.rotation.y = Math.PI - now.bearing;
    eye.rotation.x = -now.rise;
    return now;
  };
}
