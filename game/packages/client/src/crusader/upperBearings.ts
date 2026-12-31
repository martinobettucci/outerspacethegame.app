/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { Atelier, paint as p, type XYZ } from '../scenes/three/atelier';
import { finishHull, revolve, vaneAngle, vertical, watchAngle } from '../scenes/three/hullMechanism';
import type { Place } from './layout';

/** Upper deck lengths are metres. The fourteen leaves of each bank turn
 * outward, staying between the two bearing cheeks, two metres on centre.
 * The crossbar clears the bridge by the full height of its shaft. */
export function upperBearings(bridge: Place) {
  const a = new Atelier(12, .17);
  for (const sign of [-1, 1]) {
    a.box(p.carbon, [-100, 8, sign * 22], [15.8, 1.4, 28]);
    for (let j = 0; j < 14; j++) {
      const z = (9 + j * 2) * sign;
      const pin: XYZ = [-100, 8.86, z];
      for (const end of [-1, 1])
        a.box(p.slate, [-100 + end * 7.15, 8.86, z], [.3, .32, .32]);
      revolve(a, 'fin', pin, [sign, 0, 0], 0, .15, f => .15 * vaneAngle(f) / .65, () => {
        a.box(j % 4 === 1 ? 0xb86437 : p.steel, [-100, 10.49, z], [14, 3.26, .4]);
        a.box(p.frost, [-100, 12.23, z], [14, .22, .49]);
      });
    }
  }
  const { x, y, z } = bridge.box;
  const stem: XYZ = [x - 4, y + 25.9, z];
  a.beam(p.steel, [x - 4, y + 20.5, z], [x - 4, y + 25.225, z], 1.65, .84, false, 10);
  revolve(a, 'mast', stem, vertical, -.65, .65, watchAngle, () => {
    a.box(p.frost, stem, [1.7, 1.35, 10]);
    for (const i of [-1, 0, 1]) {
      const top = y + 29.8 - Math.abs(i) * 1.3;
      const tip: XYZ = [x - 4, top, z + i * 4];
      a.beam(p.frost, [x - 4, y + 26.4, tip[2]], tip, .19, .09);
      a.lamp(i === 1 ? p.red : p.blue, tip, [.36, .42, .36]);
    }
  });
  return finishHull(a, 'upper-bearings');
}
