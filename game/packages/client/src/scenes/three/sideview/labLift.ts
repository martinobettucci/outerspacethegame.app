/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/ANIMATION.md §35 */
import * as T from 'three';
import type { Chorus } from './chorus';
import { Kit } from './kit';
import { tone } from './labLooks';
import { FLOORS, LIFT } from './labPlan';
import { hue, shadeless } from './machines';
import type { Matter } from './matter';

export interface Rider { x: number; y: number; z: number; still: boolean; /** Height of their next stop. */ next: number }
/** The cabin and its doors. It goes with the feet of its rider, waits where they got out, and a door opens
 * only while the cabin is behind it. */
export function liftOf(m: Matter, root: T.Group, heard: Chorus) {
  const { x, z, half, deep, front, wait, high: H } = LIFT, w = half - 0.08, cab = new Kit(), leaf = new Kit();
  cab.part('cabin', () => {
    cab.box('steel', tone.slate, [0, -0.03, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 }); cab.box('panel', tone.pearl, [0, H - 0.03, -0.05], [2 * w - 0.02, 0.06, 2 * deep - 0.32], { bevel: 0.01 });
    cab.box('gauge', new T.Color(hue.warm).multiplyScalar(2.4), [0, H - 0.07, -0.05], [0.6, 0.015, 0.6], { bevel: 0 });
    for (const s of [-1, 1]) { cab.box('glass', 0xc6dfe6, [s * (w - 0.02), H / 2, -0.05], [0.012, H - 0.06, 2 * deep - 0.36], { bevel: 0 }); cab.rod('steel', tone.brass, [s * (w - 0.05), 0.95, -deep + 0.2], [s * (w - 0.05), 0.95, deep - 0.36], 0.018, 0.018, 7); }
    cab.box('glass', 0xc6dfe6, [0, H / 2, -deep + 0.13], [2 * w - 0.08, H - 0.06, 0.012], { bevel: 0 });
  });
  leaf.part('door', () => {
    leaf.box('glass', 0xa9d2e2, [0, H / 2, 0], [half - 0.04, H - 0.06, 0.014], { bevel: 0 });
    for (const s of [-1, 1]) leaf.box('steel', tone.brass, [s * (half / 2 - 0.035), H / 2, 0], [0.035, H - 0.02, 0.022], { bevel: 0.004 });
    for (const y of [0.04, H - 0.04]) leaf.box('steel', tone.brass, [0, y, 0], [half - 0.04, 0.04, 0.022], { bevel: 0.004 });
  });
  const cabin = shadeless(m.mesh(cab, 'Lift'));
  cabin.position.set(x, 0, z); root.add(cabin);
  const doors = FLOORS.map((y) => [-1, 1].map((s) => { const d = shadeless(m.mesh(leaf, 'Lift door')); d.position.set(x + (s * half) / 2, y + 0.005, front - 0.03); root.add(d); return d; }));
  const open = FLOORS.map(() => 0);
  let high = 0;
  return (dt: number, rider?: Rider) => {
    // In the shaft, or about to go in.
    const near = !!rider && Math.abs(rider.x - x) < 0.35 && rider.z < wait + 0.08, inside = near && rider!.z < front - 0.2;
    if (rider) high = inside ? rider.y : FLOORS.reduce((a, y) => (Math.abs(y - rider.y) < Math.abs(a - rider.y) ? y : a), 0);
    cabin.position.y = high;
    const floor = FLOORS.findIndex((y) => Math.abs(y - high) < 0.02), leaves = inside && rider!.still && Math.abs(rider!.next - high) > 0.1;
    doors.forEach((pair, i) => {
      const goal = near && i === floor && Math.abs(rider!.y - high) < 0.05 && !leaves ? 1 : 0;
      open[i] = dt > 0 ? open[i]! + T.MathUtils.clamp(goal - open[i]!, -dt / 1.1, dt / 1.1) : goal;
      const slide = T.MathUtils.smootherstep(open[i]!, 0, 1) * (half - 0.06);
      pair.forEach((d, k) => { d.position.x = x + (k ? 1 : -1) * (half / 2 + slide); });
      heard.motor('lift-door-' + i, 'slide', [x, FLOORS[i]! + 1.2, front], heard.speed('lift-door-' + i, slide), 0.7, 0.25);
    });
    heard.motor('lift', 'slide', [x, high + 1.2, z], heard.speed('lift', high), 1.4, 0.4);
  };
}
