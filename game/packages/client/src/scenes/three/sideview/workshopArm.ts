/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 | docs/ANIMATION.md §18 */
import * as T from 'three';
import { Kit, type V3 } from './kit';
import { shadeless } from './machines';
import type { Matter } from './matter';
import { shine, tone } from './workshopLooks';
import { jointsOf } from './workshopPlan';

type Link = Parameters<typeof jointsOf>[0];
/** The fixed post of an arm, up to its turret. */
export function armPost(k: Kit, name: string, x: number, arm: Link) {
  k.part(name, () => {
    k.rod('machine', tone.carbon, [x, 0, arm.z], [x, 0.16, arm.z], 0.34, 0.3, 24);
    k.rod('paint', tone.ochre, [x, 0.16, arm.z], [x, arm.shoulder - 0.33, arm.z], 0.17, 0.13, 20);
    k.rod('steel', tone.brass, [x, arm.shoulder - 0.4, arm.z], [x, arm.shoulder - 0.32, arm.z], 0.17, 0.17, 20);
  });
}
/** Two bars of ochre and a brass wrist. What it carries hangs level, whatever the arm does. */
export function armOf(m: Matter, root: T.Group, x: number, arm: Link, on: number, name: string, tool: 'cup' | 'lens' = 'cup') {
  const make = (part: string, draw: (k: Kit) => void) => { const k = new Kit(); k.part(part, () => draw(k)); const o = shadeless(m.mesh(k, name)); o.rotation.order = 'YXZ'; root.add(o); return o; };
  const turret = make('link turret', (k) => { k.rod('machine', tone.carbon, [0, -0.31, 0], [0, -0.18, 0], 0.2, 0.2, 20); for (const s of [-1, 1]) k.box('paint', tone.ochre, [s * 0.14, -0.05, 0], [0.07, 0.32, 0.24], { bevel: 0.025 }); k.rod('steel', 0xb9c1c4, [-0.2, 0, 0], [0.2, 0, 0], 0.055, 0.055, 14); });
  const bar = (long: number, thick: number) => (k: Kit) => {
    k.rod('steel', tone.brass, [-thick - 0.02, 0, long], [thick + 0.02, 0, long], 0.085, 0.085, 18); k.rod('machine', tone.carbon, [-thick, 0, 0], [thick, 0, 0], 0.08, 0.08, 18);
    k.box('paint', tone.ochre, [0, 0, long / 2], [thick * 1.5, thick * 1.7, long - 0.16], { bevel: 0.03 });
    k.rod('steel', 0xc2c8c8, [0, thick * 0.98, 0.2], [0, thick * 0.98, long * 0.7], 0.022, 0.022, 10);
  };
  const upper = make('link upper', bar(arm.upper, 0.09)), fore = make('link fore', bar(arm.fore, 0.07));
  const head = make('link head', (k) => {
    k.rod('machine', tone.carbon, [-0.07, 0, 0], [0.07, 0, 0], 0.07, 0.07, 14); k.rod('steel', 0xc2c8c8, [0, -0.05, 0], [0, -arm.head + 0.07, 0], 0.03, 0.03, 12);
    if (tool === 'cup') k.rod('machine', tone.carbon, [0, -arm.head + 0.07, 0], [0, -arm.head, 0], 0.03, 0.05, 16);
    else { k.rod('machine', tone.carbon, [0, -arm.head + 0.1, 0], [0, -arm.head + 0.02, 0], 0.05, 0.06, 16); k.rod('lamp', shine(tone.ice, 5 * on), [0, -arm.head + 0.02, 0], [0, -arm.head, 0], 0.045, 0.045, 16); }
  });
  const from = new T.Vector3(), to = new T.Vector3(), lay = (o: T.Object3D, a: V3, b: V3) => { from.set(...a); to.set(...b).sub(from); o.position.set(from.x + x, from.y, from.z); o.rotation.set(-Math.atan2(to.y, Math.hypot(to.x, to.z)), Math.atan2(to.x, to.z), 0); };
  /** `tip` in metres from the middle of the couch or of the bench. */
  return (tip: V3) => {
    const p = jointsOf(arm, tip);
    turret.position.set(p.shoulder[0] + x, p.shoulder[1], p.shoulder[2]); turret.rotation.y = p.yaw;
    lay(upper, p.shoulder, p.elbow); lay(fore, p.elbow, p.wrist);
    head.position.set(p.wrist[0] + x, p.wrist[1], p.wrist[2]); head.rotation.y = p.yaw;
  };
}
